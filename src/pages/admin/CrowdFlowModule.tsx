import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ShieldAlert,
  UserMinus,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useEventPulse } from '@/context/EventPulseContext';
import { computeCrowdFlowMetrics } from '@/lib/crowdflow';
import type { Registration } from '@/types/eventpulse';

export const CrowdFlowModule: React.FC = () => {
  const { events, registrations, cancelRegistration, registerDemoGuestForEvent, mode } =
    useEventPulse();

  const publishedOrActive = useMemo(
    () => events.filter((e) => e.status === 'published' || e.status === 'completed'),
    [events]
  );

  const [selectedEventId, setSelectedEventId] = useState<string>(
    () => publishedOrActive[0]?.id ?? events[0]?.id ?? ''
  );
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Registration | null>(null);

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? publishedOrActive[0];

  const metrics = useMemo(
    () => (selectedEvent ? computeCrowdFlowMetrics(selectedEvent, registrations) : null),
    [selectedEvent, registrations]
  );

  const eventRegs = useMemo(
    () =>
      selectedEvent
        ? registrations
            .filter((r) => r.eventId === selectedEvent.id)
            .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime())
        : [],
    [selectedEvent, registrations]
  );

  const confirmedList = eventRegs.filter((r) => r.status === 'confirmed');
  const waitlistQueue = eventRegs
    .filter((r) => r.status === 'waitlisted')
    .sort((a, b) => (a.waitlistPosition ?? 999) - (b.waitlistPosition ?? 999));
  const cancelledHistory = eventRegs.filter((r) => r.status === 'cancelled');

  const chartData = metrics
    ? [
        { name: 'Capacity', value: metrics.capacity, color: '#64748B' },
        { name: 'Confirmed', value: metrics.confirmedCount, color: '#5865F2' },
        { name: 'Checked In', value: metrics.checkedInCount, color: '#22C55E' },
        { name: 'Waitlisted', value: metrics.waitlistCount, color: '#F59E0B' },
        { name: 'Remaining', value: metrics.remainingSeats, color: '#9B6DFF' },
      ]
    : [];

  const handleAddGuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEvent) return;
    const name = guestName.trim() || `Walk-In Guest ${Math.floor(100 + Math.random() * 900)}`;
    const email =
      guestEmail.trim() ||
      `guest.${Math.random().toString(36).slice(2, 7)}@eventra.dev`;

    const res = registerDemoGuestForEvent(selectedEvent.id, name, email);
    if (res.ok) {
      setGuestName('');
      setGuestEmail('');
    }
  };

  if (!selectedEvent || !metrics) {
    return (
      <div className="ep-card p-8 text-center text-sm text-[#94A3B8]">
        No events available for CrowdFlow monitoring. Create or publish an event first.
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Header & Event Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#5865F2]">
            <Activity className="h-3.5 w-3.5" />
            CrowdFlow Intelligence Engine
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-[#F8FAFC]">
            Live Capacity &amp; Waitlist Auto-Promotion
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="rounded-full border border-[#22C55E]/30 bg-[#22C55E]/10 px-3 py-1 text-[11px] font-semibold text-[#22C55E]">
            {mode === 'supabase' ? 'Realtime Channel Active' : 'Atomic Local Engine Active'}
          </span>
          <select
            value={selectedEvent.id}
            onChange={(e) => setSelectedEventId(e.target.value)}
            className="rounded-xl border border-white/15 bg-[#101625] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
          >
            {publishedOrActive.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {ev.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 6 Core CrowdFlow Telemetry Metrics */}
      <div className="grid gap-4 grid-cols-2 md:grid-cols-3 xl:grid-cols-6">
        <div className="ep-card p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Capacity Limit</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#F8FAFC]">{metrics.capacity}</p>
          <p className="mt-1 text-[11px] text-[#64748B]">Hard atomic ceiling</p>
        </div>
        <div className="ep-card p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Total Active</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#F8FAFC]">
            {metrics.totalActiveRegistrations}
          </p>
          <p className="mt-1 text-[11px] text-[#64748B]">Confirmed + Waitlist</p>
        </div>
        <div className="ep-card p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Confirmed</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#5865F2]">{metrics.confirmedCount}</p>
          <p className="mt-1 text-[11px] text-[#A5B4FC]">QR passes issued</p>
        </div>
        <div className="ep-card p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Waiting List</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#F59E0B]">{metrics.waitlistCount}</p>
          <p className="mt-1 text-[11px] text-[#FDE68A]">FIFO auto-promotion</p>
        </div>
        <div className="ep-card p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Checked In</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#22C55E]">{metrics.checkedInCount}</p>
          <p className="mt-1 text-[11px] text-[#86EFAC]">
            {metrics.checkInRatePct}% of confirmed
          </p>
        </div>
        <div className="ep-card p-4">
          <p className="text-[11px] font-medium text-[#94A3B8]">Remaining Seats</p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#9B6DFF]">{metrics.remainingSeats}</p>
          <p className="mt-1 text-[11px] text-[#DDD6FE]">{metrics.occupancyPct}% occupied</p>
        </div>
      </div>

      {/* Visual Capacity Bar + Attendance Progress Chart */}
      <div className="grid gap-6 lg:grid-cols-5">
        <div className="ep-card p-6 lg:col-span-3 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#F8FAFC]">
                Capacity &amp; Crowd Distribution
              </h2>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                  metrics.isFull
                    ? 'bg-[#EF4444]/15 text-[#FCA5A5]'
                    : 'bg-[#22C55E]/15 text-[#86EFAC]'
                }`}
              >
                {metrics.isFull ? '100% Full — Waitlist Active' : `${metrics.occupancyPct}% Filled`}
              </span>
            </div>

            <div className="mt-4">
              <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#080B14] border border-white/5">
                <div
                  className={`h-full transition-all duration-500 ${
                    metrics.occupancyPct >= 95
                      ? 'bg-gradient-to-r from-[#5865F2] via-[#F59E0B] to-[#EF4444]'
                      : 'bg-gradient-to-r from-[#5865F2] to-[#22C55E]'
                  }`}
                  style={{ width: `${metrics.occupancyPct}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-[#94A3B8]">
                <span>0 Seats</span>
                <span>{metrics.confirmedCount} Confirmed</span>
                <span>Max {metrics.capacity}</span>
              </div>
            </div>
          </div>

          <div className="mt-6 h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                <YAxis stroke="#94A3B8" fontSize={11} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#101625',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#F8FAFC',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                  {chartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Interactive CrowdFlow Test Bench */}
        <div className="ep-card p-6 lg:col-span-2 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-[#F8FAFC]">
              CrowdFlow Simulation &amp; Registration
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
              Test atomic capacity enforcement and waitlist promotion live: register an attendee
              when full to enqueue them, then cancel any confirmed attendee below to watch Waitlist
              #1 auto-promote.
            </p>

            <form onSubmit={handleAddGuest} className="mt-4 space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8]">
                  Attendee Full Name
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="e.g., Taylor Brooks (leave blank for auto)"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#94A3B8]">
                  Attendee Email
                </label>
                <input
                  type="email"
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  placeholder="e.g., taylor@company.com"
                  className="mt-1 w-full rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5865F2] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#4752C4]"
              >
                <UserPlus className="h-4 w-4" />
                {metrics.isFull
                  ? `Register Guest → Waitlist #${metrics.waitlistCount + 1}`
                  : 'Register Guest → Confirmed Seat'}
              </button>
            </form>
          </div>

          <div className="mt-5 rounded-xl border border-[#5865F2]/25 bg-[#5865F2]/10 p-3.5 text-xs text-[#C7D2FE]">
            <p className="font-semibold flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-[#5865F2]" />
              Zero-Overbooking Guarantee
            </p>
            <p className="mt-1 text-[11px] text-[#94A3B8]">
              Confirmed seats ({metrics.confirmedCount}) can never exceed event capacity (
              {metrics.capacity}). Cancellations trigger immediate FIFO promotion and preserve audit
              history.
            </p>
          </div>
        </div>
      </div>

      {/* Confirmed Roster vs Waitlist Queue */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Confirmed Roster */}
        <div className="ep-card p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
              <Users className="h-4 w-4 text-[#5865F2]" />
              Confirmed Participants ({confirmedList.length}/{metrics.capacity})
            </h3>
          </div>

          <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
            {confirmedList.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">No confirmed participants yet.</p>
            ) : (
              confirmedList.map((reg) => (
                <div
                  key={reg.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-bold text-[#F8FAFC]">
                        {reg.participantName}
                      </p>
                      {reg.promotedAt && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                          <ArrowUpRight className="h-3 w-3" />
                          Promoted
                        </span>
                      )}
                      {reg.checkedInAt && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-[#22C55E]/15 px-2 py-0.5 text-[10px] font-semibold text-[#22C55E]">
                          <CheckCircle2 className="h-3 w-3" />
                          Checked In
                        </span>
                      )}
                    </div>
                    <p className="font-mono text-[11px] text-[#94A3B8]">
                      {reg.registrationCode} • {reg.participantEmail}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCancelTarget(reg)}
                    title="Cancel registration & trigger auto-promotion"
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-2.5 py-1.5 text-[11px] font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20"
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                    Cancel
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Waitlist Queue + History */}
        <div className="space-y-6">
          <div className="ep-card p-6">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC] mb-4">
              <Clock className="h-4 w-4 text-[#F59E0B]" />
              Ordered Waiting List ({waitlistQueue.length})
            </h3>
            <div className="space-y-2.5">
              {waitlistQueue.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">
                  Waiting list is currently empty. Overflow registrations appear here in FIFO order.
                </p>
              ) : (
                waitlistQueue.map((reg) => (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-[#F59E0B]/25 bg-[#F59E0B]/5 px-3.5 py-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#F59E0B]/20 font-mono text-xs font-bold text-[#F59E0B]">
                        #{reg.waitlistPosition ?? 1}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-xs font-bold text-[#F8FAFC]">
                          {reg.participantName}
                        </p>
                        <p className="font-mono text-[11px] text-[#94A3B8]">
                          {reg.registrationCode} • Queued{' '}
                          {new Date(reg.registeredAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCancelTarget(reg)}
                      className="text-[11px] font-medium text-[#FCA5A5] hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Preserved Cancellation Audit History */}
          <div className="ep-card p-5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8] mb-3">
              Preserved Cancellation History ({cancelledHistory.length})
            </h3>
            {cancelledHistory.length === 0 ? (
              <p className="text-xs text-[#64748B]">
                No cancellations recorded for this event yet. Cancelled records remain preserved here.
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {cancelledHistory.map((reg) => (
                  <div
                    key={reg.id}
                    className="flex items-center justify-between rounded-lg bg-[#080B14] px-3 py-2 text-xs"
                  >
                    <span className="text-[#CBD5E1]">
                      {reg.participantName}{' '}
                      <span className="font-mono text-[#64748B]">({reg.registrationCode})</span>
                    </span>
                    <span className="text-[11px] text-[#FCA5A5]">
                      Cancelled{' '}
                      {reg.cancelledAt
                        ? new Date(reg.cancelledAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : ''}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        title={`Cancel ${cancelTarget?.participantName ?? 'Registration'}?`}
        description={
          cancelTarget?.status === 'confirmed' && waitlistQueue.length > 0
            ? `Cancelling this confirmed seat will immediately promote ${waitlistQueue[0].participantName} (Waitlist #1) to Confirmed and issue them an active QR ticket.`
            : 'This registration will be marked Cancelled while preserving its audit record.'
        }
        confirmLabel="Confirm Cancellation"
        onCancel={() => setCancelTarget(null)}
        onConfirm={async () => {
          if (cancelTarget) {
            await cancelRegistration(cancelTarget.id);
          }
          setCancelTarget(null);
        }}
      />
    </div>
  );
};
