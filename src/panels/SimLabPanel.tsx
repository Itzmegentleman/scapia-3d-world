import { Lines } from '../charts/Lines';
import {
  ScapiaWorldDataset,
  formatCr,
  formatIN,
  formatInr,
  formatMonthLabel,
  getBestWhatIf,
  getCutoffCurve,
  getRewardCurve,
  getWhatIf,
} from '../data';
import { TOKENS } from '../theme';
import { AsOfBadge, DataTableCard, EstBadge, PanelHeader, SectionCard } from './PanelPrimitives';

interface SimLabPanelProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  rewardPct: number;
  cutoff: number;
  creditCostMult: number;
  onChangeReward: (v: number) => void;
  onChangeCutoff: (v: number) => void;
  onChangeCreditMult: (v: number) => void;
}

export function SimLabPanel({
  data,
  monthIndex,
  rewardPct,
  cutoff,
  creditCostMult,
  onChangeReward,
  onChangeCutoff,
  onChangeCreditMult,
}: SimLabPanelProps) {
  const sim = getWhatIf(data, monthIndex, rewardPct, cutoff, creditCostMult);
  const base = getWhatIf(data, monthIndex, 10, 700, 1);
  const best = getBestWhatIf(data, monthIndex, creditCostMult);
  const rewardCurve = getRewardCurve(data, monthIndex, cutoff, creditCostMult);
  const cutoffCurve = getCutoffCurve(data, monthIndex, rewardPct, creditCostMult);

  const deltaVsBase = sim.valueCreated12mCr - base.valueCreated12mCr;
  const rPeakIdx = rewardCurve.reduce((bi, pt, i, a) => (pt.valueCreated12mCr > a[bi].valueCreated12mCr ? i : bi), 0);
  const rCurrIdx = rewardCurve.findIndex((p) => Math.abs(p.rewardPct - rewardPct) < 0.05);
  const cPeakIdx = cutoffCurve.reduce((bi, pt, i, a) => (pt.valueCreated12mCr > a[bi].valueCreated12mCr ? i : bi), 0);
  const cCurrIdx = cutoffCurve.findIndex((p) => p.cutoff === cutoff);

  const headline = `At ${rewardPct.toFixed(1)}% / ${cutoff} (${creditCostMult.toFixed(2)}× credit loss), 12m value is ${formatCr(sim.valueCreated12mCr, 1)} vs ${formatCr(best.valueCreated12mCr, 1)} peak.`;

  return (
    <div className="space-y-3.5" data-testid="panel-lab">
      <PanelHeader
        eyebrow="Simulation Lab"
        headline={headline}
        summary="Exact simulation engine ported from the existing Control Tower. Core 3D tower renders solid current vs wireframe projected."
        badges={
          <>
            <AsOfBadge label={formatMonthLabel(data.series.months[monthIndex])} />
            <EstBadge title="Model projection" />
          </>
        }
      />

      <SectionCard
        title="Controls & Presets"
        meta={
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                onChangeReward(10);
                onChangeCutoff(700);
                onChangeCreditMult(1);
              }}
              className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold border transition ${
                rewardPct === 10 && cutoff === 700 && creditCostMult === 1
                  ? 'border-[#CE3E00] bg-[#CE3E00] text-[#FFFFFF]'
                  : 'border-[#121110]/20 bg-[#FAF8F6] text-[#121110]'
              }`}
            >
              Headline (10%, 700)
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeReward(6.5);
                onChangeCutoff(720);
              }}
              className={`rounded-md px-2 py-0.5 text-[10.5px] font-semibold border transition ${
                rewardPct === 6.5 && cutoff === 720
                  ? 'border-[#1F9D74] bg-[#1F9D74] text-[#FFFFFF]'
                  : 'border-[#121110]/20 bg-[#FAF8F6] text-[#121110]'
              }`}
            >
              Peak (6.5%, 720)
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <label className="block">
            <div className="flex justify-between text-[11.5px]">
              <span className="font-medium text-[#121110]">Reward rate</span>
              <span className="font-mono-num font-semibold text-[#A83200]">{rewardPct.toFixed(1)}%</span>
            </div>
            <input
              type="range"
              min={4}
              max={12}
              step={0.5}
              value={rewardPct}
              onChange={(e) => onChangeReward(Number(e.target.value))}
              className="editorial-slider mt-1.5"
            />
          </label>
          <label className="block">
            <div className="flex justify-between text-[11.5px]">
              <span className="font-medium text-[#121110]">Approval cutoff</span>
              <span className="font-mono-num font-semibold text-[#A83200]">{cutoff}</span>
            </div>
            <input
              type="range"
              min={640}
              max={760}
              step={10}
              value={cutoff}
              onChange={(e) => onChangeCutoff(Number(e.target.value))}
              className="editorial-slider mt-1.5"
            />
          </label>
          <label className="block">
            <div className="flex justify-between text-[11.5px]">
              <span className="font-medium text-[#121110]">Credit cost sens.</span>
              <span className="font-mono-num font-semibold text-[#A83200]">{creditCostMult.toFixed(2)}×</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={2}
              step={0.05}
              value={creditCostMult}
              onChange={(e) => onChangeCreditMult(Number(e.target.value))}
              className="editorial-slider mt-1.5"
            />
          </label>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg border border-[#121110]/12 bg-[#FAF8F6] p-2.5">
            <div className="text-[10.5px] text-[#121110]/65">12m Value</div>
            <div className="font-mono-num text-[15px] font-semibold text-[#121110]">{formatCr(sim.valueCreated12mCr, 1)}</div>
            <div className={`font-mono-num text-[10.5px] font-semibold ${deltaVsBase >= 0 ? 'text-[#1F9D74]' : 'text-[#D7263D]'}`}>
              {deltaVsBase >= 0 ? '+' : ''}{deltaVsBase.toFixed(1)} Cr
            </div>
          </div>
          <div className="rounded-lg border border-[#121110]/12 bg-[#FAF8F6] p-2.5">
            <div className="text-[10.5px] text-[#121110]/65">Contrib / card</div>
            <div className={`font-mono-num text-[15px] font-semibold ${sim.contribution >= 0 ? 'text-[#121110]' : 'text-[#D7263D]'}`}>
              {formatInr(sim.contribution, 1)}
            </div>
            <div className="font-mono-num text-[10.5px] text-[#121110]/60">Loss {formatInr(sim.creditLoss, 0)}</div>
          </div>
          <div className="rounded-lg border border-[#121110]/12 bg-[#FAF8F6] p-2.5">
            <div className="text-[10.5px] text-[#121110]/65">Payback</div>
            <div className="font-mono-num text-[15px] font-semibold text-[#121110]">
              {sim.paybackMonths > 100 ? '99+ mo' : `${sim.paybackMonths.toFixed(1)} mo`}
            </div>
            <div className="font-mono-num text-[10.5px] text-[#121110]/60">CAC {formatInr(sim.cac, 0)}</div>
          </div>
          <div className="rounded-lg border border-[#121110]/12 bg-[#FAF8F6] p-2.5">
            <div className="text-[10.5px] text-[#121110]/65">New cards (12m)</div>
            <div className="font-mono-num text-[15px] font-semibold text-[#121110]">
              {formatIN(sim.newCards12m)}
            </div>
            <div className="font-mono-num text-[10.5px] text-[#121110]/60">Spend {formatInr(sim.spend, 0)}</div>
          </div>
        </div>
      </SectionCard>

      <SectionCard title={`12m Value vs Reward Rate (Cutoff ${cutoff})`}>
        <Lines
          xLabels={rewardCurve.map((p) => `${p.rewardPct.toFixed(1)}%`)}
          height={185}
          yFormat={(v) => `₹${v.toFixed(0)} Cr`}
          onSelectX={(i) => onChangeReward(rewardCurve[i].rewardPct)}
          peakDot={{ seriesId: 'val', xIndex: rPeakIdx, label: `Peak ${rewardCurve[rPeakIdx].rewardPct.toFixed(1)}%`, color: TOKENS.good }}
          currentDot={rCurrIdx >= 0 ? { seriesId: 'val', xIndex: rCurrIdx, label: `Now`, color: TOKENS.orange } : undefined}
          series={[{ id: 'val', label: '12m Value', color: TOKENS.orange, values: rewardCurve.map((p) => p.valueCreated12mCr), area: true }]}
        />
      </SectionCard>

      <SectionCard title={`12m Value vs Approval Cutoff (${rewardPct.toFixed(1)}% Reward)`}>
        <Lines
          xLabels={cutoffCurve.map((p) => String(p.cutoff))}
          height={185}
          yFormat={(v) => `₹${v.toFixed(0)} Cr`}
          onSelectX={(i) => onChangeCutoff(cutoffCurve[i].cutoff)}
          peakDot={{ seriesId: 'cv', xIndex: cPeakIdx, label: `Peak ${cutoffCurve[cPeakIdx].cutoff}`, color: TOKENS.good }}
          currentDot={cCurrIdx >= 0 ? { seriesId: 'cv', xIndex: cCurrIdx, label: `Now`, color: TOKENS.orange } : undefined}
          series={[{ id: 'cv', label: '12m Value', color: TOKENS.tangerine, values: cutoffCurve.map((p) => p.valueCreated12mCr), area: true }]}
        />
      </SectionCard>

      <DataTableCard
        title="Observed Benchmark Scenarios (Nov 2026)"
        filename="scapia-simulation-scenarios.csv"
        rows={data.rewardModel.observedScenarios}
        rowKey={(s) => `${s.rate}-${s.cutoff}`}
        onRowClick={(s) => {
          onChangeReward(s.rate);
          onChangeCutoff(s.cutoff);
        }}
        columns={[
          { key: 'rate', label: 'Rate', render: (s) => `${s.rate}%`, csvValue: (s) => s.rate },
          { key: 'cutoff', label: 'Cutoff', align: 'right', render: (s) => s.cutoff, csvValue: (s) => s.cutoff },
          { key: 'val', label: '12m Value', align: 'right', render: (s) => formatCr(s.valueCr, 1), csvValue: (s) => s.valueCr },
          { key: 'contrib', label: 'Contrib', align: 'right', render: (s) => formatInr(s.contribPerCard, 1), csvValue: (s) => s.contribPerCard },
          { key: 'pb', label: 'Payback', align: 'right', render: (s) => `${s.paybackMonths.toFixed(1)} mo`, csvValue: (s) => s.paybackMonths },
        ]}
      />
    </div>
  );
}
