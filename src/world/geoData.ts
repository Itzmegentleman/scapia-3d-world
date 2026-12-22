/**
 * Verified geographical reference data for Scapia 3D Digital Twin:
 * - Major Indian international airports with true lat/lon coordinates & runway headings
 * - International gateway airports
 * - Major Indian rivers (verified coarse polylines for cartographic rendering)
 * - Golden Quadrilateral / major national highway corridors
 * - Physiographic terrain elevation model (Himalayas, Western/Eastern Ghats, Deccan, Vindhya/Satpura, Thar)
 */

export interface AirportSpec {
  code: string;
  icao: string;
  name: string;
  city: string;
  lat: number;
  lon: number;
  elevationFt: number;
  /** Runway headings in degrees (true north clockwise). Each entry spawns a full runway strip. */
  runways: { label: string; headingDeg: number; lengthM: number; offsetX: number; offsetZ: number }[];
  layout: 'crossing' | 'parallel' | 'angled' | 'single';
  terminals: number;
  major: boolean;
}

export const MAJOR_AIRPORTS: AirportSpec[] = [
  {
    code: 'DEL',
    icao: 'VIDP',
    name: 'Indira Gandhi International Airport',
    city: 'Delhi NCR',
    lat: 28.5562,
    lon: 77.1000,
    elevationFt: 777,
    layout: 'parallel',
    terminals: 3,
    major: true,
    runways: [
      { label: '09/27', headingDeg: 94, lengthM: 3810, offsetX: 0.0, offsetZ: -0.14 },
      { label: '10/28', headingDeg: 105, lengthM: 4430, offsetX: 0.08, offsetZ: 0.0 },
      { label: '11/29', headingDeg: 108, lengthM: 4430, offsetX: 0.02, offsetZ: 0.17 },
    ],
  },
  {
    code: 'BOM',
    icao: 'VABB',
    name: 'Chhatrapati Shivaji Maharaj International Airport',
    city: 'Mumbai',
    lat: 19.0896,
    lon: 72.8656,
    elevationFt: 39,
    layout: 'crossing',
    terminals: 2,
    major: true,
    runways: [
      { label: '09/27', headingDeg: 89, lengthM: 3660, offsetX: 0.0, offsetZ: 0.02 },
      { label: '14/32', headingDeg: 141, lengthM: 2925, offsetX: -0.05, offsetZ: -0.02 },
    ],
  },
  {
    code: 'BLR',
    icao: 'VOBL',
    name: 'Kempegowda International Airport',
    city: 'Bengaluru',
    lat: 13.1986,
    lon: 77.7066,
    elevationFt: 3000,
    layout: 'parallel',
    terminals: 2,
    major: true,
    runways: [
      { label: '09L/27R', headingDeg: 91, lengthM: 4000, offsetX: 0.0, offsetZ: -0.12 },
      { label: '09R/27L', headingDeg: 91, lengthM: 4000, offsetX: 0.0, offsetZ: 0.12 },
    ],
  },
  {
    code: 'HYD',
    icao: 'VOHS',
    name: 'Rajiv Gandhi International Airport',
    city: 'Hyderabad',
    lat: 17.2403,
    lon: 78.4294,
    elevationFt: 2024,
    layout: 'parallel',
    terminals: 1,
    major: true,
    runways: [
      { label: '09R/27L', headingDeg: 91, lengthM: 4260, offsetX: 0.0, offsetZ: 0.1 },
      { label: '09L/27R', headingDeg: 91, lengthM: 3707, offsetX: 0.0, offsetZ: -0.08 },
    ],
  },
  {
    code: 'MAA',
    icao: 'VOMM',
    name: 'Chennai International Airport',
    city: 'Chennai',
    lat: 12.9941,
    lon: 80.1709,
    elevationFt: 52,
    layout: 'crossing',
    terminals: 2,
    major: true,
    runways: [
      { label: '07/25', headingDeg: 70, lengthM: 3658, offsetX: 0.0, offsetZ: 0.0 },
      { label: '12/30', headingDeg: 118, lengthM: 2890, offsetX: 0.04, offsetZ: 0.05 },
    ],
  },
  {
    code: 'CCU',
    icao: 'VECC',
    name: 'Netaji Subhas Chandra Bose International Airport',
    city: 'Kolkata',
    lat: 22.6547,
    lon: 88.4467,
    elevationFt: 16,
    layout: 'parallel',
    terminals: 1,
    major: true,
    runways: [
      { label: '01R/19L', headingDeg: 11, lengthM: 3627, offsetX: -0.07, offsetZ: 0.0 },
      { label: '01L/19R', headingDeg: 11, lengthM: 3199, offsetX: 0.07, offsetZ: 0.0 },
    ],
  },
  {
    code: 'COK',
    icao: 'VOCI',
    name: 'Cochin International Airport',
    city: 'Kochi',
    lat: 10.1520,
    lon: 76.4019,
    elevationFt: 30,
    layout: 'single',
    terminals: 3,
    major: false,
    runways: [{ label: '09/27', headingDeg: 89, lengthM: 3400, offsetX: 0, offsetZ: 0 }],
  },
  {
    code: 'PNQ',
    icao: 'VAPO',
    name: 'Pune International Airport',
    city: 'Pune',
    lat: 18.5822,
    lon: 73.9197,
    elevationFt: 1942,
    layout: 'single',
    terminals: 1,
    major: false,
    runways: [{ label: '10/28', headingDeg: 99, lengthM: 2540, offsetX: 0, offsetZ: 0 }],
  },
  {
    code: 'AMD',
    icao: 'VAAH',
    name: 'Sardar Vallabhbhai Patel International Airport',
    city: 'Ahmedabad',
    lat: 23.0772,
    lon: 72.6347,
    elevationFt: 189,
    layout: 'single',
    terminals: 2,
    major: false,
    runways: [{ label: '05/23', headingDeg: 47, lengthM: 3505, offsetX: 0, offsetZ: 0 }],
  },
  {
    code: 'GOI',
    icao: 'VOGO',
    name: 'Goa Dabolim Airport',
    city: 'Goa',
    lat: 15.3808,
    lon: 73.8314,
    elevationFt: 184,
    layout: 'single',
    terminals: 1,
    major: false,
    runways: [{ label: '08/26', headingDeg: 81, lengthM: 3458, offsetX: 0, offsetZ: 0 }],
  },
  {
    code: 'SXR',
    icao: 'VISR',
    name: 'Sheikh ul-Alam International Airport',
    city: 'Srinagar',
    lat: 33.9871,
    lon: 74.7742,
    elevationFt: 5429,
    layout: 'single',
    terminals: 1,
    major: false,
    runways: [{ label: '13/31', headingDeg: 132, lengthM: 3685, offsetX: 0, offsetZ: 0 }],
  },
  {
    code: 'GAU',
    icao: 'VEGT',
    name: 'Lokpriya Gopinath Bordoloi International Airport',
    city: 'Guwahati',
    lat: 26.1061,
    lon: 91.5859,
    elevationFt: 162,
    layout: 'single',
    terminals: 1,
    major: false,
    runways: [{ label: '02/20', headingDeg: 24, lengthM: 3110, offsetX: 0, offsetZ: 0 }],
  },
];

export const AIRPORT_BY_CITY = new Map(MAJOR_AIRPORTS.map((a) => [a.city, a]));
export const AIRPORT_BY_CODE = new Map(MAJOR_AIRPORTS.map((a) => [a.code, a]));

export interface GlobalHubCity {
  code: string;
  name: string;
  lat: number;
  lon: number;
  intensity: number; // 0.3..1.0 for night-light clustering
  primary?: boolean;
}

export const GLOBAL_GATEWAY_HUBS: GlobalHubCity[] = [
  { code: 'DXB', name: 'Dubai', lat: 25.2532, lon: 55.3657, intensity: 1.0, primary: true },
  { code: 'SIN', name: 'Singapore', lat: 1.3644, lon: 103.9915, intensity: 1.0, primary: true },
  { code: 'BKK', name: 'Bangkok', lat: 13.6900, lon: 100.7501, intensity: 0.95, primary: true },
  { code: 'LHR', name: 'London', lat: 51.4700, lon: -0.4543, intensity: 1.0, primary: true },
  { code: 'KUL', name: 'Kuala Lumpur', lat: 2.7456, lon: 101.7072, intensity: 0.85, primary: true },
  { code: 'MLE', name: 'Malé', lat: 4.1918, lon: 73.5291, intensity: 0.72, primary: true },
  { code: 'HND', name: 'Tokyo', lat: 35.5494, lon: 139.7798, intensity: 1.0, primary: true },
  { code: 'DPS', name: 'Bali', lat: -8.7482, lon: 115.1672, intensity: 0.78, primary: true },
  // Ambient global metropolis night-light anchors
  { code: 'CDG', name: 'Paris', lat: 48.86, lon: 2.35, intensity: 0.8 },
  { code: 'FRA', name: 'Frankfurt', lat: 50.11, lon: 8.68, intensity: 0.75 },
  { code: 'IST', name: 'Istanbul', lat: 41.01, lon: 28.98, intensity: 0.78 },
  { code: 'DOH', name: 'Doha', lat: 25.29, lon: 51.53, intensity: 0.75 },
  { code: 'RUH', name: 'Riyadh', lat: 24.71, lon: 46.68, intensity: 0.7 },
  { code: 'CAI', name: 'Cairo', lat: 30.04, lon: 31.24, intensity: 0.7 },
  { code: 'NBO', name: 'Nairobi', lat: -1.29, lon: 36.82, intensity: 0.5 },
  { code: 'JNB', name: 'Johannesburg', lat: -26.2, lon: 28.05, intensity: 0.6 },
  { code: 'HKG', name: 'Hong Kong', lat: 22.32, lon: 114.17, intensity: 0.9 },
  { code: 'PVG', name: 'Shanghai', lat: 31.23, lon: 121.47, intensity: 0.95 },
  { code: 'PEK', name: 'Beijing', lat: 39.9, lon: 116.4, intensity: 0.9 },
  { code: 'ICN', name: 'Seoul', lat: 37.56, lon: 126.98, intensity: 0.88 },
  { code: 'SYD', name: 'Sydney', lat: -33.87, lon: 151.21, intensity: 0.78 },
  { code: 'JFK', name: 'New York', lat: 40.71, lon: -74.01, intensity: 1.0 },
  { code: 'LAX', name: 'Los Angeles', lat: 34.05, lon: -118.24, intensity: 0.9 },
  { code: 'GRU', name: 'São Paulo', lat: -23.55, lon: -46.63, intensity: 0.8 },
];

/**
 * Verified coarse polylines ([lat, lon]) of India's major river systems.
 */
export const INDIA_RIVERS: { name: string; width: number; coords: [number, number][] }[] = [
  {
    name: 'Ganga',
    width: 1.9,
    coords: [
      [30.99, 78.93], [30.12, 78.29], [29.95, 78.16], [28.9, 78.08], [27.4, 79.6],
      [26.45, 80.33], [25.43, 81.84], [25.31, 83.01], [25.61, 85.14], [25.25, 87.0],
      [24.8, 87.92], [23.8, 88.25], [22.57, 88.34], [21.95, 88.2],
    ],
  },
  {
    name: 'Yamuna',
    width: 1.25,
    coords: [
      [31.01, 78.46], [30.44, 77.59], [29.4, 77.19], [28.61, 77.24], [27.18, 78.04],
      [26.7, 79.02], [25.92, 80.8], [25.43, 81.84],
    ],
  },
  {
    name: 'Brahmaputra',
    width: 2.0,
    coords: [
      [29.1, 95.3], [28.05, 95.32], [27.48, 94.9], [26.75, 94.15], [26.2, 91.74],
      [26.02, 90.0], [25.3, 89.72], [23.8, 89.78], [22.2, 90.6],
    ],
  },
  {
    name: 'Godavari',
    width: 1.45,
    coords: [
      [19.93, 73.53], [19.8, 75.3], [19.1, 77.3], [18.9, 79.2], [17.85, 80.9],
      [17.0, 81.77], [16.65, 82.25],
    ],
  },
  {
    name: 'Krishna',
    width: 1.35,
    coords: [
      [17.92, 73.66], [16.8, 74.6], [16.3, 76.2], [16.2, 77.8], [16.5, 80.6],
      [15.85, 81.0],
    ],
  },
  {
    name: 'Narmada',
    width: 1.25,
    coords: [
      [22.67, 81.76], [23.1, 79.9], [22.6, 77.7], [22.18, 75.7], [21.7, 73.0],
      [21.64, 72.6],
    ],
  },
  {
    name: 'Kaveri',
    width: 1.15,
    coords: [
      [12.39, 75.5], [12.42, 76.6], [11.95, 77.7], [10.81, 78.69], [10.95, 79.85],
    ],
  },
  {
    name: 'Mahanadi',
    width: 1.25,
    coords: [
      [20.4, 81.9], [21.3, 83.2], [21.46, 83.97], [20.46, 85.88], [20.28, 86.65],
    ],
  },
  {
    name: 'Indus',
    width: 1.6,
    coords: [
      [34.16, 77.58], [34.5, 76.0], [35.4, 74.6], [33.8, 72.3], [31.5, 71.0],
      [28.9, 70.3], [26.8, 68.1], [24.0, 67.6],
    ],
  },
];

/**
 * Major Indian Highway corridors (Golden Quadrilateral & North-South / East-West links).
 */
export const INDIA_HIGHWAYS: [number, number][][] = [
  // DEL - JAI - AMD - BOM
  [[28.61, 77.21], [26.91, 75.79], [24.59, 73.71], [23.02, 72.57], [21.17, 72.83], [19.08, 72.88]],
  // BOM - PNQ - BLR - MAA
  [[19.08, 72.88], [18.52, 73.86], [15.85, 74.5], [12.97, 77.59], [13.08, 80.27]],
  // DEL - LKO - PAT - CCU
  [[28.61, 77.21], [26.85, 80.95], [25.31, 83.01], [25.61, 85.14], [22.57, 88.36]],
  // CCU - BBI - VTZ - MAA
  [[22.57, 88.36], [20.3, 85.82], [17.69, 83.22], [16.5, 80.65], [13.08, 80.27]],
  // DEL - BHO - NAG - HYD - BLR
  [[28.61, 77.21], [27.18, 78.01], [23.26, 77.41], [21.15, 79.09], [17.39, 78.49], [12.97, 77.59]],
  // BLR - CJB - COK - TRV
  [[12.97, 77.59], [11.02, 76.96], [9.93, 76.27], [8.52, 76.94]],
  // BOM - IDR - BHO
  [[19.08, 72.88], [22.72, 75.86], [23.26, 77.41]],
  // CCU - GAU
  [[22.57, 88.36], [26.72, 88.43], [26.11, 91.59]],
];

/**
 * Bank partner headquarters anchors for Capital & Banks geographical layer.
 */
export const BANK_PARTNER_HUBS = [
  { name: 'Federal Bank', code: 'FED', hq: 'Kochi (Aluva)', lat: 10.1076, lon: 76.3516 },
  { name: 'BOBCARD', code: 'BOB', hq: 'Mumbai', lat: 19.0760, lon: 72.8777 },
  { name: 'Axis Bank', code: 'AXS', hq: 'Mumbai (BKC)', lat: 19.0653, lon: 72.8687 },
];

/**
 * Deterministic 2D value noise for natural terrain micro-relief.
 */
function hash2(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function noise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm2D(x: number, y: number, octaves = 4): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    val += amp * noise2D(x * freq, y * freq);
    freq *= 2.04;
    amp *= 0.48;
  }
  return val;
}

/**
 * Evaluates normalized physiographic elevation [0..1] for India & South Asia
 * at any real (lat, lon) coordinate. Used consistently across vertex displacement,
 * terrain albedo biome shading, and bump maps.
 */
export function sampleIndiaElevation(lat: number, lon: number): {
  elev: number;
  himalaya: number;
  ghats: number;
  deccan: number;
  thar: number;
} {
  // Himalayas / Karakoram / Tibetan plateau sweeping NW -> SE arc
  const himCurveLat = 34.4 - Math.max(0, lon - 72.5) * 0.34;
  const himDist = Math.abs(lat - himCurveLat) / (lon > 73 && lon < 97 ? 2.6 : 1.0);
  const himRange = lon >= 71 && lon <= 99 ? Math.exp(-himDist * himDist * 0.85) : 0;
  const tibetMask = lat > himCurveLat + 0.5 && lon > 76 && lon < 98 ? Math.min(1, (lat - himCurveLat) / 3.5) : 0;
  const karakoram = Math.exp(-((lat - 35.8) ** 2 / 4.2 + (lon - 75.5) ** 2 / 14.0));
  const himalaya = Math.min(1, Math.max(himRange, tibetMask * 0.72, karakoram));

  // Western Ghats escarpment (runs ~21N/73.5E down to 8.5N/77.2E)
  let ghats = 0;
  if (lat >= 8.2 && lat <= 21.6) {
    const t = (21.6 - lat) / (21.6 - 8.2);
    const wgLon = 73.3 + t * 3.7;
    const d = Math.abs(lon - wgLon);
    ghats = Math.exp(-(d * d) / 0.55);
  }

  // Eastern Ghats ridge
  let eGhats = 0;
  if (lat >= 11.5 && lat <= 21.0) {
    const t = (21.0 - lat) / 9.5;
    const egLon = 85.2 - t * 6.5;
    const d = Math.abs(lon - egLon);
    eGhats = Math.exp(-(d * d) / 0.9) * 0.5;
  }

  // Deccan Plateau interior tableland
  const decD = ((lat - 17.5) / 5.4) ** 2 + ((lon - 77.2) / 4.4) ** 2;
  const deccan = Math.exp(-decD * 0.85) * 0.52;

  // Vindhya / Satpura central belt
  const vindhya = Math.exp(-(((lat - 22.4) / 1.5) ** 2 + ((lon - 78.0) / 5.6) ** 2)) * 0.34;

  // Aravalli hills (SW -> NE Rajasthan)
  const aravDist = Math.abs(lat - (24.0 + (lon - 72.5) * 0.92));
  const aravalli = lon >= 72 && lon <= 77 && lat >= 23.5 && lat <= 29 ? Math.exp(-aravDist * aravDist * 1.4) * 0.25 : 0;

  // Thar Desert basin mask
  const thar = Math.exp(-(((lat - 26.7) / 3.0) ** 2 + ((lon - 71.3) / 2.8) ** 2));

  // Northeast Meghalaya / Naga hills
  const neHills = Math.exp(-(((lat - 25.5) / 2.6) ** 2 + ((lon - 93.5) / 3.0) ** 2)) * 0.42;

  // Multi-octave ridged multifractal mountain noise for authentic jagged Himalayan peaks
  const ridgeA = 1 - Math.abs(fbm2D(lon * 0.48 + 3.1, lat * 0.48 + 7.2, 4) * 2 - 1);
  const ridgeB = 1 - Math.abs(fbm2D(lon * 1.15 + 14.3, lat * 1.15 + 2.8, 3) * 2 - 1);
  const ridgedPeaks = Math.pow(ridgeA, 1.8) * 0.65 + Math.pow(ridgeB, 2.2) * 0.35;

  const micro = fbm2D(lon * 0.55 + 11.3, lat * 0.55 + 4.7, 4);
  const fine = fbm2D(lon * 1.65 + 2.1, lat * 1.65 + 9.4, 3);

  const elev = Math.min(
    1,
    Math.max(
      0.02,
      himalaya * (0.28 + ridgedPeaks * 0.68) +
        ghats * (0.22 + ridgeB * 0.16) +
        eGhats * (0.14 + ridgeB * 0.1) +
        deccan * 0.2 +
        vindhya * (0.65 + ridgeA * 0.35) +
        aravalli * (0.7 + ridgeB * 0.3) +
        neHills * (0.65 + ridgeA * 0.35) +
        micro * 0.11 +
        fine * 0.04
    )
  );

  return { elev, himalaya, ghats, deccan, thar };
}
