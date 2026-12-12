import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  LogOut,
  Menu,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { useEventPulse } from '@/context/EventPulseContext';

export interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  badge?: number | string;
}

interface DashboardLayoutProps {
  navItems: NavItem[];
  portalLabel: string;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  notificationsPath: string;
  profilePath?: string;
  children: React.ReactNode;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  navItems,
  portalLabel,
  searchPlaceholder = 'Search events, IDs, venues...',
  searchValue = '',
  onSearchChange,
  notificationsPath,
  profilePath,
  children,
}) => {
  const navigate = useNavigate();
  const {
    currentUser,
    mode,
    userNotifications,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    signOut,
    resetDemoWorkspace,
  } = useEventPulse();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const initials =
    currentUser?.fullName
      .split(' ')
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase() ?? 'EP';

  const SidebarBody = (
    <div className="flex h-full flex-col justify-between bg-[#101625] px-4 py-5 border-r border-white/10">
      <div>
        <div className="flex items-center justify-between px-2">
          <Link to="/" onClick={() => setMobileOpen(false)}>
            <BrandLogo size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-[#94A3B8] hover:bg-white/5 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 px-2">
          <span
            className={`inline-flex w-full items-center justify-between rounded-xl border px-3 py-1.5 text-[11px] font-semibold ${
              currentUser?.role === 'admin'
                ? 'border-[#9B6DFF]/30 bg-[#9B6DFF]/10 text-[#DDD6FE]'
                : 'border-[#5865F2]/30 bg-[#5865F2]/10 text-[#C7D2FE]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {currentUser?.role === 'admin' ? (
                <Shield className="h-3.5 w-3.5" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {portalLabel}
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
          </span>
        </div>

        <nav className="mt-6 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/dashboard' || item.to === '/admin'}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-[#5865F2]/15 text-[#F8FAFC] ring-1 ring-[#5865F2]/40'
                    : 'text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC]'
                }`
              }
            >
              <span className="flex items-center gap-3">
                <item.icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {item.badge !== undefined && Number(item.badge) > 0 && (
                <span className="rounded-full bg-[#5865F2] px-2 py-0.5 text-[10px] font-bold text-white">
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="space-y-2 border-t border-white/10 pt-4">
        {mode === 'demo' && (
          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium text-[#94A3B8] transition hover:bg-white/5 hover:text-[#F8FAFC]"
          >
            <RotateCcw className="h-4 w-4" />
            Reset Demo Data
          </button>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#FCA5A5] transition hover:bg-[#EF4444]/10"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#080B14] text-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 lg:block">{SidebarBody}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[82vw]">{SidebarBody}</aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-white/10 bg-[#080B14]/85 px-4 py-3 backdrop-blur-xl sm:px-6">
          <div className="flex flex-1 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="rounded-xl border border-white/10 bg-[#101625] p-2 text-[#94A3B8] hover:text-[#F8FAFC] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {onSearchChange ? (
              <div className="relative w-full max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={searchValue}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full rounded-xl border border-white/10 bg-[#101625] py-2 pl-9 pr-3 text-sm text-[#F8FAFC] placeholder-[#64748B] focus:border-[#5865F2] focus:outline-none"
                />
              </div>
            ) : (
              <span className="text-sm font-semibold text-[#94A3B8] hidden sm:inline">
                {portalLabel}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <span className="hidden rounded-full border border-white/10 bg-[#101625] px-2.5 py-1 text-[11px] font-medium text-[#94A3B8] md:inline-flex">
              {mode === 'supabase' ? 'Production DB' : 'Demo Mode'}
            </span>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setAvatarMenuOpen(false);
                }}
                aria-label="Toggle notifications"
                className="relative rounded-xl border border-white/10 bg-[#101625] p-2 text-[#94A3B8] transition hover:text-[#F8FAFC]"
              >
                <Bell className="h-5 w-5" />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#5865F2] px-1 text-[10px] font-bold text-white">
                    {unreadNotificationCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="ep-card animate-fade-slide-up absolute right-0 mt-2 w-80 overflow-hidden border border-white/15 bg-[#101625] shadow-2xl sm:w-96">
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#F8FAFC]">
                      Notifications ({unreadNotificationCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5865F2] hover:underline"
                    >
                      <Check className="h-3 w-3" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 divide-y divide-white/5 overflow-y-auto">
                    {userNotifications.length === 0 ? (
                      <p className="p-5 text-center text-xs text-[#94A3B8]">
                        No notifications yet.
                      </p>
                    ) : (
                      userNotifications.slice(0, 6).map((n) => (
                        <div
                          key={n.id}
                          onClick={() => markNotificationRead(n.id)}
                          className={`cursor-pointer px-4 py-3 transition hover:bg-white/5 ${
                            !n.read ? 'bg-[#5865F2]/5' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-xs font-semibold text-[#F8FAFC]">{n.title}</p>
                            {!n.read && (
                              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#5865F2]" />
                            )}
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-[#94A3B8]">
                            {n.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                  <Link
                    to={notificationsPath}
                    onClick={() => setNotifOpen(false)}
                    className="block border-t border-white/10 py-2.5 text-center text-xs font-semibold text-[#5865F2] hover:bg-white/5"
                  >
                    View all notifications
                  </Link>
                </div>
              )}
            </div>

            {/* User Avatar Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAvatarMenuOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2.5 rounded-xl border border-white/10 bg-[#101625] py-1.5 pl-1.5 pr-3 transition hover:border-white/20"
              >
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold text-white"
                  style={{ backgroundColor: currentUser?.avatarColor ?? '#5865F2' }}
                >
                  {initials}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold leading-none text-[#F8FAFC]">
                    {currentUser?.fullName}
                  </p>
                  <p className="mt-0.5 text-[10px] capitalize text-[#94A3B8]">
                    {currentUser?.role}
                  </p>
                </div>
              </button>

              {avatarMenuOpen && (
                <div className="ep-card animate-fade-slide-up absolute right-0 mt-2 w-56 border border-white/15 bg-[#101625] p-1.5 shadow-2xl">
                  <div className="border-b border-white/10 px-3 py-2">
                    <p className="text-xs font-semibold text-[#F8FAFC]">{currentUser?.fullName}</p>
                    <p className="truncate text-[11px] text-[#94A3B8]">{currentUser?.email}</p>
                  </div>
                  {profilePath && (
                    <Link
                      to={profilePath}
                      onClick={() => setAvatarMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#F8FAFC] hover:bg-white/5"
                    >
                      <User className="h-3.5 w-3.5 text-[#5865F2]" />
                      Profile &amp; Interests
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-1 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#FCA5A5] hover:bg-[#EF4444]/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Body */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      <ConfirmDialog
        open={confirmResetOpen}
        title="Reset Demo Workspace?"
        description="This restores all events, CrowdFlow waitlists, registrations, and notifications back to the initial demonstration snapshot."
        confirmLabel="Reset Workspace"
        onCancel={() => setConfirmResetOpen(false)}
        onConfirm={() => {
          resetDemoWorkspace();
          setConfirmResetOpen(false);
        }}
      />
    </div>
  );
};
