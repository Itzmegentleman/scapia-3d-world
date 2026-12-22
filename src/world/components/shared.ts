import * as THREE from 'three';

export interface SceneToolkit {
  track: <T extends { dispose: () => void }>(item: T) => T;
  pbr: {
    asphalt: THREE.MeshStandardMaterial;
    concrete: THREE.MeshStandardMaterial;
    stone: THREE.MeshStandardMaterial;
    marble: THREE.MeshStandardMaterial;
    grass: THREE.MeshStandardMaterial;
    wood: THREE.MeshStandardMaterial;
    metal: THREE.MeshStandardMaterial;
  };
  mats: {
    warmGlass: THREE.MeshStandardMaterial;
    hubGlass: THREE.MeshStandardMaterial;
    coolGlass: THREE.MeshStandardMaterial;
    lobbyGlass: THREE.MeshStandardMaterial;
    railGlass: THREE.MeshStandardMaterial;
    bronze: THREE.MeshStandardMaterial;
    darkMetal: THREE.MeshStandardMaterial;
    roadAsphalt: THREE.MeshStandardMaterial;
    sidewalkStone: THREE.MeshStandardMaterial;
    soil: THREE.MeshStandardMaterial;
    amberGlow: THREE.MeshStandardMaterial;
    softAmber: THREE.MeshStandardMaterial;
    redBeacon: THREE.MeshStandardMaterial;
    water: THREE.MeshPhysicalMaterial;
    hedge: THREE.MeshStandardMaterial;
  };
  animatedWaterTextures: THREE.CanvasTexture[];
  fountainSystems: { points: THREE.Points; basePositions: Float32Array; phases: Float32Array; height: number }[];
}

/**
 * Generates seamless rippling normal-ish dark water canvas texture animated in tick().
 */
export function createWaterRippleTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0D1E2E';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 42; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
    const px = Math.abs(x) * s;
    const py = Math.abs(y) * s;
    const r = 10 + (i % 5) * 6;
    const grad = ctx.createRadialGradient(px, py, 1, px, py, r);
    grad.addColorStop(0, 'rgba(130, 175, 210, 0.16)');
    grad.addColorStop(0.55, 'rgba(28, 62, 92, 0.08)');
    grad.addColorStop(1, 'rgba(13, 30, 46, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

/**
 * Creates a real stepped multi-flight architectural staircase with individual treads,
 * risers, side cheek walls, intermediate landing, and dual metallic handrails.
 */
export function buildDetailedStaircase(
  tk: SceneToolkit,
  opts: {
    width: number;
    totalHeight: number;
    totalDepth: number;
    steps: number;
    material?: THREE.Material;
    railMaterial?: THREE.Material;
    hasLanding?: boolean;
  }
): THREE.Group {
  const {
    width,
    totalHeight,
    totalDepth,
    steps,
    material = tk.pbr.marble,
    railMaterial = tk.mats.bronze,
    hasLanding = true,
  } = opts;
  const g = new THREE.Group();
  const safeSteps = Math.max(3, steps);
  const stepH = totalHeight / safeSteps;
  const landingDepth = hasLanding ? totalDepth * 0.2 : 0;
  const flightDepth = totalDepth - landingDepth;
  const stepD = flightDepth / safeSteps;

  const midIdx = hasLanding ? Math.floor(safeSteps / 2) : -1;

  for (let i = 0; i < safeSteps; i++) {
    const zOffset =
      hasLanding && i >= midIdx
        ? i * stepD + landingDepth
        : i * stepD;
    const h = stepH * (i + 1);
    const tread = new THREE.Mesh(
      tk.track(new THREE.BoxGeometry(width, h, stepD + 0.015)),
      material
    );
    tread.position.set(0, h / 2, totalDepth / 2 - zOffset - stepD / 2);
    tread.castShadow = true;
    tread.receiveShadow = true;
    g.add(tread);

    // Subtle nosing lip overhang for crisp step shadow gap
    const nosing = new THREE.Mesh(
      tk.track(new THREE.BoxGeometry(width + 0.03, 0.025, 0.045)),
      tk.pbr.stone
    );
    nosing.position.set(0, h + 0.008, totalDepth / 2 - zOffset + 0.005);
    g.add(nosing);

    // Insert flat intermediate landing slab
    if (hasLanding && i === midIdx - 1) {
      const land = new THREE.Mesh(
        tk.track(new THREE.BoxGeometry(width, h, landingDepth + 0.02)),
        material
      );
      land.position.set(0, h / 2, totalDepth / 2 - (midIdx * stepD + landingDepth / 2));
      land.receiveShadow = true;
      g.add(land);
    }
  }

  // Side cheek retaining walls sloping up
  const cheekShape = new THREE.Shape();
  cheekShape.moveTo(-totalDepth / 2, 0);
  cheekShape.lineTo(totalDepth / 2, 0);
  cheekShape.lineTo(totalDepth / 2, stepH + 0.08);
  cheekShape.lineTo(-totalDepth / 2, totalHeight + 0.12);
  cheekShape.closePath();
  const cheekGeo = tk.track(new THREE.ExtrudeGeometry(cheekShape, { depth: 0.12, bevelEnabled: false }));
  cheekGeo.rotateY(Math.PI / 2);

  [-width / 2 - 0.11, width / 2 - 0.01].forEach((cx) => {
    const wall = new THREE.Mesh(cheekGeo, tk.pbr.stone);
    wall.position.set(cx, 0, 0);
    wall.castShadow = true;
    g.add(wall);
  });

  // Sloped metallic handrails on left, right, and center (if wide)
  const railXs = width >= 3.2 ? [-width / 2 + 0.08, 0, width / 2 - 0.08] : [-width / 2 + 0.08, width / 2 - 0.08];
  const slopeStart = new THREE.Vector3(0, stepH + 0.34, totalDepth / 2);
  const slopeEnd = new THREE.Vector3(0, totalHeight + 0.34, -totalDepth / 2);
  railXs.forEach((rx) => {
    const curve = new THREE.LineCurve3(
      new THREE.Vector3(rx, slopeStart.y, slopeStart.z),
      new THREE.Vector3(rx, slopeEnd.y, slopeEnd.z)
    );
    const bar = new THREE.Mesh(tk.track(new THREE.TubeGeometry(curve, 2, 0.025, 6, false)), railMaterial);
    g.add(bar);
    [0, 0.5, 1].forEach((t) => {
      const py = THREE.MathUtils.lerp(stepH, totalHeight, t);
      const pz = THREE.MathUtils.lerp(totalDepth / 2 - 0.08, -totalDepth / 2 + 0.08, t);
      const post = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6)), railMaterial);
      post.position.set(rx, py + 0.17, pz);
      g.add(post);
    });
  });

  return g;
}

/**
 * Adds a detailed rooftop mechanical HVAC penthouse + twin chiller fans + antenna mast.
 */
export function buildRooftopEquipment(tk: SceneToolkit, w: number, d: number, y: number): THREE.Group {
  const g = new THREE.Group();
  g.position.y = y;

  const boxW = Math.max(0.35, w * 0.44);
  const boxD = Math.max(0.32, d * 0.4);
  const mech = new THREE.Mesh(tk.track(new THREE.BoxGeometry(boxW, 0.34, boxD)), tk.mats.darkMetal);
  mech.position.set(-w * 0.12, 0.17, -d * 0.1);
  mech.castShadow = true;
  g.add(mech);

  // Louver vent trim strip
  const vent = new THREE.Mesh(tk.track(new THREE.BoxGeometry(boxW * 1.03, 0.08, boxD * 1.03)), tk.pbr.metal);
  vent.position.set(-w * 0.12, 0.24, -d * 0.1);
  g.add(vent);

  // Twin circular HVAC chiller units
  [-0.22, 0.22].forEach((off) => {
    const unit = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.24, 0.18, 0.24)), tk.pbr.concrete);
    unit.position.set(w * 0.2, 0.09, off * d * 0.8);
    g.add(unit);
    const fan = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 10)), tk.mats.darkMetal);
    fan.position.set(w * 0.2, 0.19, off * d * 0.8);
    g.add(fan);
  });

  return g;
}

/**
 * Animated sparkling fountain water jet particles mounted inside reflecting pools.
 */
export function buildPlazaFountain(
  tk: SceneToolkit,
  pos: THREE.Vector3,
  count = 90,
  height = 1.65,
  radius = 0.65
): THREE.Group {
  const g = new THREE.Group();
  g.position.copy(pos);

  const ring = new THREE.Mesh(tk.track(new THREE.TorusGeometry(radius * 0.62, 0.06, 8, 24)), tk.pbr.stone);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);

  const nozzle = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.09, 0.16, 0.22, 12)), tk.mats.bronze);
  nozzle.position.y = 0.11;
  g.add(nozzle);

  const positions = new Float32Array(count * 3);
  const basePositions = new Float32Array(count * 3);
  const phases = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 * 3.7;
    const sp = 0.22 + (i % 7) * 0.09;
    basePositions[i * 3] = Math.cos(ang) * radius * sp;
    basePositions[i * 3 + 1] = 0.16;
    basePositions[i * 3 + 2] = Math.sin(ang) * radius * sp;
    positions[i * 3] = basePositions[i * 3];
    positions[i * 3 + 1] = basePositions[i * 3 + 1];
    positions[i * 3 + 2] = basePositions[i * 3 + 2];
    phases[i] = (i / count);
  }
  const pGeo = tk.track(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const pMat = tk.track(
    new THREE.PointsMaterial({
      color: '#D8EEFF',
      size: 0.09,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    })
  );
  const points = new THREE.Points(pGeo, pMat);
  g.add(points);
  tk.fountainSystems.push({ points, basePositions, phases, height });

  return g;
}

/**
 * Generates sleek architectural ribbon curtain-wall glazing textures with subtle floor glow.
 */
/**
 * Generates ultra-clean architectural dusk curtain-wall glazing (mostly dark reflective
 * slate/navy/charcoal glass with continuous subtle horizontal office ceiling light bands
 * — ZERO high-contrast checkerboard bricks!).
 */
export function createRibbonGlassTex(warm = true, floors = 34, cols = 32): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = warm ? '#171412' : '#0E1722';
  ctx.fillRect(0, 0, w, h);

  const rowH = h / floors;
  const colW = w / cols;
  for (let r = 0; r < floors; r++) {
    // Crisp dark architectural slab spandrel beam
    ctx.fillStyle = warm ? '#221E1B' : '#18212B';
    ctx.fillRect(0, r * rowH, w, Math.max(4, rowH * 0.3));

    // Continuous subtle floor office illumination (realistic dusk skyline rhythm!)
    const floorSeed = Math.sin((r * 19.7 + 2.3) * 12.9898) * 43758.5453;
    const floorLit = floorSeed - Math.floor(floorSeed);
    const bandBright = floorLit > 0.62 ? 0.58 : floorLit > 0.32 ? 0.24 : 0.08;

    const grad = ctx.createLinearGradient(0, r * rowH + rowH * 0.32, 0, (r + 1) * rowH);
    if (warm) {
      grad.addColorStop(0, `rgba(255, 206, 140, ${bandBright})`);
      grad.addColorStop(1, `rgba(120, 74, 38, ${bandBright * 0.5})`);
    } else {
      grad.addColorStop(0, `rgba(165, 205, 240, ${bandBright * 0.9})`);
      grad.addColorStop(1, `rgba(55, 92, 128, ${bandBright * 0.45})`);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, r * rowH + rowH * 0.32, w, rowH * 0.62);

    // Subtle delicate vertical mullions + occasional softly lit office bays
    for (let col = 0; col < cols; col++) {
      const seed = Math.sin((r * 37.1 + col * 13.7) * 12.9898) * 43758.5453;
      const frac = seed - Math.floor(seed);
      const x = col * colW;
      if (frac > 0.84) {
        ctx.fillStyle = warm ? 'rgba(255, 224, 168, 0.52)' : 'rgba(205, 228, 250, 0.38)';
        ctx.fillRect(x + 2, r * rowH + rowH * 0.34, colW - 4, rowH * 0.58);
      } else if (frac < 0.22) {
        ctx.fillStyle = 'rgba(8, 10, 14, 0.55)';
        ctx.fillRect(x + 2, r * rowH + rowH * 0.34, colW - 4, rowH * 0.58);
      }
      ctx.fillStyle = warm ? '#1D1917' : '#121A24';
      ctx.fillRect(x, r * rowH + rowH * 0.3, 2, rowH * 0.7);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

export function createSignPlateTex(text: string, bg = '#1C1613', fg = '#FFEBD2'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = 'rgba(250, 144, 82, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 88);
  ctx.fillStyle = fg;
  ctx.font = '700 42px "Plus Jakarta Sans", "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}
