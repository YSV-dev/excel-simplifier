export function replace(value: unknown, search: string, replacement: string): string {
  if (typeof value !== 'string') return String(value);
  return value.split(search).join(replacement);
}
