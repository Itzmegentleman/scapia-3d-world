import * as THREE from 'three';
import * as topojson from 'topojson-client';
import world from 'world-atlas/countries-50m.json';
import {
  AirportSelection,
  FlightTelemetry,
  ScapiaWorldDataset,
  formatIN,
  getCityAt,
  getRouteAt,
} from '../data';
import { GEO_PALETTE, TOKENS } from '../theme';
import {
  AircraftInstance,
  buildAircraftInstance,
  computeFlightKinematics,
  createSharedAircraftAssets,
} from './aircraftModel';
import {
  AirportSpec,
  INDIA_HIGHWAYS,
  INDIA_RIVERS,
  MAJOR_AIRPORTS,
  sampleIndiaElevation,
} from './geoData';

// Local flat tangent projection covering South Asia (lon 62..99, lat 4..38)
export const INDIA_MIN_LON = 62;
export const INDIA_MAX_LON = 99;
export const INDIA_MIN_LAT = 4;
export const INDIA_MAX_LAT = 38;
export const INDIA_WORLD_W = 46;
export const INDIA_WORLD_D = 42;
export const INDIA_ELEV_SCALE = 3.2;

export function geoToTwinXZ(lat: number, lon: number): [number, number] {
  const u = (lon - INDIA_MIN_LON) / (INDIA_MAX_LON - INDIA_MIN_LON);
  const v = (INDIA_MAX_LAT - lat) / (INDIA_MAX_LAT - INDIA_MIN_LAT);
  return [(u - 0.5) * INDIA_WORLD_W, (v - 0.5) * INDIA_WORLD_D];
}

export function getTerrainHeightAt(lat: number, lon: number, isIndia = true): number {
  const { elev } = sampleIndiaElevation(lat, lon);
  return (isIndia ? 0.14 : 0.08) + elev * INDIA_ELEV_SCALE * (isIndia ? 1 : 0.62);
}

interface TopologyLike {
  type: 'Topology';
  objects: { countries: unknown };
}

interface GeoFeature {
  type: 'Feature';
  id?: string | number;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

function drawRingUV(ctx: CanvasRenderingContext2D, ring: number[][], size: number) {
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    const x = ((lon - INDIA_MIN_LON) / (INDIA_MAX_LON - INDIA_MIN_LON)) * size;
    const y = ((INDIA_MAX_LAT - lat) / (INDIA_MAX_LAT - INDIA_MIN_LAT)) * size;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function createWindowFacadeTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1E2126';
  ctx.fillRect(0, 0, 128, 256);
  for (let y = 4; y < 252; y += 10) {
    const floorSeed = Math.sin(y * 19.7) * 43758.5453;
    const fl = floorSeed - Math.floor(floorSeed);
    ctx.fillStyle = fl > 0.6 ? 'rgba(255, 206, 140, 0.35)' : 'rgba(130, 165, 205, 0.14)';
    ctx.fillRect(0, y, 128, 5);
    for (let x = 3; x < 125; x += 12) {
      const lit = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const frac = lit - Math.floor(lit);
      ctx.fillStyle = frac > 0.72 ? '#FFE3B0' : frac > 0.45 ? '#D28F4A' : frac > 0.25 ? '#485A6C' : '#14181E';
      ctx.fillRect(x, y + 1, 8, 5);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createRunwayTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = GEO_PALETTE.asphalt;
  ctx.fillRect(0, 0, 512, 64);

  // Subtle tire rubber skid zone
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(64, 18, 96, 28);
  ctx.fillRect(352, 18, 96, 28);

  // Edge stripes
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(0, 4, 512, 2);
  ctx.fillRect(0, 58, 512, 2);

  // Threshold piano keys (both ends)
  for (let i = 0; i < 6; i++) {
    const y = 10 + i * 8;
    ctx.fillRect(8, y, 22, 4);
    ctx.fillRect(482, y, 22, 4);
  }
  // Touchdown bars
  ctx.fillRect(58, 12, 18, 10);
  ctx.fillRect(58, 42, 18, 10);
  ctx.fillRect(436, 12, 18, 10);
  ctx.fillRect(436, 42, 18, 10);

  // Centerline dashes
  for (let x = 90; x < 420; x += 26) {
    ctx.fillRect(x, 30.5, 14, 3);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createIndiaTerrainTextures(): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  maskCanvas: HTMLCanvasElement;
  indiaMaskCanvas: HTMLCanvasElement;
} {
  const size = 1024;

  // Mask canvas for land vs ocean & India vs neighbors
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = size;
  maskCanvas.height = size;
  const mctx = maskCanvas.getContext('2d')!;
  mctx.fillStyle = '#000000';
  mctx.fillRect(0, 0, size, size);

  const indiaMaskCanvas = document.createElement('canvas');
  indiaMaskCanvas.width = size;
  indiaMaskCanvas.height = size;
  const imctx = indiaMaskCanvas.getContext('2d')!;
  imctx.fillStyle = '#000000';
  imctx.fillRect(0, 0, size, size);

  const topo = world as unknown as Parameters<typeof topojson.feature>[0];
  const countriesObj = (topo as unknown as TopologyLike).objects.countries as Parameters<
    typeof topojson.feature
  >[1];
  const fc = topojson.feature(topo, countriesObj) as unknown as { features: GeoFeature[] };

  for (const feat of fc.features) {
    const isIndia = String(feat.id) === '356';
    const polygons =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates as number[][][]]
        : (feat.geometry.coordinates as number[][][][]);
    mctx.fillStyle = '#FFFFFF';
    mctx.beginPath();
    for (const poly of polygons) if (poly[0]) drawRingUV(mctx, poly[0], size);
    mctx.fill();

    if (isIndia) {
      imctx.fillStyle = '#FFFFFF';
      imctx.beginPath();
      for (const poly of polygons) if (poly[0]) drawRingUV(imctx, poly[0], size);
      imctx.fill();
    }
  }

  // Smooth coastal feather mask so terrain vertices transition naturally into the sea without jagged stair-steps
  const smoothMaskCanvas = document.createElement('canvas');
  smoothMaskCanvas.width = size;
  smoothMaskCanvas.height = size;
  const smctx = smoothMaskCanvas.getContext('2d')!;
  smctx.filter = 'blur(9px)';
  smctx.drawImage(maskCanvas, 0, 0);
  smctx.filter = 'none';

  const maskData = mctx.getImageData(0, 0, size, size).data;
  const indiaData = imctx.getImageData(0, 0, size, size).data;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const actx = albedoCanvas.getContext('2d')!;
  const aImg = actx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  const bImg = bctx.createImageData(size, size);

  for (let py = 0; py < size; py++) {
    const lat = INDIA_MAX_LAT - (py / (size - 1)) * (INDIA_MAX_LAT - INDIA_MIN_LAT);
    for (let px = 0; px < size; px++) {
      const lon = INDIA_MIN_LON + (px / (size - 1)) * (INDIA_MAX_LON - INDIA_MIN_LON);
      const i = (py * size + px) * 4;
      const isLand = maskData[i] > 120;
      const isIndia = indiaData[i] > 120;

      if (!isLand) {
        // Bathymetric ocean shelf gradient
        const coastalLat = Math.max(0, (lat - 4) / 22);
        aImg.data[i] = Math.round(13 + coastalLat * 6);
        aImg.data[i + 1] = Math.round(19 + coastalLat * 10);
        aImg.data[i + 2] = Math.round(28 + coastalLat * 12);
        aImg.data[i + 3] = 255;
        bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = 0;
        bImg.data[i + 3] = 255;
        continue;
      }

      const { elev, himalaya, ghats, deccan, thar } = sampleIndiaElevation(lat, lon);
      // Rich realistic satellite-topographic relief palette: emerald-olive plains, ochre Thar, warm basalt Deccan, snowy Himalayas
      let r = 46 + elev * 58;
      let g = 66 + elev * 52;
      let b = 44 + elev * 36;

      if (isIndia) {
        r += 14;
        g += 20;
        b += 10;
      } else {
        r *= 0.52;
        g *= 0.54;
        b *= 0.58;
      }

      // Thar desert warm golden-sand gradient
      r += thar * (isIndia ? 76 : 36);
      g += thar * (isIndia ? 46 : 22);
      b += thar * (isIndia ? 8 : 4);

      // Deccan basalt plateau subtle amber-brown elevation warmth
      r += deccan * 24;
      g += deccan * 10;
      b -= deccan * 4;

      // Western Ghats lush emerald ridge depth
      r += ghats * 8;
      g += ghats * 32;
      b += ghats * 10;

      // Himalayan snow / granite crest above high elevation
      if (himalaya > 0.32) {
        const snow = Math.min(1, (himalaya - 0.32) * 1.55 * (0.68 + elev * 0.6));
        r = r * (1 - snow) + 226 * snow;
        g = g * (1 - snow) + 230 * snow;
        b = b * (1 - snow) + 236 * snow;
      }

      aImg.data[i] = Math.max(0, Math.min(255, Math.round(r)));
      aImg.data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
      aImg.data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
      aImg.data[i + 3] = 255;

      const bVal = Math.max(0, Math.min(255, Math.round(elev * 255)));
      bImg.data[i] = bImg.data[i + 1] = bImg.data[i + 2] = bVal;
      bImg.data[i + 3] = 255;
    }
  }

  actx.putImageData(aImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  // Draw major verified rivers cleanly onto terrain albedo
  actx.lineCap = 'round';
  actx.lineJoin = 'round';
  for (const river of INDIA_RIVERS) {
    actx.strokeStyle = GEO_PALETTE.riverWater;
    actx.lineWidth = river.width * 1.4;
    actx.beginPath();
    river.coords.forEach(([lat, lon], idx) => {
      const x = ((lon - INDIA_MIN_LON) / (INDIA_MAX_LON - INDIA_MIN_LON)) * size;
      const y = ((INDIA_MAX_LAT - lat) / (INDIA_MAX_LAT - INDIA_MIN_LAT)) * size;
      if (idx === 0) actx.moveTo(x, y);
      else actx.lineTo(x, y);
    });
    actx.stroke();
  }

  // Draw Golden Quadrilateral & major highway network
  for (const hw of INDIA_HIGHWAYS) {
    actx.strokeStyle = 'rgba(200, 168, 138, 0.36)';
    actx.lineWidth = 1.2;
    actx.beginPath();
    hw.forEach(([lat, lon], idx) => {
      const x = ((lon - INDIA_MIN_LON) / (INDIA_MAX_LON - INDIA_MIN_LON)) * size;
      const y = ((INDIA_MAX_LAT - lat) / (INDIA_MAX_LAT - INDIA_MIN_LAT)) * size;
      if (idx === 0) actx.moveTo(x, y);
      else actx.lineTo(x, y);
    });
    actx.stroke();
  }

  // Crisp coastlines & India national boundary line
  for (const feat of fc.features) {
    const isIndia = String(feat.id) === '356';
    const polygons =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates as number[][][]]
        : (feat.geometry.coordinates as number[][][][]);
    actx.strokeStyle = isIndia ? 'rgba(255, 210, 184, 0.85)' : 'rgba(185, 180, 174, 0.25)';
    actx.lineWidth = isIndia ? 1.8 : 0.7;
    for (const poly of polygons) {
      if (!poly[0]) continue;
      actx.beginPath();
      drawRingUV(actx, poly[0], size);
      actx.stroke();
    }
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 8;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.anisotropy = 4;

  return { albedo, bump, maskCanvas: smoothMaskCanvas, indiaMaskCanvas };
}

function createIndiaRiskHeatmap(data: ScapiaWorldDataset, monthIndex: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cities = getCityAt(data, monthIndex);
  for (const c of cities) {
    const x = ((c.lon - INDIA_MIN_LON) / (INDIA_MAX_LON - INDIA_MIN_LON)) * size;
    const y = ((INDIA_MAX_LAT - c.lat) / (INDIA_MAX_LAT - INDIA_MIN_LAT)) * size;
    const norm = Math.max(0, Math.min(1, (c.dpd30Pct - 1.8) / 2.6));
    const r = 24 + norm * 38;
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    if (norm < 0.35) {
      grad.addColorStop(0, 'rgba(31, 157, 116, 0.65)');
      grad.addColorStop(1, 'rgba(31, 157, 116, 0)');
    } else if (norm < 0.62) {
      grad.addColorStop(0, 'rgba(250, 144, 82, 0.72)');
      grad.addColorStop(1, 'rgba(250, 144, 82, 0)');
    } else if (norm < 0.8) {
      grad.addColorStop(0, 'rgba(206, 62, 0, 0.82)');
      grad.addColorStop(1, 'rgba(206, 62, 0, 0)');
    } else {
      grad.addColorStop(0, 'rgba(215, 38, 61, 0.90)');
      grad.addColorStop(0.5, 'rgba(206, 62, 0, 0.45)');
      grad.addColorStop(1, 'rgba(215, 38, 61, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface IndiaTwinLabelSpec {
  id: string;
  code: string;
  name: string;
  metric: string;
  worldPos: THREE.Vector3;
  kind: 'airport' | 'city';
  value: string;
  isRisk?: boolean;
}

export interface IndiaTwinHit {
  kind: 'airport' | 'city' | 'flight' | 'route';
  value: string;
  label: string;
  routeIndex?: number;
}

export interface BuiltIndiaTwinHandle {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  getLabelSpecs: () => IndiaTwinLabelSpec[];
  getAirportInfo: (code: string) => AirportSelection | null;
  getTelemetryForRoute: (routeIndex: number) => FlightTelemetry | null;
  getCityWorldPos: (cityName: string) => THREE.Vector3 | null;
  getAirportWorldPos: (code: string) => THREE.Vector3 | null;
  updateState: (params: {
    data: ScapiaWorldDataset;
    monthIndex: number;
    riskMode: boolean;
    selectedCity: string | null;
    selectedAirport: string | null;
    selectedRouteIndex: number | null;
  }) => void;
  tick: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function buildIndiaDigitalTwin(initialData: ScapiaWorldDataset): BuiltIndiaTwinHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // 1. Displaced High-Resolution 3D India Terrain Mesh (148×148 segments)
  const { albedo, bump, maskCanvas, indiaMaskCanvas } = createIndiaTerrainTextures();
  track(albedo);
  track(bump);

  const segs = 148;
  const terrainGeo = track(new THREE.PlaneGeometry(INDIA_WORLD_W, INDIA_WORLD_D, segs, segs));
  terrainGeo.rotateX(-Math.PI / 2);

  const maskCtx = maskCanvas.getContext('2d')!;
  const mPixels = maskCtx.getImageData(0, 0, maskCanvas.width, maskCanvas.height).data;
  const indiaCtx = indiaMaskCanvas.getContext('2d')!;
  const iPixels = indiaCtx.getImageData(0, 0, indiaMaskCanvas.width, indiaMaskCanvas.height).data;

  const posAttr = terrainGeo.attributes.position as THREE.BufferAttribute;
  const uvAttr = terrainGeo.attributes.uv as THREE.BufferAttribute;
  const sampleH = (x: number, z: number): number => {
    const u = Math.max(0, Math.min(1, x / INDIA_WORLD_W + 0.5));
    const v = Math.max(0, Math.min(1, z / INDIA_WORLD_D + 0.5));
    const px = Math.min(maskCanvas.width - 1, Math.floor(u * maskCanvas.width));
    const py = Math.min(maskCanvas.height - 1, Math.floor(v * maskCanvas.height));
    const idx = (py * maskCanvas.width + px) * 4;
    const isLand = mPixels[idx] > 40;
    const isIndia = iPixels[idx] > 120;
    if (!isLand) return 0;
    const coastFade = Math.min(1, mPixels[idx] / 235);
    const lat = INDIA_MAX_LAT - v * (INDIA_MAX_LAT - INDIA_MIN_LAT);
    const lon = INDIA_MIN_LON + u * (INDIA_MAX_LON - INDIA_MIN_LON);
    return getTerrainHeightAt(lat, lon, isIndia) * coastFade;
  };

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const u = uvAttr.getX(i);
    const v = 1 - uvAttr.getY(i);
    const px = Math.min(maskCanvas.width - 1, Math.floor(u * maskCanvas.width));
    const py = Math.min(maskCanvas.height - 1, Math.floor(v * maskCanvas.height));
    const pIdx = (py * maskCanvas.width + px) * 4;
    const isLand = mPixels[pIdx] > 40;
    const isIndia = iPixels[pIdx] > 120;
    if (isLand) {
      const coastFade = Math.min(1, mPixels[pIdx] / 235);
      const lat = INDIA_MAX_LAT - v * (INDIA_MAX_LAT - INDIA_MIN_LAT);
      const lon = INDIA_MIN_LON + u * (INDIA_MAX_LON - INDIA_MIN_LON);
      posAttr.setY(i, getTerrainHeightAt(lat, lon, isIndia) * coastFade);
    } else {
      posAttr.setY(i, 0);
    }
  }
  terrainGeo.computeVertexNormals();

  const terrainMat = track(
    new THREE.MeshStandardMaterial({
      map: albedo,
      bumpMap: bump,
      bumpScale: 0.42,
      roughness: 0.84,
      metalness: 0.08,
    })
  );
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  terrainMesh.castShadow = true;
  group.add(terrainMesh);

  // Subtle dark surrounding ocean plane to prevent visible edges
  const oceanPlaneGeo = track(new THREE.PlaneGeometry(180, 180));
  oceanPlaneGeo.rotateX(-Math.PI / 2);
  const oceanPlane = new THREE.Mesh(
    oceanPlaneGeo,
    track(
      new THREE.MeshStandardMaterial({
        color: '#0D1C2B',
        roughness: 0.24,
        metalness: 0.65,
        envMapIntensity: 1.25,
      })
    )
  );
  oceanPlane.position.y = -0.02;
  oceanPlane.receiveShadow = true;
  group.add(oceanPlane);

  // Risk Heatmap Overlay draped over displaced terrain geometry
  let riskTex = createIndiaRiskHeatmap(initialData, 23);
  const riskGeo = track(terrainGeo.clone());
  const riskMat = track(
    new THREE.MeshBasicMaterial({
      map: riskTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const riskOverlay = new THREE.Mesh(riskGeo, riskMat);
  riskOverlay.position.y = 0.04;
  group.add(riskOverlay);

  // 2. Detailed Procedural Urban City Skylines (Instanced realistic buildings with glass facade textures!)
  const facadeTex = track(createWindowFacadeTex());
  const boxUnit = track(new THREE.BoxGeometry(1, 1, 1));
  boxUnit.translate(0, 0.5, 0);

  const bldgMat = track(
    new THREE.MeshStandardMaterial({
      map: facadeTex,
      emissiveMap: facadeTex,
      emissive: new THREE.Color('#FFBE78'),
      emissiveIntensity: 0.56,
      roughness: 0.34,
      metalness: 0.55,
    })
  );
  // Warm twilight city-light radial glow pools beneath each major metro
  const glowC = document.createElement('canvas');
  glowC.width = 128;
  glowC.height = 128;
  const gCtx = glowC.getContext('2d')!;
  const gg = gCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
  gg.addColorStop(0, 'rgba(255, 180, 96, 0.55)');
  gg.addColorStop(0.55, 'rgba(206, 86, 18, 0.16)');
  gg.addColorStop(1, 'rgba(0,0,0,0)');
  gCtx.fillStyle = gg;
  gCtx.fillRect(0, 0, 128, 128);
  const cityGlowTex = track(new THREE.CanvasTexture(glowC));
  cityGlowTex.colorSpace = THREE.SRGBColorSpace;
  const cityGlowMat = track(
    new THREE.MeshBasicMaterial({ map: cityGlowTex, transparent: true, depthWrite: false })
  );
  const roofMat = track(new THREE.MeshStandardMaterial({ color: '#3E3F42', roughness: 0.85, metalness: 0.1 }));

  // Build realistic varied urban footprints per city (not identical cylinders!)
  const cityPosMap = new Map<string, THREE.Vector3>();
  const buildingTransforms: { mat: THREE.Matrix4; color: THREE.Color }[] = [];
  const penthouseTransforms: THREE.Matrix4[] = [];
  const dummy = new THREE.Object3D();

  initialData.cities.forEach((c, cIdx) => {
    const [cx, cz] = geoToTwinXZ(c.lat, c.lon);
    const cy = sampleH(cx, cz);
    cityPosMap.set(c.name, new THREE.Vector3(cx, cy, cz));

    const bCount = c.tier === 1 ? 34 : c.tier === 2 ? 16 : 8;
    const spread = c.tier === 1 ? 0.72 : c.tier === 2 ? 0.44 : 0.28;

    const halo = new THREE.Mesh(
      track(new THREE.PlaneGeometry(spread * 2.8, spread * 2.8)),
      cityGlowMat
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.set(cx, cy + 0.04, cz);
    group.add(halo);

    for (let i = 0; i < bCount; i++) {
      const seed = cIdx * 97 + i * 31;
      const a = ((seed * 1.6180339) % 1) * Math.PI * 2;
      const r = Math.pow(((seed * 0.754877) % 1), 0.7) * spread;
      const bx = cx + Math.cos(a) * r;
      const bz = cz + Math.sin(a) * r;
      const by = sampleH(bx, bz);

      const coreBias = Math.max(0.15, 1 - r / spread);
      const height = (c.tier === 1 ? 0.26 + coreBias * 0.96 : c.tier === 2 ? 0.14 + coreBias * 0.44 : 0.09 + coreBias * 0.22)
        * (0.75 + ((seed * 13) % 7) * 0.1);
      const w = (0.055 + ((seed * 7) % 4) * 0.018) * (c.tier === 1 ? 1.18 : 0.95);
      const d = (0.055 + ((seed * 11) % 4) * 0.018) * (c.tier === 1 ? 1.18 : 0.95);

      dummy.position.set(bx, by - 0.02, bz);
      dummy.rotation.set(0, ((seed % 6) * Math.PI) / 12, 0);
      dummy.scale.set(w, height, d);
      dummy.updateMatrix();
      const tint = coreBias > 0.65 ? '#E6DED4' : coreBias > 0.35 ? '#B8B2AA' : '#807D78';
      buildingTransforms.push({ mat: dummy.matrix.clone(), color: new THREE.Color(tint) });

      if (coreBias > 0.62 && c.tier === 1) {
        dummy.position.set(bx, by + height - 0.02, bz);
        dummy.scale.set(w * 0.55, 0.055, d * 0.55);
        dummy.updateMatrix();
        penthouseTransforms.push(dummy.matrix.clone());
      }
    }

    // Hit target for clicking city skyline
    const hit = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.68, 0.68, 1.4, 10)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hit.position.set(cx, cy + 0.5, cz);
    hit.userData = { kind: 'city', value: c.name, label: `${c.code} · ${c.name}` } satisfies IndiaTwinHit;
    group.add(hit);
    hitMeshes.push(hit);
  });

  const bldgMesh = new THREE.InstancedMesh(boxUnit, bldgMat, buildingTransforms.length);
  bldgMesh.castShadow = true;
  bldgMesh.receiveShadow = true;
  buildingTransforms.forEach((b, i) => {
    bldgMesh.setMatrixAt(i, b.mat);
    bldgMesh.setColorAt(i, b.color);
  });
  bldgMesh.instanceMatrix.needsUpdate = true;
  if (bldgMesh.instanceColor) bldgMesh.instanceColor.needsUpdate = true;
  group.add(bldgMesh);

  if (penthouseTransforms.length > 0) {
    const pentMesh = new THREE.InstancedMesh(boxUnit, roofMat, penthouseTransforms.length);
    penthouseTransforms.forEach((m, i) => pentMesh.setMatrixAt(i, m));
    pentMesh.instanceMatrix.needsUpdate = true;
    group.add(pentMesh);
  }

  // 3. REAL ARCHITECTURAL AIRPORT DIGITAL TWINS (Runways oriented to real headings, terminals, aprons, ATC towers!)
  const runwayTex = track(createRunwayTex());
  const runwayMat = track(new THREE.MeshStandardMaterial({ map: runwayTex, roughness: 0.85, metalness: 0.06 }));
  const apronMat = track(new THREE.MeshStandardMaterial({ color: '#45474A', roughness: 0.9, metalness: 0.05 }));
  const termRoofMat = track(new THREE.MeshStandardMaterial({ color: '#D8D4CE', roughness: 0.42, metalness: 0.25 }));
  const termGlassMat = track(new THREE.MeshStandardMaterial({ color: '#1F2C38', roughness: 0.25, metalness: 0.6 }));
  const atcStemMat = track(new THREE.MeshStandardMaterial({ color: '#A9A49E', roughness: 0.6, metalness: 0.1 }));
  const atcLightMat = track(new THREE.MeshBasicMaterial({ color: TOKENS.bad }));

  const airportPosMap = new Map<string, THREE.Vector3>();
  const airportMap = new Map<string, AirportSpec>(MAJOR_AIRPORTS.map((a) => [a.code, a]));

  MAJOR_AIRPORTS.forEach((ap) => {
    const [ax, az] = geoToTwinXZ(ap.lat, ap.lon);
    const ay = sampleH(ax, az);
    const ag = new THREE.Group();
    ag.position.set(ax, ay + 0.04, az);
    group.add(ag);
    airportPosMap.set(ap.code, new THREE.Vector3(ax, ay + 0.05, az));

    const apScale = ap.major ? 1.0 : 0.72;

    // Ground concrete apron pad
    const apron = new THREE.Mesh(track(new THREE.BoxGeometry(1.15 * apScale, 0.03, 0.72 * apScale)), apronMat);
    apron.receiveShadow = true;
    ag.add(apron);

    // Real oriented runways with painted threshold markings & centerlines
    ap.runways.forEach((rw) => {
      const rwLen = (rw.lengthM / 3800) * 1.18 * apScale;
      const rwMesh = new THREE.Mesh(track(new THREE.BoxGeometry(rwLen, 0.035, 0.11 * apScale)), runwayMat);
      // True heading deg clockwise from North (+Z is South in our XZ projection)
      const rad = -((rw.headingDeg - 90) * Math.PI) / 180;
      rwMesh.rotation.y = rad;
      rwMesh.position.set(rw.offsetX * apScale, 0.012, rw.offsetZ * apScale);
      rwMesh.receiveShadow = true;
      ag.add(rwMesh);
    });

    // Multi-wing Terminal building + glass concourse + canopy roof
    const termW = (ap.major ? 0.42 : 0.24) * apScale;
    const termBase = new THREE.Mesh(track(new THREE.BoxGeometry(termW, 0.075 * apScale, 0.13 * apScale)), termGlassMat);
    termBase.position.set(0, 0.05 * apScale, -0.22 * apScale);
    termBase.castShadow = true;
    ag.add(termBase);

    const termRoof = new THREE.Mesh(track(new THREE.BoxGeometry(termW * 1.12, 0.02, 0.16 * apScale)), termRoofMat);
    termRoof.position.set(0, 0.095 * apScale, -0.22 * apScale);
    ag.add(termRoof);

    // Maintenance hangar
    const hangar = new THREE.Mesh(track(new THREE.BoxGeometry(0.16 * apScale, 0.07 * apScale, 0.12 * apScale)), termRoofMat);
    hangar.position.set(-0.32 * apScale, 0.045 * apScale, -0.22 * apScale);
    ag.add(hangar);

    // Flared ATC Control Tower + obstruction light
    const atcHeight = ap.major ? 0.24 : 0.16;
    const atcStem = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.028, atcHeight, 8)), atcStemMat);
    atcStem.position.set(0.28 * apScale, atcHeight / 2 + 0.02, -0.22 * apScale);
    atcStem.castShadow = true;
    ag.add(atcStem);

    const atcCab = new THREE.Mesh(track(new THREE.CylinderGeometry(0.042, 0.024, 0.036, 8)), termGlassMat);
    atcCab.position.set(0.28 * apScale, atcHeight + 0.035, -0.22 * apScale);
    ag.add(atcCab);

    const atcBeacon = new THREE.Mesh(track(new THREE.SphereGeometry(0.014, 6, 6)), atcLightMat);
    atcBeacon.position.set(0.28 * apScale, atcHeight + 0.068, -0.22 * apScale);
    ag.add(atcBeacon);

    // Interactive airport click volume
    const hit = new THREE.Mesh(
      track(new THREE.CylinderGeometry(0.58 * apScale, 0.58 * apScale, 0.9, 10)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hit.position.set(0, 0.35, 0);
    hit.userData = {
      kind: 'airport',
      value: ap.code,
      label: `${ap.code} · ${ap.name}`,
    } satisfies IndiaTwinHit;
    ag.add(hit);
    hitMeshes.push(hit);
  });

  // 4. REAL 3D COMMERCIAL AIRCRAFT & FULL 8-PHASE FLIGHT ANIMATION (Taxi -> Takeoff -> Climb -> Cruise -> Descent -> Approach -> Touchdown -> Taxi-in)
  const aircraftAssets = createSharedAircraftAssets();
  track(aircraftAssets);

  interface TwinRouteObj {
    index: number;
    origin: string;
    originCode: string;
    destination: string;
    destCode: string;
    kind: 'international' | 'domestic';
    curve: THREE.CatmullRomCurve3;
    line: THREE.Line;
    lineMat: THREE.LineBasicMaterial;
    hitTube: THREE.Mesh;
    aircraft: AircraftInstance;
    progress: number;
    speed: number;
  }

  const routesBuilt: TwinRouteObj[] = initialData.routes.map((r, index) => {
    const oAp = airportMap.get(r.originCode);
    const oLat = oAp?.lat ?? initialData.cities.find((c) => c.name === r.origin)?.lat ?? 20.5;
    const oLon = oAp?.lon ?? initialData.cities.find((c) => c.name === r.origin)?.lon ?? 78.9;
    const [ox, oz] = geoToTwinXZ(oLat, oLon);
    const oy = sampleH(ox, oz) + 0.06;

    // For international flights, clip destination smoothly toward the edge of the regional airspace frame
    const dLatClamped = Math.max(INDIA_MIN_LAT + 1.5, Math.min(INDIA_MAX_LAT - 1.5, r.dest_lat));
    const dLonClamped = Math.max(INDIA_MIN_LON + 1.5, Math.min(INDIA_MAX_LON - 1.5, r.dest_lon));
    const [dx, dz] = geoToTwinXZ(dLatClamped, dLonClamped);
    const dy = r.kind === 'international' ? 1.8 : sampleH(dx, dz) + 0.06;

    const start = new THREE.Vector3(ox, oy, oz);
    const end = new THREE.Vector3(dx, dy, dz);
    const dist = start.distanceTo(end);
    const peakY = Math.max(oy, dy) + (r.kind === 'international' ? 3.2 : 1.6 + dist * 0.14);

    // Realistic climb/cruise/approach altitude profile points along corridor
    const pts: THREE.Vector3[] = [];
    const segs = 28;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = start.clone().lerp(end, t);
      let alt = 0;
      if (t < 0.08) alt = 0;
      else if (t < 0.25) alt = ((t - 0.08) / 0.17) ** 1.15 * (peakY - p.y);
      else if (t < 0.72) alt = peakY - p.y;
      else if (t < 0.92 && r.kind === 'domestic') alt = ((0.92 - t) / 0.2) ** 1.2 * (peakY - p.y);
      else if (r.kind === 'domestic') alt = 0;
      else alt = peakY - p.y;
      p.y += Math.max(0, alt);
      pts.push(p);
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    const lineMat = track(
      new THREE.LineBasicMaterial({
        color: r.kind === 'international' ? TOKENS.tangerine : '#C8C3BC',
        transparent: true,
        opacity: r.kind === 'international' ? 0.44 : 0.34,
      })
    );
    const line = new THREE.Line(track(new THREE.BufferGeometry().setFromPoints(pts)), lineMat);
    group.add(line);

    const hitTube = new THREE.Mesh(
      track(new THREE.TubeGeometry(curve, 20, 0.35, 6, false)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hitTube.userData = {
      kind: 'route',
      value: String(index),
      label: `${r.originCode} → ${r.destCode}`,
      routeIndex: index,
    } satisfies IndiaTwinHit;
    group.add(hitTube);
    hitMeshes.push(hitTube);

    const aircraft = buildAircraftInstance(aircraftAssets, r.kind === 'international', index);
    aircraft.group.scale.setScalar(0.62);
    aircraft.hitMesh.userData = {
      kind: 'flight',
      value: String(index),
      label: `SC-${101 + index} · ${r.originCode} → ${r.destCode}`,
      routeIndex: index,
    } satisfies IndiaTwinHit;
    group.add(aircraft.group);
    hitMeshes.push(aircraft.hitMesh);

    return {
      index,
      origin: r.origin,
      originCode: r.originCode,
      destination: r.destination,
      destCode: r.destCode,
      kind: r.kind,
      curve,
      line,
      lineMat,
      hitTube,
      aircraft,
      progress: (index * 0.14) % 1,
      speed: r.kind === 'domestic' ? 0.042 + (index % 3) * 0.008 : 0.028 + (index % 4) * 0.006,
    };
  });

  let stateCache = {
    data: initialData,
    monthIndex: 23,
    riskMode: false,
    selectedCity: null as string | null,
    selectedAirport: null as string | null,
    selectedRouteIndex: null as number | null,
  };
  let lastRiskMonth = 23;
  let labels: IndiaTwinLabelSpec[] = [];

  const updateState: BuiltIndiaTwinHandle['updateState'] = (params) => {
    stateCache = params;
    const { data, monthIndex, riskMode, selectedCity, selectedAirport, selectedRouteIndex } = params;

    if (monthIndex !== lastRiskMonth) {
      lastRiskMonth = monthIndex;
      const next = createIndiaRiskHeatmap(data, monthIndex);
      riskMat.map = next;
      riskMat.needsUpdate = true;
      riskTex.dispose();
      riskTex = next;
    }
    riskMat.opacity = riskMode ? 0.85 : 0.0;

    routesBuilt.forEach((rt) => {
      if (selectedRouteIndex !== null) {
        rt.lineMat.opacity = rt.index === selectedRouteIndex ? 0.96 : 0.06;
        rt.aircraft.group.visible = rt.index === selectedRouteIndex;
      } else if (selectedAirport) {
        const hit = rt.originCode === selectedAirport || rt.destCode === selectedAirport;
        rt.lineMat.opacity = hit ? 0.82 : 0.08;
        rt.aircraft.group.visible = hit;
      } else if (selectedCity) {
        const hit = rt.origin === selectedCity || rt.destination === selectedCity;
        rt.lineMat.opacity = hit ? 0.82 : 0.08;
        rt.aircraft.group.visible = hit;
      } else {
        rt.lineMat.opacity = riskMode ? 0.14 : rt.kind === 'international' ? 0.44 : 0.34;
        rt.aircraft.group.visible = !riskMode;
      }
    });

    const citiesNow = getCityAt(data, monthIndex);
    const nextLabels: IndiaTwinLabelSpec[] = [];

    MAJOR_AIRPORTS.filter((a) => a.major).forEach((ap) => {
      const p = airportPosMap.get(ap.code);
      if (!p) return;
      const citySnap = citiesNow.find((c) => c.name === ap.city);
      nextLabels.push({
        id: `ap-${ap.code}`,
        code: ap.code,
        name: ap.city,
        metric: riskMode
          ? `${(citySnap?.dpd30Pct ?? 0).toFixed(2)}% DPD`
          : `${ap.runways.length} RWY`,
        worldPos: p.clone().add(new THREE.Vector3(0, 0.72, 0)),
        kind: 'airport',
        value: ap.code,
        isRisk: riskMode && (citySnap?.dpd30Pct ?? 0) >= 3.2,
      });
    });

    labels = nextLabels;
  };

  const getAirportInfo = (code: string): AirportSelection | null => {
    const ap = airportMap.get(code);
    if (!ap) return null;
    const routes = getRouteAt(stateCache.data, stateCache.monthIndex);
    const outbound = routes.filter((r) => r.originCode === code);
    const inbound = routes.filter((r) => r.destCode === code);
    const totalBookings = [...outbound, ...inbound].reduce((s, r) => s + r.bookings, 0);
    return {
      code: ap.code,
      icao: ap.icao,
      name: ap.name,
      city: ap.city,
      elevationFt: ap.elevationFt,
      runwayLabels: ap.runways.map((r) => `${r.label} (${r.lengthM}m)`),
      inboundCount: inbound.length,
      outboundCount: outbound.length,
      totalBookings,
    };
  };

  const getTelemetryForRoute = (routeIndex: number): FlightTelemetry | null => {
    const rt = routesBuilt[routeIndex];
    if (!rt) return null;
    const snap = getRouteAt(stateCache.data, stateCache.monthIndex)[routeIndex];
    const kin = computeFlightKinematics(rt.progress, rt.kind === 'international');
    const p1 = rt.curve.getPointAt(Math.max(0, Math.min(1, rt.progress)));
    const p2 = rt.curve.getPointAt(Math.max(0, Math.min(1, rt.progress + 0.01)));
    const headingDeg = ((Math.atan2(p2.x - p1.x, p2.z - p1.z) * 180) / Math.PI + 360) % 360;
    return {
      flightCode: `SC-${101 + routeIndex}`,
      routeIndex,
      origin: rt.origin,
      originCode: rt.originCode,
      destination: rt.destination,
      destCode: rt.destCode,
      kind: rt.kind,
      phase: kin.phase,
      altitudeFt: kin.altitudeFt,
      speedKt: kin.speedKt,
      headingDeg: Math.round(headingDeg),
      bookings: snap?.bookings ?? 0,
      avgFareInr: snap?.avgFareInr ?? 0,
      progress: rt.progress,
    };
  };

  const posTmp = new THREE.Vector3();
  const nextTmp = new THREE.Vector3();

  const tick: BuiltIndiaTwinHandle['tick'] = (dt, elapsed, reducedMotion) => {
    const safeDt = Math.min(dt, 0.05);
    routesBuilt.forEach((rt) => {
      if (!reducedMotion) {
        rt.progress = (rt.progress + safeDt * rt.speed) % 1;
      }
      const t = rt.progress;
      rt.curve.getPointAt(t, posTmp);
      rt.curve.getPointAt(Math.min(1, t + 0.01), nextTmp);
      rt.aircraft.group.position.copy(posTmp);
      rt.aircraft.group.up.set(0, 1, 0);
      rt.aircraft.group.lookAt(nextTmp);

      const kin = computeFlightKinematics(t, rt.kind === 'international');
      rt.aircraft.group.rotateX(-kin.pitchRad);
      rt.aircraft.group.rotateZ(kin.bankFactor);
      rt.aircraft.gearMesh.visible = kin.gearDown;
      rt.aircraft.beaconMesh.visible = reducedMotion ? true : Math.sin(elapsed * 5 + rt.index) > 0.2;
    });
  };

  void formatIN;

  return {
    group,
    hitMeshes,
    getLabelSpecs: () => labels,
    getAirportInfo,
    getTelemetryForRoute,
    getCityWorldPos: (name) => cityPosMap.get(name) ?? null,
    getAirportWorldPos: (code) => airportPosMap.get(code) ?? null,
    updateState,
    tick,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
