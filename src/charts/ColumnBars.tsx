import { useState } from 'react';
import { formatMonthShort } from '../data';

interface ColumnBarsProps {
  months: string[];
  bars: number[];
  line?: number[];
  barLabel: string;
  lineLabel?: string;
  formatBar: (v: number) => string;
  formatLine?: (v: number) => string;
  activeIndex: number;
  onSelectMonth?: (idx: number) => void;
  height?: number;
}

export function ColumnBars({
  months,
  bars,
  line,
  barLabel,
  lineLabel,
  formatBar,
  formatLine,
  activeIndex,
  onSelectMonth,
  height = 200,
}: ColumnBarsProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 360;
  const h = height;
  const padL = 44;
  const padR = line ? 42 : 12;
  const padT = 18;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const maxBar = Math.max(1, ...bars) * 1.1;
  const minLine = line ? Math.min(...line) * 0.9 : 0;
  const maxLine = line ? Math.max(...line) * 1.08 : 1;
  const lineSpan = maxLine - minLine || 1;

  const slotW = innerW / Math.max(1, bars.length);
  const barW = Math.max(4, slotW * 0.64);

  const displayIdx = hoverIdx ?? activeIndex;
  const linePts = line
    ? line.map((v, i) => {
        const x = padL + i * slotW + slotW / 2;
        const y = padT + innerH - ((v - minLine) / lineSpan) * innerH;
        return [x, y] as const;
      })
    : [];

  const lineD = linePts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  const barTicks = [0, 0.5, 1].map((t) => ({
    val: maxBar * t,
    y: padT + innerH - t * innerH,
  }));

  return (
    <div className="flex flex-col gap-1.5" data-testid="chart-column-bars">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[var(--ivory-2)]">
            <span className="h-2.5 w-2.5 rounded-[3px] bg-[var(--violet)]" />
            {barLabel}
          </span>
          {line && lineLabel && (
            <span className="inline-flex items-center gap-1.5 text-[var(--ivory-2)]">
              <span className="h-0.5 w-3.5 bg-[var(--sunrise-b)]" />
              {lineLabel}
            </span>
          )}
        </div>
        <span className="font-mono-num text-[var(--ivory)]">
          {formatMonthShort(months[displayIdx])}: {formatBar(bars[displayIdx])}
          {line && formatLine ? ` · ${formatLine(line[displayIdx])}` : ''}
        </span>
      </div>

      <svg viewBox={`0 0 ${w} ${h}`} className="w-full select-none">
        {barTicks.map((tk, i) => (
          <g key={i}>
            <line
              x1={padL}
              x2={w - padR}
              y1={tk.y}
              y2={tk.y}
              stroke="var(--grid-line)"
              strokeWidth={1}
            />
            <text
              x={padL - 6}
              y={tk.y + 4}
              textAnchor="end"
              fill="var(--ivory-3)"
              fontSize={12}
              className="font-mono-num"
            >
              {tk.val >= 1000 ? `${Math.round(tk.val / 1000)}k` : Math.round(tk.val)}
            </text>
          </g>
        ))}

        {bars.map((v, i) => {
          const x = padL + i * slotW + (slotW - barW) / 2;
          const bh = (v / maxBar) * innerH;
          const y = padT + innerH - bh;
          const isActive = i === activeIndex;
          const isHover = i === hoverIdx;
          return (
            <g
              key={months[i]}
              className="cursor-pointer"
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              onClick={() => onSelectMonth?.(i)}
            >
              <rect x={padL + i * slotW} y={padT} width={slotW} height={innerH} fill="transparent" />
              <rect
                x={x}
                y={y}
                width={barW}
                height={Math.max(1, bh)}
                rx={2.5}
                fill={isActive ? 'var(--violet-hi)' : isHover ? 'var(--mint)' : 'var(--violet)'}
                fillOpacity={isActive || isHover ? 1 : 0.7}
              />
            </g>
          );
        })}

        {line && (
          <>
            <path d={lineD} fill="none" stroke="var(--sunrise-b)" strokeWidth={2} strokeLinecap="round" />
            <circle
              cx={linePts[displayIdx][0]}
              cy={linePts[displayIdx][1]}
              r={3.5}
              fill="var(--sunrise-b)"
              stroke="var(--space-1)"
              strokeWidth={1.2}
            />
            <text
              x={w - padR + 5}
              y={padT + 4}
              fill="var(--sunrise-b)"
              fontSize={12}
              className="font-mono-num"
            >
              {formatLine ? formatLine(maxLine) : Math.round(maxLine)}
            </text>
            <text
              x={w - padR + 5}
              y={padT + innerH + 4}
              fill="var(--ivory-3)"
              fontSize={12}
              className="font-mono-num"
            >
              {formatLine ? formatLine(minLine) : Math.round(minLine)}
            </text>
          </>
        )}

        {[0, Math.floor((months.length - 1) / 2), months.length - 1].map((idx) => (
          <text
            key={idx}
            x={padL + idx * slotW + slotW / 2}
            y={h - 6}
            textAnchor={idx === 0 ? 'start' : idx === months.length - 1 ? 'end' : 'middle'}
            fill="var(--ivory-3)"
            fontSize={12}
            className="font-mono-num"
          >
            {formatMonthShort(months[idx])}
          </text>
        ))}
      </svg>
    </div>
  );
}
