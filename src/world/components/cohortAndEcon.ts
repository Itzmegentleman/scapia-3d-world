import * as THREE from 'three';
import { ScapiaWorldDataset } from '../../data';
import { SceneToolkit, buildDetailedStaircase, buildRooftopEquipment } from './shared';

/**
 * Rebuilt Cohort Retention Spiral Landmark — NO opaque chunky cylinder core!
 * Open hollow sunlit atrium with slender structural columns, diagonal bracing struts,
 * 7 sweeping offset cantilevered elliptical floors, flush glass balustrades & bronze handrails.
 */
export function buildCohortSpiral(
  tk: SceneToolkit,
  data: ScapiaWorldDataset,
  customGlb?: THREE.Group | null
): { group: THREE.Group; bands: THREE.Mesh[] } {
  const g = new THREE.Group();

  // Landscaped base island + curved reflecting water basin
  const lawn = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(6.75, 6.95, 0.14, 56)), tk.pbr.grass);
  lawn.position.y = 0.07;
  g.add(lawn);
  const pool = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(5.85, 6.0, 0.18, 56)), tk.mats.water);
  pool.position.y = 0.09;
  g.add(pool);
  const curb = new THREE.Mesh(tk.track(new THREE.TorusGeometry(5.9, 0.14, 8, 56)), tk.pbr.stone);
  curb.rotation.x = Math.PI / 2;
  curb.position.y = 0.18;
  g.add(curb);

  const bands: THREE.Mesh[] = [];
  if (customGlb) {
    const hero = customGlb.clone(true);
    hero.position.y = 0.18;
    g.add(hero);
    return { group: g, bands };
  }

  // Open glazed hollow central atrium frame (slender vertical ring of columns + sunlit oculus dome!)
  const atriumColGeo = tk.track(new THREE.CylinderGeometry(0.065, 0.08, 6.0, 8));
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const col = new THREE.Mesh(atriumColGeo, tk.mats.bronze);
    col.position.set(Math.cos(a) * 1.48, 3.05, Math.sin(a) * 1.48);
    g.add(col);
  }
  const innerGlassTube = new THREE.Mesh(
    tk.track(new THREE.CylinderGeometry(1.42, 1.42, 5.6, 32, 1, true)),
    tk.mats.railGlass
  );
  innerGlassTube.position.y = 2.9;
  g.add(innerGlassTube);

  const warmFloorGlow = new THREE.Mesh(
    tk.track(new THREE.CylinderGeometry(1.45, 1.45, 0.12, 32)),
    tk.mats.lobbyGlass
  );
  warmFloorGlow.position.y = 0.25;
  g.add(warmFloorGlow);

  const capRing = new THREE.Mesh(tk.track(new THREE.TorusGeometry(1.56, 0.11, 8, 36)), tk.mats.bronze);
  capRing.rotation.x = Math.PI / 2;
  capRing.position.y = 6.02;
  g.add(capRing);

  const entryStair = buildDetailedStaircase(tk, {
    width: 1.9,
    totalHeight: 0.42,
    totalDepth: 1.25,
    steps: 4,
    hasLanding: false,
  });
  entryStair.position.set(0, 0.1, 6.0);
  g.add(entryStair);

  // 7 sweeping offset cantilevered helical floors with glass balustrades, bronze rails & structural columns
  data.cohortsMeta.cohorts.forEach((c, idx) => {
    const sweep = Math.max(1.25, (c.m0toN.length / 13) * Math.PI * 1.92);
    const outerR = 4.45 - idx * 0.2;
    const innerR = Math.max(1.55, outerR - 1.5);
    const sh = new THREE.Shape();
    sh.absarc(0, 0, outerR, 0, sweep, false);
    sh.absarc(0, 0, innerR, sweep, 0, true);
    sh.closePath();

    const geo = tk.track(
      new THREE.ExtrudeGeometry(sh, {
        depth: 0.26,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.03,
        bevelSegments: 2,
        curveSegments: 42,
      })
    );
    geo.rotateX(-Math.PI / 2);
    const band = new THREE.Mesh(geo, idx % 2 === 0 ? tk.pbr.marble : tk.mats.bronze);
    band.position.y = 0.56 + idx * 0.78;
    band.rotation.y = idx * 0.68;
    band.castShadow = true;

    // Warm recessed ceiling light strip under each tier
    const ledGeo = tk.track(new THREE.ExtrudeGeometry(sh, { depth: 0.045, bevelEnabled: false, curveSegments: 36 }));
    ledGeo.rotateX(-Math.PI / 2);
    const led = new THREE.Mesh(ledGeo, tk.mats.softAmber);
    led.position.y = -0.045;
    band.add(led);

    // Flush-aligned glass balustrade + metallic top handrail
    const rail = new THREE.Mesh(
      tk.track(new THREE.CylinderGeometry(outerR - 0.02, outerR - 0.02, 0.3, 36, 1, true, Math.PI / 2, sweep)),
      tk.mats.railGlass
    );
    rail.position.y = 0.42;
    band.add(rail);

    const handrail = new THREE.Mesh(
      tk.track(new THREE.TorusGeometry(outerR - 0.02, 0.025, 6, 36, sweep)),
      tk.mats.bronze
    );
    handrail.rotation.x = -Math.PI / 2;
    handrail.position.y = 0.57;
    band.add(handrail);

    // Slender structural vertical columns tying floor physically to slab beneath
    for (let k = 0; k < 6; k++) {
      const ca = (k / 5) * sweep * 0.92 + 0.04;
      const col = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.048, 0.055, 0.8, 8)), tk.mats.bronze);
      col.position.set(Math.cos(ca) * (outerR - 0.16), -0.36, -Math.sin(ca) * (outerR - 0.16));
      band.add(col);
    }

    g.add(band);
    bands.push(band);
  });

  return { group: g, bands };
}

export function drawUnitEconBillboard(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  data: ScapiaWorldDataset,
  monthIndex: number
) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#1C1410');
  bg.addColorStop(1, '#0F0C0A');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(255, 210, 184, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 4; i++) {
    const y = (h / 5) * i;
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(w - 28, y);
    ctx.stroke();
  }

  const rev = data.series.unit_economics_per_active_card.map((u) => u.revenue);
  const con = data.series.unit_economics_per_active_card.map((u) => u.contribution);
  const maxV = Math.max(...rev, 450);

  const plot = (arr: number[], stroke: string, fillAlpha: string) => {
    ctx.beginPath();
    arr.forEach((v, i) => {
      const x = 32 + (i / (arr.length - 1)) * (w - 64);
      const y = h - 42 - (v / maxV) * (h - 102);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.lineTo(w - 32, h - 42);
    ctx.lineTo(32, h - 42);
    ctx.closePath();
    ctx.fillStyle = fillAlpha;
    ctx.fill();
  };

  plot(rev, '#FFB26B', 'rgba(250, 144, 82, 0.25)');
  plot(con, '#3AD19F', 'rgba(31, 157, 116, 0.22)');

  const cx = 32 + (monthIndex / (rev.length - 1)) * (w - 64);
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, 44);
  ctx.lineTo(cx, h - 42);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#FFE4C8';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText('REVENUE vs CONTRIBUTION / CARD', 32, 34);
}

/**
 * Rebuilt Unit Economics Multi-Building Financial Analytics Campus (3 interconnected pavilions
 * + courtyard plaza + entrance staircases + steel-trussed freestanding live LED chart display).
 */
export function buildUnitEconHub(
  tk: SceneToolkit,
  data: ScapiaWorldDataset,
  customGlb?: THREE.Group | null
): { group: THREE.Group; ledCtx: CanvasRenderingContext2D; ledTex: THREE.CanvasTexture } {
  const g = new THREE.Group();

  const plinth = new THREE.Mesh(tk.track(new THREE.BoxGeometry(13.6, 0.28, 7.6)), tk.pbr.stone);
  plinth.position.y = 0.14;
  plinth.receiveShadow = true;
  g.add(plinth);

  const stair = buildDetailedStaircase(tk, {
    width: 3.0,
    totalHeight: 0.28,
    totalDepth: 0.95,
    steps: 4,
    hasLanding: false,
  });
  stair.position.set(-2.2, 0, 4.2);
  g.add(stair);

  if (customGlb) {
    const hero = customGlb.clone(true);
    hero.position.set(-2.2, 0.28, 0);
    g.add(hero);
  } else {
    const buildGlassPavilion = (px: number, pz: number, w: number, d: number, h: number, roofGarden: boolean) => {
      const pg = new THREE.Group();
      pg.position.set(px, 0.28, pz);
      const body = new THREE.Mesh(tk.track(new THREE.BoxGeometry(w, h, d)), tk.mats.hubGlass);
      body.position.y = h / 2;
      body.castShadow = true;
      pg.add(body);

      // Horizontal floor slab bands + vertical bronze mullions
      for (let ly = 0.95; ly < h - 0.1; ly += 0.95) {
        const band = new THREE.Mesh(tk.track(new THREE.BoxGeometry(w + 0.22, 0.12, d + 0.22)), tk.pbr.stone);
        band.position.y = ly;
        pg.add(band);
      }
      const roof = new THREE.Mesh(tk.track(new THREE.BoxGeometry(w + 0.52, 0.18, d + 0.52)), tk.mats.darkMetal);
      roof.position.y = h + 0.09;
      pg.add(roof);
      const soffit = new THREE.Mesh(tk.track(new THREE.BoxGeometry(w + 0.56, 0.045, d + 0.56)), tk.mats.softAmber);
      soffit.position.y = h - 0.01;
      pg.add(soffit);
      if (roofGarden) {
        const lawn = new THREE.Mesh(tk.track(new THREE.BoxGeometry(w - 0.3, 0.06, d - 0.3)), tk.pbr.grass);
        lawn.position.y = h + 0.2;
        pg.add(lawn);
      }
      pg.add(buildRooftopEquipment(tk, w * 0.45, d * 0.45, h + 0.2));
      g.add(pg);
    };

    // Main operations building + north research annex + west finance wing
    buildGlassPavilion(-3.6, 0.9, 4.1, 3.0, 2.35, true);
    buildGlassPavilion(-0.2, -1.6, 3.2, 2.4, 2.9, false);
    buildGlassPavilion(-4.8, -1.9, 2.3, 2.0, 1.85, true);

    // Covered glass skybridge tying the operations wings together
    const bridge = new THREE.Mesh(tk.track(new THREE.BoxGeometry(2.2, 0.65, 0.72)), tk.mats.coolGlass);
    bridge.position.set(-2.3, 1.45, -0.6);
    g.add(bridge);
  }

  // Physical steel-trussed freestanding LED analytics billboard
  const ledCanvas = document.createElement('canvas');
  ledCanvas.width = 640;
  ledCanvas.height = 360;
  const ledCtx = ledCanvas.getContext('2d')!;
  drawUnitEconBillboard(ledCtx, 640, 360, data, 23);
  const ledTex = tk.track(new THREE.CanvasTexture(ledCanvas));
  ledTex.colorSpace = THREE.SRGBColorSpace;
  ledTex.anisotropy = 8;

  const board = new THREE.Group();
  board.position.set(3.5, 0.28, 0.25);
  board.rotation.y = -0.22;
  g.add(board);

  [-1.8, 1.8].forEach((sx) => {
    const leg = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(0.08, 0.12, 0.72, 8)), tk.mats.darkMetal);
    leg.position.set(sx, 0.36, 0);
    board.add(leg);
  });
  const frame = new THREE.Mesh(tk.track(new THREE.BoxGeometry(4.95, 2.92, 0.24)), tk.mats.darkMetal);
  frame.position.set(0, 1.92, 0);
  frame.castShadow = true;
  board.add(frame);

  const screen = new THREE.Mesh(
    tk.track(new THREE.PlaneGeometry(4.65, 2.62)),
    tk.track(
      new THREE.MeshStandardMaterial({
        map: ledTex,
        emissiveMap: ledTex,
        emissive: new THREE.Color('#FFFFFF'),
        emissiveIntensity: 0.9,
        roughness: 0.22,
      })
    )
  );
  screen.position.set(0, 1.92, 0.135);
  board.add(screen);

  return { group: g, ledCtx, ledTex };
}
