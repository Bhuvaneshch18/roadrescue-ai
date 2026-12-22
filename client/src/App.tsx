import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AppShell } from './components/layout/AppShell';
import { RouteGuard } from './components/auth/RouteGuard';
import { supabase } from './services/supabase';
import { dbFetchAllUserRecords } from './services/dbSync';
import { useAppStore } from './store/useAppStore';
import type { UserRole } from './types';

function SessionHydrator() {
  const { setSessionUser, setActivePortal, hydrateUserData } = useAppStore();
  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    supabase.auth.getUser().then(async ({ data }) => {
      if (cancelled || !data.user || !supabase) return;
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', data.user.id)
        .maybeSingle();
      if (cancelled) return;
      const r = profile?.role;
      const role: UserRole =
        r === 'admin' || r === 'provider' || r === 'parts_business' ? r : 'driver';
      setSessionUser({
        id: data.user.id,
        email: data.user.email ?? '',
        fullName: profile?.full_name || data.user.email || 'User',
        role,
      });
      setActivePortal(role);
      const records = await dbFetchAllUserRecords().catch(() => null);
      if (!cancelled && records) hydrateUserData(records);
    });
    return () => {
      cancelled = true;
    };
  }, [setSessionUser, setActivePortal, hydrateUserData]);
  return null;
}

function ThemeSync() {
  const theme = useAppStore((s) => s.theme);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', theme === 'dark' ? '#151412' : '#F2F4F7');
    }
  }, [theme]);
  return null;
}

function AuthCallbackBridge() {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    if (location.pathname === '/auth') return;
    const search = new URLSearchParams(location.search);
    const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
    const hasAuthCallback =
      search.has('code') ||
      search.has('error') ||
      search.has('error_description') ||
      search.get('type') === 'signup' ||
      search.get('type') === 'recovery' ||
      hash.has('access_token') ||
      hash.has('error') ||
      hash.has('error_description') ||
      hash.get('type') === 'signup' ||
      hash.get('type') === 'recovery';

    if (hasAuthCallback) {
      navigate(`/auth${location.search}${location.hash}`, { replace: true });
    }
  }, [location.pathname, location.search, location.hash, navigate]);

  useEffect(() => {
    if (!supabase) return;
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') {
        navigate('/auth?mode=update_password', { replace: true });
      }
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  return null;
}

const SplashPage = lazy(() => import('./pages/SplashPage').then((m) => ({ default: m.SplashPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const VehiclesPage = lazy(() => import('./pages/VehiclesPage').then((m) => ({ default: m.VehiclesPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const DiagnosisPage = lazy(() => import('./pages/DiagnosisPage').then((m) => ({ default: m.DiagnosisPage })));
const VehicleHealthPage = lazy(() => import('./pages/VehicleHealthPage').then((m) => ({ default: m.VehicleHealthPage })));
const JourneyPage = lazy(() => import('./pages/JourneyPage').then((m) => ({ default: m.JourneyPage })));
const ServicesMapPage = lazy(() => import('./pages/ServicesMapPage').then((m) => ({ default: m.ServicesMapPage })));
const SparePartsPage = lazy(() => import('./pages/SparePartsPage').then((m) => ({ default: m.SparePartsPage })));
const SOSPage = lazy(() => import('./pages/SOSPage').then((m) => ({ default: m.SOSPage })));
const RequestsListPage = lazy(() => import('./pages/RequestsPage').then((m) => ({ default: m.RequestsListPage })));
const RequestDetailPage = lazy(() => import('./pages/RequestsPage').then((m) => ({ default: m.RequestDetailPage })));
const NotificationsPage = lazy(() => import('./pages/UtilitiesPages').then((m) => ({ default: m.NotificationsPage })));
const InsurancePage = lazy(() => import('./pages/UtilitiesPages').then((m) => ({ default: m.InsurancePage })));
const SettingsPage = lazy(() => import('./pages/UtilitiesPages').then((m) => ({ default: m.SettingsPage })));
const ProviderPortalPage = lazy(() => import('./pages/PortalsPages').then((m) => ({ default: m.ProviderPortalPage })));
const PartsPortalPage = lazy(() => import('./pages/PortalsPages').then((m) => ({ default: m.PartsPortalPage })));
const AdminPortalPage = lazy(() => import('./pages/PortalsPages').then((m) => ({ default: m.AdminPortalPage })));

function PageLoader() {
  return (
    <div className="flex min-h-[280px] items-center justify-center p-8 text-[14px] text-[var(--ink-muted)]" role="status" aria-live="polite">
      Loading view…
    </div>
  );
}

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeSync />
      <SessionHydrator />
      <BrowserRouter>
        <AuthCallbackBridge />
        <Suspense fallback={<PageLoader />}>
          <Routes>
            <Route path="/" element={<SplashPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />
            <Route path="/auth" element={<AuthPage />} />

            <Route element={<AppShell />}>
              {/* Emergency SOS stays reachable without login */}
              <Route path="/app/sos" element={<SOSPage />} />

              {/* All other Driver views require verified Supabase login */}
              <Route path="/app/dashboard" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><DashboardPage /></RouteGuard>} />
              <Route path="/app/vehicles" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><VehiclesPage /></RouteGuard>} />
              <Route path="/app/diagnose" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><DiagnosisPage /></RouteGuard>} />
              <Route path="/app/health" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><VehicleHealthPage /></RouteGuard>} />
              <Route path="/app/journey" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><JourneyPage /></RouteGuard>} />
              <Route path="/app/charging" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><JourneyPage chargingFocus /></RouteGuard>} />
              <Route path="/app/services" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><ServicesMapPage /></RouteGuard>} />
              <Route path="/app/parts" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><SparePartsPage /></RouteGuard>} />
              <Route path="/app/requests" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><RequestsListPage /></RouteGuard>} />
              <Route path="/app/requests/:id" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><RequestDetailPage /></RouteGuard>} />
              <Route path="/app/history" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><RequestsListPage historyOnly /></RouteGuard>} />
              <Route path="/app/notifications" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><NotificationsPage /></RouteGuard>} />
              <Route path="/app/insurance" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><InsurancePage /></RouteGuard>} />
              <Route path="/app/settings" element={<RouteGuard allowedRoles={['driver', 'provider', 'parts_business', 'admin']}><SettingsPage /></RouteGuard>} />

              {/* Role-restricted portals — strictly verified against live Supabase Auth + DB role */}
              <Route
                path="/provider"
                element={
                  <RouteGuard allowedRoles={['provider', 'admin']}>
                    <ProviderPortalPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/parts-portal"
                element={
                  <RouteGuard allowedRoles={['parts_business', 'admin']}>
                    <PartsPortalPage />
                  </RouteGuard>
                }
              />
              <Route
                path="/admin"
                element={
                  <RouteGuard allowedRoles={['admin']}>
                    <AdminPortalPage />
                  </RouteGuard>
                }
              />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </MotionConfig>
  );
}
