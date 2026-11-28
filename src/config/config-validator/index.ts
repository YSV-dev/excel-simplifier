import type { SheetConfig, WorkbookProcessingConfig } from '../config.js';
import { ColumnType } from '../config.js';
const supportedColumnTypes: string[] = Object.values(ColumnType);
import { transformFactories } from '../../pipeline/transforms/index.js';
import { validateValidationRule } from '../validation-rule.js';
import { validateReadCondition } from '../read-condition.js';
import { SOURCE_ROW_NUMBER } from '../../processing/index.js';
import {
  ConfigValidationError,
  type ConfigIssue,
} from './exceptions/config-validation-error.js';

export { ConfigValidationError } from './exceptions/config-validation-error.js';
export type { ConfigIssue } from './exceptions/config-validation-error.js';

export function validateConfig(config: WorkbookProcessingConfig): void {
  const issues: ConfigIssue[] = [];

  const issue = (path: string, message: string): void => {
    issues.push({ path, message });
  };

  if (!config || typeof config !== 'object') {
    throw new ConfigValidationError([
      { path: 'config', message: 'Must be an object' },
    ]);
  }

  if (!config.output || typeof config.output !== 'object' || !['excel', 'json', 'object'].includes(config.output.type)) {
    issue('output.type', 'Must be excel, json, or object');
  } else {
    validateOutputConfig(config, issue);
  }

  if (typeof config.failFast !== 'boolean') {
    issue('failFast', 'Must be a boolean');
  }

  if (config.debug !== undefined && (!config.debug || typeof config.debug.includeDatabase !== 'boolean')) {
    issue('debug.includeDatabase', 'Must be a boolean when debug is provided');
  }

  if (config.logging !== undefined && (!config.logging || typeof config.logging.enabled !== 'boolean')) {
    issue('logging.enabled', 'Must be a boolean when logging is provided');
  }
  if (config.language !== undefined && !['en', 'ru'].includes(config.language)) issue('language', 'Must be en or ru');

  if (!config.meta || typeof config.meta.includeMetadata !== 'boolean') {
    issue('meta.includeMetadata', 'Must be a boolean');
  }
  if (config.meta?.constants !== undefined && (!config.meta.constants || typeof config.meta.constants !== 'object' || Array.isArray(config.meta.constants))) issue('meta.constants', 'Must be an object');
  for (const [key, value] of Object.entries(config.meta?.constants ?? {})) {
    if (!key || !['string', 'number', 'boolean'].includes(typeof value) && value !== null) issue(`meta.constants.${key}`, 'Must be a string, number, boolean, or null');
  }

  if (
    !config.sheets ||
    typeof config.sheets !== 'object' ||
    Object.keys(config.sheets).length === 0
  ) {
    issue('sheets', 'Must be a non-empty object');
  }

  for (const [id, sheet] of Object.entries(config.sheets ?? {})) {
    validateSheet(id, sheet, config, issue);
  }

  if (issues.length) {
    throw new ConfigValidationError(issues);
  }
}

function validateOutputConfig(
  config: WorkbookProcessingConfig,
  issue: (path: string, message: string) => void,
): void {
  const output = config.output;
  const baseSheet = Object.keys(config.sheets ?? {})[0];
  const legacyTable = output.table;
  const outputSheets = output.sheets;

  if (Object.prototype.hasOwnProperty.call(output as object, 'joins')) {
    issue('output.joins', 'Move joins into the corresponding output.sheets item');
  }
  if (legacyTable !== undefined && outputSheets !== undefined) {
    issue('output', 'Use either output.table or output.sheets, not both');
  }
  if (output.type !== 'excel' && outputSheets !== undefined) {
    issue('output.sheets', 'Output sheets are only supported for excel output');
  }
  if (output.type === 'excel' && legacyTable === undefined && outputSheets === undefined) {
    issue('output.sheets', 'Excel output requires output.sheets or output.table');
  }
  if (output.type !== 'excel' && legacyTable === undefined) {
    issue('output.table', 'A non-empty table is required for json and object output');
  }

  if (legacyTable !== undefined) {
    validateOutputColumns(legacyTable, 'output.table', [], config, issue);
  }
  if (outputSheets === undefined) return;
  if (!Array.isArray(outputSheets) || outputSheets.length === 0) {
    issue('output.sheets', 'Must be a non-empty array');
    return;
  }

  const names = new Set<string>();
  for (const [index, sheet] of outputSheets.entries()) {
    const path = `output.sheets[${index}]`;
    if (!sheet || typeof sheet !== 'object') {
      issue(path, 'Must be an object');
      continue;
    }
    if (typeof sheet.sheetName !== 'string' || !sheet.sheetName.trim()) {
      issue(`${path}.sheetName`, 'Must be a non-empty string');
    } else if (names.has(sheet.sheetName)) {
      issue(`${path}.sheetName`, 'Must be unique');
    } else names.add(sheet.sheetName);

    const hasTable = Array.isArray(sheet.table);
    const hasQuery = typeof sheet.query === 'string' && sheet.query.trim().length > 0;
    if (hasTable === hasQuery) {
      issue(path, 'Specify exactly one of table or query');
      continue;
    }
    if (hasTable) {
      if (sheet.table!.length === 0) issue(`${path}.table`, 'Must be a non-empty array');
      const rawJoins: unknown = sheet.joins;
      if (rawJoins !== undefined && !Array.isArray(rawJoins)) issue(`${path}.joins`, 'Must be an array');
      const joins = Array.isArray(rawJoins) ? rawJoins as import('../config.js').OutputJoin[] : [];
      validateOutputJoins(joins, `${path}.joins`, baseSheet, config, issue);
      validateOutputColumns(sheet.table!, `${path}.table`, joins.map(join => join.sheet), config, issue);
    } else if (sheet.joins !== undefined) {
      issue(`${path}.joins`, 'Joins are not allowed when query is used');
    }
  }
}

function validateOutputColumns(
  columns: import('../config.js').OutputColumn[],
  path: string,
  joinedSheets: string[],
  config: WorkbookProcessingConfig,
  issue: (path: string, message: string) => void,
): void {
  if (!Array.isArray(columns) || columns.length === 0) {
    issue(path, 'Must be a non-empty array');
    return;
  }
  const names = new Set<string>();
  const baseSheet = Object.keys(config.sheets ?? {})[0];
  for (const [index, column] of columns.entries()) {
    const columnPath = `${path}[${index}]`;
    if (!column || typeof column.name !== 'string' || !column.name) issue(`${columnPath}.name`, 'Must be a non-empty string');
    else if (names.has(column.name)) issue(`${columnPath}.name`, 'Must be unique');
    else names.add(column.name);
    if (!supportedColumnTypes.includes(column?.type)) issue(`${columnPath}.type`, 'Unsupported column type');
    if (column?.format !== undefined && (typeof column.format !== 'string' || !column.format)) issue(`${columnPath}.format`, 'Must be a non-empty Excel number format string');
    if (!column || typeof column.label !== 'string' || !column.label) issue(`${columnPath}.label`, 'Must be a non-empty string');
    if (!column?.source || !['column', 'workbookMetadata', 'sheetMetadata', 'sheetName'].includes(column.source.kind)) {
      issue(`${columnPath}.source`, 'Unsupported source');
      continue;
    }
    if ('sheet' in column.source && !config.sheets?.[column.source.sheet]) issue(`${columnPath}.source.sheet`, 'Unknown sheet');
    if (column.source.kind === 'column') {
      const source = column.source;
      const sourceConfig = config.sheets?.[source.sheet];
      if (!sourceConfig?.structure.columns.some(sourceColumn => sourceColumn.key === source.key)) issue(`${columnPath}.source.key`, 'Unknown sheet column');
      if (source.sheet !== baseSheet && !joinedSheets.includes(source.sheet)) issue(`${columnPath}.source.sheet`, 'Sheet must be included in this output sheet joins');
    }
  }
}

function validateOutputJoins(
  joins: import('../config.js').OutputJoin[],
  path: string,
  baseSheet: string | undefined,
  config: WorkbookProcessingConfig,
  issue: (path: string, message: string) => void,
): void {
  if (!Array.isArray(joins)) {
    issue(path, 'Must be an array');
    return;
  }
  const seen = new Set<string>();
  for (const [index, join] of joins.entries()) {
    const joinPath = `${path}[${index}]`;
    if (!join || typeof join !== 'object') {
      issue(joinPath, 'Must be an object');
      continue;
    }
    if (!config.sheets?.[join.sheet]) issue(`${joinPath}.sheet`, 'Unknown sheet');
    if (join.sheet === baseSheet) issue(`${joinPath}.sheet`, 'Cannot join the base sheet to itself');
    if (seen.has(join.sheet)) issue(`${joinPath}.sheet`, 'A sheet can only be joined once per output sheet');
    seen.add(join.sheet);
    if (!['INNER', 'LEFT'].includes(join.type)) issue(`${joinPath}.type`, 'Must be INNER or LEFT');
    if (!baseSheet || !config.sheets?.[baseSheet]?.structure.columns.some(column => column.key === join.leftKey)) issue(`${joinPath}.leftKey`, 'Unknown key in the base sheet');
    if (!config.sheets?.[join.sheet]?.structure.columns.some(column => column.key === join.rightKey)) issue(`${joinPath}.rightKey`, 'Unknown key in the joined sheet');
  }
}

function validateSheet(
  id: string,
  s: SheetConfig,
  config: WorkbookProcessingConfig,
  issue: (path: string, message: string) => void
): void {
  const p = `sheets.${id}`;

  if (!s || typeof s !== 'object') {
    issue(p, 'Must be an object');
    return;
  }

  const structure = s.structure;

  if (
    !structure ||
    !Number.isInteger(structure.sheetIndex) ||
    structure.sheetIndex < 0
  ) {
    issue(`${p}.structure.sheetIndex`, 'Must be a non-negative integer');
  }

  if (structure?.headerRow !== undefined && (!Number.isInteger(structure.headerRow) || structure.headerRow < 0)) {
    issue(`${p}.structure.headerRow`, 'Must be a non-negative integer');
  }

  if (structure?.subHeaderRow !== undefined && (!Number.isInteger(structure.subHeaderRow) || structure.subHeaderRow < 0)) {
    issue(`${p}.structure.subHeaderRow`, 'Must be a non-negative integer');
  }

  if (
    !structure ||
    !Number.isInteger(structure.dataStartRow) ||
    structure.dataStartRow < 0 ||
    structure.dataStartRow <= (structure.headerRow ?? -1) ||
    (structure.subHeaderRow !== undefined && structure.dataStartRow <= structure.subHeaderRow)
  ) {
    issue(`${p}.structure.dataStartRow`, 'Must be greater than headerRow and subHeaderRow when specified');
  }

  const columns = structure?.columns;

  if (!Array.isArray(columns) || columns.length === 0) {
    issue(`${p}.structure.columns`, 'Must be a non-empty array');
  }

  const keys = new Set<string>();

  for (const [i, c] of (columns ?? []).entries()) {
    if (!c || typeof c.key !== 'string' || !c.key) {
      issue(`${p}.structure.columns[${i}].key`, 'Must be a non-empty string');
    } else if (c.key === SOURCE_ROW_NUMBER) {
      issue(`${p}.structure.columns[${i}].key`, 'This column key is reserved for internal row metadata');
    } else if (keys.has(c.key)) {
      issue(`${p}.structure.columns[${i}].key`, 'Must be unique');
    } else {
      keys.add(c.key);
    }

    if (!Number.isInteger(c?.index) || c.index < 0) {
      issue(
        `${p}.structure.columns[${i}].index`,
        'Must be a non-negative integer'
      );
    }

    if (!supportedColumnTypes.includes(c?.type)) {
      issue(`${p}.structure.columns[${i}].type`, 'Unsupported column type');
    }
    if (c?.format !== undefined && (typeof c.format !== 'string' || !c.format)) {
      issue(`${p}.structure.columns[${i}].format`, 'Must be a non-empty Excel number format string');
    }
  }

  if (s.read !== undefined) {
    if (!s.read || typeof s.read !== 'object') issue(`${p}.read`, 'Must be an object');
    if (s.read?.mode !== undefined && !['all', 'any'].includes(s.read.mode)) issue(`${p}.read.mode`, 'Must be all or any');
    if (s.read?.conditions !== undefined && !Array.isArray(s.read.conditions)) issue(`${p}.read.conditions`, 'Must be an array');
    for (const [i, condition] of (s.read?.conditions ?? []).entries()) {
      const cp = `${p}.read.conditions[${i}]`;
      if (!condition || typeof condition !== 'object') {
        issue(cp, 'Must be an object');
        continue;
      }
      if (!keys.has(condition.column)) issue(`${cp}.column`, 'Unknown column');
      const conditionProblem = validateReadCondition(condition.operator);
      if (conditionProblem) issue(`${cp}.operator`, conditionProblem);
      if (Object.prototype.hasOwnProperty.call(condition, 'value')) issue(`${cp}.value`, 'Remove value and put the argument(s) inside operator parentheses');
    }
  }

  if (
    !s.options ||
    ['skipEmptyRows', 'trim', 'nullifyEmpty'].some(
      (k) =>
        typeof (s.options as unknown as Record<string, unknown>)?.[k] !==
        'boolean'
    )
  ) {
    issue(`${p}.options`, 'All options must be booleans');
  }

  if (!s.validation || typeof s.validation.strict !== 'boolean') {
    issue(`${p}.validation.strict`, 'Must be a boolean');
  }

  for (const phase of ['pre', 'post'] as const) {
    for (const [key, rules] of Object.entries(s.validation?.[phase] ?? {})) {
      if (!keys.has(key)) {
        issue(`${p}.validation.${phase}.${key}`, 'Unknown column');
      }
      if (!Array.isArray(rules)) {
        issue(`${p}.validation.${phase}.${key}`, 'Must be an array of validation rules');
        continue;
      }
      for (const [index, rule] of rules.entries()) {
        const problem = validateValidationRule(rule);
        if (problem) issue(`${p}.validation.${phase}.${key}[${index}]`, problem);
      }
    }
  }

  for (const [key, transforms] of Object.entries(s.transformations ?? {})) {
    if (!keys.has(key)) {
      issue(`${p}.transformations.${key}`, 'Unknown column');
    }
    if (
      !Array.isArray(transforms) ||
      transforms.some((t) => !transformFactories[t.trim().split('(')[0]])
    ) {
      issue(`${p}.transformations.${key}`, 'Unsupported transformation');
    }
  }

  if (!s.output || typeof s.output !== 'object') {
    issue(`${p}.output`, 'Must be an object');
  } else {
    if (config.output?.type === 'excel' && s.output.keyField !== undefined) {
      issue(
        `${p}.output.keyField`,
        'Only supported for json or object output'
      );
    }

    if (config.output?.type !== 'excel' && s.output.sheetName !== undefined) {
      issue(`${p}.output.sheetName`, 'Only supported for excel output');
    }

    if (s.output.keyField !== undefined && typeof s.output.keyField !== 'string') {
      issue(`${p}.output.keyField`, 'Must be a string');
    }

    if (s.output.sheetName !== undefined && typeof s.output.sheetName !== 'string') {
      issue(`${p}.output.sheetName`, 'Must be a string');
    }
  }
}
