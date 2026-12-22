import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSS2DObject, CSS2DRenderer } from 'three/examples/jsm/renderers/CSS2DRenderer.js';
import { Layers, Plane, RotateCcw } from 'lucide-react';
import {
  AirportSelection,
  FlightTelemetry,
  ScapiaWorldDataset,
} from '../data';
import { LayoutMode } from '../data/types';
import { GEO_PALETTE, TOKENS } from '../theme';
import { loadHdriEnvMap, loadIndiaStatesGeoJson } from './assets';
import { IndiaTwinHit, buildIndiaDigitalTwin } from './buildIndiaTwin';

interface IndiaTwinStageProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedCity: string | null;
  selectedRouteIndex: number | null;
  layoutMode: LayoutMode;
  panelOpen: boolean;
  initialRiskMode?: boolean;
  onSelectCity: (city: string | null) => void;
  onSelectRoute: (idx: number | null, label?: string) => void;
  onSelectAirport: (info: AirportSelection | null) => void;
  onSelectFlight: (telemetry: FlightTelemetry | null) => void;
  onFpsUpdate: (fps: number | null) => void;
  onWebglUnavailable: () => void;
}

const AIRPORT_CHIPS = ['DEL', 'BOM', 'BLR', 'HYD', 'MAA', 'CCU'] as const;

export function IndiaTwinStage({
  data,
  monthIndex,
  selectedCity,
  selectedRouteIndex,
  layoutMode,
  panelOpen,
  initialRiskMode = false,
  onSelectCity,
  onSelectRoute,
  onSelectAirport,
  onSelectFlight,
  onFpsUpdate,
  onWebglUnavailable,
}: IndiaTwinStageProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [riskMode, setRiskMode] = useState(initialRiskMode);
  const [selectedAirport, setSelectedAirport] = useState<string | null>(null);
  const [hoverTip, setHoverTip] = useState<{ label: string; x: number; y: number } | null>(null);

  const propsRef = useRef({
    data,
    monthIndex,
    riskMode,
    selectedCity,
    selectedAirport,
    selectedRouteIndex,
    layoutMode,
    panelOpen,
    onSelectCity,
    onSelectRoute,
    onSelectAirport,
    onSelectFlight,
    onFpsUpdate,
    onWebglUnavailable,
  });
  propsRef.current = {
    data,
    monthIndex,
    riskMode,
    selectedCity,
    selectedAirport,
    selectedRouteIndex,
    layoutMode,
    panelOpen,
    onSelectCity,
    onSelectRoute,
    onSelectAirport,
    onSelectFlight,
    onFpsUpdate,
    onWebglUnavailable,
  };

  const apiRef = useRef<{
    sync: () => void;
    flyToOverview: () => void;
    flyToAirport: (code: string) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(300, container.clientWidth);
    const height = Math.max(240, container.clientHeight);
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      propsRef.current.onWebglUnavailable();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(GEO_PALETTE.oceanDeep);
    scene.fog = new THREE.FogExp2(GEO_PALETTE.oceanDeep, 0.009);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envRT = pmrem.fromScene(room, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.55;
    room.dispose();
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.2, 220);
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
    controls.minDistance = 2.6;
    controls.maxDistance = 66;
    controls.maxPolarAngle = Math.PI * 0.46;
    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    renderer.domElement.addEventListener('contextmenu', onContextMenu);

    // Cinematic warm solar key + ambient sky fill + rim light
    const hemi = new THREE.HemisphereLight('#D8E0E8', '#1C1B19', 0.9);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight('#FFF0DC', 2.0);
    sun.position.set(22, 34, 24);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 96;
    sun.shadow.camera.left = -28;
    sun.shadow.camera.right = 28;
    sun.shadow.camera.top = 28;
    sun.shadow.camera.bottom = -28;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#FA9052', 0.45);
    rim.position.set(-24, 18, -22);
    scene.add(rim);

    const labelRenderer = new CSS2DRenderer();
    labelRenderer.setSize(width, height);
    labelRenderer.domElement.style.position = 'absolute';
    labelRenderer.domElement.style.inset = '0';
    labelRenderer.domElement.style.pointerEvents = 'none';
    container.appendChild(labelRenderer.domElement);

    const twin = buildIndiaDigitalTwin(propsRef.current.data);
    scene.add(twin.group);
    // Async upgrade HDRI environment + crisp 35-state GeoJSON boundaries overlay
    loadHdriEnvMap(renderer).then((hdr) => {
      if (cancelled || !hdr) return;
      scene.environment = hdr;
      scene.environmentIntensity = 0.72;
    });
    loadIndiaStatesGeoJson().then((states) => {
      if (cancelled || states.length === 0) return;
      const lineMat = new THREE.LineBasicMaterial({ color: '#FFD8B0', transparent: true, opacity: 0.42 });
      const stateGroup = new THREE.Group();
      for (const st of states) {
        const polys =
          st.geometry.type === 'Polygon'
            ? [st.geometry.coordinates as number[][][]]
            : (st.geometry.coordinates as number[][][][]);
        for (const poly of polys) {
          const ring = poly[0];
          if (!ring || ring.length < 3) continue;
          const pts = ring.map(([lon, lat]) => {
            const u = (lon - 62) / (99 - 62);
            const v = (38 - lat) / (38 - 4);
            return new THREE.Vector3((u - 0.5) * 46, 0.25, (v - 0.5) * 42);
          });
          stateGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), lineMat));
        }
      }
      stateGroup.traverse((c) => {
        if ((c as THREE.Line).isLine) {
          const ln = c as THREE.Line;
          const attr = ln.geometry.attributes.position;
          for (let i = 0; i < attr.count; i++) {
            const x = attr.getX(i);
            const z = attr.getZ(i);
            const lon = 62 + (x / 46 + 0.5) * (99 - 62);
            const lat = 38 - (z / 42 + 0.5) * (38 - 4);
            // Lift border neatly onto Himalayan/Deccan topography
            const isHim = lat > 27 ? Math.max(0, (lat - 27) * 0.22) : 0;
            attr.setY(i, 0.24 + isHim);
          }
        }
      });
      scene.add(stateGroup);
    });

    const labelGroup = new THREE.Group();
    scene.add(labelGroup);
    const labelMap = new Map<
      string,
      { obj: CSS2DObject; el: HTMLDivElement; code: HTMLSpanElement; name: HTMLSpanElement; metric: HTMLSpanElement; value: string }
    >();

    const syncLabels = () => {
      const specs = twin.getLabelSpecs();
      const ids = new Set(specs.map((s) => s.id));
      labelMap.forEach((entry, id) => {
        if (!ids.has(id)) {
          labelGroup.remove(entry.obj);
          labelMap.delete(id);
        }
      });
      specs.forEach((s) => {
        let entry = labelMap.get(s.id);
        if (!entry) {
          const el = document.createElement('div');
          el.className = 'world-callout-tag is-interactive';
          const box = document.createElement('div');
          box.className = 'world-callout-box';
          const code = document.createElement('span');
          code.className = 'world-callout-code';
          const name = document.createElement('span');
          name.className = 'world-callout-label';
          const metric = document.createElement('span');
          metric.className = 'world-callout-metric';
          box.append(code, name, metric);
          el.append(box);
          el.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!entry) return;
            flyToAirport(entry.value);
          });
          const obj = new CSS2DObject(el);
          labelGroup.add(obj);
          entry = { obj, el, code, name, metric, value: s.value };
          labelMap.set(s.id, entry);
        }
        entry.value = s.value;
        entry.code.textContent = s.code;
        entry.name.textContent = s.name;
        entry.metric.textContent = s.metric;
        entry.el.classList.toggle('is-risk', Boolean(s.isRisk));
        entry.el.classList.toggle('is-selected', propsRef.current.selectedAirport === s.value);
        entry.obj.position.copy(s.worldPos);
      });
    };

    let animActive = false;
    let animStart = 0;
    const fromPos = new THREE.Vector3();
    const toPos = new THREE.Vector3();
    const fromLook = new THREE.Vector3();
    const toLook = new THREE.Vector3();

    const triggerFly = (pos: THREE.Vector3, look: THREE.Vector3, instant = false) => {
      if (instant || reduced) {
        camera.position.copy(pos);
        controls.target.copy(look);
        controls.update();
        animActive = false;
      } else {
        fromPos.copy(camera.position);
        toPos.copy(pos);
        fromLook.copy(controls.target);
        toLook.copy(look);
        animStart = performance.now();
        animActive = true;
      }
    };

    const flyToOverview = (instant = false) => {
      const hasPanel = propsRef.current.panelOpen && propsRef.current.layoutMode !== 'stage-only';
      const shiftX = hasPanel ? (propsRef.current.layoutMode === 'focus-data' ? 16 : 11.5) : 0;
      triggerFly(new THREE.Vector3(shiftX - 1.5, 34, 38), new THREE.Vector3(shiftX - 1.5, 0.5, 1.0), instant);
    };

    const flyToAirport = (code: string) => {
      const p = twin.getAirportWorldPos(code);
      if (!p) return;
      setSelectedAirport(code);
      const info = twin.getAirportInfo(code);
      propsRef.current.onSelectAirport(info);
      propsRef.current.onSelectFlight(null);
      if (info) propsRef.current.onSelectCity(info.city);
      const hasPanel = propsRef.current.panelOpen && propsRef.current.layoutMode !== 'stage-only';
      const shiftX = hasPanel ? 0.9 : 0;
      triggerFly(
        new THREE.Vector3(p.x + shiftX + 2.2, p.y + 3.2, p.z + 4.4),
        new THREE.Vector3(p.x + shiftX * 0.4, p.y + 0.1, p.z)
      );
    };

    const sync = () => {
      const p = propsRef.current;
      twin.updateState({
        data: p.data,
        monthIndex: p.monthIndex,
        riskMode: p.riskMode,
        selectedCity: p.selectedCity,
        selectedAirport: p.selectedAirport,
        selectedRouteIndex: p.selectedRouteIndex,
      });
      syncLabels();
    };

    apiRef.current = { sync, flyToOverview: () => flyToOverview(false), flyToAirport };
    sync();
    flyToOverview(true);

    controls.addEventListener('start', () => {
      animActive = false;
    });

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };

    const raycast = (cx: number, cy: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(twin.hitMeshes, false);
      if (!hits.length) return null;
      const best =
        hits.find((h) => (h.object.userData as IndiaTwinHit).kind === 'flight') ??
        hits.find((h) => (h.object.userData as IndiaTwinHit).kind === 'airport') ??
        hits.find((h) => (h.object.userData as IndiaTwinHit).kind === 'city') ??
        hits[0];
      return { hit: best.object.userData as IndiaTwinHit, x: cx - rect.left, y: cy - rect.top };
    };

    const onDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };
    const onMove = (e: PointerEvent) => {
      const res = raycast(e.clientX, e.clientY);
      renderer.domElement.style.cursor = res ? 'pointer' : 'grab';
      setHoverTip(res ? { label: res.hit.label, x: res.x, y: res.y } : null);
    };
    const onUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const res = raycast(e.clientX, e.clientY);
      if (!res) return;
      const h = res.hit;
      if (h.kind === 'airport') {
        flyToAirport(h.value);
      } else if ((h.kind === 'flight' || h.kind === 'route') && h.routeIndex !== undefined) {
        propsRef.current.onSelectRoute(h.routeIndex, h.label);
        propsRef.current.onSelectFlight(twin.getTelemetryForRoute(h.routeIndex));
        propsRef.current.onSelectAirport(null);
      } else if (h.kind === 'city') {
        propsRef.current.onSelectCity(h.value);
        propsRef.current.onSelectAirport(null);
        propsRef.current.onSelectFlight(null);
        const cp = twin.getCityWorldPos(h.value);
        if (cp) {
          triggerFly(new THREE.Vector3(cp.x + 2.5, cp.y + 4.2, cp.z + 5.2), cp);
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerup', onUp);

    const ro = new ResizeObserver((entries) => {
      for (const e of entries) {
        const w = Math.max(240, Math.floor(e.contentRect.width));
        const h = Math.max(200, Math.floor(e.contentRect.height));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        labelRenderer.setSize(w, h);
      }
    });
    ro.observe(container);

    const clock = new THREE.Clock();
    let rafId = 0;
    let cancelled = false;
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
      twin.tick(dt, elapsed, reduced);
      renderer.render(scene, camera);
      labelRenderer.render(scene, camera);

      if (propsRef.current.selectedRouteIndex !== null && Math.floor(elapsed * 4) !== Math.floor((elapsed - dt) * 4)) {
        propsRef.current.onSelectFlight(twin.getTelemetryForRoute(propsRef.current.selectedRouteIndex));
      }

      frames += 1;
      const now = performance.now();
      if (now - lastFps >= 800) {
        propsRef.current.onFpsUpdate(Math.round((frames * 1000) / (now - lastFps)));
        frames = 0;
        lastFps = now;
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      controls.dispose();
      envRT.dispose();
      twin.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
      if (labelRenderer.domElement.parentNode === container) container.removeChild(labelRenderer.domElement);
      apiRef.current = null;
    };
  }, []);

  useEffect(() => {
    apiRef.current?.sync();
  }, [monthIndex, riskMode, selectedCity, selectedAirport, selectedRouteIndex, data]);

  useEffect(() => {
    apiRef.current?.flyToOverview();
  }, [layoutMode, panelOpen]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0D131A]" data-testid="india-twin-stage">
      <div ref={mountRef} className="h-full w-full" />

      {/* Airport Digital Twin Quick-Focus Bar & Risk Heatmap Toggle */}
      <div className="absolute top-14 left-3 z-20 flex flex-wrap items-center gap-1.5 max-w-[440px]">
        <button
          type="button"
          onClick={() => {
            setSelectedAirport(null);
            onSelectAirport(null);
            onSelectFlight(null);
            apiRef.current?.flyToOverview();
          }}
          className="inline-flex h-7 items-center gap-1 rounded-full border border-[#FFFFFF]/20 bg-[#121110]/90 px-2.5 text-[11px] font-semibold text-[#FFFFFF] backdrop-blur-md transition hover:border-[#CE3E00]"
        >
          <RotateCcw className="h-3 w-3 text-[#FA9052]" />
          <span>All India</span>
        </button>

        {AIRPORT_CHIPS.map((code) => (
          <button
            key={code}
            type="button"
            onClick={() => apiRef.current?.flyToAirport(code)}
            data-testid={`airport-btn-${code}`}
            className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 font-mono-num text-[10.5px] font-semibold backdrop-blur-md transition ${
              selectedAirport === code
                ? 'border-[#CE3E00] bg-[#CE3E00] text-[#FFFFFF]'
                : 'border-[#FFFFFF]/20 bg-[#121110]/88 text-[#FFFFFF] hover:border-[#FA9052]'
            }`}
          >
            <Plane className="h-2.5 w-2.5" />
            <span>{code}</span>
          </button>
        ))}

        <button
          type="button"
          onClick={() => setRiskMode((v) => !v)}
          data-testid="toggle-risk-heatmap"
          className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[11px] font-semibold backdrop-blur-md transition ${
            riskMode
              ? 'border-[#D7263D] bg-[#D7263D] text-[#FFFFFF]'
              : 'border-[#FFFFFF]/20 bg-[#121110]/88 text-[#FFFFFF] hover:border-[#D7263D]'
          }`}
        >
          <Layers className="h-3 w-3" />
          <span>Risk heatmap</span>
        </button>
      </div>

      {/* Terrain & Simulation Caption */}
      <div className="pointer-events-none absolute top-[104px] left-3 z-10 rounded-lg border border-[#FFFFFF]/12 bg-[#121110]/78 px-2.5 py-1 text-[10px] text-[#B9B4AE] backdrop-blur-md">
        Topographic relief · 9 major rivers · Golden Quadrilateral · 12 airports · Simulated flight phases
      </div>

      {hoverTip && (
        <div
          className="pointer-events-none absolute z-20 rounded-full border border-[#FFFFFF]/20 bg-[#121110]/92 px-3 py-1 text-[11.5px] font-medium text-[#FFFFFF] shadow-lg backdrop-blur-md"
          style={{ left: Math.min(Math.max(12, hoverTip.x + 12), 620), top: Math.max(14, hoverTip.y - 36) }}
        >
          {hoverTip.label}
        </div>
      )}

      {/* Keep unused import warning out */}
      <span className="hidden" style={{ color: TOKENS.orange }} />
    </div>
  );
}
