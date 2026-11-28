import * as XLSX from 'xlsx';
import type { SheetReadOptions, SheetStructure } from '../config/config.js';
import { type RawRow } from '../processing/index.js';
export declare function readSheet(workbook: XLSX.WorkBook, sheet: SheetStructure, options?: SheetReadOptions): RawRow[];
export declare function readSheetWithRowNumbers(workbook: XLSX.WorkBook, sheet: SheetStructure, options?: SheetReadOptions): RawRow[];
//# sourceMappingURL=read-sheet.d.ts.map