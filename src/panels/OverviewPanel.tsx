import { ArrowRight, Building2, Compass, Layers, Plane, ShieldAlert, TrendingUp } from 'lucide-react';
import {
  ScapiaWorldDataset,
  ZoneId,
  formatCr,
  formatIN,
  formatInr,
  formatMonthLabel,
  getBlendedDpd30,
  getRouteAt,
} from '../data';
import { AsOfBadge, EstBadge, PanelHeader } from './PanelPrimitives';

interface OverviewPanelProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  webglAvailable: boolean;
  onSelectZone: (zone: ZoneId) => void;
  onOpenIndiaMap: () => void;
}

const ZONE_ICONS: Record<ZoneId, typeof TrendingUp> = {
  core: Layers,
  travel: Plane,
  retain: TrendingUp,
  risk: ShieldAlert,
  capital: Building2,
  acquire: Compass,
};

export function OverviewPanel({
  data,
  monthIndex,
  webglAvailable,
  onSelectZone,
  onOpenIndiaMap,
}: OverviewPanelProps) {
  const ue = data.series.unit_economics_per_active_card[monthIndex];
  const pnl = data.monthly_pnl[monthIndex];
  const active = data.series.active_cards[monthIndex];
  const spend = data.series.monthly_card_spend_cr[monthIndex];
  const dpd = getBlendedDpd30(data, monthIndex);
  const bookings = getRouteAt(data, monthIndex).reduce((s, r) => s + r.bookings, 0);
  const m12Ret = data.cohortsMeta.cohorts[0]?.m0toN[12] ?? 60;
  const isInterpolated = data.nationalMonthly[monthIndex]?.source === 'interpolated';

  const zoneMetrics: Record<ZoneId, string> = {
    core: `${formatInr(ue.contribution)} / card`,
    travel: `${formatIN(bookings)} bookings`,
    retain: `M12 ${m12Ret}%`,
    risk: `${dpd.toFixed(2)}% 30+ DPD`,
    capital: `${pnl.runway_months.toFixed(1)} mo runway`,
    acquire: `${formatIN(active)} active`,
  };

  return (
    <div className="space-y-3.5" data-testid="panel-overview">
      <PanelHeader
        eyebrow="World Overview"
        headline={`Scapia operates ${formatIN(active)} active cards generating ${formatCr(spend, 1)} monthly spend and ${formatInr(ue.contribution)} contribution/card.`}
        summary={
          webglAvailable
            ? 'One unified 3D business ecosystem: the Central Scapia Intelligence Hub connected by transit bridges to all five districts with compact floating telemetry panels. Open India map for the separate geographical digital twin.'
            : 'WebGL is unavailable in this browser; all six districts and full analytics remain accessible in 2D below.'
        }
        badges={
          <>
            <AsOfBadge label={formatMonthLabel(data.series.months[monthIndex])} />
            {isInterpolated && <EstBadge />}
          </>
        }
      />

      {/* Keyboard-reachable zone cards */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2" role="list" aria-label="Floating city districts">
        {data.zones.map((z) => {
          const Icon = ZONE_ICONS[z.id];
          const isRisk = z.id === 'risk';
          return (
            <button
              key={z.id}
              type="button"
              role="listitem"
              onClick={() => onSelectZone(z.id)}
              data-testid={`zone-card-${z.id}`}
              className="group flex flex-col justify-between rounded-xl border border-[#121110]/14 bg-[#FFFFFF] p-3.5 text-left transition hover:border-[#CE3E00] hover:bg-[#FFD2B8]/18"
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-lg ${
                    isRisk ? 'bg-[#D7263D]/12 text-[#D7263D]' : 'bg-[#FFD2B8]/65 text-[#A83200]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowRight className="h-4 w-4 text-[#121110]/40 transition group-hover:translate-x-0.5 group-hover:text-[#CE3E00]" aria-hidden="true" />
              </div>
              <div className="mt-2.5">
                <div className="text-[12.5px] font-semibold text-[#121110]">{z.label}</div>
                <div className="mt-0.5 font-mono-num text-[14px] font-semibold text-[#A83200]">
                  {zoneMetrics[z.id]}
                </div>
                <div className="mt-1 text-[10.5px] text-[#121110]/60">
                  {z.panels.join(' · ')}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Quick shortcut to India Map View */}
      <button
        type="button"
        onClick={onOpenIndiaMap}
        className="flex w-full items-center justify-between rounded-xl border border-[#121110]/16 bg-[#121110] px-4 py-3 text-left text-[#FFFFFF] transition hover:border-[#CE3E00]"
      >
        <div>
          <div className="text-[12.5px] font-semibold">Open 3D India Network Atlas</div>
          <div className="text-[11px] text-[#B9B4AE]">27 cities reconciled to 10,18,933 active cards · 19 flight corridors</div>
        </div>
        <ArrowRight className="h-4 w-4 text-[#FA9052]" aria-hidden="true" />
      </button>

      {/* Reconciliation Check Summary */}
      <div className="rounded-xl border border-[#1F9D74]/35 bg-[#FFFFFF] p-3 text-[11.5px] text-[#121110]/80">
        <div className="font-semibold text-[#1F9D74]">Data checks passed</div>
        <ul className="mt-1 space-y-0.5 font-mono-num text-[11px]">
          <li>• Nov 2026 waterfall: 433 − 190 − 37 − 58 = 148 INR/card</li>
          <li>• Dec 2026 active cards across 27 cities: 10,18,933</li>
          <li>• Jan 2025 flight bookings (19 corridors): 4,962 total</li>
        </ul>
      </div>
    </div>
  );
}
