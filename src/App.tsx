import { useEffect, useState } from 'react';
import { ArrowLeft, X } from 'lucide-react';
import { EcosystemOverlayCards } from './components/EcosystemOverlayCards';
import { SimHud } from './components/SimHud';
import { TelemetryHud } from './components/TelemetryHud';
import { WorldHeader } from './components/WorldHeader';
import { WorldNav } from './components/WorldNav';
import {
  AirportSelection,
  FlightTelemetry,
  ScapiaWorldDataset,
  ZoneId,
  loadScapiaWorldData,
} from './data';
import { CapitalPanel } from './panels/CapitalPanel';
import { CohortPanel } from './panels/CohortPanel';
import { CorePanel } from './panels/CorePanel';
import { IssuancePanel } from './panels/IssuancePanel';
import { OverviewPanel } from './panels/OverviewPanel';
import { RiskPanel } from './panels/RiskPanel';
import { SimLabPanel } from './panels/SimLabPanel';
import { TravelPanel } from './panels/TravelPanel';
import { parseViewFromHash, useWorldStore } from './store/worldStore';
import { EcosystemStage } from './world/EcosystemStage';
import { IndiaTwinStage } from './world/IndiaTwinStage';

const TOUR_ZONES: ZoneId[] = ['core', 'travel', 'retain', 'risk', 'capital', 'acquire'];
const TOUR_STEP_MS = 5000;

export default function App() {
  const [dataset, setDataset] = useState<ScapiaWorldDataset | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [flightTelemetry, setFlightTelemetry] = useState<FlightTelemetry | null>(null);
  const [airportInfo, setAirportInfo] = useState<AirportSelection | null>(null);

  const store = useWorldStore();

  useEffect(() => {
    let alive = true;
    loadScapiaWorldData()
      .then((data) => {
        if (alive) setDataset(data);
      })
      .catch((err) => {
        if (alive) setLoadError(err instanceof Error ? err.message : 'Failed to load dataset');
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onHash = () => {
      const view = parseViewFromHash(window.location.hash);
      store.setView(view, { syncHash: false });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [store]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') {
        if (flightTelemetry || airportInfo) {
          setFlightTelemetry(null);
          setAirportInfo(null);
        } else if (store.filter) {
          store.clearFilter();
        } else if (store.activeView !== 'overview') {
          store.backToWorld();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [store, flightTelemetry, airportInfo]);

  useEffect(() => {
    if (!store.isPlaying || !dataset) return;
    const id = window.setInterval(() => {
      store.setMonthIndex((store.monthIndex + 1) % dataset.series.months.length);
    }, 650);
    return () => window.clearInterval(id);
  }, [store.isPlaying, store.monthIndex, dataset, store]);

  useEffect(() => {
    if (!store.tourActive || !dataset) {
      store.setTourProgress(0);
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const totalMs = TOUR_ZONES.length * TOUR_STEP_MS;
    const start = performance.now();
    let lastIdx = -1;

    const applyIdx = (idx: number) => {
      const zone = TOUR_ZONES[idx % TOUR_ZONES.length];
      store.focusZone(zone);
      useWorldStore.setState({ tourActive: true });
    };
    applyIdx(0);
    lastIdx = 0;

    if (reduced) return;
    const timer = window.setInterval(() => {
      const elapsed = (performance.now() - start) % totalMs;
      useWorldStore.setState({ tourProgress: elapsed / totalMs });
      const idx = Math.floor(elapsed / TOUR_STEP_MS) % TOUR_ZONES.length;
      if (idx !== lastIdx) {
        lastIdx = idx;
        applyIdx(idx);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [store.tourActive, dataset]);

  if (loadError) {
    return (
      <div className="flex h-screen w-screen flex-col items-center justify-center bg-[#000000] p-6 text-[#FFFFFF]">
        <p className="text-[14px] font-semibold text-[#D7263D]">Failed to load Scapia 3D World data</p>
        <p className="mt-1 text-[12px] text-[#B9B4AE]">{loadError}</p>
      </div>
    );
  }

  if (!dataset) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[#000000] text-[14px] text-[#FFFFFF]">
        Loading Scapia 3D Intelligence Platform…
      </div>
    );
  }

  const showPanel = store.panelOpen && store.layoutMode !== 'stage-only';
  const panelWidthClass =
    store.layoutMode === 'focus-data' ? 'md:w-[62%]' : 'md:w-[45%]';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#000000] text-[#121110]">
      <WorldHeader
        data={dataset}
        monthIndex={store.monthIndex}
        selectedCity={store.selectedCity}
        rewardPct={store.rewardPct}
        cutoff={store.cutoff}
        creditCostMult={store.creditCostMult}
        layoutMode={store.layoutMode}
        tourActive={store.tourActive}
        tourProgress={store.tourProgress}
        fps={store.webglAvailable ? store.fps : null}
        onChangeLayoutMode={store.setLayoutMode}
        onToggleTour={store.toggleTour}
        onGoHome={() => {
          setFlightTelemetry(null);
          setAirportInfo(null);
          store.backToWorld();
        }}
      />

      <WorldNav
        activeView={store.activeView}
        onSelectView={(v) => {
          setFlightTelemetry(null);
          setAirportInfo(null);
          store.setView(v);
        }}
      />

      <main className="relative flex-1 min-h-0 w-full overflow-hidden">
        {/* Unified 3D Geospatial Stage: Earth Globe OR High-Detail India Digital Twin */}
        <div className="absolute inset-0 z-0">
          {store.webglAvailable ? (
            store.activeView === 'india' ? (
              <IndiaTwinStage
                data={dataset}
                monthIndex={store.monthIndex}
                selectedCity={store.selectedCity}
                selectedRouteIndex={store.selectedRouteIndex}
                layoutMode={store.layoutMode}
                panelOpen={store.panelOpen}
                onSelectCity={store.setCity}
                onSelectRoute={store.setRouteIndex}
                onSelectAirport={setAirportInfo}
                onSelectFlight={setFlightTelemetry}
                onFpsUpdate={store.setFps}
                onWebglUnavailable={() => store.setWebglAvailable(false)}
              />
            ) : (
              <EcosystemStage
                data={dataset}
                activeView={store.activeView}
                monthIndex={store.monthIndex}
                selectedCity={store.selectedCity}
                selectedRouteIndex={store.selectedRouteIndex}
                selectedBank={store.selectedBank}
                selectedTier={store.selectedTier}
                layoutMode={store.layoutMode}
                panelOpen={store.panelOpen}
                rewardPct={store.rewardPct}
                cutoff={store.cutoff}
                creditCostMult={store.creditCostMult}
                onSelectView={(v) => store.setView(v)}
                onSelectCity={store.setCity}
                onSelectRoute={store.setRouteIndex}
                onSelectBank={store.setBank}
                onSelectAirport={setAirportInfo}
                onSelectFlight={setFlightTelemetry}
                onFpsUpdate={store.setFps}
                onWebglUnavailable={() => store.setWebglAvailable(false)}
              />
            )
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-[#121110] p-6 text-center text-[#FFFFFF]">
              <div className="max-w-sm rounded-xl border border-[#FFFFFF]/15 bg-[#000000] p-5">
                <h2 className="font-display text-[16px] font-semibold">2D Analytics Mode</h2>
                <p className="mt-1.5 text-[12px] text-[#B9B4AE]">
                  WebGL is unavailable in this environment. Explore every zone, chart, simulation control, and CSV download in the panel.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Fixed Screen-Space Telemetry Overlays matching exact master reference positions */}
        <EcosystemOverlayCards
          data={dataset}
          monthIndex={store.monthIndex}
          rewardPct={store.rewardPct}
          cutoff={store.cutoff}
          creditCostMult={store.creditCostMult}
          visible={store.webglAvailable && store.activeView === 'overview' && store.layoutMode === 'stage-only'}
          onSelectView={(v) => store.setView(v)}
        />

        {/* Back to World button */}
        {store.activeView !== 'overview' && store.webglAvailable && (
          <button
            type="button"
            onClick={() => {
              setFlightTelemetry(null);
              setAirportInfo(null);
              store.backToWorld();
            }}
            data-testid="back-to-world-btn"
            className="absolute top-3 left-3 z-20 inline-flex h-8 items-center gap-1.5 rounded-full border border-[#FFFFFF]/20 bg-[#121110]/90 px-3 text-[11.5px] font-semibold text-[#FFFFFF] shadow-lg backdrop-blur-md transition hover:border-[#CE3E00]"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-[#FA9052]" aria-hidden="true" />
            <span>Back to world</span>
          </button>
        )}

        {/* Interactive Flight Telemetry & Airport Digital Twin Cards */}
        {store.webglAvailable && (
          <TelemetryHud
            flight={flightTelemetry}
            airport={airportInfo}
            onCloseFlight={() => {
              setFlightTelemetry(null);
              store.setRouteIndex(null);
            }}
            onCloseAirport={() => setAirportInfo(null)}
          />
        )}

        {/* Bottom Simulation Lab HUD + Month Timeline */}
        <SimHud
          data={dataset}
          monthIndex={store.monthIndex}
          rewardPct={store.rewardPct}
          cutoff={store.cutoff}
          creditCostMult={store.creditCostMult}
          isPlaying={store.isPlaying}
          layoutMode={store.layoutMode}
          panelOpen={store.panelOpen}
          onChangeMonth={store.setMonthIndex}
          onTogglePlay={store.togglePlaying}
          onChangeReward={store.setRewardPct}
          onChangeCutoff={store.setCutoff}
          onChangeCreditMult={store.setCreditCostMult}
        />

        {/* Right Analytics Panel (45% width on desktop, bottom sheet under 768px) */}
        {showPanel && (
          <aside
            aria-label="Analytics panel"
            data-testid="analytics-panel"
            className={`analytics-panel-sheet absolute top-0 right-0 bottom-0 z-30 flex flex-col border-l border-[#121110]/14 bg-[#FAF8F6] shadow-2xl transition-[width] duration-300 ${panelWidthClass}`}
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#121110]/12 bg-[#FAF8F6] px-4 py-2">
              <div className="flex min-w-0 items-center gap-2">
                {store.activeView !== 'overview' && (
                  <button
                    type="button"
                    onClick={() => {
                      setFlightTelemetry(null);
                      setAirportInfo(null);
                      store.backToWorld();
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[#121110]/16 bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-semibold text-[#121110] hover:border-[#CE3E00] hover:text-[#A83200]"
                  >
                    <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    <span>World</span>
                  </button>
                )}

                {store.filter && (
                  <button
                    type="button"
                    onClick={() => {
                      setFlightTelemetry(null);
                      store.clearFilter();
                    }}
                    data-testid="filter-chip"
                    className="inline-flex items-center gap-1 rounded-full border border-[#CE3E00] bg-[#FFD2B8]/45 px-2.5 py-0.5 text-[11px] font-semibold text-[#A83200]"
                    title="Remove filter"
                  >
                    <span>{store.filter.label}</span>
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>

              <span className="truncate text-[10.5px] font-medium text-[#121110]/60">
                Scapia 3D World
              </span>
            </div>

            <div className="panel-scroll flex-1 min-h-0 overflow-y-auto p-4">
              {store.activeView === 'overview' && (
                <OverviewPanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  webglAvailable={store.webglAvailable}
                  onSelectZone={(z) => store.focusZone(z)}
                  onOpenIndiaMap={() => store.setView('india')}
                />
              )}
              {store.activeView === 'economics' && (
                <CorePanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  selectedCity={store.selectedCity}
                  onSelectMonth={store.setMonthIndex}
                />
              )}
              {store.activeView === 'travel' && (
                <TravelPanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  selectedRouteIndex={store.selectedRouteIndex}
                  selectedCity={store.selectedCity}
                  onSelectRoute={store.setRouteIndex}
                  onSelectMonth={store.setMonthIndex}
                />
              )}
              {store.activeView === 'cohort' && <CohortPanel data={dataset} />}
              {store.activeView === 'risk' && (
                <RiskPanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  selectedCity={store.selectedCity}
                  selectedTier={store.selectedTier}
                  onSelectCity={store.setCity}
                  onSelectTier={store.setTier}
                  onSelectMonth={store.setMonthIndex}
                />
              )}
              {store.activeView === 'issuance' && (
                <IssuancePanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  selectedCity={store.selectedCity}
                  onSelectCity={store.setCity}
                  onSelectMonth={store.setMonthIndex}
                />
              )}
              {store.activeView === 'capital' && (
                <CapitalPanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  selectedBank={store.selectedBank}
                  onSelectBank={store.setBank}
                  onSelectMonth={store.setMonthIndex}
                />
              )}
              {store.activeView === 'lab' && (
                <SimLabPanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  rewardPct={store.rewardPct}
                  cutoff={store.cutoff}
                  creditCostMult={store.creditCostMult}
                  onChangeReward={store.setRewardPct}
                  onChangeCutoff={store.setCutoff}
                  onChangeCreditMult={store.setCreditCostMult}
                />
              )}
              {store.activeView === 'india' && (
                <IssuancePanel
                  data={dataset}
                  monthIndex={store.monthIndex}
                  selectedCity={store.selectedCity}
                  onSelectCity={store.setCity}
                  onSelectMonth={store.setMonthIndex}
                />
              )}
            </div>

            <footer className="shrink-0 border-t border-[#121110]/12 bg-[#FAF8F6] px-4 py-2 text-[10.5px] text-[#121110]/65">
              <div className="flex flex-wrap items-center justify-end gap-1">
                <span>Designed by Manoj Kumar G</span>
              </div>
            </footer>
          </aside>
        )}
      </main>
    </div>
  );
}
