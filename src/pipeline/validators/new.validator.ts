export const isTime = (value: unknown): boolean => typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(value);
export const startWith = (value: unknown, prefix: string): boolean => String(value ?? '').startsWith(prefix);
export const endWith = (value: unknown, suffix: string): boolean => String(value ?? '').endsWith(suffix);
export const isNumber = (value: unknown): boolean => {
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'string' || !value.trim()) return false;
  return /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value.trim()) && Number.isFinite(Number(value));
};
export const isFloat = (value: unknown): boolean => isNumber(value) && !Number.isInteger(Number(value));
export const isInt = (value: unknown): boolean => isNumber(value) && Number.isInteger(Number(value));
export const inArray = (value: unknown, values: unknown[]): boolean => values.some(candidate => candidate === value || String(candidate) === String(value));
