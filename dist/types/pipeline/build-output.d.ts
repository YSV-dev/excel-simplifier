import type { WorkbookProcessingConfig } from '../config/config.js';
import type { ProcessingError, RawRow } from '../processing/index.js';
import type { WorkbookMeta } from '../result/index.js';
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
export interface OutputBuildResult {
    data: unknown;
    errors: ProcessingError[];
}
/** Low-level builder for already joined rows. SQL-backed processing uses buildOutputFromDatabase. */
export declare function buildOutput(rows: RawRow[], config: WorkbookProcessingConfig, meta?: WorkbookMeta): unknown;
/** Creates per-source SQLite tables, then executes the independent query/joins for each output sheet. */
export declare function buildOutputFromDatabase(db: OutputDatabase, sourceRows: Record<string, RawRow[]>, config: WorkbookProcessingConfig, meta?: WorkbookMeta): OutputBuildResult;
export {};
//# sourceMappingURL=build-output.d.ts.map