export function ifNullPaste(value: unknown, replacement: unknown): unknown {
  return value === null || value === undefined ? replacement : value;
}
