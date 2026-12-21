import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ChevronRight, Moon, ShieldAlert, Sun } from 'lucide-react';
import { VehicleScene3D } from '../components/three/VehicleScene3D';
import { Button } from '../components/ui/Common';
import { useAppStore } from '../store/useAppStore';

export function SplashPage() {
  const navigate = useNavigate();
  const { activeCategory, setActiveCategory, onboardingComplete, theme, toggleTheme } = useAppStore();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <header className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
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
          <Button variant="ghost" size="sm" onClick={() => navigate('/auth')}>Sign in</Button>
          <Link
            to="/app/sos"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[9px] bg-[var(--danger)] px-3 text-[13px] font-semibold text-[var(--ink-on-danger)] no-underline transition-colors hover:bg-[var(--danger-hover)]"
          >
            <ShieldAlert size={14} aria-hidden="true" />
            <span>SOS</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-16">
        <motion.div
          className="flex flex-col gap-5 lg:col-span-5"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
        >
          <span className="text-[13px] font-medium text-[var(--accent-ink)]">
            Understand. Predict. Connect. Recover.
          </span>
          <h1 className="font-display m-0 text-[42px] font-medium leading-[1.06] text-[var(--ink-primary)] sm:text-[56px]">
            Calm roadside help when something feels wrong
          </h1>
          <p className="m-0 max-w-[42ch] text-[16px] leading-[1.55] text-[var(--ink-secondary)]">
            Software-only guidance for two-wheelers, cars, buses, trucks, and EVs.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <Button
              variant="primary"
              size="lg"
              onClick={() => navigate(onboardingComplete ? '/app/dashboard' : '/onboarding')}
            >
              {onboardingComplete ? 'Open cockpit' : 'Set up workspace'}
            </Button>
            <Link
              to="/app/dashboard"
              className="inline-flex min-h-[44px] items-center gap-1 text-[14px] font-medium text-[var(--ink-secondary)] no-underline transition-colors hover:text-[var(--accent-ink)]"
            >
              Explore cockpit
              <ChevronRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </motion.div>

        <div className="lg:col-span-7">
          <VehicleScene3D
            category={activeCategory}
            height={460}
            showNodes={false}
            showHint={false}
            onSelectCategory={setActiveCategory}
          />
        </div>
      </main>
    </div>
  );
}
