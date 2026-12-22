import React, { useEffect, useMemo, useState } from 'react';
import { Trash2, SquareCheck } from 'lucide-react';
import { Badge, Button, Card, Field, inputCls } from '../components/ui/Common';
import { SearchableCombo, type ComboOption } from '../components/ui/SearchableCombo';
import { VehicleScene3D } from '../components/three/VehicleScene3D';
import {
  fetchMakesForCategory,
  fetchModelsForBrand,
  getAllCatalogModels,
  type MakeEntry,
} from '../services/vehicleCatalog';
import { dbDeleteVehicle, dbSaveVehicle } from '../services/dbSync';
import { useAppStore } from '../store/useAppStore';
import type { VehicleCategory } from '../types';

export function VehiclesPage() {
  const {
    vehicles,
    selectedVehicleId,
    selectVehicle,
    addVehicle,
    deleteVehicle,
    loadSampleVehicles,
  } = useAppStore();

  const [category, setCategory] = useState<VehicleCategory>('car');
  const [manufacturer, setManufacturer] = useState('');
  const [selectedMakeId, setSelectedMakeId] = useState<number | undefined>(undefined);
  const [model, setModel] = useState('');
  const [year, setYear] = useState('2025');
  const [reg, setReg] = useState('');
  const [fuel, setFuel] = useState<'petrol' | 'diesel' | 'cng' | 'hybrid' | 'electric'>('petrol');
  const [trans, setTrans] = useState<'manual' | 'automatic' | 'cvt' | 'single_speed' | 'amt'>('manual');
  const [mileage, setMileage] = useState('');
  const [batteryKwh, setBatteryKwh] = useState('45');
  const [connector, setConnector] = useState('CCS2');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const [makes, setMakes] = useState<MakeEntry[]>([]);
  const [makesLoading, setMakesLoading] = useState(false);
  const [makesSource, setMakesSource] = useState<'nhtsa_and_catalog' | 'catalog_fallback'>('catalog_fallback');

  const [brandModels, setBrandModels] = useState<string[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsSource, setModelsSource] = useState<'nhtsa_and_catalog' | 'catalog_fallback'>('catalog_fallback');

  // Load brands from NHTSA vPIC + India/Global catalog whenever vehicle category changes
  useEffect(() => {
    const controller = new AbortController();
    setMakesLoading(true);
    fetchMakesForCategory(category, controller.signal)
      .then((res) => {
        setMakes(res.items);
        setMakesSource(res.source);
      })
      .catch(() => {
        // Ignore aborted requests
      })
      .finally(() => {
        if (!controller.signal.aborted) setMakesLoading(false);
      });
    return () => controller.abort();
  }, [category]);

  // Load all models for the chosen manufacturer live from NHTSA vPIC + supplemental catalog
  useEffect(() => {
    const trimmed = manufacturer.trim();
    if (!trimmed) {
      setBrandModels([]);
      setModelsLoading(false);
      return;
    }

    const match = makes.find((m) => m.name.toLowerCase() === trimmed.toLowerCase());
    const controller = new AbortController();
    setModelsLoading(true);
    fetchModelsForBrand(category, trimmed, selectedMakeId ?? match?.makeId, controller.signal)
      .then((res) => {
        setBrandModels(res.items);
        setModelsSource(res.source);
      })
      .catch(() => {
        // Ignore aborted requests
      })
      .finally(() => {
        if (!controller.signal.aborted) setModelsLoading(false);
      });
    return () => controller.abort();
  }, [category, manufacturer, selectedMakeId, makes]);

  const makeOptions: ComboOption[] = useMemo(
    () =>
      makes.map((m) => ({
        value: m.name,
        label: m.name,
        meta: m.source === 'nhtsa' ? 'NHTSA' : m.source === 'both' ? 'Live + India' : 'Catalog',
      })),
    [makes],
  );

  // When a brand is picked, filter that brand's full NHTSA + catalog model list.
  // When no brand is picked yet, let the user type ANY model across every brand and auto-fill its manufacturer.
  const modelOptions: ComboOption[] = useMemo(() => {
    if (manufacturer.trim()) {
      return brandModels.map((name) => ({ value: name, label: name }));
    }
    return getAllCatalogModels(category).map((entry) => ({
      value: entry.model,
      label: entry.model,
      meta: entry.make,
    }));
  }, [category, manufacturer, brandModels]);

  const handleCategoryChange = (next: VehicleCategory) => {
    setCategory(next);
    setManufacturer('');
    setSelectedMakeId(undefined);
    setModel('');
    if (next === 'ev') {
      setFuel('electric');
      setTrans('single_speed');
    } else if (fuel === 'electric') {
      setFuel('petrol');
      setTrans('manual');
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manufacturer.trim() || !model.trim()) return;
    const payload = {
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
    };
    try {
      const dbCreated = await dbSaveVehicle(payload);
      if (dbCreated) {
        useAppStore.setState((s) => ({
          vehicles: [dbCreated, ...s.vehicles.filter((x) => x.id !== dbCreated.id)],
          selectedVehicleId: dbCreated.id,
          activeCategory: dbCreated.category,
        }));
        setSavedNotice('Vehicle saved to your Supabase account and selected as active.');
      } else {
        addVehicle(payload);
        setSavedNotice('Vehicle saved locally. Sign in to sync across devices.');
      }
    } catch (err) {
      setSavedNotice(err instanceof Error ? err.message : 'Could not save vehicle.');
      return;
    }
    setManufacturer('');
    setSelectedMakeId(undefined);
    setModel('');
    setReg('');
    setMileage('');
    setTimeout(() => setSavedNotice(null), 3500);
  };

  const catalogHint = makesLoading
    ? 'Loading brands from NHTSA vPIC…'
    : makesSource === 'nhtsa_and_catalog'
      ? `${makes.length} brands (NHTSA vPIC live + India/global catalog)`
      : `${makes.length} brands (offline catalog fallback)`;

  const modelHint = manufacturer.trim()
    ? modelsLoading
      ? `Loading ${manufacturer} models…`
      : `${brandModels.length} models found${modelsSource === 'nhtsa_and_catalog' ? ' (live NHTSA + catalog)' : ' (catalog)'}`
    : 'Type any model name directly to auto-select its brand, or choose a brand first.';

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Vehicle Garage</h1>
        <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
          Choose your exact vehicle from live NHTSA vPIC makes and models plus our India/global catalog. No OBD-II hardware needed.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-6">
          <Card>
            <h2 className="m-0 mb-4 text-[16px] font-semibold">Select or register a vehicle</h2>
            <form onSubmit={handleAdd} className="grid gap-4 sm:grid-cols-2">
              <Field label="Category">
                <select
                  className={inputCls}
                  value={category}
                  onChange={(e) => handleCategoryChange(e.target.value as VehicleCategory)}
                >
                  <option value="car">Car / SUV</option>
                  <option value="ev">Electric Vehicle (EV)</option>
                  <option value="two_wheeler">Two-wheeler</option>
                  <option value="bus">Bus</option>
                  <option value="truck">Truck / Commercial</option>
                </select>
              </Field>

              <Field label="Manufacturing year">
                <input className={inputCls} type="number" min={1970} max={2030} value={year} onChange={(e) => setYear(e.target.value)} required />
              </Field>

              <SearchableCombo
                label="Manufacturer / brand"
                hint={catalogHint}
                value={manufacturer}
                options={makeOptions}
                loading={makesLoading}
                required
                placeholder="Type to filter (e.g. Tata, Honda, Tesla)"
                onChange={(val) => {
                  setManufacturer(val);
                  const found = makes.find((m) => m.name.toLowerCase() === val.trim().toLowerCase());
                  setSelectedMakeId(found?.makeId);
                  if (!found) setModel('');
                }}
                onSelectOption={(opt) => {
                  const found = makes.find((m) => m.name === opt.value);
                  setSelectedMakeId(found?.makeId);
                  setModel('');
                }}
              />

              <SearchableCombo
                label="Vehicle model"
                hint={modelHint}
                value={model}
                options={modelOptions}
                loading={modelsLoading}
                required
                placeholder={manufacturer.trim() ? `Filter ${manufacturer} models` : 'Type any model (e.g. Civic, Nexon)'}
                onChange={setModel}
                onSelectOption={(opt) => {
                  if (!manufacturer.trim() && opt.meta) {
                    setManufacturer(opt.meta);
                    const found = makes.find((m) => m.name.toLowerCase() === opt.meta?.toLowerCase());
                    setSelectedMakeId(found?.makeId);
                  }
                }}
              />

              <Field label="Registration (optional)">
                <input className={inputCls} value={reg} onChange={(e) => setReg(e.target.value)} placeholder="KA-01-AB-1234" />
              </Field>

              <Field label="Fuel type">
                <select className={inputCls} value={fuel} onChange={(e) => setFuel(e.target.value as typeof fuel)}>
                  <option value="petrol">Petrol</option>
                  <option value="diesel">Diesel</option>
                  <option value="electric">Electric</option>
                  <option value="cng">CNG</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </Field>

              <Field label="Transmission">
                <select className={inputCls} value={trans} onChange={(e) => setTrans(e.target.value as typeof trans)}>
                  <option value="manual">Manual</option>
                  <option value="automatic">Automatic</option>
                  <option value="single_speed">Single-speed (EV)</option>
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
            {vehicles.length === 0 ? (
              <Card className="flex flex-col items-start gap-3">
                <p className="m-0 text-[14px] text-[var(--ink-secondary)]">
                  No vehicle selected yet. Pick your manufacturer and model above to tailor diagnosis, charging connectors, and provider matching.
                </p>
                <Button type="button" variant="secondary" size="sm" onClick={loadSampleVehicles}>
                  Load sample EV & bike (demo)
                </Button>
              </Card>
            ) : (
              vehicles.map((v) => {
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
                        onClick={() => {
                          deleteVehicle(v.id);
                          void dbDeleteVehicle(v.id);
                        }}
                        aria-label={`Remove ${v.manufacturer} ${v.model}`}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] text-[var(--ink-muted)] hover:bg-[var(--danger-soft)] hover:text-[var(--danger-ink)]"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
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
