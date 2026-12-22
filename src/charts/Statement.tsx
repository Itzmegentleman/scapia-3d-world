import { UnitEconomicsPoint, formatInr } from '../data';

interface StatementProps {
  monthLabel: string;
  unit: UnitEconomicsPoint;
}

export function Statement({ monthLabel, unit }: StatementProps) {
  const rows = [
    { label: 'Card & UPI interchange', value: unit.interchange, sign: '+' },
    { label: 'Travel booking take-rate', value: unit.booking, sign: '+' },
    { label: 'Revolver finance yield', value: unit.finance, sign: '+' },
    { label: 'Service & partner fees', value: unit.fees, sign: '+' },
  ];
  const deductions = [
    { label: 'Scapia Coins reward cost', value: unit.reward, color: 'var(--coral)' },
    { label: 'Credit loss provision', value: unit.credit_loss, color: 'var(--sunrise-a)' },
    { label: 'Servicing & ops per active', value: unit.serve, color: 'var(--sunrise-b)' },
  ];

  return (
    <div
      className="relative overflow-hidden rounded-[14px] border border-[var(--glass-line)] bg-[var(--space-2)]/75"
      data-testid="chart-statement"
    >
      <div className="receipt-edge h-2 w-full" />
      <div className="px-4 py-3">
        <div className="flex items-baseline justify-between border-b border-dashed border-[var(--glass-line)] pb-2">
          <div>
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--ivory-3)]">
              Monthly Card Statement
            </div>
            <div className="text-[12px] text-[var(--ivory-2)]">Per active card · {monthLabel}</div>
          </div>
          <div className="font-mono-num text-[13px] font-semibold text-[var(--ivory)]">
            Spend {formatInr(unit.spend)}
          </div>
        </div>

        <div className="mt-2.5 flex flex-col gap-1.5 text-[12px]">
          {rows.map((r) => (
            <div key={r.label} className="flex items-baseline gap-2">
              <span className="text-[var(--ivory-2)]">{r.label}</span>
              <span className="flex-1 border-b border-dotted border-[var(--ivory-3)]/40" />
              <span className="font-mono-num text-[var(--ivory)]">
                {r.sign}
                {formatInr(r.value, 1)}
              </span>
            </div>
          ))}
          <div className="mt-0.5 flex items-baseline justify-between border-t border-[var(--grid-line)] pt-1.5 font-semibold">
            <span className="text-[var(--ivory)]">Gross revenue / card</span>
            <span className="font-mono-num text-[var(--violet-hi)]">{formatInr(unit.revenue, 1)}</span>
          </div>
        </div>

        <div className="mt-2.5 flex flex-col gap-1.5 text-[12px]">
          {deductions.map((d) => (
            <div key={d.label} className="flex items-baseline gap-2">
              <span className="text-[var(--ivory-2)]">{d.label}</span>
              <span className="flex-1 border-b border-dotted border-[var(--ivory-3)]/40" />
              <span className="font-mono-num" style={{ color: d.color }}>
                -{formatInr(d.value, 1)}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-3 flex items-baseline justify-between border-t border-dashed border-[var(--glass-line)] pt-2">
          <span className="text-[13px] font-semibold text-[var(--ivory)]">Net contribution / card</span>
          <span
            className="font-serif-display text-[24px] font-normal leading-none tabular-nums"
            style={{ color: unit.contribution >= 0 ? 'var(--mint)' : 'var(--coral)' }}
          >
            {formatInr(unit.contribution, 1)}
          </span>
        </div>
      </div>
      <div className="receipt-edge h-2 w-full rotate-180" />
    </div>
  );
}
