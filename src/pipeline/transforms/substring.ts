export function substring(value: unknown, start: number, end?: number): string {
  if (typeof value !== 'string') return String(value);
  if (end !== undefined) {
    return value.substring(start, end);
  }
  return value.substring(start);
}
