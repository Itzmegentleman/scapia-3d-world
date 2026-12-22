import { Heatmap } from '../charts/Heatmap';
import { Lines } from '../charts/Lines';
import { ScapiaWorldDataset } from '../data';
import { TOKENS } from '../theme';
import { AsOfBadge, DataTableCard, PanelHeader, SectionCard } from './PanelPrimitives';

interface CohortPanelProps {
  data: ScapiaWorldDataset;
}

export function CohortPanel({ data }: CohortPanelProps) {
  const firstRamp = data.spend_ramp[0];
  const m1Pct = Math.round((firstRamp?.spend_per_card_vs_mature_by_month_on_book[0] ?? 0.43) * 100);
  const m12Pct = Math.round((firstRamp?.spend_per_card_vs_mature_by_month_on_book[11] ?? 0.96) * 100);
  const m12Ret = data.cohortsMeta.cohorts[0]?.m0toN[12] ?? 60;

  const rampLines = [
    { idx: 0, color: TOKENS.orange },
    { idx: 3, color: TOKENS.tangerine },
    { idx: 5, color: TOKENS.good },
  ].filter((item) => data.spend_ramp[item.idx]);

  return (
    <div className="space-y-3.5" data-testid="panel-cohort">
      <PanelHeader
        eyebrow="Cohort Retention Helix"
        headline={`New cardholders ramp from ${m1Pct}% of mature spend in Month 1 to ${m12Pct}% by Month 12, while 2025-Q1 retains ${m12Ret}% of M0 spend index.`}
        summary="Two distinct metrics are shown below: Spend Retention Index (M0 = 100) measures how a cohort holds its own baseline, while Spend Ramp tracks spend relative to mature cards."
        badges={<AsOfBadge label="2025-Q1 to 2026-Q3" />}
      />

      <SectionCard
        title="Metric 1 — Spend Retention Index (M0 = 100)"
        meta={<span>7 vintages · national</span>}
      >
        <Heatmap
          colLabels={['M0', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12']}
          rows={data.cohortsMeta.cohorts.map((c) => ({
            label: c.vintage,
            values: c.m0toN,
          }))}
          mode="retention"
          minVal={58}
          maxVal={106}
          formatCell={(v) => `${v}%`}
        />
      </SectionCard>

      <SectionCard
        title="Metric 2 — Spend Ramp vs Mature Cardholder"
        meta={<span>% of mature card spend</span>}
      >
        <Lines
          xLabels={['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7', 'M8', 'M9', 'M10', 'M11', 'M12']}
          height={215}
          yFormat={(v) => `${Math.round(v * 100)}%`}
          series={rampLines.map(({ idx, color }) => ({
            id: data.spend_ramp[idx].cohort,
            label: `${data.spend_ramp[idx].cohort} cohort`,
            color,
            values: data.spend_ramp[idx].spend_per_card_vs_mature_by_month_on_book,
          }))}
        />
        <p className="mt-2 text-[11px] text-[#121110]/65">{data.cohortsMeta.spendRampNote}</p>
      </SectionCard>

      <DataTableCard
        title="Retention Matrix (M0 = 100)"
        filename="scapia-cohort-retention.csv"
        rows={data.cohortsMeta.cohorts}
        rowKey={(c) => c.vintage}
        columns={[
          { key: 'vintage', label: 'Vintage', render: (c) => c.vintage, csvValue: (c) => c.vintage },
          { key: 'obs', label: 'Months Obs.', align: 'right', render: (c) => c.m0toN.length, csvValue: (c) => c.m0toN.length },
          { key: 'm1', label: 'M1', align: 'right', render: (c) => `${c.m0toN[1] ?? '—'}%`, csvValue: (c) => c.m0toN[1] ?? null },
          { key: 'm3', label: 'M3', align: 'right', render: (c) => `${c.m0toN[3] ?? '—'}%`, csvValue: (c) => c.m0toN[3] ?? null },
          { key: 'm6', label: 'M6', align: 'right', render: (c) => `${c.m0toN[6] ?? '—'}%`, csvValue: (c) => c.m0toN[6] ?? null },
          { key: 'm12', label: 'M12', align: 'right', render: (c) => `${c.m0toN[12] ?? '—'}%`, csvValue: (c) => c.m0toN[12] ?? null },
        ]}
      />
    </div>
  );
}
