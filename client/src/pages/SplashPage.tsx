import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { VehicleScene3D } from '../components/three/VehicleScene3D';
import { Button, Badge } from '../components/ui/Common';
import { useAppStore } from '../store/useAppStore';

export function SplashPage() {
  const navigate = useNavigate();
  const { activeCategory, setActiveCategory, onboardingComplete } = useAppStore();

  return (
    <div className="min-h-screen bg-[var(--bg-page)] text-[var(--ink-primary)]">
      <header className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 sm:px-6">
        <span className="inline-flex items-center gap-2 text-[15px] font-semibold">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f5a524" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
            <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
          </svg>
          RoadRescue AI
        </span>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/auth')}>Sign in</Button>
          <Button variant="sos" size="sm" onClick={() => navigate('/app/sos')}>Emergency SOS</Button>
        </div>
      </header>

      <main className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:py-14">
        <motion.div
          className="flex flex-col gap-5 lg:col-span-5"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.32, 0.72, 0, 1] }}
        >
          <div className="flex flex-wrap gap-2">
            <Badge tone="amber">Software-only</Badge>
            <Badge tone="ev">No OBD-II required</Badge>
          </div>
          <h1 className="font-display m-0 text-[42px] font-medium leading-[1.06] text-[#eff2f6] sm:text-[58px]">
            Roadside intelligence when something feels wrong
          </h1>
          <p className="m-0 max-w-[46ch] text-[16px] leading-[1.55] text-[#b0b8c4]">
            Understand. Predict. Connect. Recover. One calm workspace for two-wheelers, cars, buses, trucks, and EVs — combining symptom triage, route readiness, verified towing, charging discovery, and transparent quotations.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Button
              variant="primary"
              size="lg"
              onClick={() => navigate(onboardingComplete ? '/app/dashboard' : '/onboarding')}
            >
              Enter RoadRescue AI
            </Button>
            <Button variant="secondary" size="lg" onClick={() => navigate('/app/dashboard')}>
              Skip to cockpit
            </Button>
          </div>
        </motion.div>

        <div className="lg:col-span-7">
          <VehicleScene3D
            category={activeCategory}
            height={470}
            onSelectCategory={setActiveCategory}
            onNodeClick={(sub) => navigate(`/app/diagnose?category=${sub}`)}
          />
        </div>
      </main>
    </div>
  );
}
