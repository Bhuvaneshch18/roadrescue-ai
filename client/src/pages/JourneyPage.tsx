import React, { useState } from 'react';
import { Badge, Button, Card, ErrorBanner, Field, inputCls } from '../components/ui/Common';
import { ServiceMap, type MapMarkerItem } from '../components/maps/ServiceMap';
import { planJourneyLive, type LiveJourneyResult } from '../services/liveServices';
import { useAppStore } from '../store/useAppStore';

const SUGGESTED_PLACES = [
  'Bengaluru, Karnataka',
  'Mysuru, Karnataka',
  'Hyderabad, Telangana',
  'Chennai, Tamil Nadu',
  'Hosur, Tamil Nadu',
  'Tumakuru, Karnataka',
  'Mumbai, Maharashtra',
  'Pune, Maharashtra',
  'New Delhi, India',
];

export function JourneyPage({ chargingFocus = false }: { chargingFocus?: boolean }) {
  const { vehicles, selectedVehicleId } = useAppStore();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  const [origin, setOrigin] = useState('Bengaluru, Karnataka');
  const [dest, setDest] = useState('Mysuru, Karnataka');
  const [travelDate, setTravelDate] = useState(new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LiveJourneyResult | null>(null);

  const plan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!origin.trim() || !dest.trim()) {
      setError('Enter both a starting point and a destination.');
      return;
    }
    setLoading(true);
    try {
      const data = await planJourneyLive({
        originQuery: origin.trim(),
        destQuery: dest.trim(),
        vehicleCategory: chargingFocus ? 'ev' : (vehicle?.category ?? 'ev'),
        evBatteryKwh: vehicle?.ev_battery_kwh ?? 45,
        mileageKm: vehicle?.mileage_km ?? null,
        chargingFocus,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to calculate route right now.');
    } finally {
      setLoading(false);
    }
  };

  const markers: MapMarkerItem[] = [
    ...(result
      ? [
          {
            id: 'origin-pin',
            lat: result.origin.lat,
            lng: result.origin.lng,
            title: `Start: ${result.origin.name}`,
            kind: 'pickup' as const,
          },
          {
            id: 'dest-pin',
            lat: result.destination.lat,
            lng: result.destination.lng,
            title: `Destination: ${result.destination.name}`,
            kind: 'provider' as const,
          },
        ]
      : []),
    ...(result?.suggested_stops ?? []).map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      title: p.name,
      subtitle: p.ev_connectors?.length ? `${p.ev_connectors.join(', ')} (${p.charging_speed_kw ?? '?'} kW)` : p.facilities.join(', '),
      kind: (p.category === 'ev_charging' ? 'ev_charging' : 'fuel') as MapMarkerItem['kind'],
    })),
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">
          {chargingFocus ? 'Fuel & EV Charging Stops' : 'Smart Journey Planner & Readiness'}
        </h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Enter any real city, town, or address for live OpenStreetMap geocoding, OSRM highway routing, Open-Meteo weather, and Supabase directory stops.
        </p>
      </div>

      <Card>
        <form onSubmit={plan} className="grid gap-4 sm:grid-cols-4 sm:items-end">
          <Field label="Starting point">
            <input
              list="rr-place-suggestions"
              className={inputCls}
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              placeholder="Any city or address"
              required
            />
          </Field>
          <Field label="Destination">
            <input
              list="rr-place-suggestions"
              className={inputCls}
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              placeholder="Any city or address"
              required
            />
          </Field>
          <Field label="Travel date">
            <input className={inputCls} type="date" value={travelDate} onChange={(e) => setTravelDate(e.target.value)} />
          </Field>
          <Button type="submit" variant="primary" size="md" disabled={loading}>
            {loading ? 'Planning…' : 'Assess journey'}
          </Button>
        </form>
        <datalist id="rr-place-suggestions">
          {SUGGESTED_PLACES.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
        {error && <div className="mt-4"><ErrorBanner title="Planner error" message={error} /></div>}
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ServiceMap
            center={result ? [result.origin.lat, result.origin.lng] : [12.9716, 77.5946]}
            zoom={result ? 8 : 6}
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
                Enter any starting point and destination above to fetch real driving distance, travel time, live weather conditions, and fuel / EV charging stops.
              </p>
            </Card>
          ) : (
            <>
              <Card className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge tone={result.assessment.readiness_status === 'ready' ? 'safe' : result.assessment.readiness_status === 'caution' ? 'amber' : 'sos'}>
                    Readiness: {result.assessment.readiness_status.replace(/_/g, ' ')}
                  </Badge>
                  <Badge tone="neutral">{result.route.dataSource === 'osrm_live' ? 'OSRM Live Route' : 'Road Estimate'}</Badge>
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
                  {result.weather.source === 'open_meteo_live' && ' (Open-Meteo live)'}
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
          <h2 className="m-0 mb-3 text-[16px] font-semibold">Directory stops from Supabase (live stall occupancy unverified)</h2>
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
