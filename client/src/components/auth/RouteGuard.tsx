import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { supabase } from '../../services/supabase';
import { useAppStore } from '../../store/useAppStore';
import type { UserRole } from '../../types';
import { Card } from '../ui/Common';

export function isSafeInternalPath(path: string | null): path is string {
  if (!path) return false;
  return path.startsWith('/') && !path.startsWith('//') && !path.includes('://');
}

export function RouteGuard({
  allowedRoles,
  children,
}: {
  allowedRoles: UserRole[];
  children: React.ReactNode;
}) {
  const location = useLocation();
  const { setSessionUser, setActivePortal } = useAppStore();
  const [status, setStatus] = useState<'checking' | 'unauthenticated' | 'forbidden' | 'allowed'>('checking');
  const [actualRole, setActualRole] = useState<UserRole | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function verify() {
      // Never trust localStorage role — always verify against live Supabase Auth + Postgres profile
      if (!supabase) {
        setSessionUser(null);
        if (!cancelled) setStatus('unauthenticated');
        return;
      }

      const { data: userData, error: userErr } = await supabase.auth.getUser();
      if (cancelled) return;

      if (userErr || !userData.user) {
        setSessionUser(null);
        setStatus('unauthenticated');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', userData.user.id)
        .maybeSingle();

      if (cancelled) return;

      const roleCandidate = profile?.role;
      const verifiedRole: UserRole =
        roleCandidate === 'admin' || roleCandidate === 'provider' || roleCandidate === 'parts_business'
          ? roleCandidate
          : 'driver';

      setSessionUser({
        id: userData.user.id,
        email: userData.user.email ?? '',
        fullName: profile?.full_name || userData.user.email || 'User',
        role: verifiedRole,
      });
      setActualRole(verifiedRole);

      if (allowedRoles.includes(verifiedRole)) {
        setStatus('allowed');
      } else {
        setActivePortal(verifiedRole);
        setStatus('forbidden');
      }
    }

    void verify();
    return () => {
      cancelled = true;
    };
  }, [location.pathname, allowedRoles.join(',')]);

  if (status === 'checking') {
    return (
      <div className="flex min-h-[320px] items-center justify-center p-6 text-[14px] text-[var(--ink-muted)]" role="status">
        Verifying session and permissions…
      </div>
    );
  }

  if (status === 'unauthenticated') {
    const next = encodeURIComponent(`${location.pathname}${location.search}`);
    return <Navigate to={`/auth?next=${next}`} replace />;
  }

  if (status === 'forbidden') {
    return (
      <div className="mx-auto max-w-[540px] py-10">
        <Card className="flex flex-col gap-4 border-[var(--danger-border)]">
          <div className="flex items-center gap-2.5 text-[var(--danger-ink)]">
            <ShieldAlert size={20} aria-hidden="true" />
            <h1 className="font-display m-0 text-[26px] font-medium text-[var(--ink-primary)]">Access denied (403)</h1>
          </div>
          <p className="m-0 text-[14px] text-[var(--ink-secondary)]">
            Your verified account role (<strong className="text-[var(--ink-primary)]">{actualRole ?? 'driver'}</strong>) does not have permission to access <code className="font-code text-[var(--accent-ink)]">{location.pathname}</code>.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link to="/app/dashboard" className="inline-flex min-h-[40px] items-center rounded-[9px] bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--ink-on-accent)] no-underline hover:bg-[var(--accent-hover)]">
              Return to Driver Cockpit
            </Link>
            <Link to="/auth" className="inline-flex min-h-[40px] items-center rounded-[9px] border border-[var(--border-strong)] bg-[var(--bg-raised)] px-4 text-[14px] font-medium text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-hover)]">
              Switch account
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
