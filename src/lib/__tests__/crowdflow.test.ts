import { describe, expect, it } from 'vitest';
import {
  cancelRegistrationAtomic,
  computeCrowdFlowMetrics,
  computeEventTrustScore,
  detectScheduleConflicts,
  registerParticipantAtomic,
  verifyAndCheckIn,
} from '@/lib/crowdflow';
import type { CheckInRecord, EventItem, Profile, Registration } from '@/types/eventpulse';

const baseEvent: EventItem = {
  id: 'evt_test_1',
  title: 'CrowdFlow Stress Test Event',
  subtitle: 'Testing atomic capacity',
  description: 'Test description',
  category: 'Technology & AI',
  tags: ['AI'],
  venue: 'Main Hall',
  city: 'SF',
  isVirtual: false,
  startAt: '2026-12-20T10:00:00.000Z',
  endAt: '2026-12-20T13:00:00.000Z',
  registrationDeadline: '2026-12-19T23:59:00.000Z',
  capacity: 2,
  status: 'published',
  coverImage: '',
  organizerId: 'org_1',
  organizerName: 'Alex Rivera',
  organizerOrg: 'EVENTRA',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

const makeUser = (id: string, name: string): Profile => ({
  id,
  email: `${id}@example.com`,
  fullName: name,
  role: 'participant',
  organization: 'TestOrg',
  jobTitle: 'Engineer',
  interests: ['Technology & AI'],
  avatarColor: '#5865F2',
  createdAt: '2026-12-01T00:00:00.000Z',
});

describe('CrowdFlow Intelligence & Verification Engine', () => {
  it('enforces capacity, queues waitlisted attendees, prevents duplicates, and auto-promotes on cancellation', () => {
    const u1 = makeUser('u1', 'User One');
    const u2 = makeUser('u2', 'User Two');
    const u3 = makeUser('u3', 'User Three');

    let regs: Registration[] = [];
    const now = new Date('2026-12-12T10:00:00.000Z');

    const r1 = registerParticipantAtomic({ event: baseEvent, user: u1, registrations: regs, now });
    expect(r1.ok).toBe(true);
    expect(r1.registration?.status).toBe('confirmed');
    regs = r1.nextRegistrations;

    // Duplicate check for u1
    const dup = registerParticipantAtomic({ event: baseEvent, user: u1, registrations: regs, now });
    expect(dup.ok).toBe(false);

    const r2 = registerParticipantAtomic({ event: baseEvent, user: u2, registrations: regs, now });
    expect(r2.ok).toBe(true);
    expect(r2.registration?.status).toBe('confirmed');
    regs = r2.nextRegistrations;

    // Capacity is 2 -> u3 must go to waitlist #1
    const r3 = registerParticipantAtomic({ event: baseEvent, user: u3, registrations: regs, now });
    expect(r3.ok).toBe(true);
    expect(r3.registration?.status).toBe('waitlisted');
    expect(r3.registration?.waitlistPosition).toBe(1);
    regs = r3.nextRegistrations;

    const metricsFull = computeCrowdFlowMetrics(baseEvent, regs);
    expect(metricsFull.confirmedCount).toBe(2);
    expect(metricsFull.waitlistCount).toBe(1);
    expect(metricsFull.remainingSeats).toBe(0);
    expect(metricsFull.isFull).toBe(true);

    // Cancel u1 -> u3 should automatically promote to confirmed, and u1 history preserved
    const cancelRes = cancelRegistrationAtomic({
      registrationId: r1.registration!.id,
      event: baseEvent,
      registrations: regs,
      now,
    });
    expect(cancelRes.ok).toBe(true);
    expect(cancelRes.cancelled?.status).toBe('cancelled');
    expect(cancelRes.promoted?.userId).toBe('u3');
    expect(cancelRes.promoted?.status).toBe('confirmed');
    regs = cancelRes.nextRegistrations;

    const metricsAfter = computeCrowdFlowMetrics(baseEvent, regs);
    expect(metricsAfter.confirmedCount).toBe(2);
    expect(metricsAfter.waitlistCount).toBe(0);
    expect(metricsAfter.cancelledCount).toBe(1);
  });

  it('validates QR check-ins server-side and blocks duplicate or waitlisted check-ins', () => {
    const u1 = makeUser('u1', 'Alice');
    const u2 = makeUser('u2', 'Bob');
    const u3 = makeUser('u3', 'Charlie');
    const now = new Date('2026-12-12T10:00:00.000Z');

    let regs: Registration[] = [];
    let checkIns: CheckInRecord[] = [];

    const r1 = registerParticipantAtomic({ event: baseEvent, user: u1, registrations: regs, now });
    regs = r1.nextRegistrations;
    const r2 = registerParticipantAtomic({ event: baseEvent, user: u2, registrations: regs, now });
    regs = r2.nextRegistrations;
    const r3 = registerParticipantAtomic({ event: baseEvent, user: u3, registrations: regs, now });
    regs = r3.nextRegistrations; // Waitlisted

    // Waitlisted user rejected
    const waitCheck = verifyAndCheckIn({
      rawInput: r3.registration!.qrToken,
      verifierName: 'Gate Admin',
      method: 'qr_camera',
      events: [baseEvent],
      registrations: regs,
      checkIns,
      now,
    });
    expect(waitCheck.response.ok).toBe(false);
    expect(waitCheck.response.code).toBe('NOT_CONFIRMED');

    // Valid check-in succeeds
    const validCheck = verifyAndCheckIn({
      rawInput: r1.registration!.registrationCode,
      verifierName: 'Gate Admin',
      method: 'manual_id',
      events: [baseEvent],
      registrations: regs,
      checkIns,
      now,
    });
    expect(validCheck.response.ok).toBe(true);
    expect(validCheck.response.code).toBe('VERIFIED');
    regs = validCheck.nextRegistrations;
    checkIns = validCheck.nextCheckIns;

    // Duplicate check-in rejected
    const dupCheck = verifyAndCheckIn({
      rawInput: r1.registration!.qrToken,
      verifierName: 'Gate Admin',
      method: 'qr_camera',
      events: [baseEvent],
      registrations: regs,
      checkIns,
      now,
    });
    expect(dupCheck.response.ok).toBe(false);
    expect(dupCheck.response.code).toBe('DUPLICATE_CHECK_IN');

    // Invalid QR rejected
    const invalidCheck = verifyAndCheckIn({
      rawInput: 'EP-FAKE-TOKEN',
      verifierName: 'Gate Admin',
      method: 'qr_camera',
      events: [baseEvent],
      registrations: regs,
      checkIns,
      now,
    });
    expect(invalidCheck.response.ok).toBe(false);
    expect(invalidCheck.response.code).toBe('INVALID_QR');

    // Spoofed JSON QR with valid code but tampered token must be rejected
    const spoofedJsonCheck = verifyAndCheckIn({
      rawInput: JSON.stringify({
        registrationCode: r2.registration!.registrationCode,
        qrToken: 'tampered_token',
      }),
      verifierName: 'Gate Admin',
      method: 'qr_camera',
      events: [baseEvent],
      registrations: regs,
      checkIns,
      now,
    });
    expect(spoofedJsonCheck.response.ok).toBe(false);
    expect(spoofedJsonCheck.response.code).toBe('INVALID_QR');
  });

  it('detects overlapping event schedules and keeps trust score honest when data is insufficient', () => {
    const overlappingEvent: EventItem = {
      ...baseEvent,
      id: 'evt_test_2',
      title: 'Overlapping Session',
      startAt: '2026-12-20T11:30:00.000Z',
      endAt: '2026-12-20T14:00:00.000Z',
    };

    const userRegs: Registration[] = [
      {
        id: 'rA',
        registrationCode: 'EP-1',
        qrToken: 'q1',
        eventId: baseEvent.id,
        userId: 'u1',
        participantName: 'Alice',
        participantEmail: 'a@example.com',
        status: 'confirmed',
        waitlistPosition: null,
        registeredAt: '2026-12-10T00:00:00.000Z',
        promotedAt: null,
        cancelledAt: null,
        checkedInAt: null,
      },
      {
        id: 'rB',
        registrationCode: 'EP-2',
        qrToken: 'q2',
        eventId: overlappingEvent.id,
        userId: 'u1',
        participantName: 'Alice',
        participantEmail: 'a@example.com',
        status: 'confirmed',
        waitlistPosition: null,
        registeredAt: '2026-12-10T00:00:00.000Z',
        promotedAt: null,
        cancelledAt: null,
        checkedInAt: null,
      },
    ];

    const conflicts = detectScheduleConflicts(userRegs, [baseEvent, overlappingEvent]);
    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].overlapMinutes).toBe(90);

    const trust = computeEventTrustScore('org_1', [baseEvent], userRegs);
    expect(trust.status).toBe('insufficient_data');
    expect(trust.score).toBeNull();
  });
});
