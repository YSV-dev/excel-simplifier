# excel-tools

A browser TypeScript library for processing Excel workbooks by configuration. `.xlsx`, `.xls`, and `.csv` files are read via `xlsx`; data is temporarily stored in and read from local in-memory SQLite via `sql.js`.

## Configuration and API

- `processFile(file, config): Promise<ProcessingResult>` — reads a browser `File` and processes it.
- `processWorkbook(data, config, meta?): Promise<ProcessingResult>` — processes an `ArrayBuffer`.
- `validateConfig`, `readWorkbook`, `readSheet`, `validatePhase`, `transform`, `buildOutput` — individual stages.

`processWorkbook` is asynchronous because `sql.js` initialization is asynchronous. Config validation ends with a `ConfigValidationError` exception; row errors are found in `result.errors`. Erroneous rows are excluded from further stages. `strict` mode stops processing at the first error of a phase, and `failFast` stops the pipeline after the first data error.

`config.output` contains `type` (`excel`, `json`, or `object`), a `table` for JSON/object, or an array of Excel sheets `sheets`. Each output sheet uses either a `table` with its own `joins`, or a direct SQL `query` against the SQLite tables `sheet_<id>`. SQL result headers become the tab headers. SQL query errors are returned in `result.errors` and logged in detail. For Excel, `data` is a `Blob` of type XLSX.

`WorkbookMeta.sheets` accepts `{ name, metadata }` records keyed by sheet identifier from the configuration. If `name` is not provided, the actual tab name is determined from the source workbook.

A full description of parameters, their ranges, and configuration examples is in [CONFIGURATION_EN.md](CONFIGURATION_EN.md). To diagnose SQLite, enable `debug.includeDatabase`; the demo shows a snapshot of tables in a collapsible block.

## Development

- `pnpm run typecheck` — type checking.
- `pnpm test` — Jest tests for validators, transforms, SQL output, and the validation stage.
- `pnpm run build` — builds the browser bundle and type declarations into `dist/`.
- `demo/index.html` — a page for manually testing file upload.

SQLite is created separately for each run in memory and is closed after the result is formed. The Node.js API, streaming processing, and rules/transformations beyond those listed in the types are not in the current scope.