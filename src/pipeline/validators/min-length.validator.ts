/**
 * Validate minimum string length
 * @param value - Input value to validate
 * @param minLength - Minimum required length
 * @returns true if value length >= minLength
 */
export function minLength(value: unknown, minLength: number): boolean {
  const strValue = String(value ?? '');
  return strValue.length >= minLength;
}
