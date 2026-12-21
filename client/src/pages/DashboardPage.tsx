import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, BatteryCharging, MapPin, SquareCheck, Wrench } from 'lucide-react';
import { Badge, Button, Card, DialogModal } from '../components/ui/Common';
import { VehicleScene3D } from '../components/three/VehicleScene3D';
import { VehicleModelCombobox } from '../components/vehicle/VehicleModelCombobox';
import type { VehicleCatalogEntry } from '../data/vehicleCatalog';
import { OFFLINE_HELPLINES, useAppStore } from '../store/useAppStore';
import type { VehicleCategory } from '../types';

export function DashboardPage() {
  const navigate = useNavigate();
  const [quickSymptom, setQuickSymptom] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const {
    vehicles,
    selectedVehicleId,
    hasUserSelectedVehicle,
    selectVehicle,
    addVehicle,
    activeCategory,
    setActiveCategory,
    reminders,
    requests,
    diagnoses,
  } = useAppStore();

  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];
  const openReminders = reminders.filter((r) => r.status !== 'completed');

  const handleQuickAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    const q = quickSymptom.trim();
    navigate(q ? `/app/diagnose?q=${encodeURIComponent(q)}` : '/app/diagnose');
  };

  const handlePickCatalogModel = (entry: VehicleCatalogEntry) => {
    const existing = vehicles.find(
      (v) =>
        v.manufacturer.toLowerCase() === entry.manufacturer.toLowerCase() &&
        v.model.toLowerCase() === entry.model.toLowerCase(),
    );
    if (existing) {
      selectVehicle(existing.id);
    } else {
      addVehicle({
        category: entry.category,
        manufacturer: entry.manufacturer,
        model: entry.model,
        year: new Date().getFullYear(),
        fuel_type: entry.fuel_type,
        transmission: entry.transmission,
        ev_battery_kwh: entry.ev_battery_kwh ?? null,
        ev_connector_type: entry.ev_connector_type ?? null,
      });
    }
    setPickerOpen(false);
  };

  const handlePickCustomModel = (rawText: string, category: VehicleCategory) => {
    const parts = rawText.trim().split(/\s+/);
    const manufacturer = parts.length > 1 ? parts[0]! : 'Custom';
    const model = parts.length > 1 ? parts.slice(1).join(' ') : rawText.trim();
    addVehicle({
      category,
      manufacturer,
      model,
      year: new Date().getFullYear(),
      fuel_type: category === 'ev' ? 'electric' : category === 'bus' || category === 'truck' ? 'diesel' : 'petrol',
      transmission: category === 'ev' ? 'single_speed' : 'manual',
    });
    setPickerOpen(false);
  };

  return (
    <div className="flex flex-col gap-10">
      {/* Calm hero row — single prompt action, searchable vehicle selector, interactive 3D */}
      <section className="grid items-center gap-8 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <button
            type="button"
            onClick={() => setPickerOpen(true)}
            aria-haspopup="dialog"
            className="inline-flex min-h-[36px] w-fit items-center gap-2 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 text-[13px] font-medium text-[var(--ink-primary)] transition-colors hover:border-[var(--accent)]"
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{
                backgroundColor: hasUserSelectedVehicle
                  ? vehicle?.category === 'ev'
                    ? 'var(--info)'
                    : 'var(--accent)'
                  : 'var(--ink-muted)',
              }}
              aria-hidden="true"
            />
            <span>
              {hasUserSelectedVehicle && vehicle
                ? `${vehicle.manufacturer} ${vehicle.model}`
                : 'Select your vehicle'}
            </span>
            <ChevronDown size={14} className="text-[var(--ink-muted)]" aria-hidden="true" />
          </button>

          <h1 className="font-display m-0 text-[38px] font-medium leading-[1.08] text-[var(--ink-primary)] sm:text-[48px]">
            What’s happening with your vehicle?
          </h1>

          <form
            onSubmit={handleQuickAnalyze}
            className="flex min-h-[54px] items-center gap-2 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-card)] p-1.5 pl-4"
            style={{ boxShadow: 'var(--shadow-card)' }}
          >
            <input
              type="text"
              value={quickSymptom}
              onChange={(e) => setQuickSymptom(e.target.value)}
              placeholder="Describe a warning light, noise, or fault"
              aria-label="Describe a vehicle symptom"
              className="w-full border-0 bg-transparent text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
            />
            <Button type="submit" variant="primary" size="md" className="shrink-0">
              Analyze
            </Button>
          </form>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[14px]">
            <Link to="/app/journey" className="inline-flex min-h-[36px] items-center gap-1 font-medium text-[var(--ink-secondary)] no-underline hover:text-[var(--accent-ink)]">
              Plan a journey
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
            <Link to="/app/services" className="inline-flex min-h-[36px] items-center gap-1 font-medium text-[var(--ink-secondary)] no-underline hover:text-[var(--success-ink)]">
              Nearby services
              <ChevronRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="lg:col-span-7">
          <VehicleScene3D
            category={activeCategory}
            height={380}
            showHint={false}
            collapsibleNodes
            onSelectCategory={setActiveCategory}
            onNodeClick={(sub) => navigate(`/app/diagnose?category=${sub}`)}
          />
        </div>
      </section>

      {/* Core status cards (honest data — zero fake live telemetry) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="flex flex-col gap-1.5">
          <span className="text-[12px] text-[var(--ink-muted)]">Vehicle health log</span>
          <strong className="text-[17px] font-semibold">
            {openReminders.length > 0 ? `${openReminders.length} reminder open` : 'Up to date'}
          </strong>
          <Link to="/app/health" className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--accent-ink)] no-underline">
            View maintenance log <ChevronRight size={13} aria-hidden="true" />
          </Link>
        </Card>

        <Card className="flex flex-col gap-1.5">
          <span className="text-[12px] text-[var(--ink-muted)]">Journey readiness</span>
          <strong className="text-[17px] font-semibold">Route & weather check</strong>
          <Link to="/app/journey" className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--info-ink)] no-underline">
            Open planner <ChevronRight size={13} aria-hidden="true" />
          </Link>
        </Card>

        <Card className="flex flex-col gap-1.5">
          <span className="text-[12px] text-[var(--ink-muted)]">Nearby services</span>
          <strong className="text-[17px] font-semibold">Verified directory</strong>
          <Link to="/app/services" className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-[var(--success-ink)] no-underline">
            Open map & match <ChevronRight size={13} aria-hidden="true" />
          </Link>
        </Card>

        <Card className="flex flex-col gap-1.5">
          <span className="text-[12px] text-[var(--ink-muted)]">Official emergency lines</span>
          <strong className="text-[17px] font-semibold tabular">
            {OFFLINE_HELPLINES.unified} / {OFFLINE_HELPLINES.highway_helpline}
          </strong>
          <span className="text-[12px] text-[var(--ink-muted)]">Separate from RoadRescue dispatch</span>
        </Card>
      </section>

      {/* Quick domain grid */}
      <section className="grid gap-6 lg:grid-cols-12">
        <Card className="flex flex-col gap-4 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <h2 className="m-0 text-[16px] font-semibold">Recent assistance requests</h2>
            <Link to="/app/requests" className="text-[13px] font-medium text-[var(--accent-ink)] no-underline">Manage all</Link>
          </div>
          {requests.length === 0 ? (
            <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-sunken)] p-5 text-[14px] text-[var(--ink-secondary)]">
              No active assistance requests yet. Start with symptom diagnosis or create a direct booking when needed.
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="primary" onClick={() => navigate('/app/requests')}>New request</Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/app/parts')}>Browse spare parts</Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {requests.slice(0, 4).map((r) => (
                <Link key={r.id} to={`/app/requests/${r.id}`} className="flex items-center justify-between gap-3 py-3 text-[var(--ink-primary)] no-underline hover:text-[var(--accent-ink)]">
                  <div className="flex flex-col">
                    <span className="font-code text-[12px] text-[var(--accent-ink)]">{r.request_code}</span>
                    <span className="text-[14px]">{r.service_category} — {r.pickup_address}</span>
                  </div>
                  <Badge tone={r.is_emergency ? 'sos' : 'amber'}>{r.status.replace(/_/g, ' ')}</Badge>
                </Link>
              ))}
            </div>
          )}
        </Card>

        <Card className="flex flex-col gap-3 lg:col-span-5">
          <h2 className="m-0 text-[16px] font-semibold">Shortcuts</h2>
          <Link to="/app/diagnose" className="surface-raised flex items-center justify-between p-3.5 text-[14px] text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-hover)]">
            <span className="inline-flex items-center gap-2.5"><Wrench size={16} className="text-[var(--accent-ink)]" /> AI Symptom Diagnosis ({diagnoses.length})</span>
            <ChevronRight size={15} className="text-[var(--ink-muted)]" />
          </Link>
          <Link to="/app/charging" className="surface-raised flex items-center justify-between p-3.5 text-[14px] text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-hover)]">
            <span className="inline-flex items-center gap-2.5"><BatteryCharging size={16} className="text-[var(--info-ink)]" /> Fuel & EV Charging Stations</span>
            <ChevronRight size={15} className="text-[var(--ink-muted)]" />
          </Link>
          <Link to="/app/services" className="surface-raised flex items-center justify-between p-3.5 text-[14px] text-[var(--ink-primary)] no-underline hover:bg-[var(--bg-hover)]">
            <span className="inline-flex items-center gap-2.5"><MapPin size={16} className="text-[var(--success-ink)]" /> Nearby Map & Provider Match</span>
            <ChevronRight size={15} className="text-[var(--ink-muted)]" />
          </Link>
        </Card>
      </section>

      <DialogModal open={pickerOpen} title="Select your vehicle" onClose={() => setPickerOpen(false)}>
        <div className="flex flex-col gap-5">
          <VehicleModelCombobox
            autoFocus
            inlineList
            label="Search any company or model"
            onSelect={handlePickCatalogModel}
            onCustomSelect={handlePickCustomModel}
          />

          {vehicles.length > 0 && (
            <div className="flex flex-col gap-2 border-t border-[var(--border-subtle)] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[var(--ink-muted)]">Saved profiles</span>
                <Link
                  to="/app/vehicles"
                  onClick={() => setPickerOpen(false)}
                  className="text-[12px] font-medium text-[var(--accent-ink)] no-underline hover:underline"
                >
                  Manage garage
                </Link>
              </div>
              <div className="flex flex-col gap-1.5">
                {vehicles.map((v) => {
                  const isActive = hasUserSelectedVehicle && v.id === selectedVehicleId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        selectVehicle(v.id);
                        setPickerOpen(false);
                      }}
                      className={`flex min-h-[42px] items-center justify-between gap-2 rounded-[9px] border px-3 py-2 text-left text-[13px] transition-colors ${
                        isActive
                          ? 'border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--ink-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-raised)] text-[var(--ink-primary)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <span className="font-medium">
                        {v.manufacturer} {v.model}
                        {v.id.startsWith('veh_demo_') && (
                          <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-muted)]">(sample)</span>
                        )}
                      </span>
                      {isActive && <SquareCheck size={15} className="text-[var(--success-ink)]" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </DialogModal>
    </div>
  );
}
