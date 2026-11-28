import * as XLSX from 'xlsx';
import type { OutputColumn, OutputSheet, WorkbookProcessingConfig } from '../config/config.js';
import type { ProcessingError, RawRow } from '../processing/index.js';
import type { WorkbookMeta } from '../result/index.js';
import { logProcess } from './logger.js';

interface SqlStatement {
  step(): boolean;
  getAsObject(): Record<string, unknown>;
  getColumnNames?(): string[];
  free(): void;
}
export interface OutputDatabase {
  run(sql: string, values?: unknown[]): unknown;
  prepare(sql: string): SqlStatement;
}
export interface OutputBuildResult { data: unknown; errors: ProcessingError[] }
interface ExcelSheetData { name: string; headers: string[]; rows: unknown[][] }

/** Low-level builder for already joined rows. SQL-backed processing uses buildOutputFromDatabase. */
export function buildOutput(rows: RawRow[], config: WorkbookProcessingConfig, meta?: WorkbookMeta): unknown {
  const baseSheet = Object.keys(config.sheets)[0];
  const legacyTable = config.output.table ?? config.output.sheets?.[0]?.table ?? [];
  const mappedRows = rows.map(row => Object.fromEntries(legacyTable.map(column => [
    column.name, resolveColumn(column, row, [baseSheet], config, meta),
  ])));
  if (config.output.type === 'object') return mappedRows;
  if (config.output.type === 'json') return JSON.stringify(mappedRows, null, 2);
  if ((config.output.sheets ?? []).some(sheet => 'query' in sheet && sheet.query)) {
    throw new Error('SQL query output requires a database; use buildOutputFromDatabase');
  }
  const excelSheets = (config.output.sheets?.length ? config.output.sheets : [
    { sheetName: config.output.sheetName ?? 'Результат', table: legacyTable },
  ]).map(sheet => {
    const table = sheet.table ?? [];
    const joinedSheets = [baseSheet, ...(sheet.joins ?? []).map(join => join.sheet)];
    const sheetRows = rows.map(row => table.map(column => resolveColumn(column, row, joinedSheets, config, meta)));
    return { name: sheet.sheetName, headers: table.map(column => column.label), rows: sheetRows };
  });
  return makeExcelBlob(excelSheets);
}

/** Creates per-source SQLite tables, then executes the independent query/joins for each output sheet. */
export function buildOutputFromDatabase(
  db: OutputDatabase,
  sourceRows: Record<string, RawRow[]>,
  config: WorkbookProcessingConfig,
  meta?: WorkbookMeta,
): OutputBuildResult {
  logProcess({ process: 'buildOutput', message: 'Building output', details: { type: config.output.type } }, config.logging?.enabled !== false);
  createSourceTables(db, sourceRows, config);

  if (config.output.type !== 'excel') {
    const columns = config.output.table ?? [];
    const baseSheet = Object.keys(config.sheets)[0];
    const rows = executeTableOutput(db, { sheetName: config.output.sheetName ?? 'Результат', table: columns }, baseSheet, config);
    const data = rows.map(row => Object.fromEntries(columns.map(column => [column.name, resolveColumn(column, row, [baseSheet], config, meta)])));
    return { data: config.output.type === 'json' ? JSON.stringify(data, null, 2) : data, errors: [] };
  }

  const outputSheets = config.output.sheets?.length ? config.output.sheets : [{
    sheetName: config.output.sheetName ?? 'Результат', table: config.output.table ?? [],
  }];
  const excelSheets: ExcelSheetData[] = [];
  const errors: ProcessingError[] = [];
  const baseSheet = Object.keys(config.sheets)[0];

  for (const outputSheet of outputSheets) {
    try {
      if ('query' in outputSheet && typeof outputSheet.query === 'string') {
        const result = executeQuery(db, outputSheet.query);
        excelSheets.push({ name: outputSheet.sheetName, headers: result.headers, rows: result.rows.map(row => result.headers.map(header => row[header] ?? null)) });
      } else {
        const tableSheet = outputSheet as Extract<OutputSheet, { table: OutputColumn[] }>;
        const rows = executeTableOutput(db, tableSheet, baseSheet, config);
        const columns = tableSheet.table;
        excelSheets.push({
          name: tableSheet.sheetName,
          headers: columns.map(column => column.label),
          rows: rows.map(row => columns.map(column => resolveColumn(column, row, [baseSheet, ...(tableSheet.joins ?? []).map(join => join.sheet)], config, meta))),
        });
      }
    } catch (error) {
      const details = describeError(error);
      logProcess({
        process: 'error',
        message: 'Output sheet query failed',
        details: { sheetName: outputSheet.sheetName, query: 'query' in outputSheet ? outputSheet.query : undefined, ...details },
      }, config.logging?.enabled !== false);
      errors.push({
        phase: 'output', sheetId: outputSheet.sheetName,
        message: details.message,
      });
    }
  }

  return { data: excelSheets.length ? makeExcelBlob(excelSheets) : null, errors };
}

function createSourceTables(db: OutputDatabase, sourceRows: Record<string, RawRow[]>, config: WorkbookProcessingConfig): void {
  for (const [id, sheet] of Object.entries(config.sheets)) {
    const columns = sheet.structure.columns;
    const table = quote(`sheet_${id}`);
    db.run(`DROP TABLE IF EXISTS ${table}`);
    db.run(`CREATE TABLE ${table} (${columns.map(column => `${quote(column.key)} ${sqlType(column.type)}`).join(', ')})`);
    for (const row of sourceRows[id] ?? []) {
      db.run(`INSERT INTO ${table} VALUES (${columns.map(() => '?').join(', ')})`, columns.map(column => row[column.key] ?? null));
    }
  }
}

function executeTableOutput(db: OutputDatabase, outputSheet: Extract<OutputSheet, { table: OutputColumn[] }>, baseSheet: string, config: WorkbookProcessingConfig): RawRow[] {
  const joins = outputSheet.joins ?? [];
  const sheetIds = [baseSheet, ...joins.map(join => join.sheet)];
  const aliases = sheetIds.map((_, index) => `s${index}`);
  const selectedColumns = sheetIds.flatMap((id, index) => config.sheets[id].structure.columns.map(column =>
    `${aliases[index]}.${quote(column.key)} AS ${quote(`${aliases[index]}_${column.key}`)}`,
  ));
  let sql = `SELECT ${selectedColumns.join(', ')} FROM ${quote(`sheet_${baseSheet}`)} ${aliases[0]}`;
  for (const [index, join] of joins.entries()) {
    sql += ` ${join.type} JOIN ${quote(`sheet_${join.sheet}`)} ${aliases[index + 1]} ON ${aliases[0]}.${quote(join.leftKey)} = ${aliases[index + 1]}.${quote(join.rightKey)}`;
  }
  return executeQuery(db, sql).rows as RawRow[];
}

function executeQuery(db: OutputDatabase, query: string): { headers: string[]; rows: Array<Record<string, unknown>> } {
  const statement = db.prepare(query);
  try {
    const headers = statement.getColumnNames?.() ?? [];
    const rows: Array<Record<string, unknown>> = [];
    while (statement.step()) rows.push(statement.getAsObject());
    return { headers: headers.length ? headers : Object.keys(rows[0] ?? {}), rows };
  } finally {
    statement.free();
  }
}

function makeExcelBlob(sheets: ExcelSheetData[]): Blob {
  const workbook = XLSX.utils.book_new();
  for (const outputSheet of sheets) {
    const worksheet = XLSX.utils.aoa_to_sheet([outputSheet.headers, ...outputSheet.rows]);
    XLSX.utils.book_append_sheet(workbook, worksheet, outputSheet.name);
  }
  const bytes = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

function resolveColumn(column: OutputColumn, row: RawRow, joinedSheets: string[], config: WorkbookProcessingConfig, meta?: WorkbookMeta): unknown {
  const source = column.source;
  let value: unknown = null;
  if (source.kind === 'column') value = row[`s${joinedSheets.indexOf(source.sheet)}_${source.key}`] ?? null;
  else if (source.kind === 'workbookMetadata') value = source.key === 'fileName' ? meta?.fileName ?? null : Object.prototype.hasOwnProperty.call(config.meta.constants ?? {}, source.key) ? config.meta.constants![source.key] : meta?.constants?.[source.key] ?? null;
  else if (source.kind === 'sheetName') value = meta?.sheets?.[source.sheet]?.name ?? null;
  else value = meta?.sheets?.[source.sheet]?.metadata?.[source.key] ?? null;
  if (column.type === 'blank' || value === null || value === undefined) return null;
  if (column.type === 'string' || ['value', 'formula', 'error'].includes(column.type)) return String(value);
  if (column.type === 'number' && value !== '') {
    const number = typeof value === 'number' ? value : Number(value);
    return Number.isFinite(number) ? number : value;
  }
  if (column.type === 'boolean') {
    if (value === 1 || value === '1' || value === 'true' || value === 'TRUE') return true;
    if (value === 0 || value === '0' || value === 'false' || value === 'FALSE') return false;
  }
  if (['date', 'time', 'datetime'].includes(column.type) && typeof value === 'number') {
    const format = column.format ?? (column.type === 'date' ? 'yyyy-mm-dd' : column.type === 'time' ? 'hh:mm:ss' : 'yyyy-mm-dd hh:mm:ss');
    try { return XLSX.SSF.format(format.replace(/\.(?=[dmy])/gi, '\\.'), value); } catch { return value; }
  }
  return value;
}

function describeError(error: unknown): { name: string; message: string; stack?: string } {
  if (error instanceof Error) return { name: error.name, message: error.message, stack: error.stack };
  return { name: typeof error, message: String(error) };
}

function quote(identifier: string): string { return `"${identifier.replace(/"/g, '""')}"`; }
function sqlType(type: string): string { return type === 'number' ? 'REAL' : type === 'boolean' ? 'INTEGER' : type === 'auto' ? 'BLOB' : 'TEXT'; }
