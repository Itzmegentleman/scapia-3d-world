import * as THREE from 'three';
import { EcosystemHitData } from '../buildEcosystemWorld';
import {
  SceneToolkit,
  buildDetailedStaircase,
  buildPlazaFountain,
  buildRooftopEquipment,
  createSignPlateTex,
} from './shared';

/**
 * Rebuilt Issuance & Spend Financial City — 10 buildings with genuinely DIFFERENT geometric
 * silhouettes (chamfered octagonal prism, stepped twin-wing, vertical-fin slim tower,
 * curved-front office, classical podium mid-rise, plus supporting retail/office blocks!).
 */
export function buildIssuanceSkyline(
  tk: SceneToolkit,
  hitMeshes: THREE.Mesh[],
  customGlb?: THREE.Group | null
): THREE.Group {
  const g = new THREE.Group();

  const plaza = new THREE.Mesh(tk.track(new THREE.BoxGeometry(16.2, 0.24, 12.6)), tk.pbr.concrete);
  plaza.position.y = 0.12;
  plaza.receiveShadow = true;
  g.add(plaza);

  const stair = buildDetailedStaircase(tk, {
    width: 3.4,
    totalHeight: 0.24,
    totalDepth: 0.92,
    steps: 4,
    hasLanding: false,
  });
  stair.position.set(-1.4, 0, 6.7);
  g.add(stair);

  if (customGlb) {
    const hero = customGlb.clone(true);
    hero.position.y = 0.24;
    g.add(hero);
    return g;
  }

  const citySpecs = [
    { name: 'Mumbai', x: -3.4, z: -2.6, w: 2.35, d: 2.2, h: 8.1, kind: 'chamfer', mat: tk.mats.coolGlass },
    { name: 'Delhi NCR', x: 1.1, z: -3.0, w: 2.6, d: 2.0, h: 7.0, kind: 'twin', mat: tk.mats.warmGlass },
    { name: 'Bengaluru', x: 4.7, z: -1.8, w: 1.9, d: 1.95, h: 6.1, kind: 'fins', mat: tk.mats.coolGlass },
    { name: 'Hyderabad', x: -4.6, z: 1.9, w: 2.75, d: 1.9, h: 3.6, kind: 'classical', mat: tk.mats.warmGlass },
    { name: 'Chennai', x: -0.6, z: 2.0, w: 2.1, d: 1.9, h: 5.0, kind: 'stepped', mat: tk.mats.warmGlass },
    { name: 'Kolkata', x: 2.9, z: 2.3, w: 1.95, d: 1.85, h: 4.0, kind: 'curved', mat: tk.mats.coolGlass },
    { name: 'Pune', x: -5.8, z: -1.1, w: 1.55, d: 1.55, h: 4.7, kind: 'fins', mat: tk.mats.coolGlass },
    { name: 'Ahmedabad', x: 5.8, z: 1.6, w: 1.6, d: 1.5, h: 3.3, kind: 'stepped', mat: tk.mats.warmGlass },
    { name: 'Kochi', x: -1.1, z: -4.8, w: 1.7, d: 1.4, h: 5.2, kind: 'chamfer', mat: tk.mats.warmGlass },
    { name: 'Jaipur', x: 3.8, z: -4.5, w: 1.8, d: 1.55, h: 4.2, kind: 'classical', mat: tk.pbr.stone },
  ];

  citySpecs.forEach((sp) => {
    const bg = new THREE.Group();
    bg.position.set(sp.x, 0.24, sp.z);
    g.add(bg);

    const podium = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 1.18, 0.68, sp.d * 1.18)), tk.pbr.stone);
    podium.position.y = 0.34;
    podium.castShadow = true;
    bg.add(podium);

    const canopy = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.66, 0.06, 0.36)), tk.mats.bronze);
    canopy.position.set(0, 0.56, sp.d * 0.59 + 0.16);
    bg.add(canopy);

    if (sp.kind === 'chamfer') {
      // Chamfered 8-sided blue/amber glass hero skyscraper with diagonal sloped crown + spire
      const sh = new THREE.Shape();
      const hw = sp.w * 0.5;
      const hd = sp.d * 0.5;
      const ch = 0.34;
      sh.moveTo(-hw + ch, -hd);
      sh.lineTo(hw - ch, -hd);
      sh.lineTo(hw, -hd + ch);
      sh.lineTo(hw, hd - ch);
      sh.lineTo(hw - ch, hd);
      sh.lineTo(-hw + ch, hd);
      sh.lineTo(-hw, hd - ch);
      sh.lineTo(-hw, -hd + ch);
      sh.closePath();
      const geo = tk.track(new THREE.ExtrudeGeometry(sh, { depth: sp.h, bevelEnabled: false }));
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, sp.mat);
      mesh.position.y = 0.68;
      mesh.castShadow = true;
      bg.add(mesh);
      const crown = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.62, 0.65, sp.d * 0.62)), tk.mats.darkMetal);
      crown.position.y = 0.68 + sp.h + 0.32;
      bg.add(crown);
      const trim = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.68, 0.055, sp.d * 0.68)), tk.mats.softAmber);
      trim.position.y = 0.68 + sp.h + 0.66;
      bg.add(trim);
      const spire = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.03, 0.09, 2.2, 8)), tk.pbr.marble);
      spire.position.y = 0.68 + sp.h + 1.75;
      bg.add(spire);
    } else if (sp.kind === 'twin') {
      // Twin-wing stepped modern corporate tower joined by central glazed bridge core
      [-0.28, 0.28].forEach((ox, idx) => {
        const hh = idx === 0 ? sp.h : sp.h * 0.84;
        const wing = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.44, hh, sp.d)), sp.mat);
        wing.position.set(ox * sp.w, 0.68 + hh / 2, 0);
        wing.castShadow = true;
        bg.add(wing);
        const cap = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.48, 0.06, sp.d * 1.04)), tk.mats.softAmber);
        cap.position.set(ox * sp.w, 0.68 + hh + 0.03, 0);
        bg.add(cap);
      });
      const core = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.26, sp.h * 0.68, sp.d * 0.72)), tk.mats.coolGlass);
      core.position.set(0, 0.68 + sp.h * 0.34, 0);
      bg.add(core);
      bg.add(buildRooftopEquipment(tk, sp.w * 0.4, sp.d * 0.7, 0.68 + sp.h + 0.06).translateX(-sp.w * 0.28));
    } else if (sp.kind === 'fins') {
      // Narrow financial tower wrapped in vertical architectural bronze mullions
      const shaft = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w, sp.h, sp.d)), sp.mat);
      shaft.position.y = 0.68 + sp.h / 2;
      shaft.castShadow = true;
      bg.add(shaft);
      for (let f = -3; f <= 3; f++) {
        const fx = (f / 3) * (sp.w * 0.46);
        const finF = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.055, sp.h + 0.14, 0.12)), tk.mats.bronze);
        finF.position.set(fx, 0.68 + sp.h / 2, sp.d * 0.51);
        bg.add(finF);
        const finB = finF.clone();
        finB.position.z = -sp.d * 0.51;
        bg.add(finB);
      }
      bg.add(buildRooftopEquipment(tk, sp.w * 0.78, sp.d * 0.78, 0.68 + sp.h + 0.04));
    } else if (sp.kind === 'curved') {
      // Smooth D-shaped curved-front glass office tower
      const cyl = new THREE.Mesh(
        tk.track(new THREE.CylinderGeometry(sp.w * 0.52, sp.w * 0.52, sp.h, 24)),
        sp.mat
      );
      cyl.scale.z = sp.d / sp.w;
      cyl.position.y = 0.68 + sp.h / 2;
      cyl.castShadow = true;
      bg.add(cyl);
      const collar = new THREE.Mesh(tk.track(new THREE.TorusGeometry(sp.w * 0.52, 0.06, 8, 24)), tk.mats.bronze);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.68 + sp.h;
      bg.add(collar);
      const roofCap = new THREE.Mesh(
        tk.track(new THREE.CylinderGeometry(sp.w * 0.51, sp.w * 0.51, 0.08, 24)),
        tk.mats.darkMetal
      );
      roofCap.scale.z = sp.d / sp.w;
      roofCap.position.y = 0.68 + sp.h + 0.02;
      bg.add(roofCap);
      bg.add(buildRooftopEquipment(tk, sp.w * 0.65, sp.d * 0.65, 0.68 + sp.h + 0.06));
    } else if (sp.kind === 'stepped') {
      const lower = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w, sp.h * 0.66, sp.d)), sp.mat);
      lower.position.y = 0.68 + sp.h * 0.33;
      lower.castShadow = true;
      bg.add(lower);
      const upper = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.72, sp.h * 0.34, sp.d * 0.72)), sp.mat);
      upper.position.y = 0.68 + sp.h * 0.83;
      bg.add(upper);
      const trim = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 0.76, 0.055, sp.d * 0.76)), tk.mats.softAmber);
      trim.position.y = 0.68 + sp.h + 0.03;
      bg.add(trim);
      bg.add(buildRooftopEquipment(tk, sp.w * 0.6, sp.d * 0.6, 0.68 + sp.h + 0.06));
    } else {
      // Classical stone-and-glass podium building with cornice & pitched roof
      const body = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w, sp.h, sp.d)), sp.mat);
      body.position.y = 0.68 + sp.h / 2;
      body.castShadow = true;
      bg.add(body);
      const cornice = new THREE.Mesh(tk.track(new THREE.BoxGeometry(sp.w * 1.1, 0.22, sp.d * 1.1)), tk.pbr.marble);
      cornice.position.y = 0.68 + sp.h + 0.11;
      bg.add(cornice);
      const ped = new THREE.Mesh(tk.track(new THREE.ConeGeometry(sp.w * 0.62, 0.72, 4)), tk.pbr.stone);
      ped.rotation.y = Math.PI / 4;
      ped.position.y = 0.68 + sp.h + 0.58;
      bg.add(ped);
    }

    const hit = new THREE.Mesh(
      tk.track(new THREE.BoxGeometry(sp.w * 1.2, sp.h + 2.5, sp.d * 1.2)),
      tk.track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hit.position.y = (sp.h + 2.5) / 2;
    hit.userData = {
      kind: 'city',
      zoneId: 'acquire',
      viewId: 'issuance',
      value: sp.name,
      label: sp.name,
    } satisfies EcosystemHitData;
    bg.add(hit);
    hitMeshes.push(hit);
  });

  return g;
}

/**
 * Rebuilt Capital & Banking Campus — substantial multi-building district!
 * Grand neoclassical Federal Bank HQ + BOBCARD tower + Axis Bank tower + Treasury Glass Annex
 * + Corner Institutional Wing + Reflecting Fountain Pool.
 */
export function buildCapitalDistrict(
  tk: SceneToolkit,
  hitMeshes: THREE.Mesh[],
  customBankGlb?: THREE.Group | null
): THREE.Group {
  const g = new THREE.Group();

  const pool = new THREE.Mesh(tk.track(new THREE.BoxGeometry(15.0, 0.14, 11.2)), tk.mats.water);
  pool.position.y = 0.07;
  g.add(pool);
  const plaza = new THREE.Mesh(tk.track(new THREE.BoxGeometry(13.2, 0.24, 9.6)), tk.pbr.concrete);
  plaza.position.y = 0.2;
  plaza.receiveShadow = true;
  g.add(plaza);

  g.add(buildPlazaFountain(tk, new THREE.Vector3(-4.9, 0.14, 4.1), 65, 1.2, 0.55));

  if (customBankGlb) {
    const hero = customBankGlb.clone(true);
    hero.position.set(-1.35, 0.32, 0.2);
    g.add(hero);
  } else {
    const fed = new THREE.Group();
    fed.position.set(-1.35, 0.32, 0.35);
    g.add(fed);

    const plinth = new THREE.Mesh(tk.track(new THREE.BoxGeometry(6.4, 0.52, 4.6)), tk.pbr.marble);
    plinth.position.y = 0.26;
    fed.add(plinth);

    const grandStair = buildDetailedStaircase(tk, {
      width: 4.4,
      totalHeight: 0.52,
      totalDepth: 1.55,
      steps: 6,
      hasLanding: false,
    });
    grandStair.position.set(0, 0, 2.95);
    fed.add(grandStair);

    const hall = new THREE.Mesh(tk.track(new THREE.BoxGeometry(5.6, 2.9, 3.3)), tk.pbr.stone);
    hall.position.set(0, 1.97, -0.3);
    hall.castShadow = true;
    fed.add(hall);

    [-1.6, 0, 1.6].forEach((dx, i) => {
      const bay = new THREE.Mesh(
        tk.track(new THREE.BoxGeometry(i === 1 ? 1.15 : 0.72, i === 1 ? 1.95 : 1.55, 0.14)),
        tk.mats.lobbyGlass
      );
      bay.position.set(dx, i === 1 ? 1.48 : 1.62, 1.38);
      fed.add(bay);
    });

    const uplight = new THREE.Mesh(tk.track(new THREE.BoxGeometry(5.2, 0.08, 0.2)), tk.mats.softAmber);
    uplight.position.set(0, 0.56, 1.5);
    fed.add(uplight);

    // Warm recessed architectural PointLight spilling between the 8 fluted marble columns
    const porticoLight = new THREE.PointLight('#FFAF5A', 7.5, 9.5, 1.8);
    porticoLight.position.set(0, 2.2, 1.55);
    fed.add(porticoLight);

    const colGeo = tk.track(new THREE.CylinderGeometry(0.155, 0.19, 2.84, 12));
    const baseGeo = tk.track(new THREE.BoxGeometry(0.48, 0.14, 0.48));
    const capGeo = tk.track(new THREE.BoxGeometry(0.5, 0.14, 0.5));
    for (let i = 0; i < 8; i++) {
      const cx = -2.45 + i * 0.7;
      const col = new THREE.Mesh(colGeo, tk.pbr.marble);
      col.position.set(cx, 1.94, 1.72);
      col.castShadow = true;
      fed.add(col);
      const base = new THREE.Mesh(baseGeo, tk.pbr.marble);
      base.position.set(cx, 0.59, 1.72);
      fed.add(base);
      const cap = new THREE.Mesh(capGeo, tk.pbr.marble);
      cap.position.set(cx, 3.36, 1.72);
      fed.add(cap);
    }

    const entablature = new THREE.Mesh(tk.track(new THREE.BoxGeometry(6.15, 0.6, 4.15)), tk.pbr.marble);
    entablature.position.set(0, 3.65, 0.05);
    fed.add(entablature);

    const fedSignTex = tk.track(createSignPlateTex('FEDERAL BANK'));
    const fedSign = new THREE.Mesh(
      tk.track(new THREE.PlaneGeometry(4.4, 0.46)),
      tk.track(new THREE.MeshStandardMaterial({ map: fedSignTex, emissiveMap: fedSignTex, emissive: new THREE.Color('#FFDCA8'), emissiveIntensity: 0.7 }))
    );
    fedSign.position.set(0, 3.65, 2.14);
    fed.add(fedSign);

    const pedShape = new THREE.Shape();
    pedShape.moveTo(-3.2, 0);
    pedShape.lineTo(3.2, 0);
    pedShape.lineTo(0, 1.34);
    pedShape.closePath();
    const pedGeo = tk.track(new THREE.ExtrudeGeometry(pedShape, { depth: 4.18, bevelEnabled: true, bevelThickness: 0.045, bevelSize: 0.045, bevelSegments: 1 }));
    pedGeo.translate(0, 3.95, -1.98);
    const ped = new THREE.Mesh(pedGeo, tk.pbr.marble);
    ped.castShadow = true;
    fed.add(ped);
  }

  // BOBCARD & Axis Bank partner skyscrapers
  const bob = new THREE.Mesh(tk.track(new THREE.BoxGeometry(2.25, 6.6, 2.1)), tk.mats.coolGlass);
  bob.position.set(3.8, 3.62, -2.0);
  bob.castShadow = true;
  g.add(bob);
  const bobTrim = new THREE.Mesh(tk.track(new THREE.BoxGeometry(2.33, 0.06, 2.18)), tk.mats.softAmber);
  bobTrim.position.set(3.8, 6.95, -2.0);
  g.add(bobTrim);
  g.add(buildRooftopEquipment(tk, 1.8, 1.7, 6.98).translateX(3.8).translateZ(-2.0));
  const bobTex = tk.track(createSignPlateTex('BOBCARD'));
  const bobSign = new THREE.Mesh(
    tk.track(new THREE.PlaneGeometry(1.9, 0.36)),
    tk.track(new THREE.MeshStandardMaterial({ map: bobTex, emissiveMap: bobTex, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.65 }))
  );
  bobSign.position.set(3.8, 6.65, -0.92);
  g.add(bobSign);

  const axis = new THREE.Mesh(tk.track(new THREE.BoxGeometry(2.05, 4.8, 1.95)), tk.mats.warmGlass);
  axis.position.set(3.9, 2.72, 1.6);
  axis.castShadow = true;
  g.add(axis);
  const axisTrim = new THREE.Mesh(tk.track(new THREE.BoxGeometry(2.13, 0.06, 2.03)), tk.mats.softAmber);
  axisTrim.position.set(3.9, 5.15, 1.6);
  g.add(axisTrim);
  g.add(buildRooftopEquipment(tk, 1.6, 1.5, 5.18).translateX(3.9).translateZ(1.6));
  const axisTex = tk.track(createSignPlateTex('AXIS BANK'));
  const axisSign = new THREE.Mesh(
    tk.track(new THREE.PlaneGeometry(1.8, 0.34)),
    tk.track(new THREE.MeshStandardMaterial({ map: axisTex, emissiveMap: axisTex, emissive: new THREE.Color('#FFFFFF'), emissiveIntensity: 0.65 }))
  );
  axisSign.position.set(3.9, 4.85, 2.59);
  g.add(axisSign);

  // Additional supporting institutional campus wings (Treasury Annex + Glass Office)
  const annex = new THREE.Mesh(tk.track(new THREE.BoxGeometry(3.2, 2.5, 2.1)), tk.mats.warmGlass);
  annex.position.set(-1.5, 1.57, -3.2);
  annex.castShadow = true;
  g.add(annex);
  const annexRoof = new THREE.Mesh(tk.track(new THREE.BoxGeometry(3.4, 0.14, 2.3)), tk.pbr.stone);
  annexRoof.position.set(-1.5, 2.88, -3.2);
  g.add(annexRoof);

  const westWing = new THREE.Mesh(tk.track(new THREE.BoxGeometry(1.9, 3.2, 2.2)), tk.mats.coolGlass);
  westWing.position.set(-5.2, 1.92, -1.6);
  westWing.castShadow = true;
  g.add(westWing);
  const westCap = new THREE.Mesh(tk.track(new THREE.BoxGeometry(2.05, 0.12, 2.35)), tk.mats.bronze);
  westCap.position.set(-5.2, 3.58, -1.6);
  g.add(westCap);

  [
    { name: 'Federal Bank', x: -1.35, z: 0.35, w: 6.4, h: 5.5 },
    { name: 'BOBCARD', x: 3.8, z: -2.0, w: 2.3, h: 7.0 },
    { name: 'Axis Bank', x: 3.9, z: 1.6, w: 2.2, h: 5.2 },
  ].forEach((b) => {
    const hit = new THREE.Mesh(
      tk.track(new THREE.BoxGeometry(b.w, b.h, 3.2)),
      tk.track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hit.position.set(b.x, b.h / 2, b.z);
    hit.userData = {
      kind: 'bank',
      zoneId: 'capital',
      viewId: 'capital',
      value: b.name,
      label: b.name,
    } satisfies EcosystemHitData;
    g.add(hit);
    hitMeshes.push(hit);
  });

  return g;
}
