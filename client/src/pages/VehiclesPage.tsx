import React, { useState } from 'react';
import { Trash2, SquareCheck } from 'lucide-react';
import { Badge, Button, Card, Field, inputCls } from '../components/ui/Common';
import { VehicleScene3D } from '../components/three/VehicleScene3D';
import { VehicleModelCombobox } from '../components/vehicle/VehicleModelCombobox';
import type { VehicleCatalogEntry } from '../data/vehicleCatalog';
import { useAppStore } from '../store/useAppStore';
import type { VehicleCategory } from '../types';

export function VehiclesPage() {
  const { vehicles, selectedVehicleId, selectVehicle, addVehicle, deleteVehicle } = useAppStore();
  const [category, setCategory] = useState<VehicleCategory>('ev');
  const [manufacturer, setManufacturer] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2025');
  const [reg, setReg] = useState('');
  const [fuel, setFuel] = useState<'petrol' | 'diesel' | 'cng' | 'hybrid' | 'electric'>('electric');
  const [trans, setTrans] = useState<'manual' | 'automatic' | 'cvt' | 'single_speed' | 'amt'>('single_speed');
  const [mileage, setMileage] = useState('');
  const [batteryKwh, setBatteryKwh] = useState('45');
  const [connector, setConnector] = useState('CCS2');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const applyCatalogSelection = (entry: VehicleCatalogEntry) => {
    setCategory(entry.category);
    setManufacturer(entry.manufacturer);
    setModel(entry.model);
    setFuel(entry.fuel_type);
    setTrans(entry.transmission);
    if (entry.ev_battery_kwh) setBatteryKwh(String(entry.ev_battery_kwh));
    if (entry.ev_connector_type) setConnector(entry.ev_connector_type);
  };

  const applyCustomSelection = (rawText: string, cat: VehicleCategory) => {
    const parts = rawText.trim().split(/\s+/);
    setCategory(cat);
    setManufacturer(parts.length > 1 ? parts[0]! : '');
    setModel(parts.length > 1 ? parts.slice(1).join(' ') : rawText.trim());
    if (cat === 'ev') {
      setFuel('electric');
      setTrans('single_speed');
    }
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manufacturer.trim() || !model.trim()) return;
    addVehicle({
      category,
      manufacturer: manufacturer.trim(),
      model: model.trim(),
      year: Number(year) || 2025,
      registration_number: reg.trim() || null,
      fuel_type: fuel,
      transmission: trans,
      mileage_km: mileage ? Number(mileage) : null,
      ev_battery_kwh: category === 'ev' || fuel === 'electric' ? Number(batteryKwh) || null : null,
      ev_connector_type: category === 'ev' || fuel === 'electric' ? connector : null,
    });
    setManufacturer('');
    setModel('');
    setReg('');
    setMileage('');
    setSavedNotice('Vehicle saved and selected as active.');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Vehicle Garage</h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Manage multiple two-wheelers, cars, buses, trucks, and EVs. No OBD-II hardware or vehicle modifications needed.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-6">
          <Card>
            <h2 className="m-0 mb-4 text-[16px] font-semibold">Register a vehicle</h2>
            <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <VehicleModelCombobox
                  label="Select make & model (type to filter all brands)"
                  valueLabel={manufacturer && model ? `${manufacturer} ${model}` : ''}
                  onSelect={applyCatalogSelection}
                  onCustomSelect={applyCustomSelection}
                />
              </div>
              <Field label="Category">
                <select
                  className={inputCls}
                  value={category}
                  onChange={(e) => {
                    const next = e.target.value as VehicleCategory;
                    setCategory(next);
                    if (next === 'ev') { setFuel('electric'); setTrans('single_speed'); }
                    else if (fuel === 'electric') { setFuel('petrol'); setTrans('manual'); }
                  }}
                >
                  <option value="ev">Electric Vehicle (EV)</option>
                  <option value="car">Car / SUV</option>
                  <option value="two_wheeler">Two-wheeler</option>
                  <option value="bus">Bus</option>
                  <option value="truck">Truck / Commercial</option>
                </select>
              </Field>
              <Field label="Manufacturer">
                <input className={inputCls} value={manufacturer} onChange={(e) => setManufacturer(e.target.value)} placeholder="Tata / Hyundai / Royal Enfield" required />
              </Field>
              <Field label="Model">
                <input className={inputCls} value={model} onChange={(e) => setModel(e.target.value)} placeholder="Nexon EV / Creta / Activa" required />
              </Field>
              <Field label="Manufacturing year">
                <input className={inputCls} type="number" min={1970} max={2030} value={year} onChange={(e) => setYear(e.target.value)} required />
              </Field>
              <Field label="Registration (optional)">
                <input className={inputCls} value={reg} onChange={(e) => setReg(e.target.value)} placeholder="KA-01-AB-1234" />
              </Field>
              <Field label="Fuel type">
                <select className={inputCls} value={fuel} onChange={(e) => setFuel(e.target.value as typeof fuel)}>
                  <option value="electric">Electric</option>
                  <option value="petrol">Petrol</option>
                  <option value="diesel">Diesel</option>
                  <option value="cng">CNG</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </Field>
              <Field label="Transmission">
                <select className={inputCls} value={trans} onChange={(e) => setTrans(e.target.value as typeof trans)}>
                  <option value="single_speed">Single-speed (EV)</option>
                  <option value="manual">Manual</option>
                  <option value="automatic">Automatic</option>
                  <option value="amt">AMT</option>
                  <option value="cvt">CVT</option>
                </select>
              </Field>
              <Field label="Odometer km (optional)">
                <input className={inputCls} type="number" min={0} value={mileage} onChange={(e) => setMileage(e.target.value)} placeholder="14200" />
              </Field>

              {(category === 'ev' || fuel === 'electric') && (
                <>
                  <Field label="Battery capacity (kWh)">
                    <input className={inputCls} type="number" min={1} step="0.5" value={batteryKwh} onChange={(e) => setBatteryKwh(e.target.value)} />
                  </Field>
                  <Field label="Connector type">
                    <select className={inputCls} value={connector} onChange={(e) => setConnector(e.target.value)}>
                      <option value="CCS2">CCS2 (DC Fast)</option>
                      <option value="Type 2">Type 2 (AC)</option>
                      <option value="GB/T">GB/T</option>
                      <option value="CHAdeMO">CHAdeMO</option>
                    </select>
                  </Field>
                </>
              )}

              <div className="sm:col-span-2">
                <Button type="submit" variant="primary" className="w-full">Save vehicle profile</Button>
                {savedNotice && <p className="mt-2 text-[13px] text-[var(--success-ink)]">{savedNotice}</p>}
              </div>
            </form>
          </Card>

          <div className="flex flex-col gap-3">
            <h2 className="m-0 text-[16px] font-semibold">Saved profiles ({vehicles.length})</h2>
            {vehicles.map((v) => {
              const selected = v.id === selectedVehicleId;
              return (
                <div key={v.id} className={`surface-card flex items-center justify-between gap-4 p-4 ${selected ? 'border-[var(--accent-border)]' : ''}`}>
                  <div className="flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <strong className="text-[15px]">{v.manufacturer} {v.model}</strong>
                      <Badge tone={v.category === 'ev' ? 'ev' : 'amber'}>{v.category.replace('_', ' ')}</Badge>
                    </div>
                    <span className="text-[13px] text-[var(--ink-secondary)] tabular">
                      {v.year} / {v.fuel_type}{v.mileage_km ? ` / ${v.mileage_km.toLocaleString()} km` : ''}{v.ev_connector_type ? ` / ${v.ev_connector_type}` : ''}
                    </span>
                    {v.registration_number && <span className="font-code text-[12px] text-[var(--ink-muted)]">{v.registration_number}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant={selected ? 'secondary' : 'ghost'} size="sm" onClick={() => selectVehicle(v.id)}>
                      {selected ? <><SquareCheck size={14} className="text-[var(--success-ink)]" /> Active</> : 'Select'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => deleteVehicle(v.id)}
                      aria-label={`Remove ${v.manufacturer} ${v.model}`}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-ink)]"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="sticky top-24 flex flex-col gap-3">
            <VehicleScene3D category={category} height={420} onSelectCategory={setCategory} />
            <p className="m-0 text-[12px] text-[var(--ink-muted)]">
              Interactive 3D chassis updates automatically as you switch vehicle category above.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
