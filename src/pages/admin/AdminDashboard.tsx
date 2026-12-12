import React, { useMemo, useState } from 'react';
import { Link, Route, Routes, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  CalendarPlus,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Eye,
  LayoutDashboard,
  Megaphone,
  Plus,
  QrCode,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DashboardLayout, type NavItem } from '@/components/layout/DashboardLayout';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { EventCoverImage } from '@/components/ui/EventCoverImage';
import { QrTicketModal } from '@/components/ui/QrTicketModal';
import { type CreateEventInput, useEventPulse } from '@/context/EventPulseContext';
import {
  computeCrowdFlowMetrics,
  computeEventTrustScore,
  exportParticipantsCsv,
} from '@/lib/crowdflow';
import { CrowdFlowModule } from '@/pages/admin/CrowdFlowModule';
import { QrCheckInModule } from '@/pages/admin/QrCheckInModule';
import type {
  AnnouncementSeverity,
  EventCategory,
  EventItem,
  Registration,
} from '@/types/eventpulse';

const CATEGORIES: EventCategory[] = [
  'Technology & AI',
  'Design & Product',
  'Startup & VC',
  'Developer Summit',
  'Workshop & Lab',
  'Community & Networking',
];

const PRESET_COVERS = [
  'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80',
  'https://images.unsplash.com/photo-1591115765373-5207764f72e7?auto=format&fit=crop&w=1200&q=80',
];

export const AdminDashboard: React.FC = () => {
  const {
    currentUser,
    events,
    registrations,
    checkIns,
    unreadNotificationCount,
  } = useEventPulse();

  const navigate = useNavigate();
  const [globalSearch, setGlobalSearch] = useState('');
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);

  if (!currentUser) return null;

  const navItems: NavItem[] = [
    { label: 'Dashboard', to: '/admin', icon: LayoutDashboard },
    { label: 'Manage Events', to: '/admin/events', icon: SlidersHorizontal },
    { label: 'Create Event', to: '/admin/create', icon: CalendarPlus },
    { label: 'Participants', to: '/admin/participants', icon: Users },
    { label: 'QR Check-in', to: '/admin/checkin', icon: QrCode },
    { label: 'CrowdFlow', to: '/admin/crowdflow', icon: Activity },
    { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
    {
      label: 'Notifications',
      to: '/admin/notifications',
      icon: Bell,
      badge: unreadNotificationCount,
    },
    { label: 'Settings', to: '/admin/settings', icon: Settings },
  ];

  return (
    <DashboardLayout
      navItems={navItems}
      portalLabel="Organizer / Admin"
      searchPlaceholder="Search events or participants..."
      searchValue={globalSearch}
      onSearchChange={setGlobalSearch}
      notificationsPath="/admin/notifications"
    >
      <Routes>
        <Route
          index
          element={
            <AdminOverview
              events={events}
              registrations={registrations}
              checkInsCount={checkIns.length}
            />
          }
        />
        <Route
          path="events"
          element={
            <ManageEventsView
              searchQuery={globalSearch}
              onEdit={(ev) => {
                setEditingEvent(ev);
                navigate('/admin/create');
              }}
            />
          }
        />
        <Route
          path="create"
          element={
            <CreateOrEditEventView
              key={editingEvent?.id ?? 'new'}
              editingEvent={editingEvent}
              onClearEdit={() => setEditingEvent(null)}
              onSaved={() => {
                setEditingEvent(null);
                navigate('/admin/events');
              }}
            />
          }
        />
        <Route
          path="participants"
          element={<ParticipantsView searchQuery={globalSearch} />}
        />
        <Route path="checkin" element={<QrCheckInModule />} />
        <Route path="crowdflow" element={<CrowdFlowModule />} />
        <Route path="analytics" element={<AdminAnalyticsView />} />
        <Route path="notifications" element={<AdminNotificationsAndBroadcastView />} />
        <Route path="settings" element={<AdminSettingsView />} />
      </Routes>
    </DashboardLayout>
  );
};

// ============================================================================
// ADMIN OVERVIEW
// ============================================================================

const AdminOverview: React.FC<{
  events: EventItem[];
  registrations: Registration[];
  checkInsCount: number;
}> = ({ events, registrations, checkInsCount }) => {
  const activeEvents = events.filter((e) => e.status === 'published');
  const activeRegistrations = registrations.filter((r) => r.status !== 'cancelled');
  const confirmedRegistrations = registrations.filter((r) => r.status === 'confirmed');
  const avgAttendancePct =
    confirmedRegistrations.length > 0
      ? Math.round(
          (confirmedRegistrations.filter((r) => Boolean(r.checkedInAt)).length /
            confirmedRegistrations.length) *
            100
        )
      : 0;

  const recentRegistrations = [...registrations]
    .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime())
    .slice(0, 6);

  const upcomingEvents = activeEvents
    .filter((e) => new Date(e.endAt).getTime() >= Date.now())
    .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime())
    .slice(0, 4);

  const trendData = useMemo(() => {
    const byDate = new Map<string, { date: string; Registrations: number; CheckIns: number }>();
    const sorted = [...registrations].sort(
      (a, b) => new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime()
    );
    sorted.forEach((r) => {
      const label = new Date(r.registeredAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
      });
      const existing = byDate.get(label) ?? { date: label, Registrations: 0, CheckIns: 0 };
      existing.Registrations += 1;
      if (r.checkedInAt) existing.CheckIns += 1;
      byDate.set(label, existing);
    });
    return Array.from(byDate.values()).slice(-8);
  }, [registrations]);

  const eventAttendanceBars = useMemo(
    () =>
      events
        .filter((e) => e.status === 'published' || e.status === 'completed')
        .slice(0, 5)
        .map((e) => {
          const m = computeCrowdFlowMetrics(e, registrations);
          const firstWord = e.title.split(' ')[0].replace(/[:,-]/g, '');
          return {
            name: firstWord.length > 10 ? `${firstWord.slice(0, 9)}…` : firstWord,
            Confirmed: m.confirmedCount,
            CheckedIn: m.checkedInCount,
          };
        }),
    [events, registrations]
  );

  return (
    <div className="space-y-8 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Organizer Command Center</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Live overview of event capacity, CrowdFlow queues, registrations, and check-ins.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/admin/crowdflow"
            className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#151D30] px-4 py-2.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#5865F2]/50"
          >
            <Activity className="h-4 w-4 text-[#5865F2]" />
            Open CrowdFlow
          </Link>
          <Link
            to="/admin/create"
            className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-xs font-semibold text-white shadow-glow-blue hover:bg-[#4752C4]"
          >
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </div>
      </div>

      {/* 5 Core KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Total Events</p>
          <p className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">{events.length}</p>
          <p className="mt-1 text-xs text-[#94A3B8]">All statuses</p>
        </div>
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Active Published</p>
          <p className="mt-2 text-3xl font-extrabold text-[#5865F2]">{activeEvents.length}</p>
          <p className="mt-1 text-xs text-[#A5B4FC]">Live for registration</p>
        </div>
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Total Registrations</p>
          <p className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">
            {activeRegistrations.length}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">Confirmed + waitlisted</p>
        </div>
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Total Check-Ins</p>
          <p className="mt-2 text-3xl font-extrabold text-[#22C55E]">{checkInsCount}</p>
          <p className="mt-1 text-xs text-[#86EFAC]">Gate verified</p>
        </div>
        <div className="ep-card p-5">
          <p className="text-xs font-medium text-[#94A3B8]">Avg Attendance Rate</p>
          <p className="mt-2 text-3xl font-extrabold text-[#9B6DFF]">{avgAttendancePct}%</p>
          <p className="mt-1 text-xs text-[#DDD6FE]">Checked-in / confirmed</p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="ep-card p-6">
          <h2 className="text-sm font-bold text-[#F8FAFC] mb-4">Registration Trends Over Time</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trendData} margin={{ top: 8, right: 12, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="adminRegGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#5865F2" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#5865F2" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="date" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101625',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="Registrations"
                  stroke="#5865F2"
                  strokeWidth={2}
                  fill="url(#adminRegGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ep-card p-6">
          <h2 className="text-sm font-bold text-[#F8FAFC] mb-4">
            Attendance Comparison by Event
          </h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={eventAttendanceBars}
                margin={{ top: 8, right: 12, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101625',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Confirmed" fill="#5865F2" radius={[6, 6, 0, 0]} />
                <Bar dataKey="CheckedIn" fill="#22C55E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Upcoming Events & Recent Registrations */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="ep-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#F8FAFC]">Upcoming Events Capacity</h2>
            <Link to="/admin/events" className="text-xs font-semibold text-[#5865F2] hover:underline">
              Manage all
            </Link>
          </div>
          <div className="space-y-3">
            {upcomingEvents.map((ev) => {
              const m = computeCrowdFlowMetrics(ev, registrations);
              return (
                <div
                  key={ev.id}
                  className="rounded-xl border border-white/10 bg-[#080B14] p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-bold text-[#F8FAFC]">{ev.title}</p>
                    <span className="font-mono text-[11px] text-[#94A3B8]">
                      {m.confirmedCount}/{m.capacity}
                      {m.waitlistCount > 0 ? ` (+${m.waitlistCount} WL)` : ''}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#151D30]">
                    <div
                      className={`h-full rounded-full ${
                        m.isFull ? 'bg-[#EF4444]' : 'bg-[#5865F2]'
                      }`}
                      style={{ width: `${m.occupancyPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="ep-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-[#F8FAFC]">Recent Registrations</h2>
            <Link
              to="/admin/participants"
              className="text-xs font-semibold text-[#5865F2] hover:underline"
            >
              View roster
            </Link>
          </div>
          <div className="space-y-2.5">
            {recentRegistrations.map((reg) => {
              const ev = events.find((e) => e.id === reg.eventId);
              return (
                <div
                  key={reg.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#F8FAFC]">
                      {reg.participantName}
                    </p>
                    <p className="truncate text-[11px] text-[#94A3B8]">
                      {ev?.title ?? reg.eventId}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      reg.status === 'confirmed'
                        ? 'bg-[#22C55E]/15 text-[#22C55E]'
                        : reg.status === 'waitlisted'
                          ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                          : 'bg-[#EF4444]/15 text-[#FCA5A5]'
                    }`}
                  >
                    {reg.status}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// MANAGE EVENTS
// ============================================================================

const ManageEventsView: React.FC<{
  searchQuery: string;
  onEdit: (event: EventItem) => void;
}> = ({ searchQuery, onEdit }) => {
  const { events, registrations, setEventStatus, deleteEvent } = useEventPulse();
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [deleteTarget, setDeleteTarget] = useState<EventItem | null>(null);

  const filtered = events.filter((ev) => {
    if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.category.toLowerCase().includes(q) ||
        ev.venue.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Manage Events</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Publish, unpublish, edit capacities, cancel, or delete events safely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-white/15 bg-[#101625] px-3 py-2 text-xs font-semibold text-[#F8FAFC]"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <Link
            to="/admin/create"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4752C4]"
          >
            <Plus className="h-4 w-4" />
            New Event
          </Link>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={SlidersHorizontal}
          title="No matching events"
          description="Try switching status filters or create a new event."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((ev) => {
            const m = computeCrowdFlowMetrics(ev, registrations);
            return (
              <div
                key={ev.id}
                className="ep-card flex flex-wrap items-center justify-between gap-4 p-4"
              >
                <div className="flex items-center gap-4 min-w-0 flex-1">
                  <EventCoverImage
                    src={ev.coverImage}
                    alt={ev.title}
                    className="hidden h-16 w-24 shrink-0 rounded-xl sm:block"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          ev.status === 'published'
                            ? 'bg-[#22C55E]/15 text-[#22C55E]'
                            : ev.status === 'draft'
                              ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                              : ev.status === 'cancelled'
                                ? 'bg-[#EF4444]/15 text-[#FCA5A5]'
                                : 'bg-[#5865F2]/15 text-[#A5B4FC]'
                        }`}
                      >
                        {ev.status}
                      </span>
                      <span className="text-[11px] text-[#94A3B8]">{ev.category}</span>
                    </div>
                    <h3 className="mt-1 truncate text-sm font-bold text-[#F8FAFC]">{ev.title}</h3>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">
                      {new Date(ev.startAt).toLocaleDateString()} • {ev.venue} •{' '}
                      <span className="font-mono text-[#F8FAFC]">
                        {m.confirmedCount}/{m.capacity}
                      </span>{' '}
                      confirmed
                      {m.waitlistCount > 0 && ` (${m.waitlistCount} waitlisted)`}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onEdit(ev)}
                    className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-[#080B14] px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#5865F2]/50"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  {ev.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => setEventStatus(ev.id, 'published')}
                      className="rounded-xl bg-[#22C55E]/15 px-3 py-1.5 text-xs font-semibold text-[#22C55E] hover:bg-[#22C55E]/25"
                    >
                      Publish
                    </button>
                  )}
                  {ev.status === 'published' && (
                    <button
                      type="button"
                      onClick={() => setEventStatus(ev.id, 'draft')}
                      className="rounded-xl bg-[#F59E0B]/15 px-3 py-1.5 text-xs font-semibold text-[#F59E0B] hover:bg-[#F59E0B]/25"
                    >
                      Unpublish
                    </button>
                  )}
                  {ev.status !== 'cancelled' && ev.status !== 'completed' && (
                    <button
                      type="button"
                      onClick={() => setEventStatus(ev.id, 'cancelled')}
                      className="rounded-xl border border-[#EF4444]/30 bg-[#EF4444]/10 px-3 py-1.5 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20"
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(ev)}
                    aria-label={`Delete ${ev.title}`}
                    className="rounded-xl border border-white/10 bg-[#080B14] p-1.5 text-[#94A3B8] hover:border-[#EF4444]/50 hover:text-[#EF4444]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        danger
        title={`Delete "${deleteTarget?.title}"?`}
        description="Permanently removes this event and its associated registration records. Consider cancelling instead if you need to notify attendees."
        confirmLabel="Delete Event"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteEvent(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

// ============================================================================
// CREATE OR EDIT EVENT
// ============================================================================

const toLocalDatetimeInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
};

const CreateOrEditEventView: React.FC<{
  editingEvent: EventItem | null;
  onClearEdit: () => void;
  onSaved: () => void;
}> = ({ editingEvent, onClearEdit, onSaved }) => {
  const { createEvent, updateEvent } = useEventPulse();

  const defaultStart = toLocalDatetimeInput(
    editingEvent?.startAt ?? new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString()
  );
  const defaultEnd = toLocalDatetimeInput(
    editingEvent?.endAt ?? new Date(Date.now() + 7 * 24 * 3600 * 1000 + 3 * 3600 * 1000).toISOString()
  );
  const defaultDeadline = toLocalDatetimeInput(
    editingEvent?.registrationDeadline ??
      new Date(Date.now() + 6 * 24 * 3600 * 1000).toISOString()
  );

  const [title, setTitle] = useState(editingEvent?.title ?? '');
  const [subtitle, setSubtitle] = useState(editingEvent?.subtitle ?? '');
  const [description, setDescription] = useState(editingEvent?.description ?? '');
  const [category, setCategory] = useState<EventCategory>(
    editingEvent?.category ?? 'Technology & AI'
  );
  const [tagsRaw, setTagsRaw] = useState(editingEvent?.tags.join(', ') ?? 'AI, Cloud, Engineering');
  const [venue, setVenue] = useState(editingEvent?.venue ?? '');
  const [city, setCity] = useState(editingEvent?.city ?? 'San Francisco, CA');
  const [isVirtual, setIsVirtual] = useState(editingEvent?.isVirtual ?? false);
  const [startAt, setStartAt] = useState(defaultStart);
  const [endAt, setEndAt] = useState(defaultEnd);
  const [registrationDeadline, setRegistrationDeadline] = useState(defaultDeadline);
  const [capacity, setCapacity] = useState(editingEvent?.capacity ?? 50);
  const [coverImage, setCoverImage] = useState(editingEvent?.coverImage ?? PRESET_COVERS[0]);
  const [error, setError] = useState('');

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCoverImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (status: 'published' | 'draft') => {
    setError('');
    if (!title.trim() || !description.trim() || !venue.trim()) {
      setError('Event title, description, and venue are required.');
      return;
    }
    if (capacity < 1) {
      setError('Capacity must be at least 1 seat.');
      return;
    }
    const startMs = Date.parse(startAt);
    const endMs = Date.parse(endAt);
    const deadlineMs = Date.parse(registrationDeadline);
    if (Number.isNaN(startMs) || Number.isNaN(endMs) || Number.isNaN(deadlineMs)) {
      setError('Please provide valid start, end, and registration deadline dates.');
      return;
    }
    const startIso = new Date(startMs).toISOString();
    const endIso = new Date(endMs).toISOString();
    const deadlineIso = new Date(deadlineMs).toISOString();

    if (endMs <= startMs) {
      setError('End date/time must be after the start date/time.');
      return;
    }

    const payload: CreateEventInput = {
      title: title.trim(),
      subtitle: subtitle.trim() || 'Curated live technical & community gathering',
      description: description.trim(),
      category,
      tags: tagsRaw
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      venue: venue.trim(),
      city: isVirtual ? 'Virtual' : city.trim() || 'TBD',
      isVirtual,
      startAt: startIso,
      endAt: endIso,
      registrationDeadline: deadlineIso,
      capacity: Number(capacity),
      status,
      coverImage: coverImage.trim() || PRESET_COVERS[0],
    };

    if (editingEvent) {
      updateEvent(editingEvent.id, payload);
    } else {
      createEvent(payload);
    }
    onSaved();
  };

  return (
    <div className="max-w-3xl space-y-6 animate-fade-slide-up">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">
            {editingEvent ? 'Edit Event' : 'Create New Event'}
          </h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Configure capacity limits, registration deadlines, and cover artwork.
          </p>
        </div>
        {editingEvent && (
          <button
            type="button"
            onClick={onClearEdit}
            className="rounded-xl border border-white/10 px-3 py-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC]"
          >
            Switch to New Event
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3.5 text-xs text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="ep-card space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#94A3B8]">Event Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Distributed Systems & Edge AI Workshop"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#94A3B8]">Short Subtitle</label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="One-line value proposition for event cards"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-[#94A3B8]">Description *</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Agenda, speakers, prerequisites, and attendee takeaways..."
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as EventCategory)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">
              Capacity (CrowdFlow Limit) *
            </label>
            <input
              type="number"
              min={1}
              max={10000}
              value={capacity}
              onChange={(e) => setCapacity(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Venue *</label>
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Pier 27 Innovation Hall"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">City</label>
            <input
              type="text"
              disabled={isVirtual}
              value={isVirtual ? 'Virtual' : city}
              onChange={(e) => setCity(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] disabled:opacity-50"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Starts At *</label>
            <input
              type="datetime-local"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Ends At *</label>
            <input
              type="datetime-local"
              value={endAt}
              onChange={(e) => setEndAt(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">
              Registration Deadline *
            </label>
            <input
              type="datetime-local"
              value={registrationDeadline}
              onChange={(e) => setRegistrationDeadline(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">
              Tags (comma separated)
            </label>
            <input
              type="text"
              value={tagsRaw}
              onChange={(e) => setTagsRaw(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC]"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-[#F8FAFC] cursor-pointer">
          <input
            type="checkbox"
            checked={isVirtual}
            onChange={(e) => setIsVirtual(e.target.checked)}
            className="h-4 w-4 rounded border-white/20 bg-[#080B14] accent-[#5865F2]"
          />
          This is a virtual / remote event
        </label>

        {/* Cover Image Upload & Preview */}
        <div className="border-t border-white/10 pt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-[#94A3B8]">Event Cover Image</label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/10 bg-[#080B14] px-3 py-1.5 text-xs font-semibold text-[#F8FAFC] hover:border-[#5865F2]/50">
              <Upload className="h-3.5 w-3.5 text-[#5865F2]" />
              Upload Image File
              <input type="file" accept="image/*" onChange={handleCoverUpload} className="hidden" />
            </label>
          </div>
          <input
            type="url"
            value={coverImage}
            onChange={(e) => setCoverImage(e.target.value)}
            placeholder="https://..."
            className="w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2 text-xs text-[#F8FAFC]"
          />
          <div className="flex flex-wrap gap-2">
            {PRESET_COVERS.map((url, idx) => (
              <button
                key={url}
                type="button"
                onClick={() => setCoverImage(url)}
                className={`rounded-lg border px-2.5 py-1 text-[11px] ${
                  coverImage === url
                    ? 'border-[#5865F2] bg-[#5865F2]/20 text-[#C7D2FE]'
                    : 'border-white/10 bg-[#080B14] text-[#94A3B8]'
                }`}
              >
                Preset #{idx + 1}
              </button>
            ))}
          </div>
          <EventCoverImage
            src={coverImage}
            alt="Cover preview"
            className="h-40 w-full rounded-xl border border-white/10"
          />
        </div>

        <div className="flex flex-wrap justify-end gap-3 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() => handleSubmit('draft')}
            className="rounded-xl border border-white/15 bg-[#080B14] px-4 py-2.5 text-xs font-semibold text-[#F8FAFC] hover:bg-white/5"
          >
            Save as Draft
          </button>
          <button
            type="button"
            onClick={() => handleSubmit('published')}
            className="rounded-xl bg-[#5865F2] px-5 py-2.5 text-xs font-semibold text-white shadow-glow-blue hover:bg-[#4752C4]"
          >
            {editingEvent ? 'Save & Publish Updates' : 'Publish Event Live'}
          </button>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// PARTICIPANT MANAGEMENT + CSV EXPORT
// ============================================================================

const ParticipantsView: React.FC<{ searchQuery: string }> = ({ searchQuery }) => {
  const { events, registrations, cancelRegistration } = useEventPulse();

  const [localSearch, setLocalSearch] = useState('');
  const [eventFilter, setEventFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [ticketModal, setTicketModal] = useState<{
    reg: Registration;
    event: EventItem;
  } | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Registration | null>(null);

  const query = (localSearch || searchQuery).trim().toLowerCase();

  const filtered = registrations.filter((r) => {
    if (eventFilter !== 'all' && r.eventId !== eventFilter) return false;
    if (statusFilter === 'checked_in' && !r.checkedInAt) return false;
    if (
      statusFilter !== 'all' &&
      statusFilter !== 'checked_in' &&
      r.status !== statusFilter
    ) {
      return false;
    }
    if (query) {
      const hit =
        r.participantName.toLowerCase().includes(query) ||
        r.participantEmail.toLowerCase().includes(query) ||
        r.registrationCode.toLowerCase().includes(query);
      if (!hit) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Participant Directory</h1>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Inspect registrations, check-in states, trigger waitlist promotions, or export CSV.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportParticipantsCsv(filtered, events)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4752C4]"
        >
          <Download className="h-4 w-4" />
          Export CSV ({filtered.length})
        </button>
      </div>

      {/* Filters */}
      <div className="ep-card grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={localSearch}
            onChange={(e) => setLocalSearch(e.target.value)}
            placeholder="Filter name, email, or EP ID..."
            className="w-full rounded-xl border border-white/10 bg-[#080B14] py-2 pl-9 pr-3 text-xs text-[#F8FAFC]"
          />
        </div>
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-xs text-[#F8FAFC]"
        >
          <option value="all">All Events</option>
          {events.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-xs text-[#F8FAFC]"
        >
          <option value="all">All Statuses</option>
          <option value="confirmed">Confirmed</option>
          <option value="waitlisted">Waitlisted</option>
          <option value="checked_in">Checked In</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </div>

      {/* Data Table */}
      <div className="ep-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#101625] text-[11px] uppercase tracking-wider text-[#94A3B8]">
              <tr>
                <th className="px-5 py-3.5">Registration ID</th>
                <th className="px-5 py-3.5">Participant</th>
                <th className="px-5 py-3.5">Event</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Check-In</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[#64748B]">
                    No participants match the selected criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((reg) => {
                  const ev = events.find((e) => e.id === reg.eventId);
                  return (
                    <tr key={reg.id} className="hover:bg-white/[0.02]">
                      <td className="px-5 py-3.5 font-mono font-semibold text-[#5865F2]">
                        {reg.registrationCode}
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#F8FAFC]">{reg.participantName}</p>
                        <p className="text-[11px] text-[#94A3B8]">{reg.participantEmail}</p>
                      </td>
                      <td className="px-5 py-3.5 text-[#CBD5E1]">{ev?.title ?? reg.eventId}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                            reg.status === 'confirmed'
                              ? 'bg-[#22C55E]/15 text-[#22C55E]'
                              : reg.status === 'waitlisted'
                                ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                                : 'bg-[#EF4444]/15 text-[#FCA5A5]'
                          }`}
                        >
                          {reg.status === 'waitlisted'
                            ? `Waitlist #${reg.waitlistPosition ?? 1}`
                            : reg.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        {reg.checkedInAt ? (
                          <span className="inline-flex items-center gap-1 text-[#22C55E]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verified
                          </span>
                        ) : (
                          <span className="text-[#64748B]">Pending</span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {ev && (
                            <button
                              type="button"
                              onClick={() => setTicketModal({ reg, event: ev })}
                              className="rounded-lg border border-white/10 bg-[#080B14] px-2.5 py-1 text-[11px] font-medium text-[#F8FAFC] hover:border-[#5865F2]/50"
                            >
                              <Eye className="inline h-3 w-3 mr-1" />
                              Details
                            </button>
                          )}
                          {reg.status !== 'cancelled' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(reg)}
                              className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-2.5 py-1 text-[11px] font-medium text-[#FCA5A5] hover:bg-[#EF4444]/20"
                            >
                              <XCircle className="inline h-3 w-3 mr-1" />
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <QrTicketModal
        open={Boolean(ticketModal)}
        registration={ticketModal?.reg ?? null}
        event={ticketModal?.event ?? null}
        onClose={() => setTicketModal(null)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        title={`Cancel ${cancelTarget?.participantName ?? 'Participant'}?`}
        description="Cancelling a confirmed participant preserves history and triggers automatic CrowdFlow waitlist promotion."
        confirmLabel="Cancel Registration"
        onCancel={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (cancelTarget) await cancelRegistration(cancelTarget.id);
          setCancelTarget(null);
        }}
      />
    </div>
  );
};

// ============================================================================
// ANALYTICS & TRUST SCORE
// ============================================================================

const PIE_COLORS = ['#5865F2', '#9B6DFF', '#22C55E', '#F59E0B', '#38BDF8', '#EC4899'];

const AdminAnalyticsView: React.FC = () => {
  const { events, registrations } = useEventPulse();

  const eventFunnelData = useMemo(
    () =>
      events
        .filter((e) => e.status !== 'draft')
        .map((ev) => {
          const m = computeCrowdFlowMetrics(ev, registrations);
          const firstWord = ev.title.split(' ')[0].replace(/[:,-]/g, '');
          return {
            name: firstWord.length > 10 ? `${firstWord.slice(0, 9)}…` : firstWord,
            Confirmed: m.confirmedCount,
            Waitlisted: m.waitlistCount,
            CheckedIn: m.checkedInCount,
          };
        }),
    [events, registrations]
  );

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<string, number>();
    registrations
      .filter((r) => r.status !== 'cancelled')
      .forEach((r) => {
        const ev = events.find((e) => e.id === r.eventId);
        const cat = ev?.category ?? 'Other';
        counts.set(cat, (counts.get(cat) ?? 0) + 1);
      });
    return Array.from(counts.entries()).map(([name, value]) => ({ name, value }));
  }, [events, registrations]);

  const organizers = useMemo(() => {
    const map = new Map<string, { id: string; name: string; org: string }>();
    events.forEach((e) => {
      if (!map.has(e.organizerId)) {
        map.set(e.organizerId, { id: e.organizerId, name: e.organizerName, org: e.organizerOrg });
      }
    });
    return Array.from(map.values()).map((o) => ({
      ...o,
      trust: computeEventTrustScore(o.id, events, registrations),
    }));
  }, [events, registrations]);

  return (
    <div className="space-y-8 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Real-Time Event Analytics</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          All metrics are computed dynamically from live registrations, waitlists, and check-ins.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="ep-card p-6 lg:col-span-2">
          <h2 className="text-sm font-bold text-[#F8FAFC] mb-4">
            Conversion Funnel: Confirmed vs Waitlisted vs Checked-In
          </h2>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={eventFunnelData} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101625',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="Confirmed" fill="#5865F2" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Waitlisted" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="CheckedIn" fill="#22C55E" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="ep-card p-6">
          <h2 className="text-sm font-bold text-[#F8FAFC] mb-4">Registrations by Category</h2>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={48}
                  outerRadius={78}
                  paddingAngle={4}
                >
                  {categoryBreakdown.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101625',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 space-y-1.5">
            {categoryBreakdown.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 text-[#CBD5E1]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  {item.name}
                </span>
                <span className="font-mono font-semibold text-[#F8FAFC]">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Transparent Trust Score Audit */}
      <div className="ep-card p-6">
        <div className="flex items-center gap-2 mb-4">
          <ShieldCheck className="h-5 w-5 text-[#22C55E]" />
          <h2 className="text-base font-bold text-[#F8FAFC]">
            Transparent Event Trust Score Telemetry
          </h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {organizers.map((org) => (
            <div key={org.id} className="rounded-xl border border-white/10 bg-[#080B14] p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#F8FAFC]">{org.name}</p>
                  <p className="text-xs text-[#94A3B8]">{org.org}</p>
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${
                    org.trust.status === 'verified'
                      ? 'bg-[#22C55E]/15 text-[#22C55E]'
                      : 'bg-white/5 text-[#94A3B8]'
                  }`}
                >
                  {org.trust.status === 'verified'
                    ? `${org.trust.score}/100 • ${org.trust.label}`
                    : org.trust.label}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{org.trust.reason}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// EMERGENCY BROADCAST & NOTIFICATIONS
// ============================================================================

const AdminNotificationsAndBroadcastView: React.FC = () => {
  const {
    events,
    announcements,
    userNotifications,
    sendEmergencyBroadcast,
    markNotificationRead,
    markAllNotificationsRead,
  } = useEventPulse();

  const activeEvents = events.filter((e) => e.status === 'published');
  const [targetEventId, setTargetEventId] = useState(activeEvents[0]?.id ?? '');
  const [severity, setSeverity] = useState<AnnouncementSeverity>('venue_change');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');

  const handleBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetEventId || !title.trim() || !message.trim()) return;
    sendEmergencyBroadcast({
      eventId: targetEventId,
      severity,
      title,
      message,
    });
    setTitle('');
    setMessage('');
  };

  return (
    <div className="space-y-8 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">
          Emergency Broadcast &amp; Notifications
        </h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Deliver urgent venue updates, postponements, or cancellations directly to registered
          attendees.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleBroadcast} className="ep-card p-6 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
            <Megaphone className="h-4 w-4 text-[#F59E0B]" />
            Send Emergency Broadcast
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Target Event</label>
            <select
              value={targetEventId}
              onChange={(e) => setTargetEventId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3 py-2.5 text-xs text-[#F8FAFC]"
            >
              {activeEvents.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Update Type</label>
            <select
              value={severity}
              onChange={(e) => setSeverity(e.target.value as AnnouncementSeverity)}
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3 py-2.5 text-xs text-[#F8FAFC]"
            >
              <option value="info">General Info Update</option>
              <option value="venue_change">Venue Change</option>
              <option value="postponed">Event Postponed</option>
              <option value="cancelled">Cancellation Notice</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Headline *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Room Moved to Hall B (West Wing)"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-xs text-[#F8FAFC]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#94A3B8]">Broadcast Message *</label>
            <textarea
              rows={3}
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Clear instructions for registered and waitlisted participants..."
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-xs text-[#F8FAFC]"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-[#5865F2] py-2.5 text-xs font-semibold text-white hover:bg-[#4752C4]"
          >
            Broadcast to Registered Participants
          </button>
        </form>

        <div className="space-y-6">
          <div className="ep-card p-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#F8FAFC]">Admin Alerts</h2>
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="text-xs font-semibold text-[#5865F2] hover:underline"
              >
                Mark all read
              </button>
            </div>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {userNotifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => markNotificationRead(n.id)}
                  className={`cursor-pointer rounded-xl border border-white/10 bg-[#080B14] p-3 ${
                    !n.read ? 'border-[#5865F2]/40' : 'opacity-75'
                  }`}
                >
                  <p className="text-xs font-bold text-[#F8FAFC]">{n.title}</p>
                  <p className="mt-1 text-[11px] text-[#94A3B8]">{n.message}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="ep-card p-6">
            <h2 className="text-sm font-bold text-[#F8FAFC] mb-3">
              Sent Broadcast Log ({announcements.length})
            </h2>
            <div className="space-y-2.5 max-h-52 overflow-y-auto">
              {announcements.map((a) => (
                <div key={a.id} className="rounded-xl border border-white/10 bg-[#080B14] p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase text-[#F59E0B]">
                      {a.severity.replace('_', ' ')}
                    </span>
                    <span className="text-[10px] text-[#64748B]">
                      {new Date(a.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-bold text-[#F8FAFC]">{a.title}</p>
                  <p className="mt-0.5 text-[11px] text-[#94A3B8]">{a.eventTitle}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// SETTINGS & DATABASE SETUP STATUS
// ============================================================================

const AdminSettingsView: React.FC = () => {
  const { mode, currentUser, resetDemoWorkspace } = useEventPulse();

  return (
    <div className="max-w-3xl space-y-6 animate-fade-slide-up">
      <div>
        <h1 className="text-2xl font-extrabold text-[#F8FAFC]">Platform Settings &amp; Backend</h1>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Inspect runtime persistence mode, Supabase SQL schema readiness, and demo controls.
        </p>
      </div>

      <div className="ep-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Database className="h-5 w-5 text-[#5865F2]" />
            <div>
              <h2 className="text-sm font-bold text-[#F8FAFC]">Persistence Runtime</h2>
              <p className="text-xs text-[#94A3B8]">
                {mode === 'supabase'
                  ? 'Supabase Auth configured; table persistence & Realtime sync use demo/local state until RPC data adapters are connected.'
                  : 'Running in persistent local Demo Mode (VITE_SUPABASE_URL not configured).'}
              </p>
            </div>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              mode === 'supabase'
                ? 'bg-[#22C55E]/15 text-[#22C55E]'
                : 'bg-[#F59E0B]/15 text-[#F59E0B]'
            }`}
          >
            {mode === 'supabase' ? 'Production Supabase' : 'Local Demo Mode'}
          </span>
        </div>

        <div className="rounded-xl border border-white/10 bg-[#080B14] p-4 text-xs text-[#CBD5E1] space-y-2">
          <p className="font-semibold text-[#F8FAFC]">Production Supabase Integration Checklist:</p>
          <p>
            1. Execute <span className="font-mono text-[#A5B4FC]">supabase/schema.sql</span> in your
            Supabase SQL Editor to create the 6 relational tables, RLS policies, and atomic{' '}
            <span className="font-mono text-[#A5B4FC]">register_for_event</span> /{' '}
            <span className="font-mono text-[#A5B4FC]">cancel_registration_with_promotion</span>{' '}
            functions.
          </p>
          <p>
            2. Add <span className="font-mono text-[#A5B4FC]">VITE_SUPABASE_URL</span> and{' '}
            <span className="font-mono text-[#A5B4FC]">VITE_SUPABASE_ANON_KEY</span> to your{' '}
            <span className="font-mono text-[#A5B4FC]">.env</span> file (never expose service-role
            keys in frontend code).
          </p>
          <p>
            3. Signed in operator: <span className="font-semibold">{currentUser?.fullName}</span> (
            <span className="font-mono">{currentUser?.email}</span>)
          </p>
        </div>

        {mode === 'demo' && (
          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={resetDemoWorkspace}
              className="rounded-xl border border-white/15 bg-[#080B14] px-4 py-2 text-xs font-semibold text-[#F8FAFC] hover:border-[#5865F2]/50"
            >
              Restore Initial Demo Snapshot
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
