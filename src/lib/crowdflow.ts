import type {
  CheckInRecord,
  CheckInVerificationResponse,
  EventItem,
  Profile,
  CrowdFlowMetrics,
  RecommendationResult,
  Registration,
  ScheduleConflict,
  TrustScoreResult,
} from '@/types/eventpulse';

/**
 * Generates a human-readable unique registration code (e.g., EP-2026-7K9M2A).
 */
export function generateRegistrationCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return `EP-${new Date().getFullYear()}-${suffix}`;
}

/**
 * Generates an opaque server-side QR verification token.
 */
export function generateQrToken(eventId: string, registrationCode: string): string {
  const randomPart =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : Math.random().toString(36).slice(2, 16);
  return `epqr_v1_${eventId.slice(0, 6)}_${registrationCode}_${randomPart}`;
}

/**
 * Computes deterministic CrowdFlow metrics for a given event from raw registrations.
 */
export function computeCrowdFlowMetrics(
  event: EventItem,
  registrations: Registration[]
): CrowdFlowMetrics {
  const eventRegs = registrations.filter((r) => r.eventId === event.id);
  const confirmedCount = eventRegs.filter((r) => r.status === 'confirmed').length;
  const waitlistCount = eventRegs.filter((r) => r.status === 'waitlisted').length;
  const cancelledCount = eventRegs.filter((r) => r.status === 'cancelled').length;
  const checkedInCount = eventRegs.filter(
    (r) => r.status === 'confirmed' && Boolean(r.checkedInAt)
  ).length;
  const remainingSeats = Math.max(0, event.capacity - confirmedCount);
  const occupancyPct =
    event.capacity > 0 ? Math.min(100, Math.round((confirmedCount / event.capacity) * 100)) : 0;
  const checkInRatePct =
    confirmedCount > 0 ? Math.min(100, Math.round((checkedInCount / confirmedCount) * 100)) : 0;

  return {
    eventId: event.id,
    capacity: event.capacity,
    totalActiveRegistrations: confirmedCount + waitlistCount,
    confirmedCount,
    waitlistCount,
    cancelledCount,
    checkedInCount,
    remainingSeats,
    occupancyPct,
    checkInRatePct,
    isFull: confirmedCount >= event.capacity,
  };
}

/**
 * Atomically registers a participant for an event, preventing duplicate registrations
 * and overbooking, and automatically placing overflow participants onto the waitlist.
 */
export function registerParticipantAtomic(params: {
  event: EventItem;
  user: Profile;
  registrations: Registration[];
  now?: Date;
}): {
  ok: boolean;
  error?: string;
  registration?: Registration;
  nextRegistrations: Registration[];
} {
  const { event, user, registrations, now = new Date() } = params;

  if (event.status === 'cancelled') {
    return {
      ok: false,
      error: 'This event has been cancelled and is no longer accepting registrations.',
      nextRegistrations: registrations,
    };
  }
  if (event.status === 'draft') {
    return {
      ok: false,
      error: 'This event is not published yet.',
      nextRegistrations: registrations,
    };
  }
  if (new Date(event.registrationDeadline).getTime() < now.getTime()) {
    return {
      ok: false,
      error: 'The registration deadline for this event has passed.',
      nextRegistrations: registrations,
    };
  }

  // Prevent duplicate active registration (confirmed or waitlisted)
  const existingActive = registrations.find(
    (r) =>
      r.eventId === event.id &&
      r.userId === user.id &&
      (r.status === 'confirmed' || r.status === 'waitlisted')
  );
  if (existingActive) {
    return {
      ok: false,
      error:
        existingActive.status === 'confirmed'
          ? `You are already confirmed for this event (${existingActive.registrationCode}).`
          : `You are already on the waiting list (#${existingActive.waitlistPosition ?? 1}).`,
      nextRegistrations: registrations,
    };
  }

  const eventRegs = registrations.filter((r) => r.eventId === event.id);
  const confirmedCount = eventRegs.filter((r) => r.status === 'confirmed').length;
  const waitlistCount = eventRegs.filter((r) => r.status === 'waitlisted').length;

  const isConfirmed = confirmedCount < event.capacity;
  const registrationCode = generateRegistrationCode();
  const qrToken = generateQrToken(event.id, registrationCode);

  const newReg: Registration = {
    id: `reg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    registrationCode,
    qrToken,
    eventId: event.id,
    userId: user.id,
    participantName: user.fullName,
    participantEmail: user.email,
    status: isConfirmed ? 'confirmed' : 'waitlisted',
    waitlistPosition: isConfirmed ? null : waitlistCount + 1,
    registeredAt: now.toISOString(),
    promotedAt: null,
    cancelledAt: null,
    checkedInAt: null,
  };

  return {
    ok: true,
    registration: newReg,
    nextRegistrations: [newReg, ...registrations],
  };
}

/**
 * Cancels a registration while preserving history, and automatically promotes
 * the next eligible waitlisted participant when a confirmed seat opens up.
 */
export function cancelRegistrationAtomic(params: {
  registrationId: string;
  event: EventItem;
  registrations: Registration[];
  now?: Date;
}): {
  ok: boolean;
  error?: string;
  cancelled?: Registration;
  promoted?: Registration;
  nextRegistrations: Registration[];
} {
  const { registrationId, event, registrations, now = new Date() } = params;
  const target = registrations.find((r) => r.id === registrationId);

  if (!target) {
    return { ok: false, error: 'Registration record not found.', nextRegistrations: registrations };
  }
  if (target.status === 'cancelled') {
    return {
      ok: false,
      error: 'This registration is already cancelled.',
      nextRegistrations: registrations,
    };
  }

  const wasConfirmed = target.status === 'confirmed';
  const nowIso = now.toISOString();

  // Mark target as cancelled (preserving history)
  let updated = registrations.map((r) =>
    r.id === registrationId
      ? {
          ...r,
          status: 'cancelled' as const,
          waitlistPosition: null,
          cancelledAt: nowIso,
        }
      : r
  );

  let promoted: Registration | undefined;

  if (wasConfirmed && event.status !== 'cancelled') {
    const confirmedAfterCancel = updated.filter(
      (r) => r.eventId === event.id && r.status === 'confirmed'
    ).length;

    if (confirmedAfterCancel < event.capacity) {
      // Find earliest waitlisted participant
      const waitlistedQueue = updated
        .filter((r) => r.eventId === event.id && r.status === 'waitlisted')
        .sort((a, b) => {
          const posA = a.waitlistPosition ?? Number.MAX_SAFE_INTEGER;
          const posB = b.waitlistPosition ?? Number.MAX_SAFE_INTEGER;
          if (posA !== posB) return posA - posB;
          return new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime();
        });

      const nextInLine = waitlistedQueue[0];
      if (nextInLine) {
        promoted = {
          ...nextInLine,
          status: 'confirmed',
          waitlistPosition: null,
          promotedAt: nowIso,
        };
        updated = updated.map((r) => (r.id === nextInLine.id ? promoted! : r));
      }
    }
  }

  // Re-index remaining waitlisted positions cleanly
  const remainingWaitlist = updated
    .filter((r) => r.eventId === event.id && r.status === 'waitlisted')
    .sort((a, b) => new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime());

  const posMap = new Map<string, number>();
  remainingWaitlist.forEach((r, idx) => posMap.set(r.id, idx + 1));

  updated = updated.map((r) =>
    posMap.has(r.id) ? { ...r, waitlistPosition: posMap.get(r.id)! } : r
  );

  const cancelled = updated.find((r) => r.id === registrationId);

  return {
    ok: true,
    cancelled,
    promoted,
    nextRegistrations: updated,
  };
}

/**
 * Reconciles capacity upward if an organizer increases event capacity,
 * automatically promoting waitlisted participants up to the new capacity.
 */
export function promoteWaitlistUpToCapacity(params: {
  event: EventItem;
  registrations: Registration[];
  now?: Date;
}): {
  promotedList: Registration[];
  nextRegistrations: Registration[];
} {
  const { event, registrations, now = new Date() } = params;
  if (event.status === 'cancelled') {
    return { promotedList: [], nextRegistrations: registrations };
  }

  const confirmedCount = registrations.filter(
    (r) => r.eventId === event.id && r.status === 'confirmed'
  ).length;
  const openSlots = Math.max(0, event.capacity - confirmedCount);
  if (openSlots === 0) {
    return { promotedList: [], nextRegistrations: registrations };
  }

  const waitlistedQueue = registrations
    .filter((r) => r.eventId === event.id && r.status === 'waitlisted')
    .sort((a, b) => new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime());

  const toPromote = waitlistedQueue.slice(0, openSlots);
  const promotedIds = new Set(toPromote.map((r) => r.id));
  const nowIso = now.toISOString();

  const promotedList: Registration[] = [];
  let updated = registrations.map((r) => {
    if (promotedIds.has(r.id)) {
      const next: Registration = {
        ...r,
        status: 'confirmed',
        waitlistPosition: null,
        promotedAt: nowIso,
      };
      promotedList.push(next);
      return next;
    }
    return r;
  });

  const remainingWaitlist = updated
    .filter((r) => r.eventId === event.id && r.status === 'waitlisted')
    .sort((a, b) => new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime());

  const posMap = new Map<string, number>();
  remainingWaitlist.forEach((r, idx) => posMap.set(r.id, idx + 1));

  updated = updated.map((r) =>
    posMap.has(r.id) ? { ...r, waitlistPosition: posMap.get(r.id)! } : r
  );

  return { promotedList, nextRegistrations: updated };
}

/**
 * Server-side style QR verification & duplicate check-in prevention.
 * Accepts either the raw QR token, a JSON payload containing qrToken, or a manual registrationCode.
 */
export function verifyAndCheckIn(params: {
  rawInput: string;
  selectedEventId?: string;
  verifierName: string;
  method: 'qr_camera' | 'qr_image' | 'manual_id';
  events: EventItem[];
  registrations: Registration[];
  checkIns: CheckInRecord[];
  now?: Date;
}): {
  response: CheckInVerificationResponse;
  nextRegistrations: Registration[];
  nextCheckIns: CheckInRecord[];
} {
  const {
    rawInput,
    selectedEventId,
    verifierName,
    method,
    events,
    registrations,
    checkIns,
    now = new Date(),
  } = params;

  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      response: {
        ok: false,
        code: 'INVALID_QR',
        message: 'Empty QR code or registration ID.',
      },
      nextRegistrations: registrations,
      nextCheckIns: checkIns,
    };
  }

  let lookupToken = trimmed;
  let lookupCode = trimmed.toUpperCase();
  let isJsonPayload = false;

  // Support JSON-encoded QR payload { qrToken, registrationCode }
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed) as { qrToken?: string; registrationCode?: string };
      if (!parsed.qrToken || typeof parsed.qrToken !== 'string') {
        return {
          response: {
            ok: false,
            code: 'INVALID_QR',
            message: 'QR payload missing required verification token.',
          },
          nextRegistrations: registrations,
          nextCheckIns: checkIns,
        };
      }
      isJsonPayload = true;
      lookupToken = parsed.qrToken.trim();
      lookupCode =
        typeof parsed.registrationCode === 'string'
          ? parsed.registrationCode.trim().toUpperCase()
          : '';
    } catch {
      return {
        response: {
          ok: false,
          code: 'INVALID_QR',
          message: 'Malformed QR payload. Verification rejected.',
        },
        nextRegistrations: registrations,
        nextCheckIns: checkIns,
      };
    }
  }

  const registration = registrations.find((r) =>
    isJsonPayload
      ? r.qrToken === lookupToken &&
        (!lookupCode || r.registrationCode.toUpperCase() === lookupCode)
      : r.qrToken === lookupToken || r.registrationCode.toUpperCase() === lookupCode
  );

  if (!registration) {
    return {
      response: {
        ok: false,
        code: 'INVALID_QR',
        message: `No valid ticket found for "${trimmed.slice(0, 32)}". Verification rejected.`,
      },
      nextRegistrations: registrations,
      nextCheckIns: checkIns,
    };
  }

  const event = events.find((e) => e.id === registration.eventId);
  if (!event) {
    return {
      response: {
        ok: false,
        code: 'INVALID_QR',
        message: 'Associated event record could not be found.',
      },
      nextRegistrations: registrations,
      nextCheckIns: checkIns,
    };
  }

  if (selectedEventId && selectedEventId !== 'all' && registration.eventId !== selectedEventId) {
    return {
      response: {
        ok: false,
        code: 'WRONG_EVENT',
        message: `Ticket belongs to "${event.title}", not the currently selected event filter.`,
        registration,
        event,
      },
      nextRegistrations: registrations,
      nextCheckIns: checkIns,
    };
  }

  if (event.status === 'cancelled') {
    return {
      response: {
        ok: false,
        code: 'EVENT_CANCELLED',
        message: `"${event.title}" has been cancelled. Check-in is disabled.`,
        registration,
        event,
      },
      nextRegistrations: registrations,
      nextCheckIns: checkIns,
    };
  }

  if (registration.status !== 'confirmed') {
    return {
      response: {
        ok: false,
        code: 'NOT_CONFIRMED',
        message:
          registration.status === 'waitlisted'
            ? `${registration.participantName} is currently on the waiting list (#${registration.waitlistPosition ?? 1}) and does not hold a confirmed seat.`
            : `Registration ${registration.registrationCode} was cancelled and is no longer valid.`,
        registration,
        event,
      },
      nextRegistrations: registrations,
      nextCheckIns: checkIns,
    };
  }

  const existingCheckIn = checkIns.find((c) => c.registrationId === registration.id);
  if (registration.checkedInAt || existingCheckIn) {
    const timestamp = existingCheckIn?.checkedInAt ?? registration.checkedInAt ?? '';
    return {
      response: {
        ok: false,
        code: 'DUPLICATE_CHECK_IN',
        message: `Duplicate check-in blocked! ${registration.participantName} (${registration.registrationCode}) already checked in at ${new Date(
          timestamp
        ).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
        registration,
        event,
        checkIn: existingCheckIn,
      },
      nextRegistrations: registrations,
      nextCheckIns: checkIns,
    };
  }

  const nowIso = now.toISOString();
  const newCheckIn: CheckInRecord = {
    id: `chk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    registrationId: registration.id,
    registrationCode: registration.registrationCode,
    eventId: event.id,
    userId: registration.userId,
    participantName: registration.participantName,
    verifiedBy: verifierName,
    method,
    checkedInAt: nowIso,
  };

  const updatedRegistration: Registration = {
    ...registration,
    checkedInAt: nowIso,
  };

  const nextRegistrations = registrations.map((r) =>
    r.id === registration.id ? updatedRegistration : r
  );

  return {
    response: {
      ok: true,
      code: 'VERIFIED',
      message: `Verified & Checked In: ${registration.participantName} for ${event.title}.`,
      registration: updatedRegistration,
      event,
      checkIn: newCheckIn,
    },
    nextRegistrations,
    nextCheckIns: [newCheckIn, ...checkIns],
  };
}

/**
 * Detects overlapping schedules across a participant's active registrations.
 */
export function detectScheduleConflicts(
  userRegistrations: Registration[],
  events: EventItem[]
): ScheduleConflict[] {
  const activeRegs = userRegistrations.filter(
    (r) => r.status === 'confirmed' || r.status === 'waitlisted'
  );
  const activeEvents = activeRegs
    .map((r) => events.find((e) => e.id === r.eventId))
    .filter((e): e is EventItem => e !== undefined && e.status !== 'cancelled');

  const conflicts: ScheduleConflict[] = [];
  for (let i = 0; i < activeEvents.length; i += 1) {
    for (let j = i + 1; j < activeEvents.length; j += 1) {
      const a = activeEvents[i];
      const b = activeEvents[j];
      const startA = new Date(a.startAt).getTime();
      const endA = new Date(a.endAt).getTime();
      const startB = new Date(b.startAt).getTime();
      const endB = new Date(b.endAt).getTime();

      const overlapStart = Math.max(startA, startB);
      const overlapEnd = Math.min(endA, endB);
      if (overlapStart < overlapEnd) {
        conflicts.push({
          eventA: a,
          eventB: b,
          overlapMinutes: Math.round((overlapEnd - overlapStart) / 60000),
        });
      }
    }
  }
  return conflicts;
}

/**
 * Computes a transparent Event Trust Score strictly from real historical attendance
 * and organizer cancellation records. Never fabricates scores when data is sparse.
 */
export function computeEventTrustScore(
  organizerId: string,
  events: EventItem[],
  registrations: Registration[]
): TrustScoreResult {
  const orgEvents = events.filter((e) => e.organizerId === organizerId);
  const completedEvents = orgEvents.filter((e) => e.status === 'completed');
  const cancelledEvents = orgEvents.filter((e) => e.status === 'cancelled');

  const completedEventIds = new Set(completedEvents.map((e) => e.id));
  const historicalConfirmed = registrations.filter(
    (r) => completedEventIds.has(r.eventId) && r.status === 'confirmed'
  );
  const historicalCheckedIn = historicalConfirmed.filter((r) => Boolean(r.checkedInAt));

  if (completedEvents.length < 2 || historicalConfirmed.length < 5) {
    return {
      status: 'insufficient_data',
      score: null,
      label: 'Insufficient Historical Data',
      reason: `Requires at least 2 completed events and 5 confirmed historical attendees (currently ${completedEvents.length} completed event(s), ${historicalConfirmed.length} historical attendee(s)).`,
      completedEventsCount: completedEvents.length,
      historicalAttendancePct:
        historicalConfirmed.length > 0
          ? Math.round((historicalCheckedIn.length / historicalConfirmed.length) * 100)
          : null,
      cancellationRatePct:
        orgEvents.length > 0
          ? Math.round((cancelledEvents.length / orgEvents.length) * 100)
          : null,
    };
  }

  const attendanceRate = historicalCheckedIn.length / historicalConfirmed.length;
  const totalSettled = completedEvents.length + cancelledEvents.length;
  const nonCancellationRate =
    totalSettled > 0 ? (totalSettled - cancelledEvents.length) / totalSettled : 1;

  // Transparent formula: 60% actual historical attendance rate + 40% non-cancellation reliability
  const score = Math.round((attendanceRate * 0.6 + nonCancellationRate * 0.4) * 100);
  const historicalAttendancePct = Math.round(attendanceRate * 100);
  const cancellationRatePct = Math.round((1 - nonCancellationRate) * 100);

  let label = 'Reliable Organizer';
  if (score >= 88) label = 'High Reliability';
  else if (score >= 70) label = 'Consistent Track Record';
  else label = 'Moderate Reliability';

  return {
    status: 'verified',
    score,
    label,
    reason: `Derived from ${historicalCheckedIn.length}/${historicalConfirmed.length} verified check-ins across ${completedEvents.length} completed event(s) and a ${cancellationRatePct}% cancellation rate.`,
    completedEventsCount: completedEvents.length,
    historicalAttendancePct,
    cancellationRatePct,
  };
}

/**
 * Transparent rule-based event recommendations using participant interests and capacity availability.
 */
export function getRecommendedEvents(params: {
  user: Profile;
  events: EventItem[];
  registrations: Registration[];
  limit?: number;
}): RecommendationResult[] {
  const { user, events, registrations, limit = 3 } = params;
  const now = Date.now();

  const registeredEventIds = new Set(
    registrations
      .filter((r) => r.userId === user.id && r.status !== 'cancelled')
      .map((r) => r.eventId)
  );

  const candidates = events.filter(
    (e) =>
      e.status === 'published' &&
      !registeredEventIds.has(e.id) &&
      new Date(e.registrationDeadline).getTime() > now
  );

  const scored: RecommendationResult[] = candidates.map((event) => {
    let score = 0;
    const matchReasons: string[] = [];

    if (user.interests.includes(event.category)) {
      score += 50;
      matchReasons.push(`Matches your interest: ${event.category}`);
    }

    const interestKeywords = user.interests
      .flatMap((i) => i.toLowerCase().split(/[\s&]+/))
      .filter((w) => w.length > 2);

    const tagMatches = event.tags.filter((tag) =>
      interestKeywords.some((kw) => tag.toLowerCase().includes(kw))
    );
    if (tagMatches.length > 0) {
      score += tagMatches.length * 10;
      matchReasons.push(`Topic tags: ${tagMatches.slice(0, 2).join(', ')}`);
    }

    const metrics = computeCrowdFlowMetrics(event, registrations);
    if (metrics.remainingSeats > 0 && metrics.occupancyPct >= 75) {
      score += 15;
      matchReasons.push(`Filling fast (${metrics.occupancyPct}% capacity)`);
    } else if (metrics.remainingSeats > 0) {
      score += 5;
      matchReasons.push(`${metrics.remainingSeats} confirmed seats available`);
    }

    // Slight boost for sooner upcoming events (within 14 days)
    const daysAway = (new Date(event.startAt).getTime() - now) / (1000 * 60 * 60 * 24);
    if (daysAway >= 0 && daysAway <= 14) {
      score += 10;
      matchReasons.push('Happening soon');
    }

    if (matchReasons.length === 0) {
      matchReasons.push('Popular upcoming published event');
    }

    return { event, score, matchReasons };
  });

  return scored.sort((a, b) => b.score - a.score).slice(0, limit);
}

/**
 * Generates and downloads a properly escaped CSV file of participants.
 */
export function exportParticipantsCsv(
  registrations: Registration[],
  events: EventItem[]
): void {
  const eventMap = new Map(events.map((e) => [e.id, e.title]));
  const headers = [
    'Registration ID',
    'Participant Name',
    'Email',
    'Event',
    'Status',
    'Waitlist Position',
    'Registered At',
    'Promoted At',
    'Checked In At',
  ];

  const escapeCsv = (val: string | number | null | undefined) => {
    const str = val == null ? '' : String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = registrations.map((r) => [
    r.registrationCode,
    r.participantName,
    r.participantEmail,
    eventMap.get(r.eventId) ?? r.eventId,
    r.status,
    r.waitlistPosition ?? '',
    r.registeredAt,
    r.promotedAt ?? '',
    r.checkedInAt ?? '',
  ]);

  const csvContent = [headers, ...rows]
    .map((row) => row.map(escapeCsv).join(','))
    .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `eventra-participants-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
