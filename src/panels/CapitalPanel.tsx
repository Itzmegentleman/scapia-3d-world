import { Building2, TrendingDown } from 'lucide-react';
import { HorizontalBars } from '../charts/HorizontalBars';
import { Lines } from '../charts/Lines';
import { StackedArea } from '../charts/StackedArea';
import {
  ScapiaWorldDataset,
  formatCr,
  formatMonthLabel,
  formatMonthShort,
} from '../data';
import { TOKENS } from '../theme';
import { AsOfBadge, DataTableCard, PanelHeader, SectionCard } from './PanelPrimitives';

interface CapitalPanelProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  selectedBank: string | null;
  onSelectBank: (bank: string | null) => void;
  onSelectMonth: (m: number) => void;
}

export function CapitalPanel({
  data,
  monthIndex,
  selectedBank,
  onSelectBank,
  onSelectMonth,
}: CapitalPanelProps) {
  const pnl = data.monthly_pnl[monthIndex];
  const mix = data.partner_network_mix[monthIndex];
  const totalCostCr =
    pnl.reward_cost_cr +
    pnl.credit_loss_cr +
    pnl.cost_to_serve_cr +
    pnl.marketing_cr +
    pnl.people_cr +
    pnl.tech_other_cr;

  const bankShares = [
    { name: 'Federal Bank', share: mix.federal_bank * 100, color: TOKENS.orange },
    { name: 'BOBCARD', share: mix.bobcard * 100, color: TOKENS.tangerine },
    { name: 'Axis Bank', share: mix.axis_bank * 100, color: TOKENS.stone },
  ];

  const headline = selectedBank
    ? `${selectedBank} accounts for ${(bankShares.find((b) => b.name === selectedBank)?.share ?? 0).toFixed(0)}% of issuance in ${formatMonthLabel(mix.month)}.`
    : `${formatCr(pnl.cash_cr, 1)} cash supports ${pnl.runway_months.toFixed(1)} months runway; ${formatMonthLabel(pnl.month)} net result is ${formatCr(pnl.net_result_cr, 1)}.`;

  return (
    <div className="space-y-3.5" data-testid="panel-capital">
      <PanelHeader
        eyebrow="Capital and Bank Partners"
        headline={headline}
        summary={`Equity raised: ${formatCr(data.partnersCapital.equityRaisedCr, 1)}. Snapshot as of ${data.partnersCapital.asOf}: ${formatCr(data.partnersCapital.cashCr, 1)} cash, ${data.partnersCapital.runwayMonths.toFixed(1)} mo runway.`}
        badges={<AsOfBadge label={formatMonthLabel(pnl.month)} />}
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3">
          <div className="text-[10.5px] text-[#121110]/65">Revenue</div>
          <div className="mt-0.5 font-mono-num text-[15px] font-semibold text-[#121110]">
            {formatCr(pnl.revenue_cr, 1)}
          </div>
        </div>
        <div className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3">
          <div className="text-[10.5px] text-[#121110]/65">Total Cost</div>
          <div className="mt-0.5 font-mono-num text-[15px] font-semibold text-[#A83200]">
            {formatCr(totalCostCr, 1)}
          </div>
        </div>
        <div className="rounded-xl border border-[#D7263D]/35 bg-[#FFFFFF] p-3">
          <div className="flex items-center gap-1 text-[10.5px] text-[#121110]/65">
            {pnl.net_result_cr < 0 && <TrendingDown className="h-3 w-3 text-[#D7263D]" aria-hidden="true" />}
            <span>Net Result</span>
          </div>
          <div
            className={`mt-0.5 font-mono-num text-[15px] font-semibold ${
              pnl.net_result_cr < 0 ? 'text-[#D7263D]' : 'text-[#1F9D74]'
            }`}
          >
            {formatCr(pnl.net_result_cr, 1)}
          </div>
        </div>
        <div className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3">
          <div className="text-[10.5px] text-[#121110]/65">Cash Runway</div>
          <div className="mt-0.5 font-mono-num text-[15px] font-semibold text-[#1F9D74]">
            {pnl.runway_months.toFixed(1)} mo
          </div>
        </div>
      </div>

      <SectionCard
        title="Bank Partner Issuance Share"
        meta={<span>Click bank to filter</span>}
      >
        <HorizontalBars
          items={bankShares.map((b) => ({
            id: b.name,
            label: b.name,
            value: b.share,
            formattedValue: `${b.share.toFixed(0)}%`,
            color: b.color,
            active: selectedBank === b.name,
          }))}
          onSelect={(bank) => onSelectBank(selectedBank === bank ? null : bank)}
        />
        <div className="mt-3">
          <StackedArea
            months={data.series.months}
            activeMonthIndex={monthIndex}
            onSelectMonth={onSelectMonth}
            height={175}
            series={[
              { name: 'Federal Bank', color: TOKENS.orange, values: data.partner_network_mix.map((p) => p.federal_bank) },
              { name: 'BOBCARD', color: TOKENS.tangerine, values: data.partner_network_mix.map((p) => p.bobcard) },
              { name: 'Axis Bank', color: TOKENS.stone, values: data.partner_network_mix.map((p) => p.axis_bank) },
            ]}
          />
        </div>
      </SectionCard>

      <SectionCard title="Revenue, Total Cost & Net Result (₹ Cr)" meta={<span>Losses shown plainly</span>}>
        <Lines
          xLabels={data.series.months.map(formatMonthShort)}
          activeXIndex={monthIndex}
          onSelectX={onSelectMonth}
          height={215}
          yFormat={(v) => `₹${v.toFixed(0)} Cr`}
          zeroLine
          series={[
            {
              id: 'rev',
              label: 'Revenue',
              color: TOKENS.orange,
              values: data.monthly_pnl.map((p) => p.revenue_cr),
              area: true,
            },
            {
              id: 'cost',
              label: 'Total Cost',
              color: TOKENS.tangerine,
              values: data.monthly_pnl.map(
                (p) => p.reward_cost_cr + p.credit_loss_cr + p.cost_to_serve_cr + p.marketing_cr + p.people_cr + p.tech_other_cr
              ),
            },
            {
              id: 'net',
              label: 'Net Result',
              color: TOKENS.bad,
              values: data.monthly_pnl.map((p) => p.net_result_cr),
              dashed: true,
            },
          ]}
        />
      </SectionCard>

      <DataTableCard
        title="Monthly P&L & Cash Runway"
        filename="scapia-capital-pnl.csv"
        rows={data.monthly_pnl.map((p, idx) => ({ ...p, idx }))}
        rowKey={(p) => p.month}
        activeKey={pnl.month}
        onRowClick={(p) => onSelectMonth(p.idx)}
        meta={<Building2 className="h-3.5 w-3.5 text-[#121110]/55" aria-hidden="true" />}
        columns={[
          { key: 'month', label: 'Month', render: (p) => formatMonthShort(p.month), csvValue: (p) => p.month },
          { key: 'rev', label: 'Rev (Cr)', align: 'right', render: (p) => formatCr(p.revenue_cr, 1), csvValue: (p) => p.revenue_cr },
          {
            key: 'net',
            label: 'Net (Cr)',
            align: 'right',
            render: (p) => (
              <span className={p.net_result_cr < 0 ? 'font-semibold text-[#D7263D]' : 'font-semibold text-[#1F9D74]'}>
                {formatCr(p.net_result_cr, 1)}
              </span>
            ),
            csvValue: (p) => p.net_result_cr,
          },
          { key: 'cash', label: 'Cash (Cr)', align: 'right', render: (p) => formatCr(p.cash_cr, 1), csvValue: (p) => p.cash_cr },
          { key: 'rw', label: 'Runway', align: 'right', render: (p) => `${p.runway_months.toFixed(1)} mo`, csvValue: (p) => p.runway_months },
        ]}
      />
    </div>
  );
}
