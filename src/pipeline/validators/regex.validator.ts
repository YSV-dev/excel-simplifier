/**
 * Validate value against a regex pattern
 * @param value - Input value to validate
 * @param pattern - Regular expression pattern (string or RegExp)
 * @param flags - Optional regex flags
 * @returns true if value matches the pattern
 */
export function regex(value: unknown, pattern: string | RegExp, flags?: string): boolean {
  const strValue = String(value ?? '');
  
  let regexp: RegExp;
  if (typeof pattern === 'string') {
    regexp = new RegExp(pattern, flags);
  } else {
    regexp = pattern;
  }
  
  return regexp.test(strValue);
}
