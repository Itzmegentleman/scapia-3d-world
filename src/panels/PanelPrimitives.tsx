import { ReactNode } from 'react';
import { Download } from 'lucide-react';
import { downloadCsv } from '../data';

export function EstBadge({ title = 'Interpolated or derived estimate' }: { title?: string }) {
  return (
    <span
      title={title}
      className="inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide bg-[#FFD2B8]/55 text-[#A83200] border border-[#FA9052]/50"
    >
      est.
    </span>
  );
}

export function AsOfBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-[#121110]/15 bg-[#FFFFFF] px-2 py-0.5 text-[10.5px] font-medium text-[#121110]/72">
      as of {label}
    </span>
  );
}

export function PanelHeader({
  eyebrow,
  headline,
  summary,
  badges,
}: {
  eyebrow: string;
  headline: string;
  summary?: string;
  badges?: ReactNode;
}) {
  return (
    <div className="border-b border-[#121110]/12 pb-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#A83200]">
          {eyebrow}
        </span>
        {badges && <div className="flex flex-wrap items-center gap-1.5">{badges}</div>}
      </div>
      <h2 className="mt-1.5 font-display text-[17px] leading-[1.3] font-semibold tracking-tight text-[#121110] sm:text-[19px]">
        {headline}
      </h2>
      {summary && <p className="mt-1 text-[12px] leading-snug text-[#121110]/72">{summary}</p>}
    </div>
  );
}

export function SectionCard({
  title,
  meta,
  children,
  className = '',
}: {
  title: string;
  meta?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3.5 shadow-[0_1px_2px_rgba(18,17,16,0.04)] ${className}`}
    >
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <h3 className="text-[12.5px] font-semibold text-[#121110]">{title}</h3>
        {meta && <div className="flex items-center gap-1.5 text-[11px] text-[#121110]/60">{meta}</div>}
      </div>
      {children}
    </section>
  );
}

export interface TableColumn<T> {
  key: string;
  label: string;
  align?: 'left' | 'right';
  render: (row: T) => ReactNode;
  csvValue: (row: T) => string | number | null;
}

export function DataTableCard<T>({
  title,
  filename,
  columns,
  rows,
  rowKey,
  activeKey,
  onRowClick,
  meta,
}: {
  title: string;
  filename: string;
  columns: TableColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  activeKey?: string | null;
  onRowClick?: (row: T) => void;
  meta?: ReactNode;
}) {
  const handleDownload = () => {
    downloadCsv(
      filename,
      columns.map((c) => c.label),
      rows.map((r) => columns.map((c) => c.csvValue(r)))
    );
  };

  return (
    <section className="rounded-xl border border-[#121110]/12 bg-[#FFFFFF] p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 className="text-[12.5px] font-semibold text-[#121110]">{title}</h3>
          {meta}
        </div>
        <button
          type="button"
          onClick={handleDownload}
          className="inline-flex items-center gap-1 rounded-md border border-[#121110]/18 bg-[#FAF8F6] px-2 py-1 text-[11px] font-semibold text-[#121110] transition hover:border-[#CE3E00] hover:text-[#A83200]"
        >
          <Download className="h-3 w-3" />
          <span>CSV</span>
        </button>
      </div>
      <div className="max-h-[240px] overflow-auto panel-scroll">
        <table className="w-full border-collapse text-[11.5px]">
          <thead className="sticky top-0 bg-[#FAF8F6] text-[10.5px] font-semibold uppercase tracking-wide text-[#121110]/65">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`border-b border-[#121110]/12 px-2 py-1.5 whitespace-nowrap ${
                    col.align === 'right' ? 'text-right' : 'text-left'
                  }`}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#121110]/8">
            {rows.map((row) => {
              const key = rowKey(row);
              const active = activeKey === key;
              return (
                <tr
                  key={key}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`${onRowClick ? 'cursor-pointer hover:bg-[#FFD2B8]/25' : ''} ${
                    active ? 'bg-[#FFD2B8]/40' : ''
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`px-2 py-1.5 whitespace-nowrap text-[#121110] ${
                        col.align === 'right' ? 'text-right font-mono-num tabular-nums' : 'text-left'
                      }`}
                    >
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
