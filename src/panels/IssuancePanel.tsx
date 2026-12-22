import { HorizontalBars } from '../charts/HorizontalBars';
import { StackedArea } from '../charts/StackedArea';
import {
  ScapiaWorldDataset,
  formatIN,
  formatMonthLabel,
  getCityAt,
} from '../data';
import { TOKENS } from '../theme';
import { AsOfBadge, DataTableCard, EstBadge, PanelHeader, SectionCard } from './PanelPrimitives';

interface IssuancePanelProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedCity: string | null;
  onSelectCity: (city: string | null) => void;
  onSelectMonth: (m: number) => void;
}

export function IssuancePanel({
  data,
  monthIndex,
  selectedCity,
  onSelectCity,
  onSelectMonth,
}: IssuancePanelProps) {
  const citiesNow = getCityAt(data, monthIndex);
  const top8 = [...citiesNow].sort((a, b) => b.newCards - a.newCards).slice(0, 8);
  const activeSum = citiesNow.reduce((s, c) => s + c.activeCards, 0);
  const newCardsNat = data.series.new_cards[monthIndex];
  const tierNow = data.tier_share_by_month[monthIndex];
  const nonMetroPct = ((tierNow['2'] ?? 0) + (tierNow['3'] ?? 0)) * 100;
  const selectedObj = selectedCity ? citiesNow.find((c) => c.name === selectedCity) ?? null : null;

  const headline = selectedObj
    ? `${selectedObj.name} (${selectedObj.code}) added ${formatIN(selectedObj.newCards)} new cards in ${formatMonthLabel(data.series.months[monthIndex])} (${formatIN(selectedObj.activeCards)} active).`
    : `${formatIN(activeSum)} active cards in ${formatMonthLabel(data.series.months[monthIndex])}; Tier 2 & 3 represent ${nonMetroPct.toFixed(0)}% of issuance.`;

  const catEntries = Object.entries(data.partnersCapital.merchantCategoryPctDec26).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-3.5" data-testid="panel-issuance">
      <PanelHeader
        eyebrow="Issuance and Spend District"
        headline={headline}
        summary={`${formatIN(newCardsNat)} new cards issued in ${formatMonthLabel(data.series.months[monthIndex])}. Dec 2026 city active cards reconcile to exact 10,18,933.`}
        badges={<AsOfBadge label={formatMonthLabel(data.series.months[monthIndex])} />}
      />

      <SectionCard
        title="New Cards by City (Top 8)"
        meta={<span>Click bar to filter</span>}
      >
        <HorizontalBars
          items={top8.map((c) => ({
            id: c.name,
            label: `${c.code} · ${c.name} (T${c.tier})`,
            value: c.newCards,
            formattedValue: formatIN(c.newCards),
            color: c.tier === 1 ? TOKENS.orange : c.tier === 2 ? TOKENS.tangerine : TOKENS.peach,
            active: selectedCity === c.name,
          }))}
          onSelect={(city) => onSelectCity(selectedCity === city ? null : city)}
        />
      </SectionCard>

      <SectionCard title="Tier Share Over Time" meta={<span>24 months</span>}>
        <StackedArea
          months={data.series.months}
          activeMonthIndex={monthIndex}
          onSelectMonth={onSelectMonth}
          height={200}
          series={[
            { name: 'Tier 1', color: TOKENS.orange, values: data.tier_share_by_month.map((t) => t['1'] ?? 0) },
            { name: 'Tier 2', color: TOKENS.tangerine, values: data.tier_share_by_month.map((t) => t['2'] ?? 0) },
            { name: 'Tier 3', color: TOKENS.peach, values: data.tier_share_by_month.map((t) => t['3'] ?? 0) },
          ]}
        />
      </SectionCard>

      <SectionCard
        title="Merchant Category Mix"
        meta={
          <>
            <AsOfBadge label="Dec 2026" />
            <EstBadge title={data.partnersCapital.merchantCategoryNote} />
          </>
        }
      >
        <HorizontalBars
          items={catEntries.map(([label, pct], i) => ({
            id: label,
            label,
            value: pct,
            formattedValue: `${pct}%`,
            color: i < 2 ? TOKENS.orange : i < 5 ? TOKENS.tangerine : TOKENS.stone,
          }))}
        />
        <p className="mt-2 text-[11px] text-[#121110]/60">{data.partnersCapital.merchantCategoryNote}</p>
      </SectionCard>

      <DataTableCard
        title="All 27 Cities — Active & New Cards"
        filename="scapia-cities-issuance.csv"
        rows={[...citiesNow].sort((a, b) => b.activeCards - a.activeCards)}
        rowKey={(c) => c.code}
        activeKey={selectedCity ? citiesNow.find((c) => c.name === selectedCity)?.code ?? null : null}
        onRowClick={(c) => onSelectCity(selectedCity === c.name ? null : c.name)}
        columns={[
          {
            key: 'city',
            label: 'City',
            render: (c) => (
              <span className="font-medium">
                {c.code} · {c.name}
              </span>
            ),
            csvValue: (c) => `${c.code} ${c.name}`,
          },
          { key: 'tier', label: 'Tier', align: 'right', render: (c) => `T${c.tier}`, csvValue: (c) => c.tier },
          {
            key: 'active',
            label: 'Active Cards',
            align: 'right',
            render: (c) => (
              <span className="inline-flex items-center gap-1">
                {formatIN(c.activeCards)}
                {!c.observedFields.includes('activeCardsDec26') && <EstBadge />}
              </span>
            ),
            csvValue: (c) => c.activeCards,
          },
          {
            key: 'new',
            label: 'New / mo',
            align: 'right',
            render: (c) => (
              <span className="inline-flex items-center gap-1">
                {formatIN(c.newCards)}
                {!c.observedFields.includes('newCardsJan25') && <EstBadge />}
              </span>
            ),
            csvValue: (c) => c.newCards,
          },
        ]}
      />
    </div>
  );
}
