import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

export interface PbrMaterialSet {
  asphalt: THREE.MeshStandardMaterial;
  concrete: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  marble: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export interface IndiaStateFeature {
  type: 'Feature';
  properties: { name: string };
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

/**
 * Path B Blender GLB Swap Registry:
 * Drop any custom exported `.glb` into `public/models/` matching a slot filename below
 * and it automatically replaces the corresponding procedural module without rebuilding the app.
 */
export interface CustomGlbOverrides {
  scapiaHq?: THREE.Group | null;
  airportTerminal?: THREE.Group | null;
  cohortSpiral?: THREE.Group | null;
  bankHq?: THREE.Group | null;
  unitEconHub?: THREE.Group | null;
  skyscrapers?: THREE.Group | null;
  treeDeciduous?: THREE.Group | null;
  treePalm?: THREE.Group | null;
  serviceTug?: THREE.Group | null;
}

export const CUSTOM_GLB_SLOTS: { key: keyof CustomGlbOverrides; url: string; targetSpan: number }[] = [
  { key: 'scapiaHq', url: './models/scapia_hq.glb', targetSpan: 13.5 },
  { key: 'airportTerminal', url: './models/airport_terminal.glb', targetSpan: 11.5 },
  { key: 'cohortSpiral', url: './models/cohort_spiral.glb', targetSpan: 8.6 },
  { key: 'bankHq', url: './models/bank_hq.glb', targetSpan: 7.2 },
  { key: 'unitEconHub', url: './models/unit_econ_hub.glb', targetSpan: 6.4 },
  { key: 'skyscrapers', url: './models/issuance_towers.glb', targetSpan: 13.0 },
  { key: 'treeDeciduous', url: './models/tree_deciduous.glb', targetSpan: 2.2 },
  { key: 'treePalm', url: './models/tree_palm.glb', targetSpan: 2.6 },
  { key: 'serviceTug', url: './models/service_tug.glb', targetSpan: 0.5 },
];

export function normalizeGlbToGround(rawScene: THREE.Group, targetSpan: number, applyMatOverride?: THREE.Material): THREE.Group {
  const clone = rawScene.clone(true);
  clone.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (applyMatOverride) {
        mesh.material = applyMatOverride;
      } else {
        const m = mesh.material as THREE.MeshStandardMaterial;
        if (m && m.isMeshStandardMaterial) {
          const cloned = m.clone();
          cloned.envMapIntensity = 1.05;
          mesh.material = cloned;
        }
      }
    }
  });
  clone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(clone);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
  clone.scale.setScalar(targetSpan / maxDim);

  clone.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(clone);
  const scaledCenter = new THREE.Vector3();
  const scaledSize = new THREE.Vector3();
  scaledBox.getCenter(scaledCenter);
  scaledBox.getSize(scaledSize);

  clone.position.x -= scaledCenter.x;
  clone.position.z -= scaledCenter.z;
  clone.position.y -= scaledBox.min.y;

  const wrapper = new THREE.Group();
  wrapper.add(clone);
  if (scaledSize.x > scaledSize.z) {
    wrapper.rotation.y = Math.PI / 2;
  }
  const outer = new THREE.Group();
  outer.add(wrapper);
  return outer;
}

function loadTex(loader: THREE.TextureLoader, url: string, repeat: number, isColor: boolean): THREE.Texture {
  const tex = loader.load(url);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPbrMaterialSet(): PbrMaterialSet {
  const loader = new THREE.TextureLoader();
  const textures: THREE.Texture[] = [];
  const t = (url: string, rep: number, srgb: boolean) => {
    const tex = loadTex(loader, url, rep, srgb);
    textures.push(tex);
    return tex;
  };

  const asphalt = new THREE.MeshStandardMaterial({
    map: t('./textures/asphalt_diff.jpg', 16, true),
    normalMap: t('./textures/asphalt_nor.jpg', 16, false),
    roughnessMap: t('./textures/asphalt_rough.jpg', 16, false),
    color: new THREE.Color('#221F1D'),
    roughness: 0.62,
    metalness: 0.16,
  });

  const concrete = new THREE.MeshStandardMaterial({
    map: t('./textures/concrete_diff.jpg', 5, true),
    normalMap: t('./textures/concrete_nor.jpg', 5, false),
    roughnessMap: t('./textures/concrete_rough.jpg', 5, false),
    color: new THREE.Color('#A39C93'),
    roughness: 0.72,
    metalness: 0.1,
  });

  const stone = new THREE.MeshStandardMaterial({
    map: t('./textures/stone_diff.jpg', 3, true),
    normalMap: t('./textures/stone_nor.jpg', 3, false),
    roughnessMap: t('./textures/stone_rough.jpg', 3, false),
    color: new THREE.Color('#BDB5AA'),
    roughness: 0.68,
    metalness: 0.06,
  });

  const marble = new THREE.MeshStandardMaterial({
    map: t('./textures/marble_diff.jpg', 2.5, true),
    normalMap: t('./textures/marble_nor.jpg', 2.5, false),
    roughnessMap: t('./textures/marble_rough.jpg', 2.5, false),
    color: new THREE.Color('#C4BCB2'),
    roughness: 0.38,
    metalness: 0.1,
  });

  const grass = new THREE.MeshStandardMaterial({
    map: t('./textures/grass_diff.jpg', 6, true),
    normalMap: t('./textures/grass_nor.jpg', 6, false),
    roughnessMap: t('./textures/grass_rough.jpg', 6, false),
    color: new THREE.Color('#5C7A47'),
    roughness: 0.92,
    metalness: 0.02,
  });

  const wood = new THREE.MeshStandardMaterial({
    map: t('./textures/wood_diff.jpg', 3, true),
    normalMap: t('./textures/wood_nor.jpg', 3, false),
    roughnessMap: t('./textures/wood_rough.jpg', 3, false),
    color: new THREE.Color('#8F6A4A'),
    roughness: 0.68,
    metalness: 0.04,
  });

  const metal = new THREE.MeshStandardMaterial({
    map: t('./textures/metal_diff.jpg', 3, true),
    normalMap: t('./textures/metal_nor.jpg', 3, false),
    roughnessMap: t('./textures/metal_rough.jpg', 3, false),
    color: new THREE.Color('#C4BCB2'),
    roughness: 0.36,
    metalness: 0.58,
  });

  return {
    asphalt,
    concrete,
    stone,
    marble,
    grass,
    wood,
    metal,
    dispose: () => {
      textures.forEach((tx) => tx.dispose());
      asphalt.dispose();
      concrete.dispose();
      stone.dispose();
      marble.dispose();
      grass.dispose();
      wood.dispose();
      metal.dispose();
    },
  };
}

export async function loadHdriEnvMap(renderer: THREE.WebGLRenderer): Promise<THREE.Texture | null> {
  const rgbeLoader = new RGBELoader();
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  try {
    const hdr = await rgbeLoader.loadAsync('./hdri/dusk_sky_1k.hdr');
    const rt = pmrem.fromEquirectangular(hdr);
    hdr.dispose();
    pmrem.dispose();
    return rt.texture;
  } catch (err) {
    console.warn('[Scapia 3D] HDRI load fallback:', err);
    pmrem.dispose();
    return null;
  }
}

export async function loadAircraftModels(): Promise<{
  a320: THREE.Group | null;
  b787: THREE.Group | null;
}> {
  const loader = new GLTFLoader();
  const liveryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#C2BCB4'),
    roughness: 0.42,
    metalness: 0.16,
    envMapIntensity: 0.8,
  });
  const [a320Res, b787Res] = await Promise.allSettled([
    loader.loadAsync('./models/a320.glb'),
    loader.loadAsync('./models/b787.glb'),
  ]);
  const orientForward = (grp: THREE.Group): THREE.Group => {
    // Flip 180° around Y so nose faces local +Z (matching lookAt() flight heading & nose-in gate parking!)
    grp.children[0].rotation.y += Math.PI;
    return grp;
  };
  return {
    a320: a320Res.status === 'fulfilled' ? orientForward(normalizeGlbToGround(a320Res.value.scene, 2.35, liveryMat)) : null,
    b787: b787Res.status === 'fulfilled' ? orientForward(normalizeGlbToGround(b787Res.value.scene, 3.0, liveryMat)) : null,
  };
}

/**
 * Checks for optional custom Blender `.glb` overrides via HEAD first (so zero 404 console errors
 * appear when slots are unused!).
 */
export async function loadOptionalCustomGlbs(): Promise<CustomGlbOverrides> {
  const out: CustomGlbOverrides = {};
  const loader = new GLTFLoader();
  await Promise.all(
    CUSTOM_GLB_SLOTS.map(async (slot) => {
      try {
        const probe = await fetch(slot.url, { method: 'HEAD' });
        if (!probe.ok) return;
        const ct = probe.headers.get('content-type') || '';
        if (ct.includes('text/html')) return;
        const gltf = await loader.loadAsync(slot.url);
        out[slot.key] = normalizeGlbToGround(gltf.scene, slot.targetSpan);
      } catch {
        // Slot not supplied yet — use modular procedural fallback cleanly
      }
    })
  );
  return out;
}

export async function loadIndiaStatesGeoJson(): Promise<IndiaStateFeature[]> {
  try {
    const res = await fetch('./data/india_states_lite.geojson');
    if (!res.ok) return [];
    const data = (await res.json()) as { features: IndiaStateFeature[] };
    return data.features ?? [];
  } catch {
    return [];
  }
}
