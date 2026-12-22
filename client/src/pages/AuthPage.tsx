import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { AuthCard, type AuthMode } from '../components/auth/AuthCard';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');
  const initialMode: AuthMode = searchParams.get('mode') === 'update_password' ? 'update_password' : 'login';
  const [mode, setMode] = useState<AuthMode>(initialMode);

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4 py-12 text-[var(--ink-primary)]">
      <div className="w-full max-w-[460px]">
        <div className="mb-5">
          <Link to="/" className="inline-flex min-h-[36px] items-center gap-1 text-[13px] font-medium text-[var(--ink-secondary)] no-underline hover:text-[var(--ink-primary)]">
            <ChevronLeft size={15} aria-hidden="true" />
            Back to home
          </Link>
        </div>

        <div className="mb-6 flex flex-col gap-2">
          <span className="text-[14px] font-semibold text-[var(--accent-ink)]">RoadRescue AI</span>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12] text-[var(--ink-primary)]">
            {mode === 'login'
              ? 'Sign in to your account'
              : mode === 'register'
                ? 'Create your account'
                : mode === 'update_password'
                  ? 'Set a new password'
                  : 'Reset your password'}
          </h1>
          <p className="m-0 text-[14px] text-[var(--ink-secondary)]">
            Authenticated with Supabase Auth and PostgreSQL Row-Level Security.
          </p>
        </div>

        <AuthCard
          initialMode={initialMode}
          nextPath={nextPath}
          handleUrlCallbacks
          onModeChange={setMode}
        />
      </div>
    </div>
  );
}
