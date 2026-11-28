/**
 * Remove trailing whitespace from a string
 * @param value - Input string
 */
export function trimEnd(value: unknown): string {
  const strValue = String(value ?? '');
  return strValue.replace(/\s+$/, '');
}
