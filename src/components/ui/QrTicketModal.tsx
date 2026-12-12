import React from 'react';
import { Calendar, CheckCircle2, Clock, Copy, MapPin, ShieldCheck, X } from 'lucide-react';
import { QrCodeDisplay } from '@/components/ui/QrCodeDisplay';
import { useToast } from '@/context/ToastContext';
import type { EventItem, Registration } from '@/types/eventpulse';

interface QrTicketModalProps {
  open: boolean;
  registration: Registration | null;
  event: EventItem | null;
  onClose: () => void;
}

export const QrTicketModal: React.FC<QrTicketModalProps> = ({
  open,
  registration,
  event,
  onClose,
}) => {
  const { addToast } = useToast();

  if (!open || !registration || !event) return null;

  const qrPayload = JSON.stringify({
    registrationCode: registration.registrationCode,
    qrToken: registration.qrToken,
  });

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(registration.registrationCode);
    addToast({
      title: 'Registration ID copied',
      description: registration.registrationCode,
      variant: 'info',
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[95] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
    >
      <div className="ep-card animate-fade-slide-up relative w-full max-w-md overflow-hidden border border-white/15 bg-[#101625]">
        {/* Top gradient bar */}
        <div className="h-2 w-full bg-gradient-to-r from-[#5865F2] via-[#9B6DFF] to-[#22C55E]" />

        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5865F2]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#5865F2]">
                <ShieldCheck className="h-3.5 w-3.5" />
                EVENTRA Smart Pass
              </span>
              <h3 className="mt-2 text-lg font-bold text-[#F8FAFC] leading-snug">{event.title}</h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close ticket modal"
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Ticket QR Card */}
          <div className="mt-5 flex flex-col items-center rounded-2xl border border-white/10 bg-[#080B14] p-5">
            {registration.status === 'confirmed' ? (
              <>
                <QrCodeDisplay value={qrPayload} size={184} />
                <p className="mt-3 text-xs text-[#94A3B8]">
                  Present this QR code at the venue scanner for server-verified entry.
                </p>
              </>
            ) : (
              <div className="py-6 text-center">
                <p className="text-sm font-semibold text-[#F59E0B]">
                  {registration.status === 'waitlisted'
                    ? `Waitlist Position #${registration.waitlistPosition ?? 1}`
                    : 'Ticket Cancelled'}
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  {registration.status === 'waitlisted'
                    ? 'QR check-in activates automatically once CrowdFlow promotes you to Confirmed.'
                    : 'This ticket is no longer active.'}
                </p>
              </div>
            )}

            <div className="mt-4 flex w-full items-center justify-between rounded-xl border border-white/10 bg-[#151D30] px-3.5 py-2.5">
              <div>
                <p className="text-[10px] uppercase tracking-wider text-[#94A3B8]">
                  Registration ID
                </p>
                <p className="font-mono text-sm font-semibold text-[#F8FAFC]">
                  {registration.registrationCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/5 px-2.5 py-1.5 text-xs font-medium text-[#F8FAFC] transition hover:bg-white/10"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy
              </button>
            </div>
          </div>

          {/* Attendee & Event Details */}
          <div className="mt-4 space-y-2.5 text-xs text-[#94A3B8]">
            <div className="flex items-center justify-between">
              <span>Attendee</span>
              <span className="font-semibold text-[#F8FAFC]">{registration.participantName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Status</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                  registration.checkedInAt
                    ? 'bg-[#22C55E]/15 text-[#22C55E]'
                    : registration.status === 'confirmed'
                      ? 'bg-[#5865F2]/15 text-[#5865F2]'
                      : registration.status === 'waitlisted'
                        ? 'bg-[#F59E0B]/15 text-[#F59E0B]'
                        : 'bg-[#EF4444]/15 text-[#EF4444]'
                }`}
              >
                {registration.checkedInAt && <CheckCircle2 className="h-3 w-3" />}
                {registration.checkedInAt ? 'Checked In' : registration.status}
              </span>
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Calendar className="h-3.5 w-3.5 text-[#5865F2]" />
              <span>
                {new Date(event.startAt).toLocaleDateString(undefined, {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-[#9B6DFF]" />
              <span>
                {new Date(event.startAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                –{' '}
                {new Date(event.endAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-[#22C55E]" />
              <span className="truncate">{event.venue}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
