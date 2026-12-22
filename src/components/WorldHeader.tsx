import { Columns2, Play, Square } from 'lucide-react';
import {
  ScapiaWorldDataset,
  formatIN,
  formatMonthLabel,
  getBlendedDpd30,
  getWhatIf,
} from '../data';
import { LayoutMode } from '../data/types';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';

interface WorldHeaderProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedCity: string | null;
  rewardPct: number;
  cutoff: number;
  creditCostMult: number;
  layoutMode: LayoutMode;
  tourActive: boolean;
  tourProgress: number;
  fps: number | null;
  onChangeLayoutMode: (mode: LayoutMode) => void;
  onToggleTour: () => void;
  onGoHome: () => void;
}

export function WorldHeader({
  data,
  monthIndex,
  selectedCity,
  rewardPct,
  cutoff,
  creditCostMult,
  layoutMode,
  tourActive,
  tourProgress,
  onChangeLayoutMode,
  onToggleTour,
  onGoHome,
}: WorldHeaderProps) {
  const cityObj = selectedCity ? data.cities.find((c) => c.name === selectedCity) ?? null : null;
  const activeCardsRaw = cityObj ? cityObj.series.active_cards[monthIndex] : data.series.active_cards[monthIndex];
  const spendCrRaw = cityObj ? cityObj.series.spend_cr[monthIndex] : data.series.monthly_card_spend_cr[monthIndex];
  const sim = getWhatIf(data, monthIndex, rewardPct, cutoff, creditCostMult);
  const isSimulated = Math.abs(rewardPct - 10) > 0.05 || cutoff !== 700 || Math.abs(creditCostMult - 1) > 0.01;
  const contribRaw = isSimulated && !cityObj
    ? sim.contribution
    : cityObj
      ? cityObj.series.contribution_per_active_inr[monthIndex]
      : data.series.unit_economics_per_active_card[monthIndex].contribution;
  const dpdRaw = cityObj ? cityObj.series.dpd30_pct[monthIndex] : getBlendedDpd30(data, monthIndex);

  const animActive = useAnimatedNumber(activeCardsRaw, 300);
  const animSpend = useAnimatedNumber(spendCrRaw, 300);
  const animContrib = useAnimatedNumber(contribRaw, 300);
  const animDpd = useAnimatedNumber(dpdRaw, 300);

  return (
    <header className="relative z-40 h-14 w-full shrink-0 border-b border-[#FFFFFF]/12 bg-[#000000] text-[#FFFFFF]">
      {tourActive && (
        <div
          className="absolute top-0 left-0 h-[2.5px] bg-[#CE3E00] transition-[width] duration-150"
          style={{ width: `${Math.min(100, Math.max(0, tourProgress * 100))}%` }}
          aria-label="Demo tour progress"
        />
      )}

      <div className="flex h-full w-full items-center justify-between gap-3 px-4 sm:px-5">
        {/* Brand */}
        <button
          type="button"
          onClick={onGoHome}
          className="flex shrink-0 items-center gap-2.5 text-left"
          aria-label="Back to Scapia 3D World overview"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#CE3E00] text-[#FFFFFF]">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="M16.5 6.8C15.2 5.7 13.4 5.2 11.4 5.4C8.9 5.7 7.3 7.1 7.3 8.9C7.3 10.9 9.1 11.7 12.2 12.3C15.4 12.9 17.2 13.9 17.2 16.2C17.2 18.4 15.1 20 11.9 20C9.5 20 7.6 19.2 6.3 17.9"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <span className="flex flex-col gap-0.5 leading-tight">
            <span className="font-display text-[14.5px] font-semibold tracking-tight text-[#FFFFFF] whitespace-nowrap">
              Scapia 3D World
            </span>
            <span className="mt-0.5 text-[10px] text-[#B9B4AE] whitespace-nowrap hidden sm:inline">
              Designed by Manoj Kumar G
            </span>
          </span>
        </button>

        {/* Live KPI Ticker */}
        <div
          className="hidden xl:flex items-center gap-4 border-x border-[#FFFFFF]/12 px-4 text-[12px]"
          data-testid="header-kpi-ticker"
        >
          <span className="text-[#B9B4AE] whitespace-nowrap">
            {cityObj ? cityObj.name : 'Book'} · {formatMonthLabel(data.series.months[monthIndex])}
          </span>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[#B9B4AE]">Active</span>
            <span className="font-mono-num font-semibold text-[#FFFFFF]">{formatIN(Math.round(animActive))}</span>
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[#B9B4AE]">Spend</span>
            <span className="font-mono-num font-semibold text-[#FFFFFF]">₹{animSpend.toFixed(1)} Cr</span>
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[#B9B4AE]">Contrib</span>
            <span className={`font-mono-num font-semibold ${animContrib >= 130 ? 'text-[#1F9D74]' : animContrib >= 95 ? 'text-[#FA9052]' : 'text-[#D7263D]'}`}>
              ₹{Math.round(animContrib)}
            </span>
          </div>
          <div className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="text-[#B9B4AE]">30+ DPD</span>
            <span className={`font-mono-num font-semibold ${animDpd >= 3.2 ? 'text-[#D7263D]' : 'text-[#FFD2B8]'}`}>
              {animDpd.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Right Controls: Split toggle + Demo Tour (FPS & Analytics removed per request) */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onChangeLayoutMode(layoutMode === 'split' ? 'stage-only' : 'split')}
            data-testid="layout-split"
            title={layoutMode === 'split' ? 'Switch to 3D World full view' : 'Open Split analytics view'}
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition ${
              layoutMode === 'split'
                ? 'border-[#CE3E00] bg-[#CE3E00] text-[#FFFFFF]'
                : 'border-[#FFFFFF]/20 bg-[#121110] text-[#FFFFFF] hover:border-[#FA9052]'
            }`}
          >
            <Columns2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Split</span>
          </button>

          <button
            type="button"
            onClick={onToggleTour}
            data-testid="demo-tour-btn"
            className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-semibold whitespace-nowrap transition ${
              tourActive
                ? 'border-[#CE3E00] bg-[#CE3E00] text-[#FFFFFF]'
                : 'border-[#FFFFFF]/20 bg-[#121110] text-[#FFFFFF] hover:border-[#FA9052]'
            }`}
          >
            {tourActive ? <Square className="h-3 w-3 fill-current" /> : <Play className="h-3 w-3 fill-current" />}
            <span>{tourActive ? 'Stop Tour' : 'Demo Tour'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
