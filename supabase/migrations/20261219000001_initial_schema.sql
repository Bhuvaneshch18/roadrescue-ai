-- RoadRescue AI — Complete Normalized PostgreSQL Schema + Strict RLS
-- Standardized 100% on Supabase (Auth, Postgres, Storage, Realtime).

create extension if not exists "pgcrypto";

-- Helper: updated_at trigger
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. PROFILES (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null default '',
  phone text,
  role text not null default 'driver'
    check (role in ('driver', 'provider', 'parts_business', 'admin')),
  avatar_url text,
  preferred_language text not null default 'en',
  notification_prefs jsonb not null default '{"email": true, "in_app": true, "maintenance": true}'::jsonb,
  privacy_prefs jsonb not null default '{"share_coarse_location_pre_accept": true}'::jsonb,
  account_deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- Helper functions using SECURITY DEFINER to avoid RLS recursion
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles where id = auth.uid() and role = 'admin'
  );
$$;

-- Prevent self-escalation of role via direct profile updates
create or replace function public.prevent_role_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role <> old.role and coalesce(public.is_admin(), false) = false and current_setting('role', true) <> 'service_role' then
    raise exception 'Role changes require administrator authorization';
  end if;
  return new;
end;
$$;

create trigger profiles_prevent_role_escalation
  before update on public.profiles
  for each row execute function public.prevent_role_escalation();

-- Auto-create profile row on auth.users insert
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_role text;
begin
  requested_role := coalesce(new.raw_user_meta_data->>'role', 'driver');
  if requested_role not in ('driver', 'provider', 'parts_business') then
    requested_role := 'driver';
  end if;

  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    requested_role
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 2. SAVED ADDRESSES
create table if not exists public.saved_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  label text not null,
  address_line text not null,
  lat double precision,
  lng double precision,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_saved_addresses_user on public.saved_addresses(user_id);

-- 3. EMERGENCY CONTACTS
create table if not exists public.emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  phone text not null,
  relationship text not null default 'family',
  created_at timestamptz not null default now()
);
create index if not exists idx_emergency_contacts_user on public.emergency_contacts(user_id);

-- 4. VEHICLES
create table if not exists public.vehicles (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('two_wheeler', 'car', 'bus', 'truck', 'ev')),
  manufacturer text not null,
  model text not null,
  year integer not null check (year between 1970 and 2030),
  registration_number text,
  fuel_type text not null check (fuel_type in ('petrol', 'diesel', 'cng', 'hybrid', 'electric')),
  transmission text not null default 'manual' check (transmission in ('manual', 'automatic', 'cvt', 'single_speed', 'amt')),
  mileage_km integer check (mileage_km is null or mileage_km >= 0),
  ev_battery_kwh numeric(6,2) check (ev_battery_kwh is null or ev_battery_kwh > 0),
  ev_connector_type text,
  tyre_brand text,
  tyre_replaced_date date,
  battery_replaced_date date,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_vehicles_owner on public.vehicles(owner_id);
create trigger vehicles_updated_at before update on public.vehicles
  for each row execute function public.set_updated_at();

-- 5. VEHICLE HEALTH RECORDS (user-reported / service-linked only; no fake OBD sensors)
create table if not exists public.vehicle_health_records (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  record_type text not null check (record_type in ('maintenance', 'repair', 'tyre', 'battery', 'inspection', 'document')),
  title text not null,
  notes text,
  odometer_km integer check (odometer_km is null or odometer_km >= 0),
  recorded_at date not null default current_date,
  next_due_date date,
  next_due_km integer,
  document_path text,
  cost_amount numeric(12,2) check (cost_amount is null or cost_amount >= 0),
  provider_name text,
  warranty_until date,
  source_request_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists idx_health_vehicle on public.vehicle_health_records(vehicle_id, recorded_at desc);

-- 6. MAINTENANCE REMINDERS
create table if not exists public.maintenance_reminders (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  due_date date,
  due_km integer,
  status text not null default 'upcoming' check (status in ('upcoming', 'overdue', 'completed', 'dismissed')),
  source_request_id uuid,
  created_at timestamptz not null default now()
);
create index if not exists idx_reminders_owner on public.maintenance_reminders(owner_id, status);

-- 7. INSURANCE POLICIES
create table if not exists public.insurance_policies (
  id uuid primary key default gen_random_uuid(),
  vehicle_id uuid not null references public.vehicles(id) on delete cascade,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  insurer_name text not null,
  policy_number text not null,
  coverage_type text not null default 'comprehensive',
  valid_from date not null,
  valid_until date not null,
  helpline_phone text,
  document_path text,
  created_at timestamptz not null default now()
);
create index if not exists idx_insurance_owner on public.insurance_policies(owner_id);

-- 8. DIAGNOSIS REPORTS
create table if not exists public.diagnosis_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  input_mode text not null check (input_mode in ('text', 'voice', 'warning_light_image', 'problem_photo', 'mixed')),
  symptom_text text not null,
  attachment_paths text[] not null default '{}',
  source_engine text not null check (source_engine in ('gemini', 'rule_based_fallback')),
  possible_causes jsonb not null default '[]'::jsonb,
  severity text not null check (severity in ('low', 'moderate', 'high', 'critical')),
  explanation text not null,
  safety_precautions text[] not null default '{}',
  do_not_drive boolean not null default false,
  recommended_service_category text not null,
  potential_spare_parts text[] not null default '{}',
  inspection_recommended boolean not null default true,
  disclaimer text not null default 'AI suggestions are informational triage only and are not confirmed mechanical diagnoses. Stop safely if severe hazards are suspected.',
  created_at timestamptz not null default now()
);
create index if not exists idx_diagnosis_user on public.diagnosis_reports(user_id, created_at desc);

-- 9. JOURNEYS
create table if not exists public.journeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  origin_name text not null,
  origin_lat double precision not null,
  origin_lng double precision not null,
  destination_name text not null,
  destination_lat double precision not null,
  destination_lng double precision not null,
  travel_date date not null,
  preferences jsonb not null default '{}'::jsonb,
  route_geometry jsonb,
  distance_km numeric(8,2),
  estimated_duration_min integer,
  weather_summary jsonb,
  data_source text not null default 'osrm_live' check (data_source in ('osrm_live', 'demo_estimate')),
  created_at timestamptz not null default now()
);
create index if not exists idx_journeys_user on public.journeys(user_id, created_at desc);

-- 10. JOURNEY RISKS (qualitative factors only — no fake failure percentages)
create table if not exists public.journey_risks (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references public.journeys(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  readiness_status text not null check (readiness_status in ('ready', 'caution', 'action_recommended')),
  risk_factors jsonb not null default '[]'::jsonb,
  preventive_actions text[] not null default '{}',
  suggested_stops jsonb not null default '[]'::jsonb,
  alternatives text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists idx_journey_risks_journey on public.journey_risks(journey_id);

-- 11. PROVIDERS
create table if not exists public.providers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  provider_type text not null check (provider_type in ('mechanic', 'garage', 'authorized_center', 'towing', 'tyre', 'battery', 'ev_specialist', 'multi')),
  description text default '',
  phone text not null,
  address_line text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  service_radius_km numeric(5,1) not null default 25 check (service_radius_km between 1 and 250),
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  verification_docs text[] not null default '{}',
  is_available boolean not null default false,
  ev_high_voltage_certified boolean not null default false,
  vehicle_categories text[] not null default '{car}',
  price_tier text not null default 'standard' check (price_tier in ('budget', 'standard', 'premium')),
  base_callout_fee numeric(10,2) not null default 0 check (base_callout_fee >= 0),
  rating_avg numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  completed_jobs integer not null default 0,
  duplicate_flag boolean not null default false,
  is_demo_seed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_providers_geo on public.providers(verification_status, is_available, lat, lng);
create trigger providers_updated_at before update on public.providers
  for each row execute function public.set_updated_at();

-- Flag duplicate provider registrations near same coords or phone
create or replace function public.detect_duplicate_provider()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (
    select 1 from public.providers p
    where p.id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid)
      and (
        p.phone = new.phone
        or (
          lower(p.business_name) = lower(new.business_name)
          and abs(p.lat - new.lat) < 0.005
          and abs(p.lng - new.lng) < 0.005
        )
      )
  ) then
    new.duplicate_flag := true;
  end if;
  return new;
end;
$$;

create trigger providers_duplicate_check
  before insert or update on public.providers
  for each row execute function public.detect_duplicate_provider();

-- 12. PROVIDER SERVICES
create table if not exists public.provider_services (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null references public.providers(id) on delete cascade,
  service_category text not null,
  vehicle_category text not null check (vehicle_category in ('two_wheeler', 'car', 'bus', 'truck', 'ev')),
  base_price numeric(10,2) not null default 0 check (base_price >= 0),
  max_price numeric(10,2) check (max_price is null or max_price >= base_price),
  estimated_duration_min integer check (estimated_duration_min is null or estimated_duration_min > 0),
  is_active boolean not null default true
);
create index if not exists idx_provider_services_provider on public.provider_services(provider_id);

-- 13. PARTS BUSINESSES
create table if not exists public.parts_businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null unique references public.profiles(id) on delete cascade,
  business_name text not null,
  phone text not null,
  address_line text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected', 'suspended')),
  is_demo_seed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger parts_businesses_updated_at before update on public.parts_businesses
  for each row execute function public.set_updated_at();

-- 14. INVENTORY PARTS
create table if not exists public.inventory_parts (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.parts_businesses(id) on delete cascade,
  sku text not null,
  part_name text not null,
  category text not null,
  brand text not null,
  is_original boolean not null default true,
  compatible_categories text[] not null default '{car}',
  compatible_makes text[] not null default '{}',
  compatible_models text[] not null default '{}',
  price numeric(10,2) not null check (price >= 0),
  stock_qty integer not null default 0 check (stock_qty >= 0),
  last_inventory_updated_at timestamptz not null default now(),
  description text default '',
  image_url text,
  is_active boolean not null default true,
  is_demo_seed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (business_id, sku)
);
create index if not exists idx_parts_category on public.inventory_parts(category, is_active);
create trigger inventory_parts_updated_at before update on public.inventory_parts
  for each row execute function public.set_updated_at();

-- 15. SERVICE REQUESTS (22 controlled states + optimistic locking + idempotency)
create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  request_code text not null unique,
  idempotency_key text unique,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  diagnosis_report_id uuid references public.diagnosis_reports(id) on delete set null,
  assigned_provider_id uuid references public.providers(id) on delete set null,
  is_emergency boolean not null default false,
  emergency_type text check (emergency_type is null or emergency_type in (
    'breakdown', 'accident', 'towing', 'flat_tyre', 'battery', 'fuel_shortage', 'lockout', 'ev_charging'
  )),
  service_category text not null,
  problem_description text not null,
  attachment_paths text[] not null default '{}',
  pickup_lat double precision,
  pickup_lng double precision,
  pickup_address text not null,
  location_consent boolean not null default true,
  contact_preference text not null default 'in_app' check (contact_preference in ('phone', 'in_app', 'sms')),
  status text not null default 'REQUESTED' check (status in (
    'REQUESTED', 'PROVIDER_ACCEPTED', 'PROVIDER_ON_THE_WAY', 'ARRIVED', 'INSPECTION',
    'QUOTATION_PENDING', 'QUOTATION_REJECTED', 'APPROVED', 'REPAIR_IN_PROGRESS',
    'PARTIALLY_COMPLETED', 'COMPLETION_PENDING', 'COMPLETED', 'PAYMENT_COMPLETED',
    'CANCELLED', 'PROVIDER_REJECTED', 'EXPIRED', 'ESCALATED', 'NO_PROVIDER_FOUND',
    'PAYMENT_FAILED', 'REFUND_PENDING', 'REFUNDED', 'DISPUTED'
  )),
  version integer not null default 1,
  attempt_count integer not null default 0,
  rejected_provider_ids uuid[] not null default '{}',
  escalation_reason text,
  eta_minutes integer,
  completion_notes text,
  completion_attachments text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_requests_driver on public.service_requests(driver_id, created_at desc);
create index if not exists idx_requests_provider on public.service_requests(assigned_provider_id, status);
create index if not exists idx_requests_status on public.service_requests(status, is_emergency);
create trigger service_requests_updated_at before update on public.service_requests
  for each row execute function public.set_updated_at();

-- 16. PROVIDER LOCATIONS (consent-gated ephemeral sharing only)
create table if not exists public.provider_locations (
  provider_id uuid primary key references public.providers(id) on delete cascade,
  request_id uuid references public.service_requests(id) on delete set null,
  lat double precision not null,
  lng double precision not null,
  heading double precision,
  sharing_consented boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 17. PART ORDERS
create table if not exists public.part_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  business_id uuid not null references public.parts_businesses(id) on delete restrict,
  part_id uuid not null references public.inventory_parts(id) on delete restrict,
  linked_request_id uuid references public.service_requests(id) on delete set null,
  quantity integer not null check (quantity > 0),
  unit_price numeric(10,2) not null check (unit_price >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  order_type text not null default 'reservation' check (order_type in ('reservation', 'order')),
  delivery_status text not null default 'pending' check (delivery_status in ('pending', 'confirmed', 'packed', 'shipped', 'delivered', 'cancelled')),
  shipping_address text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_part_orders_buyer on public.part_orders(buyer_id, created_at desc);
create index if not exists idx_part_orders_business on public.part_orders(business_id, delivery_status);
create trigger part_orders_updated_at before update on public.part_orders
  for each row execute function public.set_updated_at();

-- 18. LINKED SERVICE TASKS (multi-provider orchestration under 1 parent request)
create table if not exists public.linked_service_tasks (
  id uuid primary key default gen_random_uuid(),
  parent_request_id uuid not null references public.service_requests(id) on delete cascade,
  task_role text not null check (task_role in ('mechanic', 'towing', 'spare_parts', 'ev_mobile_charge')),
  provider_id uuid references public.providers(id) on delete set null,
  part_order_id uuid references public.part_orders(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'assigned', 'in_progress', 'completed', 'cancelled')),
  notes text default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_linked_tasks_parent on public.linked_service_tasks(parent_request_id);
create trigger linked_tasks_updated_at before update on public.linked_service_tasks
  for each row execute function public.set_updated_at();

-- 19. REQUEST STATUS HISTORY (immutable append-only)
create table if not exists public.request_status_history (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  from_status text,
  to_status text not null,
  changed_by uuid references public.profiles(id) on delete set null,
  actor_role text not null,
  reason text,
  created_at timestamptz not null default now()
);
create index if not exists idx_status_history_req on public.request_status_history(request_id, created_at asc);

-- 20. QUOTATIONS (server-calculated totals + suspicious price detection)
create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete restrict,
  inspection_report text not null,
  repair_description text not null,
  parts_items jsonb not null default '[]'::jsonb,
  parts_total numeric(12,2) not null default 0 check (parts_total >= 0),
  labour_charge numeric(12,2) not null default 0 check (labour_charge >= 0),
  tax_amount numeric(12,2) not null default 0 check (tax_amount >= 0),
  total_amount numeric(12,2) not null check (total_amount >= 0),
  estimated_completion_hours numeric(5,1) check (estimated_completion_hours is null or estimated_completion_hours > 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'superseded')),
  suspicious_price_flag boolean not null default false,
  driver_response_note text,
  responded_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_quotations_request on public.quotations(request_id, created_at desc);

-- 21. TRANSACTIONS
create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.service_requests(id) on delete set null,
  order_id uuid references public.part_orders(id) on delete set null,
  quotation_id uuid references public.quotations(id) on delete set null,
  payer_id uuid not null references public.profiles(id) on delete restrict,
  provider_id uuid references public.providers(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'INR',
  payment_gateway text not null default 'sandbox_demo' check (payment_gateway in ('razorpay', 'sandbox_demo')),
  gateway_order_id text,
  gateway_payment_id text,
  status text not null default 'created' check (status in ('created', 'pending', 'paid', 'failed', 'refund_pending', 'refunded')),
  invoice_number text not null unique,
  idempotency_key text unique,
  webhook_verified boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_transactions_payer on public.transactions(payer_id, created_at desc);
create trigger transactions_updated_at before update on public.transactions
  for each row execute function public.set_updated_at();

-- 22. PAYMENT REFUNDS
create table if not exists public.payment_refunds (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete restrict,
  requested_by uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending', 'processed', 'failed')),
  created_at timestamptz not null default now()
);

-- 23. REVIEWS
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null unique references public.service_requests(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  provider_id uuid not null references public.providers(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_reviews_provider on public.reviews(provider_id);

-- Update provider rating stats when review inserted
create or replace function public.refresh_provider_rating()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.providers
  set rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.reviews where provider_id = new.provider_id), 0),
      rating_count = (select count(*) from public.reviews where provider_id = new.provider_id)
  where id = new.provider_id;
  return new;
end;
$$;
create trigger reviews_refresh_rating after insert on public.reviews
  for each row execute function public.refresh_provider_rating();

-- 24. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category text not null check (category in ('request', 'provider', 'quotation', 'repair', 'payment', 'reminder', 'sos', 'system')),
  title text not null,
  body text not null,
  link_path text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user on public.notifications(user_id, is_read, created_at desc);

-- 25. COMPLAINTS & DISPUTES
create table if not exists public.complaints_disputes (
  id uuid primary key default gen_random_uuid(),
  request_id uuid references public.service_requests(id) on delete set null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  target_provider_id uuid references public.providers(id) on delete set null,
  kind text not null check (kind in ('complaint', 'dispute', 'fraud_report')),
  subject text not null,
  description text not null,
  evidence_paths text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'investigating', 'resolved', 'dismissed')),
  admin_resolution text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger complaints_updated_at before update on public.complaints_disputes
  for each row execute function public.set_updated_at();

-- 26. AUDIT LOGS
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_created on public.audit_logs(created_at desc);

-- 27. SERVICE DIRECTORY POIs (Fuel, EV Chargers, Hospitals, Police)
create table if not exists public.service_directory_pois (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null check (category in ('fuel', 'ev_charging', 'hospital', 'police', 'authorized_center', 'tyre', 'battery', 'towing')),
  address text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  ev_connectors text[] not null default '{}',
  charging_speed_kw numeric(6,1),
  facilities text[] not null default '{}',
  phone text,
  availability_source text not null default 'open_data_static' check (availability_source in ('verified_partner', 'open_data_static')),
  is_demo_seed boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists idx_pois_category_geo on public.service_directory_pois(category, lat, lng);

-- 28. SYSTEM SETTINGS
create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

-- ==========================================================
-- ROW-LEVEL SECURITY (strict ownership & zero privilege leaks)
-- ==========================================================
alter table public.profiles enable row level security;
alter table public.saved_addresses enable row level security;
alter table public.emergency_contacts enable row level security;
alter table public.vehicles enable row level security;
alter table public.vehicle_health_records enable row level security;
alter table public.maintenance_reminders enable row level security;
alter table public.insurance_policies enable row level security;
alter table public.diagnosis_reports enable row level security;
alter table public.journeys enable row level security;
alter table public.journey_risks enable row level security;
alter table public.providers enable row level security;
alter table public.provider_services enable row level security;
alter table public.provider_locations enable row level security;
alter table public.parts_businesses enable row level security;
alter table public.inventory_parts enable row level security;
alter table public.part_orders enable row level security;
alter table public.service_requests enable row level security;
alter table public.linked_service_tasks enable row level security;
alter table public.request_status_history enable row level security;
alter table public.quotations enable row level security;
alter table public.transactions enable row level security;
alter table public.payment_refunds enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;
alter table public.complaints_disputes enable row level security;
alter table public.audit_logs enable row level security;
alter table public.service_directory_pois enable row level security;
alter table public.system_settings enable row level security;

-- Profiles
create policy "profiles_select_self_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin());
create policy "profiles_update_self_or_admin" on public.profiles
  for update using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- User-owned private tables
create policy "saved_addresses_own" on public.saved_addresses
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "emergency_contacts_own" on public.emergency_contacts
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "vehicles_own" on public.vehicles
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

create policy "health_own" on public.vehicle_health_records
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

create policy "reminders_own" on public.maintenance_reminders
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

create policy "insurance_own" on public.insurance_policies
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

create policy "diagnosis_own" on public.diagnosis_reports
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "journeys_own" on public.journeys
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "journey_risks_own" on public.journey_risks
  for all using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- Providers (verified readable publicly, owner & admin manage)
create policy "providers_select_public_verified" on public.providers
  for select using (verification_status = 'verified' or owner_id = auth.uid() or public.is_admin());
create policy "providers_insert_owner" on public.providers
  for insert with check (owner_id = auth.uid());
create policy "providers_update_owner_or_admin" on public.providers
  for update using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

create policy "provider_services_select" on public.provider_services
  for select using (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and (p.verification_status = 'verified' or p.owner_id = auth.uid() or public.is_admin())
    )
  );
create policy "provider_services_write" on public.provider_services
  for all using (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and (p.owner_id = auth.uid() or public.is_admin())
    )
  )
  with check (
    exists (
      select 1 from public.providers p
      where p.id = provider_id and (p.owner_id = auth.uid() or public.is_admin())
    )
  );

-- Consent-gated provider locations
create policy "provider_locations_read" on public.provider_locations
  for select using (
    public.is_admin()
    or exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
    or (
      sharing_consented = true
      and exists (
        select 1 from public.service_requests r
        where r.id = request_id and r.driver_id = auth.uid()
      )
    )
  );
create policy "provider_locations_write" on public.provider_locations
  for all using (
    exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
  )
  with check (
    exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
  );

-- Spare parts
create policy "parts_businesses_select" on public.parts_businesses
  for select using (verification_status = 'verified' or owner_id = auth.uid() or public.is_admin());
create policy "parts_businesses_write" on public.parts_businesses
  for all using (owner_id = auth.uid() or public.is_admin())
  with check (owner_id = auth.uid() or public.is_admin());

create policy "inventory_parts_select" on public.inventory_parts
  for select using (
    is_active = true
    and exists (
      select 1 from public.parts_businesses b
      where b.id = business_id and (b.verification_status = 'verified' or b.owner_id = auth.uid() or public.is_admin())
    )
  );
create policy "inventory_parts_write" on public.inventory_parts
  for all using (
    exists (select 1 from public.parts_businesses b where b.id = business_id and (b.owner_id = auth.uid() or public.is_admin()))
  )
  with check (
    exists (select 1 from public.parts_businesses b where b.id = business_id and (b.owner_id = auth.uid() or public.is_admin()))
  );

create policy "part_orders_select" on public.part_orders
  for select using (
    buyer_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.parts_businesses b where b.id = business_id and b.owner_id = auth.uid())
  );
create policy "part_orders_insert" on public.part_orders
  for insert with check (buyer_id = auth.uid());
create policy "part_orders_update" on public.part_orders
  for update using (
    buyer_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.parts_businesses b where b.id = business_id and b.owner_id = auth.uid())
  );

-- Service requests & related lifecycle tables (strict backend-controlled mutations favored; RLS defends direct access)
create policy "service_requests_select" on public.service_requests
  for select using (
    driver_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.providers p where p.id = assigned_provider_id and p.owner_id = auth.uid())
  );
create policy "service_requests_insert_driver" on public.service_requests
  for insert with check (driver_id = auth.uid());

create policy "linked_tasks_select" on public.linked_service_tasks
  for select using (
    public.is_admin()
    or exists (select 1 from public.service_requests r where r.id = parent_request_id and r.driver_id = auth.uid())
    or exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
  );

create policy "status_history_select" on public.request_status_history
  for select using (
    public.is_admin()
    or exists (
      select 1 from public.service_requests r
      where r.id = request_id
        and (
          r.driver_id = auth.uid()
          or exists (select 1 from public.providers p where p.id = r.assigned_provider_id and p.owner_id = auth.uid())
        )
    )
  );

create policy "quotations_select" on public.quotations
  for select using (
    public.is_admin()
    or exists (select 1 from public.service_requests r where r.id = request_id and r.driver_id = auth.uid())
    or exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
  );

create policy "transactions_select" on public.transactions
  for select using (
    payer_id = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.providers p where p.id = provider_id and p.owner_id = auth.uid())
  );

create policy "refunds_select" on public.payment_refunds
  for select using (
    requested_by = auth.uid()
    or public.is_admin()
    or exists (select 1 from public.transactions t where t.id = transaction_id and t.payer_id = auth.uid())
  );

create policy "reviews_select_all" on public.reviews for select using (true);
create policy "reviews_insert_driver" on public.reviews for insert with check (driver_id = auth.uid());

create policy "notifications_own" on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());
create policy "notifications_mark_read" on public.notifications
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

create policy "complaints_own_or_admin" on public.complaints_disputes
  for select using (reporter_id = auth.uid() or public.is_admin());
create policy "complaints_insert" on public.complaints_disputes
  for insert with check (reporter_id = auth.uid());
create policy "complaints_admin_update" on public.complaints_disputes
  for update using (public.is_admin()) with check (public.is_admin());

create policy "audit_logs_admin_only" on public.audit_logs
  for select using (public.is_admin());

create policy "pois_select_all" on public.service_directory_pois for select using (true);
create policy "pois_admin_write" on public.service_directory_pois
  for all using (public.is_admin()) with check (public.is_admin());

create policy "settings_select_all" on public.system_settings for select using (true);
create policy "settings_admin_write" on public.system_settings
  for all using (public.is_admin()) with check (public.is_admin());
