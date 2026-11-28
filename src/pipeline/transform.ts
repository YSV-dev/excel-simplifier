import type { SheetOptions, SheetTransformations } from '../config/config.js';
import { SOURCE_ROW_NUMBER, type RawRow, type RawValue } from '../processing/index.js';
import { applyTransform } from './transforms/index.js';
import { logProcess } from './logger.js';
export function transform(rows: RawRow[], options: SheetOptions, transformations: SheetTransformations, loggingEnabled = true): RawRow[] {
  logProcess({ process: 'transform', message: 'Starting row transformations', details: { rowCount: rows.length } }, loggingEnabled);
  return rows.filter(row => !options.skipEmptyRows || Object.entries(row).some(([key, value]) => key !== SOURCE_ROW_NUMBER && value !== null && value !== undefined && value !== '')).map(row => {
    const result: RawRow = {};
    for (const [key, original] of Object.entries(row)) {
      let value: RawValue = original;
      if (typeof value === 'string' && options.trim) value = value.trim();
      if (options.nullifyEmpty && value === '') value = null;
      for (const transformation of transformations[key] ?? []) value = applyTransform(transformation, value) as RawValue;
      result[key] = value;
    }
    return result;
  });
}
