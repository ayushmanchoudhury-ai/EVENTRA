export type UserRole = 'participant' | 'admin';

export type EventCategory =
  | 'Technology & AI'
  | 'Design & Product'
  | 'Startup & VC'
  | 'Developer Summit'
  | 'Workshop & Lab'
  | 'Community & Networking';

export type EventStatus = 'draft' | 'published' | 'cancelled' | 'completed';

export type RegistrationStatus = 'confirmed' | 'waitlisted' | 'cancelled';

export type AnnouncementSeverity = 'info' | 'venue_change' | 'postponed' | 'cancelled';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  organization: string;
  jobTitle: string;
  interests: EventCategory[];
  avatarColor: string;
  createdAt: string;
}

export interface EventItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: EventCategory;
  tags: string[];
  venue: string;
  city: string;
  isVirtual: boolean;
  startAt: string; // ISO string
  endAt: string;   // ISO string
  registrationDeadline: string; // ISO string
  capacity: number;
  status: EventStatus;
  coverImage: string;
  organizerId: string;
  organizerName: string;
  organizerOrg: string;
  createdAt: string;
  updatedAt: string;
}

export interface Registration {
  id: string;
  registrationCode: string; // Human-friendly unique ID, e.g., EP-2026-A81F
  qrToken: string;          // Server-verified unique token encoded in QR
  eventId: string;
  userId: string;
  participantName: string;
  participantEmail: string;
  status: RegistrationStatus;
  waitlistPosition: number | null;
  registeredAt: string;
  promotedAt: string | null;
  cancelledAt: string | null;
  checkedInAt: string | null;
}

export interface CheckInRecord {
  id: string;
  registrationId: string;
  registrationCode: string;
  eventId: string;
  userId: string;
  participantName: string;
  verifiedBy: string;
  method: 'qr_camera' | 'qr_image' | 'manual_id';
  checkedInAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string; // Target user ID or 'all'
  title: string;
  message: string;
  type: 'registration' | 'waitlist_promotion' | 'check_in' | 'broadcast' | 'conflict' | 'system';
  eventId?: string;
  read: boolean;
  createdAt: string;
}

export interface EventAnnouncement {
  id: string;
  eventId: string;
  eventTitle: string;
  senderId: string;
  senderName: string;
  title: string;
  message: string;
  severity: AnnouncementSeverity;
  createdAt: string;
}

export interface CrowdFlowMetrics {
  eventId: string;
  capacity: number;
  totalActiveRegistrations: number;
  confirmedCount: number;
  waitlistCount: number;
  cancelledCount: number;
  checkedInCount: number;
  remainingSeats: number;
  occupancyPct: number;
  checkInRatePct: number;
  isFull: boolean;
}

export interface ScheduleConflict {
  eventA: EventItem;
  eventB: EventItem;
  overlapMinutes: number;
}

export interface TrustScoreResult {
  status: 'verified' | 'insufficient_data';
  score: number | null; // 0 - 100 when verified
  label: string;
  reason: string;
  completedEventsCount: number;
  historicalAttendancePct: number | null;
  cancellationRatePct: number | null;
}

export interface RecommendationResult {
  event: EventItem;
  score: number;
  matchReasons: string[];
}

export interface CheckInVerificationResponse {
  ok: boolean;
  code:
    | 'VERIFIED'
    | 'DUPLICATE_CHECK_IN'
    | 'INVALID_QR'
    | 'NOT_CONFIRMED'
    | 'EVENT_CANCELLED'
    | 'WRONG_EVENT';
  message: string;
  registration?: Registration;
  event?: EventItem;
  checkIn?: CheckInRecord;
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'error' | 'warning' | 'info';
}
