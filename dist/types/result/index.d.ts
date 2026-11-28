import type { ProcessingError } from '../processing/index.js';
export interface WorkbookMeta {
    fileName?: string;
    constants?: Record<string, string | number | boolean | null>;
    sheets?: Record<string, {
        name?: string;
        metadata?: Record<string, string | number | boolean | null>;
    }>;
}
export interface DatabaseTableSnapshot {
    name: string;
    columns: string[];
    rows: Record<string, unknown>[];
}
export interface DatabaseSnapshot {
    tables: DatabaseTableSnapshot[];
}
export interface ProcessingResult {
    data: unknown;
    errors: ProcessingError[];
    meta?: WorkbookMeta;
    database?: DatabaseSnapshot;
}
//# sourceMappingURL=index.d.ts.map