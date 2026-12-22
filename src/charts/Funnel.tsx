import { FunnelPoint, formatIN } from '../data';
import { THEME } from '../theme';

interface FunnelProps {
  point: FunnelPoint;
}

export function Funnel({ point }: FunnelProps) {
  const steps = [
    { label: 'App installs', value: point.installs, rate: null, color: THEME.stone },
    { label: 'Card applications', value: point.applications, rate: `${(point.apply_rate * 100).toFixed(1)}% apply`, color: THEME.peach },
    { label: 'Approved cards', value: point.approved, rate: `${(point.approval_rate * 100).toFixed(1)}% appr`, color: THEME.tangerine },
    { label: 'First spend (30d)', value: point.first_spend_30d, rate: `${(point.activation_rate * 100).toFixed(1)}% act`, color: THEME.orange },
    { label: 'Travel booking (90d)', value: point.first_travel_booking_90d, rate: `${(point.booking_rate * 100).toFixed(1)}% book`, color: THEME.good },
  ];

  const maxVal = Math.max(1, point.installs);

  return (
    <div className="flex flex-col gap-2.5" data-testid="chart-funnel">
      {steps.map((s) => {
        const pct = Math.max(4, (s.value / maxVal) * 100);
        return (
          <div key={s.label} className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between gap-2 text-[12px]">
              <span className="font-medium text-[#121110]">{s.label}</span>
              <div className="flex items-baseline gap-2.5 font-mono-num">
                {s.rate && <span className="text-[11.5px] text-[#121110]/60">{s.rate}</span>}
                <span className="font-semibold text-[#121110]">{formatIN(s.value)}</span>
              </div>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-[6px] bg-[#121110]/10">
              <div
                className="h-full rounded-[6px] transition-[width] duration-300"
                style={{ width: `${pct.toFixed(1)}%`, backgroundColor: s.color }}
              />
            </div>
          </div>
        );
      })}
      <div className="mt-1 flex items-center justify-between border-t border-[#121110]/12 pt-2 text-[12px] text-[#121110]/70">
        <span>Install → 1st travel booking</span>
        <span className="font-mono-num font-semibold text-[#1F9D74]">
          {((point.first_travel_booking_90d / maxVal) * 100).toFixed(1)}% end-to-end
        </span>
      </div>
    </div>
  );
}
