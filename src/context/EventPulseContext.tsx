import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  DEMO_ADMIN_ID,
  DEMO_PARTICIPANT_ID,
  SEED_ANNOUNCEMENTS,
  SEED_CHECKINS,
  SEED_EVENTS,
  SEED_NOTIFICATIONS,
  SEED_PROFILES,
  SEED_REGISTRATIONS,
} from '@/data/seedData';
import {
  cancelRegistrationAtomic,
  computeCrowdFlowMetrics,
  detectScheduleConflicts,
  promoteWaitlistUpToCapacity,
  registerParticipantAtomic,
  verifyAndCheckIn,
} from '@/lib/crowdflow';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import { useToast } from '@/context/ToastContext';
import type {
  AnnouncementSeverity,
  CheckInRecord,
  CheckInVerificationResponse,
  EventAnnouncement,
  EventCategory,
  EventItem,
  EventStatus,
  NotificationItem,
  Profile,
  Registration,
  ScheduleConflict,
} from '@/types/eventpulse';

const STORAGE_KEYS = {
  profiles: 'eventpulse_v1_profiles',
  events: 'eventpulse_v1_events',
  registrations: 'eventpulse_v1_registrations',
  checkIns: 'eventpulse_v1_checkins',
  notifications: 'eventpulse_v1_notifications',
  announcements: 'eventpulse_v1_announcements',
  sessionUserId: 'eventpulse_v1_session_uid',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export interface CreateEventInput {
  title: string;
  subtitle: string;
  description: string;
  category: EventCategory;
  tags: string[];
  venue: string;
  city: string;
  isVirtual: boolean;
  startAt: string;
  endAt: string;
  registrationDeadline: string;
  capacity: number;
  status: EventStatus;
  coverImage: string;
}

interface EventPulseContextValue {
  mode: 'demo' | 'supabase';
  isLoading: boolean;
  currentUser: Profile | null;
  profiles: Profile[];
  events: EventItem[];
  registrations: Registration[];
  checkIns: CheckInRecord[];
  notifications: NotificationItem[];
  announcements: EventAnnouncement[];
  userNotifications: NotificationItem[];
  unreadNotificationCount: number;
  userConflicts: ScheduleConflict[];

  // Auth
  signIn: (email: string, password?: string) => Promise<{ ok: boolean; error?: string; user?: Profile }>;
  signUp: (input: {
    fullName: string;
    email: string;
    password?: string;
    organization?: string;
    jobTitle?: string;
    interests: EventCategory[];
  }) => Promise<{ ok: boolean; error?: string; user?: Profile }>;
  quickDemoSignIn: (role: 'participant' | 'admin') => Profile;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<Pick<Profile, 'fullName' | 'organization' | 'jobTitle' | 'interests'>>) => void;

  // Events
  createEvent: (input: CreateEventInput) => EventItem;
  updateEvent: (eventId: string, updates: Partial<CreateEventInput>) => void;
  setEventStatus: (eventId: string, status: EventStatus) => void;
  deleteEvent: (eventId: string) => void;

  // Registrations & CrowdFlow
  registerForEvent: (eventId: string) => Promise<{ ok: boolean; error?: string; registration?: Registration }>;
  cancelRegistration: (registrationId: string) => Promise<{ ok: boolean; error?: string; promoted?: Registration }>;
  registerDemoGuestForEvent: (eventId: string, name: string, email: string) => { ok: boolean; error?: string; registration?: Registration };

  // QR Check-in
  checkInParticipant: (params: {
    rawInput: string;
    selectedEventId?: string;
    method: 'qr_camera' | 'qr_image' | 'manual_id';
  }) => CheckInVerificationResponse;

  // Broadcasts & Notifications
  sendEmergencyBroadcast: (params: {
    eventId: string;
    title: string;
    message: string;
    severity: AnnouncementSeverity;
  }) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Demo utilities
  resetDemoWorkspace: () => void;
}

const EventPulseContext = createContext<EventPulseContextValue | null>(null);

export const EventPulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { addToast } = useToast();
  const mode: 'demo' | 'supabase' = isSupabaseConfigured ? 'supabase' : 'demo';

  const [isLoading, setIsLoading] = useState(true);
  const [profiles, setProfiles] = useState<Profile[]>(() =>
    readStorage(STORAGE_KEYS.profiles, SEED_PROFILES)
  );
  const [events, setEvents] = useState<EventItem[]>(() =>
    readStorage(STORAGE_KEYS.events, SEED_EVENTS)
  );
  const [registrations, setRegistrations] = useState<Registration[]>(() =>
    readStorage(STORAGE_KEYS.registrations, SEED_REGISTRATIONS)
  );
  const [checkIns, setCheckIns] = useState<CheckInRecord[]>(() =>
    readStorage(STORAGE_KEYS.checkIns, SEED_CHECKINS)
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    readStorage(STORAGE_KEYS.notifications, SEED_NOTIFICATIONS)
  );
  const [announcements, setAnnouncements] = useState<EventAnnouncement[]>(() =>
    readStorage(STORAGE_KEYS.announcements, SEED_ANNOUNCEMENTS)
  );
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    readStorage<string | null>(STORAGE_KEYS.sessionUserId, null)
  );

  // Sync to localStorage in demo mode
  useEffect(() => {
    if (mode === 'demo') {
      writeStorage(STORAGE_KEYS.profiles, profiles);
    }
  }, [mode, profiles]);

  useEffect(() => {
    if (mode === 'demo') {
      writeStorage(STORAGE_KEYS.events, events);
    }
  }, [mode, events]);

  useEffect(() => {
    if (mode === 'demo') {
      writeStorage(STORAGE_KEYS.registrations, registrations);
    }
  }, [mode, registrations]);

  useEffect(() => {
    if (mode === 'demo') {
      writeStorage(STORAGE_KEYS.checkIns, checkIns);
    }
  }, [mode, checkIns]);

  useEffect(() => {
    if (mode === 'demo') {
      writeStorage(STORAGE_KEYS.notifications, notifications);
    }
  }, [mode, notifications]);

  useEffect(() => {
    if (mode === 'demo') {
      writeStorage(STORAGE_KEYS.announcements, announcements);
    }
  }, [mode, announcements]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.sessionUserId, sessionUserId);
  }, [sessionUserId]);

  // Initial hydration (simulates brief realistic boot in demo, or loads Supabase session)
  useEffect(() => {
    let active = true;
    async function init() {
      if (mode === 'supabase' && supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (data.session?.user && active) {
            setSessionUserId(data.session.user.id);
          }
        } catch {
          // Fall back gracefully
        }
      }
      if (active) {
        setTimeout(() => {
          if (active) setIsLoading(false);
        }, 180);
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [mode]);

  const currentUser = useMemo(
    () => profiles.find((p) => p.id === sessionUserId) ?? null,
    [profiles, sessionUserId]
  );

  const userNotifications = useMemo(() => {
    if (!currentUser) return [];
    return notifications
      .filter((n) => n.userId === currentUser.id || n.userId === 'all')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [notifications, currentUser]);

  const unreadNotificationCount = useMemo(
    () => userNotifications.filter((n) => !n.read).length,
    [userNotifications]
  );

  const userConflicts = useMemo(() => {
    if (!currentUser) return [];
    const userRegs = registrations.filter((r) => r.userId === currentUser.id);
    return detectScheduleConflicts(userRegs, events);
  }, [currentUser, registrations, events]);

  const pushNotification = useCallback(
    (item: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>) => {
      const next: NotificationItem = {
        ...item,
        id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        read: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [next, ...prev]);
    },
    []
  );

  const signIn = useCallback(
    async (email: string, password?: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (!normalizedEmail) {
        return { ok: false, error: 'Please enter your email address.' };
      }

      if (mode === 'supabase' && supabase && password) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) {
          return { ok: false, error: error.message };
        }
        if (data.user) {
          setSessionUserId(data.user.id);
        }
      }

      const found = profiles.find((p) => p.email.toLowerCase() === normalizedEmail);
      if (!found) {
        return {
          ok: false,
          error:
            'No account found for that email. Try signing up as a participant or use a Demo Account below.',
        };
      }
      setSessionUserId(found.id);
      addToast({
        title: `Welcome back, ${found.fullName}`,
        description: `Signed in as ${found.role === 'admin' ? 'Organizer / Admin' : 'Participant'}`,
        variant: 'success',
      });
      return { ok: true, user: found };
    },
    [mode, profiles, addToast]
  );

  const signUp = useCallback(
    async (input: {
      fullName: string;
      email: string;
      password?: string;
      organization?: string;
      jobTitle?: string;
      interests: EventCategory[];
    }) => {
      const normalizedEmail = input.email.trim().toLowerCase();
      if (!input.fullName.trim() || !normalizedEmail) {
        return { ok: false, error: 'Full name and email are required.' };
      }

      const exists = profiles.some((p) => p.email.toLowerCase() === normalizedEmail);
      if (exists) {
        return {
          ok: false,
          error: 'An account with this email already exists. Please sign in instead.',
        };
      }

      let newId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

      if (mode === 'supabase' && supabase && input.password) {
        const { data, error } = await supabase.auth.signUp({
          email: normalizedEmail,
          password: input.password,
          options: {
            data: { full_name: input.fullName.trim() },
          },
        });
        if (error) {
          return { ok: false, error: error.message };
        }
        if (data.user) {
          newId = data.user.id;
        }
      }

      // Security requirement: Public registration ALWAYS assigns 'participant' role.
      const newProfile: Profile = {
        id: newId,
        email: normalizedEmail,
        fullName: input.fullName.trim(),
        role: 'participant',
        organization: input.organization?.trim() || 'Independent',
        jobTitle: input.jobTitle?.trim() || 'Attendee',
        interests: input.interests.length > 0 ? input.interests : ['Technology & AI'],
        avatarColor: '#5865F2',
        createdAt: new Date().toISOString(),
      };

      setProfiles((prev) => [newProfile, ...prev]);
      setSessionUserId(newProfile.id);

      pushNotification({
        userId: newProfile.id,
        title: 'Welcome to EVENTRA!',
        message:
          'Explore upcoming events, lock your seat with CrowdFlow protection, and access QR passes anytime.',
        type: 'system',
      });

      addToast({
        title: 'Account created',
        description: `Signed in as ${newProfile.fullName} (Participant)`,
        variant: 'success',
      });

      return { ok: true, user: newProfile };
    },
    [mode, profiles, pushNotification, addToast]
  );

  const quickDemoSignIn = useCallback(
    (role: 'participant' | 'admin') => {
      const targetId = role === 'admin' ? DEMO_ADMIN_ID : DEMO_PARTICIPANT_ID;
      const found =
        profiles.find((p) => p.id === targetId) ??
        SEED_PROFILES.find((p) => p.id === targetId)!;
      setSessionUserId(found.id);
      addToast({
        title: `Demo Mode: ${found.fullName}`,
        description:
          role === 'admin'
            ? 'Organizer & CrowdFlow Admin workspace active'
            : 'Participant experience active',
        variant: 'info',
      });
      return found;
    },
    [profiles, addToast]
  );

  const signOut = useCallback(async () => {
    if (mode === 'supabase' && supabase) {
      await supabase.auth.signOut().catch(() => undefined);
    }
    setSessionUserId(null);
    addToast({
      title: 'Signed out',
      description: 'Your session has been closed securely.',
      variant: 'info',
    });
  }, [mode, addToast]);

  const updateProfile = useCallback(
    (
      updates: Partial<Pick<Profile, 'fullName' | 'organization' | 'jobTitle' | 'interests'>>
    ) => {
      if (!currentUser) return;
      setProfiles((prev) =>
        prev.map((p) => (p.id === currentUser.id ? { ...p, ...updates } : p))
      );
      addToast({
        title: 'Profile updated',
        description: 'Your preferences and smart recommendation interests are saved.',
        variant: 'success',
      });
    },
    [currentUser, addToast]
  );

  const createEvent = useCallback(
    (input: CreateEventInput): EventItem => {
      const nowIso = new Date().toISOString();
      const newEvent: EventItem = {
        ...input,
        id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        organizerId: currentUser?.id ?? DEMO_ADMIN_ID,
        organizerName: currentUser?.fullName ?? 'Alex Rivera',
        organizerOrg: currentUser?.organization ?? 'EVENTRA Operations',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      setEvents((prev) => [newEvent, ...prev]);
      addToast({
        title: input.status === 'published' ? 'Event created & published' : 'Draft saved',
        description: newEvent.title,
        variant: 'success',
      });
      return newEvent;
    },
    [currentUser, addToast]
  );

  const updateEvent = useCallback(
    (eventId: string, updates: Partial<CreateEventInput>) => {
      const target = events.find((e) => e.id === eventId);
      if (!target) return;
      const updatedEvent: EventItem = {
        ...target,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      setEvents((prev) => prev.map((e) => (e.id === eventId ? updatedEvent : e)));

      // If capacity increased, automatically promote waitlisted participants
      if (updates.capacity !== undefined && updates.capacity > target.capacity) {
        const { promotedList, nextRegistrations } = promoteWaitlistUpToCapacity({
          event: updatedEvent,
          registrations,
        });
        if (promotedList.length > 0) {
          setRegistrations(nextRegistrations);
          promotedList.forEach((p) => {
            pushNotification({
              userId: p.userId,
              title: 'Promoted from Waitlist!',
              message: `Capacity expanded for ${updatedEvent.title}. Your registration (${p.registrationCode}) is now CONFIRMED.`,
              type: 'waitlist_promotion',
              eventId: updatedEvent.id,
            });
          });
          addToast({
            title: `${promotedList.length} waitlisted attendee(s) auto-promoted`,
            description: 'CrowdFlow promoted eligible participants to confirmed seats.',
            variant: 'success',
          });
          return;
        }
      }

      addToast({
        title: 'Event updated',
        description: updatedEvent.title,
        variant: 'success',
      });
    },
    [events, registrations, pushNotification, addToast]
  );

  const setEventStatus = useCallback(
    (eventId: string, status: EventStatus) => {
      const target = events.find((e) => e.id === eventId);
      if (!target) return;

      setEvents((prev) =>
        prev.map((e) =>
          e.id === eventId ? { ...e, status, updatedAt: new Date().toISOString() } : e
        )
      );

      if (status === 'cancelled') {
        // Notify active registered participants
        const affectedUserIds = Array.from(
          new Set(
            registrations
              .filter((r) => r.eventId === eventId && r.status !== 'cancelled')
              .map((r) => r.userId)
          )
        );
        affectedUserIds.forEach((uid) => {
          pushNotification({
            userId: uid,
            title: `Event Cancelled: ${target.title}`,
            message: 'The organizer has cancelled this event. Please check announcements for details.',
            type: 'broadcast',
            eventId,
          });
        });
      }

      addToast({
        title: `Event marked as ${status}`,
        description: target.title,
        variant: status === 'cancelled' ? 'warning' : 'success',
      });
    },
    [events, registrations, pushNotification, addToast]
  );

  const deleteEvent = useCallback(
    (eventId: string) => {
      const target = events.find((e) => e.id === eventId);
      setEvents((prev) => prev.filter((e) => e.id !== eventId));
      setRegistrations((prev) => prev.filter((r) => r.eventId !== eventId));
      setCheckIns((prev) => prev.filter((c) => c.eventId !== eventId));
      addToast({
        title: 'Event deleted',
        description: target ? `"${target.title}" removed.` : undefined,
        variant: 'info',
      });
    },
    [events, addToast]
  );

  const registerForEvent = useCallback(
    async (eventId: string) => {
      if (!currentUser) {
        return { ok: false, error: 'Please sign in to register for events.' };
      }
      const event = events.find((e) => e.id === eventId);
      if (!event) {
        return { ok: false, error: 'Event not found.' };
      }

      // Check schedule conflict before finalizing so we can warn user cleanly
      const existingRegs = registrations.filter((r) => r.userId === currentUser.id);
      const pseudoReg: Registration = {
        id: 'temp',
        registrationCode: 'TEMP',
        qrToken: 'TEMP',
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
      };
      const newConflicts = detectScheduleConflicts([...existingRegs, pseudoReg], events).filter(
        (c) => c.eventA.id === event.id || c.eventB.id === event.id
      );

      const result = registerParticipantAtomic({
        event,
        user: currentUser,
        registrations,
      });

      if (!result.ok || !result.registration) {
        addToast({
          title: 'Registration blocked',
          description: result.error,
          variant: 'error',
        });
        return { ok: false, error: result.error };
      }

      setRegistrations(result.nextRegistrations);

      const reg = result.registration;
      pushNotification({
        userId: currentUser.id,
        title:
          reg.status === 'confirmed'
            ? `Confirmed: ${event.title}`
            : `Waitlisted (#${reg.waitlistPosition}): ${event.title}`,
        message:
          reg.status === 'confirmed'
            ? `Seat locked (ID: ${reg.registrationCode}). Your QR ticket is now available.`
            : `Event capacity reached. You are #${reg.waitlistPosition} on CrowdFlow's auto-promotion waitlist.`,
        type: 'registration',
        eventId: event.id,
      });

      if (newConflicts.length > 0) {
        const conflictWith =
          newConflicts[0].eventA.id === event.id ? newConflicts[0].eventB : newConflicts[0].eventA;
        pushNotification({
          userId: currentUser.id,
          title: 'Schedule Conflict Detected',
          message: `"${event.title}" overlaps with "${conflictWith.title}" by ${newConflicts[0].overlapMinutes} min.`,
          type: 'conflict',
          eventId: event.id,
        });
        addToast({
          title:
            reg.status === 'confirmed'
              ? 'Registered — Schedule Overlap Detected'
              : `Joined Waitlist #${reg.waitlistPosition}`,
          description: `Heads up: overlaps with "${conflictWith.title}".`,
          variant: 'warning',
        });
      } else {
        addToast({
          title:
            reg.status === 'confirmed'
              ? 'Seat Confirmed!'
              : `Added to Waiting List (#${reg.waitlistPosition})`,
          description:
            reg.status === 'confirmed'
              ? `Ticket ${reg.registrationCode} generated.`
              : 'You will be automatically promoted if a confirmed attendee cancels.',
          variant: reg.status === 'confirmed' ? 'success' : 'warning',
        });
      }

      return { ok: true, registration: reg };
    },
    [currentUser, events, registrations, pushNotification, addToast]
  );

  const registerDemoGuestForEvent = useCallback(
    (eventId: string, name: string, email: string) => {
      const event = events.find((e) => e.id === eventId);
      if (!event) return { ok: false, error: 'Event not found.' };

      const guestUser: Profile = {
        id: `usr_sim_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        email: email.trim().toLowerCase(),
        fullName: name.trim(),
        role: 'participant',
        organization: 'Guest Attendee',
        jobTitle: 'Participant',
        interests: [event.category],
        avatarColor: '#38BDF8',
        createdAt: new Date().toISOString(),
      };

      const result = registerParticipantAtomic({
        event,
        user: guestUser,
        registrations,
      });

      if (!result.ok || !result.registration) {
        return { ok: false, error: result.error };
      }

      setProfiles((prev) => [guestUser, ...prev]);
      setRegistrations(result.nextRegistrations);
      addToast({
        title:
          result.registration.status === 'confirmed'
            ? `Registered ${guestUser.fullName}`
            : `Waitlisted ${guestUser.fullName} (#${result.registration.waitlistPosition})`,
        description: `${event.title} (${computeCrowdFlowMetrics(event, result.nextRegistrations).confirmedCount}/${event.capacity} confirmed)`,
        variant: result.registration.status === 'confirmed' ? 'success' : 'warning',
      });
      return { ok: true, registration: result.registration };
    },
    [events, registrations, addToast]
  );

  const cancelRegistration = useCallback(
    async (registrationId: string) => {
      const target = registrations.find((r) => r.id === registrationId);
      if (!target) {
        return { ok: false, error: 'Registration not found.' };
      }
      const event = events.find((e) => e.id === target.eventId);
      if (!event) {
        return { ok: false, error: 'Associated event not found.' };
      }

      const result = cancelRegistrationAtomic({
        registrationId,
        event,
        registrations,
      });

      if (!result.ok) {
        addToast({ title: 'Could not cancel', description: result.error, variant: 'error' });
        return { ok: false, error: result.error };
      }

      setRegistrations(result.nextRegistrations);

      if (result.promoted) {
        pushNotification({
          userId: result.promoted.userId,
          title: 'Promoted from Waitlist to Confirmed!',
          message: `A seat opened for "${event.title}". Your ticket (${result.promoted.registrationCode}) is now CONFIRMED with an active QR pass.`,
          type: 'waitlist_promotion',
          eventId: event.id,
        });
        pushNotification({
          userId: DEMO_ADMIN_ID,
          title: 'CrowdFlow Auto-Promotion Executed',
          message: `${result.promoted.participantName} (${result.promoted.registrationCode}) was automatically promoted to confirmed for "${event.title}".`,
          type: 'waitlist_promotion',
          eventId: event.id,
        });
        addToast({
          title: 'Registration cancelled & waitlist promoted',
          description: `${result.promoted.participantName} automatically moved from Waitlist #1 to Confirmed.`,
          variant: 'success',
        });
      } else {
        addToast({
          title: 'Registration cancelled',
          description: `Record ${target.registrationCode} archived in registration history.`,
          variant: 'info',
        });
      }

      return { ok: true, promoted: result.promoted };
    },
    [registrations, events, pushNotification, addToast]
  );

  const checkInParticipant = useCallback(
    (params: {
      rawInput: string;
      selectedEventId?: string;
      method: 'qr_camera' | 'qr_image' | 'manual_id';
    }): CheckInVerificationResponse => {
      const { response, nextRegistrations, nextCheckIns } = verifyAndCheckIn({
        rawInput: params.rawInput,
        selectedEventId: params.selectedEventId,
        verifierName: currentUser?.fullName ?? 'Gate Scanner',
        method: params.method,
        events,
        registrations,
        checkIns,
      });

      if (response.ok && response.registration && response.event) {
        setRegistrations(nextRegistrations);
        setCheckIns(nextCheckIns);
        pushNotification({
          userId: response.registration.userId,
          title: `Checked In: ${response.event.title}`,
          message: `Verified at gate (${response.registration.registrationCode}). Enjoy the event!`,
          type: 'check_in',
          eventId: response.event.id,
        });
        addToast({
          title: 'Check-In Verified',
          description: `${response.registration.participantName} marked present.`,
          variant: 'success',
        });
      } else {
        addToast({
          title:
            response.code === 'DUPLICATE_CHECK_IN' ? 'Duplicate Check-In Blocked' : 'Verification Failed',
          description: response.message,
          variant: 'error',
        });
      }

      return response;
    },
    [currentUser, events, registrations, checkIns, pushNotification, addToast]
  );

  const sendEmergencyBroadcast = useCallback(
    (params: {
      eventId: string;
      title: string;
      message: string;
      severity: AnnouncementSeverity;
    }) => {
      const event = events.find((e) => e.id === params.eventId);
      if (!event) return;

      const announcement: EventAnnouncement = {
        id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        eventId: event.id,
        eventTitle: event.title,
        senderId: currentUser?.id ?? DEMO_ADMIN_ID,
        senderName: currentUser?.fullName ?? 'Alex Rivera',
        title: params.title.trim(),
        message: params.message.trim(),
        severity: params.severity,
        createdAt: new Date().toISOString(),
      };

      setAnnouncements((prev) => [announcement, ...prev]);

      // Fan out notification to all active (confirmed + waitlisted) participants of this event
      const recipientIds = Array.from(
        new Set(
          registrations
            .filter((r) => r.eventId === event.id && r.status !== 'cancelled')
            .map((r) => r.userId)
        )
      );

      const newNotifs: NotificationItem[] = recipientIds.map((uid) => ({
        id: `notif_${Date.now()}_${uid}_${Math.random().toString(36).slice(2, 5)}`,
        userId: uid,
        title: `[${params.severity.replace('_', ' ').toUpperCase()}] ${announcement.title}`,
        message: `${event.title}: ${announcement.message}`,
        type: 'broadcast',
        eventId: event.id,
        read: false,
        createdAt: new Date().toISOString(),
      }));

      if (newNotifs.length > 0) {
        setNotifications((prev) => [...newNotifs, ...prev]);
      }

      addToast({
        title: 'Broadcast delivered',
        description: `Sent to ${recipientIds.length} registered participant(s) for ${event.title}.`,
        variant: 'success',
      });
    },
    [events, currentUser, registrations, addToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    if (!currentUser) return;
    setNotifications((prev) =>
      prev.map((n) => (n.userId === currentUser.id || n.userId === 'all' ? { ...n, read: true } : n))
    );
  }, [currentUser]);

  const resetDemoWorkspace = useCallback(() => {
    setProfiles(SEED_PROFILES);
    setEvents(SEED_EVENTS);
    setRegistrations(SEED_REGISTRATIONS);
    setCheckIns(SEED_CHECKINS);
    setNotifications(SEED_NOTIFICATIONS);
    setAnnouncements(SEED_ANNOUNCEMENTS);
    addToast({
      title: 'Demo workspace reset',
      description: 'Restored initial CrowdFlow, events, tickets, and historical records.',
      variant: 'info',
    });
  }, [addToast]);

  return (
    <EventPulseContext.Provider
      value={{
        mode,
        isLoading,
        currentUser,
        profiles,
        events,
        registrations,
        checkIns,
        notifications,
        announcements,
        userNotifications,
        unreadNotificationCount,
        userConflicts,
        signIn,
        signUp,
        quickDemoSignIn,
        signOut,
        updateProfile,
        createEvent,
        updateEvent,
        setEventStatus,
        deleteEvent,
        registerForEvent,
        cancelRegistration,
        registerDemoGuestForEvent,
        checkInParticipant,
        sendEmergencyBroadcast,
        markNotificationRead,
        markAllNotificationsRead,
        resetDemoWorkspace,
      }}
    >
      {children}
    </EventPulseContext.Provider>
  );
};

export function useEventPulse() {
  const ctx = useContext(EventPulseContext);
  if (!ctx) {
    throw new Error('useEventPulse must be used inside EventPulseProvider');
  }
  return ctx;
}
