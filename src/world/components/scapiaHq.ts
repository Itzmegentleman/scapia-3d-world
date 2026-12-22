import * as THREE from 'three';
import { SceneToolkit, buildDetailedStaircase, buildPlazaFountain } from './shared';

function createScapiaEmblemTex(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Subtle architectural glass recess behind logo (NO heavy dark square)
  const halo = ctx.createRadialGradient(256, 200, 32, 256, 200, 175);
  halo.addColorStop(0, 'rgba(250, 144, 82, 0.44)');
  halo.addColorStop(1, 'rgba(206, 62, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 512);

  const bx = 186;
  const by = 110;
  ctx.fillStyle = '#E04D0C';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(bx, by, 140, 140, 32);
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 17;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx + 95, by + 40);
  ctx.bezierCurveTo(bx + 72, by + 20, bx + 37, by + 35, bx + 44, by + 58);
  ctx.bezierCurveTo(bx + 51, by + 80, bx + 98, by + 77, bx + 95, by + 104);
  ctx.bezierCurveTo(bx + 92, by + 122, bx + 51, by + 124, bx + 40, by + 104);
  ctx.stroke();

  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 94px "Plus Jakarta Sans", "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Scapia', 256, 368);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Rebuilt Central Scapia Headquarters — ZERO central cylinder!
 * Wide elongated elliptical 4-level curved glass pavilion with dense vertical bronze louver fins,
 * open sunlit landscaped central courtyard, recessed entrance lobby & grand stepped staircases,
 * sweeping sculptural asymmetrical wing sail bearing the glowing Scapia emblem, reflecting moat,
 * bridges, and twin sparkling fountains.
 */
export function buildScapiaHq(tk: SceneToolkit, customGlb?: THREE.Group | null): THREE.Group {
  const g = new THREE.Group();

  // Reflecting water moat + curved stone retaining curb
  const poolBase = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(9.2, 9.3, 0.14, 72)), tk.mats.water);
  poolBase.scale.set(1.06, 1, 0.96);
  poolBase.position.y = 0.07;
  g.add(poolBase);

  const poolCurb = new THREE.Mesh(tk.track(new THREE.TorusGeometry(9.2, 0.13, 8, 72)), tk.pbr.stone);
  poolCurb.rotation.x = Math.PI / 2;
  poolCurb.scale.set(1.06, 0.96, 1);
  poolCurb.position.y = 0.14;
  g.add(poolCurb);

  // Inner elliptical landscaped terrace + stone entrance plaza
  const hubGrass = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(7.85, 8.0, 0.34, 72)), tk.pbr.grass);
  hubGrass.scale.set(1.08, 1, 0.94);
  hubGrass.position.y = 0.22;
  hubGrass.receiveShadow = true;
  g.add(hubGrass);

  const plazaStone = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(7.05, 7.2, 0.18, 64)), tk.pbr.concrete);
  plazaStone.scale.set(1.08, 1, 0.92);
  plazaStone.position.y = 0.4;
  plazaStone.receiveShadow = true;
  g.add(plazaStone);

  // Twin animated fountains in front moat arcs
  g.add(buildPlazaFountain(tk, new THREE.Vector3(-6.2, 0.12, 5.7), 70, 1.35, 0.58));
  g.add(buildPlazaFountain(tk, new THREE.Vector3(6.2, 0.12, 5.7), 70, 1.35, 0.58));

  // 4 wood-decked glass-rail pedestrian bridges crossing the moat
  [0.62, 2.35, 3.85, 5.48].forEach((ang) => {
    const br = new THREE.Group();
    br.rotation.y = ang;
    const deck = new THREE.Mesh(tk.track(new THREE.BoxGeometry(1.26, 0.14, 2.3)), tk.pbr.wood);
    deck.position.set(0, 0.28, 8.32);
    deck.castShadow = true;
    br.add(deck);
    [-0.58, 0.58].forEach((rx) => {
      const glass = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.04, 0.28, 2.25)), tk.mats.railGlass);
      glass.position.set(rx, 0.48, 8.32);
      br.add(glass);
      const topRail = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.06, 0.04, 2.26)), tk.mats.bronze);
      topRail.position.set(rx, 0.63, 8.32);
      br.add(topRail);
    });
    g.add(br);
  });

  // Grand multi-flight front & side staircases with individual treads, risers, landings & handrails
  const frontStair = buildDetailedStaircase(tk, {
    width: 4.0,
    totalHeight: 0.48,
    totalDepth: 1.65,
    steps: 6,
    hasLanding: true,
  });
  frontStair.position.set(-0.2, 0.06, 6.85);
  g.add(frontStair);

  const sideStair = buildDetailedStaircase(tk, {
    width: 2.0,
    totalHeight: 0.48,
    totalDepth: 1.3,
    steps: 5,
    hasLanding: false,
  });
  sideStair.rotation.y = Math.PI * 0.48;
  sideStair.position.set(7.25, 0.06, 0.65);
  g.add(sideStair);

  // Path B: optional bespoke Blender `scapia_hq.glb` override hook
  if (customGlb) {
    const hero = customGlb.clone(true);
    hero.position.set(0, 0.48, 0);
    g.add(hero);
    return g;
  }

  // --- Elongated Elliptical 4-Level Curved Glass Headquarters (NO inner cylinder!) ---
  const ringShape = new THREE.Shape();
  ringShape.absellipse(0, 0, 7.25, 5.2, 0.14, Math.PI * 1.62, false, 0);
  ringShape.absellipse(0, 0, 4.45, 2.95, Math.PI * 1.62, 0.14, true, 0);
  ringShape.closePath();

  // Dark smoked reflective architectural dusk glazing behind 34 vertical bronze louver fins!
  const hqGlassMat = tk.track(
    new THREE.MeshStandardMaterial({
      color: '#161312',
      emissive: new THREE.Color('#D9782E'),
      emissiveIntensity: 0.24,
      roughness: 0.12,
      metalness: 0.88,
      envMapIntensity: 1.35,
    })
  );

  let fy = 0.48;
  const floors = [1.0, 0.96, 0.92, 0.86];
  floors.forEach((fh, idx) => {
    const sc = 1 - idx * 0.045;
    const rot = idx * 0.045;

    // Continuous curved floor-to-ceiling glazing band
    const glassGeo = tk.track(
      new THREE.ExtrudeGeometry(ringShape, {
        depth: fh - 0.18,
        bevelEnabled: false,
        curveSegments: 48,
      })
    );
    glassGeo.rotateX(-Math.PI / 2);
    const glass = new THREE.Mesh(glassGeo, hqGlassMat);
    glass.position.y = fy;
    glass.rotation.y = rot;
    glass.scale.setScalar(sc);
    glass.castShadow = true;
    glass.receiveShadow = true;
    g.add(glass);

    // Sweeping white-stone cantilevered floor slab + parapet edge
    const slabGeo = tk.track(
      new THREE.ExtrudeGeometry(ringShape, {
        depth: 0.16,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 1,
        curveSegments: 48,
      })
    );
    slabGeo.rotateX(-Math.PI / 2);
    const slab = new THREE.Mesh(slabGeo, tk.pbr.stone);
    slab.position.y = fy + fh - 0.16;
    slab.rotation.y = rot;
    slab.scale.setScalar(sc + 0.03);
    slab.castShadow = true;
    g.add(slab);

    // Warm recessed LED soffit glow tucked neatly under every cantilevered overhang
    const ledGeo = tk.track(
      new THREE.ExtrudeGeometry(ringShape, { depth: 0.038, bevelEnabled: false, curveSegments: 40 })
    );
    ledGeo.rotateX(-Math.PI / 2);
    const led = new THREE.Mesh(ledGeo, tk.mats.softAmber);
    led.position.y = fy + fh - 0.182;
    led.rotation.y = rot;
    led.scale.setScalar(sc + 0.033);
    g.add(led);

    // Dense vertical metallic architectural louver fins around entire elliptical facade!
    const finCount = 34;
    for (let k = 0; k <= finCount; k++) {
      const a = 0.18 + (k / finCount) * (Math.PI * 1.44);
      const rx = 7.34 * (sc + 0.012);
      const rz = 5.26 * (sc + 0.012);
      const fin = new THREE.Mesh(tk.track(new THREE.BoxGeometry(0.055, fh, 0.16)), tk.mats.bronze);
      const fx = Math.cos(a) * rx;
      const fz = -Math.sin(a) * rz;
      fin.position.set(fx, fy + fh / 2, fz);
      fin.rotation.y = -Math.atan2(fz, fx) + Math.PI / 2;
      g.add(fin);
    }

    fy += fh;
  });

  // Open landscaped inner courtyard garden (replaces old ugly cylinder!)
  const innerLawn = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(4.1, 4.2, 0.12, 48)), tk.pbr.grass);
  innerLawn.scale.set(1.06, 1, 0.68);
  innerLawn.position.y = 0.56;
  g.add(innerLawn);

  const innerPool = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(2.3, 2.35, 0.14, 40)), tk.mats.water);
  innerPool.scale.set(1.15, 1, 0.72);
  innerPool.position.y = 0.6;
  g.add(innerPool);

  // Rooftop landscaped green promenade ring
  const roofGarden = new THREE.Mesh(
    tk.track(new THREE.RingGeometry(4.0, 5.7, 56, 1, 0.2, Math.PI * 1.38)),
    tk.pbr.grass
  );
  roofGarden.scale.set(1.08, 0.78, 1);
  roofGarden.rotation.x = -Math.PI / 2;
  roofGarden.position.y = fy + 0.05;
  g.add(roofGarden);

  // Recessed main glass entrance canopy on front facade
  const canopy = new THREE.Mesh(tk.track(new THREE.BoxGeometry(3.8, 0.14, 1.45)), tk.mats.bronze);
  canopy.position.set(-0.2, 1.65, 5.5);
  canopy.castShadow = true;
  g.add(canopy);
  const lobbyDoor = new THREE.Mesh(tk.track(new THREE.BoxGeometry(3.1, 1.15, 0.18)), tk.mats.lobbyGlass);
  lobbyDoor.position.set(-0.2, 1.05, 5.0);
  g.add(lobbyDoor);

  // Signature sweeping sculpted curved metallic & marble wing rising from the right side
  const sailGroup = new THREE.Group();
  sailGroup.position.set(1.9, 0.48, -0.5);
  sailGroup.rotation.y = 0.08;
  g.add(sailGroup);

  const mainSailShape = new THREE.Shape();
  mainSailShape.moveTo(-2.8, 0);
  mainSailShape.quadraticCurveTo(-2.2, 5.2, 2.2, 7.8);
  mainSailShape.quadraticCurveTo(4.0, 5.6, 3.3, 0);
  mainSailShape.closePath();
  const mainSail = new THREE.Mesh(
    tk.track(
      new THREE.ExtrudeGeometry(mainSailShape, {
        depth: 0.46,
        bevelEnabled: true,
        bevelThickness: 0.09,
        bevelSize: 0.09,
        bevelSegments: 3,
      })
    ),
    tk.track(
      new THREE.MeshStandardMaterial({
        color: '#2B2420',
        roughness: 0.28,
        metalness: 0.74,
        envMapIntensity: 1.25,
      })
    )
  );
  mainSail.castShadow = true;
  sailGroup.add(mainSail);

  // Sleek warm-bronze curved outer structural shell wrapping the sail's right crest
  const wingShape = new THREE.Shape();
  wingShape.moveTo(1.6, 0.1);
  wingShape.quadraticCurveTo(3.2, 4.9, 4.1, 8.6);
  wingShape.quadraticCurveTo(4.9, 5.3, 3.8, 0.1);
  wingShape.closePath();
  const wingSail = new THREE.Mesh(
    tk.track(
      new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.34,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.06,
        bevelSegments: 2,
      })
    ),
    tk.mats.bronze
  );
  wingSail.position.set(0.25, 0, -0.5);
  wingSail.rotation.y = -0.18;
  sailGroup.add(wingSail);

  // Seamless Scapia "S" emblem + white wordmark directly on the dark titanium curved sail (NO black box!)
  const embTex = tk.track(createScapiaEmblemTex());
  const embPlane = new THREE.Mesh(
    tk.track(new THREE.PlaneGeometry(3.25, 3.25)),
    tk.track(
      new THREE.MeshBasicMaterial({
        map: embTex,
        transparent: true,
        depthWrite: false,
      })
    )
  );
  embPlane.position.set(0.45, 4.75, 0.58);
  sailGroup.add(embPlane);

  return g;
}
