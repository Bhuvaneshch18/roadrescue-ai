import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PhoneCall, MapPin, ShieldAlert } from 'lucide-react';
import { Badge, Button, Card, ErrorBanner, Field, inputCls } from '../components/ui/Common';
import { VehicleScene3D } from '../components/three/VehicleScene3D';
import { dbSaveServiceRequest } from '../services/dbSync';
import { OFFLINE_HELPLINES, useAppStore } from '../store/useAppStore';

const EMERGENCY_TYPES = [
  { id: 'breakdown', label: 'Breakdown' },
  { id: 'accident', label: 'Accident assistance' },
  { id: 'towing', label: 'Flatbed towing' },
  { id: 'flat_tyre', label: 'Flat tyre' },
  { id: 'battery', label: 'Battery failure' },
  { id: 'fuel_shortage', label: 'Fuel shortage' },
  { id: 'lockout', label: 'Lockout' },
  { id: 'ev_charging', label: 'EV charging emergency' },
] as const;

export function SOSPage() {
  const navigate = useNavigate();
  const { vehicles, selectedVehicleId, activeCategory, createRequest } = useAppStore();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  const [emergencyType, setEmergencyType] = useState<typeof EMERGENCY_TYPES[number]['id']>('breakdown');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsStatus, setGpsStatus] = useState<string>('Location not yet requested.');
  const [description, setDescription] = useState('');
  const [multiRoles, setMultiRoles] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const requestGps = () => {
    setError(null);
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation unavailable. Enter landmark or highway milestone manually below.');
      return;
    }
    setGpsStatus('Requesting location permission…');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setGpsStatus(`Coordinates captured (${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}).`);
        if (!address.trim()) {
          setAddress(`GPS pin ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        }
      },
      () => {
        setGpsStatus('GPS permission denied — please enter your address, highway number, or kilometer marker manually.');
      },
      { timeout: 6000 }
    );
  };

  const toggleRole = (role: string) => {
    setMultiRoles((prev) => (prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]));
  };

  const handleDispatch = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!address.trim()) {
      setError('Provide your location or tap "Use current GPS" so responders can locate you.');
      return;
    }
    const created = createRequest({
      vehicle_label: vehicle ? `${vehicle.manufacturer} ${vehicle.model}` : activeCategory,
      service_category: emergencyType,
      is_emergency: true,
      emergency_type: emergencyType,
      problem_description: description.trim() || `Emergency ${emergencyType.replace(/_/g, ' ')} request.`,
      pickup_address: address.trim(),
      pickup_lat: coords?.lat ?? 12.9716,
      pickup_lng: coords?.lng ?? 77.5946,
      linked_roles: multiRoles,
    });
    void dbSaveServiceRequest(created, vehicle?.id);
    navigate(`/app/requests/${created.id}`);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12] text-[var(--ink-primary)]">Emergency SOS Dispatch</h1>
          <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
            RoadRescue AI coordinates roadside mechanics, towing, and spare parts. For injuries, fire, or crime, call official emergency services directly below.
          </p>
        </div>
        <Badge tone="sos">Offline-ready helplines</Badge>
      </div>

      {/* Official emergency services strip — clearly separated */}
      <div className="grid gap-3 sm:grid-cols-3">
        <a href={`tel:${OFFLINE_HELPLINES.unified}`} className="flex items-center justify-between rounded-[12px] border border-[var(--danger-border)] bg-[var(--danger-soft)] p-4 text-[var(--ink-primary)] no-underline hover:bg-[var(--danger-soft)]">
          <div>
            <span className="block text-[12px] text-[var(--ink-secondary)]">Official Unified Emergency</span>
            <strong className="text-[22px] tabular">Dial {OFFLINE_HELPLINES.unified}</strong>
          </div>
          <PhoneCall size={22} aria-hidden="true" />
        </a>
        <a href={`tel:${OFFLINE_HELPLINES.ambulance}`} className="surface-card flex items-center justify-between p-4 text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-raised)]">
          <div>
            <span className="block text-[12px] text-[var(--ink-muted)]">Ambulance (Official)</span>
            <strong className="text-[22px] tabular">Dial {OFFLINE_HELPLINES.ambulance}</strong>
          </div>
          <PhoneCall size={20} className="text-[var(--accent-ink)]" aria-hidden="true" />
        </a>
        <a href={`tel:${OFFLINE_HELPLINES.highway_helpline}`} className="surface-card flex items-center justify-between p-4 text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-raised)]">
          <div>
            <span className="block text-[12px] text-[var(--ink-muted)]">National Highway Helpline</span>
            <strong className="text-[22px] tabular">Dial {OFFLINE_HELPLINES.highway_helpline}</strong>
          </div>
          <PhoneCall size={20} className="text-[var(--info-ink)]" aria-hidden="true" />
        </a>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <form onSubmit={handleDispatch} className="flex flex-col gap-5">
            <div>
              <span className="mb-2 block text-[13px] font-medium text-[var(--ink-primary)]">Emergency category</span>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {EMERGENCY_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={emergencyType === t.id}
                    onClick={() => setEmergencyType(t.id)}
                    className={`min-h-[44px] rounded-[9px] border px-2.5 text-[13px] font-medium transition-colors ${
                      emergencyType === t.id
                        ? 'border-[var(--danger)] bg-[var(--danger)] text-[var(--ink-on-danger)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-raised)] text-[var(--ink-secondary)] hover:border-[var(--danger-border)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-medium text-[var(--ink-primary)]">Pickup location (manual fallback if GPS denied)</span>
                <Button type="button" variant="secondary" size="sm" onClick={requestGps}>
                  <MapPin size={14} aria-hidden="true" /> Use current GPS
                </Button>
              </div>
              <input
                className={inputCls}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Highway exit, milestone, street name, or landmark"
                required
              />
              <span className="text-[12px] text-[var(--ink-muted)]">{gpsStatus}</span>
            </div>

            <Field label="Short details (optional)">
              <textarea
                rows={2}
                className={inputCls}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Are hazard lights on? Any passengers needing shelter? Visible leak or smoke?"
              />
            </Field>

            <div>
              <span className="mb-2 block text-[13px] font-medium text-[var(--ink-primary)]">Coordinate additional support under same request (optional)</span>
              <div className="flex flex-wrap gap-2">
                {['mechanic', 'towing', 'spare_parts', 'ev_mobile_charge'].map((r) => (
                  <button
                    key={r}
                    type="button"
                    aria-pressed={multiRoles.includes(r)}
                    onClick={() => toggleRole(r)}
                    className={`min-h-[36px] rounded-[7px] border px-3 text-[12px] font-medium ${
                      multiRoles.includes(r)
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                        : 'border-[var(--border-strong)] bg-[var(--bg-sunken)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    + {r.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>

            {error && <ErrorBanner title="Cannot dispatch yet" message={error} />}

            <Button type="submit" variant="sos" size="lg">
              <ShieldAlert size={18} aria-hidden="true" />
              Create Emergency Assistance Request
            </Button>
          </form>
        </Card>

        <div className="flex flex-col gap-3 lg:col-span-5">
          <VehicleScene3D category={vehicle?.category ?? activeCategory} height={360} sosActive showNodes={false} />
          <p className="m-0 text-[12px] text-[var(--ink-muted)]">
            Exact GPS coordinates are shared with a service provider only after acceptance and with your location consent.
          </p>
        </div>
      </div>
    </div>
  );
}
