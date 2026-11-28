# Документация внешнего API библиотеки `excel-tools`

Документ описывает **публичные функции и типы** библиотеки `excel-tools` для интеграции в браузерную страницу/приложение. Внутренняя реализация (чтение XLSX, SQLite, пайплайн) здесь не рассматривается.

> Конфигурация обработки (`WorkbookProcessingConfig`, структура `sheets`, правила `output.sheets`, `validation` и `transformations` и т.п.) считается **отдельным параметром**. Её детальное описание вынесено в отдельную документацию (`CONFIGURATION.md`) и в этом документе не дублируется.

## Подключение

Библиотека собирается в браузерный bundle (`dist/excel-tools.js`) и экспортирует глобальный объект `ExcelTools` (см. `package.json`: `--global-name=ExcelTools`). Для ESM/TypeScript-проектов используются обычные экспорты из пакета и типы из `dist/types`.

```html
<script src="../dist/excel-tools.js"></script>
<script>
  // Глобальный API:
  // ExcelTools.processFile(...)
  // ExcelTools.processWorkbook(...)
  // ExcelTools.validateConfig(...)
</script>
```

## Основной сценарий использования

Типичный поток на странице:

1. Получить файл от пользователя (`<input type="file">` → `File`).
2. Подготовить объект `config` (конфигурация парсинга/обработки; описание отдельно).
3. (Опционально) заранее проверить конфиг через `validateConfig(config)`, чтобы показать понятные ошибки до обработки файла.
4. Вызвать `await ExcelTools.processFile(file, config)`.
5. Обработать `ProcessingResult`: вывести `data`, показать `errors`, при необходимости использовать `meta`/`database`.
6. Если `output.type` = `excel`, `result.data` — `Blob` (XLSX); его можно скачать через `URL.createObjectURL`.
   Для нескольких вкладок задайте `output.sheets`; каждый лист задаёт `table` с собственными `joins` либо SQL `query`. Схема описана в [CONFIGURATION.md](CONFIGURATION.md).

## Главные функции

### `processFile(file, config): Promise<ProcessingResult>`

Основная точка входа для браузера.

- **`file`**: `File` — выбранный пользователем файл (`.xlsx`, `.xls`, `.csv`).
- **`config`**: `WorkbookProcessingConfig` — конфигурация обработки (отдельный параметр).
- **Возврат**: `Promise<ProcessingResult>`.

Поведение:
- Асинхронная функция; всегда вызывать с `await`/`.then()`.
- Читает файл и запускает полный конвейер обработки.
- Имя файла используется в метаданных (доступно в результате/источниках метаданных книги, если это предусмотрено конфигом/результатом).
- Ошибки **конфигурации** приводят к reject/исключению (см. `validateConfig` / `ConfigValidationError`).
- Ошибки **данных/строк** обычно попадают в `result.errors`, а проблемные строки исключаются из дальнейших этапов (точная семантика зависит от настроек `failFast`/`strict` в конфиге).

Пример:

```js
const file = input.files[0];
try {
  const result = await ExcelTools.processFile(file, config);
  renderResult(result);
} catch (err) {
  renderFatalError(err);
}
```

### `processWorkbook(data, config, meta?): Promise<ProcessingResult>`

Низкоуровневый вариант, если у вас уже есть содержимое книги как `ArrayBuffer`.

- **`data`**: `ArrayBuffer` — данные книги.
- **`config`**: `WorkbookProcessingConfig`.
- **`meta?`**: `WorkbookMeta` — необязательные метаданные книги/листов (например, `fileName`, `sheets[id].name/metadata`).
- **Возврат**: `Promise<ProcessingResult>`.

Используйте `processFile`, если работаете с `<input type="file">`; `processWorkbook` удобен при получении данных из fetch/drag-and-drop буфера/другого источника.

### `validateConfig(config): void`

Проверяет форму и ссылки конфигурации **до** запуска обработки.

- **`config`**: `WorkbookProcessingConfig`.
- **Возврат**: `void` — при успехе ничего не возвращает.
- **Ошибка**: выбрасывает `ConfigValidationError` при некорректной конфигурации.

У `ConfigValidationError` есть поле `issues` (массив проблем). Это позволяет показать пользователю список ошибок вида `path: message`.

```js
try {
  ExcelTools.validateConfig(config);
  // конфиг корректен
} catch (err) {
  if (err.issues) {
    const text = err.issues.map(i => `${i.path}: ${i.message}`).join('\n');
    showErrors(text);
  } else {
    showErrors(err.message);
  }
}
```

Экспортируется также сам класс/тип: `ConfigValidationError`, `ConfigIssue`.

## Результат обработки: `ProcessingResult`

```ts
interface ProcessingResult {
  data: unknown;
  errors: ProcessingError[];
  meta?: WorkbookMeta;
  database?: DatabaseSnapshot;
}
```

### `data`

Тип зависит от `config.output.type`:

| `output.type` | Что в `data` | Что делать на странице |
|---|---|---|
| `excel` | `Blob` (XLSX) | Проверить `instanceof Blob`, показать размер, скачать через object URL. |
| `json` | JSON-строка (по контракту библиотеки) | Вывести как текст/распарсить при необходимости. |
| `object` | Массив/объекты | Вывести через `JSON.stringify(result.data, null, 2)` или отрендерить таблицей. |

Пример скачивания Excel:

```js
if (result.data instanceof Blob) {
  const url = URL.createObjectURL(result.data);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'result.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}
```

### `errors: ProcessingError[]`

Ошибки строк/этапов обработки. Пустой массив — обработка прошла без ошибок данных.

```ts
interface ProcessingError {
  phase: 'pre' | 'transform' | 'post' | 'output';
  sheetId: string;
  row?: number;
  columnKey?: string;
  columnHeader?: string;
  subHeader?: string;
  message: string;
}
```

`columnHeader` и `subHeader` берутся из строк `headerRow` и `subHeaderRow` структуры листа. Форматируйте их перед ключом: заголовок, затем подзаголовок через `·`, ключ в скобках. Если `headerRow` не задан, выводите только ключ.

Рекомендуемый формат отображения (как в демо):

```js
const formatColumn = error => {
  if (!error.columnKey) return '-';
  const headers = [error.columnHeader, error.subHeader].filter(Boolean);
  return headers.length ? `${headers.join(' · ')} (${error.columnKey})` : error.columnKey;
};

const text = result.errors.length
  ? result.errors.map(e =>
      `[${e.phase}] ${e.sheetId} · строка ${e.row ?? '-'} · ${formatColumn(e)} · ${e.message}`
    ).join('\n')
  : 'Ошибок нет';
```

Например: `[pre] rating · строка 19 · Среднее время ожидания · Значение показателя (avg_wait_time) · Недопустимое значение`.

Важно: наличие `errors` не всегда означает, что `data` отсутствует. Данные могут быть частично сформированы (ошибочные строки исключаются), если конфиг не останавливает обработку раньше (`strict`/`failFast` — параметры конфига).

### `meta?: WorkbookMeta`

Метаданные книги/листов. Присутствуют, если включены настройками (например, `meta.includeMetadata` в конфиге — деталь конфига) или сформированы библиотекой.

```ts
interface WorkbookMeta {
  fileName?: string;
  sheets?: Record<string, {
    name?: string;
    metadata?: Record<string, string | number | boolean | null>;
  }>;
}
```

На странице можно просто показать: `JSON.stringify(result.meta ?? null, null, 2)`.

### `database?: DatabaseSnapshot`

Отладочный снимок внутренней in-memory SQLite базы. Возвращается только при включённой отладке (например, `debug.includeDatabase` — деталь конфига).

```ts
interface DatabaseTableSnapshot {
  name: string;
  columns: string[];
  rows: Record<string, unknown>[];
}

interface DatabaseSnapshot {
  tables: DatabaseTableSnapshot[];
}
```

Обычно отображается в раскрываемом блоке `<details>` для диагностики.

## Обработка ошибок

Разделяйте два класса ошибок:

1. **Фатальные ошибки вызова/конфига** — `processFile`/`processWorkbook`/`validateConfig` выбрасывают исключение (reject Promise). Ловите через `try/catch` вокруг `await`. Для ошибок конфига проверяйте `err.issues`.
2. **Ошибки строк данных** — возвращаются в `ProcessingResult.errors`; обработка может продолжиться частично.

```js
try {
  const result = await ExcelTools.processFile(file, config);
  // частичные ошибки строк:
  showRowErrors(result.errors);
  showData(result.data);
  showMeta(result.meta);
  showDb(result.database);
} catch (err) {
  // фатальная ошибка:
  const details = err.issues ? '\n' + err.issues.map(i => `${i.path}: ${i.message}`).join('\n') : '';
  showFatal('Фатальная ошибка: ' + err.message + details);
}
```

## Паттерн интеграции (по примеру `demo/index.html`)

Демо показывает практичный UI-паттерн:

- Хранить `config` как редактируемый JSON (textarea) + эталонный `BASE_CONFIG`.
- Перед обработкой: если пользователь изменил JSON, попытаться `JSON.parse`; при ошибке — показать ошибку и **не** запускать обработку.
- Кнопка «Проверить конфиг» вызывает `ExcelTools.validateConfig(parsedConfig)` и показывает `err.issues`.
- При выборе файла вызывать `processFile(file, config)`.
- Кнопку «Скачать Excel» активировать только если `result.data instanceof Blob`; хранить blob в переменной.
- Показывать блоки: результат, ошибки, метаданные, снимок БД.

Этот паттерн можно повторить в любой странице без знания внутренностей библиотеки.

## Дополнительные (низкоуровневые) экспорты

Библиотека также экспортирует отдельные этапы пайплайна и утилиты. Они нужны для продвинутых сценариев/тестов; для обычной интеграции страницы достаточно `processFile`/`validateConfig`/`ProcessingResult`.

- **IO**: `readWorkbook(data: ArrayBuffer): Workbook`, `readSheet(workbook, sheetStructure, options?): RawRow[]`.
- **Пайплайн**: `validatePhase(...)`, `transform(...)`, `buildOutput(...)`.
- **Трансформы**: `applyTransform(transformName, value)`, `parseTransformName(transformName)`, `transformFactories`.
- **Валидаторы**: реэкспорт из `pipeline/validators/*` (через `export * from './pipeline/validators/index.js'`).
- **Логирование**: `logProcess`.
- **Enum/типы**: `OutputType`, `ColumnType`, `TransformationType`, `ValidationRuleType`, `JoinType`, `ValidationPhase`, типы конфигурации/вывода/ошибок/результата и др. (см. `dist/types/index.d.ts`).

При использовании низкоуровневых функций учитывайте, что их сигнатуры и ожидаемые структуры данных соответствуют внутреннему пайплайну; предпочтительный внешний контракт — `processFile` + `ProcessingResult`.

## Краткая памятка для ИИ-агента

- Вход для UI: `await ExcelTools.processFile(file, config)`.
- `config` — отдельный параметр; не угадывать его схему, использовать существующее описание конфигурации.
- Проверка конфига: `ExcelTools.validateConfig(config)` → ловить `err.issues`.
- Результат: `result.data` (Blob для Excel / JSON string / object), `result.errors[]`, опционально `result.meta`, `result.database`.
- Excel-скачивание: `Blob` → `URL.createObjectURL` → `<a download>`.
- Всегда обрабатывать и фатальные исключения, и `result.errors`.
