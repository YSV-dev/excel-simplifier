/** Remove the first occurrence of substring whose full span is within [from, to). */
export function removeSubstring(value: unknown, substring: string, from = 0, to?: number): string {
  const text = String(value ?? '');
  if (!substring) return text;
  const length = text.length;
  const start = normalizeIndex(from, length);
  const end = normalizeIndex(to ?? length, length);
  if (start >= end) return text;

  const found = text.indexOf(substring, start);
  if (found < start || found + substring.length > end) return text;
  return text.slice(0, found) + text.slice(found + substring.length);
}

function normalizeIndex(index: number, length: number): number {
  return Math.min(Math.max(index < 0 ? length + index : index, 0), length);
}
