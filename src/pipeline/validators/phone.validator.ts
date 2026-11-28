/**
 * Validate phone number format
 * Supports: +X-XXX-XXX-XX-XX, +X (XXX) XXX-XX-XX, X XXX XXX XX XX formats
 * @param value - Input value to validate
 * @param format - Expected format (international, national, or flexible)
 * @returns true if valid phone number
 */
export function isPhone(value: unknown, format: 'international' | 'national' | 'flexible' = 'flexible'): boolean {
  const strValue = String(value ?? '').trim();
  
  if (!strValue) {
    return false;
  }
  
  // Remove allowed characters for validation
  const cleaned = strValue.replace(/[\s\-\(\)\.]/g, '');
  
  if (format === 'international') {
    // International format: +X-XXX-XXX-XX-XX or +XXXXXXXXXXXXX
    const internationalRegex = /^\+[1-9]\d{6,14}$/;
    return internationalRegex.test(cleaned);
  }
  
  if (format === 'national') {
    // National format: 10 digits (for Russia, etc.)
    const nationalRegex = /^(\d{10}|\d{11})$/;
    return nationalRegex.test(cleaned);
  }
  
  // Flexible: accept various phone formats
  const flexibleRegex = /^(\+?[\d\s\-\(\)\.]{7,20})$/;
  return flexibleRegex.test(strValue);
}
