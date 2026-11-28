/**
 * Validate phone number format
 * Supports: +X-XXX-XXX-XX-XX, +X (XXX) XXX-XX-XX, X XXX XXX XX XX formats
 * @param value - Input value to validate
 * @param format - Expected format (international, national, or flexible)
 * @returns true if valid phone number
 */
export declare function isPhone(value: unknown, format?: 'international' | 'national' | 'flexible'): boolean;
//# sourceMappingURL=phone.validator.d.ts.map