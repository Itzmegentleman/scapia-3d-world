import * as THREE from 'three';
import { ChapterId, CitySnapshot, ScapiaWorldDataset, WhatIfResult } from '../data';
import { THEME, TOKENS, lerpColorHex, marginToColor, riskToColor, valueScaleColor } from '../theme';
import { LAND_HEIGHT, latLonToXZ } from './projection';

const NEIGHBORS_PER_CITY = 8;

function createBasePadTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle brushed dark slate pad background
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.46, 0, Math.PI * 2);
  ctx.fillStyle = TOKENS.ink;
  ctx.fill();

  // Outer compass tick ring
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = i % 6 === 0 ? size * 0.36 : size * 0.40;
    const r1 = size * 0.44;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Runway crosshairs
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.28, cy);
  ctx.lineTo(cx + size * 0.28, cy);
  ctx.moveTo(cx, cy - size * 0.28);
  ctx.lineTo(cx, cy + size * 0.28);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createColumnFacadeTexture(): THREE.CanvasTexture {
  const w = 64;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, TOKENS.white);
  grad.addColorStop(0.55, TOKENS.paper);
  grad.addColorStop(1, TOKENS.stone);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Fine architectural calibration bands
  for (let y = 16; y < h - 10; y += 18) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.10)';
    ctx.fillRect(4, y, w - 8, 3);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(4, y + 3, w - 8, 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createSoftCircleTexture(centerAlpha: number, edgeAlpha: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 2, half, half, half);
  grad.addColorStop(0, `rgba(255,255,255,${centerAlpha})`);
  grad.addColorStop(0.55, `rgba(255,255,255,${centerAlpha * 0.55})`);
  grad.addColorStop(1, `rgba(255,255,255,${edgeAlpha})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function createPartnerRingTexture(fed: number, bob: number, axis: number): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.41;
  ctx.lineWidth = 10;

  const slices = [
    { share: fed, color: THEME.brand600 },
    { share: bob, color: THEME.travel },
    { share: axis, color: THEME.good },
  ];
  let angle = -Math.PI / 2;
  for (const s of slices) {
    if (s.share <= 0.001) continue;
    const sweep = s.share * Math.PI * 2;
    ctx.beginPath();
    ctx.strokeStyle = s.color;
    ctx.arc(cx, cy, r, angle, angle + sweep);
    ctx.stroke();
    angle += sweep;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface NeighborSpec {
  dx: number;
  dz: number;
  width: number;
  depth: number;
  heightRatio: number;
}

function generateNeighborSpecs(cityIndex: number): NeighborSpec[] {
  const specs: NeighborSpec[] = [];
  for (let i = 0; i < NEIGHBORS_PER_CITY; i++) {
    const angle = (i / NEIGHBORS_PER_CITY) * Math.PI * 2 + (cityIndex % 5) * 0.31;
    const dist = 0.46 + ((cityIndex * 7 + i * 3) % 5) * 0.11;
    specs.push({
      dx: Math.cos(angle) * dist,
      dz: Math.sin(angle) * dist,
      width: 0.18 + ((i + cityIndex) % 3) * 0.04,
      depth: 0.18 + ((i * 2 + cityIndex) % 3) * 0.04,
      heightRatio: 0.28 + ((i * 5 + cityIndex) % 6) * 0.07,
    });
  }
  return specs;
}

export interface CitiesLayerHandle {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  cityPositions: Map<string, [number, number]>;
  currentHeights: Map<string, number>;
  updateTargets: (
    data: ScapiaWorldDataset,
    cities: CitySnapshot[],
    monthIndex: number,
    chapter: ChapterId,
    selectedCity: string | null,
    hoveredCity: string | null,
    whatIf: WhatIfResult,
    defaultWhatIf: WhatIfResult
  ) => void;
  tick: (dt: number, elapsed: number, chapter: ChapterId) => boolean;
  dispose: () => void;
}

export function createCitiesLayer(initialCities: CitySnapshot[]): CitiesLayerHandle {
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const count = initialCities.length;

  const facadeTex = createColumnFacadeTexture();
  const basePadTex = createBasePadTexture();
  const shadowTex = createSoftCircleTexture(0.32, 0);
  const heatTex = createSoftCircleTexture(0.75, 0);
  disposables.push(facadeTex, basePadTex, shadowTex, heatTex);

  // 1. Grounded Metallic Hub Base Pad (with compass/runway dial)
  const padGeo = new THREE.CylinderGeometry(0.95, 1.06, 0.12, 24);
  padGeo.translate(0, 0.06, 0);
  const padMat = new THREE.MeshStandardMaterial({
    color: TOKENS.ink,
    roughness: 0.72,
    metalness: 0.14,
  });
  const padMesh = new THREE.InstancedMesh(padGeo, padMat, count);
  padMesh.castShadow = true;
  padMesh.receiveShadow = true;
  padMesh.frustumCulled = false;
  group.add(padMesh);
  disposables.push(padGeo, padMat);

  const dialGeo = new THREE.PlaneGeometry(1.82, 1.82);
  dialGeo.rotateX(-Math.PI / 2);
  const dialMat = new THREE.MeshBasicMaterial({
    map: basePadTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const dialMesh = new THREE.InstancedMesh(dialGeo, dialMat, count);
  dialMesh.frustumCulled = false;
  group.add(dialMesh);
  disposables.push(dialGeo, dialMat);

  // 2. Translucent Beveled Metric Column (chamfered octagonal prism)
  const colGeo = new THREE.CylinderGeometry(0.46, 0.50, 1, 8);
  colGeo.translate(0, 0.5, 0);
  const towerMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.22,
    metalness: 0.24,
    envMapIntensity: 1.25,
    transparent: true,
    opacity: 0.94,
  });
  const landmarkMesh = new THREE.InstancedMesh(colGeo, towerMat, count);
  landmarkMesh.castShadow = true;
  landmarkMesh.receiveShadow = true;
  landmarkMesh.frustumCulled = false;
  landmarkMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(landmarkMesh);
  disposables.push(colGeo, towerMat);

  // 3. Illuminated Precision Cap
  const crownGeo = new THREE.CylinderGeometry(0.52, 0.48, 0.16, 8);
  crownGeo.translate(0, 0.08, 0);
  const crownMat = new THREE.MeshStandardMaterial({
    color: TOKENS.white,
    emissive: TOKENS.white,
    emissiveIntensity: 0.08,
    roughness: 0.55,
    metalness: 0.12,
  });
  const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, count);
  crownMesh.frustumCulled = false;
  crownMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(crownMesh);
  disposables.push(crownGeo, crownMat);

  // 4. Metro Density Micro-Clusters
  const unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
  unitBoxGeo.translate(0, 0.5, 0);
  const neighborMat = new THREE.MeshStandardMaterial({
    color: TOKENS.stone,
    roughness: 0.78,
    metalness: 0.08,
  });
  const neighborMesh = new THREE.InstancedMesh(unitBoxGeo, neighborMat, count * NEIGHBORS_PER_CITY);
  neighborMesh.castShadow = true;
  neighborMesh.receiveShadow = true;
  neighborMesh.frustumCulled = false;
  neighborMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  group.add(neighborMesh);
  disposables.push(unitBoxGeo, neighborMat);

  // 5. Grounded Contact Shadows
  const discGeo = new THREE.PlaneGeometry(1, 1);
  discGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    color: TOKENS.black,
    transparent: true,
    opacity: 0.38,
    depthWrite: false,
  });
  const contactShadowMesh = new THREE.InstancedMesh(discGeo, shadowMat, count);
  contactShadowMesh.frustumCulled = false;
  group.add(contactShadowMesh);
  disposables.push(discGeo, shadowMat);

  // 6. Tier-1 Catchment Radar Rings (subtle static rings on Overview/Spend)
  const radarGeo = new THREE.RingGeometry(1.18, 1.26, 36);
  radarGeo.rotateX(-Math.PI / 2);
  const radarMat = new THREE.MeshBasicMaterial({
    color: TOKENS.stone,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const radarMesh = new THREE.InstancedMesh(radarGeo, radarMat, count);
  radarMesh.frustumCulled = false;
  group.add(radarMesh);
  disposables.push(radarGeo, radarMat);

  // Lens 06: Risk heat disks
  const heatMat = new THREE.MeshBasicMaterial({
    map: heatTex,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const heatDiskMesh = new THREE.InstancedMesh(discGeo, heatMat, count);
  heatDiskMesh.visible = false;
  heatDiskMesh.frustumCulled = false;
  group.add(heatDiskMesh);
  disposables.push(heatMat);

  // Lens 06: Rising translucent crimson warning columns for worst 5 cities
  const riskColGeo = new THREE.CylinderGeometry(0.56, 0.62, 1, 20);
  riskColGeo.translate(0, 0.5, 0);
  const riskColMat = new THREE.MeshBasicMaterial({
    color: THEME.bad,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  const riskColMesh = new THREE.InstancedMesh(riskColGeo, riskColMat, count);
  riskColMesh.visible = false;
  riskColMesh.frustumCulled = false;
  group.add(riskColMesh);
  disposables.push(riskColGeo, riskColMat);

  // Lens 01: Acquire expanding pulse rings
  const pulseGeo = new THREE.RingGeometry(0.92, 1.12, 32);
  pulseGeo.rotateX(-Math.PI / 2);
  const pulseMat = new THREE.MeshBasicMaterial({
    color: TOKENS.tangerine,
    transparent: true,
    opacity: 0.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const pulseMesh = new THREE.InstancedMesh(pulseGeo, pulseMat, count);
  pulseMesh.visible = false;
  pulseMesh.frustumCulled = false;
  group.add(pulseMesh);
  disposables.push(pulseGeo, pulseMat);

  // Lens 04/08: Base split rings
  const ringGeo = new THREE.PlaneGeometry(2.7, 2.7);
  ringGeo.rotateX(-Math.PI / 2);
  disposables.push(ringGeo);

  let partnerTex = createPartnerRingTexture(0.65, 0.26, 0.09);
  disposables.push(partnerTex);
  const partnerRingMat = new THREE.MeshBasicMaterial({
    map: partnerTex,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const partnerRingMesh = new THREE.InstancedMesh(ringGeo, partnerRingMat, count);
  partnerRingMesh.visible = false;
  partnerRingMesh.frustumCulled = false;
  group.add(partnerRingMesh);
  disposables.push(partnerRingMat);

  // Lens 05: Dashed projection wireframe columns for top 5 impacted metros
  const edgesGeo = new THREE.EdgesGeometry(colGeo);
  disposables.push(edgesGeo);
  const ghostBoxes: THREE.LineSegments[] = [];
  for (let i = 0; i < count; i++) {
    const ghostMat = new THREE.LineDashedMaterial({
      color: TOKENS.tangerine,
      dashSize: 0.28,
      gapSize: 0.16,
      transparent: true,
      opacity: 0.9,
    });
    const line = new THREE.LineSegments(edgesGeo, ghostMat);
    line.computeLineDistances();
    line.visible = false;
    group.add(line);
    ghostBoxes.push(line);
    disposables.push(ghostMat);
  }

  // Hit cylinders for raycasting
  const hitGeo = new THREE.CylinderGeometry(1.18, 1.18, 10, 12);
  hitGeo.translate(0, 5, 0);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });
  disposables.push(hitGeo, hitMat);

  const hitMeshes: THREE.Mesh[] = [];
  const cityPositions = new Map<string, [number, number]>();
  const currentHeightsMap = new Map<string, number>();
  const neighborSpecs = initialCities.map((_, idx) => generateNeighborSpecs(idx));

  const curH = new Float32Array(count).fill(2);
  const tgtH = new Float32Array(count).fill(2);
  const curProjH = new Float32Array(count).fill(2);
  const tgtProjH = new Float32Array(count).fill(2);
  const curColor = initialCities.map(() => new THREE.Color(THEME.brand300));
  const tgtColor = initialCities.map(() => new THREE.Color(THEME.brand300));
  const curCrown = initialCities.map(() => new THREE.Color(THEME.brand600));
  const tgtCrown = initialCities.map(() => new THREE.Color(THEME.brand600));
  const growthFactors = new Float32Array(count).fill(0.3);
  const riskFactors = new Float32Array(count).fill(0);
  const showGhost = new Uint8Array(count);

  const cityXZ = initialCities.map((c, idx) => {
    const [x, z] = latLonToXZ(c.lat, c.lon);
    cityPositions.set(c.name, [x, z]);
    currentHeightsMap.set(c.name, 2);

    const hit = new THREE.Mesh(hitGeo, hitMat);
    hit.position.set(x, LAND_HEIGHT, z);
    hit.userData = { cityName: c.name, cityIndex: idx };
    group.add(hit);
    hitMeshes.push(hit);

    return [x, z] as [number, number];
  });

  const dummy = new THREE.Object3D();
  const tmpColor = new THREE.Color();
  const whiteColor = new THREE.Color(TOKENS.paper);
  const skyColor = new THREE.Color(TOKENS.tangerine);
  let lastPartnerKey = '';

  const updateInstances = (elapsed: number, chapter: ChapterId) => {
    for (let i = 0; i < count; i++) {
      const [x, z] = cityXZ[i];
      const h = Math.max(0.4, curH[i]);
      const tier = initialCities[i].tier;
      const baseScale = tier === 1 ? 1.05 : tier === 2 ? 0.85 : 0.7;

      // Grounded Metallic Base Pad + Runway Dial
      dummy.position.set(x, LAND_HEIGHT, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(baseScale, 1, baseScale);
      dummy.updateMatrix();
      padMesh.setMatrixAt(i, dummy.matrix);

      dummy.position.set(x, LAND_HEIGHT + 0.125, z);
      dummy.scale.set(baseScale, 1, baseScale);
      dummy.updateMatrix();
      dialMesh.setMatrixAt(i, dummy.matrix);

      // Metric Column
      dummy.position.set(x, LAND_HEIGHT + 0.12, z);
      dummy.scale.set(baseScale, h, baseScale);
      dummy.updateMatrix();
      landmarkMesh.setMatrixAt(i, dummy.matrix);
      landmarkMesh.setColorAt(i, curColor[i]);

      // Precision Cap
      dummy.position.set(x, LAND_HEIGHT + 0.12 + h, z);
      dummy.scale.set(baseScale * 1.04, 1, baseScale * 1.04);
      dummy.updateMatrix();
      crownMesh.setMatrixAt(i, dummy.matrix);
      crownMesh.setColorAt(i, curCrown[i]);

      // Contact Shadow
      const shadowDiameter = 1.85 + baseScale * 1.15;
      dummy.position.set(x, LAND_HEIGHT + 0.012, z);
      dummy.scale.set(shadowDiameter, 1, shadowDiameter);
      dummy.updateMatrix();
      contactShadowMesh.setMatrixAt(i, dummy.matrix);

      // Tier-1 Catchment Radar Ring
      if (tier === 1 && (chapter === 0 || chapter === 2 || chapter === 4)) {
        dummy.position.set(x, LAND_HEIGHT + 0.025, z);
        dummy.scale.set(1.25, 1, 1.25);
        dummy.updateMatrix();
        radarMesh.setMatrixAt(i, dummy.matrix);
      } else {
        dummy.position.set(x, LAND_HEIGHT - 1, z);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        radarMesh.setMatrixAt(i, dummy.matrix);
      }

      // Neighbor Metro Density Micro-Clusters
      const specs = neighborSpecs[i];
      for (let n = 0; n < NEIGHBORS_PER_CITY; n++) {
        const sp = specs[n];
        const nh = Math.max(0.25, h * sp.heightRatio);
        dummy.position.set(x + sp.dx * baseScale, LAND_HEIGHT + 0.08, z + sp.dz * baseScale);
        dummy.scale.set(sp.width, nh, sp.depth);
        dummy.updateMatrix();
        const ni = i * NEIGHBORS_PER_CITY + n;
        neighborMesh.setMatrixAt(ni, dummy.matrix);
        tmpColor.copy(curColor[i]).lerp(whiteColor, 0.35);
        neighborMesh.setColorAt(ni, tmpColor);
      }

      // Lens 01 pulse ring
      if (chapter === 1) {
        const phase = (elapsed * 0.62 + i * 0.17) % 1;
        const ringScale = 0.95 + phase * (0.75 + growthFactors[i] * 1.2);
        dummy.position.set(x, LAND_HEIGHT + 0.03, z);
        dummy.scale.set(ringScale, 1, ringScale);
        dummy.updateMatrix();
        pulseMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.copy(skyColor).lerp(whiteColor, phase * 0.72);
        pulseMesh.setColorAt(i, tmpColor);
      }

      // Lens 06 heat disk & crimson alert columns
      if (chapter === 6) {
        const rRadius = 3.1 + riskFactors[i] * 1.15;
        dummy.position.set(x, LAND_HEIGHT + 0.022, z);
        dummy.scale.set(rRadius, 1, rRadius);
        dummy.updateMatrix();
        heatDiskMesh.setMatrixAt(i, dummy.matrix);
        heatDiskMesh.setColorAt(i, curCrown[i]);

        if (riskFactors[i] > 0.5) {
          const colH = h + 1.4;
          dummy.position.set(x, LAND_HEIGHT + 0.12, z);
          dummy.scale.set(1.22, colH, 1.22);
          dummy.updateMatrix();
          riskColMesh.setMatrixAt(i, dummy.matrix);
        } else {
          dummy.position.set(x, LAND_HEIGHT, z);
          dummy.scale.set(0.001, 0.001, 0.001);
          dummy.updateMatrix();
          riskColMesh.setMatrixAt(i, dummy.matrix);
        }
      }

      // Lens 05 ghost outline boxes
      const ghost = ghostBoxes[i];
      if (chapter === 5 && showGhost[i]) {
        ghost.visible = true;
        ghost.position.set(x, LAND_HEIGHT + 0.12, z);
        ghost.scale.set(baseScale * 1.26, Math.max(0.6, curProjH[i]), baseScale * 1.26);
      } else {
        ghost.visible = false;
      }

      // Lens 04 / 08 base ring
      if (chapter === 4 || chapter === 8) {
        dummy.position.set(x, LAND_HEIGHT + 0.028, z);
        dummy.scale.set(1.0 + baseScale * 0.22, 1, 1.0 + baseScale * 0.22);
        dummy.updateMatrix();
        partnerRingMesh.setMatrixAt(i, dummy.matrix);
      }
    }

    padMesh.instanceMatrix.needsUpdate = true;
    dialMesh.instanceMatrix.needsUpdate = true;
    landmarkMesh.instanceMatrix.needsUpdate = true;
    if (landmarkMesh.instanceColor) landmarkMesh.instanceColor.needsUpdate = true;
    crownMesh.instanceMatrix.needsUpdate = true;
    if (crownMesh.instanceColor) crownMesh.instanceColor.needsUpdate = true;
    neighborMesh.instanceMatrix.needsUpdate = true;
    if (neighborMesh.instanceColor) neighborMesh.instanceColor.needsUpdate = true;
    contactShadowMesh.instanceMatrix.needsUpdate = true;
    radarMesh.instanceMatrix.needsUpdate = true;

    if (chapter === 1) {
      pulseMesh.instanceMatrix.needsUpdate = true;
      if (pulseMesh.instanceColor) pulseMesh.instanceColor.needsUpdate = true;
    }
    if (chapter === 6) {
      heatDiskMesh.instanceMatrix.needsUpdate = true;
      if (heatDiskMesh.instanceColor) heatDiskMesh.instanceColor.needsUpdate = true;
      riskColMesh.instanceMatrix.needsUpdate = true;
    }
    if (chapter === 4 || chapter === 8) {
      partnerRingMesh.instanceMatrix.needsUpdate = true;
    }
  };

  const updateTargets: CitiesLayerHandle['updateTargets'] = (
    data,
    cities,
    monthIndex,
    chapter,
    selectedCity,
    hoveredCity,
    whatIf,
    defaultWhatIf
  ) => {
    pulseMesh.visible = chapter === 1;
    heatDiskMesh.visible = chapter === 6;
    riskColMesh.visible = chapter === 6;
    heatMat.opacity = chapter === 6 ? 0.65 : 0;
    partnerRingMesh.visible = chapter === 4 || chapter === 8;
    radarMesh.visible = chapter === 0 || chapter === 2 || chapter === 4;

    if (chapter === 4) {
      const ue = data.series.unit_economics_per_active_card[monthIndex];
      const rewardShare = ue.revenue > 0 ? Math.min(0.85, ue.reward / ue.revenue) : 0.44;
      const lossShare = ue.revenue > 0 ? Math.min(0.4, (ue.credit_loss + ue.serve) / ue.revenue) : 0.24;
      const marginShare = Math.max(0.05, 1 - rewardShare - lossShare);
      const key = `earn-${rewardShare.toFixed(2)}-${lossShare.toFixed(2)}`;
      if (key !== lastPartnerKey) {
        lastPartnerKey = key;
        const nextTex = createPartnerRingTexture(marginShare, lossShare, rewardShare);
        partnerRingMat.map = nextTex;
        partnerRingMat.needsUpdate = true;
        partnerTex.dispose();
        partnerTex = nextTex;
        disposables.push(nextTex);
      }
    } else if (chapter === 8) {
      const mix = data.partner_network_mix[monthIndex];
      const key = `fund-${mix.federal_bank.toFixed(2)}-${mix.bobcard.toFixed(2)}-${mix.axis_bank.toFixed(2)}`;
      if (key !== lastPartnerKey) {
        lastPartnerKey = key;
        const nextTex = createPartnerRingTexture(mix.federal_bank, mix.bobcard, mix.axis_bank);
        partnerRingMat.map = nextTex;
        partnerRingMat.needsUpdate = true;
        partnerTex.dispose();
        partnerTex = nextTex;
        disposables.push(nextTex);
      }
    }

    const maxNewCards = Math.max(1, ...cities.map((c) => c.newCards));
    const maxSpendCr = Math.max(1, ...cities.map((c) => c.spendCr));
    const maxActive = Math.max(1, ...cities.map((c) => c.activeCards));
    const maxDpd = Math.max(3.5, ...cities.map((c) => c.dpd30Pct));
    const minDpd = Math.min(1.5, ...cities.map((c) => c.dpd30Pct));

    const sortedByDpd = [...cities].sort((a, b) => b.dpd30Pct - a.dpd30Pct);
    const worst5 = new Set(sortedByDpd.slice(0, 5).map((c) => c.name));

    const contribRatio =
      defaultWhatIf.contribution !== 0 ? whatIf.contribution / defaultWhatIf.contribution : 1;
    const spendRatio = defaultWhatIf.spend !== 0 ? whatIf.spend / defaultWhatIf.spend : 1;
    const sortedByImpact = [...cities].sort((a, b) => b.activeCards - a.activeCards);
    const top5Impact = new Set(sortedByImpact.slice(0, 5).map((c) => c.name));

    const mapScale = (t: number) => 1.15 + Math.sqrt(Math.max(0, t)) * 7.6;

    cities.forEach((city, idx) => {
      let h = 2.4;
      let projH = 2.4;
      let baseHex: string = THEME.brand300;
      let crownHex: string = THEME.brand600;

      if (chapter === 0) {
        h = mapScale(city.activeCards / maxActive);
        baseHex = valueScaleColor(Math.sqrt(city.activeCards / maxActive));
        crownHex = city.tier === 1 ? TOKENS.orange : city.tier === 2 ? TOKENS.tangerine : TOKENS.stone;
      } else if (chapter === 1) {
        h = mapScale(city.newCards / maxNewCards);
        const gNorm = Math.min(1, Math.max(0, city.growth6mPct / 240));
        growthFactors[idx] = gNorm;
        baseHex = valueScaleColor(0.2 + gNorm * 0.8);
        crownHex = gNorm > 0.6 ? TOKENS.orange : TOKENS.tangerine;
      } else if (chapter === 2) {
        h = mapScale(city.spendCr / maxSpendCr);
        const spaNorm = Math.min(1, Math.max(0, (city.spendPerActiveInr - 12000) / 7000));
        baseHex = valueScaleColor(0.2 + spaNorm * 0.8);
        crownHex = TOKENS.tangerine;
      } else if (chapter === 3) {
        h = mapScale(city.spendCr / maxSpendCr) * 0.56;
        baseHex = TOKENS.stone;
        crownHex = TOKENS.tangerine;
      } else if (chapter === 4) {
        h = mapScale(city.activeCards / maxActive);
        baseHex = marginToColor(city.contributionInr);
        crownHex = baseHex;
      } else if (chapter === 5) {
        h = mapScale(city.activeCards / maxActive);
        const projectedContrib = city.contributionInr * contribRatio;
        projH = Math.max(1.2, Math.min(9.5, h * (0.45 + 0.55 * Math.max(0.2, spendRatio))));
        showGhost[idx] = top5Impact.has(city.name) ? 1 : 0;
        baseHex = marginToColor(projectedContrib);
        crownHex = baseHex;
      } else if (chapter === 6) {
        const dNorm = (city.dpd30Pct - minDpd) / Math.max(0.5, maxDpd - minDpd);
        h = 1.4 + dNorm * 7.2;
        riskFactors[idx] = worst5.has(city.name) ? 1 : 0;
        baseHex = riskToColor(city.dpd30Pct);
        crownHex = baseHex;
      } else if (chapter === 7) {
        const agedNorm = Math.min(1, Math.max(0, (city.agedShare - 0.35) / 0.45));
        h = 1.4 + agedNorm * 6.8;
        baseHex = valueScaleColor(0.15 + agedNorm * 0.85);
        crownHex = TOKENS.good;
      } else if (chapter === 8) {
        h = mapScale(city.activeCards / maxActive);
        baseHex = valueScaleColor(Math.sqrt(city.activeCards / maxActive));
        crownHex = TOKENS.good;
      }

      if (hoveredCity === city.name) {
        h *= 1.05;
      }

      if (selectedCity && selectedCity !== city.name) {
        baseHex = lerpColorHex(TOKENS.stone, baseHex, 0.32);
        crownHex = lerpColorHex(TOKENS.stone, crownHex, 0.32);
      }

      tgtH[idx] = h;
      tgtProjH[idx] = projH;
      tgtColor[idx].set(baseHex);
      tgtCrown[idx].set(crownHex);
    });
  };

  const tick: CitiesLayerHandle['tick'] = (dt, elapsed, chapter) => {
    const alpha = 1 - Math.exp(-9 * Math.min(dt, 0.05));
    let moving = chapter === 1;

    for (let i = 0; i < count; i++) {
      const dh = Math.abs(tgtH[i] - curH[i]);
      const dph = Math.abs(tgtProjH[i] - curProjH[i]);
      if (dh > 0.008 || dph > 0.008) moving = true;
      curH[i] += (tgtH[i] - curH[i]) * alpha;
      curProjH[i] += (tgtProjH[i] - curProjH[i]) * alpha;
      currentHeightsMap.set(initialCities[i].name, curH[i]);

      const dc =
        Math.abs(tgtColor[i].r - curColor[i].r) +
        Math.abs(tgtColor[i].g - curColor[i].g) +
        Math.abs(tgtColor[i].b - curColor[i].b);
      if (dc > 0.005) moving = true;
      curColor[i].lerp(tgtColor[i], alpha);
      curCrown[i].lerp(tgtCrown[i], alpha);
    }

    updateInstances(elapsed, chapter);
    return moving;
  };

  return {
    group,
    hitMeshes,
    cityPositions,
    currentHeights: currentHeightsMap,
    updateTargets,
    tick,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
