export type VehicleCategory = 'two_wheeler' | 'car' | 'bus' | 'truck' | 'ev';
export type UserRole = 'driver' | 'provider' | 'parts_business' | 'admin';

export interface Vehicle {
  id: string;
  category: VehicleCategory;
  manufacturer: string;
  model: string;
  year: number;
  registration_number?: string | null;
  fuel_type: 'petrol' | 'diesel' | 'cng' | 'hybrid' | 'electric';
  transmission: 'manual' | 'automatic' | 'cvt' | 'single_speed' | 'amt';
  mileage_km?: number | null;
  ev_battery_kwh?: number | null;
  ev_connector_type?: string | null;
  tyre_brand?: string | null;
  tyre_replaced_date?: string | null;
  battery_replaced_date?: string | null;
  is_primary?: boolean;
}

export interface HealthRecord {
  id: string;
  vehicle_id: string;
  record_type: 'maintenance' | 'repair' | 'tyre' | 'battery' | 'inspection' | 'document';
  title: string;
  notes?: string;
  odometer_km?: number | null;
  recorded_at: string;
  next_due_date?: string | null;
  cost_amount?: number | null;
  provider_name?: string;
  warranty_until?: string | null;
}

export interface MaintenanceReminder {
  id: string;
  vehicle_id: string;
  title: string;
  due_date?: string | null;
  due_km?: number | null;
  status: 'upcoming' | 'overdue' | 'completed' | 'dismissed';
}

export interface InsurancePolicy {
  id: string;
  vehicle_id: string;
  insurer_name: string;
  policy_number: string;
  coverage_type: string;
  valid_from: string;
  valid_until: string;
  helpline_phone?: string;
}

export interface DiagnosisReport {
  id: string;
  created_at: string;
  vehicle_id?: string | null;
  input_mode: string;
  symptom_text: string;
  source_engine: 'gemini' | 'rule_based_fallback';
  possible_causes: Array<{ title: string; likelihood_band: 'common' | 'possible' | 'less_common'; notes: string }>;
  severity: 'low' | 'moderate' | 'high' | 'critical';
  explanation: string;
  safety_precautions: string[];
  do_not_drive: boolean;
  recommended_service_category: string;
  potential_spare_parts: string[];
  inspection_recommended: boolean;
  disclaimer: string;
}

export interface ProviderMatch {
  provider: {
    id: string;
    business_name: string;
    provider_type: string;
    lat: number;
    lng: number;
    service_radius_km: number;
    verification_status: string;
    is_available: boolean;
    ev_high_voltage_certified: boolean;
    vehicle_categories: string[];
    service_categories: string[];
    price_tier: 'budget' | 'standard' | 'premium';
    base_callout_fee: number | null;
    rating_avg: number;
    rating_count: number;
    completed_jobs: number;
    is_demo_seed?: boolean;
  };
  distanceKm: number;
  score: number;
  breakdown: { E: number; D: number; A: number; T: number; R: number };
  reasons: string[];
  coldStartReliability: boolean;
}

export interface PoiItem {
  id: string;
  name: string;
  category: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  ev_connectors: string[];
  charging_speed_kw: number | null;
  facilities: string[];
  phone: string | null;
  availability_source: string;
  is_demo_seed: boolean;
}

export interface SparePart {
  id: string;
  sku: string;
  part_name: string;
  category: string;
  brand: string;
  is_original: boolean;
  compatible_categories: string[];
  compatible_makes: string[];
  price: number;
  stock_qty: number;
  business_name: string;
  last_inventory_updated_at: string;
  is_demo_seed?: boolean;
}

export type RequestStatus =
  | 'REQUESTED' | 'PROVIDER_ACCEPTED' | 'PROVIDER_ON_THE_WAY' | 'ARRIVED' | 'INSPECTION'
  | 'QUOTATION_PENDING' | 'QUOTATION_REJECTED' | 'APPROVED' | 'REPAIR_IN_PROGRESS'
  | 'PARTIALLY_COMPLETED' | 'COMPLETION_PENDING' | 'COMPLETED' | 'PAYMENT_COMPLETED'
  | 'CANCELLED' | 'PROVIDER_REJECTED' | 'EXPIRED' | 'ESCALATED' | 'NO_PROVIDER_FOUND'
  | 'PAYMENT_FAILED' | 'REFUND_PENDING' | 'REFUNDED' | 'DISPUTED';

export interface Quotation {
  id: string;
  inspection_report: string;
  repair_description: string;
  parts_items: Array<{ name: string; quantity: number; unit_price: number; is_original: boolean }>;
  parts_total: number;
  labour_charge: number;
  tax_amount: number;
  total_amount: number;
  estimated_completion_hours?: number;
  status: 'pending' | 'approved' | 'rejected' | 'superseded';
  suspicious_price_flag?: boolean;
}

export interface LocalServiceRequest {
  id: string;
  request_code: string;
  vehicle_label: string;
  service_category: string;
  is_emergency: boolean;
  emergency_type?: string | null;
  problem_description: string;
  pickup_address: string;
  pickup_lat?: number | null;
  pickup_lng?: number | null;
  provider_name?: string;
  provider_id?: string;
  status: RequestStatus;
  eta_minutes?: number | null;
  provider_sharing_location: boolean;
  linked_roles?: string[];
  quotation?: Quotation | null;
  invoice_number?: string | null;
  payment_status?: 'unpaid' | 'paid' | 'failed' | 'refund_pending' | 'refunded';
  payment_mode?: 'sandbox_demo' | 'razorpay';
  review_rating?: number | null;
  created_at: string;
  timeline: Array<{ status: RequestStatus; note: string; at: string }>;
  is_demo_record?: boolean;
}

export interface AppNotification {
  id: string;
  category: 'request' | 'provider' | 'quotation' | 'repair' | 'payment' | 'reminder' | 'sos' | 'system';
  title: string;
  body: string;
  link_path?: string;
  is_read: boolean;
  created_at: string;
}

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
}

export interface PartOrder {
  id: string;
  order_code: string;
  part_name: string;
  sku: string;
  quantity: number;
  total_amount: number;
  order_type: 'reservation' | 'order';
  delivery_status: 'pending' | 'confirmed' | 'packed' | 'shipped' | 'delivered' | 'cancelled';
  created_at: string;
}

export interface ComplaintItem {
  id: string;
  kind: 'complaint' | 'dispute' | 'fraud_report';
  subject: string;
  description: string;
  status: 'open' | 'investigating' | 'resolved' | 'dismissed';
  created_at: string;
}
