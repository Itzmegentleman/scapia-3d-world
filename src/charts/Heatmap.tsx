import { lerpColorHex, THEME, TOKENS, valueScaleColor } from '../theme';

export interface HeatmapRow {
  label: string;
  values: (number | null)[];
}

interface HeatmapProps {
  colLabels: string[];
  rows: HeatmapRow[];
  mode: 'retention' | 'risk';
  minVal: number;
  maxVal: number;
  formatCell: (v: number) => string;
}

export function Heatmap({ colLabels, rows, mode, minVal, maxVal, formatCell }: HeatmapProps) {
  const rowH = 26;
  const labelW = 68;
  const cellW = 38;
  const padT = 22;
  const w = labelW + colLabels.length * cellW + 6;
  const h = padT + rows.length * rowH + 6;
  const span = maxVal - minVal || 1;

  const cellColor = (v: number) => {
    const t = Math.max(0, Math.min(1, (v - minVal) / span));
    if (mode === 'retention') {
      return valueScaleColor(t);
    }
    if (t < 0.55) return lerpColorHex(TOKENS.peach, TOKENS.tangerine, t / 0.55);
    return lerpColorHex(TOKENS.tangerine, TOKENS.bad, (t - 0.55) / 0.45);
  };

  const textColor = (v: number) => {
    const t = Math.max(0, Math.min(1, (v - minVal) / span));
    if (t > 0.62) return TOKENS.white;
    return TOKENS.ink;
  };

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="block w-full h-auto"
        role="img"
        aria-label="Cohort matrix heatmap"
      >
        {colLabels.map((col, cIdx) => (
          <text
            key={col}
            x={labelW + cIdx * cellW + cellW / 2}
            y={14}
            textAnchor="middle"
            fontSize={11}
            fontWeight={600}
            fill={THEME.ink3}
          >
            {col}
          </text>
        ))}

        {rows.map((row, rIdx) => {
          const y = padT + rIdx * rowH;
          return (
            <g key={row.label}>
              <text
                x={0}
                y={y + rowH / 2 + 4}
                fontSize={11}
                fontWeight={600}
                fill={THEME.ink2}
              >
                {row.label}
              </text>
              {row.values.map((val, cIdx) => {
                const x = labelW + cIdx * cellW;
                if (val === null || val === undefined) {
                  return (
                    <rect
                      key={cIdx}
                      x={x + 1.5}
                      y={y + 1.5}
                      width={cellW - 3}
                      height={rowH - 3}
                      rx={3.5}
                      fill={TOKENS.paper}
                      stroke={THEME.line}
                      strokeWidth={0.6}
                    />
                  );
                }
                return (
                  <g key={cIdx}>
                    <rect
                      x={x + 1.5}
                      y={y + 1.5}
                      width={cellW - 3}
                      height={rowH - 3}
                      rx={3.5}
                      fill={cellColor(val)}
                    />
                    <text
                      x={x + cellW / 2}
                      y={y + rowH / 2 + 3.5}
                      textAnchor="middle"
                      fontSize={10.5}
                      fontWeight={500}
                      fill={textColor(val)}
                      className="tabular-nums"
                    >
                      {formatCell(val)}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
