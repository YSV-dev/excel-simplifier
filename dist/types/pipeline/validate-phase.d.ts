import type { SheetValidationPhase } from '../config/config.js';
import { type PhaseResult, type RawRow } from '../processing/index.js';
export declare function validatePhase(rows: RawRow[], rules: SheetValidationPhase, phase: 'pre' | 'post', strict: boolean, sheetId?: string, loggingEnabled?: boolean, language?: 'en' | 'ru'): PhaseResult;
//# sourceMappingURL=validate-phase.d.ts.map