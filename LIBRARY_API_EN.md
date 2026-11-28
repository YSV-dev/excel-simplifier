# External API Documentation for the `excel-tools` Library

This document describes the **public functions and types** of the `excel-tools` library for integration into a browser page/application. Internal implementation (XLSX reading, SQLite, pipeline) is not covered here.

> The processing configuration (`WorkbookProcessingConfig`, `sheets` structure, `output.sheets` rules, `validation` and `transformations`, etc.) is considered a **separate parameter**. Its detailed description is provided in a separate document (`CONFIGURATION.md`) and is not duplicated here.

## Connection

The library is built into a browser bundle (`dist/excel-tools.js`) and exports a global object `ExcelTools` (see `package.json`: `--global-name=ExcelTools`). For ESM/TypeScript projects, regular exports from the package and types from `dist/types` are used.

```html
<script src="../dist/excel-tools.js"></script>
<script>
  // Global API:
  // ExcelTools.processFile(...)
  // ExcelTools.processWorkbook(...)
  // ExcelTools.validateConfig(...)
</script>
```

## Main Usage Scenario

Typical flow on a page:

1. Get a file from the user (`<input type="file">` → `File`).
2. Prepare the `config` object (parsing/processing configuration; described separately).
3. (Optional) pre-validate the config via `validateConfig(config)` to show clear errors before processing the file.
4. Call `await ExcelTools.processFile(file, config)`.
5. Handle the `ProcessingResult`: display `data`, show `errors`, use `meta`/`database` if needed.
6. If `output.type` = `excel`, `result.data` is a `Blob` (XLSX); it can be downloaded via `URL.createObjectURL`.
   For multiple sheets, set `output.sheets`; each sheet defines a `table` with its own `joins` or a SQL `query`. The schema is described in [CONFIGURATION.md](CONFIGURATION.md).

## Main Functions

### `processFile(file, config): Promise<ProcessingResult>`

The main entry point for the browser.

- **`file`**: `File` — the file selected by the user (`.xlsx`, `.xls`, `.csv`).
- **`config`**: `WorkbookProcessingConfig` — processing configuration (separate parameter).
- **Returns**: `Promise<ProcessingResult>`.

Behavior:
- Asynchronous function; always call with `await`/`.then()`.
- Reads the file and runs the full processing pipeline.
- The file name is used in metadata (available in the result/sources of workbook metadata, if provided by config/result).
- **Configuration** errors lead to reject/exception (see `validateConfig` / `ConfigValidationError`).
- **Data/row** errors usually end up in `result.errors`, and problematic rows are excluded from further stages (exact semantics depend on `failFast`/`strict` settings in the config).

Example:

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

Low-level variant if you already have the workbook content as an `ArrayBuffer`.

- **`data`**: `ArrayBuffer` — workbook data.
- **`config`**: `WorkbookProcessingConfig`.
- **`meta?`**: `WorkbookMeta` — optional workbook/sheet metadata (e.g., `fileName`, `sheets[id].name/metadata`).
- **Returns**: `Promise<ProcessingResult>`.

Use `processFile` if working with `<input type="file">`; `processWorkbook` is convenient when getting data from fetch/drag-and-drop buffer/another source.

### `validateConfig(config): void`

Validates the shape and references of the configuration **before** running processing.

- **`config`**: `WorkbookProcessingConfig`.
- **Returns**: `void` — returns nothing on success.
- **Error**: throws `ConfigValidationError` on invalid configuration.

`ConfigValidationError` has an `issues` field (array of problems). This allows showing the user a list of errors in the form `path: message`.

```js
try {
  ExcelTools.validateConfig(config);
  // config is valid
} catch (err) {
  if (err.issues) {
    const text = err.issues.map(i => `${i.path}: ${i.message}`).join('\n');
    showErrors(text);
  } else {
    showErrors(err.message);
  }
}
```

The class/type itself is also exported: `ConfigValidationError`, `ConfigIssue`.

## Processing Result: `ProcessingResult`

```ts
interface ProcessingResult {
  data: unknown;
  errors: ProcessingError[];
  meta?: WorkbookMeta;
  database?: DatabaseSnapshot;
}
```

### `data`

The type depends on `config.output.type`:

| `output.type` | What's in `data` | What to do on the page |
|---|---|---|
| `excel` | `Blob` (XLSX) | Check `instanceof Blob`, show size, download via object URL. |
| `json` | JSON string (per library contract) | Display as text/parse if needed. |
| `object` | Array/objects | Display via `JSON.stringify(result.data, null, 2)` or render as a table. |

Excel download example:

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

Row/stage processing errors. An empty array means processing completed without data errors.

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

`columnHeader` and `subHeader` are taken from the `headerRow` and `subHeaderRow` rows of the sheet structure. Format them before the key: header, then subheader separated by `·`, key in parentheses. If `headerRow` is not set, output only the key.

Recommended display format (as in the demo):

```js
const formatColumn = error => {
  if (!error.columnKey) return '-';
  const headers = [error.columnHeader, error.subHeader].filter(Boolean);
  return headers.length ? `${headers.join(' · ')} (${error.columnKey})` : error.columnKey;
};

const text = result.errors.length
  ? result.errors.map(e =>
      `[${e.phase}] ${e.sheetId} · row ${e.row ?? '-'} · ${formatColumn(e)} · ${e.message}`
    ).join('\n')
  : 'No errors';
```

For example: `[pre] rating · row 19 · Average wait time · Metric value (avg_wait_time) · Invalid value`.

Important: the presence of `errors` does not always mean that `data` is absent. Data may be partially formed (erroneous rows are excluded) if the config does not stop processing earlier (`strict`/`failFast` are config parameters).

### `meta?: WorkbookMeta`

Workbook/sheet metadata. Present if enabled by settings (e.g., `meta.includeMetadata` in the config — a config detail) or generated by the library.

```ts
interface WorkbookMeta {
  fileName?: string;
  sheets?: Record<string, {
    name?: string;
    metadata?: Record<string, string | number | boolean | null>;
  }>;
}
```

On the page, you can simply display: `JSON.stringify(result.meta ?? null, null, 2)`.

### `database?: DatabaseSnapshot`

Debug snapshot of the internal in-memory SQLite database. Returned only when debugging is enabled (e.g., `debug.includeDatabase` — a config detail).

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

Usually displayed in a collapsible `<details>` block for diagnostics.

## Error Handling

Distinguish two classes of errors:

1. **Fatal call/config errors** — `processFile`/`processWorkbook`/`validateConfig` throw an exception (reject Promise). Catch via `try/catch` around `await`. For config errors, check `err.issues`.
2. **Data row errors** — returned in `ProcessingResult.errors`; processing may continue partially.

```js
try {
  const result = await ExcelTools.processFile(file, config);
  // partial row errors:
  showRowErrors(result.errors);
  showData(result.data);
  showMeta(result.meta);
  showDb(result.database);
} catch (err) {
  // fatal error:
  const details = err.issues ? '\n' + err.issues.map(i => `${i.path}: ${i.message}`).join('\n') : '';
  showFatal('Fatal error: ' + err.message + details);
}
```

## Integration Pattern (based on `demo/index.html`)

The demo shows a practical UI pattern:

- Store `config` as editable JSON (textarea) + reference `BASE_CONFIG`.
- Before processing: if the user has modified the JSON, try `JSON.parse`; on error — show the error and **do not** start processing.
- The "Validate config" button calls `ExcelTools.validateConfig(parsedConfig)` and shows `err.issues`.
- On file selection, call `processFile(file, config)`.
- Enable the "Download Excel" button only if `result.data instanceof Blob`; store the blob in a variable.
- Show blocks: result, errors, metadata, DB snapshot.

This pattern can be replicated on any page without knowledge of the library internals.

## Additional (Low-Level) Exports

The library also exports individual pipeline stages and utilities. They are needed for advanced scenarios/tests; for typical page integration, `processFile`/`validateConfig`/`ProcessingResult` are sufficient.

- **IO**: `readWorkbook(data: ArrayBuffer): Workbook`, `readSheet(workbook, sheetStructure, options?): RawRow[]`.
- **Pipeline**: `validatePhase(...)`, `transform(...)`, `buildOutput(...)`.
- **Transforms**: `applyTransform(transformName, value)`, `parseTransformName(transformName)`, `transformFactories`.
- **Validators**: re-export from `pipeline/validators/*` (via `export * from './pipeline/validators/index.js'`).
- **Logging**: `logProcess`.
- **Enums/types**: `OutputType`, `ColumnType`, `TransformationType`, `ValidationRuleType`, `JoinType`, `ValidationPhase`, configuration/output/error/result types, etc. (see `dist/types/index.d.ts`).

When using low-level functions, note that their signatures and expected data structures correspond to the internal pipeline; the preferred external contract is `processFile` + `ProcessingResult`.

## Quick Reference for an AI Agent

- UI input: `await ExcelTools.processFile(file, config)`.
- `config` is a separate parameter; do not guess its schema, use the existing configuration description.
- Config validation: `ExcelTools.validateConfig(config)` → catch `err.issues`.
- Result: `result.data` (Blob for Excel / JSON string / object), `result.errors[]`, optionally `result.meta`, `result.database`.
- Excel download: `Blob` → `URL.createObjectURL` → `<a download>`.
- Always handle both fatal exceptions and `result.errors`.