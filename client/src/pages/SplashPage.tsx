import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Moon, RotateCcw, ShieldAlert, Sun } from 'lucide-react';
import { RescueStoryScene3D } from '../components/three/RescueStoryScene3D';
import { AuthCard } from '../components/auth/AuthCard';
import { useAppStore } from '../store/useAppStore';

export function SplashPage() {
  const { theme, toggleTheme } = useAppStore();
  const [stage, setStage] = useState<'intro' | 'landing'>(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      return 'landing';
    }
    return 'intro';
  });
  const [replayKey, setReplayKey] = useState(0);

  // If the user switches OS reduced-motion while playing, skip smoothly to landing
  useEffect(() => {
    const q = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => {
      if (e.matches) setStage('landing');
    };
    q.addEventListener('change', onChange);
    return () => q.removeEventListener('change', onChange);
  }, []);

  const replayIntro = () => {
    setReplayKey((k) => k + 1);
    setStage('intro');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <AnimatePresence mode="wait">
        {stage === 'intro' ? (
          <motion.div
            key={`intro-${replayKey}`}
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
          >
            <RescueStoryScene3D
              mode="intro"
              onComplete={() => setStage('landing')}
            />
          </motion.div>
        ) : (
          <motion.div
            key="landing"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.32, 0.72, 0, 1] }}
            className="flex min-h-screen flex-col"
          >
            <header className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between px-4 sm:px-6">
              <span className="inline-flex items-center gap-2 text-[15px] font-semibold text-[var(--ink-primary)]">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
                  <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
                </svg>
                RoadRescue AI
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleTheme}
                  aria-label={theme === 'light' ? 'Switch to night asphalt mode' : 'Switch to daylight atlas mode'}
                  title={theme === 'light' ? 'Night asphalt mode' : 'Daylight atlas mode'}
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--ink-primary)]"
                >
                  {theme === 'light' ? <Moon size={17} aria-hidden="true" /> : <Sun size={17} aria-hidden="true" />}
                </button>
                <Link
                  to="/app/sos"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[9px] bg-[var(--danger)] px-3 text-[13px] font-semibold text-[var(--ink-on-danger)] no-underline transition-colors hover:bg-[var(--danger-hover)]"
                >
                  <ShieldAlert size={14} aria-hidden="true" />
                  <span>SOS</span>
                </Link>
              </div>
            </header>

            <main className="mx-auto grid w-full max-w-[1200px] flex-1 items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-12">
              <div className="flex flex-col gap-5 lg:col-span-6">
                <span className="text-[13px] font-medium text-[var(--accent-ink)]">
                  Understand. Predict. Connect. Recover.
                </span>
                <h1 className="font-display m-0 text-[40px] font-medium leading-[1.06] text-[var(--ink-primary)] sm:text-[52px]">
                  Calm roadside help when something feels wrong
                </h1>
                <p className="m-0 max-w-[46ch] text-[15px] leading-[1.6] text-[var(--ink-secondary)]">
                  RoadRescue AI connects vehicle symptom triage, journey readiness, nearby verified mechanics, towing, EV charging, and spare parts in one software-only workspace for two-wheelers, cars, buses, trucks, and EVs — with no OBD-II hardware required.
                </p>

                <div className="flex flex-wrap items-center gap-5 pt-1 text-[14px]">
                  <Link
                    to="/app/dashboard"
                    className="inline-flex min-h-[40px] items-center gap-1 font-medium text-[var(--accent-ink)] no-underline hover:underline"
                  >
                    Explore cockpit
                    <ChevronRight size={15} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={replayIntro}
                    className="inline-flex min-h-[40px] items-center gap-1.5 font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--ink-primary)]"
                  >
                    <RotateCcw size={14} aria-hidden="true" />
                    Replay intro
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="mx-auto w-full max-w-[460px]">
                  <AuthCard initialMode="register" />
                </div>
              </div>
            </main>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
