/**
 * Validate if a string is a valid email address
 * @param value - Input value to validate
 * @returns true if valid email
 */
export function isEmail(value: unknown): boolean {
  const strValue = String(value ?? '').trim();
  
  if (!strValue) {
    return false;
  }
  
  // Standard email regex pattern
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(strValue);
}
