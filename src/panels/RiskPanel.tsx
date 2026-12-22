import { AlertOctagon, ShieldAlert, ShieldCheck } from 'lucide-react';
import { Heatmap } from '../charts/Heatmap';
import { Lines } from '../charts/Lines';
import {
  ScapiaWorldDataset,
  formatIN,
  formatMonthLabel,
  formatMonthShort,
  getBlendedDpd30,
  getCityAt,
} from '../data';
import { TOKENS } from '../theme';
import { AsOfBadge, DataTableCard, EstBadge, PanelHeader, SectionCard } from './PanelPrimitives';

interface RiskPanelProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedCity: string | null;
  selectedTier: 1 | 2 | 3 | null;
  onSelectCity: (city: string | null) => void;
  onSelectTier: (tier: 1 | 2 | 3 | null) => void;
  onSelectMonth: (m: number) => void;
}

export function RiskPanel({
  data,
  monthIndex,
  selectedCity,
  selectedTier,
  onSelectCity,
  onSelectTier,
  onSelectMonth,
}: RiskPanelProps) {
  const blended = getBlendedDpd30(data, monthIndex);
  const t1 = data.riskMeta.dpd30ByTierPct.tier1.map((p) => p.value);
  const t2 = data.riskMeta.dpd30ByTierPct.tier2.map((p) => p.value);
  const t3 = data.riskMeta.dpd30ByTierPct.tier3.map((p) => p.value);
  const ratio = t1[monthIndex] > 0 ? t3[monthIndex] / t1[monthIndex] : 1;

  const citiesNow = getCityAt(data, monthIndex);
  const filteredCities = selectedTier
    ? citiesNow.filter((c) => c.tier === selectedTier)
    : selectedCity
      ? citiesNow.filter((c) => c.name === selectedCity)
      : citiesNow;
  const rankedCities = [...filteredCities].sort((a, b) => b.dpd30Pct - a.dpd30Pct);

  const cityObj = selectedCity ? data.cities.find((c) => c.name === selectedCity) ?? null : null;
  const headline = cityObj
    ? `${cityObj.name} carries ${cityObj.series.dpd30_pct[monthIndex].toFixed(2)}% 30+ DPD vs ${blended.toFixed(2)}% blended nationally.`
    : selectedTier
      ? `Tier ${selectedTier} cities run ${(selectedTier === 1 ? t1 : selectedTier === 2 ? t2 : t3)[monthIndex].toFixed(2)}% 30+ DPD in ${formatMonthLabel(data.series.months[monthIndex])}.`
      : `Blended 30+ DPD is ${blended.toFixed(2)}% in ${formatMonthLabel(data.series.months[monthIndex])}; Tier 3 runs ${ratio.toFixed(2)}× Tier 1.`;

  return (
    <div className="space-y-3.5" data-testid="panel-risk">
      <PanelHeader
        eyebrow="Risk and Underwriting Forge"
        headline={headline}
        summary={data.riskMeta.dpd30ByTierPct.note}
        badges={<AsOfBadge label={formatMonthLabel(data.series.months[monthIndex])} />}
      />

      {/* Tier selector cards with dual encoding (Icon + Height bar + Label) */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { tier: 1 as const, label: 'Tier 1', val: t1[monthIndex], icon: ShieldCheck, barH: '42%', color: TOKENS.peach, ink: TOKENS.ink },
          { tier: 2 as const, label: 'Tier 2', val: t2[monthIndex], icon: ShieldAlert, barH: '68%', color: TOKENS.tangerine, ink: TOKENS.orangeText },
          { tier: 3 as const, label: 'Tier 3', val: t3[monthIndex], icon: AlertOctagon, barH: '100%', color: TOKENS.bad, ink: TOKENS.bad },
        ].map((item) => {
          const Icon = item.icon;
          const active = selectedTier === item.tier;
          return (
            <button
              key={item.tier}
              type="button"
              onClick={() => onSelectTier(active ? null : item.tier)}
              className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                active
                  ? 'border-[#CE3E00] bg-[#FFD2B8]/30'
                  : 'border-[#121110]/12 bg-[#FFFFFF] hover:border-[#FA9052]'
              }`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#121110]">
                  <Icon className="h-3.5 w-3.5" style={{ color: item.ink }} aria-hidden="true" />
                  {item.label}
                </span>
                <div className="flex h-5 w-2 items-end overflow-hidden rounded-sm bg-[#121110]/10">
                  <div style={{ height: item.barH, backgroundColor: item.color }} className="w-full" />
                </div>
              </div>
              <div className="mt-1 font-mono-num text-[16px] font-semibold text-[#121110]">
                {item.val.toFixed(2)}%
              </div>
              <span className="text-[10px] text-[#121110]/60">30+ DPD</span>
            </button>
          );
        })}
      </div>

      <SectionCard
        title="Cumulative 90+ DPD by Origination Vintage"
        meta={<span>% by MOB</span>}
      >
        <Heatmap
          colLabels={['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12']}
          rows={data.riskMeta.cumulative90DpdByVintagePct.map((v) => ({
            label: v.vintage,
            values: v.mob1toN,
          }))}
          mode="risk"
          minVal={0.3}
          maxVal={1.95}
          formatCell={(v) => `${v.toFixed(2)}%`}
        />
      </SectionCard>

      <SectionCard
        title="30+ DPD by Tier Over Time"
        meta={<EstBadge title="Nov 2026 observed; earlier months linear estimate" />}
      >
        <Lines
          xLabels={data.series.months.map(formatMonthShort)}
          activeXIndex={monthIndex}
          onSelectX={onSelectMonth}
          height={215}
          yFormat={(v) => `${v.toFixed(2)}%`}
          series={[
            { id: 't1', label: 'Tier 1 metros', color: TOKENS.stone, values: t1 },
            { id: 't2', label: 'Tier 2 cities', color: TOKENS.tangerine, values: t2 },
            { id: 't3', label: 'Tier 3 towns', color: TOKENS.bad, values: t3 },
            ...(cityObj
              ? [
                  {
                    id: 'city',
                    label: cityObj.name,
                    color: TOKENS.orange,
                    values: cityObj.series.dpd30_pct,
                    dashed: true,
                  },
                ]
              : []),
          ]}
        />
      </SectionCard>

      <DataTableCard
        title="City 30+ DPD Ranking"
        filename="scapia-risk-cities.csv"
        rows={rankedCities}
        rowKey={(c) => c.code}
        activeKey={selectedCity ? rankedCities.find((c) => c.name === selectedCity)?.code ?? null : null}
        onRowClick={(c) => onSelectCity(selectedCity === c.name ? null : c.name)}
        columns={[
          {
            key: 'city',
            label: 'City',
            render: (c) => (
              <span className="inline-flex items-center gap-1.5 font-medium">
                {c.tier === 3 && <AlertOctagon className="h-3 w-3 text-[#D7263D]" aria-hidden="true" />}
                <span>{c.code}</span>
                <span className="text-[#121110]/70">{c.name}</span>
              </span>
            ),
            csvValue: (c) => `${c.code} ${c.name}`,
          },
          { key: 'tier', label: 'Tier', align: 'right', render: (c) => `T${c.tier}`, csvValue: (c) => c.tier },
          {
            key: 'cards',
            label: 'Active',
            align: 'right',
            render: (c) => formatIN(c.activeCards),
            csvValue: (c) => c.activeCards,
          },
          {
            key: 'dpd',
            label: '30+ DPD',
            align: 'right',
            render: (c) => (
              <span className="inline-flex items-center gap-1">
                <span className={c.dpd30Pct >= 3.5 ? 'font-semibold text-[#D7263D]' : 'font-semibold'}>
                  {c.dpd30Pct.toFixed(2)}%
                </span>
                {!c.observedFields.includes('dpd30Nov26') && <EstBadge />}
              </span>
            ),
            csvValue: (c) => c.dpd30Pct,
          },
        ]}
      />
    </div>
  );
}
