-- RoadRescue AI — Storage Bucket + Initial System Settings + Clearly Labelled Demo POIs

-- Private upload bucket (signed URLs only, 5MB max, strict MIME allowlist)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'roadrescue-uploads',
  'roadrescue-uploads',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do nothing;

-- Storage RLS policies: users upload/read inside their own user_id folder; admins read all
drop policy if exists "uploads_insert_own" on storage.objects;
create policy "uploads_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'roadrescue-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "uploads_select_own_or_admin" on storage.objects;
create policy "uploads_select_own_or_admin" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'roadrescue-uploads'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists "uploads_delete_own" on storage.objects;
create policy "uploads_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'roadrescue-uploads'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- System settings (configurable matching engine weights & official emergency numbers)
insert into public.system_settings (key, value)
values
  ('matching_weights', '{"E": 0.30, "D": 0.20, "A": 0.20, "T": 0.15, "R": 0.15, "cold_start_R": 60, "default_T": 65, "max_radius_km": 60}'::jsonb),
  ('suspicious_price_multiplier', '{"multiplier": 2.0}'::jsonb),
  ('emergency_helplines', '{"region": "India", "unified": "112", "ambulance": "108", "highway_helpline": "1033", "police": "100", "fire": "101", "note": "Official public emergency services operate independently of RoadRescue AI dispatch."}'::jsonb)
on conflict (key) do nothing;

-- Clearly labelled demo directory POIs (static sample data; never fake live availability)
insert into public.service_directory_pois
  (name, category, address, city, lat, lng, ev_connectors, charging_speed_kw, facilities, phone, availability_source, is_demo_seed)
select * from (values
  ('Sample Highway EV Hub — Hebbal', 'ev_charging', 'NH-44 Service Road, Hebbal', 'Bengaluru', 13.0358, 77.5970, array['CCS2', 'Type 2'], 120.0, array['Restroom', 'Cafe', '24h Lighting'], '+91-80-0000-0101', 'open_data_static', true),
  ('Sample Fast Charge Plaza — Electronic City', 'ev_charging', 'Hosur Road Elevated Toll Exit', 'Bengaluru', 12.8452, 77.6602, array['CCS2', 'GB/T'], 60.0, array['Restroom', 'Parking'], '+91-80-0000-0102', 'open_data_static', true),
  ('Sample Highway Fuel & Air — Nelamangala', 'fuel', 'NH-48 Tumkur Highway Junction', 'Bengaluru', 13.0994, 77.3924, array[]::text[], null::numeric, array['Petrol', 'Diesel', 'Air', 'Restroom'], '+91-80-0000-0103', 'open_data_static', true),
  ('Sample Trauma & Emergency Care — Yelahanka', 'hospital', 'Bellary Road, Yelahanka New Town', 'Bengaluru', 13.1007, 77.5963, array[]::text[], null::numeric, array['24h Emergency', 'Trauma Bay'], '+91-80-0000-0104', 'open_data_static', true),
  ('Sample Express Fuel Station — Whitefield', 'fuel', 'ITPL Main Road', 'Bengaluru', 12.9698, 77.7499, array[]::text[], null::numeric, array['Petrol', 'Diesel', 'CNG'], '+91-80-0000-0105', 'open_data_static', true),
  ('Sample EV Multi-Connector — Koramangala', 'ev_charging', '80 Feet Road, 4th Block', 'Bengaluru', 12.9352, 77.6245, array['CCS2', 'Type 2', 'CHAdeMO'], 50.0, array['Cafe', 'Covered Bay'], '+91-80-0000-0106', 'open_data_static', true),
  ('Sample City Traffic Assistance Point', 'police', 'MG Road Junction', 'Bengaluru', 12.9756, 77.6066, array[]::text[], null::numeric, array['Traffic Desk', 'Emergency Relay'], '112', 'open_data_static', true),
  ('Sample 24h Flatbed Towing Yard — Peenya', 'towing', 'Peenya Industrial Area Phase 2', 'Bengaluru', 13.0285, 77.5197, array[]::text[], null::numeric, array['Car', 'SUV', 'EV Flatbed'], '+91-80-0000-0108', 'open_data_static', true)
) as seed(name, category, address, city, lat, lng, ev_connectors, charging_speed_kw, facilities, phone, availability_source, is_demo_seed)
where not exists (select 1 from public.service_directory_pois where is_demo_seed = true);
