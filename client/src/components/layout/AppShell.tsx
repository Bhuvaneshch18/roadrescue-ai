import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bell, Menu, ShieldAlert, Settings, X, Compass, Wrench, MapPin, FileText, LayoutGrid } from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { UserRole } from '../../types';

const DRIVER_NAV = [
  { to: '/app/dashboard', label: 'Overview', icon: LayoutGrid },
  { to: '/app/diagnose', label: 'Diagnose', icon: Wrench },
  { to: '/app/journey', label: 'Journey', icon: Compass },
  { to: '/app/services', label: 'Services', icon: MapPin },
  { to: '/app/requests', label: 'Requests', icon: FileText },
];

const PORTAL_META: Record<UserRole, { label: string; route: string }> = {
  driver: { label: 'Driver', route: '/app/dashboard' },
  provider: { label: 'Provider', route: '/provider' },
  parts_business: { label: 'Parts Shop', route: '/parts-portal' },
  admin: { label: 'Admin', route: '/admin' },
};

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();
  const { notifications, demoMode, sessionUser, activePortal, setActivePortal } = useAppStore();
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const allowedPortals: UserRole[] = sessionUser
    ? sessionUser.role === 'admin'
      ? ['driver', 'provider', 'parts_business', 'admin']
      : sessionUser.role === 'provider'
        ? ['driver', 'provider']
        : sessionUser.role === 'parts_business'
          ? ['driver', 'parts_business']
          : ['driver']
    : ['driver'];

  const switchPortal = (role: UserRole) => {
    if (!allowedPortals.includes(role)) {
      navigate(`/auth?next=${encodeURIComponent(PORTAL_META[role].route)}`);
      setMobileOpen(false);
      return;
    }
    setActivePortal(role);
    navigate(PORTAL_META[role].route);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <header className="glass-depth no-print sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/app/dashboard" className="inline-flex items-center gap-2 text-[15px] font-semibold text-[#eff2f6] no-underline">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f5a524" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
              </svg>
              <span>RoadRescue AI</span>
            </Link>

            <nav className="hidden items-center gap-1 lg:flex" aria-label="Primary navigation">
              {DRIVER_NAV.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `inline-flex min-h-[38px] items-center rounded-[8px] px-3 text-[14px] font-medium no-underline transition-colors ${
                      isActive ? 'bg-[#1a1e24] text-[#f5a524]' : 'text-[#b0b8c4] hover:bg-[#1a1e24]/60 hover:text-[#eff2f6]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            {/* Portal switcher — only exposes roles verified for the active session */}
            {sessionUser && allowedPortals.length > 1 ? (
              <label className="relative hidden items-center sm:inline-flex">
                <span className="sr-only">Switch portal</span>
                <select
                  value={activePortal}
                  onChange={(e) => switchPortal(e.target.value as UserRole)}
                  className="h-[38px] rounded-[8px] border border-[rgba(239,242,246,0.12)] bg-[#13161b] py-0 pl-3 pr-2.5 text-[13px] font-medium leading-[36px] text-[#eff2f6]"
                >
                  {allowedPortals.map((r) => (
                    <option key={r} value={r}>{PORTAL_META[r].label}</option>
                  ))}
                </select>
              </label>
            ) : !sessionUser ? (
              <Link
                to="/auth"
                className="hidden min-h-[38px] items-center rounded-[8px] border border-[rgba(239,242,246,0.12)] bg-[#13161b] px-3 text-[13px] font-medium text-[#eff2f6] no-underline hover:border-[#f5a524] sm:inline-flex"
              >
                Sign in
              </Link>
            ) : null}

            <Link
              to="/app/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[#b0b8c4] no-underline hover:bg-[#1a1e24] hover:text-[#eff2f6]"
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#f5a524] px-1 text-[10px] font-semibold text-[#111316]">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              to="/app/settings"
              aria-label="Profile and settings"
              className="hidden h-10 w-10 items-center justify-center rounded-[8px] text-[#b0b8c4] no-underline hover:bg-[#1a1e24] hover:text-[#eff2f6] sm:inline-flex"
            >
              <Settings size={18} aria-hidden="true" />
            </Link>

            <Link
              to="/app/sos"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] bg-[#d9383e] px-3.5 text-[13px] font-semibold text-white no-underline transition-colors hover:bg-[#eb474d]"
            >
              <ShieldAlert size={15} aria-hidden="true" />
              <span>SOS</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[#eff2f6] hover:bg-[#1a1e24] lg:hidden"
            >
              {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-[rgba(239,242,246,0.08)] bg-[#0c0e11] px-4 py-3 lg:hidden">
            <div className="flex flex-col gap-1">
              {DRIVER_NAV.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center gap-3 rounded-[9px] px-3 text-[14px] font-medium no-underline ${
                        isActive ? 'bg-[#1a1e24] text-[#f5a524]' : 'text-[#b0b8c4]'
                      }`
                    }
                  >
                    <Icon size={17} aria-hidden="true" />
                    {item.label}
                  </NavLink>
                );
              })}
              <div className="mt-2 border-t border-[rgba(239,242,246,0.08)] pt-2">
                <span className="mb-1 block px-3 text-[12px] text-[#8c95a3]">Portals & Utilities</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {allowedPortals.map((r) => (
                    <button key={r} type="button" onClick={() => switchPortal(r)} className="min-h-[40px] rounded-[8px] bg-[#13161b] text-[13px] text-[#eff2f6]">
                      {PORTAL_META[r].label}
                    </button>
                  ))}
                  {!sessionUser && (
                    <Link to="/auth" onClick={() => setMobileOpen(false)} className="inline-flex min-h-[40px] items-center justify-center rounded-[8px] bg-[#1a1e24] text-[13px] font-medium text-[#f5a524] no-underline">
                      Sign in
                    </Link>
                  )}
                </div>
                <Link to="/app/settings" onClick={() => setMobileOpen(false)} className="mt-2 flex min-h-[44px] items-center gap-3 rounded-[9px] px-3 text-[14px] text-[#b0b8c4] no-underline">
                  <Settings size={17} aria-hidden="true" />
                  Profile & Settings
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Honest Demo / Sandbox Status Bar */}
      {demoMode && (
        <div className="no-print border-b border-[rgba(245,165,36,0.18)] bg-[#13161b] px-4 py-1.5 text-center text-[12px] text-[#d2d8e0]">
          Demo workspace active (no OBD-II hardware connected). External AI / payment keys run in labelled sandbox mode.{' '}
          <Link to="/auth" className="font-medium text-[#f5a524] underline underline-offset-2">
            {sessionUser ? 'Manage session' : 'Sign in with Supabase'}
          </Link>
        </div>
      )}

      {/* Sub-navigation quick links for Driver workspace */}
      {activePortal === 'driver' && (
        <div className="no-print border-b border-[rgba(239,242,246,0.06)] bg-[#0c0e11]">
          <div className="mx-auto flex max-w-[1440px] gap-4 overflow-x-auto px-4 py-2 text-[12px] sm:px-6">
            <Link to="/app/vehicles" className="whitespace-nowrap text-[#98a2b0] no-underline hover:text-[#eff2f6]">Vehicles</Link>
            <Link to="/app/health" className="whitespace-nowrap text-[#98a2b0] no-underline hover:text-[#eff2f6]">Vehicle Health</Link>
            <Link to="/app/charging" className="whitespace-nowrap text-[#98a2b0] no-underline hover:text-[#eff2f6]">Fuel & EV Charging</Link>
            <Link to="/app/parts" className="whitespace-nowrap text-[#98a2b0] no-underline hover:text-[#eff2f6]">Spare Parts</Link>
            <Link to="/app/history" className="whitespace-nowrap text-[#98a2b0] no-underline hover:text-[#eff2f6]">Service History</Link>
            <Link to="/app/insurance" className="whitespace-nowrap text-[#98a2b0] no-underline hover:text-[#eff2f6]">Insurance Assistance</Link>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>

      <footer className="no-print mt-12 border-t border-[rgba(239,242,246,0.08)] bg-[#080a0d] px-4 py-6 text-[12px] text-[#8c95a3] sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3">
          <span>RoadRescue AI — Understand. Predict. Connect. Recover. Software-only platform (no OBD-II required).</span>
          <span>Official emergency response (India): 112 unified, 108 ambulance, 1033 highway helpline.</span>
        </div>
      </footer>
    </div>
  );
}
