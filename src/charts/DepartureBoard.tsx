import { useEffect, useState } from 'react';
import { AIRPORT_CODES, RouteSnapshot, formatIN, formatInr } from '../data';
import { Sparkline } from './Sparkline';

interface DepartureBoardProps {
  routes: RouteSnapshot[];
  activeCards: number;
  monthIndex: number;
  selectedRoute: number | null;
  onSelectRoute: (idx: number) => void;
}

export function DepartureBoard({
  routes,
  activeCards,
  monthIndex,
  selectedRoute,
  onSelectRoute,
}: DepartureBoardProps) {
  const [flipping, setFlipping] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    setFlipping(true);
    const id = window.setTimeout(() => setFlipping(false), 300);
    return () => window.clearTimeout(id);
  }, [monthIndex]);

  const sorted = [...routes]
    .sort((a, b) => b.bookings - a.bookings)
    .slice(0, 10);

  return (
    <div
      className="flex flex-col overflow-hidden rounded-[12px] border border-[var(--glass-line)] bg-[var(--space-2)]/65"
      data-testid="chart-departure-board"
    >
      <div className="grid grid-cols-[84px_42px_68px_1fr_54px] items-center gap-1.5 border-b border-[var(--grid-line)] px-2.5 py-1.5 font-mono-num text-[12px] text-[var(--ivory-3)]">
        <span>CORRIDOR</span>
        <span>TYPE</span>
        <span className="text-right">FARE</span>
        <span className="text-right">BOOKINGS</span>
        <span className="text-right">24M</span>
      </div>

      <div className="divide-y divide-[var(--grid-line)]">
        {sorted.map((r) => {
          const orig = AIRPORT_CODES[r.origin] ?? r.origin.slice(0, 3).toUpperCase();
          const dest = AIRPORT_CODES[r.destination] ?? r.destination.slice(0, 3).toUpperCase();
          const per1k = activeCards > 0 ? (r.bookings / activeCards) * 1000 : 0;
          const isSelected = selectedRoute === r.index;
          return (
            <button
              key={r.index}
              type="button"
              onClick={() => onSelectRoute(r.index)}
              className={`grid w-full grid-cols-[84px_42px_68px_1fr_54px] items-center gap-1.5 px-2.5 py-1 text-left transition-colors ${
                isSelected
                  ? 'bg-[var(--violet)]/25 text-[var(--ivory)]'
                  : 'hover:bg-[var(--space-2)]'
              }`}
              title={`${r.origin} → ${r.destination} (${per1k.toFixed(1)} per 1k active cards)`}
            >
              <span className="font-mono-num text-[12px] font-semibold text-[var(--ivory)]">
                {orig}→{dest}
              </span>
              <span
                className="font-mono-num text-[12px]"
                style={{ color: r.kind === 'international' ? 'var(--sunrise-b)' : 'var(--sky)' }}
              >
                {r.kind === 'international' ? 'Intl' : 'Dom'}
              </span>
              <span className="text-right font-mono-num text-[12px] text-[var(--ivory-2)]">
                {formatInr(r.avgFareInr)}
              </span>
              <span
                className={`text-right font-mono-num text-[12px] font-semibold text-[var(--ivory)] transition-all duration-300 ${
                  flipping ? 'opacity-45 -translate-y-0.5' : 'opacity-100 translate-y-0'
                }`}
              >
                {formatIN(r.bookings)}
                <span className="ml-1 text-[var(--ivory-3)]">({per1k.toFixed(1)}‰)</span>
              </span>
              <div className="flex justify-end">
                <Sparkline
                  values={r.monthlyBookings}
                  width={50}
                  height={16}
                  color={r.kind === 'international' ? 'var(--sunrise-a)' : 'var(--sky)'}
                  activeIndex={monthIndex}
                  className="h-4 w-[50px]"
                />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
