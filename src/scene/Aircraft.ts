import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ChapterId } from '../data';
import { TOKENS } from '../theme';
import { BuiltRoute } from './Routes';
import { LAND_HEIGHT } from './projection';

export interface AircraftLayerHandle {
  group: THREE.Group;
  tick: (
    dt: number,
    elapsed: number,
    chapter: ChapterId,
    selectedRouteIndex: number | null,
    selectedCity: string | null,
    reducedMotion: boolean
  ) => boolean;
  dispose: () => void;
}

function createFuselageGeometry(): THREE.BufferGeometry {
  // Lathe profile along Y, then rotateX(Math.PI/2) so nose points along +Z
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.34), // tail tip
    new THREE.Vector2(0.028, -0.26),
    new THREE.Vector2(0.062, -0.12),
    new THREE.Vector2(0.072, 0.08),
    new THREE.Vector2(0.072, 0.20),
    new THREE.Vector2(0.052, 0.29), // cockpit taper
    new THREE.Vector2(0.022, 0.34), // radome
    new THREE.Vector2(0.0, 0.36), // nose tip
  ];
  const geo = new THREE.LatheGeometry(pts, 12);
  geo.rotateX(Math.PI / 2);
  return geo;
}

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!out.getAttribute('normal')) {
    out.computeVertexNormals();
  }
  out.deleteAttribute('uv');
  return out;
}

function createSweptWingsGeometry(): THREE.BufferGeometry {
  const wingShape = new THREE.Shape();
  // Symmetric swept main wing span
  wingShape.moveTo(0.0, 0.09);
  wingShape.lineTo(0.42, -0.10);
  wingShape.lineTo(0.42, -0.15);
  wingShape.lineTo(0.04, -0.02);
  wingShape.lineTo(-0.04, -0.02);
  wingShape.lineTo(-0.42, -0.15);
  wingShape.lineTo(-0.42, -0.10);
  wingShape.closePath();

  const mainWing = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.016,
    bevelEnabled: false,
  });
  mainWing.rotateX(Math.PI / 2);
  mainWing.translate(0, 0.005, 0.02);

  // Upturned winglets
  const leftWinglet = new THREE.BoxGeometry(0.014, 0.065, 0.055);
  leftWinglet.rotateZ(0.28);
  leftWinglet.translate(-0.425, 0.032, -0.115);

  const rightWinglet = new THREE.BoxGeometry(0.014, 0.065, 0.055);
  rightWinglet.rotateZ(-0.28);
  rightWinglet.translate(0.425, 0.032, -0.115);

  // Horizontal rear tailplane
  const hStabShape = new THREE.Shape();
  hStabShape.moveTo(0.0, 0.04);
  hStabShape.lineTo(0.16, -0.04);
  hStabShape.lineTo(0.16, -0.075);
  hStabShape.lineTo(0.0, -0.02);
  hStabShape.lineTo(-0.16, -0.075);
  hStabShape.lineTo(-0.16, -0.04);
  hStabShape.closePath();

  const hStab = new THREE.ExtrudeGeometry(hStabShape, {
    depth: 0.012,
    bevelEnabled: false,
  });
  hStab.rotateX(Math.PI / 2);
  hStab.translate(0, 0.02, -0.27);

  const parts = [mainWing, leftWinglet, rightWinglet, hStab].map(normalizeForMerge);
  const merged = mergeGeometries(parts, false);
  mainWing.dispose();
  leftWinglet.dispose();
  rightWinglet.dispose();
  hStab.dispose();
  parts.forEach((p) => p.dispose());
  return merged;
}

function createEnginesGeometry(): THREE.BufferGeometry {
  const nacL = new THREE.CylinderGeometry(0.028, 0.024, 0.11, 10);
  nacL.rotateX(Math.PI / 2);
  nacL.translate(-0.16, -0.032, 0.02);

  const nacR = new THREE.CylinderGeometry(0.028, 0.024, 0.11, 10);
  nacR.rotateX(Math.PI / 2);
  nacR.translate(0.16, -0.032, 0.02);

  const parts = [nacL, nacR].map(normalizeForMerge);
  const merged = mergeGeometries(parts, false);
  nacL.dispose();
  nacR.dispose();
  parts.forEach((p) => p.dispose());
  return merged;
}

function createVerticalTailGeometry(): THREE.BufferGeometry {
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.12, 0);
  finShape.lineTo(0.02, 0.15);
  finShape.lineTo(-0.04, 0.15);
  finShape.closePath();

  const fin = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.016,
    bevelEnabled: false,
  });
  // Rotate so fin aligns along Z/Y plane
  fin.rotateY(Math.PI / 2);
  fin.translate(-0.008, 0.03, -0.22);
  return fin;
}

export function createAircraftLayer(routes: BuiltRoute[]): AircraftLayerHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const count = routes.length;

  const fuselageGeo = createFuselageGeometry();
  const wingsGeo = createSweptWingsGeometry();
  const enginesGeo = createEnginesGeometry();
  const tailGeo = createVerticalTailGeometry();

  const navPortGeo = new THREE.SphereGeometry(0.016, 6, 6);
  navPortGeo.translate(-0.42, 0.055, -0.11);
  const navStbdGeo = new THREE.SphereGeometry(0.016, 6, 6);
  navStbdGeo.translate(0.42, 0.055, -0.11);
  const navTailGeo = new THREE.SphereGeometry(0.015, 6, 6);
  navTailGeo.translate(0, 0.18, -0.31);

  const fuselageMat = new THREE.MeshStandardMaterial({
    color: TOKENS.white,
    roughness: 0.45,
    metalness: 0.15,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: TOKENS.stone,
    roughness: 0.5,
    metalness: 0.12,
  });
  const engineMat = new THREE.MeshStandardMaterial({
    color: TOKENS.ink,
    roughness: 0.45,
    metalness: 0.35,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: TOKENS.orange,
    emissive: TOKENS.orange,
    emissiveIntensity: 0.15,
    roughness: 0.48,
    metalness: 0.12,
  });

  const portMat = new THREE.MeshBasicMaterial({ color: TOKENS.bad });
  const stbdMat = new THREE.MeshBasicMaterial({ color: TOKENS.good });
  const beaconMat = new THREE.MeshBasicMaterial({ color: TOKENS.white });

  const bodyMesh = new THREE.InstancedMesh(fuselageGeo, fuselageMat, count);
  const wingMesh = new THREE.InstancedMesh(wingsGeo, wingMat, count);
  const engineMesh = new THREE.InstancedMesh(enginesGeo, engineMat, count);
  const tailMesh = new THREE.InstancedMesh(tailGeo, tailMat, count);
  const portMesh = new THREE.InstancedMesh(navPortGeo, portMat, count);
  const stbdMesh = new THREE.InstancedMesh(navStbdGeo, stbdMat, count);
  const beaconMesh = new THREE.InstancedMesh(navTailGeo, beaconMat, count);

  [bodyMesh, wingMesh, engineMesh, tailMesh, portMesh, stbdMesh, beaconMesh].forEach((m) => {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  });

  // Ground shadow dots beneath aircraft
  const shadowGeo = new THREE.CircleGeometry(0.24, 12);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: TOKENS.black,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadowMesh = new THREE.InstancedMesh(shadowGeo, shadowMat, count);
  shadowMesh.frustumCulled = false;
  group.add(shadowMesh);

  // Fading contrail ribbons (10 trailing segments per aircraft with vertex color fade)
  const TRAIL_SEGMENTS = 10;
  const trailPositions = new Float32Array(count * TRAIL_SEGMENTS * 2 * 3);
  const trailColors = new Float32Array(count * TRAIL_SEGMENTS * 2 * 3);
  const trailGeo = new THREE.BufferGeometry();
  trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
  trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
  const trailMat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const trailLines = new THREE.LineSegments(trailGeo, trailMat);
  trailLines.frustumCulled = false;
  group.add(trailLines);

  disposables.push(
    fuselageGeo,
    wingsGeo,
    enginesGeo,
    tailGeo,
    navPortGeo,
    navStbdGeo,
    navTailGeo,
    fuselageMat,
    wingMat,
    engineMat,
    tailMat,
    portMat,
    stbdMat,
    beaconMat,
    shadowGeo,
    shadowMat,
    trailGeo,
    trailMat
  );

  const progress = new Float32Array(count);
  const speeds = new Float32Array(count);
  const liveryColors = routes.map((r) =>
    new THREE.Color(r.kind === 'international' ? TOKENS.orange : TOKENS.tangerine)
  );
  routes.forEach((_, idx) => {
    progress[idx] = (idx * 0.19) % 1;
    speeds[idx] = 0.085 + (idx % 5) * 0.013;
    tailMesh.setColorAt(idx, liveryColors[idx]);
  });
  if (tailMesh.instanceColor) tailMesh.instanceColor.needsUpdate = true;

  // Pre-populate contrail vertex fade gradient
  const cHead = new THREE.Color(TOKENS.peach);
  const cTail = new THREE.Color(TOKENS.ink);
  const tmpC = new THREE.Color();
  for (let i = 0; i < count; i++) {
    for (let s = 0; s < TRAIL_SEGMENTS; s++) {
      const a0 = 1 - s / TRAIL_SEGMENTS;
      const a1 = 1 - (s + 1) / TRAIL_SEGMENTS;
      const base = (i * TRAIL_SEGMENTS + s) * 6;
      tmpC.copy(cTail).lerp(cHead, a0);
      trailColors[base] = tmpC.r;
      trailColors[base + 1] = tmpC.g;
      trailColors[base + 2] = tmpC.b;
      tmpC.copy(cTail).lerp(cHead, a1);
      trailColors[base + 3] = tmpC.r;
      trailColors[base + 4] = tmpC.g;
      trailColors[base + 5] = tmpC.b;
    }
  }
  trailGeo.attributes.color.needsUpdate = true;

  const pos = new THREE.Vector3();
  const prevPos = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const lookTarget = new THREE.Vector3();
  const dummy = new THREE.Object3D();

  const tick: AircraftLayerHandle['tick'] = (
    dt,
    _elapsed,
    chapter,
    selectedRouteIndex,
    selectedCity,
    reducedMotion
  ) => {
    const activeMode = chapter === 3 || chapter === 0 || selectedRouteIndex !== null;
    group.visible = activeMode;
    if (!activeMode) return false;

    const shouldAdvance = !reducedMotion && activeMode;

    for (let i = 0; i < count; i++) {
      const r = routes[i];
      if (shouldAdvance) {
        progress[i] = (progress[i] + dt * speeds[i]) % 1;
      }

      const visiblePlane =
        selectedRouteIndex !== null
          ? r.index === selectedRouteIndex
          : selectedCity
            ? r.origin === selectedCity || r.destination === selectedCity
            : chapter === 3 || i % 2 === 0;

      if (!visiblePlane) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        bodyMesh.setMatrixAt(i, dummy.matrix);
        wingMesh.setMatrixAt(i, dummy.matrix);
        engineMesh.setMatrixAt(i, dummy.matrix);
        tailMesh.setMatrixAt(i, dummy.matrix);
        portMesh.setMatrixAt(i, dummy.matrix);
        stbdMesh.setMatrixAt(i, dummy.matrix);
        beaconMesh.setMatrixAt(i, dummy.matrix);
        shadowMesh.setMatrixAt(i, dummy.matrix);
        for (let s = 0; s < TRAIL_SEGMENTS; s++) {
          const base = (i * TRAIL_SEGMENTS + s) * 6;
          trailPositions.fill(0, base, base + 6);
        }
        continue;
      }

      const t = progress[i];
      r.curve.getPointAt(t, pos);
      r.curve.getTangentAt(t, tangent);
      lookTarget.copy(pos).add(tangent);

      dummy.position.copy(pos);
      dummy.up.set(0, 1, 0);
      dummy.lookAt(lookTarget);
      // Subtle aerodynamic banking during climb/cruise
      dummy.rotateZ(Math.sin(t * Math.PI * 2) * 0.14);
      const planeScale = chapter === 3 || selectedRouteIndex === r.index ? 1.32 : 1.05;
      dummy.scale.setScalar(planeScale);
      dummy.updateMatrix();

      bodyMesh.setMatrixAt(i, dummy.matrix);
      wingMesh.setMatrixAt(i, dummy.matrix);
      engineMesh.setMatrixAt(i, dummy.matrix);
      tailMesh.setMatrixAt(i, dummy.matrix);
      portMesh.setMatrixAt(i, dummy.matrix);
      stbdMesh.setMatrixAt(i, dummy.matrix);
      beaconMesh.setMatrixAt(i, dummy.matrix);

      // Projected land shadow
      dummy.position.set(pos.x, LAND_HEIGHT + 0.025, pos.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.setScalar(planeScale);
      dummy.updateMatrix();
      shadowMesh.setMatrixAt(i, dummy.matrix);

      // Fading contrail segments behind aircraft
      for (let s = 0; s < TRAIL_SEGMENTS; s++) {
        const t0 = Math.max(0, t - s * 0.014);
        const t1 = Math.max(0, t - (s + 1) * 0.014);
        r.curve.getPointAt(t0, prevPos);
        const base = (i * TRAIL_SEGMENTS + s) * 6;
        trailPositions[base] = prevPos.x;
        trailPositions[base + 1] = prevPos.y;
        trailPositions[base + 2] = prevPos.z;
        r.curve.getPointAt(t1, prevPos);
        trailPositions[base + 3] = prevPos.x;
        trailPositions[base + 4] = prevPos.y;
        trailPositions[base + 5] = prevPos.z;
      }
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    wingMesh.instanceMatrix.needsUpdate = true;
    engineMesh.instanceMatrix.needsUpdate = true;
    tailMesh.instanceMatrix.needsUpdate = true;
    portMesh.instanceMatrix.needsUpdate = true;
    stbdMesh.instanceMatrix.needsUpdate = true;
    beaconMesh.instanceMatrix.needsUpdate = true;
    shadowMesh.instanceMatrix.needsUpdate = true;
    trailGeo.attributes.position.needsUpdate = true;

    return shouldAdvance;
  };

  return {
    group,
    tick,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
