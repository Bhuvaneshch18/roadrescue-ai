import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { Button, Card, ErrorBanner, Field, inputCls } from '../components/ui/Common';
import { isSafeInternalPath } from '../components/auth/RouteGuard';
import { supabase, isSupabaseConfigured } from '../services/supabase';
import { useAppStore } from '../store/useAppStore';
import type { UserRole } from '../types';

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const nextPath = searchParams.get('next');
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [role, setRole] = useState<UserRole>('driver');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const navigate = useNavigate();
  const { setSessionUser, setActivePortal, setDemoMode } = useAppStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!email.includes('@')) {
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
      if (mode === 'reset') {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${window.location.origin}/auth`,
        });
        if (resetErr) throw resetErr;
        setMessage('Password reset link sent. Check your email inbox.');
      } else if (mode === 'register') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { full_name: fullName.trim() || email.split('@')[0], role: role === 'admin' ? 'driver' : role } },
        });
        if (signUpErr) throw signUpErr;
        if (data.user && data.session) {
          const safeRole = role === 'admin' ? 'driver' : role;
          setSessionUser({ id: data.user.id, email: data.user.email ?? email, fullName: fullName || email, role: safeRole });
          setActivePortal(safeRole);
          navigate(safeRole === 'provider' ? '/provider' : safeRole === 'parts_business' ? '/parts-portal' : '/app/vehicles');
        } else {
          setMessage('Account created. Confirm the verification email sent by Supabase, then sign in.');
        }
      } else {
        const { data, error: signInErr } = await supabase.auth.signInWithPassword({ email, password });
        if (signInErr) throw signInErr;
        if (data.user) {
          const { data: profile } = await supabase.from('profiles').select('role, full_name').eq('id', data.user.id).maybeSingle();
          const resolvedRole = (profile?.role as UserRole) ?? 'driver';
          setSessionUser({
            id: data.user.id,
            email: data.user.email ?? email,
            fullName: profile?.full_name || data.user.email || 'User',
            role: resolvedRole,
          });
          setActivePortal(resolvedRole);
          const fallback = resolvedRole === 'provider' ? '/provider' : resolvedRole === 'parts_business' ? '/parts-portal' : resolvedRole === 'admin' ? '/admin' : '/app/dashboard';
          navigate(isSafeInternalPath(nextPath) ? nextPath : fallback);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] px-4 py-12">
      <div className="w-full max-w-[460px]">
        <div className="mb-6 flex flex-col gap-2">
          <span className="text-[14px] font-semibold text-[#f5a524]">RoadRescue AI</span>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12] text-[#eff2f6]">
            {mode === 'login' ? 'Sign in to your account' : mode === 'register' ? 'Create your account' : 'Reset your password'}
          </h1>
          <p className="m-0 text-[14px] text-[#b0b8c4]">
            Authenticated with Supabase Auth & PostgreSQL Row-Level Security.
          </p>
        </div>

        <Card>
          <div className="mb-5 flex gap-1 rounded-[9px] bg-[#0f1216] p-1">
            {(['login', 'register', 'reset'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMode(m); setError(null); setMessage(null); }}
                className={`min-h-[36px] flex-1 rounded-[7px] text-[13px] font-medium transition-colors ${
                  mode === m ? 'bg-[#1a1e24] text-[#eff2f6]' : 'text-[#8c95a3] hover:text-[#eff2f6]'
                }`}
              >
                {m === 'login' ? 'Login' : m === 'register' ? 'Register' : 'Forgot'}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'register' && (
              <>
                <Field label="Full name">
                  <input className={inputCls} value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" placeholder="Rohan Kulkarni" required />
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

            <Field label="Email address">
              <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
            </Field>

            {mode !== 'reset' && (
              <Field label="Password">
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
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#8c95a3] hover:text-[#eff2f6]"
                  >
                    {showPass ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                  </button>
                </div>
              </Field>
            )}

            {error && <ErrorBanner title="Authentication error" message={error} />}
            {message && (
              <div className="rounded-[9px] border border-[#24b881]/40 bg-[#24b881]/12 p-3 text-[13px] text-[#d5f5e8]">
                {message}
              </div>
            )}

            <Button type="submit" variant="primary" size="lg" disabled={loading}>
              {loading ? 'Processing…' : mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Send reset email'}
            </Button>
          </form>

          <div className="mt-5 border-t border-[rgba(239,242,246,0.08)] pt-4">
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
        </Card>
      </div>
    </div>
  );
}
