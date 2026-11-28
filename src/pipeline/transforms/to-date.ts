/**
 * Convert a value to ISO date string
 * @param value - Input value to convert
 */
export function toDate(value: unknown): string {
  const date = new Date(value as string);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid date value: ${value}`);
  }
  return date.toISOString();
}
