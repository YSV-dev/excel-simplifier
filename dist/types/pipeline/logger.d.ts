export type LogLevel = 'info' | 'error';
export interface ProcessLog {
    process: string;
    message: string;
    details?: Record<string, unknown>;
}
export declare const messages: {
    readonly en: {
        readonly start: "Processing started";
        readonly read: "Workbook read";
        readonly readingSheet: "Reading sheet";
        readonly transform: "Starting row transformations";
        readonly validationStart: "Starting validation";
        readonly validationComplete: "Validation complete";
        readonly build: "Building output";
        readonly complete: "Processing complete";
        readonly readingFile: "Reading file";
    };
    readonly ru: {
        readonly start: "Обработка начата";
        readonly read: "Книга прочитана";
        readonly readingSheet: "Чтение листа";
        readonly transform: "Преобразование строк";
        readonly validationStart: "Проверка данных";
        readonly validationComplete: "Проверка завершена";
        readonly build: "Формирование результата";
        readonly complete: "Обработка завершена";
        readonly readingFile: "Чтение файла";
    };
};
export declare function localizedMessage(key: keyof typeof messages.en, language?: 'en' | 'ru'): string;
/** Central console logging hook for every pipeline process. */
export declare function logProcess(entry: ProcessLog, enabled?: boolean): void;
//# sourceMappingURL=logger.d.ts.map