import { supabase } from './supabase';
import type {
  DiagnosisReport,
  EmergencyContact,
  HealthRecord,
  InsurancePolicy,
  LocalServiceRequest,
  MaintenanceReminder,
  PartOrder,
  Vehicle,
} from '../types';

export async function getAuthedUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export async function dbSaveVehicle(v: Omit<Vehicle, 'id'>): Promise<Vehicle | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from('vehicles')
    .insert({
      owner_id: userId,
      category: v.category,
      manufacturer: v.manufacturer,
      model: v.model,
      year: v.year,
      registration_number: v.registration_number ?? null,
      fuel_type: v.fuel_type,
      transmission: v.transmission,
      mileage_km: v.mileage_km ?? null,
      ev_battery_kwh: v.ev_battery_kwh ?? null,
      ev_connector_type: v.ev_connector_type ?? null,
      tyre_brand: v.tyre_brand ?? null,
      tyre_replaced_date: v.tyre_replaced_date ?? null,
      battery_replaced_date: v.battery_replaced_date ?? null,
      is_primary: Boolean(v.is_primary),
    })
    .select()
    .single();
  if (error || !data) throw new Error(error?.message ?? 'Failed to save vehicle.');
  return data as Vehicle;
}

export async function dbDeleteVehicle(id: string): Promise<void> {
  if (!supabase) return;
  const userId = await getAuthedUserId();
  if (!userId || !id.includes('-')) return;
  const { error } = await supabase.from('vehicles').delete().eq('id', id).eq('owner_id', userId);
  if (error) throw new Error(error.message);
}

export async function dbFetchVehicles(): Promise<Vehicle[] | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from('vehicles')
    .select('*')
    .eq('owner_id', userId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Vehicle[];
}

export async function dbSaveHealthRecord(r: Omit<HealthRecord, 'id'>): Promise<HealthRecord | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId || !r.vehicle_id.includes('-')) return null;
  const { data, error } = await supabase
    .from('vehicle_health_records')
    .insert({
      owner_id: userId,
      vehicle_id: r.vehicle_id,
      record_type: r.record_type,
      title: r.title,
      notes: r.notes ?? '',
      odometer_km: r.odometer_km ?? null,
      recorded_at: r.recorded_at,
      next_due_date: r.next_due_date ?? null,
      cost_amount: r.cost_amount ?? null,
      provider_name: r.provider_name ?? null,
      warranty_until: r.warranty_until ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as HealthRecord;
}

export async function dbSaveReminder(r: Omit<MaintenanceReminder, 'id'>): Promise<MaintenanceReminder | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId || !r.vehicle_id.includes('-')) return null;
  const { data, error } = await supabase
    .from('maintenance_reminders')
    .insert({
      owner_id: userId,
      vehicle_id: r.vehicle_id,
      title: r.title,
      due_date: r.due_date ?? null,
      due_km: r.due_km ?? null,
      status: r.status,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as MaintenanceReminder;
}

export async function dbToggleReminder(id: string, status: 'upcoming' | 'completed'): Promise<void> {
  if (!supabase || !id.includes('-')) return;
  const userId = await getAuthedUserId();
  if (!userId) return;
  await supabase.from('maintenance_reminders').update({ status }).eq('id', id).eq('owner_id', userId);
}

export async function dbSaveInsurance(p: Omit<InsurancePolicy, 'id'>): Promise<InsurancePolicy | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId || !p.vehicle_id.includes('-')) return null;
  const { data, error } = await supabase
    .from('insurance_policies')
    .insert({
      owner_id: userId,
      vehicle_id: p.vehicle_id,
      insurer_name: p.insurer_name,
      policy_number: p.policy_number,
      coverage_type: p.coverage_type,
      valid_from: p.valid_from,
      valid_until: p.valid_until,
      helpline_phone: p.helpline_phone ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as InsurancePolicy;
}

export async function dbSaveEmergencyContact(c: Omit<EmergencyContact, 'id'>): Promise<EmergencyContact | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from('emergency_contacts')
    .insert({
      user_id: userId,
      name: c.name,
      phone: c.phone,
      relationship: c.relationship,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as EmergencyContact;
}

export async function dbDeleteEmergencyContact(id: string): Promise<void> {
  if (!supabase || !id.includes('-')) return;
  const userId = await getAuthedUserId();
  if (!userId) return;
  await supabase.from('emergency_contacts').delete().eq('id', id).eq('user_id', userId);
}

export async function dbSaveAddress(a: { label: string; address: string }): Promise<{ id: string; label: string; address: string } | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from('saved_addresses')
    .insert({
      user_id: userId,
      label: a.label,
      address_line: a.address,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return { id: data.id, label: data.label, address: data.address_line };
}

export async function dbSaveDiagnosis(d: DiagnosisReport): Promise<void> {
  if (!supabase) return;
  const userId = await getAuthedUserId();
  if (!userId) return;
  await supabase.from('diagnosis_reports').insert({
    user_id: userId,
    vehicle_id: d.vehicle_id && d.vehicle_id.includes('-') ? d.vehicle_id : null,
    input_mode: d.input_mode,
    symptom_text: d.symptom_text,
    source_engine: d.source_engine,
    possible_causes: d.possible_causes,
    severity: d.severity,
    explanation: d.explanation,
    safety_precautions: d.safety_precautions,
    do_not_drive: d.do_not_drive,
    recommended_service_category: d.recommended_service_category,
    potential_spare_parts: d.potential_spare_parts,
    inspection_recommended: d.inspection_recommended,
    disclaimer: d.disclaimer,
  });
}

export async function dbSaveServiceRequest(req: LocalServiceRequest, vehicleId?: string | null): Promise<string | null> {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId) return null;
  const { data, error } = await supabase
    .from('service_requests')
    .insert({
      request_code: req.request_code,
      idempotency_key: crypto.randomUUID(),
      driver_id: userId,
      vehicle_id: vehicleId && vehicleId.includes('-') ? vehicleId : null,
      is_emergency: req.is_emergency,
      emergency_type: req.emergency_type ?? null,
      service_category: req.service_category,
      problem_description: req.problem_description,
      pickup_lat: req.pickup_lat,
      pickup_lng: req.pickup_lng,
      pickup_address: req.pickup_address,
      location_consent: true,
      status: 'REQUESTED',
    })
    .select('id')
    .single();
  if (error) return null;
  return data.id;
}

export async function dbSavePartOrder(o: PartOrder, partId: string): Promise<void> {
  if (!supabase) return;
  const userId = await getAuthedUserId();
  if (!userId || !partId.includes('-')) return;
  await supabase.from('part_orders').insert({
    order_code: o.order_code,
    buyer_id: userId,
    part_id: partId,
    quantity: o.quantity,
    unit_price: o.total_amount / Math.max(o.quantity, 1),
    total_amount: o.total_amount,
    order_type: o.order_type,
    delivery_status: o.delivery_status,
  });
}

export async function dbRequestAccountDeletion(): Promise<boolean> {
  if (!supabase) return false;
  const userId = await getAuthedUserId();
  if (!userId) return false;
  const { error } = await supabase
    .from('profiles')
    .update({ account_deletion_requested_at: new Date().toISOString() })
    .eq('id', userId);
  return !error;
}

export async function dbSaveReview(params: {
  requestId: string;
  providerId?: string;
  rating: number;
  comment?: string;
}): Promise<boolean> {
  if (!supabase || !params.requestId.includes('-') || !params.providerId?.includes('-')) return false;
  const userId = await getAuthedUserId();
  if (!userId) return false;
  const { error } = await supabase.from('reviews').insert({
    request_id: params.requestId,
    driver_id: userId,
    provider_id: params.providerId,
    rating: params.rating,
    comment: params.comment ?? '',
  });
  return !error;
}

export async function dbFetchAllUserRecords() {
  if (!supabase) return null;
  const userId = await getAuthedUserId();
  if (!userId) return null;
  const [veh, hlth, rem, ins, ec, addr, diag] = await Promise.all([
    supabase.from('vehicles').select('*').eq('owner_id', userId).order('created_at', { ascending: false }),
    supabase.from('vehicle_health_records').select('*').eq('owner_id', userId).order('recorded_at', { ascending: false }),
    supabase.from('maintenance_reminders').select('*').eq('owner_id', userId).order('created_at', { ascending: false }),
    supabase.from('insurance_policies').select('*').eq('owner_id', userId).order('created_at', { ascending: false }),
    supabase.from('emergency_contacts').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('saved_addresses').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
    supabase.from('diagnosis_reports').select('*').eq('user_id', userId).order('created_at', { ascending: false }),
  ]);
  return {
    vehicles: (veh.data ?? []) as Vehicle[],
    healthRecords: (hlth.data ?? []) as HealthRecord[],
    reminders: (rem.data ?? []) as MaintenanceReminder[],
    insurancePolicies: (ins.data ?? []) as InsurancePolicy[],
    emergencyContacts: (ec.data ?? []) as EmergencyContact[],
    savedAddresses: (addr.data ?? []).map((a) => ({ id: a.id, label: a.label, address: a.address_line })),
    diagnoses: (diag.data ?? []) as DiagnosisReport[],
  };
}
