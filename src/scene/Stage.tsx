import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { PanelRightOpen, Pause, Plane, Play, RotateCcw, X } from 'lucide-react';
import {
  ChapterId,
  ScapiaWorldDataset,
  formatCr,
  formatIN,
  formatInr,
  formatMonthLabel,
  formatMonthShort,
  getBestWhatIf,
  getCityAt,
  getRouteAt,
  getWhatIf,
} from '../data';
import { CameraViewMode, LayoutMode } from '../data/types';
import { THEME, TOKENS } from '../theme';
import { createAircraftLayer } from './Aircraft';
import { createCitiesLayer } from './Cities';
import { createLabelsLayer } from './Labels';
import { createLandLayer } from './Land';
import { createRoutesLayer } from './Routes';

const INDIA_LENS_META: Record<
  ChapterId,
  { lensTitle: string; heightMeaning: string; ticks: { label: string; color: string }[] }
> = {
  0: {
    lensTitle: 'National card footprint',
    heightMeaning: 'Height = active cards',
    ticks: [
      { label: 'Tier 3', color: TOKENS.stone },
      { label: 'Tier 2', color: TOKENS.tangerine },
      { label: 'Tier 1', color: TOKENS.orange },
    ],
  },
  1: {
    lensTitle: 'New card issuance',
    heightMeaning: 'Height = new cards issued',
    ticks: [
      { label: 'Base', color: TOKENS.peach },
      { label: 'Expanding', color: TOKENS.tangerine },
      { label: 'Surge', color: TOKENS.orange },
    ],
  },
  2: {
    lensTitle: 'Monthly card spend',
    heightMeaning: 'Height = spend (₹ Cr)',
    ticks: [
      { label: '₹12k', color: TOKENS.peach },
      { label: '₹15k', color: TOKENS.tangerine },
      { label: '₹18k+', color: TOKENS.orange },
    ],
  },
  3: {
    lensTitle: 'Travel booking corridors',
    heightMeaning: 'Arcs = flight bookings',
    ticks: [
      { label: 'Domestic', color: TOKENS.stone },
      { label: 'Intl gateway', color: TOKENS.tangerine },
    ],
  },
  4: {
    lensTitle: 'Active base & margin',
    heightMeaning: 'Height = active cards',
    ticks: [
      { label: '≤₹95', color: TOKENS.bad },
      { label: '₹120', color: TOKENS.tangerine },
      { label: '₹155+', color: TOKENS.good },
    ],
  },
  5: {
    lensTitle: 'Reward projection',
    heightMeaning: 'Solid = current · Wire = projected',
    ticks: [
      { label: 'Loss', color: TOKENS.bad },
      { label: 'Base', color: TOKENS.tangerine },
      { label: 'Gain', color: TOKENS.good },
    ],
  },
  6: {
    lensTitle: 'Portfolio delinquency',
    heightMeaning: 'Height = 30+ DPD %',
    ticks: [
      { label: '≤2.0%', color: TOKENS.peach },
      { label: '2.8%', color: TOKENS.tangerine },
      { label: '≥3.8%', color: TOKENS.bad },
    ],
  },
  7: {
    lensTitle: 'Cohort maturity mix',
    heightMeaning: 'Height = share > 6m old',
    ticks: [
      { label: 'Young', color: TOKENS.peach },
      { label: 'Ramping', color: TOKENS.tangerine },
      { label: 'Seasoned', color: TOKENS.orange },
    ],
  },
  8: {
    lensTitle: 'Bank partner mix',
    heightMeaning: 'Height = active cards',
    ticks: [
      { label: 'Federal', color: TOKENS.orange },
      { label: 'BOBCARD', color: TOKENS.tangerine },
      { label: 'Axis', color: TOKENS.good },
    ],
  },
};

interface StageProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedCity: string | null;
  selectedRouteIndex: number | null;
  chapter: ChapterId;
  rewardPct: number;
  cutoff: number;
  layoutMode: LayoutMode;
  cameraView: CameraViewMode;
  isPlaying: boolean;
  onTogglePlay: () => void;
  onSelectMonth: (m: number) => void;
  onSelectCity: (city: string | null) => void;
  onSelectRoute: (idx: number | null) => void;
  onResetView: () => void;
  onRestorePanel?: () => void;
  onUserInteract?: () => void;
}

function createSkyTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, TOKENS.black);
  grad.addColorStop(0.55, TOKENS.black);
  grad.addColorStop(1.0, TOKENS.ink);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getCameraFraming(
  chapter: ChapterId,
  cameraView: CameraViewMode,
  layoutMode: LayoutMode,
  cityXZ: [number, number] | null
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const shiftX = layoutMode === 'split' ? 10.5 : layoutMode === 'focus-data' ? 14.5 : 0;

  if (cityXZ) {
    const [cx, cz] = cityXZ;
    const localShift = layoutMode === 'split' ? 2.2 : layoutMode === 'focus-data' ? 3.8 : 0;
    if (cameraView === 'top-down') {
      return {
        target: new THREE.Vector3(cx + localShift, 1.5, cz),
        pos: new THREE.Vector3(cx + localShift, 24, cz + 3.8),
      };
    }
    return {
      target: new THREE.Vector3(cx + localShift, 1.8, cz),
      pos: new THREE.Vector3(cx + localShift + 1.5, 16.5, cz + 17.5),
    };
  }

  if (cameraView === 'top-down') {
    return {
      target: new THREE.Vector3(shiftX, 0.5, 1.6),
      pos: new THREE.Vector3(shiftX, 58, 7.5),
    };
  }

  if (cameraView === 'orbit') {
    return {
      target: new THREE.Vector3(shiftX, 0.8, 1.8),
      pos: new THREE.Vector3(shiftX + 3, 30, 35),
    };
  }

  // Chapter-guided 'auto' framing
  switch (chapter) {
    case 1:
      return {
        target: new THREE.Vector3(shiftX, 0.8, 1.2),
        pos: new THREE.Vector3(shiftX - 2, 41, 37),
      };
    case 2:
      return {
        target: new THREE.Vector3(shiftX, 1.0, 2.0),
        pos: new THREE.Vector3(shiftX + 3, 34, 32),
      };
    case 3:
      return {
        target: new THREE.Vector3(shiftX + 1.5, 1.2, 2.2),
        pos: new THREE.Vector3(shiftX + 3, 46, 42),
      };
    case 4:
      return {
        target: new THREE.Vector3(shiftX, 1.0, 1.8),
        pos: new THREE.Vector3(shiftX + 2.5, 33, 31),
      };
    case 5:
      return {
        target: new THREE.Vector3(shiftX, 2.0, 1.4),
        pos: new THREE.Vector3(shiftX + 8.5, 29, 30),
      };
    case 6:
      return {
        target: new THREE.Vector3(shiftX, 0.8, 1.4),
        pos: new THREE.Vector3(shiftX - 2, 37, 34),
      };
    case 7:
      return {
        target: new THREE.Vector3(shiftX, 0.8, 2.2),
        pos: new THREE.Vector3(shiftX + 2, 35, 33),
      };
    case 8:
      return {
        target: new THREE.Vector3(shiftX, 0.8, 1.8),
        pos: new THREE.Vector3(shiftX + 2, 38, 35),
      };
    case 0:
    default:
      return {
        target: new THREE.Vector3(shiftX, 0.6, 1.8),
        pos: new THREE.Vector3(shiftX + 1.5, 40, 38),
      };
  }
}

export default function Stage({
  data,
  monthIndex,
  selectedCity,
  selectedRouteIndex,
  chapter,
  rewardPct,
  cutoff,
  layoutMode,
  cameraView,
  isPlaying,
  onTogglePlay,
  onSelectMonth,
  onSelectCity,
  onSelectRoute,
  onResetView,
  onRestorePanel,
  onUserInteract,
}: StageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoveredCity, setHoveredCity] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredEventIdx, setHoveredEventIdx] = useState<number | null>(null);
  const [cameraMoved, setCameraMoved] = useState(false);

  const propsRef = useRef({
    data,
    monthIndex,
    selectedCity,
    selectedRouteIndex,
    chapter,
    rewardPct,
    cutoff,
    layoutMode,
    cameraView,
    hoveredCity,
    onSelectCity,
    onSelectRoute,
    onUserInteract,
  });
  propsRef.current = {
    data,
    monthIndex,
    selectedCity,
    selectedRouteIndex,
    chapter,
    rewardPct,
    cutoff,
    layoutMode,
    cameraView,
    hoveredCity,
    onSelectCity,
    onSelectRoute,
    onUserInteract,
  };

  const sceneApiRef = useRef<{
    invalidate: () => void;
    syncData: () => void;
    updateFraming: (forceReset?: boolean) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    // Probe for software WebGL renderer before constructing main renderer
    let isSoftwareGl = false;
    try {
      const probe = document.createElement('canvas');
      const glProbe = probe.getContext('webgl2') || probe.getContext('webgl');
      if (glProbe) {
        const dbg = glProbe.getExtension('WEBGL_debug_renderer_info');
        if (dbg) {
          const str = String(glProbe.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
          if (/SwiftShader|llvmpipe|Software/i.test(str)) {
            isSoftwareGl = true;
          }
        }
      }
    } catch {
      isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => e.preventDefault();
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(THEME.skyHorizon);
    scene.fog = new THREE.FogExp2(THEME.skyHorizon, 0.0052);

    // PMREM Environment Map for realistic PBR metal/glass reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.65;
    roomEnv.dispose();
    pmrem.dispose();

    // Sky dome gradient
    const skyTex = createSkyTexture();
    const skyGeo = new THREE.SphereGeometry(180, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: skyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    scene.add(skyDome);

    const initialFraming = getCameraFraming(chapter, cameraView, layoutMode, null);
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.5, 280);
    camera.position.copy(initialFraming.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(initialFraming.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.minDistance = 14;
    controls.maxDistance = 86;
    controls.minPolarAngle = 0.1;
    controls.maxPolarAngle = Math.PI * 0.43;
    controls.autoRotateSpeed = 0.55;
    controls.update();

    // Soft directional matte lighting rig
    const hemiLight = new THREE.HemisphereLight(TOKENS.white, TOKENS.ink, 0.9);
    scene.add(hemiLight);

    const keySun = new THREE.DirectionalLight(TOKENS.paper, 1.55);
    keySun.position.set(28, 44, 26);
    keySun.castShadow = !isSoftwareGl;
    keySun.shadow.mapSize.set(2048, 2048);
    keySun.shadow.camera.near = 8;
    keySun.shadow.camera.far = 120;
    keySun.shadow.camera.left = -30;
    keySun.shadow.camera.right = 30;
    keySun.shadow.camera.top = 30;
    keySun.shadow.camera.bottom = -30;
    keySun.shadow.bias = -0.0004;
    keySun.shadow.normalBias = 0.025;
    scene.add(keySun);

    const rimLight = new THREE.DirectionalLight(TOKENS.peach, 0.55);
    rimLight.position.set(-26, 20, -28);
    scene.add(rimLight);

    // Scene Layers
    const landLayer = createLandLayer();
    scene.add(landLayer.group);

    const initialCities = getCityAt(data, monthIndex);
    const citiesLayer = createCitiesLayer(initialCities);
    scene.add(citiesLayer.group);

    const cityCoordMap = new Map<string, { lat: number; lon: number }>();
    data.cities.forEach((c) => cityCoordMap.set(c.name, { lat: c.lat, lon: c.lon }));
    const initialRoutes = getRouteAt(data, monthIndex);
    const routesLayer = createRoutesLayer(initialRoutes, cityCoordMap);
    scene.add(routesLayer.group);

    const aircraftLayer = createAircraftLayer(routesLayer.routes);
    scene.add(aircraftLayer.group);

    const labelsLayer = createLabelsLayer(container, initialCities, (dest) => {
      const currentRoutes = getRouteAt(propsRef.current.data, propsRef.current.monthIndex);
      const match = currentRoutes.find((r) => r.destination === dest);
      if (match) {
        propsRef.current.onUserInteract?.();
        propsRef.current.onSelectRoute(
          propsRef.current.selectedRouteIndex === match.index ? null : match.index
        );
      }
    });
    scene.add(labelsLayer.group);

    // State & smooth camera choreography
    const timer = new THREE.Timer();
    let rafId = 0;
    let isVisible = true;
    let isDirty = true;
    let elapsed = 0;
    let lastShadowRefresh = 0;

    let camTransitionActive = false;
    const desiredCamPos = initialFraming.pos.clone();
    const desiredCamTarget = initialFraming.target.clone();
    const baselineCamPos = initialFraming.pos.clone();
    const baselineCamTarget = initialFraming.target.clone();

    const invalidate = () => {
      isDirty = true;
    };

    const syncData = () => {
      const p = propsRef.current;
      const cSnap = getCityAt(p.data, p.monthIndex);
      const rSnap = getRouteAt(p.data, p.monthIndex);
      const wi = getWhatIf(p.data, p.monthIndex, p.rewardPct, p.cutoff);
      const defWi = getWhatIf(p.data, p.monthIndex, 10, 700);
      citiesLayer.updateTargets(
        p.data,
        cSnap,
        p.monthIndex,
        p.chapter,
        p.selectedCity,
        p.hoveredCity,
        wi,
        defWi
      );
      routesLayer.updateAppearance(rSnap, p.chapter, p.selectedCity, p.selectedRouteIndex);
      renderer.shadowMap.needsUpdate = true;
      invalidate();
    };

    const updateFraming = (forceReset = false) => {
      const p = propsRef.current;
      const cityXZ = p.selectedCity ? citiesLayer.cityPositions.get(p.selectedCity) ?? null : null;
      const next = getCameraFraming(p.chapter, p.cameraView, p.layoutMode, cityXZ);
      desiredCamPos.copy(next.pos);
      desiredCamTarget.copy(next.target);
      if (!cityXZ) {
        baselineCamPos.copy(next.pos);
        baselineCamTarget.copy(next.target);
      }
      controls.autoRotate = p.cameraView === 'orbit' && !reducedMotion && !p.selectedCity;

      if (reducedMotion || forceReset) {
        camera.position.copy(desiredCamPos);
        controls.target.copy(desiredCamTarget);
        controls.update();
        camTransitionActive = false;
      } else {
        camTransitionActive = true;
      }
      setCameraMoved(Boolean(p.selectedCity));
      invalidate();
    };

    sceneApiRef.current = { invalidate, syncData, updateFraming };

    const onControlStart = () => {
      // Yield immediately to user drag/zoom
      camTransitionActive = false;
      controls.autoRotate = false;
      propsRef.current.onUserInteract?.();
    };

    const onControlChange = () => {
      invalidate();
      const moved =
        camera.position.distanceTo(baselineCamPos) > 1.8 ||
        controls.target.distanceTo(baselineCamTarget) > 1.5;
      setCameraMoved(moved || Boolean(propsRef.current.selectedCity));
    };

    controls.addEventListener('start', onControlStart);
    controls.addEventListener('change', onControlChange);

    // Throttled Raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastRaycastAt = 0;

    const getHit = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const cityHits = raycaster.intersectObjects(citiesLayer.hitMeshes, false);
      if (cityHits.length > 0) {
        return {
          type: 'city' as const,
          cityName: cityHits[0].object.userData.cityName as string,
          x: clientX - rect.left,
          y: clientY - rect.top,
        };
      }

      const routeHits = raycaster.intersectObjects(routesLayer.hitMeshes, false);
      if (routeHits.length > 0) {
        return {
          type: 'route' as const,
          routeIndex: routeHits[0].object.userData.routeIndex as number,
          x: clientX - rect.left,
          y: clientY - rect.top,
        };
      }
      return null;
    };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastRaycastAt < 32) return;
      lastRaycastAt = now;

      const hit = getHit(e.clientX, e.clientY);
      if (hit?.type === 'city') {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredCity(hit.cityName);
        setHoverPos({ x: hit.x, y: hit.y });
      } else if (hit?.type === 'route') {
        renderer.domElement.style.cursor = 'pointer';
        setHoveredCity(null);
        setHoverPos(null);
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredCity(null);
        setHoverPos(null);
      }
      invalidate();
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (dist > 6) return;

      const hit = getHit(e.clientX, e.clientY);
      if (hit?.type === 'city') {
        propsRef.current.onUserInteract?.();
        const next = propsRef.current.selectedCity === hit.cityName ? null : hit.cityName;
        propsRef.current.onSelectCity(next);
      } else if (hit?.type === 'route') {
        propsRef.current.onUserInteract?.();
        const next = propsRef.current.selectedRouteIndex === hit.routeIndex ? null : hit.routeIndex;
        propsRef.current.onSelectRoute(next);
      }
    };

    const onPointerLeave = () => {
      setHoveredCity(null);
      setHoverPos(null);
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerLeave);

    let lastW = width;
    let lastH = height;
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(240, Math.floor(entry.contentRect.width));
        const h = Math.max(200, Math.floor(entry.contentRect.height));
        if (w === lastW && h === lastH) continue;
        lastW = w;
        lastH = h;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        labelsLayer.setSize(w, h);
        invalidate();
      }
    });
    resizeObserver.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
        if (isVisible) invalidate();
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const onVisibilityChange = () => {
      if (!document.hidden) {
        timer.reset();
        invalidate();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    syncData();
    citiesLayer.tick(0.05, 0, propsRef.current.chapter);
    aircraftLayer.tick(
      0.016,
      0,
      propsRef.current.chapter,
      propsRef.current.selectedRouteIndex,
      propsRef.current.selectedCity,
      reducedMotion
    );
    labelsLayer.update(
      camera,
      camera.position.distanceTo(controls.target),
      width,
      height,
      propsRef.current.layoutMode,
      initialCities,
      citiesLayer.currentHeights,
      propsRef.current.chapter,
      propsRef.current.selectedCity,
      propsRef.current.selectedRouteIndex,
      initialRoutes
    );
    renderer.render(scene, camera);
    labelsLayer.renderer.render(scene, camera);

    // Software WebGL GPU-fence pacing helper
    const glCtx = renderer.getContext();
    const gl2 = isSoftwareGl && 'fenceSync' in glCtx ? (glCtx as WebGL2RenderingContext) : null;
    let cancelled = false;

    const afterDraw = (cb: () => void) => {
      if (!gl2) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!sync) {
        rafId = requestAnimationFrame(cb);
        return;
      }
      gl2.flush();
      const poll = () => {
        if (cancelled) {
          gl2.deleteSync(sync);
          return;
        }
        const status = gl2.clientWaitSync(sync, 0, 0);
        if (status === gl2.TIMEOUT_EXPIRED) {
          setTimeout(poll, 4);
        } else {
          gl2.deleteSync(sync);
          rafId = requestAnimationFrame(cb);
        }
      };
      setTimeout(poll, 0);
    };

    const tick = () => {
      if (cancelled) return;
      if (document.hidden || !isVisible) {
        rafId = requestAnimationFrame(tick);
        return;
      }

      timer.update();
      const dt = Math.min(timer.getDelta(), 0.05);
      elapsed += dt;

      let needsFrame = isDirty;
      isDirty = false;

      if (camTransitionActive) {
        const lambda = 5.0;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, desiredCamPos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, desiredCamPos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, desiredCamPos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, desiredCamTarget.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, desiredCamTarget.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, desiredCamTarget.z, lambda, dt);

        if (
          camera.position.distanceTo(desiredCamPos) < 0.05 &&
          controls.target.distanceTo(desiredCamTarget) < 0.05
        ) {
          camera.position.copy(desiredCamPos);
          controls.target.copy(desiredCamTarget);
          camTransitionActive = false;
        }
        needsFrame = true;
      }

      if (controls.update()) {
        needsFrame = true;
      }

      const p = propsRef.current;
      const citiesMoving = citiesLayer.tick(dt, elapsed, p.chapter);
      if (citiesMoving) {
        needsFrame = true;
        if (!isSoftwareGl && elapsed - lastShadowRefresh > 0.14) {
          renderer.shadowMap.needsUpdate = true;
          lastShadowRefresh = elapsed;
        }
      }

      const routesFlowing = routesLayer.tick(dt, p.chapter, reducedMotion);
      if (routesFlowing) needsFrame = true;

      const aircraftMoving = aircraftLayer.tick(
        dt,
        elapsed,
        p.chapter,
        p.selectedRouteIndex,
        p.selectedCity,
        reducedMotion
      );
      if (aircraftMoving) needsFrame = true;

      if (needsFrame) {
        const cw = container.clientWidth || width;
        const ch = container.clientHeight || height;
        const cSnap = getCityAt(p.data, p.monthIndex);
        const rSnap = getRouteAt(p.data, p.monthIndex);
        const camDistance = camera.position.distanceTo(controls.target);

        labelsLayer.update(
          camera,
          camDistance,
          cw,
          ch,
          p.layoutMode,
          cSnap,
          citiesLayer.currentHeights,
          p.chapter,
          p.selectedCity,
          p.selectedRouteIndex,
          rSnap
        );
        renderer.render(scene, camera);
        labelsLayer.renderer.render(scene, camera);
      }

      afterDraw(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      io.disconnect();
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      controls.removeEventListener('start', onControlStart);
      controls.removeEventListener('change', onControlChange);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      controls.dispose();
      envRT.dispose();
      skyTex.dispose();
      skyGeo.dispose();
      skyMat.dispose();
      landLayer.dispose();
      citiesLayer.dispose();
      routesLayer.dispose();
      aircraftLayer.dispose();
      labelsLayer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneApiRef.current = null;
    };
  }, [data]);

  // Sync data & visual lens targets
  useEffect(() => {
    sceneApiRef.current?.syncData();
  }, [monthIndex, selectedCity, selectedRouteIndex, chapter, rewardPct, cutoff, hoveredCity]);

  // Smooth camera transitions on chapter, layout, camera view, or city selection
  useEffect(() => {
    sceneApiRef.current?.updateFraming(false);
  }, [chapter, cameraView, layoutMode, selectedCity]);

  const activeChapterMeta = useMemo(() => INDIA_LENS_META[chapter] ?? INDIA_LENS_META[0], [chapter]);

  const selectedCitySnapshot = useMemo(() => {
    if (!selectedCity) return null;
    return getCityAt(data, monthIndex).find((c) => c.name === selectedCity) ?? null;
  }, [data, monthIndex, selectedCity]);

  const hoveredCitySnapshot = useMemo(() => {
    if (!hoveredCity) return null;
    return getCityAt(data, monthIndex).find((c) => c.name === hoveredCity) ?? null;
  }, [data, monthIndex, hoveredCity]);

  const selectedRoute = useMemo(() => {
    if (selectedRouteIndex === null) return null;
    return getRouteAt(data, monthIndex)[selectedRouteIndex] ?? null;
  }, [data, monthIndex, selectedRouteIndex]);

  const bestWhatIf = useMemo(() => getBestWhatIf(data, monthIndex), [data, monthIndex]);
  const eventByMonthIndex = useMemo(() => {
    const map = new Map<number, (typeof data.events)[number]>();
    data.events.forEach((ev) => {
      const idx = data.series.months.indexOf(ev.month);
      if (idx >= 0) map.set(idx, ev);
    });
    return map;
  }, [data]);

  // Center time dial cleanly within the open 3D area
  const dialPositionStyle =
    layoutMode === 'split'
      ? { left: '28%' }
      : layoutMode === 'focus-data'
        ? { left: '19%' }
        : { left: '50%' };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#121110]" data-testid="map-stage">
      {/* 3D WebGL + CSS2DRenderer mount */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Top-Left Lens Legend */}
      <div
        className="pointer-events-none absolute top-14 left-3 z-10 max-w-[235px] rounded-xl border border-[#FFFFFF]/14 bg-[#121110]/88 px-3 py-2.5 text-[#FFFFFF] shadow-lg backdrop-blur-md"
        data-testid="stage-legend"
      >
        <div className="text-[12px] font-semibold leading-tight text-[#FFFFFF]">
          {activeChapterMeta.lensTitle}
        </div>
        <div className="mt-0.5 text-[11px] leading-snug text-[#B9B4AE]">
          {activeChapterMeta.heightMeaning}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
          {activeChapterMeta.ticks.map((tick) => (
            <span key={tick.label} className="inline-flex items-center gap-1.5 text-[11px] text-[#B9B4AE]">
              <span
                className="inline-block h-2 w-2 rounded-full ring-1 ring-white/25"
                style={{ backgroundColor: tick.color }}
              />
              {tick.label}
            </span>
          ))}
        </div>
        {chapter === 5 && (
          <div className="mt-1.5 border-t border-white/10 pt-1 font-mono-num text-[11px] text-[#FA9052] tabular-nums">
            Optimum: {bestWhatIf.rewardPct}% / {bestWhatIf.cutoff}
          </div>
        )}
      </div>

      {/* Stage-Right (relative to open 3D area) Controls */}
      <div
        className={`absolute top-3.5 z-10 flex items-center gap-2 ${
          layoutMode === 'split'
            ? 'right-[46%]'
            : layoutMode === 'focus-data'
              ? 'right-[63%]'
              : 'right-4'
        }`}
        data-testid="stage-controls"
      >
        {layoutMode === 'stage-only' && onRestorePanel && (
          <button
            type="button"
            onClick={onRestorePanel}
            data-testid="restore-panel-btn"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FFFFFF]/15 bg-[#121110]/88 px-3 text-[12px] font-medium text-[#FFFFFF] shadow-lg backdrop-blur-md transition hover:border-[#CE3E00]"
          >
            <PanelRightOpen className="h-3.5 w-3.5 text-[#FA9052]" />
            <span>Show Analytics</span>
          </button>
        )}

        {(cameraMoved || selectedCity || selectedRoute) && (
          <button
            type="button"
            onClick={() => {
              onResetView();
              sceneApiRef.current?.updateFraming(false);
            }}
            data-testid="stage-reset-btn"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#FFFFFF]/15 bg-[#121110]/88 px-2.5 text-[12px] font-medium text-[#FFFFFF] shadow-lg backdrop-blur-md transition hover:border-[#CE3E00]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#B9B4AE]" />
            <span>Reset View</span>
          </button>
        )}
      </div>

      {/* Floating Hub / Corridor Quick-Inspector Card */}
      {(selectedCitySnapshot || selectedRoute) && (
        <div
          className="absolute bottom-16 left-4 z-20 w-[268px] rounded-xl border border-[#FFFFFF]/15 bg-[#121110]/92 p-3.5 text-[#FFFFFF] shadow-2xl backdrop-blur-md"
          data-testid="quick-inspector"
        >
          {selectedCitySnapshot ? (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2">
                <div>
                  <div className="text-[11px] font-medium text-[#FA9052]">
                    Aviation Hub · Tier {selectedCitySnapshot.tier}
                  </div>
                  <div className="font-display text-[15px] font-semibold text-[#FFFFFF]">
                    {selectedCitySnapshot.name}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectCity(null)}
                  aria-label="Clear hub selection"
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#B9B4AE] hover:bg-white/10 hover:text-[#FFFFFF]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5 text-[11.5px]">
                <div>
                  <div className="text-[#B9B4AE]">Active cards</div>
                  <div className="font-mono-num font-semibold text-[#FFFFFF]">
                    {formatIN(selectedCitySnapshot.activeCards)}
                  </div>
                </div>
                <div>
                  <div className="text-[#B9B4AE]">Monthly spend</div>
                  <div className="font-mono-num font-semibold text-[#FFFFFF]">
                    {formatCr(selectedCitySnapshot.spendCr, 1)}
                  </div>
                </div>
                <div>
                  <div className="text-[#B9B4AE]">Contrib / card</div>
                  <div className="font-mono-num font-semibold text-[#1F9D74]">
                    {formatInr(selectedCitySnapshot.contributionInr, 0)}
                  </div>
                </div>
                <div>
                  <div className="text-[#B9B4AE]">30+ DPD</div>
                  <div
                    className={`font-mono-num font-semibold ${
                      selectedCitySnapshot.dpd30Pct >= 3.2
                        ? 'text-[#D7263D]'
                        : selectedCitySnapshot.dpd30Pct >= 2.4
                          ? 'text-[#FA9052]'
                          : 'text-[#FFD2B8]'
                    }`}
                  >
                    {selectedCitySnapshot.dpd30Pct.toFixed(2)}%
                  </div>
                </div>
              </div>
            </>
          ) : (
            selectedRoute && (
              <>
                <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#FA9052]">
                      <Plane className="h-3 w-3" />
                      <span>
                        {selectedRoute.kind === 'international'
                          ? 'International Corridor'
                          : 'Domestic Corridor'}
                      </span>
                    </div>
                    <div className="font-display text-[14px] font-semibold text-[#FFFFFF]">
                      {selectedRoute.origin} → {selectedRoute.destination}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectRoute(null)}
                    aria-label="Clear corridor selection"
                    className="flex h-6 w-6 items-center justify-center rounded-md text-[#B9B4AE] hover:bg-white/10 hover:text-[#FFFFFF]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-2 text-[11.5px]">
                  <div>
                    <div className="text-[#B9B4AE]">Bookings</div>
                    <div className="font-mono-num font-semibold text-[#FFFFFF]">
                      {formatIN(selectedRoute.bookings)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#B9B4AE]">Avg fare</div>
                    <div className="font-mono-num font-semibold text-[#FFD2B8]">
                      {formatInr(selectedRoute.avgFareInr)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[#B9B4AE]">Share</div>
                    <div className="font-mono-num font-semibold text-[#FFFFFF]">
                      {(selectedRoute.shareAtMonth * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              </>
            )
          )}
        </div>
      )}

      {/* Hover city tooltip */}
      {hoveredCitySnapshot && hoverPos && hoveredCitySnapshot.name !== selectedCity && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg border border-[#FFFFFF]/15 bg-[#121110]/92 px-2.5 py-1.5 text-[#FFFFFF] shadow-xl backdrop-blur-md"
          style={{
            left: Math.min(Math.max(12, hoverPos.x + 12), 420),
            top: Math.max(72, hoverPos.y - 44),
          }}
        >
          <div className="text-[12px] font-semibold text-[#FFFFFF]">
            {hoveredCitySnapshot.name}{' '}
            <span className="font-normal text-[#B9B4AE]">· Tier {hoveredCitySnapshot.tier}</span>
          </div>
          <div className="mt-0.5 font-mono-num text-[11px] text-[#FFD2B8] tabular-nums">
            ₹{hoveredCitySnapshot.spendCr.toFixed(1)} Cr · {hoveredCitySnapshot.dpd30Pct.toFixed(2)}% DPD
          </div>
        </div>
      )}

      {/* Bottom Time Dial (24 months + 5 milestone markers) */}
      <div
        className="absolute bottom-3.5 z-10 flex h-10 w-[min(460px,48vw)] min-w-[300px] -translate-x-1/2 items-center gap-2.5 rounded-xl border border-[#FFFFFF]/14 bg-[#121110]/90 px-3 text-[#FFFFFF] shadow-xl backdrop-blur-md transition-[left] duration-300"
        style={dialPositionStyle}
        data-testid="time-dial"
      >
        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause timeline' : 'Play timeline'}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#CE3E00] text-[#FFFFFF] transition hover:bg-[#FA9052] hover:text-[#121110]"
        >
          {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />}
        </button>

        <span className="min-w-[66px] shrink-0 font-mono-num text-[11.5px] font-semibold text-[#FFFFFF] tabular-nums">
          {formatMonthLabel(data.series.months[monthIndex])}
        </span>

        <div className="relative flex flex-1 items-center justify-between gap-[2px] py-1">
          {data.series.months.map((m, idx) => {
            const ev = eventByMonthIndex.get(idx);
            const active = idx === monthIndex;
            const past = idx <= monthIndex;
            return (
              <div key={m} className="relative flex flex-1 flex-col items-center">
                {ev && (
                  <button
                    type="button"
                    onClick={() => onSelectMonth(idx)}
                    onMouseEnter={() => setHoveredEventIdx(idx)}
                    onMouseLeave={() => setHoveredEventIdx(null)}
                    aria-label={ev.label}
                    className="absolute -top-3 z-10 flex h-3 w-3 items-center justify-center"
                  >
                    <span
                      className={`block h-1.5 w-1.5 rotate-45 border transition ${
                        ev.verified
                          ? 'border-[#CE3E00] bg-[#CE3E00]'
                          : 'border-[#FA9052] bg-[#121110]'
                      }`}
                    />
                  </button>
                )}

                {ev && hoveredEventIdx === idx && (
                  <div className="pointer-events-none absolute -top-10 left-1/2 z-30 -translate-x-1/2 whitespace-nowrap rounded-md border border-[#FFFFFF]/15 bg-[#121110]/95 px-2.5 py-1 text-[11px] font-medium text-[#FFFFFF] shadow-lg">
                    {formatMonthShort(ev.month)}: {ev.label}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onSelectMonth(idx)}
                  aria-label={`Select ${formatMonthLabel(m)}`}
                  className="flex h-5 w-full items-center justify-center focus:outline-none"
                >
                  <span
                    className={`block rounded-full transition-all ${
                      active
                        ? 'h-3.5 w-1.5 bg-[#CE3E00]'
                        : past
                          ? 'h-2 w-1 bg-[#FA9052] hover:bg-[#FFD2B8]'
                          : 'h-1.5 w-1 bg-[#B9B4AE]/55 hover:bg-[#B9B4AE]'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
