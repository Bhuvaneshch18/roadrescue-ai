import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { Badge, Button, Card, ErrorBanner, inputCls } from '../components/ui/Common';
import { ServiceMap, type MapMarkerItem } from '../components/maps/ServiceMap';
import { loadProvidersAndPoisLive } from '../services/liveServices';
import { dbSaveServiceRequest } from '../services/dbSync';
import { useAppStore } from '../store/useAppStore';
import type { PoiItem, ProviderMatch, VehicleCategory } from '../types';

export function ServicesMapPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { activeCategory, vehicles, selectedVehicleId, createRequest, matchWeights } = useAppStore();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  const [vehicleCat, setVehicleCat] = useState<VehicleCategory>(vehicle?.category ?? activeCategory);
  const [serviceCat, setServiceCat] = useState(params.get('service') ?? 'mechanic');
  const [budget, setBudget] = useState<'budget' | 'standard' | 'premium'>('standard');
  const [poiFilter, setPoiFilter] = useState('all');
  const [coords, setCoords] = useState<[number, number]>([12.9716, 77.5946]);
  const [gpsLabel, setGpsLabel] = useState<string>('Bengaluru center (tap Use my GPS)');
  const [matches, setMatches] = useState<ProviderMatch[]>([]);
  const [pois, setPois] = useState<PoiItem[]>([]);
  const [dataSource, setDataSource] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await loadProvidersAndPoisLive({
        vehicleCategory: vehicleCat,
        serviceCategory: serviceCat,
        lat: coords[0],
        lng: coords[1],
        budget,
        poiFilter,
        weights: matchWeights,
      });
      setMatches(res.matches);
      setPois(res.pois);
      setDataSource(res.source);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load providers.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [vehicleCat, serviceCat, budget, poiFilter, coords[0], coords[1]]);

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGpsLabel('Geolocation unavailable in this browser.');
      return;
    }
    setGpsLabel('Locating…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords([pos.coords.latitude, pos.coords.longitude]);
        setGpsLabel(`Using GPS (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)})`);
      },
      () => {
        setGpsLabel('GPS denied — showing default corridor.');
      },
      { timeout: 6000 },
    );
  };

  const markers: MapMarkerItem[] = [
    ...matches.map((m) => ({
      id: m.provider.id,
      lat: m.provider.lat,
      lng: m.provider.lng,
      title: `${m.provider.business_name} (Score ${m.score})`,
      subtitle: `${m.distanceKm} km away · ${m.provider.price_tier} tier`,
      kind: (m.provider.provider_type === 'towing' ? 'towing' : 'provider') as MapMarkerItem['kind'],
    })),
    ...pois.map((p) => ({
      id: p.id,
      lat: p.lat,
      lng: p.lng,
      title: p.name,
      subtitle: p.address,
      kind: (['ev_charging', 'fuel', 'hospital', 'police', 'towing'].includes(p.category) ? p.category : 'provider') as MapMarkerItem['kind'],
    })),
  ];

  const bookProvider = (m: ProviderMatch) => {
    const req = createRequest({
      vehicle_label: vehicle ? `${vehicle.manufacturer} ${vehicle.model}` : vehicleCat,
      service_category: serviceCat,
      is_emergency: false,
      problem_description: `Matched booking request for ${serviceCat} (${vehicleCat}).`,
      pickup_address: gpsLabel,
      pickup_lat: coords[0],
      pickup_lng: coords[1],
      provider_id: m.provider.id,
      provider_name: m.provider.business_name,
    });
    void dbSaveServiceRequest(req, vehicle?.id);
    navigate(`/app/requests/${req.id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Nearby Services & Provider Matching</h1>
          <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
            Hard eligibility gates run first (verified, category, EV HV cert, radius), then score formula <span className="font-code text-[var(--accent-ink)]">S = 0.30E + 0.20D + 0.20A + 0.15T + 0.15R</span>.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={useMyLocation}>
            <MapPin size={14} aria-hidden="true" /> Use my GPS
          </Button>
          <Badge tone={dataSource === 'supabase_live' ? 'safe' : 'amber'}>
            {dataSource === 'supabase_live' ? 'Live Supabase directory' : 'Demo providers + live POIs'}
          </Badge>
        </div>
      </div>

      <Card className="grid gap-3 sm:grid-cols-4">
        <select className={inputCls} value={vehicleCat} onChange={(e) => setVehicleCat(e.target.value as VehicleCategory)} aria-label="Vehicle category">
          <option value="ev">EV</option>
          <option value="car">Car</option>
          <option value="two_wheeler">Two-wheeler</option>
          <option value="bus">Bus</option>
          <option value="truck">Truck</option>
        </select>
        <select className={inputCls} value={serviceCat} onChange={(e) => setServiceCat(e.target.value)} aria-label="Service category">
          <option value="mechanic">Mechanic / General</option>
          <option value="ev_specialist">EV Specialist</option>
          <option value="battery">Battery</option>
          <option value="towing">Flatbed Towing</option>
          <option value="tyre">Tyre / Puncture</option>
          <option value="accident">Accident Recovery</option>
        </select>
        <select className={inputCls} value={budget} onChange={(e) => setBudget(e.target.value as typeof budget)} aria-label="Budget preference">
          <option value="budget">Budget tier</option>
          <option value="standard">Standard tier</option>
          <option value="premium">Premium tier</option>
        </select>
        <select className={inputCls} value={poiFilter} onChange={(e) => setPoiFilter(e.target.value)} aria-label="Map overlay filter">
          <option value="all">All POIs (Fuel, EV, Hospital)</option>
          <option value="ev_charging">EV Chargers only</option>
          <option value="fuel">Fuel stations only</option>
          <option value="hospital">Hospitals only</option>
          <option value="towing">Towing yards</option>
        </select>
      </Card>

      <span className="text-[12px] text-[var(--ink-muted)]">{gpsLabel}</span>
      {error && <ErrorBanner title="Map loading error" message={error} />}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ServiceMap center={coords} markers={markers} height={500} />
        </div>

        <div className="flex flex-col gap-3 lg:col-span-5">
          <h2 className="m-0 text-[16px] font-semibold">
            {loading ? 'Matching providers…' : `Eligible ranked providers (${matches.length})`}
          </h2>
          {!loading && matches.length === 0 ? (
            <Card>
              <strong className="block text-[15px]">No eligible provider passed hard gates</strong>
              <p className="m-0 mt-1 text-[13px] text-[var(--ink-secondary)]">
                Try switching service category to Towing or widening compatibility. EV high-voltage faults require HV-certified shops.
              </p>
            </Card>
          ) : (
            matches.map((m) => (
              <Card key={m.provider.id} className="flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <strong className="text-[15px]">{m.provider.business_name}</strong>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone="safe">Verified</Badge>
                      {m.provider.ev_high_voltage_certified && <Badge tone="ev">EV HV Certified</Badge>}
                      {m.coldStartReliability && <Badge tone="neutral">Cold-start R=60</Badge>}
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="font-code text-[24px] font-medium leading-none text-[var(--accent-ink)]">{m.score}</span>
                    <span className="block text-[11px] text-[var(--ink-muted)]">/ 100</span>
                  </div>
                </div>

                <div className="grid grid-cols-5 gap-1.5 text-center text-[11px] tabular">
                  {(['E', 'D', 'A', 'T', 'R'] as const).map((k) => (
                    <div key={k} className="rounded-[6px] bg-[var(--bg-sunken)] py-1.5">
                      <span className="block text-[var(--ink-muted)]">{k}</span>
                      <strong className="text-[var(--ink-primary)]">{m.breakdown[k]}</strong>
                    </div>
                  ))}
                </div>

                <p className="m-0 text-[12px] text-[var(--ink-secondary)]">{m.reasons.join(' / ')}</p>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] text-[var(--ink-secondary)] tabular">
                    Base callout: <strong>{m.provider.base_callout_fee ? `₹${m.provider.base_callout_fee}` : 'On inspection'}</strong>
                  </span>
                  <Button variant="primary" size="sm" onClick={() => bookProvider(m)}>
                    Request service
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
