import { describe, expect, it } from 'vitest';
import crypto from 'node:crypto';
import { assertValidTransition, canTransition } from './stateMachine.js';
import { rankProviders, type ProviderCandidate } from './matchingEngine.js';
import { runRuleBasedDiagnosis, enforceSafetyGuardrails } from './aiDiagnosis.js';
import { computeQuotationTotals, verifyRazorpayPaymentSignature, verifyRazorpayWebhookSignature } from './paymentService.js';
import { assessJourneyReadiness } from './journeyService.js';

describe('Request State Machine', () => {
  it('allows valid driver/provider lifecycle progression', () => {
    expect(canTransition('REQUESTED', 'PROVIDER_ACCEPTED', 'provider')).toBe(true);
    expect(canTransition('PROVIDER_ACCEPTED', 'PROVIDER_ON_THE_WAY', 'provider')).toBe(true);
    expect(canTransition('COMPLETION_PENDING', 'COMPLETED', 'driver')).toBe(true);
  });

  it('blocks driver from marking request accepted or skipping quotation approval', () => {
    expect(() => assertValidTransition('REQUESTED', 'PROVIDER_ACCEPTED', 'driver')).toThrow(/not permitted/);
    expect(() => assertValidTransition('QUOTATION_PENDING', 'REPAIR_IN_PROGRESS', 'provider')).toThrow(/Invalid status transition/);
    expect(canTransition('COMPLETED', 'REQUESTED', 'admin')).toBe(false);
  });
});

describe('Intelligent Provider Matching Engine', () => {
  const base: ProviderCandidate[] = [
    {
      id: 'unverified-close',
      business_name: 'Unverified Garage',
      provider_type: 'ev_specialist',
      lat: 12.9716,
      lng: 77.5946,
      service_radius_km: 30,
      verification_status: 'pending',
      is_available: true,
      ev_high_voltage_certified: true,
      vehicle_categories: ['ev'],
      service_categories: ['ev_specialist', 'battery'],
      price_tier: 'budget',
      base_callout_fee: 200,
      rating_avg: 5,
      rating_count: 100,
      completed_jobs: 100,
    },
    {
      id: 'non-ev-close',
      business_name: 'ICE Mechanic',
      provider_type: 'mechanic',
      lat: 12.9716,
      lng: 77.5946,
      service_radius_km: 30,
      verification_status: 'verified',
      is_available: true,
      ev_high_voltage_certified: false,
      vehicle_categories: ['ev', 'car'],
      service_categories: ['battery', 'mechanic'],
      price_tier: 'budget',
      base_callout_fee: 200,
      rating_avg: 4.9,
      rating_count: 50,
      completed_jobs: 50,
    },
    {
      id: 'ev-new-verified',
      business_name: 'New Verified EV Pro',
      provider_type: 'ev_specialist',
      lat: 12.98,
      lng: 77.60,
      service_radius_km: 30,
      verification_status: 'verified',
      is_available: true,
      ev_high_voltage_certified: true,
      vehicle_categories: ['ev'],
      service_categories: ['ev_specialist', 'battery'],
      price_tier: 'standard',
      base_callout_fee: 500,
      rating_avg: 0,
      rating_count: 0,
      completed_jobs: 0,
    },
  ];

  it('hard-gates unverified and non-HV-certified shops for EV battery faults and applies cold-start prior R=60', () => {
    const ranked = rankProviders(base, {
      vehicleCategory: 'ev',
      serviceCategory: 'battery',
      lat: 12.9716,
      lng: 77.5946,
    });
    expect(ranked).toHaveLength(1);
    expect(ranked[0]?.provider.id).toBe('ev-new-verified');
    expect(ranked[0]?.breakdown.R).toBe(60);
    expect(ranked[0]?.coldStartReliability).toBe(true);
  });
});

describe('AI Diagnosis Safety Guardrails', () => {
  it('forces critical severity and do_not_drive for brake hazards', () => {
    const { result, sourceEngine } = runRuleBasedDiagnosis('Red brake light and soft pedal on highway', 'car');
    expect(sourceEngine).toBe('rule_based_fallback');
    expect(result.severity).toBe('critical');
    expect(result.do_not_drive).toBe(true);
    expect(result.recommended_service_category).toBe('towing');
  });

  it('overrides unsafe model outputs when smoke is mentioned', () => {
    const guarded = enforceSafetyGuardrails('White smoke from hood', {
      possible_causes: [{ title: 'Coolant', likelihood_band: 'common', notes: 'Check' }],
      severity: 'low',
      explanation: 'Drive slowly',
      safety_precautions: ['Watch temp'],
      do_not_drive: false,
      recommended_service_category: 'general',
      potential_spare_parts: [],
      inspection_recommended: false,
      disclaimer: '',
    });
    expect(guarded.severity).toBe('critical');
    expect(guarded.do_not_drive).toBe(true);
    expect(guarded.recommended_service_category).toBe('towing');
  });
});

describe('Quotation Math & Razorpay HMAC Verification', () => {
  it('computes totals server-side and flags suspicious price outliers', () => {
    const q = computeQuotationTotals({
      partsItems: [{ name: 'Brake fluid', quantity: 2, unit_price: 500, is_original: true }],
      labourCharge: 1000,
      taxRate: 0.18,
      regionalMedianTotal: 1000,
      suspiciousMultiplier: 2.0,
    });
    expect(q.parts_total).toBe(1000);
    expect(q.tax_amount).toBe(360);
    expect(q.total_amount).toBe(2360);
    expect(q.suspicious_price_flag).toBe(true);
  });

  it('verifies Razorpay payment & webhook HMAC-SHA256 signatures strictly', () => {
    const secret = 'test_secret_123';
    const orderId = 'order_abc';
    const paymentId = 'pay_xyz';
    const sig = crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
    expect(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: sig, secret })).toBe(true);
    expect(verifyRazorpayPaymentSignature({ orderId, paymentId, signature: 'bad_sig', secret })).toBe(false);

    const raw = JSON.stringify({ event: 'payment.captured' });
    const wSig = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    expect(verifyRazorpayWebhookSignature({ rawBody: raw, signature: wSig, secret })).toBe(true);
  });
});

describe('Journey Readiness Intelligence', () => {
  it('flags EV long trips & rain qualitatively without fake failure percentages', () => {
    const assessment = assessJourneyReadiness({
      distanceKm: 260,
      vehicleCategory: 'ev',
      evBatteryKwh: 40,
      openIssuesCount: 1,
      weather: { temperatureC: 27, precipitationMm: 7.2, windSpeedKmh: 18, condition: 'Rain / wet road surface', source: 'open_meteo_live' },
      nearbyStopsCount: 1,
    });
    expect(assessment.readiness_status).toBe('action_recommended');
    expect(assessment.risk_factors.length).toBeGreaterThanOrEqual(3);
  });
});
