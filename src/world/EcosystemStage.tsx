import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  AirportSelection,
  FlightTelemetry,
  ScapiaWorldDataset,
  ViewId,
  ZoneId,
} from '../data';
import { LayoutMode } from '../data/types';
import { VIEW_TO_ZONE } from '../store/worldStore';
import {
  createPbrMaterialSet,
  loadAircraftModels,
  loadHdriEnvMap,
  loadIndiaStatesGeoJson,
  loadOptionalCustomGlbs,
} from './assets';
import {
  DISTRICT_POSITIONS,
  ECON_PAVILION_POS,
  EcosystemHitData,
  buildEcosystemWorld,
} from './buildEcosystemWorld';

interface EcosystemStageProps {
  data: ScapiaWorldDataset;
  activeView: ViewId;
  monthIndex: number;
  selectedCity: string | null;
  selectedRouteIndex: number | null;
  selectedBank: string | null;
  selectedTier: 1 | 2 | 3 | null;
  layoutMode: LayoutMode;
  panelOpen: boolean;
  rewardPct: number;
  cutoff: number;
  creditCostMult: number;
  onSelectView: (view: ViewId) => void;
  onSelectCity: (city: string | null) => void;
  onSelectBank: (bank: string | null) => void;
  onSelectRoute: (idx: number | null, label?: string) => void;
  onSelectAirport: (info: AirportSelection | null) => void;
  onSelectFlight: (telemetry: FlightTelemetry | null) => void;
  onFpsUpdate: (fps: number | null) => void;
  onWebglUnavailable: () => void;
}

/**
 * Panel 7 Camera Specification from Design Reference Sheet:
 * - Isometric Angle: ~30° elevation above horizon (atan2(y, z) ≈ 30°)
 * - FOV: 45°
 */
function getCameraForView(activeView: ViewId, hasPanel: boolean, layoutMode: LayoutMode): {
  pos: THREE.Vector3;
  target: THREE.Vector3;
} {
  const zone: ZoneId | null = VIEW_TO_ZONE[activeView] ?? null;
  const overviewShiftX = hasPanel ? (layoutMode === 'focus-data' ? 22 : 16.5) : 0;

  if (!zone || activeView === 'overview') {
    if (hasPanel) {
      return {
        target: new THREE.Vector3(overviewShiftX, 1.6, -1.2),
        pos: new THREE.Vector3(overviewShiftX, 25.5, 47.0),
      };
    }
    // Tight 85-90% full-canvas hero composition matching Reference 1 (~30° elevation, FOV 45°)
    return {
      target: new THREE.Vector3(0, 1.9, -1.6),
      pos: new THREE.Vector3(0.0, 20.6, 36.2),
    };
  }

  const center = activeView === 'economics' ? ECON_PAVILION_POS : DISTRICT_POSITIONS[zone];
  const localShift = hasPanel ? (layoutMode === 'focus-data' ? 7.8 : 5.4) : 0;
  return {
    target: new THREE.Vector3(center.x + localShift, 1.8, center.z),
    pos: new THREE.Vector3(center.x + localShift + 2.5, 10.0, center.z + 15.8),
  };
}

function detectWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function EcosystemStage({
  data,
  activeView,
  monthIndex,
  selectedCity,
  selectedRouteIndex,
  selectedBank,
  selectedTier,
  layoutMode,
  panelOpen,
  rewardPct,
  cutoff,
  creditCostMult,
  onSelectView,
  onSelectCity,
  onSelectBank,
  onSelectRoute,
  onSelectAirport,
  onSelectFlight,
  onFpsUpdate,
  onWebglUnavailable,
}: EcosystemStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [hoverTip, setHoverTip] = useState<{ label: string; x: number; y: number } | null>(null);
  const [selectedState, setSelectedState] = useState<{ name: string; label: string } | null>(null);
  const [assetsReady, setAssetsReady] = useState(false);

  const propsRef = useRef({
    data, activeView, monthIndex, selectedCity, selectedRouteIndex, selectedBank,
    selectedTier, layoutMode, panelOpen, rewardPct, cutoff, creditCostMult,
    onSelectView, onSelectCity, onSelectBank, onSelectRoute, onSelectAirport,
    onSelectFlight, onFpsUpdate, onWebglUnavailable,
  });
  propsRef.current = {
    data, activeView, monthIndex, selectedCity, selectedRouteIndex, selectedBank,
    selectedTier, layoutMode, panelOpen, rewardPct, cutoff, creditCostMult,
    onSelectView, onSelectCity, onSelectBank, onSelectRoute, onSelectAirport,
    onSelectFlight, onFpsUpdate, onWebglUnavailable,
  };

  const apiRef = useRef<{ sync: () => void; fly: () => void } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    if (!detectWebGL()) {
      propsRef.current.onWebglUnavailable();
      return;
    }

    let cancelled = false;
    let rafId = 0;
    const width = Math.max(300, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0C0908');
    scene.fog = new THREE.FogExp2('#0C0908', 0.0068);

    // Reference blueprint spec: FOV 45°
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 360);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.panSpeed = 1.15;
    controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN,
    };
    controls.minDistance = 8;
    controls.maxDistance = 112;
    controls.maxPolarAngle = Math.PI * 0.455;
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    // Luminous warm architectural evening bloom tuned to glow ONLY amber roads, lamps & windows!
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.26, 0.4, 0.9);
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    // Golden-hour evening architectural lighting complementing Poly Haven HDRI
    const hemi = new THREE.HemisphereLight('#FFE2BD', '#1B1512', 0.58);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#FFCA86', 2.65);
    sun.position.set(-28, 22, 26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 8;
    sun.shadow.camera.far = 150;
    sun.shadow.camera.left = -46;
    sun.shadow.camera.right = 46;
    sun.shadow.camera.top = 46;
    sun.shadow.camera.bottom = -46;
    sun.shadow.bias = -0.00035;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#FA9052', 1.3);
    rim.position.set(34, 15, -28);
    scene.add(rim);

    const fill = new THREE.DirectionalLight('#86A4C4', 0.5);
    fill.position.set(22, 30, 28);
    scene.add(fill);

    const pbr = createPbrMaterialSet();
    let ecoDispose: (() => void) | null = null;
    let envTex: THREE.Texture | null = null;
    let ro: ResizeObserver | null = null;

    (async () => {
      const [hdr, models, indiaStates, customGlbs] = await Promise.all([
        loadHdriEnvMap(renderer),
        loadAircraftModels(),
        loadIndiaStatesGeoJson(),
        loadOptionalCustomGlbs(),
      ]);
      if (cancelled) {
        hdr?.dispose();
        pbr.dispose();
        return;
      }
      if (hdr) {
        envTex = hdr;
        scene.environment = hdr;
        scene.environmentIntensity = 0.62;
      }

      const eco = buildEcosystemWorld({
        data: propsRef.current.data,
        pbr,
        indiaStates,
        a320Template: models.a320,
        b787Template: models.b787,
        customGlbs,
      });
      ecoDispose = () => eco.dispose();
      scene.add(eco.group);
      setAssetsReady(true);

      let animActive = false;
      let animStart = 0;
      const fromPos = new THREE.Vector3();
      const toPos = new THREE.Vector3();
      const fromLook = new THREE.Vector3();
      const toLook = new THREE.Vector3();

      const flyTo = (instant: boolean) => {
        const p = propsRef.current;
        const hasPanel = p.panelOpen && p.layoutMode !== 'stage-only';
        const tgt = getCameraForView(p.activeView, hasPanel, p.layoutMode);
        if (instant || reduced) {
          camera.position.copy(tgt.pos);
          controls.target.copy(tgt.target);
          controls.update();
          animActive = false;
        } else {
          fromPos.copy(camera.position);
          toPos.copy(tgt.pos);
          fromLook.copy(controls.target);
          toLook.copy(tgt.target);
          animStart = performance.now();
          animActive = true;
        }
      };

      const sync = () => {
        const p = propsRef.current;
        eco.updateState({
          data: p.data,
          activeView: p.activeView,
          monthIndex: p.monthIndex,
          selectedCity: p.selectedCity,
          selectedBank: p.selectedBank,
          selectedRouteIndex: p.selectedRouteIndex,
          rewardPct: p.rewardPct,
          cutoff: p.cutoff,
          creditCostMult: p.creditCostMult,
        });
      };

      apiRef.current = { sync, fly: () => flyTo(false) };
      sync();
      flyTo(true);

      controls.addEventListener('start', () => {
        animActive = false;
      });

      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const pick = (ev: PointerEvent): EcosystemHitData | null => {
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        const hits = raycaster.intersectObjects(eco.hitMeshes, false);
        if (hits.length === 0) return null;
        // Prioritize specific interactive assets (states, cities, banks, flights, airports) over broad invisible zone cylinders!
        const specific = hits.find((h) => {
          const ud = h.object.userData as EcosystemHitData | undefined;
          return ud && ud.kind !== 'zone';
        });
        return ((specific ?? hits[0]).object.userData as EcosystemHitData) ?? null;
      };

      const onDown = (ev: PointerEvent) => {
        downX = ev.clientX;
        downY = ev.clientY;
      };
      const onMove = (ev: PointerEvent) => {
        const hit = pick(ev);
        if (hit) {
          renderer.domElement.style.cursor = 'pointer';
          setHoverTip({ label: hit.label, x: ev.clientX, y: ev.clientY });
        } else {
          renderer.domElement.style.cursor = 'grab';
          setHoverTip(null);
        }
      };
      const onUp = (ev: PointerEvent) => {
        if (Math.hypot(ev.clientX - downX, ev.clientY - downY) > 6) return;
        const hit = pick(ev);
        if (!hit) return;
        const p = propsRef.current;
        if (hit.kind === 'state') {
          setSelectedState({ name: hit.value, label: hit.label });
          p.onSelectView('risk');
          return;
        }
        setSelectedState(null);
        p.onSelectView(hit.viewId);
        if (hit.kind === 'city') p.onSelectCity(hit.value);
        else if (hit.kind === 'bank') p.onSelectBank(hit.value);
        else if (hit.kind === 'airport') p.onSelectAirport(eco.getAirportInfo(hit.value));
        else if (hit.kind === 'flight' && hit.routeIndex !== undefined) {
          p.onSelectRoute(hit.routeIndex, hit.label);
          p.onSelectFlight(eco.getTelemetryForRoute(hit.routeIndex));
        }
      };
      renderer.domElement.addEventListener('pointerdown', onDown);
      renderer.domElement.addEventListener('pointermove', onMove);
      renderer.domElement.addEventListener('pointerup', onUp);

      ro = new ResizeObserver((entries) => {
        for (const e of entries) {
          const w = Math.max(240, Math.floor(e.contentRect.width));
          const h = Math.max(200, Math.floor(e.contentRect.height));
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
          composer.setSize(w, h);
          bloomPass.resolution.set(w, h);
        }
      });
      ro.observe(container);

      const clock = new THREE.Clock();
      let frames = 0;
      let lastFps = performance.now();
      const tick = () => {
        if (cancelled) return;
        rafId = requestAnimationFrame(tick);
        if (document.hidden) return;
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        if (animActive) {
          const raw = Math.min(1, (performance.now() - animStart) / 900);
          const eased = raw < 0.5 ? 4 * raw * raw * raw : 1 - Math.pow(-2 * raw + 2, 3) / 2;
          camera.position.lerpVectors(fromPos, toPos, eased);
          controls.target.lerpVectors(fromLook, toLook, eased);
          if (raw >= 1) animActive = false;
        }
        controls.update();
        eco.tick(dt, elapsed, reduced);
        composer.render();

        frames += 1;
        const now = performance.now();
        if (now - lastFps >= 800) {
          propsRef.current.onFpsUpdate(Math.round((frames * 1000) / (now - lastFps)));
          frames = 0;
          lastFps = now;
        }
      };
      rafId = requestAnimationFrame(tick);
    })();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      controls.dispose();
      envTex?.dispose();
      ecoDispose?.();
      composer.dispose();
      pbr.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    apiRef.current?.sync();
  }, [activeView, monthIndex, selectedCity, selectedRouteIndex, selectedBank, selectedTier, rewardPct, cutoff, creditCostMult, data]);

  useEffect(() => {
    apiRef.current?.fly();
  }, [activeView, layoutMode, panelOpen]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#130F0D]" data-testid="ecosystem-stage">
      <div ref={mountRef} className="h-full w-full" />
      {!assetsReady && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#130F0D]/88 text-[13px] text-[#FFD2B8]">
          Loading HDRI, 7 PBR material sets, GLB aircraft &amp; 35-state India GeoJSON…
        </div>
      )}
      {selectedState && (
        <div
          className="absolute top-14 left-3 z-20 flex items-center gap-2.5 rounded-xl border border-[#FA9052]/55 bg-[#121110]/94 px-3.5 py-2 text-[#FFFFFF] shadow-xl backdrop-blur-md"
          data-testid="selected-state-badge"
        >
          <span className="h-2.5 w-2.5 rounded-full bg-[#CE3E00]" aria-hidden="true" />
          <div className="flex flex-col leading-tight">
            <span className="text-[12px] font-bold text-[#FFFFFF]">{selectedState.name}</span>
            <span className="font-mono-num text-[10.5px] text-[#FFD2B8]">{selectedState.label}</span>
          </div>
          <button
            type="button"
            onClick={() => setSelectedState(null)}
            aria-label="Clear selected state"
            className="ml-1 rounded px-1.5 py-0.5 text-[11px] text-[#B9B4AE] hover:bg-[#FFFFFF]/10 hover:text-[#FFFFFF]"
          >
            ×
          </button>
        </div>
      )}
      {hoverTip && (
        <div
          className="pointer-events-none absolute z-20 rounded-full border border-[#FFFFFF]/20 bg-[#121110]/92 px-3 py-1 text-[11.5px] font-medium text-[#FFFFFF] shadow-lg backdrop-blur-md"
          style={{ left: Math.min(Math.max(12, hoverTip.x + 12), 620), top: Math.max(14, hoverTip.y - 36) }}
        >
          {hoverTip.label}
        </div>
      )}
    </div>
  );
}
