import React, { useState } from 'react';
import { SquareCheck, Circle } from 'lucide-react';
import { Badge, Button, Card, Field, inputCls } from '../components/ui/Common';
import { dbSaveHealthRecord, dbSaveReminder, dbToggleReminder } from '../services/dbSync';
import { useAppStore } from '../store/useAppStore';

export function VehicleHealthPage() {
  const { vehicles, selectedVehicleId, healthRecords, reminders, addHealthRecord, addReminder, toggleReminderStatus } = useAppStore();
  const vehicle = vehicles.find((v) => v.id === selectedVehicleId) ?? vehicles[0];

  const [title, setTitle] = useState('');
  const [recordType, setRecordType] = useState<'maintenance' | 'repair' | 'tyre' | 'battery' | 'inspection' | 'document'>('maintenance');
  const [odometer, setOdometer] = useState('');
  const [notes, setNotes] = useState('');
  const [remTitle, setRemTitle] = useState('');
  const [remDate, setRemDate] = useState('2027-03-01');

  const vehRecords = healthRecords.filter((r) => !vehicle || r.vehicle_id === vehicle.id);
  const vehReminders = reminders.filter((r) => !vehicle || r.vehicle_id === vehicle.id);

  const submitLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle || !title.trim()) return;
    const payload = {
      vehicle_id: vehicle.id,
      record_type: recordType,
      title: title.trim(),
      odometer_km: odometer ? Number(odometer) : null,
      notes: notes.trim(),
      recorded_at: new Date().toISOString().slice(0, 10),
    };
    const dbSaved = await dbSaveHealthRecord(payload).catch(() => null);
    if (dbSaved) {
      useAppStore.setState((s) => ({ healthRecords: [dbSaved, ...s.healthRecords] }));
    } else {
      addHealthRecord(payload);
    }
    setTitle('');
    setOdometer('');
    setNotes('');
  };

  const submitReminder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!vehicle || !remTitle.trim()) return;
    const payload = {
      vehicle_id: vehicle.id,
      title: remTitle.trim(),
      due_date: remDate,
      status: 'upcoming' as const,
    };
    const dbSaved = await dbSaveReminder(payload).catch(() => null);
    if (dbSaved) {
      useAppStore.setState((s) => ({ reminders: [dbSaved, ...s.reminders] }));
    } else {
      addReminder(payload);
    }
    setRemTitle('');
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display m-0 text-[34px] font-medium leading-[1.12]">Vehicle Health Dashboard</h1>
          <p className="m-0 mt-1 text-[14px] text-[var(--ink-secondary)]">
            Software-only maintenance timeline. Shows only user-reported records and completed service jobs — zero fake live OBD-II sensor readings.
          </p>
        </div>
        <Badge tone="neutral">No live sensors connected</Badge>
      </div>

      {vehicle && (
        <Card className="grid gap-4 sm:grid-cols-4">
          <div><span className="block text-[12px] text-[var(--ink-muted)]">Vehicle</span><strong className="text-[15px]">{vehicle.manufacturer} {vehicle.model}</strong></div>
          <div><span className="block text-[12px] text-[var(--ink-muted)]">Reported odometer</span><strong className="text-[15px] tabular">{vehicle.mileage_km ? `${vehicle.mileage_km.toLocaleString()} km` : 'Not supplied'}</strong></div>
          <div><span className="block text-[12px] text-[var(--ink-muted)]">Tyre date</span><strong className="text-[15px] tabular">{vehicle.tyre_replaced_date ?? 'Not supplied'}</strong></div>
          <div><span className="block text-[12px] text-[var(--ink-muted)]">Battery date</span><strong className="text-[15px] tabular">{vehicle.battery_replaced_date ?? 'Not supplied'}</strong></div>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-7">
          <Card>
            <h2 className="m-0 mb-3 text-[16px] font-semibold">Add maintenance / repair record</h2>
            <form onSubmit={submitLog} className="grid gap-3 sm:grid-cols-2">
              <Field label="Title"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Front brake pad replacement" required /></Field>
              <Field label="Record type">
                <select className={inputCls} value={recordType} onChange={(e) => setRecordType(e.target.value as typeof recordType)}>
                  <option value="maintenance">Maintenance</option>
                  <option value="repair">Repair</option>
                  <option value="tyre">Tyre</option>
                  <option value="battery">Battery</option>
                  <option value="inspection">Inspection</option>
                  <option value="document">Document</option>
                </select>
              </Field>
              <Field label="Odometer km (optional)"><input className={inputCls} type="number" min={0} value={odometer} onChange={(e) => setOdometer(e.target.value)} placeholder="14500" /></Field>
              <Field label="Notes (optional)"><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Workshop receipt reference" /></Field>
              <div className="sm:col-span-2"><Button type="submit" variant="primary">Add record</Button></div>
            </form>
          </Card>

          <Card>
            <h2 className="m-0 mb-3 text-[16px] font-semibold">Maintenance timeline</h2>
            <div className="flex flex-col divide-y divide-[var(--border-subtle)]">
              {vehRecords.map((r) => (
                <div key={r.id} className="flex flex-col gap-1 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-[14px]">{r.title}</strong>
                    <Badge tone="amber">{r.record_type}</Badge>
                  </div>
                  <span className="text-[12px] text-[var(--ink-muted)] tabular">
                    {r.recorded_at}{r.odometer_km ? ` / ${r.odometer_km.toLocaleString()} km` : ''}{r.warranty_until ? ` / Warranty until ${r.warranty_until}` : ''}
                  </span>
                  {r.notes && <span className="text-[13px] text-[var(--ink-secondary)]">{r.notes}</span>}
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-5 lg:col-span-5">
          <Card>
            <h2 className="m-0 mb-3 text-[16px] font-semibold">Service reminders</h2>
            <form onSubmit={submitReminder} className="mb-4 flex flex-col gap-2">
              <input className={inputCls} value={remTitle} onChange={(e) => setRemTitle(e.target.value)} placeholder="Reminder (e.g., Coolant flush)" required />
              <div className="flex gap-2">
                <input className={inputCls} type="date" value={remDate} onChange={(e) => setRemDate(e.target.value)} />
                <Button type="submit" variant="secondary" className="shrink-0">Add</Button>
              </div>
            </form>
            <div className="flex flex-col gap-2">
              {vehReminders.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    const nextStatus = r.status === 'completed' ? 'upcoming' : 'completed';
                    toggleReminderStatus(r.id);
                    void dbToggleReminder(r.id, nextStatus);
                  }}
                  className="surface-raised flex items-center justify-between gap-2 p-3 text-left text-[13px] hover:bg-[var(--bg-hover)]"
                >
                  <span className="inline-flex items-center gap-2">
                    {r.status === 'completed'
                      ? <SquareCheck size={16} className="text-[var(--success-ink)]" />
                      : <Circle size={16} className="text-[var(--ink-muted)]" />}
                    <span className={r.status === 'completed' ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink-primary)]'}>{r.title}</span>
                  </span>
                  <span className="text-[12px] text-[var(--ink-muted)] tabular">{r.due_date}</span>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
