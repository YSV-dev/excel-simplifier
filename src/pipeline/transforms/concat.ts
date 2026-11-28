/**
 * Concatenate string with a separator and/or suffix
 * @param value - Input string
 * @param separator - Separator to insert between parts (default: '')
 * @param suffix - Optional suffix to append
 */
export function concat(value: unknown, separator = '', suffix = ''): string {
  const strValue = String(value ?? '');
  return strValue + separator + suffix;
}
