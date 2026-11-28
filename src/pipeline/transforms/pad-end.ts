/**
 * Pad string at the end to reach a target length
 * @param value - Input string
 * @param targetLength - Target length of the padded string
 * @param padString - String to pad with (default: ' ')
 */
export function padEnd(value: unknown, targetLength: number, padString = ' '): string {
  const strValue = String(value ?? '');
  return strValue.padEnd(targetLength, padString);
}
