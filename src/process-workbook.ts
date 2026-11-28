import initSqlJs from 'sql.js/dist/sql-asm.js';
import type { WorkbookProcessingConfig } from './config/config.js';
import { validateConfig } from './config/config-validator/index.js';
import { readWorkbook } from './io/read-workbook.js';
import { readSheetWithRowNumbers } from './io/read-sheet.js';
import { transform } from './pipeline/transform.js';
import { validatePhase } from './pipeline/validate-phase.js';
import { buildOutputFromDatabase } from './pipeline/build-output.js';
import type { ProcessingError, RawRow } from './processing/index.js';
import type { ProcessingResult, WorkbookMeta } from './result/index.js';
import { logProcess } from './pipeline/logger.js';
import * as XLSX from 'xlsx';

export async function processWorkbook(data: ArrayBuffer, config: WorkbookProcessingConfig, meta?: WorkbookMeta): Promise<ProcessingResult> {

  validateConfig(config);
  const loggingEnabled = config.logging?.enabled !== false;
  logProcess({ process: 'processWorkbook', message: 'Processing started' }, loggingEnabled);
  const workbook = readWorkbook(data);
  logProcess({ process: 'readWorkbook', message: 'Workbook read', details: { sheetCount: workbook.SheetNames.length } }, loggingEnabled);

  const effectiveMeta: WorkbookMeta = { ...meta, sheets: { ...meta?.sheets } };

  for (const [id, sheet] of Object.entries(config.sheets)) {
    effectiveMeta.sheets![id] = { 
      ...effectiveMeta.sheets?.[id], 
      name: effectiveMeta.sheets?.[id]?.name ?? workbook.SheetNames[sheet.structure.sheetIndex] };
  }

  const SQL = await initSqlJs();
  const db = new SQL.Database();
  const output: Record<string, RawRow[]> = {};
  const errors: ProcessingError[] = [];
  
  try {
    db.run('CREATE TABLE rows (sheet_id TEXT NOT NULL, row_index INTEGER NOT NULL, payload TEXT NOT NULL)');

    for (const [sheetId, sheet] of Object.entries(config.sheets)) {
      logProcess({ process: 'readSheet', message: 'Reading sheet', details: { sheetId } }, loggingEnabled);
      const raw = readSheetWithRowNumbers(workbook, sheet.structure, sheet.read);

      for (let i = 0; i < raw.length; i++) {
        db.run('INSERT INTO rows VALUES (?, ?, ?)', [sheetId, i, JSON.stringify(raw[i])]);
      }

      const storedRaw = readStoredRows(db, sheetId);
      const pre = validatePhase(storedRaw, sheet.validation.pre, 'pre', sheet.validation.strict, sheetId, loggingEnabled, config.language ?? 'en');
      errors.push(...pre.errors);

      if (pre.stopped || (config.failFast && pre.errors.length)) break;

      const normalized = transform(pre.rows, sheet.options, sheet.transformations, loggingEnabled);
      const post = validatePhase(normalized, sheet.validation.post, 'post', sheet.validation.strict, sheetId, loggingEnabled, config.language ?? 'en');
      errors.push(...post.errors);
      
      db.run('DELETE FROM rows WHERE sheet_id = ?', [sheetId]);
      post.rows.forEach((row, index) => db.run('INSERT INTO rows VALUES (?, ?, ?)', [sheetId, index, JSON.stringify(row)]));
      output[sheetId] = readStoredRows(db, sheetId);

      if (post.stopped || (config.failFast && post.errors.length)) break;
    }

    const outputResult = buildOutputFromDatabase(db, output, config, effectiveMeta);
    errors.push(...outputResult.errors);

    const errorsWithHeaders = errors.map(error => {
      const sheet = config.sheets[error.sheetId];
      const column = sheet?.structure.columns.find(item => item.key === error.columnKey);
      if (!sheet || !column || error.columnKey === undefined) return error;
      const worksheetName = workbook.SheetNames[sheet.structure.sheetIndex];
      const worksheet = worksheetName ? workbook.Sheets[worksheetName] : undefined;
      if (!worksheet) return error;
      const columnHeader = sheet.structure.headerRow === undefined
        ? undefined
        : readHeaderCell(worksheet, sheet.structure.headerRow, column.index);
      const subHeader = sheet.structure.headerRow === undefined || sheet.structure.subHeaderRow === undefined
        ? undefined
        : readHeaderCell(worksheet, sheet.structure.subHeaderRow, column.index);
      return { ...error, ...(columnHeader ? { columnHeader } : {}), ...(subHeader ? { subHeader } : {}) };
    });
    for (const error of errorsWithHeaders) {
      logProcess({ process: 'error', message: 'Workbook processing issue', details: {
        phase: error.phase, sheetId: error.sheetId, row: error.row,
        column: formatErrorColumn(error), message: error.message,
      } }, loggingEnabled);
    }

    const result = {
      data: outputResult.data, errors: errorsWithHeaders,
      ...(config.meta.includeMetadata ? { meta: effectiveMeta } : {}),
      ...(config.debug?.includeDatabase ? { database: readDatabaseSnapshot(db) } : {})
    };
    logProcess({ process: 'processWorkbook', message: 'Processing complete', details: { errorCount: errors.length } }, loggingEnabled);
    return result;
  } finally { db.close(); }
}

function readHeaderCell(worksheet: XLSX.WorkSheet, row: number, column: number): string | undefined {
  const cell = worksheet[XLSX.utils.encode_cell({ r: row, c: column })];
  if (!cell) return undefined;
  const value = cell.v === undefined ? '' : XLSX.utils.format_cell(cell);
  return value.trim() || undefined;
}

function formatErrorColumn(error: ProcessingError): string | undefined {
  if (!error.columnKey) return undefined;
  const labels = [error.columnHeader, error.subHeader].filter((value): value is string => Boolean(value));
  return labels.length ? `${labels.join(' · ')} (${error.columnKey})` : error.columnKey;
}

function quote(identifier: string): string { 
  return `"${identifier.replace(/"/g, '""')}"`; 
}

function readDatabaseSnapshot(db: { prepare(sql: string): { step(): boolean; getAsObject(): { [key: string]: unknown }; free(): void } }): { tables: { name: string; columns: string[]; rows: Record<string, unknown>[] }[] } {
  const tables: { 
    name: string; 
    columns: string[]; 
    rows: Record<string, unknown>[] 
  }[] = [];

  const names = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name");
  const tableNames: string[] = [];

  while (names.step()) 
    tableNames.push(String(names.getAsObject().name));

  names.free();

  for (const name of tableNames) {
    const info = db.prepare(`PRAGMA table_info(${quote(name)})`);
    const columns: string[] = [];

    while (info.step()) 
      columns.push(String(info.getAsObject().name));
    info.free();

    const statement = db.prepare(`SELECT * FROM ${quote(name)}`);
    const rows: Record<string, unknown>[] = [];

    while (statement.step()) 
      rows.push(statement.getAsObject());
    statement.free();
    tables.push({ name, columns, rows });
  }
  return { tables };
}
function readStoredRows(db: { prepare(sql: string): { bind(values: unknown[]): boolean; step(): boolean; getAsObject(): { [key: string]: unknown }; free(): void } }, id: string): RawRow[] {
  const stmt = db.prepare('SELECT payload FROM rows WHERE sheet_id = ? ORDER BY row_index');
  stmt.bind([id]); 
  const rows: RawRow[] = [];

  while (stmt.step()) 
    rows.push(JSON.parse(String(stmt.getAsObject().payload)) as RawRow);
  stmt.free(); 
  return rows;
}
