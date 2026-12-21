import type { VehicleCategory } from '../types';

export interface VehicleCatalogEntry {
  id: string;
  category: VehicleCategory;
  manufacturer: string;
  model: string;
  fuel_type: 'petrol' | 'diesel' | 'cng' | 'hybrid' | 'electric';
  transmission: 'manual' | 'automatic' | 'cvt' | 'single_speed' | 'amt';
  ev_battery_kwh?: number;
  ev_connector_type?: string;
}

const e = (
  category: VehicleCategory,
  manufacturer: string,
  model: string,
  fuel_type: VehicleCatalogEntry['fuel_type'],
  transmission: VehicleCatalogEntry['transmission'],
  ev_battery_kwh?: number,
  ev_connector_type?: string,
): VehicleCatalogEntry => ({
  id: `${category}_${manufacturer}_${model}`.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
  category,
  manufacturer,
  model,
  fuel_type,
  transmission,
  ...(ev_battery_kwh ? { ev_battery_kwh } : {}),
  ...(ev_connector_type ? { ev_connector_type } : {}),
});

const list = (
  category: VehicleCategory,
  manufacturer: string,
  models: string[],
  fuel_type: VehicleCatalogEntry['fuel_type'],
  transmission: VehicleCatalogEntry['transmission'],
  ev_battery_kwh?: number,
  ev_connector_type?: string,
) => models.map((m) => e(category, manufacturer, m, fuel_type, transmission, ev_battery_kwh, ev_connector_type));

export const VEHICLE_CATALOG: VehicleCatalogEntry[] = [
  // ======================== CARS & SUVs ========================
  ...list('car', 'Maruti Suzuki', ['Alto K10', 'S-Presso', 'Celerio', 'Wagon R', 'Swift', 'Dzire', 'Baleno', 'Fronx', 'Brezza', 'Ertiga', 'XL6', 'Ciaz', 'Jimny', 'Ignis'], 'petrol', 'manual'),
  ...list('car', 'Maruti Suzuki', ['Grand Vitara', 'Invicto'], 'hybrid', 'cvt'),
  ...list('car', 'Hyundai', ['Grand i10 Nios', 'i20', 'i20 N Line', 'Aura', 'Exter', 'Venue', 'Verna', 'Creta', 'Alcazar', 'Tucson'], 'petrol', 'manual'),
  ...list('car', 'Tata', ['Tiago', 'Tigor', 'Altroz', 'Punch', 'Nexon', 'Curvv', 'Harrier', 'Safari'], 'petrol', 'manual'),
  ...list('car', 'Mahindra', ['XUV 3XO', 'Bolero', 'Bolero Neo', 'Thar', 'Thar Roxx', 'Scorpio Classic', 'Scorpio-N', 'XUV700', 'Marazzo', 'XUV300'], 'diesel', 'manual'),
  ...list('car', 'Toyota', ['Glanza', 'Urban Cruiser Taisor', 'Rumion', 'Innova Crysta', 'Fortuner', 'Fortuner Legender', 'Hilux'], 'diesel', 'automatic'),
  ...list('car', 'Toyota', ['Urban Cruiser Hyryder', 'Innova Hycross', 'Camry', 'Vellfire'], 'hybrid', 'cvt'),
  ...list('car', 'Kia', ['Sonet', 'Seltos', 'Carens', 'Carnival', 'Syros'], 'petrol', 'automatic'),
  ...list('car', 'Honda', ['Amaze', 'City', 'Elevate', 'WR-V', 'Jazz'], 'petrol', 'cvt'),
  e('car', 'Honda', 'City e:HEV', 'hybrid', 'cvt'),
  ...list('car', 'Skoda', ['Kylaq', 'Slavia', 'Kushaq', 'Kodiaq', 'Superb', 'Octavia'], 'petrol', 'automatic'),
  ...list('car', 'Volkswagen', ['Polo', 'Vento', 'Virtus', 'Taigun', 'Tiguan'], 'petrol', 'automatic'),
  ...list('car', 'MG', ['Astor', 'Hector', 'Hector Plus', 'Gloster'], 'petrol', 'automatic'),
  ...list('car', 'Renault', ['Kwid', 'Triber', 'Kiger', 'Duster'], 'petrol', 'manual'),
  ...list('car', 'Nissan', ['Magnite', 'X-Trail', 'Kicks'], 'petrol', 'cvt'),
  ...list('car', 'Citroën', ['C3', 'C3 Aircross', 'Basalt', 'C5 Aircross'], 'petrol', 'manual'),
  ...list('car', 'Jeep', ['Compass', 'Meridian', 'Wrangler', 'Grand Cherokee'], 'diesel', 'automatic'),
  ...list('car', 'Ford', ['Figo', 'Aspire', 'Freestyle', 'EcoSport', 'Endeavour'], 'diesel', 'automatic'),
  ...list('car', 'BMW', ['2 Series Gran Coupe', '3 Series', '5 Series', '7 Series', 'X1', 'X3', 'X5', 'X7', 'Z4'], 'petrol', 'automatic'),
  ...list('car', 'Mercedes-Benz', ['A-Class Limousine', 'C-Class', 'E-Class', 'S-Class', 'GLA', 'GLC', 'GLE', 'GLS', 'G-Class'], 'petrol', 'automatic'),
  ...list('car', 'Audi', ['A4', 'A6', 'A8 L', 'Q3', 'Q5', 'Q7', 'Q8'], 'petrol', 'automatic'),
  ...list('car', 'Volvo', ['XC40', 'XC60', 'XC90', 'S90'], 'hybrid', 'automatic'),
  ...list('car', 'Force Motors', ['Gurkha', 'Trax Cruiser'], 'diesel', 'manual'),
  ...list('car', 'Chevrolet', ['Beat', 'Cruze', 'Enjoy', 'Spark', 'Tavera'], 'petrol', 'manual'),
  ...list('car', 'Fiat', ['Punto', 'Linea'], 'petrol', 'manual'),
  ...list('car', 'Land Rover', ['Defender', 'Discovery Sport', 'Range Rover Velar', 'Range Rover Evoque'], 'diesel', 'automatic'),
  ...list('car', 'Porsche', ['Macan', 'Cayenne', '911', 'Panamera'], 'petrol', 'automatic'),
  ...list('car', 'Lexus', ['ES', 'NX', 'RX', 'LX'], 'hybrid', 'cvt'),
  ...list('car', 'Mini', ['Cooper S', 'Countryman'], 'petrol', 'automatic'),

  // ======================== ELECTRIC VEHICLES (EV) ========================
  e('ev', 'Tata', 'Tiago.ev', 'electric', 'single_speed', 24, 'CCS2'),
  e('ev', 'Tata', 'Tigor.ev', 'electric', 'single_speed', 26, 'CCS2'),
  e('ev', 'Tata', 'Punch.ev', 'electric', 'single_speed', 35, 'CCS2'),
  e('ev', 'Tata', 'Nexon.ev', 'electric', 'single_speed', 45, 'CCS2'),
  e('ev', 'Tata', 'Curvv.ev', 'electric', 'single_speed', 55, 'CCS2'),
  e('ev', 'Tata', 'Harrier.ev', 'electric', 'single_speed', 65, 'CCS2'),
  e('ev', 'MG', 'Comet EV', 'electric', 'single_speed', 17.3, 'Type 2'),
  e('ev', 'MG', 'Windsor EV', 'electric', 'single_speed', 38, 'CCS2'),
  e('ev', 'MG', 'ZS EV', 'electric', 'single_speed', 50.3, 'CCS2'),
  e('ev', 'Mahindra', 'XUV400', 'electric', 'single_speed', 39.4, 'CCS2'),
  e('ev', 'Mahindra', 'BE 6', 'electric', 'single_speed', 59, 'CCS2'),
  e('ev', 'Mahindra', 'XEV 9e', 'electric', 'single_speed', 79, 'CCS2'),
  e('ev', 'Hyundai', 'Creta Electric', 'electric', 'single_speed', 51.4, 'CCS2'),
  e('ev', 'Hyundai', 'Kona Electric', 'electric', 'single_speed', 39.2, 'CCS2'),
  e('ev', 'Hyundai', 'Ioniq 5', 'electric', 'single_speed', 72.6, 'CCS2'),
  e('ev', 'Kia', 'EV6', 'electric', 'single_speed', 77.4, 'CCS2'),
  e('ev', 'Kia', 'EV9', 'electric', 'single_speed', 99.8, 'CCS2'),
  e('ev', 'BYD', 'Atto 3', 'electric', 'single_speed', 60.5, 'CCS2'),
  e('ev', 'BYD', 'Seal', 'electric', 'single_speed', 82.5, 'CCS2'),
  e('ev', 'BYD', 'eMAX 7', 'electric', 'single_speed', 71.8, 'CCS2'),
  e('ev', 'Citroën', 'ëC3', 'electric', 'single_speed', 29.2, 'CCS2'),
  e('ev', 'BMW', 'iX1', 'electric', 'single_speed', 66.4, 'CCS2'),
  e('ev', 'BMW', 'i4', 'electric', 'single_speed', 83.9, 'CCS2'),
  e('ev', 'BMW', 'i7', 'electric', 'single_speed', 101.7, 'CCS2'),
  e('ev', 'BMW', 'iX', 'electric', 'single_speed', 111.5, 'CCS2'),
  e('ev', 'Mercedes-Benz', 'EQA', 'electric', 'single_speed', 70.5, 'CCS2'),
  e('ev', 'Mercedes-Benz', 'EQB', 'electric', 'single_speed', 70.5, 'CCS2'),
  e('ev', 'Mercedes-Benz', 'EQE SUV', 'electric', 'single_speed', 90.6, 'CCS2'),
  e('ev', 'Mercedes-Benz', 'EQS', 'electric', 'single_speed', 107.8, 'CCS2'),
  e('ev', 'Volvo', 'EX30', 'electric', 'single_speed', 69, 'CCS2'),
  e('ev', 'Volvo', 'EX40', 'electric', 'single_speed', 78, 'CCS2'),
  e('ev', 'Volvo', 'C40 Recharge', 'electric', 'single_speed', 78, 'CCS2'),
  e('ev', 'Porsche', 'Taycan', 'electric', 'single_speed', 93.4, 'CCS2'),
  e('ev', 'Tesla', 'Model 3', 'electric', 'single_speed', 75, 'CCS2'),
  e('ev', 'Tesla', 'Model Y', 'electric', 'single_speed', 75, 'CCS2'),
  e('ev', 'Tesla', 'Model S', 'electric', 'single_speed', 100, 'CCS2'),
  e('ev', 'Tesla', 'Model X', 'electric', 'single_speed', 100, 'CCS2'),
  ...list('ev', 'Ola Electric', ['S1 X', 'S1 Air', 'S1 Pro'], 'electric', 'single_speed', 4, 'Type 2'),
  ...list('ev', 'Ather', ['450S', '450X', 'Rizta'], 'electric', 'single_speed', 3.7, 'Type 2'),
  ...list('ev', 'TVS', ['iQube', 'iQube ST', 'X'], 'electric', 'single_speed', 3.4, 'Type 2'),
  e('ev', 'Bajaj', 'Chetak EV', 'electric', 'single_speed', 3.2, 'Type 2'),
  ...list('ev', 'Vida (Hero)', ['V1 Plus', 'V1 Pro', 'V2'], 'electric', 'single_speed', 3.9, 'Type 2'),
  ...list('ev', 'River', ['Indie'], 'electric', 'single_speed', 4, 'Type 2'),

  // ======================== TWO-WHEELERS ========================
  ...list('two_wheeler', 'Honda', ['Activa 6G', 'Activa 125', 'Dio', 'Dio 125'], 'petrol', 'cvt'),
  ...list('two_wheeler', 'Honda', ['Shine 100', 'Shine 125', 'SP 125', 'SP 160', 'Unicorn', 'Hornet 2.0', 'CB200X', "H'ness CB350", 'CB350RS'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Hero', ['Splendor Plus', 'Super Splendor', 'HF Deluxe', 'Passion Plus', 'Glamour', 'Xtreme 125R', 'Xtreme 160R', 'XPulse 200', 'Karizma XMR', 'Mavrick 440'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Hero', ['Pleasure+', 'Destini 125', 'Xoom 110'], 'petrol', 'cvt'),
  ...list('two_wheeler', 'TVS', ['Jupiter 110', 'Jupiter 125', 'Ntorq 125'], 'petrol', 'cvt'),
  ...list('two_wheeler', 'TVS', ['XL100', 'Sport', 'Star City+', 'Radeon', 'Raider 125', 'Apache RTR 160', 'Apache RTR 200', 'Apache RR 310', 'Ronin'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Bajaj', ['Platina 110', 'CT 110X', 'Pulsar 125', 'Pulsar 150', 'Pulsar N160', 'Pulsar NS200', 'Pulsar N250', 'Pulsar NS400Z', 'Avenger Cruise 220', 'Dominar 400'], 'petrol', 'manual'),
  e('two_wheeler', 'Bajaj', 'Freedom 125', 'cng', 'manual'),
  ...list('two_wheeler', 'Royal Enfield', ['Hunter 350', 'Classic 350', 'Bullet 350', 'Meteor 350', 'Guerrilla 450', 'Himalayan 450', 'Interceptor 650', 'Continental GT 650', 'Super Meteor 650'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Suzuki', ['Access 125', 'Burgman Street', 'Avenis'], 'petrol', 'cvt'),
  ...list('two_wheeler', 'Suzuki', ['Gixxer 155', 'Gixxer SF 250', 'V-Strom SX'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Yamaha', ['Fascino 125', 'RayZR 125', 'Aerox 155'], 'petrol', 'cvt'),
  ...list('two_wheeler', 'Yamaha', ['FZ-S', 'FZ-X', 'MT-15', 'R15 V4'], 'petrol', 'manual'),
  ...list('two_wheeler', 'KTM', ['Duke 125', 'Duke 200', 'Duke 250', 'Duke 390', 'RC 200', 'RC 390', 'Adventure 250', 'Adventure 390'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Triumph', ['Speed 400', 'Speed T4', 'Scrambler 400 X'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Jawa / Yezdi', ['Jawa 42', 'Jawa 42 FJ', 'Jawa Perak', 'Yezdi Roadster', 'Yezdi Scrambler', 'Yezdi Adventure'], 'petrol', 'manual'),
  ...list('two_wheeler', 'Kawasaki', ['Ninja 300', 'Ninja 500', 'Z900'], 'petrol', 'manual'),
  ...list('two_wheeler', 'BMW Motorrad', ['G 310 R', 'G 310 GS', 'G 310 RR'], 'petrol', 'manual'),

  // ======================== BUSES ========================
  ...list('bus', 'Tata Motors', ['Starbus Urban', 'Starbus Ultra', 'Magna Coach', 'Marcopolo', 'Cityride'], 'diesel', 'manual'),
  e('bus', 'Tata Motors', 'Starbus EV', 'electric', 'single_speed', 250, 'CCS2'),
  ...list('bus', 'Ashok Leyland', ['Viking', 'Cheetah', 'Oyster', 'Lynx', '12M Coach'], 'diesel', 'manual'),
  e('bus', 'Ashok Leyland', 'Switch EiV 12', 'electric', 'single_speed', 240, 'CCS2'),
  ...list('bus', 'Volvo', ['9400', '9600', 'B8R', 'B11R'], 'diesel', 'automatic'),
  ...list('bus', 'BharatBenz', ['1017 Coach', '1624 Coach', '1824 Coach'], 'diesel', 'manual'),
  ...list('bus', 'Eicher', ['Skyline Pro', 'Starline', 'Intercity Coach'], 'diesel', 'manual'),
  ...list('bus', 'Force Motors', ['Traveller 12 Seater', 'Traveller 17 Seater', 'Traveller 26 Seater', 'Urbania', 'Monobus'], 'diesel', 'manual'),
  ...list('bus', 'Scania', ['Metrolink HD'], 'diesel', 'automatic'),
  e('bus', 'Olectra', 'K9 EV', 'electric', 'single_speed', 300, 'CCS2'),
  e('bus', 'Olectra', 'C9 EV', 'electric', 'single_speed', 280, 'CCS2'),

  // ======================== TRUCKS & COMMERCIAL ========================
  ...list('truck', 'Tata Motors', ['Ace Gold', 'Intra V30', 'Intra V50', 'Yodha', '407 Gold', 'LPT 1512', 'Ultra T.7', 'Signa 2823', 'Signa 4825', 'Prima 5530.S'], 'diesel', 'manual'),
  e('truck', 'Tata Motors', 'Ace EV', 'electric', 'single_speed', 21.3, 'CCS2'),
  ...list('truck', 'Ashok Leyland', ['Dost+', 'Bada Dost', 'Partner', 'Ecomet Star', 'Boss', 'AVTR 2820', 'AVTR 4825'], 'diesel', 'manual'),
  ...list('truck', 'Mahindra', ['Jeeto', 'Supro', 'Bolero Pik-Up', 'Bolero Maxi Truck', 'Furio 7', 'Blazo X 28', 'Blazo X 55'], 'diesel', 'manual'),
  ...list('truck', 'Eicher', ['Pro 2049', 'Pro 2059', 'Pro 3015', 'Pro 3019', 'Pro 6028', 'Pro 6048'], 'diesel', 'manual'),
  ...list('truck', 'BharatBenz', ['1217C', '1617R', '1923C', '2823C', '3528C', '5228TT'], 'diesel', 'manual'),
  ...list('truck', 'Volvo Trucks', ['FM 420', 'FMX 460', 'FH 540'], 'diesel', 'automatic'),
  ...list('truck', 'Isuzu', ['D-Max', 'V-Cross', 'S-Cab'], 'diesel', 'manual'),
  ...list('truck', 'Scania', ['R 500', 'G 460'], 'diesel', 'automatic'),
  ...list('truck', 'Force Motors', ['Traveller Delivery Van'], 'diesel', 'manual'),
];

export const CATEGORY_LABELS: Record<VehicleCategory | 'all', string> = {
  all: 'All',
  car: 'Car',
  ev: 'EV',
  two_wheeler: '2-Wheeler',
  bus: 'Bus',
  truck: 'Truck',
};

export function filterVehicleCatalog(query: string, categoryFilter: VehicleCategory | 'all' = 'all', limit = 40): VehicleCatalogEntry[] {
  const q = query.trim().toLowerCase();
  const pool = categoryFilter === 'all' ? VEHICLE_CATALOG : VEHICLE_CATALOG.filter((item) => item.category === categoryFilter);
  if (!q) return pool.slice(0, limit);

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored: Array<{ entry: VehicleCatalogEntry; score: number }> = [];

  for (const entry of pool) {
    const brand = entry.manufacturer.toLowerCase();
    const model = entry.model.toLowerCase();
    const full = `${brand} ${model}`;
    if (!tokens.every((t) => full.includes(t))) continue;

    let score = 0;
    if (model.startsWith(q)) score += 60;
    else if (full.startsWith(q)) score += 50;
    else if (brand.startsWith(q)) score += 40;
    if (model.includes(q)) score += 20;
    scored.push({ entry, score });
  }

  return scored
    .sort((a, b) => b.score - a.score || a.entry.manufacturer.localeCompare(b.entry.manufacturer) || a.entry.model.localeCompare(b.entry.model))
    .slice(0, limit)
    .map((s) => s.entry);
}
