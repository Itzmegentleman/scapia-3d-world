import * as THREE from 'three';
import * as topojson from 'topojson-client';
import world from 'world-atlas/countries-50m.json';
import { THEME } from '../theme';
import { CENTER_LAT, CENTER_LON, COS_CENTER, LAND_HEIGHT, MAP_SCALE, latLonToXZ } from './projection';

interface TopologyLike {
  type: 'Topology';
  objects: {
    countries: unknown;
  };
}

interface GeoFeature {
  type: 'Feature';
  id?: string | number;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2D(xi, yi);
  const b = hash2D(xi + 1, yi);
  const c = hash2D(xi, yi + 1);
  const d = hash2D(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function fbm2D(x: number, y: number): number {
  let val = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    val += amp * valueNoise2D(x * freq, y * freq);
    freq *= 2.02;
    amp *= 0.5;
  }
  return val;
}

function createOceanTextures(): { colorMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const size = 1024;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = 512;
  roughCanvas.height = 512;
  const rctx = roughCanvas.getContext('2d')!;

  // Multi-depth oceanic bathymetry radial gradient around the Indian subcontinent
  const cx = size * 0.5;
  const cy = size * 0.52;
  const grad = cctx.createRadialGradient(cx, cy, size * 0.05, cx, cy, size * 0.52);
  grad.addColorStop(0.0, '#121110');
  grad.addColorStop(0.28, '#121110');
  grad.addColorStop(0.65, '#000000');
  grad.addColorStop(1.0, '#000000');
  cctx.fillStyle = grad;
  cctx.fillRect(0, 0, size, size);

  // Subtle matte contour lines
  cctx.strokeStyle = 'rgba(185, 180, 174, 0.14)';
  cctx.lineWidth = 1.1;
  for (let r = 64; r < size * 0.65; r += 34) {
    cctx.beginPath();
    cctx.ellipse(cx, cy, r * 0.92, r * 1.12, 0.06, 0, Math.PI * 2);
    cctx.stroke();
  }

  // Roughness map: matte uniform finish
  const rGrad = rctx.createRadialGradient(256, 266, 20, 256, 266, 260);
  rGrad.addColorStop(0, '#DCDCDC');
  rGrad.addColorStop(0.5, '#E6E6E6');
  rGrad.addColorStop(1, '#F0F0F0');
  rctx.fillStyle = rGrad;
  rctx.fillRect(0, 0, 512, 512);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 2;

  return { colorMap, roughnessMap };
}

const TERRAIN_SPAN = 44; // covers world X/Z in [-22, 22]

function createTerrainTextures(): { colorMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;
  const cImg = cctx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;
  const bImg = bctx.createImageData(size, size);

  // Key geographic anchors in world space for subtle Indian physiographic relief
  const [deccanX, deccanZ] = latLonToXZ(17.5, 76.5);
  const [tharX, tharZ] = latLonToXZ(26.8, 71.2);
  const [himalayaX, himalayaZ] = latLonToXZ(33.2, 77.5);
  const [ghatX, ghatZ] = latLonToXZ(14.5, 74.8);

  for (let py = 0; py < size; py++) {
    // v = 1 at top of canvas (py=0 -> shapeY = +22 -> worldZ = -22, northern India)
    const v = 1 - py / (size - 1);
    const shapeY = v * TERRAIN_SPAN - TERRAIN_SPAN / 2;
    const worldZ = -shapeY;

    for (let px = 0; px < size; px++) {
      const u = px / (size - 1);
      const worldX = u * TERRAIN_SPAN - TERRAIN_SPAN / 2;

      const n = fbm2D(worldX * 0.24 + 13.7, worldZ * 0.24 + 5.1);
      const micro = fbm2D(worldX * 0.9 + 2.3, worldZ * 0.9 + 8.4);

      // Physiographic elevation hints
      const distDeccan = Math.hypot((worldX - deccanX) * 0.9, (worldZ - deccanZ) * 0.65);
      const deccanMask = Math.max(0, 1 - distDeccan / 9.5);

      const distThar = Math.hypot(worldX - tharX, worldZ - tharZ);
      const tharMask = Math.max(0, 1 - distThar / 6.2);

      const distHim = Math.hypot((worldX - himalayaX) * 0.55, worldZ - himalayaZ);
      const himMask = Math.max(0, 1 - distHim / 8.5);

      const distGhat = Math.hypot((worldX - ghatX) * 1.4, (worldZ - ghatZ) * 0.45);
      const ghatMask = Math.max(0, 1 - distGhat / 4.2);

      // Matte white-to-stone landmass palette (#FFFFFF / #FAF8F6)
      let r = 250 - n * 10 + micro * 3;
      let g = 248 - n * 10 + micro * 3;
      let b = 246 - n * 10 + micro * 3;

      r -= deccanMask * 6;
      g -= deccanMask * 6;
      b -= deccanMask * 6;

      r -= tharMask * 4;
      g -= tharMask * 5;
      b -= tharMask * 6;

      r += himMask * 5;
      g += himMask * 5;
      b += himMask * 5;

      r -= ghatMask * 6;
      g -= ghatMask * 6;
      b -= ghatMask * 6;

      const idx = (py * size + px) * 4;
      cImg.data[idx] = Math.max(0, Math.min(255, Math.round(r)));
      cImg.data[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      cImg.data[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      cImg.data[idx + 3] = 255;

      // Bump height
      const elev = Math.max(
        0,
        Math.min(255, Math.round(90 + n * 75 + micro * 30 + himMask * 65 + ghatMask * 45 + deccanMask * 22))
      );
      bImg.data[idx] = elev;
      bImg.data[idx + 1] = elev;
      bImg.data[idx + 2] = elev;
      bImg.data[idx + 3] = 255;
    }
  }

  cctx.putImageData(cImg, 0, 0);
  bctx.putImageData(bImg, 0, 0);

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;

  return { colorMap, bumpMap };
}

function ringsToShape(rings: number[][][]): THREE.Shape | null {
  if (!rings.length || rings[0].length < 3) return null;

  const toXY = (lon: number, lat: number): [number, number] => [
    (lon - CENTER_LON) * COS_CENTER * MAP_SCALE,
    (lat - CENTER_LAT) * MAP_SCALE,
  ];

  const outer = rings[0];
  const shape = new THREE.Shape();
  outer.forEach(([lon, lat], idx) => {
    const [x, y] = toXY(lon, lat);
    if (idx === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  });
  shape.closePath();

  for (let h = 1; h < rings.length; h++) {
    const holeRing = rings[h];
    if (holeRing.length < 3) continue;
    const path = new THREE.Path();
    holeRing.forEach(([lon, lat], idx) => {
      const [x, y] = toXY(lon, lat);
      if (idx === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    });
    path.closePath();
    shape.holes.push(path);
  }
  return shape;
}

function normalizeExtrudeUVs(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = (x + TERRAIN_SPAN * 0.5) / TERRAIN_SPAN;
    const v = (y + TERRAIN_SPAN * 0.5) / TERRAIN_SPAN;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
}

export interface LandLayerHandle {
  group: THREE.Group;
  dispose: () => void;
}

export function createLandLayer(): LandLayerHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];

  // Ocean plane with bathymetry & subtle roughness variation
  const { colorMap: oceanColorTex, roughnessMap: oceanRoughTex } = createOceanTextures();
  const oceanGeo = new THREE.PlaneGeometry(240, 240);
  const oceanMat = new THREE.MeshStandardMaterial({
    map: oceanColorTex,
    roughnessMap: oceanRoughTex,
    roughness: 0.72,
    metalness: 0.08,
  });
  const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.y = 0;
  oceanMesh.receiveShadow = true;
  group.add(oceanMesh);
  disposables.push(oceanColorTex, oceanRoughTex, oceanGeo, oceanMat);

  // Crisp cartographic lat/lon graticule every 5 degrees
  const gridPoints: THREE.Vector3[] = [];
  for (const lat of [5, 10, 15, 20, 25, 30, 35]) {
    const [x1, z1] = latLonToXZ(lat, 55);
    const [x2, z2] = latLonToXZ(lat, 110);
    gridPoints.push(new THREE.Vector3(x1, 0.02, z1), new THREE.Vector3(x2, 0.02, z2));
  }
  for (const lon of [60, 65, 70, 75, 80, 85, 90, 95, 100, 105]) {
    const [x1, z1] = latLonToXZ(0, lon);
    const [x2, z2] = latLonToXZ(40, lon);
    gridPoints.push(new THREE.Vector3(x1, 0.02, z1), new THREE.Vector3(x2, 0.02, z2));
  }
  const gridGeo = new THREE.BufferGeometry().setFromPoints(gridPoints);
  const gridMat = new THREE.LineBasicMaterial({
    color: THEME.oceanContour,
    transparent: true,
    opacity: 0.42,
  });
  const gridLines = new THREE.LineSegments(gridGeo, gridMat);
  group.add(gridLines);
  disposables.push(gridGeo, gridMat);

  // TopoJSON extraction
  const topo = world as unknown as Parameters<typeof topojson.feature>[0];
  const countriesObj = (topo as unknown as TopologyLike).objects.countries as Parameters<
    typeof topojson.feature
  >[1];
  const fc = topojson.feature(topo, countriesObj) as unknown as { features: GeoFeature[] };

  // Surrounding regional countries (low-relief dark slate so gateway routes connect to real geography)
  const neighborShapes: THREE.Shape[] = [];
  const neighborCoastPts: THREE.Vector3[] = [];
  const NEIGHBOR_HEIGHT = 0.22;

  for (const feat of fc.features) {
    if (String(feat.id) === '356') continue;
    const polygons: number[][][][] =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates as number[][][]]
        : (feat.geometry.coordinates as number[][][][]);

    for (const poly of polygons) {
      const outer = poly[0];
      if (!outer || outer.length < 3) continue;
      // Quick bounding box filter for Indian Ocean / Asia / Gulf region
      let inRegion = false;
      for (let i = 0; i < outer.length; i += Math.max(1, Math.floor(outer.length / 8))) {
        const [lon, lat] = outer[i];
        if (lon >= 40 && lon <= 116 && lat >= -8 && lat <= 44) {
          inRegion = true;
          break;
        }
      }
      if (!inRegion) continue;

      const shape = ringsToShape(poly);
      if (shape) neighborShapes.push(shape);

      for (let i = 0; i < outer.length - 1; i++) {
        const [lonA, latA] = outer[i];
        const [lonB, latB] = outer[i + 1];
        const [xA, zA] = latLonToXZ(latA, lonA);
        const [xB, zB] = latLonToXZ(latB, lonB);
        neighborCoastPts.push(
          new THREE.Vector3(xA, NEIGHBOR_HEIGHT + 0.015, zA),
          new THREE.Vector3(xB, NEIGHBOR_HEIGHT + 0.015, zB)
        );
      }
    }
  }

  if (neighborShapes.length > 0) {
    const nGeo = new THREE.ExtrudeGeometry(neighborShapes, {
      depth: NEIGHBOR_HEIGHT,
      bevelEnabled: false,
      curveSegments: 1,
    });
    const nMat = new THREE.MeshStandardMaterial({
      color: THEME.neighborLand,
      roughness: 0.9,
      metalness: 0.06,
    });
    const nMesh = new THREE.Mesh(nGeo, nMat);
    nMesh.rotation.x = -Math.PI / 2;
    nMesh.position.y = 0;
    nMesh.receiveShadow = true;
    group.add(nMesh);
    disposables.push(nGeo, nMat);

    const ncGeo = new THREE.BufferGeometry().setFromPoints(neighborCoastPts);
    const ncMat = new THREE.LineBasicMaterial({
      color: THEME.neighborCoast,
      transparent: true,
      opacity: 0.65,
    });
    const ncLines = new THREE.LineSegments(ncGeo, ncMat);
    group.add(ncLines);
    disposables.push(ncGeo, ncMat);
  }

  // Sculpted India landmass (ISO 356) with beveled relief and procedural terrain texture + bump map
  const india = fc.features.find((f) => String(f.id) === '356');
  if (india) {
    const polygons: number[][][][] =
      india.geometry.type === 'Polygon'
        ? [india.geometry.coordinates as number[][][]]
        : (india.geometry.coordinates as number[][][][]);

    const shapes: THREE.Shape[] = [];
    const coastPoints: THREE.Vector3[] = [];

    for (const poly of polygons) {
      const shape = ringsToShape(poly);
      if (shape) shapes.push(shape);

      const outer = poly[0];
      for (let i = 0; i < outer.length - 1; i++) {
        const [lonA, latA] = outer[i];
        const [lonB, latB] = outer[i + 1];
        const [xA, zA] = latLonToXZ(latA, lonA);
        const [xB, zB] = latLonToXZ(latB, lonB);
        coastPoints.push(
          new THREE.Vector3(xA, LAND_HEIGHT + 0.015, zA),
          new THREE.Vector3(xB, LAND_HEIGHT + 0.015, zB)
        );
      }
    }

    const bevelThickness = 0.08;
    const landGeo = new THREE.ExtrudeGeometry(shapes, {
      depth: LAND_HEIGHT - bevelThickness,
      bevelEnabled: true,
      bevelThickness,
      bevelSize: 0.06,
      bevelSegments: 2,
      curveSegments: 1,
    });
    normalizeExtrudeUVs(landGeo);

    const { colorMap: terrainColor, bumpMap: terrainBump } = createTerrainTextures();

    const topMat = new THREE.MeshStandardMaterial({
      map: terrainColor,
      bumpMap: terrainBump,
      bumpScale: 0.14,
      roughness: 0.86,
      metalness: 0.04,
    });
    const sideMat = new THREE.MeshStandardMaterial({
      color: THEME.landSide,
      roughness: 0.78,
      metalness: 0.08,
    });

    const landMesh = new THREE.Mesh(landGeo, [topMat, sideMat]);
    landMesh.rotation.x = -Math.PI / 2;
    landMesh.position.y = 0;
    landMesh.castShadow = true;
    landMesh.receiveShadow = true;
    group.add(landMesh);
    disposables.push(terrainColor, terrainBump, landGeo, topMat, sideMat);

    const coastGeo = new THREE.BufferGeometry().setFromPoints(coastPoints);
    const coastMat = new THREE.LineBasicMaterial({
      color: THEME.landCoast,
      transparent: true,
      opacity: 0.92,
    });
    const coastLines = new THREE.LineSegments(coastGeo, coastMat);
    group.add(coastLines);
    disposables.push(coastGeo, coastMat);
  }

  return {
    group,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
