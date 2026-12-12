import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Info, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useEventPulse } from '@/context/EventPulseContext';
import type { EventCategory } from '@/types/eventpulse';

const CATEGORIES: EventCategory[] = [
  'Technology & AI',
  'Design & Product',
  'Startup & VC',
  'Developer Summit',
  'Workshop & Lab',
  'Community & Networking',
];

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const navigate = useNavigate();
  const { mode, signIn, signUp, quickDemoSignIn } = useEventPulse();

  const [authTab, setAuthTab] = useState<'signin' | 'signup'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [organization, setOrganization] = useState('');
  const [jobTitle, setJobTitle] = useState('');
  const [interests, setInterests] = useState<EventCategory[]>(['Technology & AI']);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const toggleInterest = (cat: EventCategory) => {
    setInterests((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    if (authTab === 'signin') {
      const res = await signIn(email, password);
      setSubmitting(false);
      if (!res.ok || !res.user) {
        setError(res.error ?? 'Sign in failed.');
        return;
      }
      navigate(res.user.role === 'admin' ? '/admin' : '/dashboard');
    } else {
      if (password && password.length < 6) {
        setSubmitting(false);
        setError('Password must be at least 6 characters.');
        return;
      }
      const res = await signUp({
        fullName,
        email,
        password,
        organization,
        jobTitle,
        interests,
      });
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error ?? 'Registration failed.');
        return;
      }
      navigate('/dashboard');
    }
  };

  const handleDemoLogin = (role: 'participant' | 'admin') => {
    quickDemoSignIn(role);
    navigate(role === 'admin' ? '/admin' : '/dashboard');
  };

  return (
    <div className="relative flex min-h-screen flex-col justify-center bg-[#080B14] px-4 py-12 sm:px-6 lg:px-8">
      <div className="ep-grid-bg pointer-events-none absolute inset-0 opacity-50" />
      <div className="relative mx-auto w-full max-w-md">
        <div className="mb-6 flex items-center justify-between">
          <Link to="/" className="inline-flex items-center gap-1.5 text-xs font-medium text-[#94A3B8] hover:text-[#F8FAFC]">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
          <span className="rounded-full border border-[#5865F2]/30 bg-[#5865F2]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#A5B4FC]">
            {mode === 'supabase' ? 'Supabase Auth' : 'Local Demo Persistence'}
          </span>
        </div>

        <div className="ep-card p-6 sm:p-8">
          <div className="flex justify-center">
            <BrandLogo size="md" showTagline />
          </div>

          {/* Tab Switcher */}
          <div className="mt-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#080B14] p-1">
            <button
              type="button"
              onClick={() => {
                setAuthTab('signin');
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                authTab === 'signin'
                  ? 'bg-[#5865F2] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('signup');
                setError('');
              }}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                authTab === 'signup'
                  ? 'bg-[#5865F2] text-white'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC]'
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-[#EF4444]/35 bg-[#EF4444]/10 p-3 text-xs text-[#FCA5A5]">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {authTab === 'signup' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-[#94A3B8]">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Maya Lin"
                    className="mt-1 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8]">Organization</label>
                    <input
                      type="text"
                      value={organization}
                      onChange={(e) => setOrganization(e.target.value)}
                      placeholder="Northstar Labs"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#94A3B8]">Job Title</label>
                    <input
                      type="text"
                      value={jobTitle}
                      onChange={(e) => setJobTitle(e.target.value)}
                      placeholder="Engineer"
                      className="mt-1 w-full rounded-xl border border-white/10 bg-[#080B14] px-3 py-2 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-[#94A3B8]">Email Address *</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#94A3B8]">
                Password {mode === 'demo' && <span className="text-[#64748B]">(optional in Demo Mode)</span>}
              </label>
              <input
                type="password"
                required={mode === 'supabase'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1 w-full rounded-xl border border-white/10 bg-[#080B14] px-3.5 py-2.5 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
              />
            </div>

            {authTab === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[#94A3B8] mb-2">
                  Interests (powers rule-based recommendations)
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => {
                    const selected = interests.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => toggleInterest(cat)}
                        className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                          selected
                            ? 'border-[#5865F2] bg-[#5865F2]/20 text-[#C7D2FE]'
                            : 'border-white/10 bg-[#080B14] text-[#94A3B8] hover:text-[#F8FAFC]'
                        }`}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#94A3B8]">
                  <Lock className="h-3 w-3 text-[#22C55E]" />
                  Public sign-up creates Participant accounts only. Admin elevation requires DB provisioning.
                </p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-[#5865F2] py-2.5 text-sm font-semibold text-white shadow-glow-blue transition hover:bg-[#4752C4] disabled:opacity-60"
            >
              {submitting
                ? 'Authenticating...'
                : authTab === 'signin'
                  ? 'Sign In to EVENTRA'
                  : 'Create Participant Account'}
            </button>
          </form>

          {/* One-Click Demo Accounts */}
          <div className="mt-6 border-t border-white/10 pt-5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#94A3B8]">
              <Info className="h-3.5 w-3.5 text-[#5865F2]" />
              Quick Demo Access (Pre-Seeded Accounts)
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => handleDemoLogin('participant')}
                className="flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-[#101625] px-3 py-2.5 text-xs font-semibold text-[#F8FAFC] transition hover:border-[#5865F2]/50 hover:bg-[#1B253D]"
              >
                <UserCheck className="h-4 w-4 text-[#5865F2]" />
                Participant Demo
              </button>
              <button
                type="button"
                onClick={() => handleDemoLogin('admin')}
                className="flex items-center justify-center gap-2 rounded-xl border border-[#9B6DFF]/30 bg-[#9B6DFF]/10 px-3 py-2.5 text-xs font-semibold text-[#DDD6FE] transition hover:bg-[#9B6DFF]/20"
              >
                <ShieldCheck className="h-4 w-4 text-[#9B6DFF]" />
                Admin / Organizer Demo
              </button>
            </div>
            <p className="mt-2.5 text-center text-[11px] text-[#64748B]">
              Demo emails: <span className="font-mono">maya.demo@eventra.dev</span> &amp;{' '}
              <span className="font-mono">admin.demo@eventra.dev</span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
