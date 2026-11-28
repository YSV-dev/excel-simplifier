/**
 * Pad string at the start to reach a target length
 * @param value - Input string
 * @param targetLength - Target length of the padded string
 * @param padString - String to pad with (default: ' ')
 */
export function padStart(value: unknown, targetLength: number, padString = ' '): string {
  const strValue = String(value ?? '');
  return strValue.padStart(targetLength, padString);
}
