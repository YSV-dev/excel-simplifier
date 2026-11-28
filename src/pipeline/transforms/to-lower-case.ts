export function toLowerCase(value: unknown): string {
  if (typeof value !== 'string') return String(value);
  return value.toLowerCase();
}
