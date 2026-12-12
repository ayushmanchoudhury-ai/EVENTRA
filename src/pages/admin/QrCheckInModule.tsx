import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Keyboard,
  QrCode,
  Search,
  ShieldCheck,
  Upload,
  XCircle,
} from 'lucide-react';
import { useEventPulse } from '@/context/EventPulseContext';
import type { CheckInVerificationResponse } from '@/types/eventpulse';

export const QrCheckInModule: React.FC = () => {
  const { events, registrations, checkIns, checkInParticipant } = useEventPulse();

  const publishedEvents = useMemo(
    () => events.filter((e) => e.status === 'published' || e.status === 'completed'),
    [events]
  );

  const [selectedEventId, setSelectedEventId] = useState<string>('all');
  const [manualInput, setManualInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [lastResult, setLastResult] = useState<CheckInVerificationResponse | null>(null);

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = async () => {
    if (scannerRef.current) {
      try {
        if (scannerRef.current.isScanning) {
          await scannerRef.current.stop();
        }
        scannerRef.current.clear();
      } catch {
        // Ignore cleanup warnings
      }
      scannerRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      void stopCamera();
    };
  }, []);

  const startCamera = async () => {
    setCameraError('');
    try {
      const scanner = new Html5Qrcode('ep-qr-reader');
      scannerRef.current = scanner;
      setCameraActive(true);

      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 220, height: 220 } },
        (decodedText) => {
          const result = checkInParticipant({
            rawInput: decodedText,
            selectedEventId,
            method: 'qr_camera',
          });
          setLastResult(result);
          // Pause briefly after a scan to avoid rapid duplicate triggers
          void stopCamera();
        },
        () => {
          // Per-frame scan miss — expected while aiming camera
        }
      );
    } catch (err) {
      setCameraActive(false);
      setCameraError(
        err instanceof Error
          ? `Camera unavailable (${err.message}). Use QR Image Upload or Manual Registration-ID Lookup below.`
          : 'Camera unavailable in this browser environment. Use QR Image Upload or Manual ID Lookup.'
      );
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCameraError('');

    try {
      const scanner = new Html5Qrcode('ep-qr-file-probe');
      const decodedText = await scanner.scanFile(file, true);
      scanner.clear();
      const result = checkInParticipant({
        rawInput: decodedText,
        selectedEventId,
        method: 'qr_image',
      });
      setLastResult(result);
    } catch {
      setLastResult({
        ok: false,
        code: 'INVALID_QR',
        message: 'Could not detect a valid QR code inside the uploaded image.',
      });
    } finally {
      e.target.value = '';
    }
  };

  const handleManualVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const res = checkInParticipant({
      rawInput: manualInput,
      selectedEventId,
      method: 'manual_id',
    });
    setLastResult(res);
    if (res.ok) {
      setManualInput('');
    }
  };

  // Sample quick-test IDs from actual live state (so testers can verify valid & duplicate rejections)
  const unCheckedSample = registrations.find(
    (r) =>
      r.status === 'confirmed' &&
      !r.checkedInAt &&
      (selectedEventId === 'all' || r.eventId === selectedEventId)
  );
  const alreadyCheckedSample = registrations.find(
    (r) =>
      r.status === 'confirmed' &&
      Boolean(r.checkedInAt) &&
      (selectedEventId === 'all' || r.eventId === selectedEventId)
  );

  const visibleCheckIns = checkIns.filter(
    (c) => selectedEventId === 'all' || c.eventId === selectedEventId
  );

  return (
    <div className="space-y-6 animate-fade-slide-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#9B6DFF]">
            <QrCode className="h-3.5 w-3.5" />
            Server-Verified Entry Control
          </div>
          <h1 className="mt-1 text-2xl font-extrabold text-[#F8FAFC]">QR Smart Check-In</h1>
        </div>

        <select
          value={selectedEventId}
          onChange={(e) => setSelectedEventId(e.target.value)}
          className="rounded-xl border border-white/15 bg-[#101625] px-3.5 py-2 text-xs font-semibold text-[#F8FAFC] focus:border-[#5865F2] focus:outline-none"
        >
          <option value="all">All Published Events</option>
          {publishedEvents.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Camera + File QR Scanner */}
        <div className="ep-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#F8FAFC]">Device Camera QR Scanner</h2>
            <div className="flex items-center gap-2">
              {!cameraActive ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#5865F2] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#4752C4]"
                >
                  <Camera className="h-4 w-4" />
                  Start Camera
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void stopCamera()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#DC2626]"
                >
                  <CameraOff className="h-4 w-4" />
                  Stop Camera
                </button>
              )}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#101625] px-3 py-2 text-xs font-semibold text-[#F8FAFC] hover:bg-white/5"
              >
                <Upload className="h-3.5 w-3.5" />
                Scan QR Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#080B14]">
            <div id="ep-qr-reader" className={cameraActive ? 'min-h-[260px]' : 'hidden'} />
            <div id="ep-qr-file-probe" className="hidden" />

            {!cameraActive && (
              <div className="flex min-h-[240px] flex-col items-center justify-center p-6 text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#5865F2]/10 text-[#5865F2]">
                  <QrCode className="h-7 w-7" />
                </div>
                <p className="mt-3 text-sm font-semibold text-[#F8FAFC]">
                  Camera Scanner Ready
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#94A3B8]">
                  Click Start Camera to scan a participant&apos;s QR pass, or upload a QR image
                  file.
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="rounded-xl border border-[#F59E0B]/30 bg-[#F59E0B]/10 p-3 text-xs text-[#FDE68A]">
              {cameraError}
            </div>
          )}
        </div>

        {/* Manual Lookup Fallback + Verification Status */}
        <div className="space-y-6">
          <div className="ep-card p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-[#F8FAFC]">
              <Keyboard className="h-4 w-4 text-[#5865F2]" />
              Manual Registration-ID / Token Verification
            </div>
            <p className="mt-1 text-xs text-[#94A3B8]">
              Never trusts client claims—every lookup is verified against confirmed database records.
            </p>

            <form onSubmit={handleManualVerify} className="mt-4 flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="Enter ID (e.g., EP-2026-MAYA01) or QR token..."
                  className="w-full rounded-xl border border-white/10 bg-[#080B14] py-2.5 pl-9 pr-3 font-mono text-xs text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-[#5865F2] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#4752C4]"
              >
                Verify &amp; Check In
              </button>
            </form>

            {/* Quick-fill Test Chips from Live State */}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-[#64748B]">Quick test:</span>
              {unCheckedSample && (
                <button
                  type="button"
                  onClick={() => setManualInput(unCheckedSample.registrationCode)}
                  className="rounded-lg border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1 font-mono text-[#86EFAC] hover:bg-[#22C55E]/20"
                >
                  Valid: {unCheckedSample.registrationCode}
                </button>
              )}
              {alreadyCheckedSample && (
                <button
                  type="button"
                  onClick={() => setManualInput(alreadyCheckedSample.registrationCode)}
                  className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/10 px-2.5 py-1 font-mono text-[#FDE68A] hover:bg-[#F59E0B]/20"
                >
                  Test Duplicate: {alreadyCheckedSample.registrationCode}
                </button>
              )}
              <button
                type="button"
                onClick={() => setManualInput('EP-FAKE-999999')}
                className="rounded-lg border border-[#EF4444]/30 bg-[#EF4444]/10 px-2.5 py-1 font-mono text-[#FCA5A5] hover:bg-[#EF4444]/20"
              >
                Test Invalid ID
              </button>
            </div>
          </div>

          {/* Live Verification Response Card */}
          <div className="ep-card p-6">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#94A3B8]">
              Verification Result
            </h3>
            {!lastResult ? (
              <div className="mt-4 flex items-center gap-3 text-xs text-[#64748B]">
                <ShieldCheck className="h-5 w-5" />
                Scan a QR pass or enter a registration ID to verify entry.
              </div>
            ) : (
              <div
                className={`mt-4 rounded-xl border p-4 ${
                  lastResult.ok
                    ? 'border-[#22C55E]/40 bg-[#22C55E]/10'
                    : 'border-[#EF4444]/40 bg-[#EF4444]/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  {lastResult.ok ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#22C55E]" />
                  ) : (
                    <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#EF4444]" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-xs font-bold uppercase tracking-wider ${
                          lastResult.ok ? 'text-[#22C55E]' : 'text-[#EF4444]'
                        }`}
                      >
                        {lastResult.code.replace(/_/g, ' ')}
                      </span>
                      {lastResult.registration && (
                        <span className="font-mono text-xs text-[#F8FAFC]">
                          {lastResult.registration.registrationCode}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-semibold text-[#F8FAFC]">
                      {lastResult.message}
                    </p>
                    {lastResult.registration && lastResult.event && (
                      <p className="mt-1.5 text-xs text-[#CBD5E1]">
                        Attendee: <span className="font-semibold">{lastResult.registration.participantName}</span> •
                        Event: {lastResult.event.title}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Check-in Audit Table */}
      <div className="ep-card overflow-hidden">
        <div className="border-b border-white/10 px-6 py-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#F8FAFC]">
            Verified Gate Check-Ins ({visibleCheckIns.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-white/10 bg-[#101625] text-[11px] uppercase tracking-wider text-[#94A3B8]">
              <tr>
                <th className="px-6 py-3">Registration ID</th>
                <th className="px-6 py-3">Participant</th>
                <th className="px-6 py-3">Event</th>
                <th className="px-6 py-3">Method</th>
                <th className="px-6 py-3">Verified By</th>
                <th className="px-6 py-3">Checked In</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {visibleCheckIns.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-[#64748B]">
                    No check-ins recorded for this filter yet.
                  </td>
                </tr>
              ) : (
                visibleCheckIns.map((chk) => {
                  const ev = events.find((e) => e.id === chk.eventId);
                  return (
                    <tr key={chk.id} className="hover:bg-white/[0.02]">
                      <td className="px-6 py-3.5 font-mono font-semibold text-[#5865F2]">
                        {chk.registrationCode}
                      </td>
                      <td className="px-6 py-3.5 font-semibold text-[#F8FAFC]">
                        {chk.participantName}
                      </td>
                      <td className="px-6 py-3.5 text-[#CBD5E1]">{ev?.title ?? chk.eventId}</td>
                      <td className="px-6 py-3.5">
                        <span className="rounded-md bg-white/5 px-2 py-0.5 text-[11px] text-[#94A3B8]">
                          {chk.method.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-[#94A3B8]">{chk.verifiedBy}</td>
                      <td className="px-6 py-3.5 text-[#22C55E]">
                        {new Date(chk.checkedInAt).toLocaleString()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
