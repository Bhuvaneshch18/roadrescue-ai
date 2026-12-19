export type VehicleCategory = 'two_wheeler' | 'car' | 'bus' | 'truck' | 'ev';

export interface MatchWeights {
  E: number; // Expertise & compatibility
  D: number; // Distance suitability
  A: number; // Availability
  T: number; // Price suitability
  R: number; // Verified reliability
  coldStartR: number;
  defaultT: number;
  maxRadiusKm: number;
}

export const DEFAULT_MATCH_WEIGHTS: MatchWeights = {
  E: 0.30,
  D: 0.20,
  A: 0.20,
  T: 0.15,
  R: 0.15,
  coldStartR: 60,
  defaultT: 65,
  maxRadiusKm: 60,
};

export interface ProviderCandidate {
  id: string;
  business_name: string;
  provider_type: string;
  lat: number;
  lng: number;
  service_radius_km: number;
  verification_status: string;
  is_available: boolean;
  ev_high_voltage_certified: boolean;
  vehicle_categories: string[];
  service_categories: string[];
  price_tier: 'budget' | 'standard' | 'premium';
  base_callout_fee: number | null;
  rating_avg: number;
  rating_count: number;
  completed_jobs: number;
  is_demo_seed?: boolean;
}

export interface MatchQuery {
  vehicleCategory: VehicleCategory;
  serviceCategory: string;
  lat: number;
  lng: number;
  budgetPreference?: 'budget' | 'standard' | 'premium';
  requiresEvHighVoltage?: boolean;
  excludeProviderIds?: string[];
  weights?: Partial<MatchWeights>;
}

export interface MatchResult {
  provider: ProviderCandidate;
  distanceKm: number;
  score: number;
  breakdown: { E: number; D: number; A: number; T: number; R: number };
  reasons: string[];
  coldStartReliability: boolean;
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function clamp100(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function rankProviders(candidates: ProviderCandidate[], query: MatchQuery): MatchResult[] {
  const w: MatchWeights = { ...DEFAULT_MATCH_WEIGHTS, ...query.weights };
  const excluded = new Set(query.excludeProviderIds ?? []);
  const reqService = query.serviceCategory.toLowerCase();
  const isEvHv = query.requiresEvHighVoltage ?? (query.vehicleCategory === 'ev' && ['battery', 'ev_charging', 'electrical', 'engine', 'high_voltage'].includes(reqService));

  const eligible: MatchResult[] = [];

  for (const p of candidates) {
    // HARD ELIGIBILITY GATES (prevents incompatible shops scoring high via linear sum)
    if (excluded.has(p.id)) continue;
    if (p.verification_status !== 'verified') continue;
    if (!p.vehicle_categories.includes(query.vehicleCategory)) continue;
    if (isEvHv && !p.ev_high_voltage_certified && reqService !== 'towing' && reqService !== 'flat_tyre') continue;

    const distanceKm = haversineKm(query.lat, query.lng, p.lat, p.lng);
    const effectiveRadius = Math.min(p.service_radius_km, w.maxRadiusKm);
    if (distanceKm > effectiveRadius) continue;

    const serviceMatches = p.service_categories.some(
      (s) => s.toLowerCase() === reqService || s.toLowerCase() === 'all' || p.provider_type === 'multi'
    );
    const typeMatches = p.provider_type.toLowerCase() === reqService;
    if (!serviceMatches && !typeMatches && p.service_categories.length > 0) continue;

    const reasons: string[] = [];

    // E: Expertise & compatibility (0-100)
    let E = 70;
    if (serviceMatches || typeMatches) E += 18;
    if (query.vehicleCategory === 'ev' && p.ev_high_voltage_certified) {
      E += 12;
      reasons.push('EV high-voltage certified');
    } else if (['bus', 'truck'].includes(query.vehicleCategory)) {
      E += 10;
      reasons.push(`Handles ${query.vehicleCategory} fleet`);
    }
    E = clamp100(E);

    // D: Distance suitability decay (0-100)
    const D = clamp100(100 * (1 - distanceKm / effectiveRadius));
    reasons.push(`${distanceKm.toFixed(1)} km away (within ${effectiveRadius} km radius)`);

    // A: Availability (0-100)
    const A = p.is_available ? 100 : 30;
    reasons.push(p.is_available ? 'Currently accepting requests' : 'Currently busy (standby)');

    // T: Price suitability (0-100), fallback when upfront pricing missing
    let T = w.defaultT;
    if (p.base_callout_fee !== null && p.base_callout_fee !== undefined) {
      const pref = query.budgetPreference ?? 'standard';
      if (p.price_tier === pref) T = 95;
      else if (pref === 'budget' && p.price_tier === 'standard') T = 72;
      else if (pref === 'budget' && p.price_tier === 'premium') T = 45;
      else if (pref === 'standard' && p.price_tier === 'budget') T = 90;
      else if (pref === 'standard' && p.price_tier === 'premium') T = 65;
      else T = 82;
      reasons.push(`${p.price_tier} pricing tier`);
    } else {
      reasons.push('Neutral price score (no upfront tariff published)');
    }
    T = clamp100(T);

    // R: Verified reliability with neutral cold-start prior so new verified shops aren't buried
    const coldStartReliability = p.rating_count === 0;
    let R = w.coldStartR;
    if (!coldStartReliability) {
      const bayesian = (p.rating_avg * p.rating_count + 3.8 * 3) / (p.rating_count + 3);
      R = clamp100((bayesian / 5) * 100 + Math.min(10, p.completed_jobs * 0.25));
      reasons.push(`${p.rating_avg.toFixed(1)}★ from ${p.rating_count} verified reviews`);
    } else {
      reasons.push('New verified provider (neutral reliability prior R=60)');
    }

    const score = Math.round((w.E * E + w.D * D + w.A * A + w.T * T + w.R * R) * 10) / 10;

    eligible.push({
      provider: p,
      distanceKm: Math.round(distanceKm * 10) / 10,
      score,
      breakdown: { E, D, A, T, R },
      reasons,
      coldStartReliability,
    });
  }

  return eligible.sort((a, b) => b.score - a.score);
}
