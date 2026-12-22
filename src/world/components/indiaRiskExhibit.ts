import * as THREE from 'three';
import { ScapiaWorldDataset, getBlendedDpd30, getCityAt } from '../../data';
import { lerpColorHex } from '../../theme';
import { IndiaStateFeature } from '../assets';
import { EcosystemHitData } from '../buildEcosystemWorld';
import { SceneToolkit } from './shared';

export function computeStateDpd(stateName: string, data: ScapiaWorldDataset, monthIndex: number): number {
  const cities = getCityAt(data, monthIndex);
  const low = stateName.toLowerCase();
  const centers: Record<string, [number, number]> = {
    maharashtra: [19.4, 75.5],
    karnataka: [14.5, 76.2],
    'tamil nadu': [11.1, 78.7],
    telangana: [17.8, 79.1],
    'andhra pradesh': [15.9, 79.7],
    kerala: [10.4, 76.4],
    gujarat: [22.6, 71.6],
    rajasthan: [26.8, 73.8],
    delhi: [28.6, 77.2],
    'uttar pradesh': [26.8, 80.9],
    'west bengal': [22.9, 87.8],
    'madhya pradesh': [23.4, 77.9],
    odisha: [20.5, 84.6],
    orissa: [20.5, 84.6],
    bihar: [25.6, 85.8],
    jharkhand: [23.6, 85.3],
    chhattisgarh: [21.3, 81.9],
    punjab: [31.0, 75.4],
    haryana: [29.1, 76.2],
    assam: [26.2, 92.5],
    'arunachal pradesh': [28.2, 94.7],
    manipur: [24.7, 93.9],
    meghalaya: [25.5, 91.3],
    mizoram: [23.2, 92.9],
    nagaland: [26.1, 94.5],
    sikkim: [27.5, 88.5],
    tripura: [23.9, 91.9],
    goa: [15.3, 74.1],
    uttarakhand: [30.1, 79.2],
    uttaranchal: [30.1, 79.2],
    'himachal pradesh': [31.9, 77.2],
    'jammu and kashmir': [34.0, 75.3],
    chandigarh: [30.7, 76.8],
    puducherry: [11.9, 79.8],
    'andaman and nicobar': [11.7, 92.7],
    lakshadweep: [10.6, 72.6],
    'dadra and nagar haveli': [20.2, 73.0],
    'daman and diu': [20.4, 72.8],
  };
  const center = centers[low];
  if (!center) return getBlendedDpd30(data, monthIndex);
  let wSum = 0;
  let valSum = 0;
  for (const c of cities) {
    const d2 = (c.lat - center[0]) ** 2 + (c.lon - center[1]) ** 2 + 1.1;
    const w = 1 / d2;
    wSum += w;
    valSum += w * c.dpd30Pct;
  }
  return wSum > 0 ? valSum / wSum : getBlendedDpd30(data, monthIndex);
}

export function riskColorForDpd(dpd: number, minDpd: number, maxDpd: number): string {
  const t = Math.max(0, Math.min(1, (dpd - minDpd) / Math.max(0.2, maxDpd - minDpd)));
  if (t <= 0.32) return lerpColorHex('#0B7D48', '#D19A0E', t / 0.32);
  if (t <= 0.68) return lerpColorHex('#D19A0E', '#D63900', (t - 0.32) / 0.36);
  return lerpColorHex('#D63900', '#AD0C22', (t - 0.68) / 0.32);
}

export function buildIndiaRiskExhibit(
  tk: SceneToolkit,
  data: ScapiaWorldDataset,
  indiaStates: IndiaStateFeature[],
  hitMeshes: THREE.Mesh[]
): { group: THREE.Group; stateMeshes: { name: string; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] } {
  const g = new THREE.Group();

  // Landscaped garden amphitheatre rim + stone retaining wall + water basin
  const lawn = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(7.9, 8.1, 0.14, 64)), tk.pbr.grass);
  lawn.position.y = 0.07;
  lawn.receiveShadow = true;
  g.add(lawn);

  const pool = new THREE.Mesh(tk.track(new THREE.CylinderGeometry(7.05, 7.15, 0.18, 64)), tk.mats.water);
  pool.position.y = 0.09;
  g.add(pool);

  const wall = new THREE.Mesh(tk.track(new THREE.TorusGeometry(7.12, 0.24, 10, 64)), tk.pbr.stone);
  wall.rotation.x = Math.PI / 2;
  wall.position.y = 0.2;
  g.add(wall);

  const rimGlow = new THREE.Mesh(tk.track(new THREE.TorusGeometry(7.28, 0.04, 8, 64)), tk.mats.softAmber);
  rimGlow.rotation.x = Math.PI / 2;
  rimGlow.position.y = 0.28;
  g.add(rimGlow);

  // Stone viewing bridge projecting over southern edge of water exhibit
  const bridge = new THREE.Mesh(tk.track(new THREE.BoxGeometry(1.4, 0.12, 1.9)), tk.pbr.wood);
  bridge.position.set(1.6, 0.26, 6.65);
  bridge.castShadow = true;
  g.add(bridge);

  const stateMeshes: { name: string; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }[] = [];
  const centerLon = 81.6;
  const centerLat = 22.0;
  const scale = 0.355;
  const project = (lon: number, lat: number): [number, number] => [
    (lon - centerLon) * scale,
    (lat - centerLat) * scale,
  ];
  const dpds = indiaStates.map((feat) => computeStateDpd(feat.properties.name || 'State', data, 23));
  const minDpd = Math.min(...dpds, 2.5);
  const maxDpd = Math.max(...dpds, 3.6);
  const edgeMat = tk.track(new THREE.LineBasicMaterial({ color: '#1A1310', transparent: true, opacity: 0.52 }));

  indiaStates.forEach((feat, sIdx) => {
    const sName = feat.properties.name || 'State';
    const dpd = dpds[sIdx];
    const col = riskColorForDpd(dpd, minDpd, maxDpd);
    const isIsland = sName.toLowerCase().includes('andaman') || sName.toLowerCase().includes('lakshadweep');
    const extrudeH = isIsland
      ? 0.22
      : 0.3 + Math.max(0, (dpd - minDpd) / Math.max(0.2, maxDpd - minDpd)) * 0.78;

    const polys =
      feat.geometry.type === 'Polygon'
        ? [feat.geometry.coordinates as number[][][]]
        : (feat.geometry.coordinates as number[][][][]);
    const shapes: THREE.Shape[] = [];
    for (const poly of polys) {
      const ring = poly[0];
      if (!ring || ring.length < 4) continue;
      const sh = new THREE.Shape();
      ring.forEach(([lon, lat], i) => {
        const [x, y] = project(lon, lat);
        if (i === 0) sh.moveTo(x, y);
        else sh.lineTo(x, y);
      });
      sh.closePath();
      shapes.push(sh);
    }
    if (!shapes.length) return;

    const geo = tk.track(
      new THREE.ExtrudeGeometry(shapes, {
        depth: extrudeH,
        bevelEnabled: true,
        bevelThickness: 0.03,
        bevelSize: 0.022,
        bevelSegments: 2,
      })
    );
    geo.rotateX(-Math.PI / 2);

    // Subtle elevation relief on top faces using geographic latitude/longitude wave
    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const py = posAttr.getY(i);
      if (py > extrudeH * 0.65 && !isIsland) {
        const px = posAttr.getX(i);
        const pz = posAttr.getZ(i);
        const relief = (Math.sin(px * 1.4) * Math.cos(pz * 1.2) + 1) * 0.035;
        posAttr.setY(i, py + relief);
      }
    }
    geo.computeVertexNormals();

    const mat = tk.track(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(col),
        roughness: 0.72,
        metalness: 0.04,
        side: THREE.DoubleSide,
      })
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(0.3, 0.22, 0.32);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.add(new THREE.LineSegments(tk.track(new THREE.EdgesGeometry(geo, 30)), edgeMat));
    mesh.userData = {
      kind: 'state',
      zoneId: 'risk',
      viewId: 'risk',
      value: sName,
      label: `${sName} · ${dpd.toFixed(2)}% 30+ DPD`,
    } satisfies EcosystemHitData;
    g.add(mesh);
    hitMeshes.push(mesh);
    stateMeshes.push({ name: sName, mesh, mat });
  });

  return { group: g, stateMeshes };
}
