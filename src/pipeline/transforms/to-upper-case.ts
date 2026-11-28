export function toUpperCase(value: unknown): string {
  if (typeof value !== 'string') return String(value);
  return value.toUpperCase();
}
