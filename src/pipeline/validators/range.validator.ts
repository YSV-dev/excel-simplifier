import { date } from './date.validator.js';

export function numberRange(value: unknown, min: number, max: number): boolean {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n >= min && n <= max;
}

export function dateRange(value: unknown, min: string, max: string, format: string): boolean {
  if (!date(value, format) || !date(min, format) || !date(max, format)) return false;
  const current = dateSortKey(String(value), format);
  return current >= dateSortKey(min, format) && current <= dateSortKey(max, format);
}

function dateSortKey(value: string, format: string): string {
  const parts: Record<string, string> = {};
  let cursor = 0;
  for (let i = 0; i < format.length;) {
    const token = ['YYYY', 'MM', 'DD', 'HH', 'mm', 'ss'].find(t => format.startsWith(t, i));
    if (token) { parts[token] = value.slice(cursor, cursor + (token === 'YYYY' ? 4 : 2)); cursor += token === 'YYYY' ? 4 : 2; i += token.length; }
    else { cursor++; i++; }
  }
  return `${parts.YYYY}-${parts.MM}-${parts.DD}T${parts.HH ?? '00'}:${parts.mm ?? '00'}:${parts.ss ?? '00'}`;
}
