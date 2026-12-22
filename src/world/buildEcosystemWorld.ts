import * as THREE from 'three';
import {
  AirportSelection,
  FlightTelemetry,
  ScapiaWorldDataset,
  ViewId,
  ZoneId,
  getRouteAt,
} from '../data';
import { CustomGlbOverrides, IndiaStateFeature, PbrMaterialSet } from './assets';
import { computeFlightKinematics } from './aircraftModel';
import { buildAirportDistrict } from './components/airportDistrict';
import { buildCohortSpiral, buildUnitEconHub, drawUnitEconBillboard } from './components/cohortAndEcon';
import { buildIndiaRiskExhibit, computeStateDpd, riskColorForDpd } from './components/indiaRiskExhibit';
import { buildCapitalDistrict, buildIssuanceSkyline } from './components/issuanceAndCapital';
import { buildRoadsAndInfrastructure } from './components/roadsAndInfrastructure';
import { buildScapiaHq } from './components/scapiaHq';
import { SceneToolkit, createRibbonGlassTex, createWaterRippleTexture } from './components/shared';
import { VegetationPlacements, buildDetailedLandscaping } from './components/vegetation';

export interface EcosystemHitData {
  kind: 'zone' | 'city' | 'bank' | 'flight' | 'airport' | 'state';
  zoneId: ZoneId;
  viewId: ViewId;
  value: string;
  label: string;
  routeIndex?: number;
}

// Calibrated 3D layout positions matching reference screen table under FOV 45° / 30° isometric angle
export const DISTRICT_POSITIONS: Record<ZoneId, THREE.Vector3> = {
  core: new THREE.Vector3(0, 0, 0.2),
  travel: new THREE.Vector3(-18.6, 0, -8.8),
  retain: new THREE.Vector3(-0.6, 0, -18.8),
  acquire: new THREE.Vector3(18.2, 0, -9.2),
  risk: new THREE.Vector3(-16.5, 0, 9.8),
  economics_pavilion: new THREE.Vector3(0.4, 0, 14.2),
  capital: new THREE.Vector3(17.5, 0, 9.6),
} as unknown as Record<ZoneId, THREE.Vector3>;

export const ECON_PAVILION_POS = new THREE.Vector3(0.4, 0, 14.2);

export interface BuiltEcosystemHandle {
  group: THREE.Group;
  hitMeshes: THREE.Mesh[];
  getTelemetryForRoute: (routeIndex: number) => FlightTelemetry | null;
  getAirportInfo: (code: string) => AirportSelection | null;
  updateState: (params: {
    data: ScapiaWorldDataset;
    activeView: ViewId;
    monthIndex: number;
    selectedCity: string | null;
    selectedBank: string | null;
    selectedRouteIndex: number | null;
    rewardPct: number;
    cutoff: number;
    creditCostMult: number;
  }) => void;
  tick: (dt: number, elapsed: number, reducedMotion: boolean) => void;
  dispose: () => void;
}

export function buildEcosystemWorld(params: {
  data: ScapiaWorldDataset;
  pbr: PbrMaterialSet;
  indiaStates: IndiaStateFeature[];
  a320Template: THREE.Group | null;
  b787Template: THREE.Group | null;
  customGlbs?: CustomGlbOverrides;
}): BuiltEcosystemHandle {
  const { data: initialData, pbr, indiaStates, a320Template, b787Template, customGlbs = {} } = params;
  const group = new THREE.Group();
  const disposables: { dispose: () => void }[] = [];
  const hitMeshes: THREE.Mesh[] = [];
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // --- Shared Architectural Materials Toolkit ---
  const warmGlassTex = track(createRibbonGlassTex(true, 16, 16));
  const coolGlassTex = track(createRibbonGlassTex(false, 20, 16));
  const hubGlassTex = track(createRibbonGlassTex(true, 5, 20));
  hubGlassTex.repeat.set(0.28, 0.35);

  const waterRippleTex = track(createWaterRippleTexture());
  const animatedWaterTextures = [waterRippleTex];
  const fountainSystems: SceneToolkit['fountainSystems'] = [];

  const tk: SceneToolkit = {
    track,
    pbr,
    animatedWaterTextures,
    fountainSystems,
    mats: {
      warmGlass: track(
        new THREE.MeshStandardMaterial({
          map: warmGlassTex,
          emissiveMap: warmGlassTex,
          emissive: new THREE.Color('#FFC070'),
          emissiveIntensity: 0.68,
          roughness: 0.16,
          metalness: 0.72,
        })
      ),
      hubGlass: track(
        new THREE.MeshStandardMaterial({
          map: hubGlassTex,
          emissiveMap: hubGlassTex,
          emissive: new THREE.Color('#FFC880'),
          emissiveIntensity: 0.74,
          roughness: 0.14,
          metalness: 0.76,
        })
      ),
      coolGlass: track(
        new THREE.MeshStandardMaterial({
          map: coolGlassTex,
          emissiveMap: coolGlassTex,
          emissive: new THREE.Color('#BBD6F0'),
          emissiveIntensity: 0.36,
          roughness: 0.14,
          metalness: 0.82,
        })
      ),
      lobbyGlass: track(
        new THREE.MeshStandardMaterial({
          color: '#FFD9A8',
          emissive: new THREE.Color('#FFAA55'),
          emissiveIntensity: 0.62,
          roughness: 0.18,
          metalness: 0.45,
        })
      ),
      railGlass: track(
        new THREE.MeshStandardMaterial({
          color: '#D5E2EE',
          transparent: true,
          opacity: 0.4,
          roughness: 0.1,
          metalness: 0.65,
        })
      ),
      bronze: track(new THREE.MeshStandardMaterial({ color: '#AD7D54', roughness: 0.28, metalness: 0.84 })),
      darkMetal: track(new THREE.MeshStandardMaterial({ color: '#2F3033', roughness: 0.36, metalness: 0.78 })),
      roadAsphalt: track(new THREE.MeshStandardMaterial({ color: '#1B1A19', roughness: 0.58, metalness: 0.22 })),
      sidewalkStone: track(new THREE.MeshStandardMaterial({ color: '#5F5A54', roughness: 0.76, metalness: 0.08 })),
      soil: track(new THREE.MeshStandardMaterial({ color: '#3E2F23', roughness: 0.96, metalness: 0.02 })),
      amberGlow: track(
        new THREE.MeshStandardMaterial({
          color: '#FFD7A0',
          emissive: new THREE.Color('#FF9B40'),
          emissiveIntensity: 1.55,
          roughness: 0.2,
        })
      ),
      softAmber: track(
        new THREE.MeshStandardMaterial({
          color: '#FFBF80',
          emissive: new THREE.Color('#F27824'),
          emissiveIntensity: 1.22,
          roughness: 0.25,
        })
      ),
      redBeacon: track(
        new THREE.MeshStandardMaterial({
          color: '#FF4050',
          emissive: new THREE.Color('#D7263D'),
          emissiveIntensity: 1.85,
          roughness: 0.2,
        })
      ),
      water: track(
        new THREE.MeshPhysicalMaterial({
          color: '#102436',
          map: waterRippleTex,
          roughness: 0.08,
          metalness: 0.82,
          clearcoat: 0.9,
          clearcoatRoughness: 0.08,
          envMapIntensity: 1.45,
        })
      ),
      hedge: track(new THREE.MeshStandardMaterial({ color: '#25391C', roughness: 0.92, metalness: 0.02 })),
    },
  };

  const addZoneHit = (zoneId: ZoneId, viewId: ViewId, label: string, pos: THREE.Vector3, r: number) => {
    const hit = new THREE.Mesh(
      track(new THREE.CylinderGeometry(r, r, 9, 16)),
      track(new THREE.MeshBasicMaterial({ visible: false }))
    );
    hit.position.set(pos.x, 4.5, pos.z);
    hit.userData = { kind: 'zone', zoneId, viewId, value: zoneId, label } satisfies EcosystemHitData;
    group.add(hit);
    hitMeshes.push(hit);
  };

  // Layer 1: Continuous ground + full multi-lane roads + curbs + sidewalks + crosswalks + streetlights
  const surrounding = [
    DISTRICT_POSITIONS.travel,
    DISTRICT_POSITIONS.retain,
    DISTRICT_POSITIONS.acquire,
    DISTRICT_POSITIONS.risk,
    ECON_PAVILION_POS,
    DISTRICT_POSITIONS.capital,
  ];
  const infra = buildRoadsAndInfrastructure(tk, surrounding);
  group.add(infra.group);

  // Layer 2 & 3: Central Scapia Headquarters
  const hq = buildScapiaHq(tk, customGlbs.scapiaHq);
  hq.position.copy(DISTRICT_POSITIONS.core);
  group.add(hq);
  addZoneHit('core', 'economics', 'Scapia Intelligence Hub', DISTRICT_POSITIONS.core, 8.8);

  // Layer 4: Airport District + Real GLB Aircraft + Baggage Carts
  const airport = buildAirportDistrict(tk, {
    a320Template,
    b787Template,
    customTerminalGlb: customGlbs.airportTerminal,
    customTugGlb: customGlbs.serviceTug,
    hitMeshes,
  });
  airport.group.position.copy(DISTRICT_POSITIONS.travel);
  group.add(airport.group);
  addZoneHit('travel', 'travel', 'Travel & Flight Network', DISTRICT_POSITIONS.travel, 8.6);

  // Cohort Retention Spiral (elevated slightly so full spiral silhouette clears HQ sail!)
  const cohort = buildCohortSpiral(tk, initialData, customGlbs.cohortSpiral);
  cohort.group.position.copy(DISTRICT_POSITIONS.retain);
  cohort.group.position.y = 0.75;
  group.add(cohort.group);
  addZoneHit('retain', 'cohort', 'Cohort Retention Spiral Pavilion', DISTRICT_POSITIONS.retain, 6.4);

  // Issuance & Spend 10-Tower City
  const issuance = buildIssuanceSkyline(tk, hitMeshes, customGlbs.skyscrapers);
  issuance.position.copy(DISTRICT_POSITIONS.acquire);
  group.add(issuance);
  addZoneHit('acquire', 'issuance', 'Issuance & Spend District', DISTRICT_POSITIONS.acquire, 8.2);

  // Risk & Delinquency — 35-State India Relief Exhibit
  const risk = buildIndiaRiskExhibit(tk, initialData, indiaStates, hitMeshes);
  risk.group.position.copy(DISTRICT_POSITIONS.risk);
  group.add(risk.group);
  addZoneHit('risk', 'risk', 'Risk & Delinquency — India States', DISTRICT_POSITIONS.risk, 7.6);

  // Unit Economics Hub + Live LED Screen
  const econ = buildUnitEconHub(tk, initialData, customGlbs.unitEconHub);
  econ.group.position.copy(ECON_PAVILION_POS);
  group.add(econ.group);
  addZoneHit('core', 'economics', 'Unit Economics Analytics Pavilion', ECON_PAVILION_POS, 6.2);

  // Capital & Banking District (Federal Bank HQ + BOBCARD + Axis Bank)
  const capital = buildCapitalDistrict(tk, hitMeshes, customGlbs.bankHq);
  capital.position.copy(DISTRICT_POSITIONS.capital);
  group.add(capital);
  addZoneHit('capital', 'capital', 'Capital & Banking District', DISTRICT_POSITIONS.capital, 8.0);

  // Layer 6: Rich Multi-Species Botanical Landscaping (Branching Trees, Palms, Cypress, Shrubs, Flowers, Rocks, Bollards)
  const vp: VegetationPlacements = {
    trees: [],
    palms: [],
    cypress: [],
    shrubs: [],
    flowers: [],
    rocks: [],
    bollards: [],
  };
  const scatter = (
    cx: number,
    cz: number,
    r: number,
    count: number,
    dest: [number, number, number][],
    y = 0,
    phase = 0,
    jitter = 0.25
  ) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + phase;
      const rr = r + Math.sin(i * 4.1) * jitter;
      dest.push([cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]);
    }
  };

  // Central HQ lush ring garden
  scatter(0, 0.2, 12.6, 30, vp.trees, 0, 0.08, 0.55);
  scatter(0, 0.2, 7.1, 8, vp.palms, 0.34, 0.38, 0.1);
  scatter(0, 0.2, 7.45, 22, vp.shrubs, 0.3, 0.15, 0.15);
  scatter(0, 0.2, 6.95, 18, vp.flowers, 0.34, 0.22, 0.1);
  scatter(0, 0.2, 12.0, 26, vp.bollards, 0, 0.12, 0.05);

  // Cohort Spiral base landscaping
  scatter(-0.6, -18.8, 6.75, 18, vp.trees, 0, 0.2, 0.35);
  scatter(-0.6, -18.8, 6.15, 16, vp.shrubs, 0.12, 0.05, 0.12);
  scatter(-0.6, -18.8, 6.25, 12, vp.flowers, 0.12, 0.3, 0.1);

  // Issuance skyline courtyard trees
  scatter(18.2, -9.2, 8.6, 20, vp.trees, 0, 0.15, 0.45);
  scatter(18.2, -9.2, 7.5, 14, vp.shrubs, 0.12, 0.25, 0.15);

  // Capital & Banking gardens + cypress + palms
  scatter(17.5, 9.6, 8.1, 16, vp.trees, 0, 0.3, 0.4);
  scatter(17.5, 9.6, 6.9, 8, vp.palms, 0.18, 0.55, 0.1);
  scatter(17.5, 9.6, 6.5, 8, vp.cypress, 0.2, 0.18, 0.15);
  scatter(17.5, 9.6, 6.2, 12, vp.flowers, 0.2, 0.4, 0.08);

  // India Risk landscape — trees, palms, rocky shoreline boulders & garden beds
  scatter(-16.5, 9.8, 7.9, 18, vp.trees, 0, 0.22, 0.4);
  scatter(-16.5, 9.8, 7.3, 8, vp.palms, 0.12, 0.45, 0.1);
  scatter(-16.5, 9.8, 6.95, 18, vp.rocks, 0.1, 0.1, 0.18);
  scatter(-16.5, 9.8, 7.55, 14, vp.shrubs, 0.12, 0.3, 0.12);

  // Unit Economics plaza garden & bollards
  scatter(0.4, 14.2, 7.1, 14, vp.trees, 0, 0.25, 0.38);
  scatter(0.4, 14.2, 6.0, 14, vp.shrubs, 0.12, 0.1, 0.12);
  scatter(0.4, 14.2, 6.15, 12, vp.bollards, 0.12, 0.2, 0.05);

  group.add(buildDetailedLandscaping(tk, vp, customGlbs.treeDeciduous, customGlbs.treePalm));

  // --- Dynamic Data Binding & Tick Loop ---
  let stateCache = {
    data: initialData,
    activeView: 'overview' as ViewId,
    monthIndex: 23,
    selectedCity: null as string | null,
    selectedBank: null as string | null,
    selectedRouteIndex: null as number | null,
    rewardPct: 10,
    cutoff: 700,
    creditCostMult: 1,
  };
  let lastMonth = 23;

  const updateState: BuiltEcosystemHandle['updateState'] = (p) => {
    stateCache = p;
    if (p.monthIndex !== lastMonth) {
      lastMonth = p.monthIndex;
      drawUnitEconBillboard(econ.ledCtx, 640, 360, p.data, p.monthIndex);
      econ.ledTex.needsUpdate = true;
      const allDpds = risk.stateMeshes.map((sm) => computeStateDpd(sm.name, p.data, p.monthIndex));
      const mn = Math.min(...allDpds, 2.5);
      const mx = Math.max(...allDpds, 3.6);
      risk.stateMeshes.forEach((sm, idx) => sm.mat.color.set(riskColorForDpd(allDpds[idx], mn, mx)));
    }
  };

  const getTelemetryForRoute = (routeIndex: number): FlightTelemetry | null => {
    const fp = airport.flyingPlanes.find((f) => f.routeIndex === routeIndex) ?? airport.flyingPlanes[0];
    const snap = getRouteAt(stateCache.data, stateCache.monthIndex)[routeIndex];
    const kin = computeFlightKinematics(fp.t, true);
    return {
      flightCode: `SC-${101 + routeIndex}`,
      routeIndex,
      origin: snap?.origin ?? 'Delhi NCR',
      originCode: snap?.originCode ?? 'DEL',
      destination: snap?.destination ?? 'Dubai',
      destCode: snap?.destCode ?? 'DXB',
      kind: snap?.kind ?? 'international',
      phase: kin.phase,
      altitudeFt: kin.altitudeFt,
      speedKt: kin.speedKt,
      headingDeg: 62,
      bookings: snap?.bookings ?? 0,
      avgFareInr: snap?.avgFareInr ?? 0,
      progress: fp.t,
    };
  };

  const getAirportInfo = (code: string): AirportSelection => ({
    code,
    icao: 'VIDP',
    name: 'Scapia Aviation Hub',
    city: 'India Network',
    elevationFt: 777,
    runwayLabels: ['09/27 (3810m)', '14/32 (2925m)'],
    inboundCount: 8,
    outboundCount: 11,
    totalBookings: getRouteAt(stateCache.data, stateCache.monthIndex).reduce((s, r) => s + r.bookings, 0),
  });

  const tmpP = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  const tick: BuiltEcosystemHandle['tick'] = (dt, elapsed, reducedMotion) => {
    const safeDt = Math.min(dt, 0.05);
    if (!reducedMotion) {
      infra.flowTex.offset.x = (infra.flowTex.offset.x - safeDt * 0.42) % 1;
      animatedWaterTextures.forEach((wt) => {
        wt.offset.x = (elapsed * 0.03) % 1;
        wt.offset.y = (elapsed * 0.018) % 1;
      });
      cohort.bands.forEach((b, i) => {
        b.rotation.y += safeDt * (0.02 + i * 0.004);
      });
      // Animate sparkling plaza fountain arcs
      fountainSystems.forEach((fs) => {
        const attr = fs.points.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < fs.phases.length; i++) {
          const t = (fs.phases[i] + elapsed * 0.85) % 1;
          const bx = fs.basePositions[i * 3];
          const bz = fs.basePositions[i * 3 + 2];
          attr.setXYZ(i, bx * (0.35 + t * 1.15), 0.14 + Math.sin(t * Math.PI) * fs.height, bz * (0.35 + t * 1.15));
        }
        attr.needsUpdate = true;
      });
    }
    airport.flyingPlanes.forEach((fp) => {
      if (!reducedMotion) fp.t = (fp.t + safeDt * fp.speed) % 1;
      fp.curve.getPointAt(fp.t, tmpP);
      fp.curve.getPointAt(Math.min(1, fp.t + 0.015), tmpN);
      fp.obj.position.copy(tmpP);
      fp.obj.up.set(0, 1, 0);
      fp.obj.lookAt(tmpN);
    });
  };

  return {
    group,
    hitMeshes,
    getTelemetryForRoute,
    getAirportInfo,
    updateState,
    tick,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
