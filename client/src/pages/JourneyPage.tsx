import React, { useState } from 'react';
import { Badge, Button, Card, ErrorBanner, Field, inputCls } from '../components/ui/Common';
import { ServiceMap, type MapMarkerItem } from '../components/maps/ServiceMap';
import { apiFetch } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { PoiItem } from '../types';

const CITY_COORDS: Record<string, [number, number]> = {
  'Bengaluru (Hebbal)': [13.0358, 77.5970],
  'Bengaluru (MG Road)': [12.9756, 77.6066],
  'Mysuru': [12.2958, 76.6394],
  'Hosur': [12.7409, 77.8253],
  'Tumakuru': [13.3379, 77.1173],
  'Chennai': [13.0827, 80.2707],
  'Hyderabad': [17.3850, 78.4867],
};

interface JourneyPreview {
  route: { distanceKm: number; estimatedDurationMin: number; geometry: Array<[number, number]>; dataSource: 'osrm_live' | 'demo_estimate' };
  weather: { temperatureC: number | null; precipitationMm: number | null; windSpeedKmh: number | null; condition: string; source: string };
  suggested_stops: PoiItem[];
  assessment: {
    readiness_status: 'ready' | 'caution' | 'action_recommended';
    risk_factors: Array<{ category: string; level: 'low' | 'moderate' | 'high'; reason: string }>;
    preventive_actions: string[];
    alternatives: string[];
  };
}

export function JourneyPage({ chargingFocus = false }: { chargingFocus?: boolean }) {
  const { vehicles, selectedVehicleId } = useAppStore();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  const [origin, setOrigin] = useState('Bengaluru (MG Road)');
  const [dest, setDest] = useState('Mysuru');
  const [travelDate, setTravelDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<JourneyPreview | null>(null);

  const plan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const o = CITY_COORDS[origin] ?? CITY_COORDS['Bengaluru (MG Road)']!;
    const d = CITY_COORDS[dest] ?? CITY_COORDS['Mysuru']!;
    setLoading(true);
    try {
      const data = await apiFetch<JourneyPreview>('/api/journeys/preview', {
        method: 'POST',
        body: JSON.stringify({
          vehicle_category: chargingFocus ? 'ev' : (vehicle?.category ?? 'ev'),
          ev_battery_kwh: vehicle?.ev_battery_kwh ?? 45,
          mileage_km: vehicle?.mileage_km ?? null,
          origin_name: origin,
          origin_lat: o[0],
          origin_lng: o[1],
          destination_name: dest,
          destination_lat: d[0],
          destination_lng: d[1],
          travel_date: travelDate,
        }),
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to compute route. Start Express server on port 4000.');
    } finally {
      setLoading(false);
    }
  };

  const markers: MapMarkerItem[] = (result?.suggested_stops ?? []).map((p) => ({
    id: p.id,
    lat: p.lat,
    lng: p.lng,
    title: p.name,
    subtitle: p.ev_connectors?.length ? `${p.ev_connectors.join(', ')} (${p.charging_speed_kw ?? '?'} kW)` : p.facilities.join(', '),
    kind: p.category === 'ev_charging' ? 'ev_charging' : 'fuel',
  }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">
          {chargingFocus ? 'Fuel & EV Charging Stops' : 'Smart Journey Planner & Readiness'}
        </h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Uses OSRM routing and Open-Meteo weather when reachable. Qualitative risk reasons only — no invented mechanical failure probabilities.
        </p>
      </div>

      <Card>
        <form onSubmit={plan} className="grid gap-4 sm:grid-cols-4 sm:items-end">
          <Field label="Starting point">
            <select className={inputCls} value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {Object.keys(CITY_COORDS).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Destination">
            <select className={inputCls} value={dest} onChange={(e) => setDest(e.target.value)}>
              {Object.keys(CITY_COORDS).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Travel date">
            <input className={inputCls} type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} />
          </Field>
          <Button type="submit" variant="primary" size="md" disabled={loading}>
            {loading ? 'Planning…' : 'Assess journey'}
          </Button>
        </form>
        {error && <div className="mt-4"><ErrorBanner title="Planner error" message={error} /></div>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ServiceMap
            center={[12.9716, 77.5946]}
            zoom={9}
            route={result?.route.geometry ?? []}
            markers={markers}
            height={440}
          />
        </div>

        <div className="flex flex-col gap-4 lg:col-span-5">
          {!result ? (
            <Card>
              <h2 className="m-0 text-[16px] font-semibold">Run a corridor assessment</h2>
              <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
                Select origin, destination, and travel date above to compute route distance, travel time, weather alerts, and fuel / EV charging coverage gaps.
              </p>
            </Card>
          ) : (
            <>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone={result.assessment.readiness_status === 'ready' ? 'safe' : result.assessment.readiness_status === 'caution' ? 'amber' : 'sos'}>
                    Readiness: {result.assessment.readiness_status.replace(/_/g, ' ')}
                  </Badge>
                  <Badge tone="neutral">{result.route.dataSource === 'osrm_live' ? 'OSRM Live Route' : 'Fallback Estimate'}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="surface-raised p-3">
                    <span className="block text-[12px] text-[var(--ink-muted)]">Distance</span>
                    <strong className="text-[20px] tabular">{result.route.distanceKm} km</strong>
                  </div>
                  <div className="surface-raised p-3">
                    <span className="block text-[12px] text-[var(--ink-muted)]">Est. drive time</span>
                    <strong className="text-[20px] tabular">{Math.floor(result.route.estimatedDurationMin / 60)}h {result.route.estimatedDurationMin % 60}m</strong>
                  </div>
                </div>
                <div className="text-[13px] text-[var(--ink-secondary)]">
                  Weather: <strong>{result.weather.condition}</strong>
                  {result.weather.temperatureC !== null ? ` (${result.weather.temperatureC}°C)` : ''}
                </div>
              </Card>

              <Card className="flex flex-col gap-3">
                <h3 className="m-0 text-[15px] font-semibold">Risk factors & reasons</h3>
                {result.assessment.risk_factors.map((f) => (
                  <div key={f.category} className="surface-raised flex flex-col gap-0.5 p-3">
                    <div className="flex items-center justify-between">
                      <strong className="text-[13px]">{f.category}</strong>
                      <span className={`text-[12px] font-medium ${f.level === 'high' ? 'text-[var(--danger-ink)]' : f.level === 'moderate' ? 'text-[var(--accent-ink)]' : 'text-[var(--success-ink)]'}`}>
                        {f.level}
                      </span>
                    </div>
                    <span className="text-[12px] text-[var(--ink-secondary)]">{f.reason}</span>
                  </div>
                ))}
                <ul className="m-0 flex flex-col gap-1 pl-4 text-[13px] text-[var(--ink-secondary)]">
                  {result.assessment.preventive_actions.map((a) => <li key={a}>{a}</li>)}
                </ul>
              </Card>
            </>
          )}
        </div>
      </div>

      {result && result.suggested_stops.length > 0 && (
        <Card>
          <h2 className="m-0 mb-3 text-[16px] font-semibold">Directory stops (static open-data / demo seeds — live stall occupancy unverified)</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {result.suggested_stops.map((s) => (
              <div key={s.id} className="surface-raised flex flex-col gap-1 p-3.5">
                <strong className="text-[14px]">{s.name}</strong>
                <span className="text-[12px] text-[var(--ink-muted)]">{s.address}</span>
                {s.ev_connectors?.length > 0 && (
                  <span className="text-[12px] text-[var(--info-ink)]">{s.ev_connectors.join(', ')} — {s.charging_speed_kw} kW</span>
                )}
                <span className="text-[12px] text-[var(--ink-secondary)]">{s.facilities.join(', ')}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
