import * as d3 from 'd3';
import { useMemo, useState } from 'react';
import { formatMonthShort } from '../data';
import { THEME } from '../theme';

export interface StackedSeriesItem {
  name: string;
  color: string;
  values: number[];
}

interface StackedAreaProps {
  months: string[];
  series: StackedSeriesItem[];
  activeMonthIndex: number;
  onSelectMonth?: (idx: number) => void;
  height?: number;
}

export function StackedArea({
  months,
  series,
  activeMonthIndex,
  onSelectMonth,
  height = 215,
}: StackedAreaProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 540;
  const h = height;
  const padL = 40;
  const padR = 132;
  const padT = 12;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const { stacked, maxTotal, endLabels } = useMemo(() => {
    const rows = months.map((_, i) => {
      const obj: Record<string, number> = { idx: i };
      for (const s of series) obj[s.name] = (s.values[i] ?? 0) * 100;
      return obj;
    });

    const stackGen = d3.stack<Record<string, number>>().keys(series.map((s) => s.name));
    const layered = stackGen(rows);
    const topMax = Math.max(100, d3.max(layered, (layer) => d3.max(layer, (d) => d[1])) ?? 100);

    const lastIdx = months.length - 1;
    const rawLabels = layered.map((layer, idx) => {
      const last = layer[lastIdx];
      const midVal = (last[0] + last[1]) / 2;
      const y = padT + innerH - (midVal / topMax) * innerH;
      return {
        name: series[idx].name,
        color: series[idx].color,
        val: (series[idx].values[lastIdx] ?? 0) * 100,
        y,
      };
    });

    rawLabels.sort((a, b) => a.y - b.y);
    const minGap = 15;
    for (let i = 1; i < rawLabels.length; i++) {
      if (rawLabels[i].y - rawLabels[i - 1].y < minGap) {
        rawLabels[i].y = rawLabels[i - 1].y + minGap;
      }
    }
    const maxY = padT + innerH - 4;
    if (rawLabels.length && rawLabels[rawLabels.length - 1].y > maxY) {
      rawLabels[rawLabels.length - 1].y = maxY;
      for (let i = rawLabels.length - 2; i >= 0; i--) {
        if (rawLabels[i + 1].y - rawLabels[i].y < minGap) {
          rawLabels[i].y = rawLabels[i + 1].y - minGap;
        }
      }
    }

    return { stacked: layered, maxTotal: topMax, endLabels: rawLabels };
  }, [months, series, innerH, padT]);

  const xScale = (i: number) =>
    padL + (months.length > 1 ? (i / (months.length - 1)) * innerW : innerW / 2);
  const yScale = (v: number) => padT + innerH - (v / maxTotal) * innerH;

  const areaGen = d3
    .area<d3.SeriesPoint<Record<string, number>>>()
    .x((_, i) => xScale(i))
    .y0((d) => yScale(d[0]))
    .y1((d) => yScale(d[1]))
    .curve(d3.curveMonotoneX);

  const displayIdx = hoverIdx ?? activeMonthIndex;
  const cursorX = xScale(displayIdx);

  return (
    <div className="flex flex-col gap-1" data-testid="chart-stacked-area">
      <div className="flex items-center justify-between text-[12px] text-[#121110]/72">
        <span>{formatMonthShort(months[displayIdx])}</span>
        <span className="font-mono-num text-[#121110]">
          {series[0]?.name}: {((series[0]?.values[displayIdx] ?? 0) * 100).toFixed(1)}%
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className={`w-full select-none ${onSelectMonth ? 'cursor-pointer' : 'cursor-crosshair'}`}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * w;
          const idx = Math.round(((relX - padL) / innerW) * (months.length - 1));
          setHoverIdx(Math.max(0, Math.min(months.length - 1, idx)));
        }}
        onMouseLeave={() => setHoverIdx(null)}
        onClick={(e) => {
          if (!onSelectMonth) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * w;
          const idx = Math.round(((relX - padL) / innerW) * (months.length - 1));
          onSelectMonth(Math.max(0, Math.min(months.length - 1, idx)));
        }}
      >
        {[0, 0.5, 1].map((t) => {
          const y = padT + innerH - t * innerH;
          return (
            <g key={t}>
              <line x1={padL} x2={padL + innerW} y1={y} y2={y} stroke={THEME.line} />
              <text
                x={padL - 6}
                y={y + 4}
                textAnchor="end"
                fill={THEME.ink3}
                fontSize={11.5}
                className="font-mono-num"
              >
                {Math.round(maxTotal * t)}%
              </text>
            </g>
          );
        })}

        {stacked.map((layer, idx) => (
          <path
            key={series[idx].name}
            d={areaGen(layer) ?? ''}
            fill={series[idx].color}
            fillOpacity={0.86}
            stroke="#FFFFFF"
            strokeWidth={0.8}
          />
        ))}

        <line
          x1={cursorX}
          x2={cursorX}
          y1={padT}
          y2={padT + innerH}
          stroke={THEME.ink}
          strokeOpacity={0.55}
          strokeDasharray="3 3"
        />

        {endLabels.map((lbl) => (
          <text
            key={lbl.name}
            x={padL + innerW + 8}
            y={lbl.y + 4}
            fill={THEME.ink2}
            fontSize={11.5}
            fontWeight={600}
          >
            {lbl.name} ({lbl.val.toFixed(0)}%)
          </text>
        ))}

        {[0, 11, months.length - 1].map((idx) => (
          <text
            key={idx}
            x={xScale(idx)}
            y={h - 6}
            textAnchor={idx === 0 ? 'start' : idx === months.length - 1 ? 'end' : 'middle'}
            fill={THEME.ink3}
            fontSize={11.5}
            className="font-mono-num"
          >
            {formatMonthShort(months[idx])}
          </text>
        ))}
      </svg>
    </div>
  );
}
