export type RawValue = string | number | boolean | null | undefined;
export type RawRow = Record<string, RawValue>;
/** Internal metadata key used to preserve the original 1-based Excel row number. */
export declare const SOURCE_ROW_NUMBER = "__sourceRowNumber";
export interface ProcessingError {
    phase: 'pre' | 'transform' | 'post' | 'output';
    sheetId: string;
    row?: number;
    columnKey?: string;
    columnHeader?: string;
    subHeader?: string;
    message: string;
}
export interface PhaseResult {
    rows: RawRow[];
    errors: ProcessingError[];
    stopped: boolean;
}
//# sourceMappingURL=index.d.ts.map