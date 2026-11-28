export function toNumber(value: unknown): number | string {
  if (typeof value === 'number') return value;
  const num = Number(value);
  return isNaN(num) ? String(value) : num;
}
