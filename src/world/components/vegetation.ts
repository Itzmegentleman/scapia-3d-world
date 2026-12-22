import * as THREE from 'three';
import { SceneToolkit } from './shared';

/**
 * Generates an alpha-cutout botanical leaf cluster card texture (irregular natural silhouette,
 * multi-leaf highlights, dark inner stems) so instanced trees read as airy organic canopies
 * instead of solid spheres or cubes!
 */
function createLeafClusterTex(baseRgb: [number, number, number], tipRgb: [number, number, number]): THREE.CanvasTexture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, s, s);

  for (let i = 0; i < 48; i++) {
    const a = (i * 2.39996) % (Math.PI * 2);
    const r = 6 + Math.sqrt(i / 48) * 44;
    const x = s / 2 + Math.cos(a) * r;
    const y = s / 2 + Math.sin(a) * r;
    const rx = 7 + (i % 5) * 2.1;
    const ry = 4 + (i % 3) * 1.4;
    const mix = i / 48;
    const rr = Math.round(THREE.MathUtils.lerp(baseRgb[0], tipRgb[0], mix));
    const gg = Math.round(THREE.MathUtils.lerp(baseRgb[1], tipRgb[1], mix));
    const bb = Math.round(THREE.MathUtils.lerp(baseRgb[2], tipRgb[2], mix));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + (i % 4) * 0.35);
    ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an alpha-cutout feathery palm frond texture with central spine & leaflets.
 */
function createPalmFrondTex(): THREE.CanvasTexture {
  const w = 128;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  ctx.strokeStyle = '#3A5328';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2, h);
  ctx.lineTo(w / 2, 10);
  ctx.stroke();

  for (let y = 20; y < h - 14; y += 8) {
    const t = (y - 14) / (h - 28);
    const span = Math.sin(t * Math.PI) * 52;
    const shade = Math.round(THREE.MathUtils.lerp(92, 54, t));
    ctx.strokeStyle = `rgb(${Math.round(shade * 0.65)},${shade},${Math.round(shade * 0.42)})`;
    ctx.lineWidth = 3.2;
    [-1, 1].forEach((dir) => {
      ctx.beginPath();
      ctx.moveTo(w / 2, y);
      ctx.quadraticCurveTo(w / 2 + dir * span * 0.55, y - 6, w / 2 + dir * span, y + 6);
      ctx.stroke();
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface VegetationPlacements {
  trees: [number, number, number][];
  palms: [number, number, number][];
  cypress: [number, number, number][];
  shrubs: [number, number, number][];
  flowers: [number, number, number][];
  rocks: [number, number, number][];
  bollards: [number, number, number][];
}

/**
 * Builds rich multi-species branching architectural vegetation:
 * - Deciduous trees with flared trunk, Y-fork primary branches, and crossed alpha-cutout leaf cluster cards
 * - Slender curved ringed palm trees with arched feathery frond cards
 * - Tall tapered cypress accents
 * - Layered shrubs, warm flower beds, decorative boulders & warm garden bollards
 */
export function buildDetailedLandscaping(
  tk: SceneToolkit,
  placements: VegetationPlacements,
  optionalTreeGlb?: THREE.Group | null,
  optionalPalmGlb?: THREE.Group | null
): THREE.Group {
  const g = new THREE.Group();
  const dObj = new THREE.Object3D();
  const barkMat = tk.track(new THREE.MeshStandardMaterial({ color: '#4B3728', roughness: 0.92, metalness: 0.02 }));

  // --- 1. Branching Deciduous Trees (optional CC0 GLB hook!) ---
  if (optionalTreeGlb) {
    placements.trees.forEach(([x, y, z], i) => {
      const clone = optionalTreeGlb.clone(true);
      const s = 0.72 + ((i * 11) % 6) * 0.09;
      clone.position.set(x, y, z);
      clone.rotation.y = (i * 2.39996) % (Math.PI * 2);
      clone.scale.setScalar(s);
      g.add(clone);
    });
  } else if (placements.trees.length > 0) {
    const trunkGeo = tk.track(new THREE.CylinderGeometry(0.045, 0.115, 0.85, 7));
    const branchGeo = tk.track(new THREE.CylinderGeometry(0.018, 0.042, 0.56, 5));
    branchGeo.translate(0, 0.28, 0);

    const leafTexA = tk.track(createLeafClusterTex([30, 52, 24], [66, 98, 42]));
    const leafTexB = tk.track(createLeafClusterTex([46, 66, 26], [108, 114, 48]));
    const leafMatA = tk.track(
      new THREE.MeshStandardMaterial({ map: leafTexA, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.86 })
    );
    const leafMatB = tk.track(
      new THREE.MeshStandardMaterial({ map: leafTexB, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.84 })
    );
    const cardGeo = tk.track(new THREE.PlaneGeometry(0.95, 0.88));

    const n = placements.trees.length;
    const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, n);
    const branches = new THREE.InstancedMesh(branchGeo, barkMat, n * 3);
    const cardsA = new THREE.InstancedMesh(cardGeo, leafMatA, n * 6);
    const cardsB = new THREE.InstancedMesh(cardGeo, leafMatB, n * 4);
    trunks.castShadow = true;
    cardsA.castShadow = true;

    placements.trees.forEach(([x, y, z], i) => {
      const s = 0.72 + ((i * 13) % 7) * 0.095;
      const rot = (i * 2.39996) % (Math.PI * 2);

      // Flared trunk
      dObj.position.set(x, y + 0.4 * s, z);
      dObj.rotation.set(0.04 * Math.sin(i), rot, 0.04 * Math.cos(i));
      dObj.scale.setScalar(s);
      dObj.updateMatrix();
      trunks.setMatrixAt(i, dObj.matrix);

      // 3 angled Y-fork primary limbs
      for (let b = 0; b < 3; b++) {
        const ba = rot + (b / 3) * Math.PI * 2 + 0.25;
        dObj.position.set(x, y + 0.66 * s, z);
        dObj.rotation.set(0.62, ba, 0);
        dObj.scale.setScalar(s);
        dObj.updateMatrix();
        branches.setMatrixAt(i * 3 + b, dObj.matrix);
      }

      // Crossed layered alpha-cutout leaf cards around branch tips (airy natural crown!)
      for (let c = 0; c < 6; c++) {
        const ca = rot + (c / 6) * Math.PI * 2;
        const rad = c < 4 ? 0.34 * s : 0.1 * s;
        const cy = c < 4 ? y + 1.05 * s + (c % 2) * 0.14 * s : y + 1.32 * s;
        dObj.position.set(x + Math.cos(ca) * rad, cy, z + Math.sin(ca) * rad);
        dObj.rotation.set((c % 3 - 1) * 0.38, ca + c * 0.85, (c % 2 ? 1 : -1) * 0.2);
        dObj.scale.setScalar(s * (0.78 + (c % 3) * 0.14));
        dObj.updateMatrix();
        cardsA.setMatrixAt(i * 6 + c, dObj.matrix);
      }
      for (let c = 0; c < 4; c++) {
        const ca = rot + (c / 4) * Math.PI * 2 + 0.4;
        dObj.position.set(x + Math.cos(ca) * 0.26 * s, y + 1.24 * s, z + Math.sin(ca) * 0.26 * s);
        dObj.rotation.set(0.32, ca + 0.5, -0.18);
        dObj.scale.setScalar(s * 0.72);
        dObj.updateMatrix();
        cardsB.setMatrixAt(i * 4 + c, dObj.matrix);
      }
    });
    [trunks, branches, cardsA, cardsB].forEach((m) => {
      m.instanceMatrix.needsUpdate = true;
      g.add(m);
    });
  }

  // --- 2. Slender Curved Palm Trees (alpha-cutout feathery fronds!) ---
  if (optionalPalmGlb) {
    placements.palms.forEach(([x, y, z], i) => {
      const clone = optionalPalmGlb.clone(true);
      clone.position.set(x, y, z);
      clone.rotation.y = i * 1.3;
      g.add(clone);
    });
  } else if (placements.palms.length > 0) {
    const pTrunkGeo = tk.track(new THREE.CylinderGeometry(0.032, 0.068, 1.75, 6));
    const frondTex = tk.track(createPalmFrondTex());
    const frondMat = tk.track(
      new THREE.MeshStandardMaterial({ map: frondTex, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.84 })
    );
    const frondGeo = tk.track(new THREE.PlaneGeometry(0.46, 1.05));
    frondGeo.translate(0, 0.52, 0);
    frondGeo.rotateX(Math.PI * 0.38);

    const pn = placements.palms.length;
    const pTrunks = new THREE.InstancedMesh(pTrunkGeo, barkMat, pn);
    const pFronds = new THREE.InstancedMesh(frondGeo, frondMat, pn * 7);
    placements.palms.forEach(([x, y, z], i) => {
      const s = 0.85 + (i % 3) * 0.14;
      const lean = 0.09;
      dObj.position.set(x, y + 0.84 * s, z);
      dObj.rotation.set(lean, i * 1.2, lean * 0.5);
      dObj.scale.setScalar(s);
      dObj.updateMatrix();
      pTrunks.setMatrixAt(i, dObj.matrix);

      for (let f = 0; f < 7; f++) {
        dObj.position.set(x + 0.05 * s, y + 1.68 * s, z + 0.08 * s);
        dObj.rotation.set(0.28 + (f % 2) * 0.16, (f / 7) * Math.PI * 2 + i * 0.5, 0);
        dObj.scale.setScalar(s);
        dObj.updateMatrix();
        pFronds.setMatrixAt(i * 7 + f, dObj.matrix);
      }
    });
    pTrunks.instanceMatrix.needsUpdate = true;
    pFronds.instanceMatrix.needsUpdate = true;
    g.add(pTrunks, pFronds);
  }

  // --- 3. Tall Narrow Cypress Accents (Capital / HQ framing) ---
  if (placements.cypress.length > 0) {
    const cyGeo = tk.track(new THREE.ConeGeometry(0.22, 1.55, 7));
    const cyMat = tk.track(new THREE.MeshStandardMaterial({ color: '#1F3520', roughness: 0.9 }));
    const cyInst = new THREE.InstancedMesh(cyGeo, cyMat, placements.cypress.length);
    placements.cypress.forEach(([x, y, z], i) => {
      const s = 0.78 + (i % 4) * 0.12;
      dObj.position.set(x, y + 0.82 * s, z);
      dObj.rotation.set(0, i * 0.9, 0);
      dObj.scale.setScalar(s);
      dObj.updateMatrix();
      cyInst.setMatrixAt(i, dObj.matrix);
    });
    cyInst.instanceMatrix.needsUpdate = true;
    cyInst.castShadow = true;
    g.add(cyInst);
  }

  // --- 4. Layered Shrubs, Flower Beds, Rocks & Garden Bollards ---
  if (placements.shrubs.length > 0) {
    const shGeo = tk.track(new THREE.IcosahedronGeometry(0.22, 1));
    const shInst = new THREE.InstancedMesh(shGeo, tk.mats.hedge, placements.shrubs.length);
    placements.shrubs.forEach(([x, y, z], i) => {
      const s = 0.8 + (i % 4) * 0.18;
      dObj.position.set(x, y + 0.12 * s, z);
      dObj.rotation.set(0, i * 1.4, 0);
      dObj.scale.set(s * 1.35, s * 0.65, s * 1.0);
      dObj.updateMatrix();
      shInst.setMatrixAt(i, dObj.matrix);
    });
    shInst.instanceMatrix.needsUpdate = true;
    g.add(shInst);
  }

  if (placements.flowers.length > 0) {
    const flGeo = tk.track(new THREE.DodecahedronGeometry(0.11, 0));
    const flMat = tk.track(new THREE.MeshStandardMaterial({ color: '#E07A46', roughness: 0.75 }));
    const flInst = new THREE.InstancedMesh(flGeo, flMat, placements.flowers.length);
    placements.flowers.forEach(([x, y, z], i) => {
      dObj.position.set(x, y + 0.08, z);
      dObj.rotation.set(0, i * 2.1, 0);
      dObj.scale.set(1.2, 0.7, 1.2);
      dObj.updateMatrix();
      flInst.setMatrixAt(i, dObj.matrix);
    });
    flInst.instanceMatrix.needsUpdate = true;
    g.add(flInst);
  }

  if (placements.rocks.length > 0) {
    const rkGeo = tk.track(new THREE.DodecahedronGeometry(0.22, 1));
    const rkMat = tk.track(new THREE.MeshStandardMaterial({ color: '#5D5A54', roughness: 0.88 }));
    const rkInst = new THREE.InstancedMesh(rkGeo, rkMat, placements.rocks.length);
    placements.rocks.forEach(([x, y, z], i) => {
      const s = 0.7 + (i % 5) * 0.22;
      dObj.position.set(x, y + 0.08 * s, z);
      dObj.rotation.set(i * 0.4, i * 1.1, 0);
      dObj.scale.set(s * 1.25, s * 0.55, s * 1.05);
      dObj.updateMatrix();
      rkInst.setMatrixAt(i, dObj.matrix);
    });
    rkInst.instanceMatrix.needsUpdate = true;
    g.add(rkInst);
  }

  if (placements.bollards.length > 0) {
    const bPoleGeo = tk.track(new THREE.CylinderGeometry(0.032, 0.04, 0.26, 6));
    const bCapGeo = tk.track(new THREE.SphereGeometry(0.042, 6, 6));
    const bPoles = new THREE.InstancedMesh(bPoleGeo, tk.mats.darkMetal, placements.bollards.length);
    const bCaps = new THREE.InstancedMesh(bCapGeo, tk.mats.amberGlow, placements.bollards.length);
    placements.bollards.forEach(([x, y, z], i) => {
      dObj.position.set(x, y + 0.13, z);
      dObj.rotation.set(0, 0, 0);
      dObj.scale.setScalar(1);
      dObj.updateMatrix();
      bPoles.setMatrixAt(i, dObj.matrix);
      dObj.position.set(x, y + 0.28, z);
      dObj.updateMatrix();
      bCaps.setMatrixAt(i, dObj.matrix);
    });
    bPoles.instanceMatrix.needsUpdate = true;
    bCaps.instanceMatrix.needsUpdate = true;
    g.add(bPoles, bCaps);
  }

  return g;
}
