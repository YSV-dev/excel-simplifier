/**
 * Convert a value to boolean
 * Supports: 'true', '1', 'yes', 'y' -> true
 *          'false', '0', 'no', 'n' -> false
 * @param value - Input value to convert
 */
export function toBoolean(value: unknown): boolean {
  const strValue = String(value ?? '').toLowerCase().trim();
  
  const truthyValues = ['true', '1', 'yes', 'y'];
  const falsyValues = ['false', '0', 'no', 'n'];
  
  if (truthyValues.includes(strValue)) {
    return true;
  }
  
  if (falsyValues.includes(strValue)) {
    return false;
  }
  
  // Default: try to parse as boolean
  const parsed = JSON.parse(String(value ?? ''));
  if (typeof parsed === 'boolean') {
    return parsed;
  }
  
  throw new Error(`Cannot convert '${value}' to boolean`);
}
