import * as THREE from 'three';
import { ChapterId, RouteSnapshot } from '../data';
import { TOKENS } from '../theme';
import { LAND_HEIGHT, getDestinationXZ, latLonToXZ } from './projection';

function createFlowTexture(colorHex: string): THREE.CanvasTexture {
  const w = 256;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Subtle base glow line
  ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.fillRect(0, 0, w, h);

  // Tapered directional pulse dashes
  const grad = ctx.createLinearGradient(0, 0, w * 0.55, 0);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.08)');
  grad.addColorStop(0.7, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grad;
  ctx.fillRect(24, 4, w * 0.52, h - 8);

  // Tint overlay
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(5, 1);
  return tex;
}

export interface BuiltRoute {
  index: number;
  origin: string;
  destination: string;
  kind: 'international' | 'domestic';
  curve: THREE.QuadraticBezierCurve3;
  tubeMesh: THREE.Mesh;
  groundLine: THREE.Line;
  hitMesh: THREE.Mesh;
  material: THREE.MeshStandardMaterial;
  groundMaterial: THREE.LineBasicMaterial;
}

export interface RoutesLayerHandle {
  group: THREE.Group;
  routes: BuiltRoute[];
  hitMeshes: THREE.Mesh[];
  updateAppearance: (
    snapshots: RouteSnapshot[],
    chapter: ChapterId,
    selectedCity: string | null,
    selectedRouteIndex: number | null
  ) => void;
  tick: (dt: number, chapter: ChapterId, reducedMotion: boolean) => boolean;
  dispose: () => void;
}

export function createRoutesLayer(
  initialRoutes: RouteSnapshot[],
  cityCoords: Map<string, { lat: number; lon: number }>
): RoutesLayerHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const built: BuiltRoute[] = [];
  const hitMeshes: THREE.Mesh[] = [];

  const intlFlowTex = createFlowTexture(TOKENS.tangerine);
  const domFlowTex = createFlowTexture(TOKENS.stone);
  disposables.push(intlFlowTex, domFlowTex);

  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hitMat);

  for (const r of initialRoutes) {
    const orig = cityCoords.get(r.origin) ?? { lat: 21.1, lon: 79.0 };
    const [ox, oz] = latLonToXZ(orig.lat, orig.lon);
    const [dx, dz] = getDestinationXZ(r.destination, r.destLat, r.destLon);

    const dist = Math.hypot(dx - ox, dz - oz);
    const midX = (ox + dx) * 0.5;
    const midZ = (oz + dz) * 0.5;
    // Stratified flight levels: international long-haul fly higher than domestic corridors
    const peakY =
      r.kind === 'international'
        ? LAND_HEIGHT + 3.4 + dist * 0.21
        : LAND_HEIGHT + 1.9 + dist * 0.14;

    const start = new THREE.Vector3(ox, LAND_HEIGHT + 0.35, oz);
    const mid = new THREE.Vector3(midX, peakY, midZ);
    const endY = r.kind === 'international' ? 0.4 : LAND_HEIGHT + 0.35;
    const end = new THREE.Vector3(dx, endY, dz);

    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const radius = r.kind === 'international' ? 0.068 : 0.052;
    const tubeGeo = new THREE.TubeGeometry(curve, 40, radius, 8, false);
    const color = r.kind === 'international' ? TOKENS.tangerine : TOKENS.stone;
    const mat = new THREE.MeshStandardMaterial({
      color,
      map: r.kind === 'international' ? intlFlowTex : domFlowTex,
      emissive: color,
      emissiveIntensity: 0.18,
      roughness: 0.45,
      metalness: 0.08,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const tubeMesh = new THREE.Mesh(tubeGeo, mat);
    group.add(tubeMesh);

    // Grounded ground-track shadow path directly beneath corridor
    const groundPts: THREE.Vector3[] = [];
    const SAMPLES = 24;
    for (let s = 0; s <= SAMPLES; s++) {
      const t = s / SAMPLES;
      const p = curve.getPointAt(t);
      groundPts.push(new THREE.Vector3(p.x, LAND_HEIGHT + 0.024, p.z));
    }
    const groundGeo = new THREE.BufferGeometry().setFromPoints(groundPts);
    const groundMat = new THREE.LineBasicMaterial({
      color: r.kind === 'international' ? TOKENS.orange : TOKENS.stone,
      transparent: true,
      opacity: 0.28,
    });
    const groundLine = new THREE.Line(groundGeo, groundMat);
    group.add(groundLine);

    const hitGeo = new THREE.TubeGeometry(curve, 20, 0.36, 6, false);
    const hitMesh = new THREE.Mesh(hitGeo, hitMat);
    hitMesh.userData = { routeIndex: r.index };
    group.add(hitMesh);
    hitMeshes.push(hitMesh);

    disposables.push(tubeGeo, mat, groundGeo, groundMat, hitGeo);
    built.push({
      index: r.index,
      origin: r.origin,
      destination: r.destination,
      kind: r.kind,
      curve,
      tubeMesh,
      groundLine,
      hitMesh,
      material: mat,
      groundMaterial: groundMat,
    });
  }

  const updateAppearance: RoutesLayerHandle['updateAppearance'] = (
    snapshots,
    chapter,
    selectedCity,
    selectedRouteIndex
  ) => {
    const isTravelLens = chapter === 3;
    const isOverview = chapter === 0;

    built.forEach((b, idx) => {
      const snap = snapshots[idx];
      const shareScale = snap ? 0.8 + snap.shareOfFlights * 4.5 : 1;

      if (selectedRouteIndex !== null) {
        if (b.index === selectedRouteIndex) {
          b.material.opacity = 0.96;
          b.material.emissiveIntensity = 0.55;
          b.groundMaterial.opacity = 0.58;
          b.tubeMesh.scale.setScalar(1.0);
        } else {
          b.material.opacity = 0.1;
          b.material.emissiveIntensity = 0.05;
          b.groundMaterial.opacity = 0.05;
          b.tubeMesh.scale.setScalar(0.85);
        }
        return;
      }

      if (selectedCity) {
        const matches = b.origin === selectedCity || b.destination === selectedCity;
        b.material.opacity = matches ? 0.9 : 0.1;
        b.material.emissiveIntensity = matches ? 0.42 : 0.05;
        b.groundMaterial.opacity = matches ? 0.45 : 0.04;
        b.tubeMesh.scale.setScalar(matches ? 1.0 : 0.85);
        return;
      }

      if (isTravelLens) {
        b.material.opacity = Math.min(0.92, 0.58 + shareScale * 0.22);
        b.material.emissiveIntensity = 0.4;
        b.groundMaterial.opacity = 0.34;
        b.tubeMesh.scale.setScalar(1.0);
      } else if (isOverview) {
        b.material.opacity = 0.42;
        b.material.emissiveIntensity = 0.22;
        b.groundMaterial.opacity = 0.16;
        b.tubeMesh.scale.setScalar(0.92);
      } else {
        b.material.opacity = 0.16;
        b.material.emissiveIntensity = 0.08;
        b.groundMaterial.opacity = 0.05;
        b.tubeMesh.scale.setScalar(0.84);
      }
    });
  };

  const tick: RoutesLayerHandle['tick'] = (dt, chapter, reducedMotion) => {
    if (reducedMotion) return false;
    const active = chapter === 3 || chapter === 0;
    if (!active) return false;
    intlFlowTex.offset.x = (intlFlowTex.offset.x - dt * 0.45) % 1;
    domFlowTex.offset.x = (domFlowTex.offset.x - dt * 0.36) % 1;
    return true;
  };

  return {
    group,
    routes: built,
    hitMeshes,
    updateAppearance,
    tick,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
