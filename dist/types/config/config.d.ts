export declare enum OutputType {
    Excel = "excel",
    Json = "json",
    Object = "object"
}
export declare enum ColumnType {
    Auto = "auto",
    Number = "number",
    String = "string",
    Boolean = "boolean",
    Date = "date",
    Time = "time",
    DateTime = "datetime",
    Value = "value",
    Formula = "formula",
    Error = "error",
    Blank = "blank"
}
export type ColumnValueType = 'auto' | 'number' | 'string' | 'boolean' | 'date' | 'time' | 'datetime' | 'value' | 'formula' | 'error' | 'blank';
export declare enum TransformationType {
    toUpperCase = "toUpperCase",
    toLowerCase = "toLowerCase",
    substring = "substring",
    trim = "trim",
    replace = "replace",
    toNumber = "toNumber",
    concat = "concat",
    split = "split",
    trimStart = "trimStart",
    trimEnd = "trimEnd",
    padStart = "padStart",
    padEnd = "padEnd",
    toDate = "toDate",
    toBoolean = "toBoolean",
    removeSubstring = "removeSubstring",
    ifNullPaste = "ifNullPaste",
    calc = "calc"
}
/** Validation strings accept isNotNull, isDate(format), inRange(min,max), dateRange(min,max,format), and named validators. */
export declare enum ValidationRuleType {
    isNotNull = "isNotNull",
    isDate = "isDate",
    inRange = "inRange",
    dateRange = "dateRange",
    isEmail = "isEmail",
    isPhone = "isPhone",
    minLength = "minLength",
    maxLength = "maxLength",
    minValue = "minValue",
    maxValue = "maxValue",
    regex = "regex",
    isTime = "isTime",
    startWith = "startWith",
    endWith = "endWith",
    isNumber = "isNumber",
    isFloat = "isFloat",
    isInt = "isInt",
    inArray = "inArray"
}
export declare enum JoinType {
    Inner = "INNER",
    Left = "LEFT"
}
export declare enum ValidationPhase {
    Pre = "pre",
    Post = "post"
}
export interface SheetColumn {
    key: string;
    index: number;
    type: ColumnValueType;
    format?: string;
}
export type SheetConditionOperator = 'equals' | 'notEquals' | 'contains' | 'notContains' | 'startsWith' | 'endsWith' | 'greaterThan' | 'greaterThanOrEqual' | 'lessThan' | 'lessThanOrEqual' | 'in' | 'notIn' | 'isEmpty' | 'isNotEmpty';
export interface SheetCondition {
    column: string;
    operator: SheetConditionOperator;
    value?: string | number | boolean | null | Array<string | number | boolean | null>;
}
export interface SheetReadOptions {
    conditions?: SheetCondition[];
    mode?: 'all' | 'any';
}
export interface SheetStructure {
    sheetIndex: number;
    dataStartRow: number;
    headerRow?: number;
    subHeaderRow?: number;
    columns: SheetColumn[];
}
export interface SheetOptions {
    skipEmptyRows: boolean;
    trim: boolean;
    nullifyEmpty: boolean;
}
export interface SheetTransformations {
    [columnKey: string]: TransformationType[] | string[];
}
export interface SheetValidationPhase {
    [columnKey: string]: string[];
}
export interface SheetValidation {
    strict: boolean;
    pre: SheetValidationPhase;
    post: SheetValidationPhase;
}
export interface SheetOutputTarget {
    keyField?: string;
    sheetName?: string;
}
export type OutputSource = {
    kind: 'column';
    sheet: string;
    key: string;
} | {
    kind: 'workbookMetadata';
    key: string;
} | {
    kind: 'sheetMetadata';
    sheet: string;
    key: string;
} | {
    kind: 'sheetName';
    sheet: string;
};
export interface OutputColumn {
    name: string;
    type: ColumnValueType;
    label: string;
    source: OutputSource;
    format?: string;
}
export interface OutputJoin {
    sheet: string;
    leftKey: string;
    rightKey: string;
    type: JoinType | 'INNER' | 'LEFT';
}
export type OutputSheet = {
    sheetName: string;
    table: OutputColumn[];
    joins?: OutputJoin[];
    query?: never;
} | {
    sheetName: string;
    query: string;
    table?: never;
    joins?: never;
};
export interface OutputConfig {
    type: OutputType | 'excel' | 'json' | 'object';
    table?: OutputColumn[];
    sheets?: OutputSheet[];
    sheetName?: string;
}
export interface DebugConfig {
    includeDatabase?: boolean;
}
export type Language = 'en' | 'ru';
export interface LoggingConfig {
    enabled?: boolean;
}
export interface SheetConfig {
    structure: SheetStructure;
    read?: SheetReadOptions;
    options: SheetOptions;
    transformations: SheetTransformations;
    validation: SheetValidation;
    output: SheetOutputTarget;
}
export interface WorkbookProcessingConfig {
    output: OutputConfig;
    failFast: boolean;
    sheets: Record<string, SheetConfig>;
    meta: {
        includeMetadata: boolean;
        constants?: Record<string, string | number | boolean | null>;
    };
    language?: Language;
    debug?: DebugConfig;
    logging?: LoggingConfig;
}
/** Named parameter objects keep orchestration signatures readable as options grow. */
export interface ProcessWorkbookParams {
    data: ArrayBuffer;
    config: WorkbookProcessingConfig;
    meta?: import('../result/index.js').WorkbookMeta;
}
export interface ValidatePhaseParams {
    rows: import('../processing/index.js').RawRow[];
    rules: SheetValidationPhase;
    phase: 'pre' | 'post';
    strict: boolean;
    sheetId?: string;
}
export interface TransformParams {
    rows: import('../processing/index.js').RawRow[];
    options: SheetOptions;
    transformations: SheetTransformations;
}
export interface BuildOutputParams {
    rows: import('../processing/index.js').RawRow[];
    config: WorkbookProcessingConfig;
    meta?: import('../result/index.js').WorkbookMeta;
}
//# sourceMappingURL=config.d.ts.map