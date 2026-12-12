-- EVENTRA — Production PostgreSQL + Supabase Schema
-- Includes 6 core tables, Row Level Security (RLS), and atomic CrowdFlow RPC functions.

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ============================================================================
-- 1. PROFILES
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null default 'participant' check (role in ('participant', 'admin')),
  organization text not null default '',
  job_title text not null default '',
  interests text[] not null default '{}',
  avatar_color text not null default '#5865F2',
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view all basic organizer/participant profiles"
  on public.profiles for select
  using (auth.uid() is not null);

create policy "Users can insert their own participant profile only"
  on public.profiles for insert
  with check (auth.uid() = id and role = 'participant');

create policy "Users can update own profile without escalating role"
  on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
  );

-- ============================================================================
-- 2. EVENTS
-- ============================================================================
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  subtitle text not null default '',
  description text not null,
  category text not null,
  tags text[] not null default '{}',
  venue text not null,
  city text not null default '',
  is_virtual boolean not null default false,
  start_at timestamptz not null,
  end_at timestamptz not null,
  registration_deadline timestamptz not null,
  capacity integer not null check (capacity > 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled', 'completed')),
  cover_image text not null default '',
  organizer_id uuid not null references public.profiles(id) on delete restrict,
  organizer_name text not null,
  organizer_org text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_valid_window check (end_at > start_at)
);

alter table public.events enable row level security;

create policy "Anyone can read published, completed, or cancelled events"
  on public.events for select
  using (status <> 'draft' or organizer_id = auth.uid() or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));

create policy "Admins can create events"
  on public.events for insert
  with check (exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));

create policy "Admins can update events"
  on public.events for update
  using (exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));

create policy "Admins can delete events"
  on public.events for delete
  using (exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));

-- ============================================================================
-- 3. REGISTRATIONS
-- ============================================================================
create table if not exists public.registrations (
  id uuid primary key default gen_random_uuid(),
  registration_code text not null unique,
  qr_token text not null unique,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  participant_name text not null,
  participant_email text not null,
  status text not null check (status in ('confirmed', 'waitlisted', 'cancelled')),
  waitlist_position integer,
  registered_at timestamptz not null default now(),
  promoted_at timestamptz,
  cancelled_at timestamptz,
  checked_in_at timestamptz
);

-- Prevent duplicate active registrations per user per event
create unique index if not exists idx_unique_active_registration
  on public.registrations (event_id, user_id)
  where status in ('confirmed', 'waitlisted');

alter table public.registrations enable row level security;

create policy "Participants see own registrations; admins see all"
  on public.registrations for select
  using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

-- ============================================================================
-- 4. CHECK_INS
-- ============================================================================
create table if not exists public.check_ins (
  id uuid primary key default gen_random_uuid(),
  registration_id uuid not null unique references public.registrations(id) on delete cascade,
  registration_code text not null,
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  participant_name text not null,
  verified_by text not null,
  method text not null check (method in ('qr_camera', 'qr_image', 'manual_id')),
  checked_in_at timestamptz not null default now()
);

alter table public.check_ins enable row level security;

create policy "Participants see own check-ins; admins see all"
  on public.check_ins for select
  using (
    user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin')
  );

-- ============================================================================
-- 5. NOTIFICATIONS
-- ============================================================================
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  type text not null,
  event_id uuid references public.events(id) on delete set null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications enable row level security;

create policy "Users view their own or global notifications"
  on public.notifications for select
  using (user_id is null or user_id = auth.uid());

create policy "Users mark own notifications read"
  on public.notifications for update
  using (user_id = auth.uid());

-- ============================================================================
-- 6. EVENT_ANNOUNCEMENTS
-- ============================================================================
create table if not exists public.event_announcements (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  event_title text not null,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  sender_name text not null,
  title text not null,
  message text not null,
  severity text not null check (severity in ('info', 'venue_change', 'postponed', 'cancelled')),
  created_at timestamptz not null default now()
);

alter table public.event_announcements enable row level security;

create policy "Authenticated users can read announcements"
  on public.event_announcements for select
  using (auth.uid() is not null);

create policy "Admins can create announcements"
  on public.event_announcements for insert
  with check (exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  ));

-- ============================================================================
-- ATOMIC CROWDFLOW STORED PROCEDURES (Prevent overbooking & race conditions)
-- ============================================================================
create or replace function public.register_for_event(p_event_id uuid)
returns public.registrations
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles;
  v_event public.events;
  v_confirmed_count integer;
  v_waitlist_count integer;
  v_code text;
  v_token text;
  v_reg public.registrations;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select * into v_profile from public.profiles where id = v_user_id;
  if not found then
    raise exception 'Profile not found';
  end if;

  -- Lock event row to serialize concurrent registrations
  select * into v_event from public.events where id = p_event_id for update;
  if not found then
    raise exception 'Event not found';
  end if;
  if v_event.status <> 'published' then
    raise exception 'Event is not open for registration';
  end if;
  if v_event.registration_deadline < now() then
    raise exception 'Registration deadline has passed';
  end if;

  if exists (
    select 1 from public.registrations
    where event_id = p_event_id and user_id = v_user_id and status in ('confirmed', 'waitlisted')
  ) then
    raise exception 'Duplicate registration not allowed';
  end if;

  select count(*) into v_confirmed_count
  from public.registrations
  where event_id = p_event_id and status = 'confirmed';

  select count(*) into v_waitlist_count
  from public.registrations
  where event_id = p_event_id and status = 'waitlisted';

  v_code := 'EP-' || extract(year from now())::int || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_token := 'epqr_v1_' || substr(p_event_id::text, 1, 6) || '_' || v_code || '_' || replace(gen_random_uuid()::text, '-', '');

  insert into public.registrations (
    registration_code, qr_token, event_id, user_id,
    participant_name, participant_email, status, waitlist_position
  )
  values (
    v_code,
    v_token,
    p_event_id,
    v_user_id,
    v_profile.full_name,
    v_profile.email,
    case when v_confirmed_count < v_event.capacity then 'confirmed' else 'waitlisted' end,
    case when v_confirmed_count < v_event.capacity then null else v_waitlist_count + 1 end
  )
  returning * into v_reg;

  return v_reg;
end;
$$;

create or replace function public.cancel_registration_with_promotion(p_registration_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_is_admin boolean;
  v_target public.registrations;
  v_event public.events;
  v_promoted public.registrations;
begin
  select exists(select 1 from public.profiles where id = v_user_id and role = 'admin') into v_is_admin;
  select * into v_target from public.registrations where id = p_registration_id for update;
  if not found then
    raise exception 'Registration not found';
  end if;
  if v_target.user_id <> v_user_id and not v_is_admin then
    raise exception 'Not authorized';
  end if;
  if v_target.status = 'cancelled' then
    raise exception 'Already cancelled';
  end if;

  select * into v_event from public.events where id = v_target.event_id for update;

  update public.registrations
  set status = 'cancelled', waitlist_position = null, cancelled_at = now()
  where id = p_registration_id;

  if v_target.status = 'confirmed' and v_event.status <> 'cancelled' then
    select * into v_promoted
    from public.registrations
    where event_id = v_target.event_id and status = 'waitlisted'
    order by coalesce(waitlist_position, 999999) asc, registered_at asc
    limit 1
    for update;

    if found then
      update public.registrations
      set status = 'confirmed', waitlist_position = null, promoted_at = now()
      where id = v_promoted.id
      returning * into v_promoted;

      insert into public.notifications (user_id, title, message, type, event_id)
      values (
        v_promoted.user_id,
        'Promoted from Waitlist!',
        'A confirmed seat opened for ' || v_event.title || '. Your QR ticket is now active.',
        'waitlist_promotion',
        v_event.id
      );
    end if;
  end if;

  return jsonb_build_object('cancelled_id', p_registration_id, 'promoted_id', v_promoted.id);
end;
$$;

-- Enable Realtime for CrowdFlow live dashboard updates
alter publication supabase_realtime add table public.events;
alter publication supabase_realtime add table public.registrations;
alter publication supabase_realtime add table public.check_ins;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.event_announcements;
