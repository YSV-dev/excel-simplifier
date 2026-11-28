/**
 * Remove leading whitespace from a string
 * @param value - Input string
 */
export function trimStart(value: unknown): string {
  const strValue = String(value ?? '');
  return strValue.replace(/^\s+/, '');
}
