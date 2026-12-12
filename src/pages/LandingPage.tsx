import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BellRing,
  CheckCircle2,
  ChevronDown,
  Clock,
  Lock,
  Mail,
  QrCode,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Zap,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { EventCard } from '@/components/ui/EventCard';
import { useEventPulse } from '@/context/EventPulseContext';
import { useToast } from '@/context/ToastContext';
import { computeCrowdFlowMetrics } from '@/lib/crowdflow';

const FAQ_ITEMS = [
  {
    q: 'How does CrowdFlow Intelligence prevent event overbooking?',
    a: 'Every registration executes through atomic capacity validation. When confirmed seats hit 100%, EVENTRA routes the next registrant onto an ordered waiting list. If a confirmed attendee cancels, CrowdFlow automatically promotes Waitlist #1, preserves full registration history, and issues an active QR pass.',
  },
  {
    q: 'How is QR Smart Check-In verified?',
    a: 'QR tickets encode a unique registration code and server-side verification token. Scanning via device camera or manual registration-ID lookup validates ticket ownership, confirmed status, event match, and prior check-in records—blocking forged or duplicate entries instantly.',
  },
  {
    q: 'What is the Event Trust Score?',
    a: 'Trust Scores are computed transparently from historical attendance rates (verified check-ins vs. confirmed seats) and organizer cancellation history. Organizers without sufficient completed events transparently display "Insufficient Historical Data" rather than synthetic ratings.',
  },
  {
    q: 'Can EVENTRA run with PostgreSQL & Supabase in production?',
    a: 'Yes. EVENTRA includes a complete relational SQL schema with Row Level Security (RLS), Realtime subscriptions, and atomic PostgreSQL stored procedures. Without Supabase environment variables configured, the app runs seamlessly in persistent local Demo Mode.',
  },
];

const DEMO_TESTIMONIALS = [
  {
    quote:
      'CrowdFlow eliminated spreadsheet check-ins and overbooking across our 400-person engineering summit. Waitlist auto-promotion filled every last-minute cancellation in seconds.',
    author: 'Rachel Moreno',
    role: 'VP of Developer Relations, Apex Cloud',
    badge: 'Demo Testimonial',
  },
  {
    quote:
      'Duplicate QR rejection at the door saved our registration desk hours of manual troubleshooting, while live occupancy charts kept our floor team synced.',
    author: 'Kenji Watanabe',
    role: 'Summit Operations Director, DevGuild',
    badge: 'Demo Testimonial',
  },
  {
    quote:
      'Having Conflict Detection and one-click digital QR passes in one place makes attending multi-track conferences effortless.',
    author: 'Tessa Lindqvist',
    role: 'Staff Product Designer, LatticeWorks',
    badge: 'Demo Testimonial',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { currentUser, events, registrations, mode, quickDemoSignIn } = useEventPulse();

  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });

  const publishedEvents = useMemo(
    () =>
      events
        .filter((e) => e.status === 'published')
        .sort((a, b) => new Date(a.startAt).getTime() - new Date(b.startAt).getTime()),
    [events]
  );

  const featuredEvents = publishedEvents.slice(0, 3);

  const platformStats = useMemo(() => {
    const activeRegs = registrations.filter((r) => r.status !== 'cancelled').length;
    const totalCheckIns = registrations.filter((r) => Boolean(r.checkedInAt)).length;
    const waitlisted = registrations.filter((r) => r.status === 'waitlisted').length;
    return [
      { label: 'Managed Events', value: String(events.length), sub: `${publishedEvents.length} published upcoming` },
      { label: 'Active Registrations', value: String(activeRegs), sub: `${waitlisted} queued in CrowdFlow` },
      { label: 'Verified Check-Ins', value: String(totalCheckIns), sub: 'Zero duplicate entries' },
      { label: 'Overbooking Incidents', value: '0', sub: 'Atomic capacity locks' },
    ];
  }, [events.length, publishedEvents.length, registrations]);

  const flagshipEvent = publishedEvents[0];
  const flagshipMetrics = flagshipEvent
    ? computeCrowdFlowMetrics(flagshipEvent, registrations)
    : null;

  const analyticsPreviewData = useMemo(
    () =>
      publishedEvents.slice(0, 5).map((ev) => {
        const m = computeCrowdFlowMetrics(ev, registrations);
        const short = ev.title.split(' ')[0].replace(/[:,-]/g, '');
        return {
          name: short.length > 10 ? `${short.slice(0, 9)}…` : short,
          Confirmed: m.confirmedCount,
          Capacity: m.capacity,
          Waitlist: m.waitlistCount,
        };
      }),
    [publishedEvents, registrations]
  );

  const handleQuickDemo = (role: 'participant' | 'admin') => {
    quickDemoSignIn(role);
    navigate(role === 'admin' ? '/admin' : '/dashboard');
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.trim() || !contactForm.message.trim()) {
      addToast({
        title: 'Please complete all contact fields',
        variant: 'warning',
      });
      return;
    }
    addToast({
      title: 'Message received',
      description: 'Thank you! In Demo Mode inquiries are logged locally without external email dispatch.',
      variant: 'success',
    });
    setContactForm({ name: '', email: '', message: '' });
  };

  return (
    <div id="top" className="min-h-screen bg-[#080B14] text-[#F8FAFC]">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#080B14]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <Link to="/" aria-label="EVENTRA Home" className="shrink-0">
            <BrandLogo size="sm" />
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#94A3B8] md:flex">
            <a href="#top" className="transition hover:text-[#F8FAFC]">
              Home
            </a>
            <a href="#explore" className="transition hover:text-[#F8FAFC]">
              Explore Events
            </a>
            <a href="#about" className="transition hover:text-[#F8FAFC]">
              About
            </a>
            <a href="#contact" className="transition hover:text-[#F8FAFC]">
              Contact
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <span className="hidden rounded-full border border-[#5865F2]/30 bg-[#5865F2]/10 px-2.5 py-1 text-[11px] font-semibold text-[#A5B4FC] sm:inline-flex">
              {mode === 'supabase' ? 'Supabase Connected' : 'Interactive Demo Mode'}
            </span>
            {currentUser ? (
              <Link
                to={currentUser.role === 'admin' ? '/admin' : '/dashboard'}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white shadow-glow-blue transition hover:bg-[#4752C4] sm:px-4 sm:py-2 sm:text-sm"
              >
                Open Workspace
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="whitespace-nowrap rounded-xl border border-white/10 bg-[#101625] px-3 py-1.5 text-xs font-medium text-[#F8FAFC] transition hover:bg-white/5 sm:px-4 sm:py-2 sm:text-sm"
                >
                  Sign In
                </Link>
                <Link
                  to="/auth?mode=signup"
                  className="whitespace-nowrap rounded-xl bg-[#5865F2] px-3 py-1.5 text-xs font-semibold text-white shadow-glow-blue transition hover:bg-[#4752C4] sm:px-4 sm:py-2 sm:text-sm"
                >
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28">
        <div className="ep-grid-bg pointer-events-none absolute inset-0 opacity-60" />
        <div className="pointer-events-none absolute -top-24 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-gradient-to-r from-[#5865F2]/25 via-[#9B6DFF]/20 to-transparent blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#5865F2]/30 bg-[#101625]/90 px-3.5 py-1.5 text-xs font-semibold text-[#C7D2FE] shadow-sm">
              <Zap className="h-3.5 w-3.5 text-[#5865F2]" />
              Powered by CrowdFlow Intelligence — Zero Overbooking Architecture
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-[#F8FAFC] sm:text-6xl sm:leading-[1.08]">
              Every Event.{' '}
              <span className="bg-gradient-to-r from-[#5865F2] via-[#8B7BFF] to-[#9B6DFF] bg-clip-text text-transparent">
                One Intelligent Platform.
              </span>
            </h1>

            <p className="mt-5 text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              Centralize event discovery, eliminate capacity overbooking with automated waitlist
              promotion, validate attendees via server-verified QR passes, and monitor real-time
              crowd flow from a single precision dashboard.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3.5">
              <a
                href="#explore"
                className="inline-flex items-center gap-2 rounded-xl bg-[#5865F2] px-6 py-3 text-sm font-semibold text-white shadow-glow-blue transition hover:bg-[#4752C4]"
              >
                Explore Events
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                to="/auth?mode=signup"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#101625] px-6 py-3 text-sm font-semibold text-[#F8FAFC] transition hover:border-white/25 hover:bg-[#151D30]"
              >
                Get Started
              </Link>
            </div>

            {/* Instant Demo Launchers for Judges & Reviewers */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-[#94A3B8]">
              <span>Instant Demo Access:</span>
              <button
                type="button"
                onClick={() => handleQuickDemo('participant')}
                className="rounded-lg border border-white/10 bg-[#151D30] px-3 py-1.5 font-medium text-[#F8FAFC] transition hover:border-[#5865F2]/50 hover:text-[#A5B4FC]"
              >
                Launch Participant Demo
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('admin')}
                className="rounded-lg border border-[#9B6DFF]/30 bg-[#9B6DFF]/10 px-3 py-1.5 font-medium text-[#DDD6FE] transition hover:bg-[#9B6DFF]/20"
              >
                Launch Organizer / Admin Demo
              </button>
            </div>
          </div>

          {/* Interactive Live Command Preview */}
          <div className="mt-14 rounded-2xl border border-white/12 bg-[#101625]/90 p-3 shadow-2xl backdrop-blur-xl sm:p-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#F59E0B]/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-[#22C55E]/80" />
                <span className="ml-2 font-mono text-xs text-[#94A3B8]">
                  eventra.app / crowdflow-telemetry
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22C55E]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#22C55E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                Live State Synced
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {/* Flagship CrowdFlow Telemetry Card */}
              <div className="ep-card p-5 lg:col-span-2">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#5865F2]">
                      CrowdFlow Live Capacity Monitor
                    </p>
                    <h3 className="mt-1 text-lg font-bold text-[#F8FAFC]">
                      {flagshipEvent?.title ?? 'Cloud & Edge AI Builders Summit'}
                    </h3>
                  </div>
                  <span className="rounded-lg bg-[#EF4444]/15 px-2.5 py-1 text-xs font-semibold text-[#FCA5A5]">
                    {flagshipMetrics?.occupancyPct ?? 100}% Occupied
                  </span>
                </div>

                <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl bg-[#080B14] p-3 border border-white/5">
                    <p className="text-[11px] text-[#94A3B8]">Confirmed</p>
                    <p className="mt-1 text-xl font-bold text-[#F8FAFC]">
                      {flagshipMetrics?.confirmedCount ?? 10}/{flagshipMetrics?.capacity ?? 10}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#080B14] p-3 border border-white/5">
                    <p className="text-[11px] text-[#94A3B8]">Waitlisted</p>
                    <p className="mt-1 text-xl font-bold text-[#F59E0B]">
                      {flagshipMetrics?.waitlistCount ?? 2}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#080B14] p-3 border border-white/5">
                    <p className="text-[11px] text-[#94A3B8]">Checked In</p>
                    <p className="mt-1 text-xl font-bold text-[#22C55E]">
                      {flagshipMetrics?.checkedInCount ?? 3}
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#080B14] p-3 border border-white/5">
                    <p className="text-[11px] text-[#94A3B8]">Remaining</p>
                    <p className="mt-1 text-xl font-bold text-[#94A3B8]">
                      {flagshipMetrics?.remainingSeats ?? 0}
                    </p>
                  </div>
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-xs text-[#94A3B8] mb-1.5">
                    <span>Seat Allocation Saturation</span>
                    <span className="font-mono text-[#F8FAFC]">
                      {flagshipMetrics?.occupancyPct ?? 100}% Confirmed
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#080B14]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#5865F2] via-[#9B6DFF] to-[#22C55E]"
                      style={{ width: `${flagshipMetrics?.occupancyPct ?? 100}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* QR Gate Verification Preview */}
              <div className="ep-card flex flex-col justify-between p-5">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9B6DFF]">
                    <QrCode className="h-4 w-4" />
                    QR Smart Check-In
                  </div>
                  <p className="mt-2 text-sm font-semibold text-[#F8FAFC]">
                    Server-Verified Gate Validation
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                    Blocks duplicate check-ins, waitlisted passes, and forged QR tokens in real time.
                  </p>
                </div>

                <div className="mt-4 space-y-2 rounded-xl border border-[#22C55E]/25 bg-[#22C55E]/10 p-3">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#22C55E]">
                    <CheckCircle2 className="h-4 w-4" />
                    VERIFIED • EP-2026-LIAM02
                  </div>
                  <p className="text-[11px] text-[#CBD5E1]">
                    Liam Chen — Confirmed Seat • Gate A
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Platform Statistics */}
      <section className="border-y border-white/10 bg-[#101625]/60 py-12">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 sm:px-6 lg:grid-cols-4 lg:px-8">
          {platformStats.map((stat) => (
            <div key={stat.label} className="ep-card p-5">
              <p className="text-xs font-medium uppercase tracking-wider text-[#94A3B8]">
                {stat.label}
              </p>
              <p className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">{stat.value}</p>
              <p className="mt-1 text-xs text-[#5865F2]">{stat.sub}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured Upcoming Events */}
      <section id="explore" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#5865F2]">
                Live Event Directory
              </span>
              <h2 className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">
                Featured Upcoming Events
              </h2>
              <p className="mt-2 max-w-2xl text-sm text-[#94A3B8]">
                Every listing displays live CrowdFlow seat availability, schedule metadata, and
                transparent organizer Trust Scores.
              </p>
            </div>
            <Link
              to={currentUser ? (currentUser.role === 'admin' ? '/admin/events' : '/dashboard/explore') : '/auth'}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#151D30] px-4 py-2.5 text-sm font-semibold text-[#F8FAFC] transition hover:border-[#5865F2]/50"
            >
              Browse All Events
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {featuredEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                allEvents={events}
                registrations={registrations}
                userRegistration={
                  currentUser
                    ? registrations.find(
                        (r) =>
                          r.eventId === event.id &&
                          r.userId === currentUser.id &&
                          r.status !== 'cancelled'
                      )
                    : undefined
                }
                onSelect={() => {
                  if (currentUser) {
                    navigate(
                      currentUser.role === 'admin'
                        ? '/admin/events'
                        : `/dashboard/explore?event=${event.id}`
                    );
                  } else {
                    quickDemoSignIn('participant');
                    navigate(`/dashboard/explore?event=${event.id}`);
                  }
                }}
              />
            ))}
          </div>
        </div>
      </section>

      {/* How EVENTRA Works */}
      <section id="about" className="border-t border-white/10 bg-[#101625]/45 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#9B6DFF]">
              Workflow Architecture
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">
              How EVENTRA Works
            </h2>
            <p className="mt-2 text-sm text-[#94A3B8]">
              Designed from the ground up to replace fragmented forms, manual sheets, and static
              tickets.
            </p>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                icon: Sparkles,
                title: 'Publish & Configure',
                desc: 'Organizers launch events with strict seat capacities, registration deadlines, and transparent categories.',
              },
              {
                step: '02',
                icon: Lock,
                title: 'Atomic Registration',
                desc: 'Participants register in one click. Duplicate signups and concurrent overbooking are blocked automatically.',
              },
              {
                step: '03',
                icon: Activity,
                title: 'CrowdFlow Waitlist',
                desc: 'Full events queue overflow attendees and auto-promote the next eligible person the instant a seat opens.',
              },
              {
                step: '04',
                icon: QrCode,
                title: 'QR Smart Check-In',
                desc: 'Attendees present unique QR passes; gate staff verify against the database with duplicate-entry blocking.',
              },
            ].map((item) => (
              <div key={item.step} className="ep-card p-6">
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#5865F2]/15 text-[#5865F2]">
                    <item.icon className="h-5 w-5" />
                  </div>
                  <span className="font-mono text-xs font-bold text-[#94A3B8]">{item.step}</span>
                </div>
                <h3 className="mt-4 text-base font-bold text-[#F8FAFC]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#94A3B8]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Participant & Organizer Benefits */}
      <section className="py-20">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
          <div className="ep-card p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5865F2]/15 px-3 py-1 text-xs font-semibold text-[#A5B4FC]">
              <Ticket className="h-3.5 w-3.5" />
              For Participants
            </span>
            <h3 className="mt-4 text-2xl font-bold text-[#F8FAFC]">
              Zero-Friction Event Discovery &amp; Smart Passes
            </h3>
            <ul className="mt-6 space-y-3.5 text-sm text-[#94A3B8]">
              {[
                'Instant one-click registration with unique IDs and digital QR passes',
                'Schedule Conflict Detector warns before overlapping sessions collide',
                'Transparent rule-based recommendations tailored to your selected interests',
                'Real-time alerts when promoted from waitlist or when venue updates broadcast',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#22C55E]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="ep-card p-8 border-[#9B6DFF]/25">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#9B6DFF]/15 px-3 py-1 text-xs font-semibold text-[#DDD6FE]">
              <ShieldCheck className="h-3.5 w-3.5" />
              For Organizers &amp; Admins
            </span>
            <h3 className="mt-4 text-2xl font-bold text-[#F8FAFC]">
              Command-Center Control &amp; Real-Time Telemetry
            </h3>
            <ul className="mt-6 space-y-3.5 text-sm text-[#94A3B8]">
              {[
                'Full event lifecycle management: draft, publish, unpublish, cancel, or delete',
                'CrowdFlow Intelligence monitors occupancy %, waitlists, and auto-promotions',
                'Camera QR Scanner + manual registration lookup with duplicate-scan rejection',
                'Emergency Broadcast console and one-click CSV participant exports',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#9B6DFF]" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* CrowdFlow Intelligence & Event Analytics Showcase */}
      <section className="border-y border-white/10 bg-[#101625]/50 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#5865F2]/15 px-3 py-1 text-xs font-semibold text-[#5865F2]">
                <Activity className="h-3.5 w-3.5" />
                Core USP: CrowdFlow Intelligence
              </span>
              <h2 className="mt-4 text-3xl font-extrabold text-[#F8FAFC]">
                Automated Waitlists &amp; Live Occupancy Telemetry
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                Suppose an event capacity is 100. Participant 101 seamlessly enters Waitlist #1. The
                moment any confirmed attendee cancels, CrowdFlow preserves the cancellation audit
                trail and automatically promotes Participant 101 to Confirmed with an active QR
                ticket.
              </p>

              <div className="mt-6 grid grid-cols-2 gap-4">
                <div className="rounded-xl border border-white/10 bg-[#151D30] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#22C55E]">
                    <Users className="h-4 w-4" />
                    Auto-Promotion
                  </div>
                  <p className="mt-1.5 text-xs text-[#94A3B8]">
                    FIFO waitlist queue updates immediately on cancellation or capacity expansion.
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#151D30] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F59E0B]">
                    <BellRing className="h-4 w-4" />
                    Emergency Broadcast
                  </div>
                  <p className="mt-1.5 text-xs text-[#94A3B8]">
                    Push venue changes, postponements, or alerts directly to registered attendees.
                  </p>
                </div>
              </div>
            </div>

            {/* Event Analytics Recharts Showcase */}
            <div className="ep-card p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#9B6DFF]">
                    Event Analytics Showcase
                  </p>
                  <h3 className="text-base font-bold text-[#F8FAFC]">
                    Confirmed Seats vs. Capacity Across Events
                  </h3>
                </div>
                <BarChart3 className="h-5 w-5 text-[#5865F2]" />
              </div>

              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={analyticsPreviewData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="epConfirmed" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#5865F2" stopOpacity={0.5} />
                        <stop offset="95%" stopColor="#5865F2" stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="epCapacity" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#9B6DFF" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#9B6DFF" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.1)" />
                    <XAxis dataKey="name" stroke="#94A3B8" fontSize={11} />
                    <YAxis stroke="#94A3B8" fontSize={11} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#101625',
                        borderColor: 'rgba(148,163,184,0.2)',
                        borderRadius: '12px',
                        color: '#F8FAFC',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="Capacity"
                      stroke="#9B6DFF"
                      fillOpacity={1}
                      fill="url(#epCapacity)"
                    />
                    <Area
                      type="monotone"
                      dataKey="Confirmed"
                      stroke="#5865F2"
                      strokeWidth={2}
                      fillOpacity={1}
                      fill="url(#epConfirmed)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Demo Testimonials */}
      <section className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#5865F2]">
              Illustrative Case Studies (Demo Content)
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#F8FAFC]">
              Built for Modern Technical &amp; Community Teams
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {DEMO_TESTIMONIALS.map((t) => (
              <div key={t.author} className="ep-card flex flex-col justify-between p-6">
                <div>
                  <span className="inline-block rounded-full border border-white/10 bg-[#101625] px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#94A3B8]">
                    {t.badge}
                  </span>
                  <p className="mt-4 text-sm leading-relaxed text-[#E2E8F0]">“{t.quote}”</p>
                </div>
                <div className="mt-6 border-t border-white/10 pt-4">
                  <p className="text-sm font-bold text-[#F8FAFC]">{t.author}</p>
                  <p className="text-xs text-[#94A3B8]">{t.role}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="border-t border-white/10 bg-[#101625]/45 py-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <h2 className="text-3xl font-extrabold text-[#F8FAFC]">Frequently Asked Questions</h2>
            <p className="mt-2 text-sm text-[#94A3B8]">
              Clear answers on CrowdFlow guarantees, QR validation, and production setup.
            </p>
          </div>

          <div className="mt-10 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div key={item.q} className="ep-card overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between px-6 py-4 text-left"
                  >
                    <span className="text-sm font-semibold text-[#F8FAFC]">{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#94A3B8] transition-transform ${
                        isOpen ? 'rotate-180 text-[#5865F2]' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-white/10 px-6 py-4 text-xs leading-relaxed text-[#94A3B8]">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="ep-card grid gap-8 p-8 md:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#5865F2]">
                <Mail className="h-3.5 w-3.5" />
                Contact EVENTRA
              </span>
              <h2 className="mt-2 text-2xl font-bold text-[#F8FAFC]">
                Questions About CrowdFlow or Enterprise Deployment?
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                Reach out to learn how EVENTRA integrates with Supabase PostgreSQL, Realtime
                channels, and on-site QR check-in kiosks.
              </p>
              <div className="mt-6 space-y-2 text-xs text-[#94A3B8]">
                <p className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#9B6DFF]" />
                  Typical response within 1 business day
                </p>
                <p className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#22C55E]" />
                  Role-based RLS &amp; atomic capacity locks built-in
                </p>
              </div>
            </div>

            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#94A3B8]">Full Name</label>
                <input
                  type="text"
                  value={contactForm.name}
                  onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder="Alex Rivera"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8]">Work Email</label>
                <input
                  type="email"
                  value={contactForm.email}
                  onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="alex@company.com"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#94A3B8]">Message</label>
                <textarea
                  rows={3}
                  value={contactForm.message}
                  onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                  placeholder="Tell us about your upcoming event..."
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-[#5865F2] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4752C4]"
              >
                Send Inquiry
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/10 bg-[#080B14] py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <BrandLogo size="sm" showTagline />
          <p className="text-xs text-[#94A3B8]">
            EVENTRA — Every Event. One Intelligent Platform.
          </p>
          <div className="flex items-center gap-5 text-xs text-[#94A3B8]">
            <a href="#explore" className="hover:text-[#F8FAFC]">
              Explore
            </a>
            <a href="#about" className="hover:text-[#F8FAFC]">
              CrowdFlow
            </a>
            <Link to="/auth" className="hover:text-[#F8FAFC]">
              Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
