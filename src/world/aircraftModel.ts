import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FlightPhase } from '../data/types';
import { TOKENS } from '../theme';

function createFuselageLiveryTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Pearl-white upper fuselage & muted charcoal lower belly
  ctx.fillStyle = '#F2F0EC';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#2B2B2D';
  ctx.fillRect(0, Math.floor(h * 0.68), w, Math.ceil(h * 0.32));

  // Restrained Scapia orange cheatline stripe along cabin
  ctx.fillStyle = TOKENS.orange;
  ctx.fillRect(0, Math.floor(h * 0.63), w, 10);
  ctx.fillStyle = TOKENS.tangerine;
  ctx.fillRect(0, Math.floor(h * 0.63) + 10, w, 3);

  // Dark glazed cockpit windshield band near nose (left side of UV)
  ctx.fillStyle = '#12161D';
  ctx.fillRect(Math.floor(w * 0.08), Math.floor(h * 0.32), 26, 22);

  // Passenger cabin window strip
  ctx.fillStyle = '#1A2029';
  for (let x = 90; x < w - 95; x += 14) {
    ctx.beginPath();
    ctx.roundRect(x, Math.floor(h * 0.44), 6, 10, 2);
    ctx.fill();
  }

  // Forward & aft passenger door outlines
  ctx.strokeStyle = 'rgba(18, 17, 16, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(108, Math.floor(h * 0.39), 16, 42);
  ctx.strokeRect(w - 118, Math.floor(h * 0.39), 16, 42);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function normalizeForMerge(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = geo.index ? geo.toNonIndexed() : geo.clone();
  if (!out.getAttribute('normal')) out.computeVertexNormals();
  out.deleteAttribute('uv');
  return out;
}

export interface SharedAircraftAssets {
  fuselageGeo: THREE.BufferGeometry;
  wingsGeo: THREE.BufferGeometry;
  enginesGeo: THREE.BufferGeometry;
  intakeGeo: THREE.BufferGeometry;
  tailGeo: THREE.BufferGeometry;
  gearGeo: THREE.BufferGeometry;
  navPortGeo: THREE.BufferGeometry;
  navStbdGeo: THREE.BufferGeometry;
  beaconGeo: THREE.BufferGeometry;
  fuselageMat: THREE.MeshStandardMaterial;
  wingMat: THREE.MeshStandardMaterial;
  engineMat: THREE.MeshStandardMaterial;
  intakeMat: THREE.MeshStandardMaterial;
  tailIntlMat: THREE.MeshStandardMaterial;
  tailDomMat: THREE.MeshStandardMaterial;
  gearMat: THREE.MeshStandardMaterial;
  portMat: THREE.MeshBasicMaterial;
  stbdMat: THREE.MeshBasicMaterial;
  beaconMat: THREE.MeshBasicMaterial;
  liveryTex: THREE.CanvasTexture;
  dispose: () => void;
}

export function createSharedAircraftAssets(): SharedAircraftAssets {
  // High-resolution tapered commercial jet fuselage (nose points +Z)
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.56), // APU tail tip
    new THREE.Vector2(0.025, -0.49),
    new THREE.Vector2(0.056, -0.35),
    new THREE.Vector2(0.088, -0.18),
    new THREE.Vector2(0.095, -0.02),
    new THREE.Vector2(0.095, 0.24),
    new THREE.Vector2(0.088, 0.34),
    new THREE.Vector2(0.068, 0.43), // cockpit brow taper
    new THREE.Vector2(0.036, 0.50),
    new THREE.Vector2(0.012, 0.53), // radome
    new THREE.Vector2(0.0, 0.54),
  ];
  const fuselageGeo = new THREE.LatheGeometry(pts, 20);
  fuselageGeo.rotateX(Math.PI / 2);

  // Swept supercritical main wing + upturned winglets + flap track fairings + horizontal stabilizers
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0.0, 0.14);
  wingShape.lineTo(0.11, 0.12);
  wingShape.lineTo(0.66, -0.14);
  wingShape.lineTo(0.68, -0.19);
  wingShape.lineTo(0.64, -0.21);
  wingShape.lineTo(0.14, -0.01);
  wingShape.lineTo(0.0, -0.04);
  wingShape.lineTo(-0.14, -0.01);
  wingShape.lineTo(-0.64, -0.21);
  wingShape.lineTo(-0.68, -0.19);
  wingShape.lineTo(-0.66, -0.14);
  wingShape.lineTo(-0.11, 0.12);
  wingShape.closePath();

  const mainWing = new THREE.ExtrudeGeometry(wingShape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 2,
  });
  mainWing.rotateX(Math.PI / 2);
  mainWing.translate(0, -0.008, 0.03);

  const leftWinglet = new THREE.BoxGeometry(0.018, 0.105, 0.075);
  leftWinglet.rotateZ(0.26);
  leftWinglet.rotateX(-0.12);
  leftWinglet.translate(-0.675, 0.048, -0.175);

  const rightWinglet = new THREE.BoxGeometry(0.018, 0.105, 0.075);
  rightWinglet.rotateZ(-0.26);
  rightWinglet.rotateX(-0.12);
  rightWinglet.translate(0.675, 0.048, -0.175);

  // Flap track fairings under wings
  const fairings = [-0.42, -0.28, 0.28, 0.42].map((fx) => {
    const f = new THREE.CylinderGeometry(0.011, 0.008, 0.11, 6);
    f.rotateX(Math.PI / 2);
    f.translate(fx, -0.032, -0.05);
    return f;
  });

  // Swept rear horizontal stabilizer
  const hShape = new THREE.Shape();
  hShape.moveTo(0.0, 0.06);
  hShape.lineTo(0.24, -0.06);
  hShape.lineTo(0.24, -0.105);
  hShape.lineTo(0.0, -0.025);
  hShape.lineTo(-0.24, -0.105);
  hShape.lineTo(-0.24, -0.06);
  hShape.closePath();
  const hStab = new THREE.ExtrudeGeometry(hShape, { depth: 0.014, bevelEnabled: false });
  hStab.rotateX(Math.PI / 2);
  hStab.translate(0, 0.022, -0.44);

  const wingParts = [mainWing, leftWinglet, rightWinglet, hStab, ...fairings].map(normalizeForMerge);
  const wingsGeo = mergeGeometries(wingParts, false);
  [mainWing, leftWinglet, rightWinglet, hStab, ...fairings, ...wingParts].forEach((g) => g.dispose());

  // Twin high-bypass turbofan nacelles + pylons
  const nacL = new THREE.CylinderGeometry(0.044, 0.038, 0.165, 16);
  nacL.rotateX(Math.PI / 2);
  nacL.translate(-0.23, -0.055, 0.065);
  const nacR = new THREE.CylinderGeometry(0.044, 0.038, 0.165, 16);
  nacR.rotateX(Math.PI / 2);
  nacR.translate(0.23, -0.055, 0.065);
  const pyL = new THREE.BoxGeometry(0.016, 0.045, 0.085);
  pyL.translate(-0.23, -0.028, 0.05);
  const pyR = new THREE.BoxGeometry(0.016, 0.045, 0.085);
  pyR.translate(0.23, -0.028, 0.05);
  const eParts = [nacL, nacR, pyL, pyR].map(normalizeForMerge);
  const enginesGeo = mergeGeometries(eParts, false);
  [nacL, nacR, pyL, pyR, ...eParts].forEach((g) => g.dispose());

  // Dark fan intakes inside nacelles
  const inL = new THREE.CylinderGeometry(0.035, 0.035, 0.016, 12);
  inL.rotateX(Math.PI / 2);
  inL.translate(-0.23, -0.055, 0.145);
  const inR = new THREE.CylinderGeometry(0.035, 0.035, 0.016, 12);
  inR.rotateX(Math.PI / 2);
  inR.translate(0.23, -0.055, 0.145);
  const iParts = [inL, inR].map(normalizeForMerge);
  const intakeGeo = mergeGeometries(iParts, false);
  [inL, inR, ...iParts].forEach((g) => g.dispose());

  // Swept vertical tailfin
  const finShape = new THREE.Shape();
  finShape.moveTo(0, 0);
  finShape.lineTo(0.18, 0);
  finShape.lineTo(0.04, 0.235);
  finShape.lineTo(-0.045, 0.235);
  finShape.closePath();
  const tailGeo = new THREE.ExtrudeGeometry(finShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  tailGeo.rotateY(Math.PI / 2);
  tailGeo.translate(-0.009, 0.04, -0.35);

  // Tricycle landing gear struts + wheels (visible during taxi/takeoff/approach/landing)
  const noseStrut = new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6);
  noseStrut.translate(0, -0.095, 0.34);
  const noseWheel = new THREE.CylinderGeometry(0.02, 0.02, 0.022, 10);
  noseWheel.rotateZ(Math.PI / 2);
  noseWheel.translate(0, -0.132, 0.34);

  const mainLStrut = new THREE.CylinderGeometry(0.01, 0.01, 0.085, 6);
  mainLStrut.translate(-0.095, -0.085, -0.02);
  const mainLWheel = new THREE.CylinderGeometry(0.026, 0.026, 0.032, 10);
  mainLWheel.rotateZ(Math.PI / 2);
  mainLWheel.translate(-0.095, -0.128, -0.02);

  const mainRStrut = new THREE.CylinderGeometry(0.01, 0.01, 0.085, 6);
  mainRStrut.translate(0.095, -0.085, -0.02);
  const mainRWheel = new THREE.CylinderGeometry(0.026, 0.026, 0.032, 10);
  mainRWheel.rotateZ(Math.PI / 2);
  mainRWheel.translate(0.095, -0.128, -0.02);

  const gParts = [noseStrut, noseWheel, mainLStrut, mainLWheel, mainRStrut, mainRWheel].map(normalizeForMerge);
  const gearGeo = mergeGeometries(gParts, false);
  [noseStrut, noseWheel, mainLStrut, mainLWheel, mainRStrut, mainRWheel, ...gParts].forEach((g) => g.dispose());

  // Nav lights & strobe
  const navPortGeo = new THREE.SphereGeometry(0.018, 6, 6);
  navPortGeo.translate(-0.67, 0.095, -0.17);
  const navStbdGeo = new THREE.SphereGeometry(0.018, 6, 6);
  navStbdGeo.translate(0.67, 0.095, -0.17);
  const beaconGeo = new THREE.SphereGeometry(0.02, 6, 6);
  beaconGeo.translate(0, 0.285, -0.49);

  const liveryTex = createFuselageLiveryTexture();

  const fuselageMat = new THREE.MeshStandardMaterial({
    map: liveryTex,
    roughness: 0.26,
    metalness: 0.22,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: '#D5D2CD',
    roughness: 0.34,
    metalness: 0.36,
  });
  const engineMat = new THREE.MeshStandardMaterial({
    color: '#E6E3DF',
    roughness: 0.3,
    metalness: 0.42,
  });
  const intakeMat = new THREE.MeshStandardMaterial({
    color: '#121316',
    roughness: 0.85,
    metalness: 0.2,
  });
  const tailIntlMat = new THREE.MeshStandardMaterial({
    color: TOKENS.orange,
    roughness: 0.38,
    metalness: 0.16,
  });
  const tailDomMat = new THREE.MeshStandardMaterial({
    color: '#2B2B2D',
    roughness: 0.42,
    metalness: 0.22,
  });
  const gearMat = new THREE.MeshStandardMaterial({
    color: '#232426',
    roughness: 0.8,
    metalness: 0.3,
  });
  const portMat = new THREE.MeshBasicMaterial({ color: '#FF3344' });
  const stbdMat = new THREE.MeshBasicMaterial({ color: '#22C58B' });
  const beaconMat = new THREE.MeshBasicMaterial({ color: '#FFFFFF' });

  return {
    fuselageGeo,
    wingsGeo,
    enginesGeo,
    intakeGeo,
    tailGeo,
    gearGeo,
    navPortGeo,
    navStbdGeo,
    beaconGeo,
    fuselageMat,
    wingMat,
    engineMat,
    intakeMat,
    tailIntlMat,
    tailDomMat,
    gearMat,
    portMat,
    stbdMat,
    beaconMat,
    liveryTex,
    dispose: () => {
      [
        fuselageGeo, wingsGeo, enginesGeo, intakeGeo, tailGeo, gearGeo,
        navPortGeo, navStbdGeo, beaconGeo,
        fuselageMat, wingMat, engineMat, intakeMat, tailIntlMat, tailDomMat,
        gearMat, portMat, stbdMat, beaconMat, liveryTex,
      ].forEach((d) => d.dispose());
    },
  };
}

export interface AircraftInstance {
  group: THREE.Group;
  gearMesh: THREE.Mesh;
  beaconMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
}

export function buildAircraftInstance(
  assets: SharedAircraftAssets,
  isInternational: boolean,
  routeIndex: number
): AircraftInstance {
  const group = new THREE.Group();
  const body = new THREE.Mesh(assets.fuselageGeo, assets.fuselageMat);
  const wings = new THREE.Mesh(assets.wingsGeo, assets.wingMat);
  const engines = new THREE.Mesh(assets.enginesGeo, assets.engineMat);
  const intake = new THREE.Mesh(assets.intakeGeo, assets.intakeMat);
  const tail = new THREE.Mesh(assets.tailGeo, isInternational ? assets.tailIntlMat : assets.tailDomMat);
  const gearMesh = new THREE.Mesh(assets.gearGeo, assets.gearMat);
  const port = new THREE.Mesh(assets.navPortGeo, assets.portMat);
  const stbd = new THREE.Mesh(assets.navStbdGeo, assets.stbdMat);
  const beaconMesh = new THREE.Mesh(assets.beaconGeo, assets.beaconMat);

  body.castShadow = true;
  wings.castShadow = true;
  tail.castShadow = true;

  // Larger invisible raycast sphere for effortless clicking on moving aircraft
  const hitMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.95, 8, 8),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.userData = { kind: 'flight', routeIndex };

  group.add(body, wings, engines, intake, tail, gearMesh, port, stbd, beaconMesh, hitMesh);
  return { group, gearMesh, beaconMesh, hitMesh };
}

/**
 * Computes realistic flight phase, altitude (ft), groundspeed (kt), pitch (rad),
 * gear extension, and smooth 0..1 curve parameter along a departure-to-arrival sequence.
 */
export function computeFlightKinematics(progress: number, isInternational: boolean): {
  phase: FlightPhase;
  altitudeFt: number;
  speedKt: number;
  pitchRad: number;
  gearDown: boolean;
  bankFactor: number;
} {
  const p = ((progress % 1) + 1) % 1;
  const cruiseAlt = isInternational ? 36000 : 28000;
  const cruiseKt = isInternational ? 485 : 430;

  if (p < 0.06) {
    // TAXI_OUT along departure apron & taxiway to threshold
    return {
      phase: 'TAXI_OUT',
      altitudeFt: 0,
      speedKt: 18,
      pitchRad: 0,
      gearDown: true,
      bankFactor: 0,
    };
  }
  if (p < 0.12) {
    // TAKEOFF acceleration & rotation
    const t = (p - 0.06) / 0.06;
    return {
      phase: 'TAKEOFF',
      altitudeFt: Math.round(t * 1800),
      speedKt: Math.round(24 + t * 165),
      pitchRad: t * 0.18,
      gearDown: t < 0.65,
      bankFactor: 0,
    };
  }
  if (p < 0.25) {
    // CLIMB to cruise flight level
    const t = (p - 0.12) / 0.13;
    const ease = 1 - Math.pow(1 - t, 2);
    return {
      phase: 'CLIMB',
      altitudeFt: Math.round(1800 + ease * (cruiseAlt - 1800)),
      speedKt: Math.round(189 + ease * (cruiseKt - 189)),
      pitchRad: (1 - t) * 0.12,
      gearDown: false,
      bankFactor: Math.sin(t * Math.PI) * 0.22,
    };
  }
  if (p < 0.72) {
    // CRUISE
    return {
      phase: 'CRUISE',
      altitudeFt: cruiseAlt,
      speedKt: cruiseKt,
      pitchRad: 0,
      gearDown: false,
      bankFactor: Math.sin(p * Math.PI * 4) * 0.05,
    };
  }
  if (p < 0.85) {
    // DESCENT toward terminal airspace
    const t = (p - 0.72) / 0.13;
    return {
      phase: 'DESCENT',
      altitudeFt: Math.round(cruiseAlt * (1 - t * 0.88)),
      speedKt: Math.round(cruiseKt - t * 210),
      pitchRad: -0.05,
      gearDown: false,
      bankFactor: -Math.sin(t * Math.PI) * 0.18,
    };
  }
  if (p < 0.91) {
    // FINAL_APPROACH aligned to runway heading, gear deployed, nose slightly up
    const t = (p - 0.85) / 0.06;
    return {
      phase: 'FINAL_APPROACH',
      altitudeFt: Math.round(cruiseAlt * 0.12 * (1 - t)),
      speedKt: Math.round(220 - t * 75),
      pitchRad: 0.05 + t * 0.06,
      gearDown: true,
      bankFactor: 0,
    };
  }
  if (p < 0.95) {
    // TOUCHDOWN & deceleration rollout
    const t = (p - 0.91) / 0.04;
    return {
      phase: 'TOUCHDOWN',
      altitudeFt: 0,
      speedKt: Math.round(145 * (1 - t) + 22 * t),
      pitchRad: (1 - t) * 0.08,
      gearDown: true,
      bankFactor: 0,
    };
  }
  // TAXI_IN to terminal parking stand
  return {
    phase: 'TAXI_IN',
    altitudeFt: 0,
    speedKt: 16,
    pitchRad: 0,
    gearDown: true,
    bankFactor: 0,
  };
}
