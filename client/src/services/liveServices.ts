import { supabase } from './supabase';
import type { PoiItem, ProviderMatch, SparePart, VehicleCategory } from '../types';

export interface TriageResult {
  possible_causes: Array<{ title: string; likelihood_band: 'common' | 'possible' | 'less_common'; notes: string }>;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  explanation: string;
  safety_precautions: string[];
  do_not_drive: boolean;
  recommended_service_category: string;
  potential_spare_parts: string[];
  inspection_recommended: boolean;
  disclaimer: string;
}

const DISCLAIMER =
  'AI/triage suggestions are informational only and are not confirmed mechanical diagnoses. Stop safely and contact official emergency services (112) if an immediate hazard exists.';

const CRITICAL_PATTERNS = [
  { regex: /brake|pedal soft|no brakes|abs.*grinding|stopping/i, category: 'towing', title: 'Brake system safety hazard', parts: ['Brake fluid DOT 4', 'Brake pads', 'Master cylinder seal kit'] },
  { regex: /smoke|fire|burning smell|spark|flame|thermal/i, category: 'towing', title: 'Smoke, fire, or thermal hazard', parts: ['Wiring harness', 'Coolant hose', 'Fire inspection'] },
  { regex: /steering locked|power steering fail|lost steering/i, category: 'towing', title: 'Loss of steering control', parts: ['Power steering pump', 'Rack seal', 'Steering column coupling'] },
  { regex: /fuel leak|petrol smell|gas leak|diesel leak/i, category: 'towing', title: 'Fuel leak fire hazard', parts: ['Fuel line', 'Injector O-ring', 'Clamp kit'] },
  { regex: /overheat|steam|coolant boiling|temp.*red/i, category: 'towing', title: 'Engine overheating risk', parts: ['Coolant', 'Thermostat valve', 'Radiator cap', 'Fan relay'] },
  { regex: /airbag|crash|collision|accident/i, category: 'accident', title: 'Post-collision safety check required', parts: ['Airbag sensor inspection', 'Seatbelt pretensioner check'] },
];

export function runClientSafetyTriage(symptomText: string, vehicleCategory = 'car'): TriageResult {
  const critical = CRITICAL_PATTERNS.find((p) => p.regex.test(symptomText));
  if (critical) {
    return {
      possible_causes: [
        { title: critical.title, likelihood_band: 'common', notes: 'Matched critical roadside safety keywords from your symptom report.' },
        { title: 'Secondary component or leak failure', likelihood_band: 'possible', notes: 'Requires hands-on visual and mechanical inspection.' },
      ],
      severity: 'critical',
      explanation: `Your description includes high-risk indicators (${critical.title.toLowerCase()}). Operating the vehicle further risks injury or severe damage. (Running local safety triage — connect Express backend + GEMINI_API_KEY for multimodal image/AI diagnosis.)`,
      safety_precautions: [
        'Pull over out of active traffic immediately, engage hazard lights, and exit safely if smoke or fuel odour is present.',
        'Do not continue driving until a certified technician inspects the vehicle.',
        'Call 112 if anyone is injured or traffic poses immediate danger.',
      ],
      do_not_drive: true,
      recommended_service_category: critical.category,
      potential_spare_parts: critical.parts,
      inspection_recommended: true,
      disclaimer: DISCLAIMER,
    };
  }

  if (/battery|won'?t start|click|dead|jump/i.test(symptomText)) {
    const isEv = vehicleCategory === 'ev';
    return {
      possible_causes: [
        { title: isEv ? '12V auxiliary battery discharge' : 'Depleted or failing 12V starter battery', likelihood_band: 'common', notes: 'Low resting voltage commonly causes clicking or blank screens.' },
        { title: 'Corroded or loose battery terminals', likelihood_band: 'possible', notes: 'Poor contact prevents sufficient cranking current.' },
        { title: isEv ? 'HV contactor / charging port fault' : 'Starter motor or alternator charging fault', likelihood_band: 'less_common', notes: 'Needs load-testing by a qualified technician.' },
      ],
      severity: 'moderate',
      explanation: 'Starting or power loss commonly traces back to the 12V system or charging circuit. (Local safety triage — connect Gemini backend for multimodal AI analysis.)',
      safety_precautions: [
        'Keep metal tools away from battery terminals.',
        isEv ? 'Never touch orange high-voltage cables or attempt DIY HV repairs.' : 'Ensure the vehicle is in Park / Neutral with handbrake engaged before jump-starting.',
      ],
      do_not_drive: false,
      recommended_service_category: isEv ? 'ev_specialist' : 'battery',
      potential_spare_parts: ['12V battery', 'Terminal clamps', isEv ? 'On-board charger diagnostic check' : 'Alternator belt'],
      inspection_recommended: true,
      disclaimer: DISCLAIMER,
    };
  }

  if (/tyre|tire|flat|puncture|wobble|vibrat/i.test(symptomText)) {
    return {
      possible_causes: [
        { title: 'Nail puncture or valve stem leak', likelihood_band: 'common', notes: 'Most frequent cause of rapid pressure loss.' },
        { title: 'Sidewall damage or rim bend', likelihood_band: 'possible', notes: 'Unsafe to repair with a plug — requires replacement.' },
        { title: 'Wheel imbalance or alignment drift', likelihood_band: 'less_common', notes: 'Usually felt as steering vibration at speed.' },
      ],
      severity: 'high',
      explanation: 'Driving on an under-inflated or punctured tyre compromises braking and steering stability. (Local safety triage.)',
      safety_precautions: [
        'Pull onto firm, level ground well clear of traffic lanes.',
        'Do not drive on a completely flat tyre or a tyre with sidewall damage.',
      ],
      do_not_drive: true,
      recommended_service_category: 'tyre',
      potential_spare_parts: ['Puncture plug / patch kit', 'Tubeless valve stem', 'Replacement tyre'],
      inspection_recommended: true,
      disclaimer: DISCLAIMER,
    };
  }

  if (/charg|range|connector|ccs|soc|ev/i.test(symptomText) || vehicleCategory === 'ev') {
    return {
      possible_causes: [
        { title: 'Connector handshake or EVSE station fault', likelihood_band: 'common', notes: 'Retry lock latch or test an adjacent charger.' },
        { title: 'Thermal derating after fast charging', likelihood_band: 'possible', notes: 'Battery cools automatically before restoring full kW.' },
        { title: 'On-board charger or BMS fault', likelihood_band: 'less_common', notes: 'Requires EV high-voltage certified inspection.' },
      ],
      severity: 'moderate',
      explanation: 'EV charging interruptions often stem from charger compatibility or connector lock faults. (Local safety triage.)',
      safety_precautions: [
        'Never use damaged cables, uncertified adapters, or open orange HV connectors.',
        'Stop charging immediately if you notice heat, odour, or error codes.',
      ],
      do_not_drive: false,
      recommended_service_category: 'ev_specialist',
      potential_spare_parts: ['Charging port latch', '12V auxiliary battery'],
      inspection_recommended: true,
      disclaimer: DISCLAIMER,
    };
  }

  return {
    possible_causes: [
      { title: 'Routine wear or fluid/filter condition', likelihood_band: 'possible', notes: 'Symptoms require closer physical inspection.' },
      { title: 'Sensor or electrical connector alert', likelihood_band: 'possible', notes: 'Intermittent dashboard alerts need mechanic diagnostics.' },
    ],
    severity: 'moderate',
    explanation: 'Based on your description alone, an exact root cause cannot be confirmed remotely. A verified mechanic inspection is advised. (Local safety triage.)',
    safety_precautions: [
      'Avoid highway speeds until the noise or warning light is inspected.',
      'Stop immediately if steering, braking, smoke, or engine temperature worsens.',
    ],
    do_not_drive: false,
    recommended_service_category: 'mechanic',
    potential_spare_parts: ['Inspection required before ordering parts'],
    inspection_recommended: true,
    disclaimer: DISCLAIMER,
  };
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export interface LiveJourneyResult {
  origin: { name: string; lat: number; lng: number };
  destination: { name: string; lat: number; lng: number };
  route: { distanceKm: number; estimatedDurationMin: number; geometry: Array<[number, number]>; dataSource: 'osrm_live' | 'estimate' };
  weather: { temperatureC: number | null; precipitationMm: number | null; windSpeedKmh: number | null; condition: string; source: string };
  suggested_stops: PoiItem[];
  assessment: {
    readiness_status: 'ready' | 'caution' | 'action_recommended';
    risk_factors: Array<{ category: string; level: 'low' | 'moderate' | 'high'; reason: string }>;
    preventive_actions: string[];
    alternatives: string[];
  };
}

const WMO_LABELS: Record<number, string> = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Rime fog',
  51: 'Light drizzle',
  61: 'Light rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  80: 'Rain showers',
  95: 'Thunderstorm',
};

export async function geocodePlace(query: string): Promise<{ name: string; lat: number; lng: number }> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`Could not geocode "${query}".`);
  const list = (await res.json()) as Array<{ display_name: string; lat: string; lon: string }>;
  const first = list[0];
  if (!first) throw new Error(`Location "${query}" was not found. Try adding city or state.`);
  return {
    name: first.display_name.split(',').slice(0, 2).join(','),
    lat: Number(first.lat),
    lng: Number(first.lon),
  };
}

export async function planJourneyLive(params: {
  originQuery: string;
  destQuery: string;
  vehicleCategory: VehicleCategory;
  evBatteryKwh?: number | null;
  mileageKm?: number | null;
  chargingFocus?: boolean;
}): Promise<LiveJourneyResult> {
  const [origin, destination] = await Promise.all([
    geocodePlace(params.originQuery),
    geocodePlace(params.destQuery),
  ]);

  // 1. Live OSRM driving route
  let distanceKm = Math.round(haversineKm(origin.lat, origin.lng, destination.lat, destination.lng) * 1.25 * 10) / 10;
  let estimatedDurationMin = Math.round((distanceKm / 55) * 60);
  let geometry: Array<[number, number]> = [[origin.lat, origin.lng], [destination.lat, destination.lng]];
  let dataSource: 'osrm_live' | 'estimate' = 'estimate';
  try {
    const r = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destination.lng},${destination.lat}?overview=full&geometries=geojson`,
    );
    if (r.ok) {
      const json = (await r.json()) as {
        routes?: Array<{ distance: number; duration: number; geometry: { coordinates: Array<[number, number]> } }>;
      };
      const best = json.routes?.[0];
      if (best) {
        distanceKm = Math.round((best.distance / 1000) * 10) / 10;
        estimatedDurationMin = Math.round(best.duration / 60);
        geometry = best.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        dataSource = 'osrm_live';
      }
    }
  } catch {
    // Fallback to haversine road estimate
  }

  // 2. Live Open-Meteo weather at midpoint
  const midLat = (origin.lat + destination.lat) / 2;
  const midLng = (origin.lng + destination.lng) / 2;
  let weather = {
    temperatureC: null as number | null,
    precipitationMm: null as number | null,
    windSpeedKmh: null as number | null,
    condition: 'Unavailable',
    source: 'fallback',
  };
  try {
    const wRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${midLat.toFixed(4)}&longitude=${midLng.toFixed(4)}&current=temperature_2m,precipitation,wind_speed_10m,weather_code`,
    );
    if (wRes.ok) {
      const wJson = (await wRes.json()) as {
        current?: { temperature_2m?: number; precipitation?: number; wind_speed_10m?: number; weather_code?: number };
      };
      const c = wJson.current;
      if (c) {
        weather = {
          temperatureC: c.temperature_2m ?? null,
          precipitationMm: c.precipitation ?? null,
          windSpeedKmh: c.wind_speed_10m ?? null,
          condition: WMO_LABELS[c.weather_code ?? 0] ?? 'Variable conditions',
          source: 'open_meteo_live',
        };
      }
    }
  } catch {
    // Keep fallback
  }

  // 3. Query real Supabase directory POIs
  let pois: PoiItem[] = [];
  if (supabase) {
    const { data } = await supabase.from('service_directory_pois').select('*');
    if (data) {
      pois = data.filter((p) =>
        params.chargingFocus || params.vehicleCategory === 'ev'
          ? p.category === 'ev_charging'
          : ['fuel', 'ev_charging'].includes(p.category),
      ) as PoiItem[];
    }
  }

  // Qualitative risk evaluation (zero invented failure probabilities)
  const risk_factors: LiveJourneyResult['assessment']['risk_factors'] = [];
  const preventive_actions: string[] = [];

  if (distanceKm > 250) {
    risk_factors.push({ category: 'Distance', level: 'moderate', reason: `Long highway leg (${distanceKm} km) increases fatigue and tyre/heat load.` });
    preventive_actions.push('Plan a 15-minute rest and tyre pressure check every 2 hours.');
  } else {
    risk_factors.push({ category: 'Distance', level: 'low', reason: `Manageable route length (${distanceKm} km).` });
  }

  if (params.vehicleCategory === 'ev') {
    const estRange = (params.evBatteryKwh ?? 40) * 6.2;
    if (distanceKm > estRange * 0.8) {
      risk_factors.push({ category: 'EV range buffer', level: 'high', reason: `Route (${distanceKm} km) approaches conservative single-charge range (~${Math.round(estRange)} km).` });
      preventive_actions.push('Schedule at least one DC fast charging stop before reaching 20% state of charge.');
    } else {
      risk_factors.push({ category: 'EV range buffer', level: 'low', reason: 'Within conservative single-charge buffer under typical driving.' });
    }
  }

  if ((weather.precipitationMm ?? 0) > 1 || /rain|storm|fog/i.test(weather.condition)) {
    risk_factors.push({ category: 'Weather', level: 'moderate', reason: `Corridor reports ${weather.condition.toLowerCase()} — reduced visibility and longer braking distances.` });
    preventive_actions.push('Check wiper blades, tyres, and lights; keep extra following distance.');
  } else if (weather.source === 'open_meteo_live') {
    risk_factors.push({ category: 'Weather', level: 'low', reason: `Current midpoint conditions: ${weather.condition}.` });
  }

  if ((params.mileageKm ?? 0) > 15000) {
    risk_factors.push({ category: 'Maintenance history', level: 'moderate', reason: `Reported odometer (${params.mileageKm?.toLocaleString()} km) warrants checking tyres, brakes, and fluids before highway travel.` });
  }

  const hasHigh = risk_factors.some((r) => r.level === 'high');
  const hasMod = risk_factors.some((r) => r.level === 'moderate');
  const readiness_status = hasHigh ? 'action_recommended' : hasMod ? 'caution' : 'ready';

  return {
    origin,
    destination,
    route: { distanceKm, estimatedDurationMin, geometry, dataSource },
    weather,
    suggested_stops: pois,
    assessment: {
      readiness_status,
      risk_factors,
      preventive_actions: preventive_actions.length
        ? preventive_actions
        : ['Verify tyre pressure, coolant/washer fluids, and emergency triangle before departing.'],
      alternatives: hasHigh ? ['Add an intermediate charging or rest stop', 'Consider splitting the leg into daylight segments'] : [],
    },
  };
}

const DEMO_FALLBACK_PROVIDERS = [
  {
    id: 'demo-ev-1',
    business_name: 'Demo VoltCare EV & Hybrid Workshop',
    provider_type: 'ev_specialist',
    lat: 12.9784,
    lng: 77.6408,
    service_radius_km: 35,
    verification_status: 'verified',
    is_available: true,
    ev_high_voltage_certified: true,
    vehicle_categories: ['ev', 'car', 'two_wheeler'],
    service_categories: ['ev_specialist', 'ev_charging', 'battery', 'electrical', 'mechanic'],
    price_tier: 'standard' as const,
    base_callout_fee: 450,
    rating_avg: 4.8,
    rating_count: 34,
    completed_jobs: 112,
    is_demo_seed: true,
  },
  {
    id: 'demo-tow-2',
    business_name: 'Demo Highway Flatbed & Heavy Tow',
    provider_type: 'towing',
    lat: 13.0285,
    lng: 77.5197,
    service_radius_km: 60,
    verification_status: 'verified',
    is_available: true,
    ev_high_voltage_certified: true,
    vehicle_categories: ['car', 'ev', 'two_wheeler', 'bus', 'truck'],
    service_categories: ['towing', 'accident', 'breakdown', 'ev_charging'],
    price_tier: 'standard' as const,
    base_callout_fee: 1200,
    rating_avg: 4.6,
    rating_count: 48,
    completed_jobs: 240,
    is_demo_seed: true,
  },
  {
    id: 'demo-multi-3',
    business_name: 'Demo Metro Multi-Brand Garage',
    provider_type: 'multi',
    lat: 12.9352,
    lng: 77.6245,
    service_radius_km: 30,
    verification_status: 'verified',
    is_available: true,
    ev_high_voltage_certified: false,
    vehicle_categories: ['car', 'two_wheeler'],
    service_categories: ['mechanic', 'battery', 'tyre', 'flat_tyre', 'fuel_shortage', 'lockout', 'breakdown'],
    price_tier: 'budget' as const,
    base_callout_fee: 300,
    rating_avg: 4.4,
    rating_count: 21,
    completed_jobs: 64,
    is_demo_seed: true,
  },
];

const DEMO_FALLBACK_PARTS: SparePart[] = [
  {
    id: 'demo-part-1',
    sku: 'BRK-DOT4-1L',
    part_name: 'DOT 4 Synthetic Brake Fluid (1 L)',
    category: 'Brakes',
    brand: 'Bosch Demo',
    is_original: true,
    compatible_categories: ['car', 'ev', 'two_wheeler', 'truck', 'bus'],
    compatible_makes: ['All'],
    price: 540,
    stock_qty: 14,
    business_name: 'Demo Apex Spares Bengaluru',
    last_inventory_updated_at: '2026-12-19T08:30:00Z',
    is_demo_seed: true,
  },
  {
    id: 'demo-part-2',
    sku: 'BAT-12V-45AH',
    part_name: '12V 45Ah Maintenance-Free Auxiliary Battery',
    category: 'Battery',
    brand: 'Amaron Demo',
    is_original: true,
    compatible_categories: ['car', 'ev'],
    compatible_makes: ['Tata', 'Hyundai', 'Maruti', 'MG', 'Kia'],
    price: 4850,
    stock_qty: 6,
    business_name: 'Demo Apex Spares Bengaluru',
    last_inventory_updated_at: '2026-12-19T09:15:00Z',
    is_demo_seed: true,
  },
  {
    id: 'demo-part-3',
    sku: 'TYR-REP-KIT',
    part_name: 'Tubeless Puncture Repair & CO2 Kit',
    category: 'Tyres',
    brand: 'RoadKit Demo',
    is_original: false,
    compatible_categories: ['two_wheeler', 'car', 'ev'],
    compatible_makes: ['All'],
    price: 790,
    stock_qty: 22,
    business_name: 'Demo Metro Two-Wheeler Parts',
    last_inventory_updated_at: '2026-12-18T17:45:00Z',
    is_demo_seed: true,
  },
];

export async function loadProvidersAndPoisLive(params: {
  vehicleCategory: VehicleCategory;
  serviceCategory: string;
  lat: number;
  lng: number;
  budget: 'budget' | 'standard' | 'premium';
  poiFilter: string;
  weights?: { E: number; D: number; A: number; T: number; R: number };
}): Promise<{ matches: ProviderMatch[]; pois: PoiItem[]; source: 'supabase_live' | 'demo_seed' }> {
  let pois: PoiItem[] = [];
  let rawProviders: typeof DEMO_FALLBACK_PROVIDERS = [];
  let source: 'supabase_live' | 'demo_seed' = 'demo_seed';

  if (supabase) {
    const [poiRes, provRes] = await Promise.all([
      params.poiFilter === 'all'
        ? supabase.from('service_directory_pois').select('*')
        : supabase.from('service_directory_pois').select('*').eq('category', params.poiFilter),
      supabase.from('providers').select('*').eq('verification_status', 'verified'),
    ]);

    if (poiRes.data) pois = poiRes.data as PoiItem[];
    if (provRes.data && provRes.data.length > 0) {
      rawProviders = provRes.data.map((p) => ({
        ...p,
        service_categories: [p.provider_type, 'mechanic', 'breakdown'],
        price_tier: (p.price_tier as 'budget' | 'standard' | 'premium') ?? 'standard',
      }));
      source = 'supabase_live';
    }
  }

  const candidates = rawProviders.length > 0 ? rawProviders : DEMO_FALLBACK_PROVIDERS;
  const w = params.weights ?? { E: 0.3, D: 0.2, A: 0.2, T: 0.15, R: 0.15 };
  const reqService = params.serviceCategory.toLowerCase();
  const isEvHv = params.vehicleCategory === 'ev' && ['battery', 'ev_charging', 'electrical', 'engine', 'ev_specialist'].includes(reqService);

  const matches: ProviderMatch[] = [];
  for (const p of candidates) {
    if (p.verification_status !== 'verified') continue;
    if (!p.vehicle_categories.includes(params.vehicleCategory)) continue;
    if (isEvHv && !p.ev_high_voltage_certified && reqService !== 'towing' && reqService !== 'flat_tyre') continue;

    const distanceKm = haversineKm(params.lat, params.lng, p.lat, p.lng);
    if (distanceKm > Math.min(p.service_radius_km ?? 60, 60) && source === 'supabase_live') continue;

    const serviceMatches =
      p.service_categories.some((s) => s.toLowerCase() === reqService || p.provider_type === 'multi') ||
      p.provider_type.toLowerCase() === reqService;
    if (!serviceMatches) continue;

    const E = Math.min(100, 70 + (serviceMatches ? 18 : 0) + (params.vehicleCategory === 'ev' && p.ev_high_voltage_certified ? 12 : 0));
    const D = Math.max(10, Math.min(100, Math.round(100 * (1 - distanceKm / 60))));
    const A = p.is_available ? 100 : 30;
    const T = p.price_tier === params.budget ? 95 : params.budget === 'standard' ? 80 : 65;
    const coldStartReliability = (p.rating_count ?? 0) === 0;
    const R = coldStartReliability ? 60 : Math.min(100, Math.round(((Number(p.rating_avg) * p.rating_count + 3.8 * 3) / (p.rating_count + 3) / 5) * 100));
    const score = Math.round((w.E * E + w.D * D + w.A * A + w.T * T + w.R * R) * 10) / 10;

    matches.push({
      provider: p,
      distanceKm: Math.round(distanceKm * 10) / 10,
      score,
      breakdown: { E, D, A, T, R },
      reasons: [
        p.ev_high_voltage_certified ? 'EV high-voltage certified' : 'Verified credentials',
        `${distanceKm.toFixed(1)} km away`,
        p.is_available ? 'Accepting requests' : 'Standby',
      ],
      coldStartReliability,
    });
  }

  matches.sort((a, b) => b.score - a.score);
  return { matches, pois, source };
}

export async function loadPartsLive(params: {
  vehicleCategory: string;
  originalOnly: boolean;
  q: string;
}): Promise<{ parts: SparePart[]; source: 'supabase_live' | 'demo_seed' }> {
  let parts: SparePart[] = [];
  let source: 'supabase_live' | 'demo_seed' = 'demo_seed';

  if (supabase) {
    const { data } = await supabase.from('inventory_parts').select('*').eq('is_active', true);
    if (data && data.length > 0) {
      parts = data.map((row) => ({
        id: row.id,
        sku: row.sku,
        part_name: row.part_name,
        category: row.category,
        brand: row.brand,
        is_original: row.is_original,
        compatible_categories: row.compatible_categories ?? [],
        compatible_makes: row.compatible_makes ?? [],
        price: Number(row.price),
        stock_qty: row.stock_qty,
        business_name: row.is_demo_seed ? 'Demo Verified Parts Shop' : 'Verified Parts Shop',
        last_inventory_updated_at: row.last_inventory_updated_at,
        is_demo_seed: row.is_demo_seed,
      }));
      source = 'supabase_live';
    }
  }

  const base = parts.length > 0 ? parts : DEMO_FALLBACK_PARTS;
  const query = params.q.trim().toLowerCase();
  const filtered = base.filter((p) => {
    if (params.originalOnly && !p.is_original) return false;
    if (params.vehicleCategory !== 'all' && !p.compatible_categories.includes(params.vehicleCategory)) return false;
    if (query && !`${p.part_name} ${p.sku} ${p.brand}`.toLowerCase().includes(query)) return false;
    return true;
  });

  return { parts: filtered, source };
}
