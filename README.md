# EVENTRA — Smart Event Management & CrowdFlow Intelligence

**Tagline:** *Every Event. One Intelligent Platform.*  
**Core USP:** **CrowdFlow Intelligence** — zero-overbooking registration, automated FIFO waitlist promotion, and server-verified QR check-in.

---

## Key Capabilities

- **Landing & Discovery:** Live platform metrics, featured events with real-time CrowdFlow capacity meters, interactive analytics preview, and FAQ.
- **Participant Portal (`/dashboard`):**
  - Event search, category/date/availability filters, and sorting.
  - One-click registration with duplicate prevention and atomic seat locking.
  - Digital QR Ticket generation (`qrcode`) and pass modal.
  - **Schedule Conflict Detector** alerting attendees to overlapping registered events.
  - **Transparent Rule-Based Smart Recommendations** matched to selected interests.
- **Organizer / Admin Command Center (`/admin`):**
  - Event CRUD (create, edit, publish, unpublish, cancel, delete, cover image upload).
  - **CrowdFlow Intelligence (`/admin/crowdflow`):** Live occupancy telemetry, confirmed/waitlisted/checked-in breakdown, interactive simulation bench, and automatic waitlist promotion upon cancellation or capacity increase.
  - **QR Smart Check-In (`/admin/checkin`):** Device camera scanner (`html5-qrcode`), QR image upload scanning, manual registration-ID fallback, and duplicate check-in rejection.
  - **Emergency Broadcasts:** Instant notifications to registered & waitlisted participants for venue changes, postponements, or cancellations.
  - **Participant Directory & CSV Export.**
  - **Transparent Event Trust Score:** Computed strictly from historical check-ins and organizer cancellation records (reports *Insufficient Historical Data* when history is sparse).

---

## Quick Start (Local Development)

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment (optional for Demo Mode)**
   ```bash
   cp .env.example .env
   ```
   - Without `.env` credentials, EVENTRA runs in **persistent local Demo Mode** (`localStorage`).
   - Provide `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to enable **Production Supabase Mode**.

3. **Run the development server**
   ```bash
   npm run dev
   ```

4. **Run automated tests & typecheck**
   ```bash
   npm run lint
   npm test
   npm run build
   ```

---

## Demo Accounts

Click **Launch Participant Demo** or **Launch Organizer / Admin Demo** on the landing page or sign-in screen (`/auth`):

- **Participant Demo:** `maya.demo@eventra.dev`
- **Admin / Organizer Demo:** `admin.demo@eventra.dev`

> **Security Note:** Public sign-up (`/auth?mode=signup`) strictly provisions `participant` accounts. Administrator privileges cannot be self-granted via public registration.

---

## Production Database Setup (Supabase / PostgreSQL)

1. Create a new Supabase project.
2. Open the **SQL Editor** and run the full contents of [`supabase/schema.sql`](supabase/schema.sql).
   - Creates 6 tables: `profiles`, `events`, `registrations`, `check_ins`, `notifications`, `event_announcements`.
   - Applies Row Level Security (RLS) policies and unique active registration constraints.
   - Provisions atomic `SELECT ... FOR UPDATE` stored procedures (`register_for_event`, `cancel_registration_with_promotion`).
   - Enables Supabase Realtime publications.
3. To promote a production admin user in Supabase, update their row in `public.profiles` directly from the SQL Editor:
   ```sql
   update public.profiles set role = 'admin' where email = 'your-admin@domain.com';
   ```
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` (never expose `SUPABASE_SERVICE_ROLE_KEY` in frontend code).

---

## Deploying to Vercel

1. Push this repository to GitHub.
2. Import the repository in **Vercel** (Framework Preset: **Vite**).
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Environment Variables if using Supabase.
4. Deploy — [`vercel.json`](vercel.json) handles client-side SPA routing automatically.
