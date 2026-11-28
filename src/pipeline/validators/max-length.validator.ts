/**
 * Validate maximum string length
 * @param value - Input value to validate
 * @param maxLength - Maximum allowed length
 * @returns true if value length <= maxLength
 */
export function maxLength(value: unknown, maxLength: number): boolean {
  const strValue = String(value ?? '');
  return strValue.length <= maxLength;
}
