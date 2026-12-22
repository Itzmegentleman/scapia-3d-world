const inFmt = new Intl.NumberFormat('en-IN');

export function formatIN(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—';
  if (decimals === 0) return inFmt.format(Math.round(value));
  const fixed = value.toFixed(decimals);
  const [intPart, decPart] = fixed.split('.');
  return `${inFmt.format(Number(intPart))}.${decPart}`;
}

export function formatCr(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '−' : '';
  return `${sign}₹${formatIN(Math.abs(value), decimals)} Cr`;
}

export function formatInr(value: number, decimals = 0): string {
  if (!Number.isFinite(value)) return '—';
  const sign = value < 0 ? '−' : '';
  return `${sign}₹${formatIN(Math.abs(value), decimals)}`;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatMonthLabel(ym: string): string {
  const [year, month] = ym.split('-');
  const idx = Number(month) - 1;
  return `${MONTH_NAMES[idx] ?? month} ${year}`;
}

export function formatMonthShort(ym: string): string {
  const [year, month] = ym.split('-');
  const idx = Number(month) - 1;
  return `${MONTH_NAMES[idx] ?? month} '${year.slice(2)}`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number | null | undefined)[][]): void {
  const escapeCell = (val: string | number | null | undefined): string => {
    if (val === null || val === undefined) return '';
    const str = String(val);
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
