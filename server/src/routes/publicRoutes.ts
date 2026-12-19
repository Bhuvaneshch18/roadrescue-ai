import { Router } from 'express';
import { capabilities } from '../config/env.js';
import { supabaseAdmin, supabasePublic } from '../config/supabase.js';
import { analyzeVehicleSymptoms } from '../services/aiDiagnosis.js';
import { rankProviders, type ProviderCandidate } from '../services/matchingEngine.js';
import { computeRoute, fetchWeather, assessJourneyReadiness } from '../services/journeyService.js';
import { DEMO_PROVIDERS, DEMO_PARTS, EMERGENCY_HELPLINES } from '../services/demoDirectory.js';
import { diagnosisRequestSchema, matchQuerySchema, createJourneySchema } from '../validators/schemas.js';

export const publicRouter = Router();

const dbRead = () => supabaseAdmin ?? supabasePublic;

publicRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'roadrescue-ai-api',
    capabilities,
    demo_fallbacks_active: {
      ai_diagnosis: !capabilities.geminiLive,
      payments: !capabilities.razorpayLive,
      service_role_db: !capabilities.supabaseAdmin,
    },
  });
});

publicRouter.get('/emergency/helplines', async (_req, res, next) => {
  try {
    const client = dbRead();
    if (client) {
      const { data } = await client
        .from('system_settings')
        .select('value')
        .eq('key', 'emergency_helplines')
        .maybeSingle();
      if (data?.value) {
        res.json({ helplines: data.value, source: 'supabase' });
        return;
      }
    }
    res.json({ helplines: EMERGENCY_HELPLINES, source: 'cached_default' });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/pois', async (req, res, next) => {
  try {
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const client = dbRead();
    if (client) {
      let query = client.from('service_directory_pois').select('*').order('name');
      if (category && category !== 'all') query = query.eq('category', category);
      const { data, error } = await query;
      if (!error && data) {
        res.json({ pois: data, source: 'supabase' });
        return;
      }
    }
    res.json({ pois: [], source: 'unavailable' });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/providers', async (req, res, next) => {
  try {
    const parsed = matchQuerySchema.parse(req.query);
    let candidates: ProviderCandidate[] = [];
    let source: 'supabase' | 'demo_seed' = 'supabase';
    let weights: Record<string, number> | undefined;

    const client = dbRead();
    if (client) {
      const [provRes, svcRes, wtRes] = await Promise.all([
        client.from('providers').select('*').eq('verification_status', 'verified'),
        client.from('provider_services').select('provider_id, service_category'),
        client.from('system_settings').select('value').eq('key', 'matching_weights').maybeSingle(),
      ]);
      if (wtRes.data?.value && typeof wtRes.data.value === 'object') {
        weights = wtRes.data.value as Record<string, number>;
      }
      if (!provRes.error && provRes.data && provRes.data.length > 0) {
        const svcMap = new Map<string, string[]>();
        for (const row of svcRes.data ?? []) {
          const list = svcMap.get(row.provider_id) ?? [];
          list.push(row.service_category);
          svcMap.set(row.provider_id, list);
        }
        candidates = provRes.data.map((p) => ({
          id: p.id,
          business_name: p.business_name,
          provider_type: p.provider_type,
          lat: p.lat,
          lng: p.lng,
          service_radius_km: Number(p.service_radius_km),
          verification_status: p.verification_status,
          is_available: p.is_available,
          ev_high_voltage_certified: p.ev_high_voltage_certified,
          vehicle_categories: p.vehicle_categories ?? [],
          service_categories: svcMap.get(p.id) ?? [],
          price_tier: p.price_tier,
          base_callout_fee: p.base_callout_fee !== null ? Number(p.base_callout_fee) : null,
          rating_avg: Number(p.rating_avg ?? 0),
          rating_count: Number(p.rating_count ?? 0),
          completed_jobs: Number(p.completed_jobs ?? 0),
          is_demo_seed: Boolean(p.is_demo_seed),
        }));
      }
    }

    if (candidates.length === 0) {
      candidates = DEMO_PROVIDERS;
      source = 'demo_seed';
    }

    const matches = rankProviders(candidates, {
      vehicleCategory: parsed.vehicle_category,
      serviceCategory: parsed.service_category,
      lat: parsed.lat,
      lng: parsed.lng,
      budgetPreference: parsed.budget,
      weights: weights
        ? {
            E: weights.E,
            D: weights.D,
            A: weights.A,
            T: weights.T,
            R: weights.R,
            coldStartR: weights.cold_start_R,
            defaultT: weights.default_T,
            maxRadiusKm: weights.max_radius_km,
          }
        : undefined,
    });

    res.json({
      matches,
      source,
      formula: 'S = 0.30E + 0.20D + 0.20A + 0.15T + 0.15R',
      hard_gates: ['verification_status = verified', 'vehicle_category match', 'EV HV cert when required', 'within service radius'],
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.get('/parts', async (req, res, next) => {
  try {
    const vehicleCategory = typeof req.query.vehicle_category === 'string' ? req.query.vehicle_category : '';
    const originalOnly = req.query.original === 'true';
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let parts: Array<Record<string, unknown>> = [];
    let source: 'supabase' | 'demo_seed' = 'supabase';
    const client = dbRead();
    if (client) {
      const { data, error } = await client
        .from('inventory_parts')
        .select('*, parts_businesses(business_name, city)')
        .eq('is_active', true);
      if (!error && data && data.length > 0) {
        parts = data.map((p) => ({
          ...p,
          business_name: (p.parts_businesses as { business_name?: string } | null)?.business_name ?? 'Verified Merchant',
        }));
      }
    }

    if (parts.length === 0) {
      parts = DEMO_PARTS;
      source = 'demo_seed';
    }

    const filtered = parts.filter((p) => {
      if (vehicleCategory && vehicleCategory !== 'all') {
        const cats = (p.compatible_categories as string[]) ?? [];
        if (!cats.includes(vehicleCategory)) return false;
      }
      if (originalOnly && !p.is_original) return false;
      if (search) {
        const hay = `${String(p.part_name)} ${String(p.brand)} ${String(p.category)} ${String(p.sku)}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    res.json({ parts: filtered, source });
  } catch (err) {
    next(err);
  }
});

// Public symptom preview endpoint (rate-limited by caller) — authenticated saves go to POST /api/diagnosis
publicRouter.post('/diagnosis/preview', async (req, res, next) => {
  try {
    const parsed = diagnosisRequestSchema.parse(req.body);
    const { result, sourceEngine } = await analyzeVehicleSymptoms({
      symptomText: parsed.symptom_text,
      vehicleCategory: parsed.vehicle_category,
      vehicleLabel: parsed.vehicle_label,
      imageBase64: parsed.image_base64,
      imageMimeType: parsed.image_mime_type,
    });
    res.json({
      source_engine: sourceEngine,
      demo_mode: sourceEngine !== 'gemini',
      report: result,
    });
  } catch (err) {
    next(err);
  }
});

// Public journey planner & weather assessment preview
publicRouter.post('/journeys/preview', async (req, res, next) => {
  try {
    const parsed = createJourneySchema.parse(req.body);
    const [route, weather] = await Promise.all([
      computeRoute(parsed.origin_lat, parsed.origin_lng, parsed.destination_lat, parsed.destination_lng),
      fetchWeather(parsed.origin_lat, parsed.origin_lng),
    ]);

    const client = dbRead();
    let stops: Array<Record<string, unknown>> = [];
    if (client) {
      const cat = parsed.vehicle_category === 'ev' ? 'ev_charging' : 'fuel';
      const { data } = await client.from('service_directory_pois').select('*').eq('category', cat).limit(8);
      if (data) stops = data;
    }

    const assessment = assessJourneyReadiness({
      distanceKm: route.distanceKm,
      vehicleCategory: parsed.vehicle_category,
      evBatteryKwh: parsed.ev_battery_kwh,
      mileageKm: parsed.mileage_km,
      openIssuesCount: 0,
      weather,
      nearbyStopsCount: stops.length,
    });

    res.json({
      route,
      weather,
      suggested_stops: stops,
      assessment,
    });
  } catch (err) {
    next(err);
  }
});
