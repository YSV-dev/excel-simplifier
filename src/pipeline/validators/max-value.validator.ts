/**
 * Validate maximum numeric value
 * @param value - Input value to validate
 * @param maxValue - Maximum allowed value
 * @returns true if value <= maxValue
 */
export function maxValue(value: unknown, maxValue: number): boolean {
  const numValue = Number(value);
  if (isNaN(numValue)) {
    return false;
  }
  return numValue <= maxValue;
}
