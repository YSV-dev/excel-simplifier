# Project Structure of `excel-tools`

## Purpose and Data Flow

`excel-tools` is a browser TypeScript library for reading Excel/CSV, validating and transforming rows, joining sheets, and producing results as XLSX, JSON, or objects. `xlsx` reads and writes workbooks, `sql.js` stores processed sheets and executes independent joins/queries for each result tab.

Typical flow: `processFile`/`processWorkbook` → config validation → reading the workbook and selected columns → pre-validation → normalization and transforms → post-validation → SQLite tables and joins → building the result → closing SQLite. Row errors are returned in `ProcessingResult.errors`. The `logging.enabled` parameter enables or disables messages from all stages in the console.

## Public API

- `processFile(file, config)` reads a browser `File`, adds its name to metadata, and starts processing.
- `processWorkbook(arrayBuffer, config, meta?)` runs the pipeline and returns `Promise<ProcessingResult>`.
- `validateConfig(config)` validates the configuration schema and throws `ConfigValidationError` with `issues`.
- `readWorkbook`, `readSheet`, `validatePhase`, `transform`, `buildOutput` are available as separate stage functions.
- `applyTransform`, `parseTransformName`, validators, and `logProcess` are also exported.
- Public types and enums: settings, sheet structure, output column sources, joins, validation rules, and error/result types.
- `ProcessingResult.data` — an array of objects, a JSON string, or an XLSX `Blob`; `meta` and the DB snapshot are added only by configuration.
- `meta.constants` in the configuration allows defining constants for `workbookMetadata` output columns.
- `language` selects English (`en`, default) or Russian (`ru`) error texts; log template dictionaries are exported from the API.

A detailed schema of parameters is described in [CONFIGURATION.md](CONFIGURATION_EN.md).

## Processing Order

1. `validateConfig` validates types, column references, and allowed rules/transforms.
2. `readWorkbook` reads the `ArrayBuffer` via `xlsx`; `readSheet` extracts columns by index.
3. Source rows are saved into the SQLite `rows` table together with the sheet ID and row index.
4. `validatePhase(..., 'pre', ...)` performs the original validations and stores localized errors.
5. `transform` filters empty rows, applies sheet options and the transformation sequence.
6. `validatePhase(..., 'post', ...)` validates the normalized values; rows that pass overwrite the sheet rows in SQLite.
7. `sheet_<id>` tables are created in SQLite. Each output sheet executes its own join query or a direct SQL query.
8. `buildOutput` resolves column/metadata sources and forms the required format.
9. `finally` closes SQLite regardless of successful completion.

## File Catalog

```text
.
├── CONFIGURATION.md                    # Reference of WorkbookProcessingConfig fields and rule examples
├── PROJECT.md                          # Brief project description
├── PROJECT_NEED.md                     # Initial requirements
├── PROJECT_NOW.md                      # Current project state/notes
├── structure.md                        # Architectural description and this file map
├── jest.config.cjs                    # Jest configuration
├── jest-transformer.cjs               # TypeScript transformation for Jest
├── tests/pipeline.test.cjs             # Pipeline tests
├── package.json                        # npm/pnpm scripts and dependencies
├── pnpm-lock.yaml                      # Locked dependency versions
├── pnpm-workspace.yaml                 # pnpm workspace settings
├── tsconfig.json                       # TypeScript compilation and declarations
├── demo/
│   └── index.html                      # Browser demonstration of the library
├── src/
│   ├── index.ts                        # Public exports of API, types, and enums
│   ├── process-file.ts                 # Entry process from a browser File
│   ├── process-workbook.ts             # Orchestration of reading, SQLite, validation, and joins
│   ├── sql-js.d.ts                     # Type declaration for the third-party sql.js import
│   ├── config/
│   │   ├── config.ts                   # Enums, types, and configuration interfaces
│   │   └── config-validator/
│   │       ├── index.ts                # Validation of shape, references, and allowed rules
│   │       └── exceptions/
│   │           └── config-validation-error.ts # Configuration error and issue type
│   ├── io/
│   │   ├── read-workbook.ts            # Reading ArrayBuffer via xlsx
│   │   └── read-sheet.ts               # Extracting rows and columns of a sheet
│   ├── pipeline/
│   │   ├── logger.ts                   # Logging and en/ru message dictionaries
│   │   ├── validate-phase.ts           # Executing pre/post rules and creating errors
│   │   ├── transform.ts                # Sheet options and applying transformation rules
│   │   ├── build-output.ts              # Independent joins/queries → Excel/JSON/objects
│   │   ├── transforms/
│   │   │   ├── index.ts                # Registry, name parsing, and transform dispatcher
│   │   │   ├── concat.ts               # Concatenation with strings/suffix
│   │   │   ├── pad-start.ts            # Left padding (padStart in config)
│   │   │   ├── pad-end.ts              # Right padding (padEnd in config)
│   │   │   ├── replace.ts              # Substring replacement
│   │   │   ├── split.ts                # String splitting
│   │   │   ├── substring.ts            # Extracting part of a string
│   │   │   ├── calc.ts                # Safe arithmetic evaluation with x
│   │   │   ├── remove-substring.ts     # Removing a substring within a given range
│   │   │   ├── if-null-paste.ts        # Substituting a value for null
│   │   │   ├── to-boolean.ts           # Conversion to boolean (toBoolean in config)
│   │   │   ├── to-date.ts              # Conversion to ISO date (toDate in config)
│   │   │   ├── to-lower-case.ts        # Lowercase
│   │   │   ├── to-number.ts            # Conversion to number
│   │   │   ├── to-upper-case.ts        # Uppercase
│   │   │   ├── trim.ts                 # Trimming on both sides
│   │   │   ├── trim-start.ts           # Left trim (trimStart in config)
│   │   │   └── trim-end.ts             # Right trim (trimEnd in config)
│   │   └── validators/
│   │       ├── index.ts                # Validator exports
│   │       ├── date.validator.ts       # Strict calendar date and format validation
│   │       ├── range.validator.ts      # Numeric and calendar ranges
│   │       ├── email.validator.ts      # Email
│   │       ├── phone.validator.ts      # Phone
│   │       ├── min-length.validator.ts # Minimum length
│   │       ├── max-length.validator.ts # Maximum length
│   │       ├── min-value.validator.ts  # Minimum number
│   │       ├── max-value.validator.ts  # Maximum number
│   │       └── regex.validator.ts      # Regular expression
│   ├── processing/
│   │   └── index.ts                    # RawValue, RawRow, ProcessingError, PhaseResult
│   └── result/
│       └── index.ts                    # WorkbookMeta, ProcessingResult, and SQLite snapshot types
└── dist/                               # Built JS bundle and TypeScript declarations
```

## Development Settings

- `pnpm run typecheck` checks types without emitting files.
- `pnpm run build` rebuilds the bundle and declarations into `dist/`.
- `pnpm run build:dev` creates a bundle with sourcemap and declarations.
- `pnpm run watch` rebuilds the bundle on changes.

The library is browser-oriented. SQLite is created separately in memory for each processing call and is closed after the result is formed.