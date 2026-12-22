import { UnitEconomicsPoint, formatInr } from '../data';
import { THEME } from '../theme';

interface WaterfallProps {
  unit: UnitEconomicsPoint;
  height?: number;
}

export function Waterfall({ unit, height = 220 }: WaterfallProps) {
  const steps = [
    { label: 'Revenue', start: 0, end: unit.revenue, val: unit.revenue, color: THEME.orange, textColor: THEME.orangeText },
    { label: 'Rewards', start: unit.revenue, end: unit.revenue - unit.reward, val: -unit.reward, color: THEME.tangerine, textColor: THEME.orangeText },
    {
      label: 'Credit loss',
      start: unit.revenue - unit.reward,
      end: unit.revenue - unit.reward - unit.credit_loss,
      val: -unit.credit_loss,
      color: THEME.bad,
      textColor: THEME.bad,
    },
    {
      label: 'Serve cost',
      start: unit.revenue - unit.reward - unit.credit_loss,
      end: unit.contribution,
      val: -unit.serve,
      color: THEME.stone,
      textColor: THEME.ink,
    },
    {
      label: 'Contrib',
      start: 0,
      end: unit.contribution,
      val: unit.contribution,
      color: unit.contribution >= 0 ? THEME.good : THEME.bad,
      textColor: unit.contribution >= 0 ? THEME.good : THEME.bad,
    },
  ];

  const w = 520;
  const h = height;
  const padL = 48;
  const padR = 12;
  const padT = 24;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const maxV = Math.max(100, unit.revenue * 1.14);
  const minV = Math.min(0, unit.contribution * 1.1);
  const span = maxV - minV || 1;
  const yScale = (v: number) => padT + innerH - ((v - minV) / span) * innerH;
  const slotW = innerW / steps.length;
  const barW = Math.min(54, slotW * 0.62);

  return (
    <div className="flex flex-col gap-1" data-testid="chart-waterfall">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full select-none">
        {[0, 0.5, 1].map((t) => {
          const val = minV + span * t;
          const y = yScale(val);
          return (
            <g key={t}>
              <line x1={padL} x2={w - padR} y1={y} y2={y} stroke={THEME.line} />
              <text
                x={padL - 6}
                y={y + 4}
                textAnchor="end"
                fill={THEME.ink3}
                fontSize={12}
                className="font-mono-num"
              >
                ₹{Math.round(val)}
              </text>
            </g>
          );
        })}

        {steps.map((s, i) => {
          const x = padL + i * slotW + (slotW - barW) / 2;
          const yTop = yScale(Math.max(s.start, s.end));
          const yBot = yScale(Math.min(s.start, s.end));
          const bh = Math.max(2, yBot - yTop);
          const next = steps[i + 1];
          const connY = yScale(s.end);

          return (
            <g key={s.label}>
              {next && i < steps.length - 2 && (
                <line
                  x1={x + barW}
                  x2={padL + (i + 1) * slotW + (slotW - barW) / 2}
                  y1={connY}
                  y2={connY}
                  stroke={THEME.ink3}
                  strokeOpacity={0.45}
                  strokeDasharray="3 3"
                />
              )}
              <rect
                x={x}
                y={yTop}
                width={barW}
                height={bh}
                rx={4}
                fill={s.color}
                fillOpacity={0.92}
              />
              <text
                x={x + barW / 2}
                y={yTop - 6}
                textAnchor="middle"
                fill={s.textColor}
                fontSize={12}
                fontWeight={600}
                className="font-mono-num"
              >
                {s.val < 0 ? `-${formatInr(Math.abs(s.val))}` : formatInr(s.val)}
              </text>
              <text
                x={x + barW / 2}
                y={h - 7}
                textAnchor="middle"
                fill={THEME.ink2}
                fontSize={12}
              >
                {s.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
