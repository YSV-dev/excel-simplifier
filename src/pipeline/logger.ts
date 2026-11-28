export type LogLevel = 'info' | 'error';
export interface ProcessLog { process: string; message: string; details?: Record<string, unknown> }

export const messages = {
  en: { start: 'Processing started', read: 'Workbook read', readingSheet: 'Reading sheet', transform: 'Starting row transformations', validationStart: 'Starting validation', validationComplete: 'Validation complete', build: 'Building output', complete: 'Processing complete', readingFile: 'Reading file' },
  ru: { start: 'Обработка начата', read: 'Книга прочитана', readingSheet: 'Чтение листа', transform: 'Преобразование строк', validationStart: 'Проверка данных', validationComplete: 'Проверка завершена', build: 'Формирование результата', complete: 'Обработка завершена', readingFile: 'Чтение файла' },
} as const;

export function localizedMessage(key: keyof typeof messages.en, language: 'en' | 'ru' = 'en'): string {
  return messages[language][key];
}

/** Central console logging hook for every pipeline process. */
export function logProcess(entry: ProcessLog, enabled = true): void {
  if (!enabled) return;
  const payload = { process: entry.process, message: entry.message, ...entry.details };
  if (entry.process === 'error') console.error('[excel-tools]', payload);
  else console.info('[excel-tools]', payload);
}
