import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Eye, EyeOff } from 'lucide-react';
import { Button, Card, ErrorBanner, Field, inputCls } from '../ui/Common';
import { isSafeInternalPath } from './RouteGuard';
import { supabase, isSupabaseConfigured } from '../../services/supabase';
import { dbFetchAllUserRecords } from '../../services/dbSync';
import { useAppStore } from '../../store/useAppStore';
import type { UserRole } from '../../types';

export type AuthMode = 'login' | 'register' | 'reset' | 'update_password';

function formatCallbackError(raw: string): string {
  const lower = raw.toLowerCase();
  if (lower.includes('expired') || lower.includes('otp_expired')) {
    return 'This confirmation or reset link has expired. Enter your email below and request a new link.';
  }
  if (lower.includes('invalid') || lower.includes('already been used')) {
    return 'This link is invalid or has already been used. Try signing in or request a new link.';
  }
  return raw.replace(/\+/g, ' ');
}

function RegisteredStamp({
  title,
  subtitle,
  onResend,
  resending,
  onSwitchLogin,
  autoRedirect,
}: {
  title: string;
  subtitle: string;
  onResend?: () => void;
  resending?: boolean;
  onSwitchLogin?: () => void;
  autoRedirect?: boolean;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.94 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35, ease: [0.32, 0.72, 0, 1] }}
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-4 py-6 text-center"
    >
      <div className="relative flex h-20 w-20 items-center justify-center">
        <motion.span
          initial={{ scale: 0.6, opacity: 0.7 }}
          animate={{ scale: 1.45, opacity: 0 }}
          transition={{ duration: 0.95, ease: [0.32, 0.72, 0, 1] }}
          className="absolute inset-0 rounded-full border-2 border-[var(--success)]"
          aria-hidden="true"
        />
        <motion.div
          initial={{ scale: 0.7, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.38, ease: [0.32, 0.72, 0, 1] }}
          className="flex h-20 w-20 items-center justify-center rounded-full border-2 border-[var(--success-border)] bg-[var(--success-soft)]"
        >
          <svg
            width="38"
            height="38"
            viewBox="0 0 38 38"
            fill="none"
            aria-hidden="true"
          >
            <motion.circle
              cx="19"
              cy="19"
              r="16"
              stroke="var(--success)"
              strokeWidth="2.5"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
            />
            <motion.path
              d="M12 19.5L16.8 24.3L26.5 14"
              stroke="var(--success-ink)"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.42, delay: 0.25, ease: [0.32, 0.72, 0, 1] }}
            />
          </svg>
        </motion.div>
      </div>

      <div className="flex flex-col gap-1">
        <motion.strong
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25, delay: 0.28 }}
          className="font-display text-[30px] font-medium leading-tight text-[var(--ink-primary)]"
        >
          {title}
        </motion.strong>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.25, delay: 0.36 }}
          className="m-0 max-w-[34ch] text-[14px] text-[var(--ink-secondary)]"
        >
          {subtitle}
        </motion.p>
      </div>

      {!autoRedirect && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.46 }}
          className="flex flex-wrap items-center justify-center gap-2 pt-1"
        >
          {onSwitchLogin && (
            <Button type="button" variant="primary" size="sm" onClick={onSwitchLogin}>
              Go to Sign in
            </Button>
          )}
          {onResend && (
            <Button type="button" variant="ghost" size="sm" disabled={resending} onClick={onResend}>
              {resending ? 'Sending link…' : 'Resend email'}
            </Button>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}

export function AuthCard({
  initialMode = 'login',
  nextPath = null,
  handleUrlCallbacks = false,
  onModeChange,
  showDemoButton = true,
}: {
  initialMode?: AuthMode;
  nextPath?: string | null;
  handleUrlCallbacks?: boolean;
  onModeChange?: (mode: AuthMode) => void;
  showDemoButton?: boolean;
}) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('driver');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [showResend, setShowResend] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [registered, setRegistered] = useState<{
    title: string;
    subtitle: string;
    autoRedirect: boolean;
  } | null>(null);

  const callbackHandledRef = useRef(false);
  const isCallbackFlowRef = useRef(false);
  const redirectTimerRef = useRef<number | null>(null);
  const navigate = useNavigate();
  const { setSessionUser, setActivePortal, setDemoMode, hydrateUserData } = useAppStore();

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) window.clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const switchMode = (m: AuthMode) => {
    setMode(m);
    setError(null);
    setMessage(null);
    setRegistered(null);
    onModeChange?.(m);
  };

  const finishSignIn = useCallback(
    async (userId: string, userEmail: string, isNewSignup = false) => {
      if (!supabase) return;
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, full_name')
        .eq('id', userId)
        .maybeSingle();
      const roleCandidate = profile?.role;
      const resolvedRole: UserRole =
        roleCandidate === 'admin' || roleCandidate === 'provider' || roleCandidate === 'parts_business'
          ? roleCandidate
          : 'driver';
      setSessionUser({
        id: userId,
        email: userEmail,
        fullName: profile?.full_name || userEmail || 'User',
        role: resolvedRole,
      });
      setActivePortal(resolvedRole);
      void dbFetchAllUserRecords()
        .then((records) => {
          if (records) hydrateUserData(records);
        })
        .catch(() => {
          // Keep current session even if optional hydration fails
        });
      const fallback =
        resolvedRole === 'provider'
          ? '/provider'
          : resolvedRole === 'parts_business'
            ? '/parts-portal'
            : resolvedRole === 'admin'
              ? '/admin'
              : isNewSignup
                ? '/app/vehicles'
                : '/app/dashboard';
      navigate(isSafeInternalPath(nextPath) ? nextPath : fallback, { replace: true });
    },
    [navigate, nextPath, setActivePortal, setSessionUser],
  );

  useEffect(() => {
    if (!handleUrlCallbacks || callbackHandledRef.current) return;
    callbackHandledRef.current = true;

    const search = new URLSearchParams(window.location.search);
    const hash = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const errDesc =
      search.get('error_description') ||
      hash.get('error_description') ||
      search.get('error') ||
      hash.get('error');
    const code = search.get('code');
    const authType = search.get('type') || hash.get('type');
    const hasAccessToken = hash.has('access_token');

    const cleanUrl = () => {
      const preservedNext = search.get('next');
      const nextQuery = preservedNext ? `?next=${encodeURIComponent(preservedNext)}` : '';
      window.history.replaceState({}, document.title, `/auth${nextQuery}`);
    };

    if (errDesc) {
      setError(formatCallbackError(errDesc));
      setShowResend(true);
      cleanUrl();
      return;
    }

    if (!supabase || !isSupabaseConfigured) return;

    const client = supabase;
    const isSignupCallback = authType === 'signup' || authType === 'email';
    const isRecoveryCallback = authType === 'recovery';

    if (isRecoveryCallback) {
      isCallbackFlowRef.current = true;
      setMode('update_password');
      onModeChange?.('update_password');
      setMessage('Email link verified. Choose a new password for your account.');
    }

    if (code || hasAccessToken || isSignupCallback) {
      isCallbackFlowRef.current = true;
      setLoading(true);
      setMessage(isRecoveryCallback ? 'Verifying reset link…' : 'Confirming your email address…');
    }

    const { data: authListener } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        isCallbackFlowRef.current = true;
        setMode('update_password');
        onModeChange?.('update_password');
        setLoading(false);
        setError(null);
        setMessage('Email link verified. Choose a new password for your account.');
        cleanUrl();
        return;
      }

      if (event === 'SIGNED_IN' && session?.user && isCallbackFlowRef.current && !isRecoveryCallback) {
        isCallbackFlowRef.current = false;
        setLoading(false);
        setError(null);
        setMessage('Email confirmed. Redirecting to your workspace…');
        cleanUrl();
        void finishSignIn(session.user.id, session.user.email ?? '', isSignupCallback);
      }
    });

    async function runCallback() {
      if (!code && !hasAccessToken && !isSignupCallback && !isRecoveryCallback) return;

      try {
        if (code) {
          const { data: existing } = await client.auth.getSession();
          if (!existing.session) {
            const { data: exchanged, error: exchangeErr } = await client.auth.exchangeCodeForSession(code);
            if (exchangeErr) throw exchangeErr;
            cleanUrl();
            if (isRecoveryCallback) {
              setMode('update_password');
              onModeChange?.('update_password');
              setMessage('Email link verified. Choose a new password for your account.');
              return;
            }
            if (exchanged.session?.user) {
              setMessage('Email confirmed. Redirecting to your workspace…');
              await finishSignIn(exchanged.session.user.id, exchanged.session.user.email ?? '', isSignupCallback);
              return;
            }
          }
        }

        const { data: sessionData, error: sessionErr } = await client.auth.getSession();
        if (sessionErr) throw sessionErr;
        if (sessionData.session?.user && !isRecoveryCallback && isCallbackFlowRef.current) {
          isCallbackFlowRef.current = false;
          cleanUrl();
          setMessage('Email confirmed. Redirecting to your workspace…');
          await finishSignIn(sessionData.session.user.id, sessionData.session.user.email ?? '', isSignupCallback);
        } else if (hasAccessToken && !sessionData.session) {
          setError('Could not complete email confirmation. Try signing in or request a new link.');
          setShowResend(true);
          cleanUrl();
        }
      } catch (err) {
        setMessage(null);
        setError(
          err instanceof Error
            ? formatCallbackError(err.message)
            : 'Could not verify your email link. Request a new link and try again.',
        );
        setShowResend(true);
        cleanUrl();
      } finally {
        setLoading(false);
      }
    }

    void runCallback();
    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [finishSignIn, handleUrlCallbacks, onModeChange]);

  const handleResendConfirmation = async () => {
    setError(null);
    setMessage(null);
    if (!email.includes('@')) {
      setError('Enter the email address you registered with, then click Resend email.');
      return;
    }
    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase client keys are missing in client/.env.');
      return;
    }
    setResending(true);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth` },
      });
      if (resendErr) throw resendErr;
      setMessage('A fresh confirmation email has been sent. Check your inbox and spam folder.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend confirmation email.');
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);

    if (mode !== 'update_password' && !email.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    if (mode !== 'reset' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setError('Supabase client keys are missing in client/.env. You can continue using Demo Workspace.');
      return;
    }

    setLoading(true);
    try {
      const redirectUrl = `${window.location.origin}/auth`;

      if (mode === 'update_password') {
        const { data: updated, error: updateErr } = await supabase.auth.updateUser({ password });
        if (updateErr) throw updateErr;
        setPassword('');
        if (updated.user) {
          setMessage('Password updated. Redirecting to your workspace…');
          await finishSignIn(updated.user.id, updated.user.email ?? '', false);
        } else {
          switchMode('login');
          setMessage('Password updated. Sign in with your new password.');
        }
      } else if (mode === 'reset') {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: redirectUrl,
        });
        if (resetErr) throw resetErr;
        setMessage('Password reset link sent. Check your email inbox.');
      } else if (mode === 'register') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: redirectUrl,
            data: { full_name: fullName.trim() || email.split('@')[0], role: role === 'admin' ? 'driver' : role },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.user && data.session) {
          setRegistered({
            title: 'Registered',
            subtitle: 'Taking you to your vehicle garage…',
            autoRedirect: true,
          });
          redirectTimerRef.current = window.setTimeout(() => {
            void finishSignIn(data.user!.id, data.user!.email ?? email, true);
          }, 1250);
        } else {
          setShowResend(true);
          setRegistered({
            title: 'Registered',
            subtitle: 'Noted. Open the confirmation email we sent you to activate your account.',
            autoRedirect: false,
          });
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) throw signInErr;
        if (data.user) {
          await finishSignIn(data.user.id, data.user.email ?? email, false);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      setError(msg);
      if (msg.toLowerCase().includes('confirm')) setShowResend(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      {registered ? (
        <>
          <RegisteredStamp
            title={registered.title}
            subtitle={registered.subtitle}
            autoRedirect={registered.autoRedirect}
            resending={resending}
            onResend={handleResendConfirmation}
            onSwitchLogin={() => switchMode('login')}
          />
          {error && <div className="mt-2"><ErrorBanner title="Email error" message={error} /></div>}
          {message && (
            <div className="mt-2 rounded-[9px] border border-[var(--success-border)] bg-[var(--success-soft)] p-3 text-center text-[13px] text-[var(--success-ink)]" role="status">
              {message}
            </div>
          )}
        </>
      ) : (
        <>
          {mode !== 'update_password' && (
            <div className="mb-5 flex gap-1 rounded-[9px] bg-[var(--bg-sunken)] p-1">
              {(['login', 'register', 'reset'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => switchMode(m)}
                  className={`min-h-[36px] flex-1 rounded-[7px] text-[13px] font-medium transition-colors ${
                    mode === m
                      ? 'border border-[var(--border-subtle)] bg-[var(--bg-card)] text-[var(--ink-primary)]'
                      : 'border border-transparent text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  {m === 'login' ? 'Login' : m === 'register' ? 'Sign up' : 'Forgot'}
                </button>
              ))}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'register' && (
              <>
                <Field label="Full name">
                  <input
                    className={inputCls}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    autoComplete="name"
                    placeholder="Rohan Kulkarni"
                    required
                  />
                </Field>
                <Field label="Account role" hint="Admin roles are assigned securely in Supabase.">
                  <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value as UserRole)}>
                    <option value="driver">Driver / Vehicle Owner</option>
                    <option value="provider">Mechanic / Service Provider</option>
                    <option value="parts_business">Spare Parts Business</option>
                  </select>
                </Field>
              </>
            )}

            {mode !== 'update_password' && (
              <Field label="Email address">
                <input
                  className={inputCls}
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  placeholder="you@example.com"
                  required
                />
              </Field>
            )}

            {mode !== 'reset' && (
              <Field label={mode === 'update_password' ? 'New password' : 'Password'}>
                <div className="relative">
                  <input
                    className={`${inputCls} pr-11`}
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="At least 6 characters"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(!showPass)}
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
                  >
                    {showPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </div>
              </Field>
            )}

            {error && <ErrorBanner title="Authentication error" message={error} />}
            {message && (
              <div className="rounded-[9px] border border-[var(--success-border)] bg-[var(--success-soft)] p-3 text-[13px] text-[var(--success-ink)]" role="status">
                {message}
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" disabled={loading}>
              {loading
                ? 'Processing…'
                : mode === 'login'
                  ? 'Sign in'
                  : mode === 'register'
                    ? 'Create account'
                    : mode === 'update_password'
                      ? 'Save new password'
                      : 'Send reset email'}
            </Button>

            {showResend && mode !== 'update_password' && (
              <Button type="button" variant="ghost" size="sm" disabled={resending} onClick={handleResendConfirmation}>
                {resending ? 'Sending link…' : 'Resend confirmation email'}
              </Button>
            )}
          </form>

          {showDemoButton && (
            <div className="mt-5 border-t border-[var(--border-subtle)] pt-4">
              <Button
                variant="secondary"
                size="md"
                className="w-full"
                onClick={() => {
                  setDemoMode(true);
                  navigate('/app/dashboard');
                }}
              >
                Continue in labelled Demo Workspace
              </Button>
            </div>
          )}
        </>
      )}
    </Card>
  );
}
