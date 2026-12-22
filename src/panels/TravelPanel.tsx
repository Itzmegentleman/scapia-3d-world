import { Plane } from 'lucide-react';
import { HorizontalBars } from '../charts/HorizontalBars';
import { Lines } from '../charts/Lines';
import {
  ScapiaWorldDataset,
  formatIN,
  formatInr,
  formatMonthLabel,
  formatMonthShort,
  getRouteAt,
} from '../data';
import { TOKENS } from '../theme';
import { AsOfBadge, DataTableCard, EstBadge, PanelHeader, SectionCard } from './PanelPrimitives';

interface TravelPanelProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedRouteIndex: number | null;
  selectedCity: string | null;
  onSelectRoute: (idx: number | null, label?: string) => void;
  onSelectMonth: (m: number) => void;
}

export function TravelPanel({
  data,
  monthIndex,
  selectedRouteIndex,
  selectedCity,
  onSelectRoute,
  onSelectMonth,
}: TravelPanelProps) {
  const routes = getRouteAt(data, monthIndex);
  const totalBookings = routes.reduce((s, r) => s + r.bookings, 0);
  const intlBookings = routes.filter((r) => r.kind === 'international').reduce((s, r) => s + r.bookings, 0);
  const domBookings = totalBookings - intlBookings;
  const intlPct = totalBookings > 0 ? (intlBookings / totalBookings) * 100 : 0;

  const filtered = selectedCity
    ? routes.filter((r) => r.origin === selectedCity || r.destination === selectedCity)
    : routes;
  const ranked = (filtered.length > 0 ? filtered : routes)
    .slice()
    .sort((a, b) => b.bookings - a.bookings);

  const activeRoute = selectedRouteIndex !== null ? routes[selectedRouteIndex] ?? null : null;
  const travelFeeNow = data.series.unit_economics_per_active_card[monthIndex].booking;

  const headline = activeRoute
    ? `${activeRoute.originCode} → ${activeRoute.destCode} (${activeRoute.destination}) carried ${formatIN(activeRoute.bookings)} bookings at ${formatInr(activeRoute.avgFareInr)} avg fare.`
    : `${formatIN(totalBookings)} monthly flight bookings across all ${routes.length} corridors (${intlPct.toFixed(1)}% international) in ${formatMonthLabel(data.series.months[monthIndex])}.`;

  const intlSeries = data.series.months.map((_, m) =>
    data.routes.filter((r) => r.kind === 'international').reduce((s, r) => s + r.monthly_bookings[m], 0)
  );
  const domSeries = data.series.months.map((_, m) =>
    data.routes.filter((r) => r.kind === 'domestic').reduce((s, r) => s + r.monthly_bookings[m], 0)
  );

  return (
    <div className="space-y-3.5" data-testid="panel-travel">
      <PanelHeader
        eyebrow="Travel and Flight Corridors"
        headline={headline}
        summary="Note: Jan 2025 baseline is 4,962 total monthly flight bookings across all corridors (3,077 international + 1,885 domestic), not international flights only."
        badges={<AsOfBadge label={formatMonthLabel(data.series.months[monthIndex])} />}
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3">
          <div className="text-[10.5px] font-medium text-[#121110]/65">Flight bookings</div>
          <div className="mt-0.5 font-mono-num text-[17px] font-semibold text-[#121110]">
            {formatIN(totalBookings)}
          </div>
        </div>
        <div className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3">
          <div className="text-[10.5px] font-medium text-[#121110]/65">Intl / Domestic</div>
          <div className="mt-0.5 font-mono-num text-[14px] font-semibold text-[#A83200]">
            {formatIN(intlBookings)} / {formatIN(domBookings)}
          </div>
        </div>
        <div className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3">
          <div className="text-[10.5px] font-medium text-[#121110]/65">Travel fee / card</div>
          <div className="mt-0.5 font-mono-num text-[17px] font-semibold text-[#121110]">
            {formatInr(travelFeeNow)}
          </div>
        </div>
        <div className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3">
          <div className="text-[10.5px] font-medium text-[#121110]/65">Take rate</div>
          <div className="mt-0.5 font-mono-num text-[17px] font-semibold text-[#1F9D74]">
            {data.corridorsMeta.marketplaceTakeRatePct.toFixed(1)}%
          </div>
        </div>
      </div>

      <SectionCard
        title={`Corridor Ranking (${ranked.length} of ${routes.length})`}
        meta={<span>Click row to filter</span>}
      >
        <div className="max-h-[250px] overflow-y-auto panel-scroll pr-1">
          <HorizontalBars
            items={ranked.map((r) => ({
              id: String(r.index),
              label: `${r.originCode} → ${r.destCode} · ${r.destination}`,
              value: r.bookings,
              formattedValue: `${formatIN(r.bookings)} · ${formatInr(r.avgFareInr)}`,
              color: r.kind === 'international' ? TOKENS.orange : TOKENS.tangerine,
              active: selectedRouteIndex === r.index,
            }))}
            onSelect={(id) => {
              const idx = Number(id);
              const rt = routes[idx];
              if (selectedRouteIndex === idx) onSelectRoute(null);
              else onSelectRoute(idx, rt ? `${rt.originCode} → ${rt.destCode}` : undefined);
            }}
          />
        </div>
      </SectionCard>

      <SectionCard title="International vs Domestic Bookings" meta={<span>Monthly flight bookings</span>}>
        <Lines
          xLabels={data.series.months.map(formatMonthShort)}
          activeXIndex={monthIndex}
          onSelectX={onSelectMonth}
          height={210}
          yFormat={(v) => formatIN(v)}
          series={[
            { id: 'intl', label: 'International', color: TOKENS.orange, values: intlSeries, area: true },
            { id: 'dom', label: 'Domestic', color: TOKENS.tangerine, values: domSeries },
          ]}
        />
      </SectionCard>

      <DataTableCard
        title="19 Travel Corridors"
        filename="scapia-travel-corridors.csv"
        rows={ranked}
        rowKey={(r) => String(r.index)}
        activeKey={selectedRouteIndex !== null ? String(selectedRouteIndex) : null}
        onRowClick={(r) =>
          onSelectRoute(
            selectedRouteIndex === r.index ? null : r.index,
            `${r.originCode} → ${r.destCode}`
          )
        }
        columns={[
          {
            key: 'route',
            label: 'Corridor',
            render: (r) => (
              <span className="inline-flex items-center gap-1.5 font-medium">
                <Plane className="h-3 w-3 text-[#A83200]" aria-hidden="true" />
                {r.originCode} → {r.destCode}
              </span>
            ),
            csvValue: (r) => `${r.origin} -> ${r.destination}`,
          },
          {
            key: 'kind',
            label: 'Type',
            render: (r) => (r.kind === 'international' ? 'Intl' : 'Dom'),
            csvValue: (r) => r.kind,
          },
          {
            key: 'bookings',
            label: 'Bookings',
            align: 'right',
            render: (r) => formatIN(r.bookings),
            csvValue: (r) => r.bookings,
          },
          {
            key: 'fare',
            label: 'Avg Fare',
            align: 'right',
            render: (r) => (
              <span className="inline-flex items-center gap-1">
                {formatInr(r.avgFareInr)}
                {r.fareEstimated && <EstBadge title="Restored from existing Control Tower repo" />}
              </span>
            ),
            csvValue: (r) => r.avgFareInr,
          },
        ]}
      />
    </div>
  );
}
