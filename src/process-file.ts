import type { WorkbookProcessingConfig } from './config/config.js';
import { processWorkbook } from './process-workbook.js';
import type { ProcessingResult } from './result/index.js';
import { logProcess } from './pipeline/logger.js';

export function processFile(file: File, config: WorkbookProcessingConfig): Promise<ProcessingResult> {
  const enabled = config.logging?.enabled !== false;
  logProcess({ process: 'processFile', message: 'Reading file', details: { fileName: file.name, size: file.size } }, enabled);
  return file.arrayBuffer().then(data => processWorkbook(data, config, { fileName: file.name }));
}
