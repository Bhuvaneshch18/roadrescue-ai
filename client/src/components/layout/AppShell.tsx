import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  Compass,
  FileText,
  LayoutGrid,
  MapPin,
  Menu,
  Moon,
  Settings,
  ShieldAlert,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/useAppStore';
import type { UserRole } from '../../types';

const DRIVER_NAV = [
  { to: '/app/dashboard', label: 'Overview', icon: LayoutGrid },
  { to: '/app/diagnose', label: 'Diagnose', icon: Wrench },
  { to: '/app/journey', label: 'Journey', icon: Compass },
  { to: '/app/services', label: 'Services', icon: MapPin },
  { to: '/app/requests', label: 'Requests', icon: FileText },
];

const MORE_DRIVER_LINKS = [
  { to: '/app/vehicles', label: 'Vehicles' },
  { to: '/app/health', label: 'Vehicle Health' },
  { to: '/app/charging', label: 'Fuel & EV Charging' },
  { to: '/app/parts', label: 'Spare Parts' },
  { to: '/app/history', label: 'Service History' },
  { to: '/app/insurance', label: 'Insurance Assistance' },
];

const PORTAL_META: Record<UserRole, { label: string; route: string }> = {
  driver: { label: 'Driver', route: '/app/dashboard' },
  provider: { label: 'Provider', route: '/provider' },
  parts_business: { label: 'Parts Shop', route: '/parts-portal' },
  admin: { label: 'Admin', route: '/admin' },
};

export function AppShell() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const { notifications, demoMode, sessionUser, activePortal, setActivePortal, theme, toggleTheme } = useAppStore();
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  useEffect(() => {
    setMoreOpen(false);
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    const onClickOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, [moreOpen]);

  const allowedPortals: UserRole[] = sessionUser
    ? sessionUser.role === 'admin'
      ? ['driver', 'provider', 'parts_business', 'admin']
      : sessionUser.role === 'provider'
        ? ['driver', 'provider']
        : sessionUser.role === 'parts_business'
          ? ['driver', 'parts_business']
          : ['driver']
    : ['driver'];

  const isMoreActive = MORE_DRIVER_LINKS.some((item) => location.pathname.startsWith(item.to));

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
    <div className="flex min-h-screen flex-col bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <header className="glass-depth no-print sticky top-0 z-40 border-x-0 border-t-0">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/app/dashboard" className="inline-flex shrink-0 items-center gap-2 text-[15px] font-semibold text-[var(--ink-primary)] no-underline">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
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
                      isActive ? 'bg-[var(--bg-raised)] text-[var(--accent-ink)]' : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}

              {activePortal === 'driver' && (
                <div className="relative" ref={moreRef}>
                  <button
                    type="button"
                    aria-expanded={moreOpen}
                    aria-haspopup="menu"
                    onClick={() => setMoreOpen((v) => !v)}
                    className={`inline-flex min-h-[38px] items-center gap-1 rounded-[8px] px-3 text-[14px] font-medium transition-colors ${
                      isMoreActive || moreOpen
                        ? 'bg-[var(--bg-raised)] text-[var(--accent-ink)]'
                        : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    <span>More</span>
                    <ChevronDown
                      size={15}
                      aria-hidden="true"
                      className={`transition-transform duration-150 ${moreOpen ? 'rotate-180' : ''}`}
                    />
                  </button>

                  {moreOpen && (
                    <div
                      role="menu"
                      aria-label="More driver tools"
                      className="absolute left-0 top-[calc(100%+8px)] z-50 w-52 rounded-[11px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-1.5"
                      style={{ boxShadow: 'var(--shadow-floating)' }}
                    >
                      {MORE_DRIVER_LINKS.map((item) => (
                        <NavLink
                          key={item.to}
                          role="menuitem"
                          to={item.to}
                          onClick={() => setMoreOpen(false)}
                          className={({ isActive }) =>
                            `flex min-h-[38px] items-center rounded-[7px] px-3 text-[13px] font-medium no-underline transition-colors ${
                              isActive
                                ? 'bg-[var(--bg-raised)] text-[var(--accent-ink)]'
                                : 'text-[var(--ink-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]'
                            }`
                          }
                        >
                          {item.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Portal switcher — only exposes roles verified for the active session */}
            {sessionUser && allowedPortals.length > 1 ? (
              <label className="relative hidden items-center sm:inline-flex">
                <span className="sr-only">Switch portal</span>
                <select
                  value={activePortal}
                  onChange={(e) => switchPortal(e.target.value as UserRole)}
                  className="h-[38px] rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-card)] py-0 pl-3 pr-2.5 text-[13px] font-medium leading-[36px] text-[var(--ink-primary)]"
                >
                  {allowedPortals.map((r) => (
                    <option key={r} value={r}>{PORTAL_META[r].label}</option>
                  ))}
                </select>
              </label>
            ) : !sessionUser ? (
              <Link
                to="/auth"
                className="hidden min-h-[38px] items-center rounded-[8px] border border-[var(--border-strong)] bg-[var(--bg-card)] px-3 text-[13px] font-medium text-[var(--ink-primary)] no-underline hover:border-[var(--accent)] sm:inline-flex"
              >
                Sign in
              </Link>
            ) : null}

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to night asphalt mode' : 'Switch to daylight atlas mode'}
              title={theme === 'light' ? 'Night asphalt mode' : 'Daylight atlas mode'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
            >
              {theme === 'light' ? <Moon size={18} aria-hidden="true" /> : <Sun size={18} aria-hidden="true" />}
            </button>

            <Link
              to="/app/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--ink-secondary)] no-underline hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
            >
              <Bell size={18} aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-semibold text-[var(--ink-on-accent)]">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              to="/app/settings"
              aria-label="Profile and settings"
              className="hidden h-10 w-10 items-center justify-center rounded-[8px] text-[var(--ink-secondary)] no-underline hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)] sm:inline-flex"
            >
              <Settings size={18} aria-hidden="true" />
            </Link>

            <Link
              to="/app/sos"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[9px] bg-[var(--danger)] px-3.5 text-[13px] font-semibold text-[var(--ink-on-danger)] no-underline transition-colors hover:bg-[var(--danger-hover)]"
            >
              <ShieldAlert size={15} aria-hidden="true" />
              <span>SOS</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] text-[var(--ink-primary)] hover:bg-[var(--bg-raised)] lg:hidden"
            >
              {mobileOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="max-h-[calc(100vh-4rem)] overflow-y-auto border-t border-[var(--border-subtle)] bg-[var(--bg-page)] px-4 py-3 lg:hidden">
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
                        isActive ? 'bg-[var(--bg-raised)] text-[var(--accent-ink)]' : 'text-[var(--ink-secondary)]'
                      }`
                    }
                  >
                    <Icon size={17} aria-hidden="true" />
                    {item.label}
                  </NavLink>
                );
              })}

              {activePortal === 'driver' && (
                <div className="mt-2 border-t border-[var(--border-subtle)] pt-2">
                  <span className="mb-1.5 block px-3 text-[12px] text-[var(--ink-muted)]">More driver tools</span>
                  <div className="grid grid-cols-2 gap-1.5">
                    {MORE_DRIVER_LINKS.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        onClick={() => setMobileOpen(false)}
                        className={({ isActive }) =>
                          `inline-flex min-h-[42px] items-center rounded-[8px] px-3 text-[13px] font-medium no-underline ${
                            isActive ? 'bg-[var(--bg-raised)] text-[var(--accent-ink)]' : 'bg-[var(--bg-card)] text-[var(--ink-secondary)]'
                          }`
                        }
                      >
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-2 border-t border-[var(--border-subtle)] pt-2">
                <span className="mb-1.5 block px-3 text-[12px] text-[var(--ink-muted)]">Account</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {allowedPortals.map((r) => (
                    <button key={r} type="button" onClick={() => switchPortal(r)} className="min-h-[42px] rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[13px] text-[var(--ink-primary)]">
                      {PORTAL_META[r].label}
                    </button>
                  ))}
                  {!sessionUser && (
                    <Link to="/auth" onClick={() => setMobileOpen(false)} className="inline-flex min-h-[42px] items-center justify-center rounded-[8px] bg-[var(--bg-raised)] text-[13px] font-medium text-[var(--accent-ink)] no-underline">
                      Sign in
                    </Link>
                  )}
                </div>
                <Link to="/app/settings" onClick={() => setMobileOpen(false)} className="mt-1.5 flex min-h-[44px] items-center gap-3 rounded-[9px] px-3 text-[14px] text-[var(--ink-secondary)] no-underline">
                  <Settings size={17} aria-hidden="true" />
                  Profile & Settings
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>

      <footer className="no-print mt-12 border-t border-[var(--border-subtle)] bg-[var(--bg-deep)] px-4 py-5 text-[12px] text-[var(--ink-muted)] sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3">
          {demoMode && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[9px] border border-[var(--warning-border)] bg-[var(--bg-card)] px-3.5 py-2 text-[var(--ink-secondary)]">
              <span>Demo workspace active (no OBD-II hardware connected). External AI and payment keys run in labelled sandbox mode.</span>
              <Link to="/auth" className="font-medium text-[var(--accent-ink)] underline underline-offset-2">
                {sessionUser ? 'Manage session' : 'Sign in with Supabase'}
              </Link>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span>RoadRescue AI — Understand. Predict. Connect. Recover. Software-only platform.</span>
            <span>Official emergency response (India): 112 unified, 108 ambulance, 1033 highway helpline.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
