/** Strictly validate a date against a token format (DD, MM, YYYY, HH, mm, ss). */
export function date(value: unknown, format: string): boolean {
  if (typeof value !== 'string' && typeof value !== 'number' && !(value instanceof Date)) return false;
  const input = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).trim();
  const tokens = ['YYYY', 'MM', 'DD', 'HH', 'mm', 'ss'];
  let pattern = '^';
  const groups: string[] = [];
  for (let i = 0; i < format.length;) {
    const token = tokens.find(t => format.startsWith(t, i));
    if (token) { pattern += token === 'YYYY' ? '(\\d{4})' : '(\\d{2})'; groups.push(token); i += token.length; }
    else { const char = format[i]; pattern += '.*+?^${}()|[]\\'.includes(char) ? `\\${char}` : char; i++; }
  }
  const match = new RegExp(`${pattern}$`).exec(input);
  if (!match) return false;
  const parts = Object.fromEntries(groups.map((g, i) => [g, Number(match[i + 1])]));
  if (parts.YYYY === undefined || parts.MM === undefined || parts.DD === undefined) return false;
  const d = new Date(Date.UTC(parts.YYYY, parts.MM - 1, parts.DD, parts.HH ?? 0, parts.mm ?? 0, parts.ss ?? 0));
  return d.getUTCFullYear() === parts.YYYY && d.getUTCMonth() + 1 === parts.MM && d.getUTCDate() === parts.DD && (parts.HH === undefined || d.getUTCHours() === parts.HH) && (parts.mm === undefined || d.getUTCMinutes() === parts.mm) && (parts.ss === undefined || d.getUTCSeconds() === parts.ss);
}
