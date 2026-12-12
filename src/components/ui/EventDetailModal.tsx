import React, { useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  QrCode,
  ShieldCheck,
  Tag,
  Users,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { EventCoverImage } from '@/components/ui/EventCoverImage';
import { useEventPulse } from '@/context/EventPulseContext';
import {
  computeCrowdFlowMetrics,
  computeEventTrustScore,
  detectScheduleConflicts,
} from '@/lib/crowdflow';
import type { EventItem, Registration } from '@/types/eventpulse';

interface EventDetailModalProps {
  event: EventItem | null;
  onClose: () => void;
  onOpenTicket?: (reg: Registration, event: EventItem) => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  onClose,
  onOpenTicket,
}) => {
  const { currentUser, events, registrations, registerForEvent, cancelRegistration } =
    useEventPulse();
  const [confirmCancel, setConfirmCancel] = useState(false);

  if (!event) return null;

  const metrics = computeCrowdFlowMetrics(event, registrations);
  const trust = computeEventTrustScore(event.organizerId, events, registrations);

  const userReg = currentUser
    ? registrations.find(
        (r) => r.eventId === event.id && r.userId === currentUser.id && r.status !== 'cancelled'
      )
    : undefined;

  const userRegs = currentUser
    ? registrations.filter((r) => r.userId === currentUser.id && r.status !== 'cancelled')
    : [];

  // Check if registering for this event overlaps any currently active registration
  const potentialConflict =
    !userReg && currentUser
      ? detectScheduleConflicts(
          [
            ...userRegs,
            {
              id: 'probe',
              registrationCode: 'PROBE',
              qrToken: 'PROBE',
              eventId: event.id,
              userId: currentUser.id,
              participantName: currentUser.fullName,
              participantEmail: currentUser.email,
              status: 'confirmed',
              waitlistPosition: null,
              registeredAt: new Date().toISOString(),
              promotedAt: null,
              cancelledAt: null,
              checkedInAt: null,
            },
          ],
          events
        ).find((c) => c.eventA.id === event.id || c.eventB.id === event.id)
      : undefined;

  const deadlinePassed = new Date(event.registrationDeadline).getTime() < Date.now();

  const handleRegister = async () => {
    const res = await registerForEvent(event.id);
    if (res.ok && res.registration && res.registration.status === 'confirmed' && onOpenTicket) {
      onOpenTicket(res.registration, event);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        className="fixed inset-0 z-[80] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      >
        <div className="ep-card animate-fade-slide-up relative max-h-[90vh] w-full max-w-2xl overflow-y-auto border border-white/15 bg-[#101625]">
          <div className="relative">
            <EventCoverImage
              src={event.coverImage}
              alt={event.title}
              category={event.category}
              className="h-52 w-full"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101625] via-[#101625]/30 to-transparent" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close event details"
              className="absolute right-4 top-4 rounded-xl border border-white/15 bg-[#080B14]/80 p-2 text-[#F8FAFC] backdrop-blur-md hover:bg-[#080B14]"
            >
              <X className="h-4 w-4" />
            </button>
            <div className="absolute bottom-4 left-6 right-6">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#5865F2] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  {event.category}
                </span>
                {event.isVirtual && (
                  <span className="rounded-full bg-[#9B6DFF]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#E9D5FF] border border-[#9B6DFF]/40">
                    Virtual Event
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-2xl font-extrabold text-[#F8FAFC]">{event.title}</h2>
            </div>
          </div>

          <div className="space-y-6 p-6">
            <p className="text-sm leading-relaxed text-[#CBD5E1]">{event.description}</p>

            {/* Schedule Conflict Warning */}
            {potentialConflict && (
              <div className="flex items-start gap-3 rounded-xl border border-[#F59E0B]/35 bg-[#F59E0B]/10 p-3.5 text-xs text-[#FDE68A]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#F59E0B]" />
                <div>
                  <p className="font-semibold">Schedule Conflict Warning</p>
                  <p className="mt-0.5 text-[#FDE68A]/85">
                    This event overlaps by {potentialConflict.overlapMinutes} minutes with{' '}
                    <span className="font-semibold">
                      {potentialConflict.eventA.id === event.id
                        ? potentialConflict.eventB.title
                        : potentialConflict.eventA.title}
                    </span>
                    .
                  </p>
                </div>
              </div>
            )}

            {/* Metadata Grid */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 bg-[#080B14] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#5865F2]">
                  <Calendar className="h-4 w-4" />
                  Date &amp; Schedule
                </div>
                <p className="mt-1.5 text-xs font-medium text-[#F8FAFC]">
                  {new Date(event.startAt).toLocaleDateString(undefined, {
                    weekday: 'long',
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                </p>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {new Date(event.startAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}{' '}
                  –{' '}
                  {new Date(event.endAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#080B14] p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#9B6DFF]">
                  <MapPin className="h-4 w-4" />
                  Venue &amp; Location
                </div>
                <p className="mt-1.5 text-xs font-medium text-[#F8FAFC]">{event.venue}</p>
                <p className="mt-0.5 text-xs text-[#94A3B8]">{event.city}</p>
              </div>
            </div>

            {/* CrowdFlow Capacity Panel */}
            <div className="rounded-xl border border-white/10 bg-[#151D30] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#F8FAFC]">
                  <Users className="h-4 w-4 text-[#5865F2]" />
                  CrowdFlow Capacity Status
                </span>
                <span className="font-mono text-xs text-[#94A3B8]">
                  {metrics.confirmedCount}/{metrics.capacity} Confirmed •{' '}
                  {metrics.waitlistCount} Waitlisted
                </span>
              </div>
              <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#080B14]">
                <div
                  className={`h-full rounded-full transition-all ${
                    metrics.isFull
                      ? 'bg-[#EF4444]'
                      : 'bg-gradient-to-r from-[#5865F2] to-[#22C55E]'
                  }`}
                  style={{ width: `${metrics.occupancyPct}%` }}
                />
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#94A3B8]">
                <span>
                  {metrics.isFull
                    ? 'Confirmed seats are full — new registrations join the automated waitlist.'
                    : `${metrics.remainingSeats} confirmed seat(s) remaining.`}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  Deadline: {new Date(event.registrationDeadline).toLocaleDateString()}
                </span>
              </div>
            </div>

            {/* Organizer & Transparent Trust Score */}
            <div className="rounded-xl border border-white/10 bg-[#080B14] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wider text-[#94A3B8]">Organizer</p>
                  <p className="text-sm font-bold text-[#F8FAFC]">
                    {event.organizerName}{' '}
                    <span className="font-normal text-[#94A3B8]">• {event.organizerOrg}</span>
                  </p>
                </div>
                {trust.status === 'verified' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/30 bg-[#22C55E]/15 px-3 py-1 text-xs font-semibold text-[#22C55E]">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Trust Score: {trust.score}/100 ({trust.label})
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-[#94A3B8]">
                    <Info className="h-3.5 w-3.5" />
                    {trust.label}
                  </span>
                )}
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-[#94A3B8]">{trust.reason}</p>
            </div>

            {/* Tags */}
            {event.tags.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Tag className="h-3.5 w-3.5 text-[#94A3B8]" />
                {event.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg border border-white/10 bg-[#080B14] px-2.5 py-0.5 text-[11px] text-[#94A3B8]"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Action Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
              {userReg ? (
                <>
                  <div className="flex items-center gap-2 text-xs">
                    <CheckCircle2
                      className={`h-4 w-4 ${
                        userReg.status === 'confirmed' ? 'text-[#22C55E]' : 'text-[#F59E0B]'
                      }`}
                    />
                    <span className="font-semibold text-[#F8FAFC]">
                      {userReg.status === 'confirmed'
                        ? `Confirmed (${userReg.registrationCode})`
                        : `Waitlisted #${userReg.waitlistPosition ?? 1} (${userReg.registrationCode})`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    {onOpenTicket && (
                      <button
                        type="button"
                        onClick={() => onOpenTicket(userReg, event)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-4 py-2 text-xs font-semibold text-white hover:bg-[#4752C4]"
                      >
                        <QrCode className="h-4 w-4" />
                        View Ticket
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setConfirmCancel(true)}
                      className="rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 px-4 py-2 text-xs font-semibold text-[#FCA5A5] hover:bg-[#EF4444]/20"
                    >
                      Cancel Registration
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <span className="text-xs text-[#94A3B8]">
                    {deadlinePassed
                      ? 'Registration deadline passed'
                      : metrics.isFull
                        ? 'Event full — you will enter Waitlist #' + (metrics.waitlistCount + 1)
                        : 'One-click registration with instant QR pass'}
                  </span>
                  <button
                    type="button"
                    disabled={deadlinePassed || event.status !== 'published'}
                    onClick={handleRegister}
                    className={`rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      metrics.isFull
                        ? 'bg-[#F59E0B] text-[#080B14] hover:bg-[#D97706]'
                        : 'bg-[#5865F2] shadow-glow-blue hover:bg-[#4752C4]'
                    }`}
                  >
                    {metrics.isFull ? 'Join Automated Waitlist' : 'Register Now (1-Click)'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmCancel}
        danger
        title="Cancel Your Registration?"
        description="Your registration history will be preserved. If you hold a confirmed seat, CrowdFlow will automatically promote the next eligible waitlisted participant."
        confirmLabel="Cancel Seat"
        onCancel={() => setConfirmCancel(false)}
        onConfirm={async () => {
          if (userReg) {
            await cancelRegistration(userReg.id);
          }
          setConfirmCancel(false);
        }}
      />
    </>
  );
};
