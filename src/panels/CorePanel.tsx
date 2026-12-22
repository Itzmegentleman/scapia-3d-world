import { AlertTriangle, TrendingDown, TrendingUp } from 'lucide-react';
import { Lines } from '../charts/Lines';
import { Sparkline } from '../charts/Sparkline';
import { Waterfall } from '../charts/Waterfall';
import {
  ScapiaWorldDataset,
  VitalSign,
  formatCr,
  formatIN,
  formatInr,
  formatMonthLabel,
  formatMonthShort,
  getUnitEconomics,
  getVitalSigns,
} from '../data';
import { TOKENS } from '../theme';
import { AsOfBadge, DataTableCard, EstBadge, PanelHeader, SectionCard } from './PanelPrimitives';

interface CorePanelProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedCity: string | null;
  onSelectMonth: (m: number) => void;
}

function formatVital(v: VitalSign): string {
  switch (v.format) {
    case 'count':
      return formatIN(v.value);
    case 'cr':
      return formatCr(v.value, 1);
    case 'inr':
      return formatInr(v.value, 0);
    case 'pct':
      return `${v.value.toFixed(2)}%`;
    case 'months':
      return `${v.value.toFixed(1)} mo`;
  }
}

export function CorePanel({ data, monthIndex, selectedCity, onSelectMonth }: CorePanelProps) {
  const unit = getUnitEconomics(data, monthIndex);
  const vitals = getVitalSigns(data, monthIndex, selectedCity);
  const monthMeta = data.nationalMonthly[monthIndex];
  const isInterpolated = monthMeta?.source === 'interpolated';
  const rewardSharePct = unit.revenue > 0 ? (unit.reward / unit.revenue) * 100 : 0;
  const monthLabel = formatMonthLabel(data.series.months[monthIndex]);

  const headline = selectedCity
    ? `${selectedCity} active cards & contribution snapshot for ${monthLabel} — national margin is ${formatInr(unit.contribution)}/card.`
    : `Each active card generates ${formatInr(unit.contribution)} monthly contribution in ${monthLabel}, with rewards consuming ${rewardSharePct.toFixed(0)}% of ${formatInr(unit.revenue)} revenue.`;

  const tableRows = data.series.months.map((m, idx) => {
    const u = data.series.unit_economics_per_active_card[idx];
    const nm = data.nationalMonthly[idx];
    return {
      month: m,
      idx,
      source: nm?.source ?? 'interpolated',
      revenue: u.revenue,
      reward: u.reward,
      creditLoss: u.credit_loss,
      serve: u.serve,
      contrib: u.contribution,
    };
  });

  return (
    <div className="space-y-3.5" data-testid="panel-core">
      <PanelHeader
        eyebrow="Unit Economics Core"
        headline={headline}
        summary={`Nov 2026 baseline reconciles exactly: ₹433 − ₹190 − ₹37 − ₹58 = ₹148 per active card.`}
        badges={
          <>
            <AsOfBadge label={monthLabel} />
            {isInterpolated && <EstBadge title="Interpolated between recorded anchor months" />}
          </>
        }
      />

      {/* 6 KPI Cards with Sparkline + MoM Change */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
        {vitals.map((v) => {
          const isPositive = v.deltaPct >= 0;
          const isGood = v.goodDirection === 'up' ? isPositive : !isPositive;
          const isRiskMetric = v.id === 'dpd30';
          return (
            <div
              key={v.id}
              className="flex flex-col justify-between rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3"
            >
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[11px] font-medium text-[#121110]/70">
                    {v.label}
                  </span>
                  {v.isEstimated && <EstBadge />}
                </div>
                <div className="mt-1 flex items-center gap-1.5 font-mono-num text-[17px] leading-tight font-semibold text-[#121110] tabular-nums">
                  {isRiskMetric && <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#D7263D]" aria-hidden="true" />}
                  <span>{formatVital(v)}</span>
                </div>
                <div
                  className={`mt-0.5 inline-flex items-center gap-1 font-mono-num text-[10.5px] font-semibold tabular-nums ${
                    isGood ? 'text-[#1F9D74]' : 'text-[#D7263D]'
                  }`}
                >
                  {isPositive ? (
                    <TrendingUp className="h-3 w-3" aria-hidden="true" />
                  ) : (
                    <TrendingDown className="h-3 w-3" aria-hidden="true" />
                  )}
                  <span>
                    {isPositive ? '+' : ''}
                    {v.deltaPct.toFixed(1)}% MoM
                  </span>
                </div>
              </div>
              <div className="mt-1.5">
                <Sparkline
                  values={v.sparkline}
                  color={isRiskMetric ? TOKENS.bad : TOKENS.orange}
                  height={26}
                />
              </div>
            </div>
          );
        })}
      </div>

      <SectionCard
        title={`Margin Waterfall (${monthLabel})`}
        meta={<span>Per active card (₹)</span>}
      >
        <Waterfall unit={unit} height={225} />
      </SectionCard>

      <SectionCard
        title="Revenue vs Reward Cost & Contribution"
        meta={<span>Click chart to move month</span>}
      >
        <Lines
          xLabels={data.series.months.map(formatMonthShort)}
          activeXIndex={monthIndex}
          onSelectX={onSelectMonth}
          height={215}
          yFormat={(v) => `₹${Math.round(v)}`}
          series={[
            {
              id: 'rev',
              label: 'Revenue / card',
              color: TOKENS.orange,
              values: data.series.unit_economics_per_active_card.map((u) => u.revenue),
            },
            {
              id: 'rew',
              label: 'Reward cost',
              color: TOKENS.tangerine,
              values: data.series.unit_economics_per_active_card.map((u) => u.reward),
              dashed: true,
            },
            {
              id: 'contrib',
              label: 'Contribution',
              color: TOKENS.good,
              values: data.series.unit_economics_per_active_card.map((u) => u.contribution),
              area: true,
            },
          ]}
        />
      </SectionCard>

      <DataTableCard
        title="Monthly Unit Economics"
        filename="scapia-unit-economics.csv"
        rows={tableRows}
        rowKey={(r) => r.month}
        activeKey={data.series.months[monthIndex]}
        onRowClick={(r) => onSelectMonth(r.idx)}
        columns={[
          {
            key: 'month',
            label: 'Month',
            render: (r) => (
              <span className="inline-flex items-center gap-1.5">
                {formatMonthShort(r.month)}
                {r.source === 'interpolated' && <EstBadge />}
              </span>
            ),
            csvValue: (r) => r.month,
          },
          { key: 'rev', label: 'Rev', align: 'right', render: (r) => formatInr(r.revenue), csvValue: (r) => r.revenue },
          { key: 'rew', label: 'Rewards', align: 'right', render: (r) => `−${formatInr(r.reward)}`, csvValue: (r) => -r.reward },
          { key: 'loss', label: 'Credit Loss', align: 'right', render: (r) => `−${formatInr(r.creditLoss)}`, csvValue: (r) => -r.creditLoss },
          { key: 'serve', label: 'Serve', align: 'right', render: (r) => `−${formatInr(r.serve)}`, csvValue: (r) => -r.serve },
          {
            key: 'contrib',
            label: 'Contrib',
            align: 'right',
            render: (r) => <span className="font-semibold text-[#1F9D74]">{formatInr(r.contrib)}</span>,
            csvValue: (r) => r.contrib,
          },
        ]}
      />
    </div>
  );
}
