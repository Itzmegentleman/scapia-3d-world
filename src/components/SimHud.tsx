import { Pause, Play } from 'lucide-react';
import {
  ScapiaWorldDataset,
  formatMonthLabel,
} from '../data';
import { LayoutMode } from '../data/types';

interface SimHudProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  rewardPct: number;
  cutoff: number;
  creditCostMult: number;
  isPlaying: boolean;
  layoutMode: LayoutMode;
  panelOpen: boolean;
  onChangeMonth: (m: number) => void;
  onTogglePlay: () => void;
  onChangeReward: (v: number) => void;
  onChangeCutoff: (v: number) => void;
  onChangeCreditMult: (v: number) => void;
}

export function SimHud({
  data,
  monthIndex,
  isPlaying,
  layoutMode,
  panelOpen,
  onChangeMonth,
  onTogglePlay,
}: SimHudProps) {
  const isInterpolated = data.nationalMonthly[monthIndex]?.source === 'interpolated';

  const leftAreaClass =
    panelOpen && layoutMode === 'split'
      ? 'md:right-[45%]'
      : panelOpen && layoutMode === 'focus-data'
        ? 'md:right-[62%]'
        : 'right-0';

  return (
    <div
      className={`pointer-events-none absolute right-0 bottom-2.5 left-0 z-20 flex flex-col items-center gap-2 px-3 ${leftAreaClass}`}
    >
      {/* Month Timeline (Jan 2025 – Dec 2026) — Simulation Lab overlay removed per request (full lab stays in Simulation lab tab) */}
      <div
        className="pointer-events-auto flex h-9 w-full max-w-[520px] items-center gap-2.5 rounded-xl border border-[#FFFFFF]/14 bg-[#121110]/92 px-3 text-[#FFFFFF] shadow-xl backdrop-blur-md"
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

        <span className="flex min-w-[78px] shrink-0 items-center gap-1 font-mono-num text-[11px] font-semibold text-[#FFFFFF]">
          {formatMonthLabel(data.series.months[monthIndex])}
          {isInterpolated && <span className="text-[9px] font-semibold text-[#FA9052]">est.</span>}
        </span>

        <input
          type="range"
          aria-label="Timeline month from Jan 2025 to Dec 2026"
          min={0}
          max={data.series.months.length - 1}
          step={1}
          value={monthIndex}
          onChange={(e) => onChangeMonth(Number(e.target.value))}
          className="editorial-slider is-dark flex-1"
        />

        <span className="hidden sm:inline shrink-0 font-mono-num text-[10px] text-[#B9B4AE]">
          {monthIndex + 1}/24
        </span>
      </div>
    </div>
  );
}
