import { haversineKm } from './matchingEngine.js';

export interface RouteResult {
  distanceKm: number;
  estimatedDurationMin: number;
  geometry: Array<[number, number]>; // [lat, lng]
  dataSource: 'osrm_live' | 'demo_estimate';
}

export interface WeatherResult {
  temperatureC: number | null;
  precipitationMm: number | null;
  windSpeedKmh: number | null;
  condition: string;
  source: 'open_meteo_live' | 'unavailable';
}

export async function computeRoute(
  originLat: number,
  originLng: number,
  destLat: number,
  destLng: number
): Promise<RouteResult> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const url = `https://router.project-osrm.org/route/v1/driving/${originLng},${originLat};${destLng},${destLat}?overview=full&geometries=geojson`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('OSRM unavailable');
    const data = (await res.json()) as {
      routes?: Array<{
        distance: number;
        duration: number;
        geometry: { coordinates: Array<[number, number]> };
      }>;
    };
    const route = data.routes?.[0];
    if (!route) throw new Error('No route');
    return {
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      estimatedDurationMin: Math.round(route.duration / 60),
      geometry: route.geometry.coordinates.map(([lng, lat]) => [lat, lng]),
      dataSource: 'osrm_live',
    };
  } catch {
    // Transparent fallback estimate (explicitly marked demo_estimate)
    const straight = haversineKm(originLat, originLng, destLat, destLng);
    const roadEstimate = Math.round(straight * 1.24 * 10) / 10;
    const steps = 12;
    const geometry: Array<[number, number]> = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      geometry.push([
        originLat + (destLat - originLat) * t,
        originLng + (destLng - originLng) * t,
      ]);
    }
    return {
      distanceKm: roadEstimate,
      estimatedDurationMin: Math.max(5, Math.round((roadEstimate / 48) * 60)),
      geometry,
      dataSource: 'demo_estimate',
    };
  }
}

export async function fetchWeather(lat: number, lng: number): Promise<WeatherResult> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,precipitation,wind_speed_10m,weather_code`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) throw new Error('Weather API unavailable');
    const data = (await res.json()) as {
      current?: {
        temperature_2m?: number;
        precipitation?: number;
        wind_speed_10m?: number;
        weather_code?: number;
      };
    };
    const c = data.current;
    if (!c) throw new Error('Missing current weather');
    const code = c.weather_code ?? 0;
    const condition =
      code >= 95 ? 'Thunderstorm risk'
      : code >= 61 ? 'Rain / wet road surface'
      : code >= 45 ? 'Fog or low visibility'
      : code >= 1 ? 'Partly cloudy'
      : 'Clear conditions';
    return {
      temperatureC: c.temperature_2m ?? null,
      precipitationMm: c.precipitation ?? null,
      windSpeedKmh: c.wind_speed_10m ?? null,
      condition,
      source: 'open_meteo_live',
    };
  } catch {
    return {
      temperatureC: null,
      precipitationMm: null,
      windSpeedKmh: null,
      condition: 'Weather service unavailable — verify conditions locally',
      source: 'unavailable',
    };
  }
}

export function assessJourneyReadiness(params: {
  distanceKm: number;
  vehicleCategory: string;
  evBatteryKwh?: number | null;
  mileageKm?: number | null;
  openIssuesCount: number;
  weather: WeatherResult;
  nearbyStopsCount: number;
}) {
  const riskFactors: Array<{ category: string; level: 'low' | 'moderate' | 'high'; reason: string }> = [];
  const preventiveActions: string[] = [];
  const alternatives: string[] = [];

  if (params.openIssuesCount > 0) {
    riskFactors.push({
      category: 'Reported vehicle symptoms',
      level: 'high',
      reason: `You have ${params.openIssuesCount} recent high-severity diagnosis or overdue reminder on this vehicle.`,
    });
    preventiveActions.push('Complete a professional mechanical inspection before departing on highway legs.');
  }

  if (params.vehicleCategory === 'ev' && params.distanceKm > 180) {
    riskFactors.push({
      category: 'EV charging corridor',
      level: params.nearbyStopsCount >= 2 ? 'moderate' : 'high',
      reason: `Trip distance (${params.distanceKm} km) exceeds conservative single-charge safety margin${params.evBatteryKwh ? ` for a ${params.evBatteryKwh} kWh pack` : ''}.`,
    });
    preventiveActions.push('Plan fast-charging stops every 140–180 km and confirm connector compatibility (CCS2 / Type 2).');
    alternatives.push('Choose the highway corridor with verified multi-stall DC fast chargers.');
  }

  if (params.weather.precipitationMm !== null && params.weather.precipitationMm > 0.5) {
    riskFactors.push({
      category: 'Weather & visibility',
      level: params.weather.precipitationMm > 5 ? 'high' : 'moderate',
      reason: `Live forecast reports ${params.weather.condition} (${params.weather.precipitationMm} mm precipitation).`,
    });
    preventiveActions.push('Check tyre tread depth, wiper blades, and defogger before leaving; increase braking distance.');
  }

  if (params.weather.temperatureC !== null && params.weather.temperatureC >= 38) {
    riskFactors.push({
      category: 'Ambient heat stress',
      level: 'moderate',
      reason: `High ambient temperature (${params.weather.temperatureC}°C) increases cooling-system and tyre-pressure load.`,
    });
    preventiveActions.push('Verify coolant level and tyre pressure while cold before departure.');
  }

  if (params.nearbyStopsCount === 0) {
    riskFactors.push({
      category: 'Service coverage gap',
      level: 'moderate',
      reason: 'Few verified providers or charging stations were found in the immediate directory along this corridor.',
    });
    preventiveActions.push('Save offline emergency helpline 1033 (National Highway Helpline) and carry a spare inflation kit.');
  }

  if (typeof params.mileageKm === 'number' && params.mileageKm > 60000 && params.distanceKm > 250) {
    riskFactors.push({
      category: 'Long-haul wear check',
      level: 'low',
      reason: `User-reported odometer is ${params.mileageKm.toLocaleString()} km on a ${params.distanceKm} km journey.`,
    });
    preventiveActions.push('Review brake pad, belt, and battery replacement dates in your Vehicle Health log.');
  }

  if (riskFactors.length === 0) {
    riskFactors.push({
      category: 'Baseline check',
      level: 'low',
      reason: 'No overdue warnings, adverse rain/heat alerts, or critical coverage gaps were detected from available data.',
    });
    preventiveActions.push('Perform standard tyre pressure, fluid, and lighting walk-around before driving.');
  }

  const hasHigh = riskFactors.some((r) => r.level === 'high');
  const hasModerate = riskFactors.some((r) => r.level === 'moderate');
  const readinessStatus: 'ready' | 'caution' | 'action_recommended' = hasHigh
    ? 'action_recommended'
    : hasModerate
      ? 'caution'
      : 'ready';

  return {
    readiness_status: readinessStatus,
    risk_factors: riskFactors,
    preventive_actions: preventiveActions,
    alternatives,
  };
}
