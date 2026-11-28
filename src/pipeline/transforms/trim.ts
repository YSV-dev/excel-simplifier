export function trim(value: unknown): string {
  if (typeof value !== 'string') return String(value);
  return value.trim();
}
