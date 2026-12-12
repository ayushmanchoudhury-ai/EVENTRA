import React from 'react';
import { Calendar, MapPin, ShieldCheck, Users } from 'lucide-react';
import { EventCoverImage } from '@/components/ui/EventCoverImage';
import { computeCrowdFlowMetrics, computeEventTrustScore } from '@/lib/crowdflow';
import type { EventItem, Registration } from '@/types/eventpulse';

interface EventCardProps {
  event: EventItem;
  allEvents: EventItem[];
  registrations: Registration[];
  userRegistration?: Registration;
  onSelect: (event: EventItem) => void;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  allEvents,
  registrations,
  userRegistration,
  onSelect,
}) => {
  const metrics = computeCrowdFlowMetrics(event, registrations);
  const trust = computeEventTrustScore(event.organizerId, allEvents, registrations);

  const barColor =
    metrics.occupancyPct >= 95
      ? 'bg-[#EF4444]'
      : metrics.occupancyPct >= 75
        ? 'bg-[#F59E0B]'
        : 'bg-gradient-to-r from-[#5865F2] to-[#9B6DFF]';

  return (
    <article
      onClick={() => onSelect(event)}
      className="ep-card ep-card-hover group flex cursor-pointer flex-col overflow-hidden"
    >
      <div className="relative overflow-hidden">
        <EventCoverImage
          src={event.coverImage}
          alt={event.title}
          category={event.category}
          className="h-44 w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#151D30] via-transparent to-black/25" />

        <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
          <span className="rounded-full bg-[#080B14]/80 px-2.5 py-1 text-[11px] font-semibold text-[#F8FAFC] backdrop-blur-md border border-white/10">
            {event.category}
          </span>
          {event.isVirtual && (
            <span className="rounded-full bg-[#9B6DFF]/25 px-2.5 py-1 text-[11px] font-semibold text-[#E9D5FF] backdrop-blur-md border border-[#9B6DFF]/30">
              Virtual
            </span>
          )}
        </div>

        {userRegistration && userRegistration.status !== 'cancelled' && (
          <div className="absolute right-3 top-3">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md border ${
                userRegistration.status === 'confirmed'
                  ? 'border-[#22C55E]/40 bg-[#22C55E]/20 text-[#86EFAC]'
                  : 'border-[#F59E0B]/40 bg-[#F59E0B]/20 text-[#FDE68A]'
              }`}
            >
              {userRegistration.status === 'confirmed'
                ? 'Registered'
                : `Waitlist #${userRegistration.waitlistPosition ?? 1}`}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#5865F2]" />
            {new Date(event.startAt).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            })}{' '}
            •{' '}
            {new Date(event.startAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </span>
          {trust.status === 'verified' && trust.score !== null && (
            <span
              title={trust.reason}
              className="inline-flex items-center gap-1 rounded-md bg-[#22C55E]/10 px-2 py-0.5 text-[11px] font-medium text-[#22C55E]"
            >
              <ShieldCheck className="h-3 w-3" />
              {trust.score}% Trust
            </span>
          )}
        </div>

        <h3 className="mt-2.5 line-clamp-2 text-base font-bold text-[#F8FAFC] group-hover:text-[#5865F2] transition-colors">
          {event.title}
        </h3>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#94A3B8]">
          {event.subtitle}
        </p>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-[#94A3B8]">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#9B6DFF]" />
          <span className="truncate">{event.venue}</span>
        </div>

        {/* CrowdFlow live capacity indicator */}
        <div className="mt-auto pt-4">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#F8FAFC]">
              <Users className="h-3.5 w-3.5 text-[#5865F2]" />
              {metrics.isFull
                ? `Full • ${metrics.waitlistCount} waitlisted`
                : `${metrics.remainingSeats} seats left`}
            </span>
            <span className="text-[#94A3B8]">
              {metrics.confirmedCount}/{metrics.capacity}
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#080B14]">
            <div
              className={`h-full rounded-full transition-all duration-500 ${barColor}`}
              style={{ width: `${metrics.occupancyPct}%` }}
            />
          </div>
        </div>
      </div>
    </article>
  );
};
