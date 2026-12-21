import type { VehicleCategory } from '../types';

export interface MakeEntry {
  name: string;
  makeId?: number;
  source: 'nhtsa' | 'catalog' | 'both';
}

export interface ModelOption {
  model: string;
  make: string;
  source: 'nhtsa' | 'catalog';
}

// Supplemental real-world catalog for major Indian, Asian, European & EV brands
// absent or incomplete in US-only NHTSA vPIC records.
const SUPPLEMENTAL_CATALOG: Record<VehicleCategory, Record<string, string[]>> = {
  ev: {
    'Tata': ['Nexon EV', 'Tiago EV', 'Tigor EV', 'Punch EV', 'Curvv EV', 'Harrier EV', 'Xpres-T EV'],
    'Mahindra': ['XUV400 EV', 'BE 6', 'XEV 9e', 'eVerito'],
    'MG Motor': ['ZS EV', 'Comet EV', 'Windsor EV'],
    'Hyundai': ['Ioniq 5', 'Ioniq 6', 'Kona Electric', 'Creta Electric'],
    'Kia': ['EV6', 'EV9', 'EV3'],
    'BYD': ['Atto 3', 'Seal', 'eMAX 7', 'e6', 'Dolphin', 'Sealion 7'],
    'Citroen': ['eC3'],
    'Tesla': ['Model 3', 'Model Y', 'Model S', 'Model X', 'Cybertruck'],
    'BMW': ['iX1', 'i4', 'i5', 'i7', 'iX', 'iX3'],
    'Mercedes-Benz': ['EQA', 'EQB', 'EQE', 'EQS', 'EQS SUV', 'G 580 EQ'],
    'Audi': ['Q4 e-tron', 'Q8 e-tron', 'e-tron GT', 'RS e-tron GT'],
    'Volvo': ['EX30', 'EX40', 'EC40', 'EX90', 'C40 Recharge', 'XC40 Recharge'],
    'Porsche': ['Taycan', 'Macan Electric'],
    'Volkswagen': ['ID.3', 'ID.4', 'ID.5', 'ID.7', 'ID. Buzz'],
    'Nissan': ['Leaf', 'Ariya'],
    'Rivian': ['R1T', 'R1S'],
    'Lucid': ['Air', 'Gravity'],
    'Polestar': ['Polestar 2', 'Polestar 3', 'Polestar 4'],
    'Mini': ['Cooper Electric', 'Countryman Electric'],
    'Skoda': ['Enyaq iV', 'Elroq'],
    'Ather': ['450X', '450S', '450 Apex', 'Rizta'],
    'Ola Electric': ['S1 Pro', 'S1 Air', 'S1 X', 'Roadster'],
    'TVS': ['iQube', 'iQube ST', 'X'],
    'Bajaj': ['Chetak'],
    'Hero Vida': ['Vida V1 Pro', 'Vida V1 Plus', 'Vida V2'],
  },
  car: {
    'Maruti Suzuki': ['Swift', 'Baleno', 'Dzire', 'Brezza', 'Ertiga', 'Grand Vitara', 'Fronx', 'Wagon R', 'Alto K10', 'Celerio', 'Ignis', 'Ciaz', 'XL6', 'Jimny', 'Invicto', 'Eeco', 'S-Presso'],
    'Hyundai': ['Creta', 'Venue', 'i20', 'Grand i10 Nios', 'Verna', 'Exter', 'Alcazar', 'Tucson', 'Aura', 'Elantra', 'Sonata', 'Santa Fe', 'Palisade'],
    'Tata': ['Nexon', 'Punch', 'Harrier', 'Safari', 'Altroz', 'Tiago', 'Tigor', 'Curvv', 'Sierra'],
    'Mahindra': ['Thar', 'Thar Roxx', 'Scorpio-N', 'Scorpio Classic', 'XUV700', 'XUV 3XO', 'Bolero', 'Bolero Neo', 'Marazzo'],
    'Toyota': ['Innova Crysta', 'Innova Hycross', 'Fortuner', 'Urban Cruiser Hyryder', 'Glanza', 'Taisor', 'Hilux', 'Camry', 'Vellfire', 'Land Cruiser', 'Corolla', 'RAV4', 'Prius', 'Yaris'],
    'Honda': ['City', 'Amaze', 'Elevate', 'Civic', 'Accord', 'CR-V', 'HR-V', 'Pilot', 'Jazz', 'WR-V'],
    'Kia': ['Seltos', 'Sonet', 'Carens', 'Carnival', 'Syros', 'Telluride', 'Sportage', 'Sorento', 'K5'],
    'MG Motor': ['Hector', 'Hector Plus', 'Astor', 'Gloster', 'MG4', 'MG3'],
    'Skoda': ['Kushaq', 'Slavia', 'Kylaq', 'Kodiaq', 'Superb', 'Octavia'],
    'Volkswagen': ['Virtus', 'Taigun', 'Tiguan', 'Polo', 'Golf', 'Jetta', 'Passat'],
    'Renault': ['Kwid', 'Triber', 'Kiger', 'Duster'],
    'Nissan': ['Magnite', 'X-Trail', 'Qashqai', 'Altima', 'Sentra', 'Rogue', 'Pathfinder', 'GT-R'],
    'Citroen': ['C3', 'C3 Aircross', 'Basalt', 'C5 Aircross'],
    'Jeep': ['Compass', 'Meridian', 'Wrangler', 'Grand Cherokee'],
    'Ford': ['Endeavour', 'EcoSport', 'Mustang', 'F-150', 'Bronco', 'Explorer', 'Escape', 'Edge'],
    'BMW': ['2 Series', '3 Series', '5 Series', '7 Series', 'X1', 'X3', 'X5', 'X7', 'Z4', 'M340i'],
    'Mercedes-Benz': ['A-Class', 'C-Class', 'E-Class', 'S-Class', 'GLA', 'GLC', 'GLE', 'GLS', 'G-Class', 'AMG GT'],
    'Audi': ['A4', 'A6', 'A8', 'Q3', 'Q5', 'Q7', 'Q8'],
    'Volvo': ['XC40', 'XC60', 'XC90', 'S60', 'S90'],
    'Lexus': ['ES', 'NX', 'RX', 'LX', 'LM'],
    'Porsche': ['911', 'Cayenne', 'Macan', 'Panamera'],
    'Land Rover': ['Defender', 'Discovery', 'Discovery Sport', 'Range Rover', 'Range Rover Sport', 'Range Rover Velar', 'Range Rover Evoque'],
    'Suzuki': ['Swift', 'Vitara', 'Jimny', 'Baleno', 'Ignis'],
  },
  two_wheeler: {
    'Hero': ['Splendor Plus', 'HF Deluxe', 'Passion Plus', 'Glamour', 'Super Splendor', 'Xtreme 125R', 'Xtreme 160R', 'Xpulse 200', 'Destini 125', 'Pleasure Plus', 'Maestro Edge', 'Mavrick 440'],
    'Honda': ['Activa 6G', 'Activa 125', 'Dio', 'Shine 100', 'Shine 125', 'SP 125', 'Unicorn', 'Hornet 2.0', 'CB200X', 'Hness CB350', 'CB350RS', 'CB300R', 'CBR650R'],
    'TVS': ['Jupiter', 'Ntorq 125', 'Raider 125', 'Apache RTR 160', 'Apache RTR 200', 'Apache RR 310', 'Ronin', 'XL100', 'Radeon', 'Sport', 'Star City Plus', 'iQube'],
    'Bajaj': ['Pulsar 125', 'Pulsar 150', 'Pulsar N160', 'Pulsar NS200', 'Pulsar RS200', 'Pulsar N250', 'Pulsar NS400Z', 'Platina 100', 'CT 110X', 'Avenger 220', 'Dominar 400', 'Chetak'],
    'Royal Enfield': ['Classic 350', 'Hunter 350', 'Bullet 350', 'Meteor 350', 'Himalayan 450', 'Guerrilla 450', 'Interceptor 650', 'Continental GT 650', 'Super Meteor 650', 'Shotgun 650', 'Bear 650'],
    'Suzuki': ['Access 125', 'Burgman Street', 'Avenis', 'Gixxer', 'Gixxer SF', 'V-Strom SX', 'Hayabusa'],
    'Yamaha': ['FZ-S FI', 'MT-15', 'R15 V4', 'R3', 'Fascino 125', 'RayZR 125', 'Aerox 155'],
    'KTM': ['Duke 125', 'Duke 200', 'Duke 250', 'Duke 390', 'RC 200', 'RC 390', 'Adventure 250', 'Adventure 390'],
    'Triumph': ['Speed 400', 'Scrambler 400X', 'Speed T4', 'Street Triple', 'Tiger 900', 'Bonneville T120'],
    'Jawa': ['Jawa 42', 'Jawa 350', '42 Bobber', 'Perak'],
    'Yezdi': ['Roadster', 'Scrambler', 'Adventure'],
    'Kawasaki': ['Ninja 300', 'Ninja 500', 'Ninja ZX-6R', 'Z650', 'Z900', 'Versys 650'],
    'Ather': ['450X', '450S', '450 Apex', 'Rizta'],
    'Ola Electric': ['S1 Pro', 'S1 Air', 'S1 X'],
    'Harley-Davidson': ['X440', 'Sportster S', 'Nightster', 'Fat Boy'],
    'Ducati': ['Monster', 'Scrambler', 'Panigale V4', 'Multistrada V4'],
    'BMW Motorrad': ['G 310 R', 'G 310 GS', 'F 900 XR', 'R 1300 GS', 'S 1000 RR'],
  },
  bus: {
    'Tata Motors': ['Starbus', 'Starbus EV', 'Starbus Ultra', 'LP 410', 'LP 909', 'Magna', 'LPO 1618', 'Cityride'],
    'Ashok Leyland': ['Viking', 'Cheetah', 'Lynx', 'Sunshine', 'Oyster', 'Switch EiV 12', 'Falcon'],
    'Eicher': ['Starline 2050', 'Skyline Pro', 'Skyline 20.15', 'Pro 3009'],
    'Volvo': ['9400', '9600', 'B8R', 'B11R', '7900 Electric'],
    'BharatBenz': ['1017', '1624', '1824', 'OF 917'],
    'Force Motors': ['Traveller 3050', 'Traveller 3350', 'Traveller 4020', 'Urbania', 'Monobus'],
    'Mercedes-Benz': ['SHD 2436', 'OC 500', 'Sprinter Minibus', 'Tourismo'],
    'Scania': ['Metrolink', 'Touring', 'Citywide'],
    'Olectra': ['K6', 'K7', 'K9', 'C9'],
    'JBM': ['ECOLIFE', 'Citylife', 'Galaxy'],
  },
  truck: {
    'Tata Motors': ['Ace Gold', 'Intra V30', 'Intra V50', 'Yodha', '407 Gold', '709g LPT', 'LPT 1618', 'Prima 2830', 'Signa 3523', 'Signa 5530'],
    'Ashok Leyland': ['Dost+', 'Bada Dost', 'Partner', 'Ecomet 1215', 'Ecomet 1615', 'AVTR 2820', 'AVTR 4220', 'AVTR 5525'],
    'Mahindra': ['Jeeto', 'Supro', 'Bolero Pik-Up', 'Bolero Maxx', 'Furio 7', 'Furio 14', 'Blazo X 28', 'Blazo X 55'],
    'Eicher': ['Pro 2049', 'Pro 2059', 'Pro 2110', 'Pro 3015', 'Pro 6028', 'Pro 6048'],
    'BharatBenz': ['1217C', '1617R', '2823R', '3528CM', '5228TT', '5528TT'],
    'Volvo Trucks': ['FM 420', 'FMX 460', 'FH16'],
    'Isuzu': ['D-Max S-Cab', 'D-Max V-Cross', 'N-Series'],
    'Force Motors': ['Trax Cruiser', 'Traveller Delivery Van', 'Kargo King'],
    'Ford': ['F-150', 'F-250', 'F-350', 'Ranger'],
    'Mercedes-Benz': ['Actros', 'Arocs', 'Atego'],
  },
};

const ACRONYMS = new Set([
  'BMW', 'BYD', 'MG', 'KTM', 'TVS', 'GM', 'GMC', 'VW', 'RAM', 'AM', 'JBM',
  'EV', 'SUV', 'MPV', 'MAN', 'DAF', 'SRT', 'MINI', 'Gmc',
]);

function formatMakeName(raw: string): string {
  const clean = raw.trim().replace(/\s+/g, ' ');
  return clean
    .split(' ')
    .map((word) => {
      const upper = word.toUpperCase();
      if (ACRONYMS.has(upper)) return upper === 'MINI' ? 'Mini' : upper;
      if (word.includes('-')) {
        return word
          .split('-')
          .map((p) => (p.length <= 2 ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()))
          .join('-');
      }
      if (word.length <= 2 && /^[A-Za-z]+$/.test(word)) return upper;
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

const makesCache = new Map<VehicleCategory, { items: MakeEntry[]; source: 'nhtsa_and_catalog' | 'catalog_fallback' }>();
const modelsCache = new Map<string, { items: string[]; source: 'nhtsa_and_catalog' | 'catalog_fallback' }>();

function readSession<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeSession(key: string, value: unknown): void {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota errors
  }
}

function getVehicleTypes(category: VehicleCategory): string[] {
  if (category === 'two_wheeler') return ['motorcycle'];
  if (category === 'bus') return ['bus'];
  if (category === 'truck') return ['truck'];
  // NHTSA lists SUVs & crossovers under MPV and sedans/hatchbacks under Car.
  return ['car', 'multipurpose passenger vehicle (mpv)'];
}

export async function fetchMakesForCategory(
  category: VehicleCategory,
  signal?: AbortSignal,
): Promise<{ items: MakeEntry[]; source: 'nhtsa_and_catalog' | 'catalog_fallback' }> {
  const mem = makesCache.get(category);
  if (mem) return mem;

  const sessionKey = `rr-vpic-makes-v1-${category}`;
  const stored = readSession<{ items: MakeEntry[]; source: 'nhtsa_and_catalog' | 'catalog_fallback' }>(sessionKey);
  if (stored?.items?.length) {
    makesCache.set(category, stored);
    return stored;
  }

  const map = new Map<string, MakeEntry>();
  const catalogBrands = Object.keys(SUPPLEMENTAL_CATALOG[category] ?? {});
  for (const name of catalogBrands) {
    map.set(name.toLowerCase(), { name, source: 'catalog' });
  }

  let liveOk = false;
  try {
    const types = getVehicleTypes(category);
    const responses = await Promise.all(
      types.map(async (vt) => {
        const res = await fetch(
          `https://vpic.nhtsa.dot.gov/api/vehicles/GetMakesForVehicleType/${encodeURIComponent(vt)}?format=json`,
          { signal },
        );
        if (!res.ok) return [];
        const json = (await res.json()) as { Results?: Array<{ MakeId?: number; MakeName?: string }> };
        liveOk = true;
        return json.Results ?? [];
      }),
    );

    for (const list of responses) {
      for (const row of list) {
        if (!row.MakeName) continue;
        const formatted = formatMakeName(row.MakeName);
        if (formatted.length < 2 || formatted.length > 42) continue;
        const key = formatted.toLowerCase();
        const existing = map.get(key);
        if (existing) {
          map.set(key, { ...existing, makeId: existing.makeId ?? row.MakeId, source: 'both' });
        } else {
          map.set(key, { name: formatted, makeId: row.MakeId, source: 'nhtsa' });
        }
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }

  const items = Array.from(map.values()).sort((a, b) => {
    // Keep major catalog brands first for faster discovery, then alphabetical.
    const aPop = a.source === 'catalog' || a.source === 'both' ? 0 : 1;
    const bPop = b.source === 'catalog' || b.source === 'both' ? 0 : 1;
    if (aPop !== bPop) return aPop - bPop;
    return a.name.localeCompare(b.name);
  });

  const payload = {
    items,
    source: liveOk ? ('nhtsa_and_catalog' as const) : ('catalog_fallback' as const),
  };
  makesCache.set(category, payload);
  if (liveOk) writeSession(sessionKey, payload);
  return payload;
}

export async function fetchModelsForBrand(
  category: VehicleCategory,
  brandName: string,
  makeId?: number,
  signal?: AbortSignal,
): Promise<{ items: string[]; source: 'nhtsa_and_catalog' | 'catalog_fallback' }> {
  const normalized = brandName.trim();
  if (!normalized) return { items: [], source: 'catalog_fallback' };

  const cacheKey = `${category}::${normalized.toLowerCase()}::${makeId ?? 'name'}`;
  const mem = modelsCache.get(cacheKey);
  if (mem) return mem;

  const sessionKey = `rr-vpic-models-v1-${cacheKey}`;
  const stored = readSession<{ items: string[]; source: 'nhtsa_and_catalog' | 'catalog_fallback' }>(sessionKey);
  if (stored?.items?.length) {
    modelsCache.set(cacheKey, stored);
    return stored;
  }

  const seen = new Map<string, string>();
  const add = (m: string) => {
    const clean = m.trim();
    if (!clean) return;
    const k = clean.toLowerCase();
    if (!seen.has(k)) seen.set(k, clean);
  };

  // Match supplemental catalog case-insensitively
  const catMap = SUPPLEMENTAL_CATALOG[category] ?? {};
  for (const [k, models] of Object.entries(catMap)) {
    if (k.toLowerCase() === normalized.toLowerCase()) {
      models.forEach(add);
    }
  }
  // Also include matching car models when user selects EV (e.g. generic lookups)
  if (category === 'ev') {
    for (const [k, models] of Object.entries(SUPPLEMENTAL_CATALOG.car)) {
      if (k.toLowerCase() === normalized.toLowerCase()) {
        models.filter((m) => /ev|electric|e-|ioniq|eq|id\.|taycan|leaf|ariya/i.test(m)).forEach(add);
      }
    }
  }

  let liveOk = false;
  try {
    const url = makeId
      ? `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMakeId/${makeId}?format=json`
      : `https://vpic.nhtsa.dot.gov/api/vehicles/GetModelsForMake/${encodeURIComponent(normalized)}?format=json`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const json = (await res.json()) as {
        Results?: Array<{ Make_Name?: string; Model_Name?: string }>;
      };
      liveOk = true;
      for (const row of json.Results ?? []) {
        if (!row.Model_Name) continue;
        // Avoid substring trailer pollution (e.g. "MG" matching "TMG Trailer") when querying by name
        if (!makeId && row.Make_Name && row.Make_Name.trim().toLowerCase() !== normalized.toLowerCase()) {
          continue;
        }
        add(row.Model_Name);
      }
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
  }

  const items = Array.from(seen.values()).sort((a, b) => a.localeCompare(b));
  const payload = {
    items,
    source: liveOk ? ('nhtsa_and_catalog' as const) : ('catalog_fallback' as const),
  };
  modelsCache.set(cacheKey, payload);
  if (liveOk) writeSession(sessionKey, payload);
  return payload;
}

export function getAllCatalogModels(category: VehicleCategory): ModelOption[] {
  const catMap = SUPPLEMENTAL_CATALOG[category] ?? {};
  const list: ModelOption[] = [];
  for (const [make, models] of Object.entries(catMap)) {
    for (const model of models) {
      list.push({ model, make, source: 'catalog' });
    }
  }
  return list.sort((a, b) => a.model.localeCompare(b.model));
}
