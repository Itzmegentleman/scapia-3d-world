import { Building2, Layers, Landmark, Plane, ShieldAlert, TrendingUp, Compass } from 'lucide-react';
import {
  ScapiaWorldDataset,
  ViewId,
  formatCr,
  formatIN,
  formatInr,
  getBlendedDpd30,
  getRouteAt,
  getWhatIf,
} from '../data';

interface EcosystemOverlayCardsProps {
  data: ScapiaWorldDataset;
  monthIndex: number;
  rewardPct: number;
  cutoff: number;
  creditCostMult: number;
  visible: boolean;
  onSelectView: (view: ViewId) => void;
}

/**
 * Fixed screen-space financial telemetry cards placed at the EXACT visual coordinates
 * specified by the master composition reference (never drifting or overlapping when orbiting!).
 */
export function EcosystemOverlayCards({
  data,
  monthIndex,
  rewardPct,
  cutoff,
  creditCostMult,
  visible,
  onSelectView,
}: EcosystemOverlayCardsProps) {
  if (!visible) return null;

  const ue = data.series.unit_economics_per_active_card[monthIndex];
  const wi = getWhatIf(data, monthIndex, rewardPct, cutoff, creditCostMult);
  const pnl = data.monthly_pnl[monthIndex];
  const routeSnaps = getRouteAt(data, monthIndex);
  const totalBookings = routeSnaps.reduce((s, r) => s + r.bookings, 0);
  const intlBookings = routeSnaps.filter((r) => r.kind === 'international').reduce((s, r) => s + r.bookings, 0);
  const blendedDpd = getBlendedDpd30(data, monthIndex);
  const tier3Dpd = data.riskMeta.dpd30ByTierPct.tier3[monthIndex]?.value ?? 4.2;
  const activeCards = data.series.active_cards[monthIndex];
  const spendCr = data.series.monthly_card_spend_cr[monthIndex];
  const m12Ret = data.cohortsMeta.cohorts[0]?.m0toN[12] ?? 60;

  const cards: {
    id: string;
    viewId: ViewId;
    title: string;
    style: { left: string; top: string };
    icon: React.ReactNode;
    isRisk?: boolean;
    rows: { label: string; value: string; tone?: 'default' | 'good' | 'bad' | 'accent' }[];
  }[] = [
    {
      id: 'travel',
      viewId: 'travel',
      title: 'Travel & Flight Network',
      style: { left: '12%', top: '12%' },
      icon: <Plane className="h-3 w-3" />,
      rows: [
        { label: 'Bookings / mo', value: formatIN(totalBookings) },
        { label: 'Intl Share', value: `${((intlBookings / Math.max(1, totalBookings)) * 100).toFixed(0)}%`, tone: 'accent' },
        { label: 'Active Routes', value: `${routeSnaps.length}` },
      ],
    },
    {
      id: 'cohort',
      viewId: 'cohort',
      title: 'Cohort Retention',
      style: { left: '53%', top: '4%' },
      icon: <Layers className="h-3 w-3" />,
      rows: [
        { label: 'M12 Retention', value: `${m12Ret}%` },
        { label: 'Vintages', value: `${data.cohortsMeta.cohorts.length}` },
        { label: 'M1→M12 Ramp', value: '43%→96%', tone: 'good' },
      ],
    },
    {
      id: 'issuance',
      viewId: 'issuance',
      title: 'Issuance & Spend',
      style: { left: '81%', top: '12%' },
      icon: <Building2 className="h-3 w-3" />,
      rows: [
        { label: 'Active Cards', value: formatIN(activeCards) },
        { label: 'Monthly Spend', value: formatCr(spendCr, 1), tone: 'accent' },
        { label: 'Spend / Card', value: formatInr(data.series.spend_per_active_inr[monthIndex]) },
      ],
    },
    {
      id: 'hub',
      viewId: 'economics',
      title: 'Scapia Intelligence Hub',
      style: { left: '38%', top: '26%' },
      icon: <Compass className="h-3 w-3" />,
      rows: [
        { label: 'Total Spend', value: formatCr(spendCr, 1), tone: 'accent' },
        { label: 'Active Cards', value: formatIN(activeCards) },
        { label: 'Contrib / Card', value: formatInr(wi.contribution), tone: wi.contribution >= 0 ? 'good' : 'bad' },
      ],
    },
    {
      id: 'risk',
      viewId: 'risk',
      title: 'Risk & Delinquency',
      style: { left: '4%', top: '47%' },
      icon: <ShieldAlert className="h-3 w-3" />,
      isRisk: true,
      rows: [
        { label: '30+ DPD', value: `${blendedDpd.toFixed(2)}%`, tone: 'bad' },
        { label: 'Tier 3 DPD', value: `${tier3Dpd.toFixed(2)}%`, tone: 'bad' },
      ],
    },
    {
      id: 'econ',
      viewId: 'economics',
      title: 'Unit Economics Hub',
      style: { left: '29%', top: '67%' },
      icon: <TrendingUp className="h-3 w-3" />,
      rows: [
        { label: 'Contrib / Card', value: formatInr(wi.contribution), tone: wi.contribution >= 0 ? 'good' : 'bad' },
        { label: 'Revenue / Card', value: formatInr(ue.revenue) },
        { label: 'Rewards', value: `−${formatInr(ue.reward)}`, tone: 'accent' },
      ],
    },
    {
      id: 'capital',
      viewId: 'capital',
      title: 'Capital & Banks',
      style: { left: '83%', top: '49%' },
      icon: <Landmark className="h-3 w-3" />,
      rows: [
        { label: 'Cash', value: formatCr(pnl.cash_cr, 1) },
        { label: 'Runway', value: `${pnl.runway_months.toFixed(1)} mo`, tone: 'good' },
        { label: 'Net Result', value: formatCr(pnl.net_result_cr, 1), tone: pnl.net_result_cr < 0 ? 'bad' : 'good' },
      ],
    },
  ];

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[88px] bottom-[92px] z-10 hidden md:block">
      {cards.map((card) => (
        <button
          key={card.id}
          type="button"
          onClick={() => onSelectView(card.viewId)}
          style={{ left: card.style.left, top: card.style.top }}
          className={`eco-float-panel pointer-events-auto absolute ${card.isRisk ? 'is-risk' : ''}`}
        >
          <div className="eco-panel-head">
            <span className="eco-panel-code">{card.icon}</span>
            <span className="eco-panel-title">{card.title}</span>
          </div>
          <div className="eco-panel-rows">
            {card.rows.map((r) => {
              const col =
                r.tone === 'good'
                  ? '#1F9D74'
                  : r.tone === 'bad'
                    ? '#D7263D'
                    : r.tone === 'accent'
                      ? '#FA9052'
                      : '#FFFFFF';
              return (
                <div key={r.label} className="eco-panel-row">
                  <span>{r.label}</span>
                  <strong style={{ color: col }}>{r.value}</strong>
                </div>
              );
            })}
          </div>
        </button>
      ))}
    </div>
  );
}
