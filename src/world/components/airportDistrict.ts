import * as THREE from 'three';
import { EcosystemHitData } from '../buildEcosystemWorld';
import { SceneToolkit, buildRooftopEquipment } from './shared';

function createRunwayTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1B1A19';
  ctx.fillRect(0, 0, 1024, 128);
  ctx.fillStyle = 'rgba(0,0,0,0.36)';
  ctx.fillRect(140, 28, 180, 72);
  ctx.fillRect(700, 28, 180, 72);
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  ctx.fillRect(0, 8, 1024, 4);
  ctx.fillRect(0, 116, 1024, 4);
  for (let i = 0; i < 6; i++) {
    ctx.fillRect(18, 18 + i * 16, 46, 9);
    ctx.fillRect(960, 18 + i * 16, 46, 9);
  }
  ctx.fillRect(150, 26, 44, 18);
  ctx.fillRect(150, 84, 44, 18);
  ctx.fillRect(830, 26, 44, 18);
  ctx.fillRect(830, 84, 44, 18);
  for (let x = 220; x < 804; x += 48) {
    ctx.fillRect(x, 61, 28, 6);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export interface AirportBuildResult {
  group: THREE.Group;
  flyingPlanes: { curve: THREE.CatmullRomCurve3; obj: THREE.Group; t: number; speed: number; routeIndex: number }[];
}

export function buildAirportDistrict(
  tk: SceneToolkit,
  opts: {
    a320Template: THREE.Group | null;
    b787Template: THREE.Group | null;
    customTerminalGlb?: THREE.Group | null;
    customTugGlb?: THREE.Group | null;
    hitMeshes: THREE.Mesh[];
  }
): AirportBuildResult {
  const g = new THREE.Group();
  const dObj = new THREE.Object3D();

  // Concrete apron slab with subtle perimeter curb
  const apPad = new THREE.Mesh(tk.track(new THREE.BoxGeometry(16.2, 0.14, 11.6)), tk.pbr.concrete);
  apPad.position.y = 0.07;
  apPad.receiveShadow = true;
  g.add(apPad);

  // Main runway with threshold piano keys, aiming blocks & edge lights
  const rwyTex = tk.track(createRunwayTex());
  const rwyMat = tk.track(new THREE.MeshStandardMaterial({ map: rwyTex, roughness: 0.72, metalness: 0.1 }));
  const rwyMain = new THREE.Mesh(tk.track(new THREE.BoxGeometry(15.0, 0.16, 1.5)), rwyMat);
  rwyMain.position.set(0, 0.09, 2.8);
  rwyMain.receiveShadow = true;
  g.add(rwyMain);

  // Parallel taxiway + connecting turn-offs
  const taxiway = new THREE.Mesh(tk.track(new THREE.BoxGeometry(13.8, 0.15, 0.85)), tk.mats.roadAsphalt);
  taxiway.position.set(0, 0.08, 1.4);
  g.add(taxiway);
  const taxiLine = new THREE.Mesh(tk.track(new THREE.BoxGeometry(13.2, 0.02, 0.06)), tk.mats.softAmber);
  taxiLine.position.set(0, 0.165, 1.4);
  g.add(taxiLine);
  [-5.2, 5.2].forEach((tx) => {
    const conn = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.9, 0.155, 1.3)), tk.mats.roadAsphalt);
    conn.position.set(tx, 0.082, 2.1);
    g.add(conn);
  });

  // Runway glowing edge light markers
  const edgeGeo = tk.track(new THREE.SphereGeometry(0.055, 6, 6));
  const edgeInst = new THREE.InstancedMesh(edgeGeo, tk.mats.amberGlow, 32);
  for (let i = 0; i < 16; i++) {
    const lx = -7.0 + i * (14.0 / 15);
    dObj.position.set(lx, 0.21, 2.02);
    dObj.scale.setScalar(1);
    dObj.updateMatrix();
    edgeInst.setMatrixAt(i * 2, dObj.matrix);
    dObj.position.set(lx, 0.21, 3.58);
    dObj.updateMatrix();
    edgeInst.setMatrixAt(i * 2 + 1, dObj.matrix);
  }
  edgeInst.instanceMatrix.needsUpdate = true;
  g.add(edgeInst);

  // Path B: optional bespoke Blender terminal GLB swap hook
  if (opts.customTerminalGlb) {
    const term = opts.customTerminalGlb.clone(true);
    term.position.set(0, 0.14, -2.7);
    g.add(term);
  } else {
    // Segmented curved glass-and-steel vaulted terminal with exposed diagrid trusses!
    const archShape = new THREE.Shape();
    archShape.moveTo(-5.3, 0);
    archShape.quadraticCurveTo(0, 2.9, 5.3, 0);
    archShape.lineTo(5.3, -0.2);
    archShape.quadraticCurveTo(0, 2.62, -5.3, -0.2);
    archShape.closePath();
    const roofGeo = tk.track(new THREE.ExtrudeGeometry(archShape, { depth: 3.7, bevelEnabled: false, curveSegments: 36 }));
    roofGeo.translate(0, 1.35, -4.55);
    const roof = new THREE.Mesh(roofGeo, tk.pbr.metal);
    roof.castShadow = true;
    g.add(roof);

    // 9 exposed structural bronze arch ribs + cross purlin beams (real truss depth!)
    const ribCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-5.32, 1.33, 0),
      new THREE.Vector3(0, 4.28, 0),
      new THREE.Vector3(5.32, 1.33, 0)
    );
    const ribTubeGeo = tk.track(new THREE.TubeGeometry(ribCurve, 32, 0.06, 6, false));
    for (let i = 0; i <= 8; i++) {
      const rib = new THREE.Mesh(ribTubeGeo, tk.mats.bronze);
      rib.position.z = -4.52 + i * 0.455;
      g.add(rib);
    }
    [-2.8, 0, 2.8].forEach((px) => {
      const pt = ribCurve.getPointAt((px + 5.32) / 10.64);
      const purlin = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.08, 0.08, 3.72)), tk.mats.bronze);
      purlin.position.set(px, pt.y + 0.02, -2.7);
      g.add(purlin);
    });

    // Warm interior glazed terminal concourse + vertical mullion columns
    const concourse = new THREE.Mesh(tk.track(new THREE.BoxGeometry(10.0, 1.98, 2.9)), tk.mats.hubGlass);
    concourse.position.set(0, 1.08, -2.7);
    concourse.castShadow = true;
    g.add(concourse);
    for (let cx = -4.6; cx <= 4.6; cx += 0.92) {
      const col = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.055, 0.055, 2.0, 8)), tk.mats.darkMetal);
      col.position.set(cx, 1.08, -1.2);
      g.add(col);
    }

    // Rooftop mechanical HVAC units
    g.add(buildRooftopEquipment(tk, 2.2, 1.2, 3.35));

    // Detailed flared ATC control tower with observation gallery + radar mast + red beacon
    const atcBase = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.32, 0.56, 4.9, 16)), tk.pbr.concrete);
    atcBase.position.set(6.3, 2.55, -2.9);
    atcBase.castShadow = true;
    g.add(atcBase);
    const atcRing = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.76, 0.52, 0.24, 16)), tk.pbr.stone);
    atcRing.position.set(6.3, 4.98, -2.9);
    g.add(atcRing);
    const atcDeck = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.96, 0.6, 0.76, 8)), tk.mats.coolGlass);
    atcDeck.position.set(6.3, 5.45, -2.9);
    g.add(atcDeck);
    const atcCap = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(1.08, 0.98, 0.16, 8)), tk.mats.darkMetal);
    atcCap.position.set(6.3, 5.92, -2.9);
    g.add(atcCap);
    const mast = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.025, 0.04, 1.35, 6)), tk.mats.darkMetal);
    mast.position.set(6.3, 6.66, -2.9);
    g.add(mast);
    const beacon = new THREE.Mesh(tk.track(new THREE.SphereGeometry(0.11, 8, 8)), tk.mats.redBeacon);
    beacon.position.set(6.3, 7.38, -2.9);
    g.add(beacon);
  }

  // 4 detailed glass jetbridges with support piers + multi-part ground baggage carts & pushback tugs
  [-3.6, -1.2, 1.2, 3.6].forEach((jx) => {
    const bridge = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.32, 0.3, 1.48)), tk.pbr.concrete);
    bridge.position.set(jx, 0.68, -0.56);
    g.add(bridge);
    const bGlass = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.35, 0.15, 1.1)), tk.mats.coolGlass);
    bGlass.position.set(jx, 0.72, -0.56);
    g.add(bGlass);
    const pier = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.05, 0.06, 0.62, 8)), tk.mats.darkMetal);
    pier.position.set(jx, 0.34, -0.04);
    g.add(pier);

    if (opts.customTugGlb) {
      const tug = opts.customTugGlb.clone(true);
      tug.position.set(jx + 0.56, 0.14, 0.22);
      g.add(tug);
    } else {
      // Multi-part ground tug + baggage cart trailer with tiny wheels
      const tug = new THREE.Group();
      tug.position.set(jx + 0.58, 0.16, 0.25);
      const cab = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.24, 0.15, 0.34)), tk.mats.bronze);
      cab.position.y = 0.09;
      tug.add(cab);
      const trailer = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.22, 0.12, 0.32)), tk.pbr.stone);
      trailer.position.set(0, 0.08, -0.4);
      tug.add(trailer);
      const beacon = new THREE.Mesh(tk.track(new THREE.SphereGeometry(0.03, 5, 5)), tk.mats.amberGlow);
      beacon.position.set(0, 0.19, 0.04);
      tug.add(beacon);
      g.add(tug);
    }
  });

  // Real GLB commercial airliner helper
  const spawnAirliner = (preferWide: boolean, scale: number): THREE.Group => {
    const tpl = preferWide ? opts.b787Template ?? opts.a320Template : opts.a320Template ?? opts.b787Template;
    if (tpl) {
      const inst = tpl.clone(true);
      inst.scale.setScalar(scale);
      return inst;
    }
    const fg = new THREE.Group();
    const f = new THREE.Mesh(tk.track(new THREE.ConeGeometry(0.3, 1.2, 8)), tk.pbr.marble);
    f.rotation.x = Math.PI / 2;
    fg.add(f);
    return fg;
  };

  // 4 real parked GLB airliners neatly nose-in along gates
  [-3.6, -1.2, 1.2, 3.6].forEach((px, idx) => {
    const plane = spawnAirliner(idx === 1 || idx === 2, idx === 1 ? 0.88 : 0.82);
    plane.position.set(px, 0.15, 0.24);
    plane.rotation.y = Math.PI;
    g.add(plane);
  });

  // Animated takeoff & approach flights elevated clearly above parked gates
  const takeoffCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-4.5, 0.28, 2.95),
    new THREE.Vector3(3.8, 0.95, 2.95),
    new THREE.Vector3(10.5, 4.8, -2.2),
    new THREE.Vector3(17.5, 8.8, -8.5),
  ]);
  const approachCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-19.0, 8.2, -7.8),
    new THREE.Vector3(-11.0, 4.8, -0.8),
    new THREE.Vector3(-3.8, 1.15, 2.8),
    new THREE.Vector3(4.5, 0.25, 2.8),
  ]);
  const flyingPlanes = [
    { curve: takeoffCurve, obj: spawnAirliner(true, 1.05), t: 0.62, speed: 0.082, routeIndex: 0 },
    { curve: approachCurve, obj: spawnAirliner(false, 0.96), t: 0.22, speed: 0.068, routeIndex: 1 },
  ];
  flyingPlanes.forEach((fp, idx) => {
    const hit = new THREE.Mesh(
      tk.track(new THREE.SphereGeometry(1.1, 8, 8)),
      tk.track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hit.userData = {
      kind: 'flight',
      zoneId: 'travel',
      viewId: 'travel',
      value: String(idx),
      label: `SC-${101 + idx}`,
      routeIndex: idx,
    } satisfies EcosystemHitData;
    fp.obj.add(hit);
    opts.hitMeshes.push(hit);
    g.add(fp.obj);

    const trail = new THREE.Line(
      tk.track(new THREE.BufferGeometry().setFromPoints(fp.curve.getPoints(56))),
      tk.track(new THREE.LineBasicMaterial({ color: '#FFE0BA', transparent: true, opacity: 0.42 }))
    );
    g.add(trail);
  });

  return { group: g, flyingPlanes };
}
