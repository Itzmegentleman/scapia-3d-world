import { create } from 'zustand';
import { CameraViewMode, EntityFilter, LayoutMode, ViewId, ZoneId } from '../data/types';

export interface TopTabConfig {
  id: ViewId;
  label: string;
  shortLabel: string;
  zone: ZoneId | null;
}

export const TOP_TABS: TopTabConfig[] = [
  { id: 'overview', label: 'World overview', shortLabel: 'Overview', zone: null },
  { id: 'travel', label: 'Travel and flights', shortLabel: 'Travel', zone: 'travel' },
  { id: 'economics', label: 'Unit economics', shortLabel: 'Economics', zone: 'core' },
  { id: 'risk', label: 'Risk', shortLabel: 'Risk', zone: 'risk' },
  { id: 'cohort', label: 'Cohort retention', shortLabel: 'Cohorts', zone: 'retain' },
  { id: 'issuance', label: 'Issuance and spend', shortLabel: 'Issuance', zone: 'acquire' },
  { id: 'capital', label: 'Capital', shortLabel: 'Capital', zone: 'capital' },
  { id: 'lab', label: 'Simulation lab', shortLabel: 'Sim lab', zone: 'core' },
  { id: 'india', label: 'India map', shortLabel: 'India map', zone: null },
];

export const ZONE_TO_VIEW: Record<ZoneId, ViewId> = {
  core: 'economics',
  travel: 'travel',
  retain: 'cohort',
  risk: 'risk',
  capital: 'capital',
  acquire: 'issuance',
};

export const VIEW_TO_ZONE: Partial<Record<ViewId, ZoneId>> = {
  economics: 'core',
  travel: 'travel',
  cohort: 'retain',
  risk: 'risk',
  capital: 'capital',
  issuance: 'acquire',
  lab: 'core',
};

export const VALID_VIEWS = new Set<ViewId>(TOP_TABS.map((t) => t.id));

export function parseViewFromHash(hash: string): ViewId {
  const cleaned = hash.replace(/^#\/?/, '').trim().toLowerCase();
  if (VALID_VIEWS.has(cleaned as ViewId)) return cleaned as ViewId;
  // Support zone-id shortcuts like #core, #retain, #acquire
  if (cleaned === 'core') return 'economics';
  if (cleaned === 'retain') return 'cohort';
  if (cleaned === 'acquire') return 'issuance';
  return 'overview';
}

interface WorldStoreState {
  activeView: ViewId;
  activeZone: ZoneId | null;
  hoveredZone: ZoneId | null;
  filter: EntityFilter | null;
  selectedCity: string | null;
  selectedRouteIndex: number | null;
  selectedBank: string | null;
  selectedTier: 1 | 2 | 3 | null;
  monthIndex: number;
  layoutMode: LayoutMode;
  cameraView: CameraViewMode;
  rewardPct: number;
  cutoff: number;
  creditCostMult: number;
  isPlaying: boolean;
  tourActive: boolean;
  tourProgress: number;
  panelOpen: boolean;
  fps: number | null;
  showFps: boolean;
  webglAvailable: boolean;

  setView: (view: ViewId, options?: { syncHash?: boolean; openPanel?: boolean }) => void;
  focusZone: (zone: ZoneId | null, options?: { syncHash?: boolean }) => void;
  backToWorld: () => void;
  setHoveredZone: (zone: ZoneId | null) => void;
  setCity: (city: string | null) => void;
  setRouteIndex: (idx: number | null, routeLabel?: string) => void;
  setBank: (bank: string | null) => void;
  setTier: (tier: 1 | 2 | 3 | null) => void;
  clearFilter: () => void;
  setMonthIndex: (m: number) => void;
  setLayoutMode: (mode: LayoutMode) => void;
  setCameraView: (mode: CameraViewMode) => void;
  setRewardPct: (v: number) => void;
  setCutoff: (v: number) => void;
  setCreditCostMult: (v: number) => void;
  setIsPlaying: (v: boolean) => void;
  togglePlaying: () => void;
  setTourActive: (v: boolean) => void;
  toggleTour: () => void;
  setTourProgress: (v: number) => void;
  setPanelOpen: (v: boolean) => void;
  setFps: (fps: number | null) => void;
  setWebglAvailable: (available: boolean) => void;
}

function writeHash(view: ViewId): void {
  if (typeof window === 'undefined') return;
  const target = `#${view}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

export const useWorldStore = create<WorldStoreState>((set) => ({
  activeView: typeof window !== 'undefined' ? parseViewFromHash(window.location.hash) : 'overview',
  activeZone:
    typeof window !== 'undefined'
      ? VIEW_TO_ZONE[parseViewFromHash(window.location.hash)] ?? null
      : null,
  hoveredZone: null,
  filter: null,
  selectedCity: null,
  selectedRouteIndex: null,
  selectedBank: null,
  selectedTier: null,
  monthIndex: 23, // Dec 2026 default
  layoutMode: 'split',
  cameraView: 'auto',
  rewardPct: 10,
  cutoff: 700,
  creditCostMult: 1,
  isPlaying: false,
  tourActive: false,
  tourProgress: 0,
  panelOpen: true,
  fps: null,
  showFps: true,
  webglAvailable: true,

  setView: (view, options) => {
    if (options?.syncHash !== false) writeHash(view);
    const zone = VIEW_TO_ZONE[view] ?? null;
    set((prev) => ({
      activeView: view,
      activeZone: zone,
      panelOpen: options?.openPanel ?? true,
      layoutMode: prev.layoutMode === 'stage-only' && options?.openPanel !== false ? 'split' : prev.layoutMode,
      tourActive: false,
    }));
  },

  focusZone: (zone, options) => {
    if (!zone) {
      if (options?.syncHash !== false) writeHash('overview');
      set({ activeView: 'overview', activeZone: null, tourActive: false });
      return;
    }
    const view = ZONE_TO_VIEW[zone];
    if (options?.syncHash !== false) writeHash(view);
    set((prev) => ({
      activeView: view,
      activeZone: zone,
      panelOpen: true,
      layoutMode: prev.layoutMode === 'stage-only' ? 'split' : prev.layoutMode,
      tourActive: false,
    }));
  },

  backToWorld: () => {
    writeHash('overview');
    set({
      activeView: 'overview',
      activeZone: null,
      filter: null,
      selectedCity: null,
      selectedRouteIndex: null,
      selectedBank: null,
      selectedTier: null,
      tourActive: false,
    });
  },

  setHoveredZone: (hoveredZone) => set({ hoveredZone }),

  setCity: (city) =>
    set({
      selectedCity: city,
      selectedRouteIndex: city ? null : null,
      selectedBank: null,
      selectedTier: null,
      filter: city ? { kind: 'city', value: city, label: city } : null,
    }),

  setRouteIndex: (idx, routeLabel) =>
    set({
      selectedRouteIndex: idx,
      selectedCity: idx !== null ? null : null,
      selectedBank: null,
      selectedTier: null,
      filter:
        idx !== null && routeLabel
          ? { kind: 'route', value: String(idx), label: routeLabel }
          : null,
    }),

  setBank: (bank) =>
    set({
      selectedBank: bank,
      selectedCity: null,
      selectedRouteIndex: null,
      selectedTier: null,
      filter: bank ? { kind: 'bank', value: bank, label: bank } : null,
    }),

  setTier: (tier) =>
    set({
      selectedTier: tier,
      selectedCity: null,
      selectedRouteIndex: null,
      selectedBank: null,
      filter: tier ? { kind: 'tier', value: String(tier), label: `Tier ${tier}` } : null,
    }),

  clearFilter: () =>
    set({
      filter: null,
      selectedCity: null,
      selectedRouteIndex: null,
      selectedBank: null,
      selectedTier: null,
    }),

  setMonthIndex: (monthIndex) => set({ monthIndex: Math.max(0, Math.min(23, monthIndex)) }),
  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setCameraView: (cameraView) => set({ cameraView }),
  setRewardPct: (rewardPct) => set({ rewardPct }),
  setCutoff: (cutoff) => set({ cutoff }),
  setCreditCostMult: (creditCostMult) => set({ creditCostMult }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),
  togglePlaying: () => set((s) => ({ isPlaying: !s.isPlaying, tourActive: false })),
  setTourActive: (tourActive) => set({ tourActive }),
  toggleTour: () => set((s) => ({ tourActive: !s.tourActive, isPlaying: false })),
  setTourProgress: (tourProgress) => set({ tourProgress }),
  setPanelOpen: (panelOpen) => set({ panelOpen }),
  setFps: (fps) => set({ fps }),
  setWebglAvailable: (webglAvailable) => set({ webglAvailable }),
}));
