import * as XLSX from 'xlsx';
import type { SheetColumn, SheetCondition, SheetReadOptions, SheetStructure } from '../config/config.js';
import { SOURCE_ROW_NUMBER, type RawRow, type RawValue } from '../processing/index.js';
import { readConditionMatches } from '../config/read-condition.js';

export function readSheet(workbook: XLSX.WorkBook, sheet: SheetStructure, options: SheetReadOptions = {}): RawRow[] {
  return readSheetInternal(workbook, sheet, options, false);
}

export function readSheetWithRowNumbers(workbook: XLSX.WorkBook, sheet: SheetStructure, options: SheetReadOptions = {}): RawRow[] {
  return readSheetInternal(workbook, sheet, options, true);
}

function readSheetInternal(workbook: XLSX.WorkBook, sheet: SheetStructure, options: SheetReadOptions, includeRowNumber: boolean): RawRow[] {
  const name = workbook.SheetNames[sheet.sheetIndex];
  if (name === undefined) return [];
  const worksheet = workbook.Sheets[name];
  if (!worksheet['!ref']) return [];
  const lastRow = XLSX.utils.decode_range(worksheet['!ref']).e.r;
  const rows: RawRow[] = [];
  for (let rowIndex = sheet.dataStartRow; rowIndex <= lastRow; rowIndex++) {
    const row = Object.fromEntries(sheet.columns.map(column => {
      const cell = worksheet[XLSX.utils.encode_cell({ r: rowIndex, c: column.index })];
      const raw = cell?.v as RawValue | undefined;
      return [column.key, readCell(cell, raw, column)];
    })) as RawRow;
    if (includeRowNumber) row[SOURCE_ROW_NUMBER] = rowIndex + 1;
    if (matchesConditions(row, options.conditions ?? [], options.mode ?? 'all')) rows.push(row);
  }
  return rows;
}

function readCell(cell: XLSX.CellObject | undefined, matrixValue: RawValue, column: SheetColumn): RawValue {
  const value: unknown = cell?.v === undefined ? matrixValue : cell.v;
  if (column.type === 'formula' && cell?.f) return `=${cell.f}`;
  if (column.type === 'blank') return null;
  if (value === null || value === undefined) return null;
  switch (column.type) {
    case 'value': return column.format && typeof value === 'number' ? formatExcelValue(column.format, value, cell) : cell ? XLSX.utils.format_cell(cell) : String(value);
    case 'formula': return String(value);
    case 'error': return cell ? XLSX.utils.format_cell(cell) : String(value);
    case 'date': return formatExcelDate(cell, value, column.format ?? 'yyyy-mm-dd');
    case 'time': return formatExcelDate(cell, value, column.format ?? 'hh:mm:ss');
    case 'datetime': return formatExcelDate(cell, value, column.format ?? 'yyyy-mm-dd hh:mm:ss');
    case 'boolean': return parseBoolean(value);
    case 'string': return String(value);
    case 'number': {
      const number = typeof value === 'number' ? value : Number(value);
      return Number.isFinite(number) ? number : toRawValue(value);
    }
    case 'auto': return value instanceof Date ? value.toISOString() : toRawValue(value);
  }
}

function toRawValue(value: unknown): RawValue {
  return typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' || value === null || value === undefined ? value : String(value);
}

function formatExcelDate(cell: XLSX.CellObject | undefined, value: unknown, format: string): RawValue {
  if (typeof value !== 'number' && !(value instanceof Date)) return cell ? XLSX.utils.format_cell(cell) : String(value);
  const serial = value instanceof Date
    ? (Date.UTC(value.getFullYear(), value.getMonth(), value.getDate(), value.getHours(), value.getMinutes(), value.getSeconds(), value.getMilliseconds()) / 86400000) + 25569
    : value;
  return formatExcelValue(format, serial, cell);
}

function formatExcelValue(format: string, value: number, cell?: XLSX.CellObject): string {
  const normalizedFormat = format.replace(/\.(?=[dmy])/gi, '\\.');
  try {
    return XLSX.SSF.format(normalizedFormat, value);
  } catch {
    return cell ? XLSX.utils.format_cell(cell) : String(value);
  }
}

function parseBoolean(value: unknown): RawValue {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value !== 0;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (['true', '1', 'yes', 'y', 'да'].includes(normalized)) return true;
    if (['false', '0', 'no', 'n', 'нет'].includes(normalized)) return false;
  }
  return value as RawValue;
}

function matchesConditions(row: RawRow, conditions: SheetCondition[], mode: 'all' | 'any'): boolean {
  if (!conditions.length) return true;
  const results = conditions.map(condition => matchesCondition(row[condition.column], condition));
  return mode === 'any' ? results.some(Boolean) : results.every(Boolean);
}

function matchesCondition(value: RawValue, condition: SheetCondition): boolean {
  return readConditionMatches(value, condition.operator);
}
