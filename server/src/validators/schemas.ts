import { z } from 'zod';

export const vehicleCategoryEnum = z.enum(['two_wheeler', 'car', 'bus', 'truck', 'ev']);
export const fuelTypeEnum = z.enum(['petrol', 'diesel', 'cng', 'hybrid', 'electric']);
export const transmissionEnum = z.enum(['manual', 'automatic', 'cvt', 'single_speed', 'amt']);

export const createVehicleSchema = z.object({
  category: vehicleCategoryEnum,
  manufacturer: z.string().trim().min(1).max(80),
  model: z.string().trim().min(1).max(80),
  year: z.coerce.number().int().min(1970).max(2030),
  registration_number: z.string().trim().max(30).optional().nullable(),
  fuel_type: fuelTypeEnum,
  transmission: transmissionEnum.default('manual'),
  mileage_km: z.coerce.number().int().min(0).max(5000000).optional().nullable(),
  ev_battery_kwh: z.coerce.number().positive().max(1500).optional().nullable(),
  ev_connector_type: z.string().trim().max(40).optional().nullable(),
  tyre_brand: z.string().trim().max(60).optional().nullable(),
  tyre_replaced_date: z.string().optional().nullable(),
  battery_replaced_date: z.string().optional().nullable(),
  is_primary: z.boolean().optional(),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(1).max(120).optional(),
  phone: z.string().trim().max(24).optional().nullable(),
  preferred_language: z.string().trim().min(2).max(10).optional(),
  notification_prefs: z.record(z.boolean()).optional(),
  privacy_prefs: z.record(z.boolean()).optional(),
  account_deletion_requested_at: z.string().datetime().optional().nullable(),
});

export const diagnosisRequestSchema = z.object({
  vehicle_id: z.string().uuid().optional().nullable(),
  vehicle_category: vehicleCategoryEnum.default('car'),
  vehicle_label: z.string().max(120).optional(),
  input_mode: z.enum(['text', 'voice', 'warning_light_image', 'problem_photo', 'mixed']).default('text'),
  symptom_text: z.string().trim().min(3).max(2000),
  image_base64: z.string().max(7_000_000).optional(),
  image_mime_type: z.enum(['image/jpeg', 'image/png', 'image/webp']).optional(),
  attachment_paths: z.array(z.string()).max(5).optional(),
});

export const createJourneySchema = z.object({
  vehicle_id: z.string().uuid().optional().nullable(),
  vehicle_category: vehicleCategoryEnum.default('car'),
  ev_battery_kwh: z.coerce.number().positive().optional().nullable(),
  mileage_km: z.coerce.number().int().min(0).optional().nullable(),
  origin_name: z.string().trim().min(2).max(160),
  origin_lat: z.coerce.number().min(-90).max(90),
  origin_lng: z.coerce.number().min(-180).max(180),
  destination_name: z.string().trim().min(2).max(160),
  destination_lat: z.coerce.number().min(-90).max(90),
  destination_lng: z.coerce.number().min(-180).max(180),
  travel_date: z.string().min(8).max(20),
  preferences: z.record(z.unknown()).optional(),
});

export const registerProviderSchema = z.object({
  business_name: z.string().trim().min(2).max(140),
  provider_type: z.enum(['mechanic', 'garage', 'authorized_center', 'towing', 'tyre', 'battery', 'ev_specialist', 'multi']),
  description: z.string().max(600).optional(),
  phone: z.string().trim().min(7).max(24),
  address_line: z.string().trim().min(4).max(240),
  city: z.string().trim().min(2).max(80),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  service_radius_km: z.coerce.number().min(1).max(250).default(25),
  ev_high_voltage_certified: z.boolean().default(false),
  vehicle_categories: z.array(vehicleCategoryEnum).min(1),
  price_tier: z.enum(['budget', 'standard', 'premium']).default('standard'),
  base_callout_fee: z.coerce.number().min(0).default(0),
});

export const createServiceRequestSchema = z.object({
  vehicle_id: z.string().uuid().optional().nullable(),
  vehicle_category: vehicleCategoryEnum.default('car'),
  diagnosis_report_id: z.string().uuid().optional().nullable(),
  assigned_provider_id: z.string().uuid().optional().nullable(),
  is_emergency: z.boolean().default(false),
  emergency_type: z.enum(['breakdown', 'accident', 'towing', 'flat_tyre', 'battery', 'fuel_shortage', 'lockout', 'ev_charging']).optional().nullable(),
  service_category: z.string().trim().min(2).max(60),
  problem_description: z.string().trim().min(4).max(2000),
  attachment_paths: z.array(z.string()).max(5).optional(),
  pickup_lat: z.coerce.number().min(-90).max(90).optional().nullable(),
  pickup_lng: z.coerce.number().min(-180).max(180).optional().nullable(),
  pickup_address: z.string().trim().min(3).max(280),
  location_consent: z.boolean().default(true),
  contact_preference: z.enum(['phone', 'in_app', 'sms']).default('in_app'),
  multi_provider_roles: z.array(z.enum(['mechanic', 'towing', 'spare_parts', 'ev_mobile_charge'])).optional(),
});

export const quotationSchema = z.object({
  inspection_report: z.string().trim().min(4).max(2000),
  repair_description: z.string().trim().min(4).max(2000),
  parts_items: z.array(z.object({
    name: z.string().trim().min(1).max(120),
    sku: z.string().max(60).optional(),
    quantity: z.coerce.number().int().min(1).max(100),
    unit_price: z.coerce.number().min(0).max(500000),
    is_original: z.boolean().default(true),
  })).default([]),
  labour_charge: z.coerce.number().min(0).max(500000),
  estimated_completion_hours: z.coerce.number().positive().max(720).optional(),
});

export const partSchema = z.object({
  sku: z.string().trim().min(1).max(60),
  part_name: z.string().trim().min(2).max(140),
  category: z.string().trim().min(2).max(80),
  brand: z.string().trim().min(1).max(80),
  is_original: z.boolean().default(true),
  compatible_categories: z.array(vehicleCategoryEnum).min(1),
  compatible_makes: z.array(z.string()).default([]),
  compatible_models: z.array(z.string()).default([]),
  price: z.coerce.number().min(0).max(500000),
  stock_qty: z.coerce.number().int().min(0).max(100000),
  description: z.string().max(800).optional(),
});

export const complaintSchema = z.object({
  request_id: z.string().uuid().optional().nullable(),
  target_provider_id: z.string().uuid().optional().nullable(),
  kind: z.enum(['complaint', 'dispute', 'fraud_report']),
  subject: z.string().trim().min(3).max(140),
  description: z.string().trim().min(8).max(2000),
});

export const reviewSchema = z.object({
  request_id: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().max(1000).optional().default(''),
});

export const matchQuerySchema = z.object({
  vehicle_category: vehicleCategoryEnum.default('car'),
  service_category: z.string().default('mechanic'),
  lat: z.coerce.number().min(-90).max(90).default(12.9716),
  lng: z.coerce.number().min(-180).max(180).default(77.5946),
  budget: z.enum(['budget', 'standard', 'premium']).optional(),
});
