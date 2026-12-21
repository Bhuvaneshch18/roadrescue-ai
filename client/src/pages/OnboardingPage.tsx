import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '../components/ui/Common';
import { VehicleScene3D } from '../components/three/VehicleScene3D';
import { useAppStore } from '../store/useAppStore';
import type { VehicleCategory } from '../types';

const STEPS: Array<{ title: string; body: string; category: VehicleCategory }> = [
  {
    title: 'Understand your vehicle',
    body: 'Report warning lights, noises, or breakdown symptoms with text, voice transcription, or photos. Safety guardrails immediately warn you when driving is unsafe — without needing OBD-II hardware.',
    category: 'ev',
  },
  {
    title: 'Find intelligent assistance',
    body: 'Hard eligibility gates filter for verified credentials, vehicle category, EV high-voltage certification, and distance radius before scoring providers transparently with E/D/A/T/R weights.',
    category: 'car',
  },
  {
    title: 'Recover and continue your journey',
    body: 'Approve itemized quotations before work starts, track consent-based arrivals, pay through verified checkout, archive invoices in your service log, and plan safer highway legs.',
    category: 'truck',
  },
];

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const navigate = useNavigate();
  const { setOnboardingComplete } = useAppStore();
  const current = STEPS[step]!;

  const finish = () => {
    setOnboardingComplete(true);
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-page)] px-4 py-8 text-[var(--ink-primary)] sm:px-6">
      <div className="mx-auto flex max-w-[1160px] flex-col gap-8">
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-semibold">RoadRescue AI</span>
          <Button variant="ghost" size="sm" onClick={finish}>Skip</Button>
        </div>

        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
                className="flex flex-col gap-4"
              >
                <span className="font-code text-[12px] text-[var(--accent-ink)]">
                  Step {step + 1} of {STEPS.length}
                </span>
                <h1 className="font-display m-0 text-[38px] font-medium leading-[1.1] text-[var(--ink-primary)]">
                  {current.title}
                </h1>
                <p className="m-0 text-[15px] leading-[1.6] text-[var(--ink-secondary)]">{current.body}</p>
              </motion.div>
            </AnimatePresence>

            <div className="mt-6 flex items-center gap-2">
              {STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Go to step ${idx + 1}`}
                  onClick={() => setStep(idx)}
                  className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${idx === step ? 'w-10 bg-[var(--accent)]' : 'w-4 bg-[var(--border-strong)]'}`}
                />
              ))}
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              {step < STEPS.length - 1 ? (
                <Button variant="primary" size="lg" onClick={() => setStep(step + 1)}>
                  Continue
                </Button>
              ) : (
                <Button variant="primary" size="lg" onClick={finish}>
                  Continue to sign in
                </Button>
              )}
              <Button variant="secondary" size="lg" onClick={() => { setOnboardingComplete(true); navigate('/app/dashboard'); }}>
                Explore demo cockpit
              </Button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <VehicleScene3D category={current.category} height={410} showNodes={false} />
          </div>
        </div>
      </div>
    </div>
  );
}
