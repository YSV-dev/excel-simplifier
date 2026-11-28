/**
 * Split a string by a delimiter and optionally join back
 * @param value - Input string
 * @param delimiter - Delimiter to split by (default: ',')
 * @param joinBack - If true, join the array parts back with the delimiter (default: false)
 */
export function split(value: unknown, delimiter = ',', joinBack = false): string | string[] {
  const strValue = String(value ?? '');
  const parts = strValue.split(delimiter);
  
  if (joinBack) {
    return parts.join(delimiter);
  }
  
  return parts;
}
