import * as THREE from 'three';
import { SceneToolkit } from './shared';

function createObsidianGridTex(): THREE.CanvasTexture {
  const s = 1024;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#110D0B';
  ctx.fillRect(0, 0, s, s);

  const rad = ctx.createRadialGradient(s / 2, s / 2, 40, s / 2, s / 2, s / 2);
  rad.addColorStop(0, 'rgba(65, 48, 36, 0.52)');
  rad.addColorStop(0.55, 'rgba(26, 20, 17, 0.34)');
  rad.addColorStop(1, 'rgba(12, 10, 9, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, s, s);

  ctx.strokeStyle = 'rgba(255, 200, 150, 0.05)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= s; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, s);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(s, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(250, 144, 82, 0.065)';
  [120, 210, 320, 440].forEach((r) => {
    ctx.beginPath();
    ctx.arc(s / 2, s / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  });
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRoadPulseTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 16;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgba(250, 144, 82, 0.3)';
  ctx.fillRect(0, 0, 512, 16);
  const g = ctx.createLinearGradient(0, 0, 220, 0);
  g.addColorStop(0, 'rgba(255, 220, 175, 0)');
  g.addColorStop(0.65, 'rgba(255, 185, 105, 0.88)');
  g.addColorStop(1, '#FFF4DC');
  ctx.fillStyle = g;
  ctx.fillRect(0, 1, 220, 14);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

export function buildRoadsAndInfrastructure(
  tk: SceneToolkit,
  districtPositions: THREE.Vector3[]
): { group: THREE.Group; flowTex: THREE.CanvasTexture } {
  const g = new THREE.Group();
  const dObj = new THREE.Object3D();

  // 1. Continuous glossy dark charcoal architectural ground plane
  const obsTex = tk.track(createObsidianGridTex());
  const groundMat = tk.track(
    new THREE.MeshStandardMaterial({
      map: obsTex,
      normalMap: tk.pbr.asphalt.normalMap,
      color: new THREE.Color('#191513'),
      roughness: 0.62,
      metalness: 0.16,
      envMapIntensity: 0.55,
    })
  );
  const groundGeo = tk.track(new THREE.PlaneGeometry(420, 420));
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  g.add(ground);

  // Subtle warm radial architectural bounce pools under each district
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const gctx = glowCanvas.getContext('2d')!;
  const rg = gctx.createRadialGradient(128, 128, 14, 128, 128, 128);
  rg.addColorStop(0, 'rgba(255, 168, 92, 0.28)');
  rg.addColorStop(0.55, 'rgba(206, 82, 12, 0.08)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  gctx.fillStyle = rg;
  gctx.fillRect(0, 0, 256, 256);
  const glowTex = tk.track(new THREE.CanvasTexture(glowCanvas));
  glowTex.colorSpace = THREE.SRGBColorSpace;
  const glowMat = tk.track(new THREE.MeshBasicMaterial({ map: glowTex, transparent: true, depthWrite: false }));

  [{ p: new THREE.Vector3(0, 0, 0), s: 44 }, ...districtPositions.map((p) => ({ p, s: 22 }))].forEach(({ p, s }) => {
    const disc = new THREE.Mesh(tk.track(new THREE.PlaneGeometry(s, s)), glowMat);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(p.x, 0.015, p.z);
    g.add(disc);
  });

  // 2. Grand central roundabout: asphalt road + raised concrete curbs + stone sidewalks + white lane dashes
  const ringSidewalkOuter = new THREE.Mesh(tk.track(new THREE.RingGeometry(11.35, 12.15, 96)), tk.mats.sidewalkStone);
  ringSidewalkOuter.rotation.x = -Math.PI / 2;
  ringSidewalkOuter.position.y = 0.045;
  ringSidewalkOuter.receiveShadow = true;
  g.add(ringSidewalkOuter);

  const ringRoad = new THREE.Mesh(tk.track(new THREE.RingGeometry(9.18, 11.35, 96)), tk.mats.roadAsphalt);
  ringRoad.rotation.x = -Math.PI / 2;
  ringRoad.position.y = 0.032;
  ringRoad.receiveShadow = true;
  g.add(ringRoad);

  // Raised inner & outer curbs
  [9.18, 11.35].forEach((rr) => {
    const curb = new THREE.Mesh(tk.track(new THREE.TorusGeometry(rr, 0.08, 6, 96)), tk.pbr.concrete);
    curb.rotation.x = Math.PI / 2;
    curb.position.y = 0.06;
    g.add(curb);
    const trim = new THREE.Mesh(tk.track(new THREE.TorusGeometry(rr, 0.035, 6, 96)), tk.mats.softAmber);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.095;
    g.add(trim);
  });

  // Dashed white lane divider ticks around the central roundabout
  const dashGeo = tk.track(new THREE.BoxGeometry(0.45, 0.02, 0.07));
  const whitePaint = tk.track(new THREE.MeshBasicMaterial({ color: '#D8D3CC' }));
  const dashes = new THREE.InstancedMesh(dashGeo, whitePaint, 48);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    dObj.position.set(Math.cos(a) * 10.26, 0.045, Math.sin(a) * 10.26);
    dObj.rotation.set(0, -a + Math.PI / 2, 0);
    dObj.scale.setScalar(1);
    dObj.updateMatrix();
    dashes.setMatrixAt(i, dObj.matrix);
  }
  dashes.instanceMatrix.needsUpdate = true;
  g.add(dashes);

  // 3. Curved multi-lane radial roads + raised sidewalks + crosswalks + outer perimeter loop + streetlights
  const flowTex = tk.track(createRoadPulseTex());
  const flowLineMat = tk.track(
    new THREE.MeshBasicMaterial({ map: flowTex, color: '#FFC27A', transparent: true, opacity: 0.9 })
  );

  const lampSpots: { x: number; z: number; angle: number }[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const tan = new THREE.Vector3();
  const perp = new THREE.Vector3();

  const buildDetailedRoad = (pts: THREE.Vector3[], width = 1.85, addCrosswalks = false) => {
    const curve = new THREE.CatmullRomCurve3(pts);

    // Raised stone sidewalk bed underneath (wider than asphalt -> physical curbs on both sides!)
    const walkMesh = new THREE.Mesh(
      tk.track(new THREE.TubeGeometry(curve, 36, width * 0.68, 6, false)),
      tk.mats.sidewalkStone
    );
    walkMesh.scale.y = 0.045;
    walkMesh.position.y = 0.03;
    walkMesh.receiveShadow = true;
    g.add(walkMesh);

    // Dark asphalt roadway deck
    const roadMesh = new THREE.Mesh(
      tk.track(new THREE.TubeGeometry(curve, 36, width * 0.5, 6, false)),
      tk.mats.roadAsphalt
    );
    roadMesh.scale.y = 0.05;
    roadMesh.position.y = 0.048;
    roadMesh.receiveShadow = true;
    g.add(roadMesh);

    // Subtle integrated amber edge strips + central animated golden flow pulse
    [-width * 0.45, 0, width * 0.45].forEach((off, idx) => {
      const shifted: THREE.Vector3[] = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24;
        const p = curve.getPointAt(t);
        curve.getTangentAt(t, tan);
        perp.crossVectors(tan, up).normalize().multiplyScalar(off);
        shifted.push(new THREE.Vector3(p.x + perp.x, 0.095, p.z + perp.z));
      }
      const laneMesh = new THREE.Mesh(
        tk.track(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(shifted), 32, idx === 1 ? 0.038 : 0.045, 4, false)),
        idx === 1 ? flowLineMat : tk.mats.softAmber
      );
      g.add(laneMesh);
    });

    // Painted zebra pedestrian crossings near roundabout junction
    if (addCrosswalks) {
      const p0 = curve.getPointAt(0.14);
      curve.getTangentAt(0.14, tan);
      perp.crossVectors(tan, up).normalize();
      const ang = Math.atan2(tan.x, tan.z);
      for (let k = -3; k <= 3; k++) {
        const stripe = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.12, 0.015, 0.56)), whitePaint);
        stripe.position.set(p0.x + perp.x * (k * 0.22), 0.1, p0.z + perp.z * (k * 0.22));
        stripe.rotation.y = ang;
        g.add(stripe);
      }
    }

    // Curved arm streetlights on both sidewalks
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      const p = curve.getPointAt(t);
      curve.getTangentAt(t, tan);
      perp.crossVectors(tan, up).normalize();
      const side = width * 0.62;
      lampSpots.push({ x: p.x + perp.x * side, z: p.z + perp.z * side, angle: Math.atan2(-perp.x, -perp.z) });
      lampSpots.push({ x: p.x - perp.x * side, z: p.z - perp.z * side, angle: Math.atan2(perp.x, perp.z) });
    }
  };

  // Radial avenues linking central roundabout to all 6 surrounding districts
  districtPositions.forEach((tgt) => {
    const dir = tgt.clone().normalize();
    const start = dir.clone().multiplyScalar(11.1);
    const end = tgt.clone().sub(dir.clone().multiplyScalar(4.8));
    const mid = start.clone().lerp(end, 0.5);
    mid.x += (dir.z >= 0 ? 1 : -1) * 1.1;
    buildDetailedRoad([start, mid, end], 1.75, true);
  });

  // Outer tangential arterial loop connecting adjacent districts
  if (districtPositions.length >= 6) {
    const [travel, retain, acquire, risk, econ, capital] = districtPositions;
    buildDetailedRoad([travel, new THREE.Vector3(-11.2, 0, -17.5), retain], 1.05);
    buildDetailedRoad([retain, new THREE.Vector3(11.2, 0, -17.6), acquire], 1.05);
    buildDetailedRoad([acquire, new THREE.Vector3(21.6, 0, 0.4), capital], 1.05);
    buildDetailedRoad([capital, new THREE.Vector3(10.6, 0, 16.0), econ], 1.05);
    buildDetailedRoad([econ, new THREE.Vector3(-9.6, 0, 15.8), risk], 1.05);
    buildDetailedRoad([risk, new THREE.Vector3(-21.2, 0, 0.2), travel], 1.05);
  }

  // Ring sidewalk streetlamps pointing inward over the boulevard
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    lampSpots.push({
      x: Math.cos(a) * 11.78,
      z: Math.sin(a) * 11.78,
      angle: Math.atan2(-Math.cos(a), -Math.sin(a)),
    });
  }

  // Instanced curved-arm pole streetlights (pole + cantilevered arm + warm luminaire head)
  const poleGeo = tk.track(new THREE.CylinderGeometry(0.024, 0.04, 1.0, 6));
  const armGeo = tk.track(new THREE.BoxGeometry(0.03, 0.03, 0.34));
  const headGeo = tk.track(new THREE.BoxGeometry(0.11, 0.045, 0.16));
  const poles = new THREE.InstancedMesh(poleGeo, tk.mats.darkMetal, lampSpots.length);
  const arms = new THREE.InstancedMesh(armGeo, tk.mats.darkMetal, lampSpots.length);
  const heads = new THREE.InstancedMesh(headGeo, tk.mats.amberGlow, lampSpots.length);

  lampSpots.forEach((l, i) => {
    dObj.position.set(l.x, 0.5, l.z);
    dObj.rotation.set(0, l.angle, 0);
    dObj.scale.setScalar(1);
    dObj.updateMatrix();
    poles.setMatrixAt(i, dObj.matrix);

    dObj.position.set(l.x + Math.sin(l.angle) * 0.14, 1.01, l.z + Math.cos(l.angle) * 0.14);
    dObj.updateMatrix();
    arms.setMatrixAt(i, dObj.matrix);

    dObj.position.set(l.x + Math.sin(l.angle) * 0.27, 0.99, l.z + Math.cos(l.angle) * 0.27);
    dObj.updateMatrix();
    heads.setMatrixAt(i, dObj.matrix);
  });
  [poles, arms, heads].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    g.add(m);
  });

  return { group: g, flowTex };
}
