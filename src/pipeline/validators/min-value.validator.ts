/**
 * Validate minimum numeric value
 * @param value - Input value to validate
 * @param minValue - Minimum allowed value
 * @returns true if value >= minValue
 */
export function minValue(value: unknown, minValue: number): boolean {
  const numValue = Number(value);
  if (isNaN(numValue)) {
    return false;
  }
  return numValue >= minValue;
}
