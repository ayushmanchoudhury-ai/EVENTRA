import React, { useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Compass,
  LayoutDashboard,
  MapPin,
  QrCode,
  Search,
  Sparkles,
  Ticket,
  User,
} from 'lucide-react';
import { DashboardLayout, type NavItem } from '@/components/layout/DashboardLayout';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { EventCard } from '@/components/ui/EventCard';
import { EventCoverImage } from '@/components/ui/EventCoverImage';
import { EventDetailModal } from '@/components/ui/EventDetailModal';
import { QrCodeDisplay } from '@/components/ui/QrCodeDisplay';
import { QrTicketModal } from '@/components/ui/QrTicketModal';
import { EventCardSkeleton } from '@/components/ui/Skeleton';
import { useEventPulse } from '@/context/EventPulseContext';
import { computeCrowdFlowMetrics, getRecommendedEvents } from '@/lib/crowdflow';
import type { EventCategory, EventItem, Registration } from '@/types/eventpulse';

const CATEGORIES: EventCategory[] = [
  'Technology & AI',
  'Design & Product',
  'Startup & VC',
  'Developer Summit',
  'Workshop & Lab',
  'Community & Networking',
];

export const ParticipantDashboard: React.FC = () => {
  const {
    currentUser,
    isLoading,
    events,
    registrations,
    announcements,
    userNotifications,
    unreadNotificationCount,
    userConflicts,
    cancelRegistration,
    markNotificationRead,
    markAllNotificationsRead,
    updateProfile,
  } = useEventPulse();

  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedEvent, setSelectedEvent] = useState<EventItem | null>(() => {
    const id = searchParams.get('event');
    return id ? events.find((e) => e.id === id) ?? null : null;
  });
  const [ticketModal, setTicketModal] = useState<{
    reg: Registration;
    event: EventItem;
  } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Registration | null>(null);

  const openEventDetail = (ev: EventItem) => {
    setSelectedEvent(ev);
  };

  const closeEventDetail = () => {
    setSelectedEvent(null);
    if (searchParams.has('event')) {
      searchParams.delete('event');
      setSearchParams(searchParams, { replace: true });
    }
  };

  const navItems: NavItem[] = [
    { label: 'Overview', to: '/dashboard', icon: LayoutDashboard },
    { label: 'Explore Events', to: '/dashboard/explore', icon: Compass },
    { label: 'My Registrations', to: '/dashboard/registrations', icon: Calendar },
    { label: 'My Tickets', to: '/dashboard/tickets', icon: Ticket },
    {
      label: 'Notifications',
      to: '/dashboard/notifications',
      icon: Bell,
      badge: unreadNotificationCount,
    },
    { label: 'Profile', to: '/dashboard/profile', icon: User },
  ];

  if (!currentUser) return null;

  const userRegs = useMemo(
    () =>
      registrations
        .filter((r) => r.userId === currentUser.id)
        .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime()),
    [registrations, currentUser.id]
  );

  const activeRegs = userRegs.filter((r) => r.status !== 'cancelled');
  const confirmedRegs = userRegs.filter((r) => r.status === 'confirmed');
  const waitlistedRegs = userRegs.filter((r) => r.status === 'waitlisted');

  const recommendations = useMemo(
    () => getRecommendedEvents({ user: currentUser, events, registrations, limit: 3 }),
    [currentUser, events, registrations]
  );

  return (
    <DashboardLayout
      navItems={navItems}
      portalLabel="Participant Portal"
      searchPlaceholder="Search published events..."
      searchValue={globalSearch}
      onSearchChange={(val) => {
        setGlobalSearch(val);
        if (val.trim()) {
          navigate('/dashboard/explore');
        }
      }}
      notificationsPath="/dashboard/notifications"
      profilePath="/dashboard/profile"
    >
      <Routes>
        <Route
          index
          element={
            <ParticipantOverview
              userRegs={userRegs}
              confirmedCount={confirmedRegs.length}
              waitlistedCount={waitlistedRegs.length}
              events={events}
              registrations={registrations}
              announcements={announcements}
              recommendations={recommendations}
              conflicts={userConflicts}
              onSelectEvent={openEventDetail}
              onOpenTicket={(reg, event) => setTicketModal({ reg, event })}
            />
          }
        />
        <Route
          path="explore"
          element={
            <ExploreEventsView
              isLoading={isLoading}
              searchQuery={globalSearch}
              onSearchQueryChange={setGlobalSearch}
              events={events}
              registrations={registrations}
              userId={currentUser.id}
              onSelectEvent={openEventDetail}
            />
          }
        />
        <Route
          path="registrations"
          element={
            <MyRegistrationsView
              userRegs={userRegs}
              events={events}
              conflicts={userConflicts}
              onSelectEvent={openEventDetail}
              onOpenTicket={(reg, event) => setTicketModal({ reg, event })}
              onRequestCancel={(reg) => setCancelTarget(reg)}
            />
          }
        />
        <Route
          path="tickets"
          element={
            <MyTicketsView
              activeRegs={activeRegs}
              events={events}
              onOpenTicket={(reg, event) => setTicketModal({ reg, event })}
            />
          }
        />
        <Route
          path="notifications"
          element={
            <ParticipantNotificationsView
              notifications={userNotifications}
              onMarkRead={markNotificationRead}
              onMarkAll={markAllNotificationsRead}
            />
          }
        />
        <Route
          path="profile"
          element={<ParticipantProfileView profile={currentUser} onSave={updateProfile} />}
        />
      </Routes>

      <EventDetailModal
        event={selectedEvent}
        onClose={closeEventDetail}
        onOpenTicket={(reg, ev) => {
          closeEventDetail();
          setTicketModal({ reg, event: ev });
        }}
      />

      <QrTicketModal
        open={Boolean(ticketModal)}
        registration={ticketModal?.reg ?? null}
        event={ticketModal?.event ?? null}
        onClose={() => setTicketModal(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        title="Cancel Event Registration?"
        description="Your registration status will change to Cancelled (history preserved). If you hold a confirmed seat, CrowdFlow will automatically promote the next person on the waitlist."
        confirmLabel="Confirm Cancellation"
        onCancel={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (cancelTarget) {
            await cancelRegistration(cancelTarget.id);
          }
          setCancelTarget(null);
        }}
      />
    </DashboardLayout>
  );
};

// ============================================================================
// SUBVIEWS
// ============================================================================

const ParticipantOverview: React.FC<{
  userRegs: Registration[];
  confirmedCount: number;
  waitlistedCount: number;
  events: EventItem[];
  registrations: Registration[];
  announcements: ReturnType<typeof useEventPulse>['announcements'];
  recommendations: ReturnType<typeof getRecommendedEvents>;
  conflicts: ReturnType<typeof useEventPulse>['userConflicts'];
  onSelectEvent: (e: EventItem) => void;
  onOpenTicket: (r: Registration, e: EventItem) => void;
}> = ({
  userRegs,
  confirmedCount,
  waitlistedCount,
  events,
  registrations,
  announcements,
  recommendations,
  conflicts,
  onSelectEvent,
  onOpenTicket,
}) => {
  const { currentUser } = useEventPulse();
  const navigate = useNavigate();
  const upcomingConfirmed = userRegs
    .filter((r) => r.status === 'confirmed' || r.status === 'waitlisted')
    .map((r) => ({ reg: r, event: events.find((e) => e.id === r.eventId) }))
    .filter(
      (item): item is { reg: Registration; event: EventItem } =>
        Boolean(item.event) &&
        item.event!.status === 'published' &&
        new Date(item.event!.endAt).getTime() >= Date.now()
    );

  const relevantAnnouncements = announcements.filter((a) =>
    userRegs.some((r) => r.eventId === a.eventId && r.status !== 'cancelled')
  );

  return (
    <div className="space-y-8 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">
            Welcome back, {currentUser?.fullName.split(' ')[0]}
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Manage your upcoming seats, smart QR passes, and personalized recommendations.
          </p>
        </div>
        <Link
          to="/dashboard/explore"
          className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-sm font-semibold text-white shadow-glow-blue transition hover:bg-[#4752C4]"
        >
          <Compass className="h-4 w-4" />
          Explore Events
        </Link>
      </div>

      {/* Conflict Detector Banner */}
      {conflicts.length > 0 && (
        <div className="rounded-2xl border border-[#F59E0B]/40 bg-[#F59E0B]/10 p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#F59E0B]" />
            <div>
              <h3 className="text-sm font-bold text-[#FDE68A]">
                Event Conflict Detector: {conflicts.length} Overlapping Schedule
                {conflicts.length > 1 ? 's' : ''}
              </h3>
              <ul className="mt-1.5 space-y-1 text-xs text-[#FDE68A]/90">
                {conflicts.map((c) => (
                  <li key={`${c.eventA.id}-${c.eventB.id}`}>
                    • <span className="font-semibold">{c.eventA.title}</span> overlaps with{' '}
                    <span className="font-semibold">{c.eventB.title}</span> by {c.overlapMinutes}{' '}
                    minutes.
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Confirmed Seats</p>
          <p className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">{confirmedCount}</p>
          <p className="mt-1 text-xs text-[#22C55E]">QR passes ready</p>
        </div>
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Waitlisted Queue</p>
          <p className="mt-2 text-3xl font-extrabold text-[#F59E0B]">{waitlistedCount}</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Auto-promoted on cancellation</p>
        </div>
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Schedule Conflicts</p>
          <p
            className={`mt-2 text-3xl font-extrabold ${
              conflicts.length > 0 ? 'text-[#F59E0B]' : 'text-[#22C55E]'
            }`}
          >
            {conflicts.length}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">Overlap detector active</p>
        </div>
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Recommended For You</p>
          <p className="mt-2 text-3xl font-extrabold text-[#5865F2]">{recommendations.length}</p>
          <p className="mt-1 text-xs text-[#94A3B8]">Rule-based interest match</p>
        </div>
      </div>

      {/* Upcoming Passes & Announcements */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="ep-card p-6 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-bold text-[#F8FAFC]">Your Upcoming Schedule</h2>
            <Link
              to="/dashboard/registrations"
              className="text-xs font-semibold text-[#5865F2] hover:underline"
            >
              Manage all
            </Link>
          </div>
          {upcomingConfirmed.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No upcoming registrations yet"
              description="Explore published events and lock in your seat in one click."
              actionLabel="Browse Events"
              onAction={() => navigate('/dashboard/explore')}
            />
          ) : (
            <div className="space-y-3">
              {upcomingConfirmed.slice(0, 4).map(({ reg, event }) => (
                <div
                  key={reg.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080B14] p-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          reg.status === 'confirmed'
                            ? 'bg-[#22C55E]/15 text-[#22C55E]'
                            : 'bg-[#F59E0B]/15 text-[#F59E0B]'
                        }`}
                      >
                        {reg.status === 'confirmed'
                          ? 'Confirmed'
                          : `Waitlist #${reg.waitlistPosition ?? 1}`}
                      </span>
                      <span className="font-mono text-[11px] text-[#94A3B8]">
                        {reg.registrationCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectEvent(event)}
                      className="mt-1.5 block truncate text-left text-sm font-bold text-[#F8FAFC] hover:text-[#5865F2]"
                    >
                      {event.title}
                    </button>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">
                      {new Date(event.startAt).toLocaleDateString()} • {event.venue}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenTicket(reg, event)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#5865F2]/35 bg-[#5865F2]/15 px-3 py-2 text-xs font-semibold text-[#C7D2FE] hover:bg-[#5865F2]/25"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR Ticket
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Organizer Broadcasts */}
        <div className="ep-card p-6">
          <h2 className="text-base font-bold text-[#F8FAFC] mb-4">Organizer Broadcasts</h2>
          {relevantAnnouncements.length === 0 ? (
            <p className="text-xs text-[#94A3B8]">
              No urgent organizer announcements for your registered events.
            </p>
          ) : (
            <div className="space-y-3">
              {relevantAnnouncements.slice(0, 4).map((ann) => (
                <div
                  key={ann.id}
                  className="rounded-xl border border-white/10 bg-[#080B14] p-3.5"
                >
                  <span
                    className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                      ann.severity === 'cancelled'
                        ? 'bg-[#EF4444]/15 text-[#EF4444]'
                        : ann.severity === 'venue_change' || ann.severity === 'postponed'
                          ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                          : 'bg-[#5865F2]/15 text-[#5865F2]'
                    }`}
                  >
                    {ann.severity.replace('_', ' ')}
                  </span>
                  <p className="mt-1.5 text-xs font-bold text-[#F8FAFC]">{ann.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">{ann.message}</p>
                  <p className="mt-1.5 text-[10px] text-[#64748B]">{ann.eventTitle}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Transparent Smart Recommendations */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9B6DFF]">
              <Sparkles className="h-3.5 w-3.5" />
              Rule-Based Smart Recommendations
            </div>
            <h2 className="mt-1 text-lg font-bold text-[#F8FAFC]">
              Matched to Your Selected Interests
            </h2>
          </div>
          <Link
            to="/dashboard/profile"
            className="text-xs font-semibold text-[#5865F2] hover:underline"
          >
            Update interests
          </Link>
        </div>

        {recommendations.length === 0 ? (
          <EmptyState
            icon={Sparkles}
            title="You're registered for all matching events"
            description="Check Explore Events for additional categories or update your profile interests."
          />
        ) : (
          <div className="grid gap-6 md:grid-cols-3">
            {recommendations.map((rec) => (
              <div key={rec.event.id} className="space-y-2">
                <EventCard
                  event={rec.event}
                  allEvents={events}
                  registrations={registrations}
                  onSelect={onSelectEvent}
                />
                <div className="flex flex-wrap gap-1.5 px-1">
                  {rec.matchReasons.map((reason) => (
                    <span
                      key={reason}
                      className="rounded-md bg-[#9B6DFF]/10 px-2 py-0.5 text-[11px] font-medium text-[#DDD6FE]"
                    >
                      {reason}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

const ExploreEventsView: React.FC<{
  isLoading: boolean;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  events: EventItem[];
  registrations: Registration[];
  userId: string;
  onSelectEvent: (e: EventItem) => void;
}> = ({
  isLoading,
  searchQuery,
  onSearchQueryChange,
  events,
  registrations,
  userId,
  onSelectEvent,
}) => {
  const [category, setCategory] = useState<string>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'week' | 'month' | 'virtual'>('all');
  const [availability, setAvailability] = useState<'all' | 'available' | 'waitlist'>('all');
  const [sortBy, setSortBy] = useState<'soonest' | 'popular' | 'seats'>('soonest');

  const filtered = useMemo(() => {
    const now = Date.now();
    const weekMs = 7 * 24 * 3600 * 1000;
    const monthMs = 30 * 24 * 3600 * 1000;

    return events
      .filter((e) => e.status === 'published')
      .filter((e) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const hit =
            e.title.toLowerCase().includes(q) ||
            e.subtitle.toLowerCase().includes(q) ||
            e.venue.toLowerCase().includes(q) ||
            e.category.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (category !== 'all' && e.category !== category) return false;

        const startMs = new Date(e.startAt).getTime();
        if (dateFilter === 'week' && (startMs < now || startMs > now + weekMs)) return false;
        if (dateFilter === 'month' && (startMs < now || startMs > now + monthMs)) return false;
        if (dateFilter === 'virtual' && !e.isVirtual) return false;

        const m = computeCrowdFlowMetrics(e, registrations);
        if (availability === 'available' && m.isFull) return false;
        if (availability === 'waitlist' && !m.isFull) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'soonest') {
          return new Date(a.startAt).getTime() - new Date(b.startAt).getTime();
        }
        const mA = computeCrowdFlowMetrics(a, registrations);
        const mB = computeCrowdFlowMetrics(b, registrations);
        if (sortBy === 'popular') {
          return mB.totalActiveRegistrations - mA.totalActiveRegistrations;
        }
        return mB.remainingSeats - mA.remainingSeats;
      });
  }, [events, registrations, searchQuery, category, dateFilter, availability, sortBy]);

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Explore Upcoming Events</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Filter by category, schedule window, or live CrowdFlow seat availability.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="ep-card grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchQueryChange(e.target.value)}
            placeholder="Search by title, venue, or topic..."
            className="w-full rounded-xl border border-white/10 bg-[#080B14] py-2 pl-9 pr-3 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
          />
        </div>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
        >
          <option value="all">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value as typeof dateFilter)}
          className="rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-xs text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
        >
          <option value="all">Any Date</option>
          <option value="week">Next 7 Days</option>
          <option value="month">Next 30 Days</option>
          <option value="virtual">Virtual Only</option>
        </select>

        <div className="grid grid-cols-2 gap-2">
          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value as typeof availability)}
            className="rounded-xl border border-white/10 bg-[#080B14] px-2.5 py-2 text-xs text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
          >
            <option value="all">All Seats</option>
            <option value="available">Seats Open</option>
            <option value="waitlist">Waitlist</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-xl border border-white/10 bg-[#080B14] px-2.5 py-2 text-xs text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
          >
            <option value="soonest">Soonest</option>
            <option value="popular">Most Popular</option>
            <option value="seats">Most Seats</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          <EventCardSkeleton />
          <EventCardSkeleton />
          <EventCardSkeleton />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No events match your filters"
          description="Try clearing search keywords or switching category and availability filters."
          actionLabel="Clear Filters"
          onAction={() => {
            onSearchQueryChange('');
            setCategory('all');
            setDateFilter('all');
            setAvailability('all');
          }}
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              allEvents={events}
              registrations={registrations}
              userRegistration={registrations.find(
                (r) => r.eventId === event.id && r.userId === userId && r.status !== 'cancelled'
              )}
              onSelect={onSelectEvent}
            />
          ))}
        </div>
      )}
    </div>
  );
};

const MyRegistrationsView: React.FC<{
  userRegs: Registration[];
  events: EventItem[];
  conflicts: ReturnType<typeof useEventPulse>['userConflicts'];
  onSelectEvent: (e: EventItem) => void;
  onOpenTicket: (r: Registration, e: EventItem) => void;
  onRequestCancel: (r: Registration) => void;
}> = ({ userRegs, events, conflicts, onSelectEvent, onOpenTicket, onRequestCancel }) => {
  const [tab, setTab] = useState<'upcoming' | 'past' | 'cancelled'>('upcoming');

  const now = Date.now();
  const rows = userRegs
    .map((reg) => ({ reg, event: events.find((e) => e.id === reg.eventId) }))
    .filter((item): item is { reg: Registration; event: EventItem } => Boolean(item.event))
    .filter(({ reg, event }) => {
      if (tab === 'cancelled') return reg.status === 'cancelled';
      if (tab === 'past') {
        return (
          reg.status !== 'cancelled' &&
          (event.status === 'completed' || new Date(event.endAt).getTime() < now)
        );
      }
      return (
        reg.status !== 'cancelled' &&
        event.status !== 'completed' &&
        new Date(event.endAt).getTime() >= now
      );
    });

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">My Registrations</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Track confirmed seats, waitlist positions, past attendance, and cancellation history.
          </p>
        </div>

        <div className="flex rounded-xl border border-white/10 bg-[#101625] p-1">
          {(['upcoming', 'past', 'cancelled'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold capitalize transition ${
                tab === t ? 'bg-[#5865F2] text-white' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {conflicts.length > 0 && tab === 'upcoming' && (
        <div className="rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-4 text-xs text-[#FDE68A]">
          <span className="font-bold">Conflict Alert:</span> {conflicts.length} pair(s) of
          upcoming events have overlapping times. Consider cancelling one to avoid missing sessions.
        </div>
      )}

      {rows.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={`No ${tab} registrations`}
          description={
            tab === 'upcoming'
              ? 'You have no active upcoming event registrations.'
              : `No ${tab} registrations found in your account history.`
          }
        />
      ) : (
        <div className="space-y-3">
          {rows.map(({ reg, event }) => (
            <div
              key={reg.id}
              className="ep-card flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5"
            >
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <EventCoverImage
                  src={event.coverImage}
                  alt={event.title}
                  className="hidden h-16 w-24 shrink-0 rounded-xl sm:block"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        reg.checkedInAt
                          ? 'bg-[#22C55E]/15 text-[#22C55E]'
                          : reg.status === 'confirmed'
                            ? 'bg-[#5865F2]/15 text-[#A5B4FC]'
                            : reg.status === 'waitlisted'
                              ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                              : 'bg-[#EF4444]/15 text-[#FCA5A5]'
                      }`}
                    >
                      {reg.checkedInAt
                        ? 'Checked In'
                        : reg.status === 'waitlisted'
                          ? `Waitlisted #${reg.waitlistPosition ?? 1}`
                          : reg.status}
                    </span>
                    <span className="font-mono text-xs text-[#94A3B8]">
                      {reg.registrationCode}
                    </span>
                    {reg.promotedAt && (
                      <span className="rounded-full bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                        Auto-Promoted
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectEvent(event)}
                    className="mt-1 block truncate text-left text-base font-bold text-[#F8FAFC] hover:text-[#5865F2]"
                  >
                    {event.title}
                  </button>
                  <p className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                    <span>
                      {new Date(event.startAt).toLocaleDateString()} •{' '}
                      {new Date(event.startAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      {event.venue}
                    </span>
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {reg.status !== 'cancelled' && (
                  <>
                    <button
                      type="button"
                      onClick={() => onOpenTicket(reg, event)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4752C4]"
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Ticket &amp; QR
                    </button>
                    {tab === 'upcoming' && (
                      <button
                        type="button"
                        onClick={() => onRequestCancel(reg)}
                        className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-3.5 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20"
                      >
                        Cancel
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const MyTicketsView: React.FC<{
  activeRegs: Registration[];
  events: EventItem[];
  onOpenTicket: (r: Registration, e: EventItem) => void;
}> = ({ activeRegs, events, onOpenTicket }) => {
  const confirmed = activeRegs
    .filter((r) => r.status === 'confirmed')
    .map((reg) => ({ reg, event: events.find((e) => e.id === reg.eventId) }))
    .filter((item): item is { reg: Registration; event: EventItem } => Boolean(item.event));

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">My Digital QR Tickets</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Server-verified passes ready for gate camera scanning or registration ID check-in.
        </p>
      </div>

      {confirmed.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title="No active QR tickets"
          description="Confirmed registrations automatically generate digital QR passes here."
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {confirmed.map(({ reg, event }) => {
            const payload = JSON.stringify({
              registrationCode: reg.registrationCode,
              qrToken: reg.qrToken,
            });
            return (
              <div key={reg.id} className="ep-card overflow-hidden p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-[#5865F2]">
                      {reg.registrationCode}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                        reg.checkedInAt
                          ? 'bg-[#22C55E]/15 text-[#22C55E]'
                          : 'bg-[#5865F2]/15 text-[#A5B4FC]'
                      }`}
                    >
                      {reg.checkedInAt && <CheckCircle2 className="h-3 w-3" />}
                      {reg.checkedInAt ? 'Checked In' : 'Active Pass'}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-bold text-[#F8FAFC]">{event.title}</h3>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">
                    {new Date(event.startAt).toLocaleDateString()} • {event.venue}
                  </p>
                </div>

                <div className="my-5 flex justify-center rounded-2xl border border-white/10 bg-[#080B14] p-4">
                  <QrCodeDisplay value={payload} size={156} />
                </div>

                <button
                  type="button"
                  onClick={() => onOpenTicket(reg, event)}
                  className="w-full rounded-xl border border-white/10 bg-[#101625] py-2 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#5865F2]/50 hover:bg-[#1B253D]"
                >
                  Open Full Ticket Pass
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

const ParticipantNotificationsView: React.FC<{
  notifications: ReturnType<typeof useEventPulse>['userNotifications'];
  onMarkRead: (id: string) => void;
  onMarkAll: () => void;
}> = ({ notifications, onMarkRead, onMarkAll }) => (
  <div className="space-y-6 animate-fade-slide-up">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Notifications</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Waitlist promotions, registration confirmations, conflict warnings, and organizer broadcasts.
        </p>
      </div>
      {notifications.length > 0 && (
        <button
          type="button"
          onClick={onMarkAll}
          className="rounded-xl border border-white/10 bg-[#151D30] px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-white/5"
        >
          Mark all as read
        </button>
      )}
    </div>

    {notifications.length === 0 ? (
      <EmptyState
        icon={Bell}
        title="You're all caught up"
        description="Notifications for seat confirmations, waitlist promotions, and event broadcasts appear here."
      />
    ) : (
      <div className="space-y-3">
        {notifications.map((n) => (
          <div
            key={n.id}
            onClick={() => onMarkRead(n.id)}
            className={`ep-card cursor-pointer p-4 transition hover:border-[#5865F2]/40 ${
              !n.read ? 'border-[#5865F2]/40 bg-[#151D30]' : 'opacity-80'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-[#5865F2]/15 px-2 py-0.5 text-[10px] font-bold uppercase text-[#A5B4FC]">
                    {n.type.replace('_', ' ')}
                  </span>
                  <span className="text-[11px] text-[#64748B]">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-[#F8FAFC]">{n.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{n.message}</p>
              </div>
              {!n.read && <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[#5865F2]" />}
            </div>
          </div>
        ))}
      </div>
    )}
  </div>
);

const ParticipantProfileView: React.FC<{
  profile: NonNullable<ReturnType<typeof useEventPulse>['currentUser']>;
  onSave: ReturnType<typeof useEventPulse>['updateProfile'];
}> = ({ profile, onSave }) => {
  const [fullName, setFullName] = useState(profile.fullName);
  const [organization, setOrganization] = useState(profile.organization);
  const [jobTitle, setJobTitle] = useState(profile.jobTitle);
  const [interests, setInterests] = useState<EventCategory[]>(profile.interests);

  const toggle = (cat: EventCategory) => {
    setInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    onSave({
      fullName: fullName.trim(),
      organization: organization.trim(),
      jobTitle: jobTitle.trim(),
      interests,
    });
  };

  return (
    <div className="max-w-2xl space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Profile &amp; Interests</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Update your attendee details and select interests for transparent Smart Recommendations.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="ep-card space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Full Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Email (Read-Only)</label>
            <input
              type="email"
              disabled
              value={profile.email}
              className="mt-1.5 w-full rounded-xl border border-white/5 bg-[#080B14]/60 px-3.5 py-2.5 text-sm text-[#64748B]"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Organization</label>
            <input
              type="text"
              value={organization}
              onChange={(e) => setOrganization(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Job Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#94A3B8] mb-2">
            Selected Event Interests
          </label>
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => {
              const active = interests.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggle(cat)}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? 'border-[#5865F2] bg-[#5865F2]/20 text-[#C7D2FE]'
                      : 'border-white/10 bg-[#080B14] text-[#94A3B8] hover:text-[#F8FAFC]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            className="rounded-xl bg-[#5865F2] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4752C4]"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
};
