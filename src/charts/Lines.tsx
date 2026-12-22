import { useId, useState } from 'react';
import { THEME } from '../theme';

export interface LineSeries {
  id: string;
  label: string;
  color: string;
  values: (number | null)[];
  area?: boolean;
  dashed?: boolean;
}

interface DotCallout {
  seriesId: string;
  xIndex: number;
  label: string;
  color?: string;
}

interface LinesProps {
  xLabels: string[];
  series: LineSeries[];
  yFormat: (v: number) => string;
  activeXIndex?: number;
  peakDot?: DotCallout;
  currentDot?: DotCallout;
  zeroLine?: boolean;
  onSelectX?: (idx: number) => void;
  height?: number;
}

export function Lines({
  xLabels,
  series,
  yFormat,
  activeXIndex,
  peakDot,
  currentDot,
  zeroLine = false,
  onSelectX,
  height = 215,
}: LinesProps) {
  const uid = useId();
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const w = 540;
  const h = height;
  const padL = 56;
  const padR = 16;
  const padT = 22;
  const padB = 26;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const allVals = series.flatMap((s) =>
    s.values.filter((v): v is number => v !== null && Number.isFinite(v))
  );
  const rawMin = allVals.length ? Math.min(...allVals) : 0;
  const rawMax = allVals.length ? Math.max(...allVals) : 1;
  const minVal = zeroLine && rawMin > 0 ? 0 : rawMin - (rawMax - rawMin || 1) * 0.08;
  const maxVal = zeroLine && rawMax < 0 ? 0 : rawMax + (rawMax - rawMin || 1) * 0.12;
  const span = maxVal - minVal || 1;

  const xScale = (i: number) =>
    padL + (xLabels.length > 1 ? (i / (xLabels.length - 1)) * innerW : innerW / 2);
  const yScale = (v: number) => padT + innerH - ((v - minVal) / span) * innerH;

  const yTicks = [0, 0.5, 1].map((t) => minVal + span * t);
  const displayIdx = hoverIdx ?? activeXIndex ?? xLabels.length - 1;

  const renderCallout = (callout: DotCallout, isCurrent: boolean) => {
    const targetSeries = series.find((s) => s.id === callout.seriesId);
    const v = targetSeries?.values[callout.xIndex];
    if (v === null || v === undefined) return null;
    const px = xScale(callout.xIndex);
    const py = yScale(v);
    const color = callout.color ?? (isCurrent ? THEME.brand600 : THEME.goodInk);
    return (
      <g>
        <circle
          cx={px}
          cy={py}
          r={isCurrent ? 4.5 : 5}
          fill={color}
          stroke="#FFFFFF"
          strokeWidth={1.8}
        />
        <text
          x={px}
          y={isCurrent ? Math.min(padT + innerH - 4, py + 16) : Math.max(padT + 10, py - 9)}
          textAnchor="middle"
          fill={color}
          fontSize={11.5}
          fontWeight={600}
        >
          {callout.label}
        </text>
      </g>
    );
  };

  const labelStep = Math.max(1, Math.floor((xLabels.length - 1) / 4));
  const xTickIndices = Array.from(
    new Set([
      0,
      ...xLabels.map((_, i) => i).filter((i) => i % labelStep === 0),
      xLabels.length - 1,
    ])
  ).filter((i) => i >= 0 && i < xLabels.length);

  return (
    <div className="flex flex-col gap-1.5" data-testid="chart-lines">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1">
          {series.map((s) => {
            const v = s.values[displayIdx];
            return (
              <span key={s.id} className="inline-flex items-center gap-1.5 text-[#121110]/72">
                <span
                  className="inline-block h-0.5 w-3.5"
                  style={{
                    backgroundColor: s.color,
                    borderTop: s.dashed ? `2px dashed ${s.color}` : undefined,
                  }}
                />
                <span>{s.label}</span>
                {v !== null && v !== undefined && (
                  <span className="font-mono-num font-semibold text-[#121110]">
                    {yFormat(v)}
                  </span>
                )}
              </span>
            );
          })}
        </div>
        {hoverIdx !== null && (
          <span className="font-mono-num text-[11.5px] font-medium text-[#121110]/60">
            {xLabels[displayIdx]}
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className={`w-full select-none ${onSelectX ? 'cursor-pointer' : 'cursor-crosshair'}`}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * w;
          const idx = Math.round(((relX - padL) / innerW) * (xLabels.length - 1));
          setHoverIdx(Math.max(0, Math.min(xLabels.length - 1, idx)));
        }}
        onMouseLeave={() => setHoverIdx(null)}
        onClick={(e) => {
          if (!onSelectX) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const relX = ((e.clientX - rect.left) / rect.width) * w;
          const idx = Math.round(((relX - padL) / innerW) * (xLabels.length - 1));
          onSelectX(Math.max(0, Math.min(xLabels.length - 1, idx)));
        }}
      >
        <defs>
          {series.map((s) =>
            s.area ? (
              <linearGradient key={s.id} id={`${uid}-${s.id}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={s.color} stopOpacity={0.16} />
                <stop offset="100%" stopColor={s.color} stopOpacity={0} />
              </linearGradient>
            ) : null
          )}
        </defs>

        {yTicks.map((tv, i) => {
          const y = yScale(tv);
          return (
            <g key={i}>
              <line x1={padL} x2={padL + innerW} y1={y} y2={y} stroke={THEME.line} strokeWidth={1} />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fill={THEME.ink3}
                fontSize={11.5}
                className="font-mono-num"
              >
                {yFormat(tv)}
              </text>
            </g>
          );
        })}

        {zeroLine && minVal < 0 && maxVal > 0 && (
          <line
            x1={padL}
            x2={padL + innerW}
            y1={yScale(0)}
            y2={yScale(0)}
            stroke={THEME.ink3}
            strokeOpacity={0.5}
            strokeDasharray="4 4"
          />
        )}

        {series.map((s) => {
          const pts = s.values
            .map((v, i) => (v !== null ? ([xScale(i), yScale(v), i] as const) : null))
            .filter((p): p is readonly [number, number, number] => p !== null);

          if (!pts.length) return null;
          const d = pts
            .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
            .join(' ');
          const areaD = `${d} L${pts[pts.length - 1][0].toFixed(1)},${padT + innerH} L${pts[0][0].toFixed(1)},${padT + innerH} Z`;
          const valAtDisplay = s.values[displayIdx];

          return (
            <g key={s.id}>
              {s.area && <path d={areaD} fill={`url(#${uid}-${s.id})`} />}
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={2}
                strokeDasharray={s.dashed ? '4 3' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {valAtDisplay !== null && valAtDisplay !== undefined && (
                <circle
                  cx={xScale(displayIdx)}
                  cy={yScale(valAtDisplay)}
                  r={3.5}
                  fill={s.color}
                  stroke="#FFFFFF"
                  strokeWidth={1.4}
                />
              )}
            </g>
          );
        })}

        {activeXIndex !== undefined && (
          <line
            x1={xScale(activeXIndex)}
            x2={xScale(activeXIndex)}
            y1={padT}
            y2={padT + innerH}
            stroke={THEME.ink2}
            strokeOpacity={0.45}
            strokeDasharray="3 3"
          />
        )}

        {peakDot && renderCallout(peakDot, false)}
        {currentDot && renderCallout(currentDot, true)}

        {xTickIndices.map((idx) => (
          <text
            key={idx}
            x={xScale(idx)}
            y={h - 6}
            textAnchor={idx === 0 ? 'start' : idx === xLabels.length - 1 ? 'end' : 'middle'}
            fill={THEME.ink3}
            fontSize={11.5}
            className="font-mono-num"
          >
            {xLabels[idx]}
          </text>
        ))}
      </svg>
    </div>
  );
}
