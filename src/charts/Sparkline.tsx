import { useId } from 'react';
import { TOKENS } from '../theme';

interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
  color?: string;
  activeIndex?: number;
  className?: string;
}

export function Sparkline({
  values,
  width = 120,
  height = 36,
  color = TOKENS.orange,
  activeIndex,
  className = '',
}: SparklineProps) {
  const gradId = useId();
  if (!values.length) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const padX = 3;
  const padY = 4;
  const w = width - padX * 2;
  const h = height - padY * 2;

  const pts = values.map((v, i) => {
    const x = padX + (values.length > 1 ? (i / (values.length - 1)) * w : w / 2);
    const y = padY + h - ((v - min) / span) * h;
    return [x, y] as const;
  });

  const lineD = pts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const areaD = `${lineD} L${pts[pts.length - 1][0].toFixed(1)},${height} L${pts[0][0].toFixed(1)},${height} Z`;
  const dotIdx = activeIndex !== undefined ? Math.max(0, Math.min(pts.length - 1, activeIndex)) : pts.length - 1;
  const [dx, dy] = pts[dotIdx];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible ${className}`}
      style={{ height }}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={lineD} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={dx} cy={dy} r={2.8} fill={color} stroke="#FFFFFF" strokeWidth={1.2} />
    </svg>
  );
}
