# Processing Configuration

`processFile(file, config)` and `processWorkbook(data, config, meta?)` accept a `WorkbookProcessingConfig` object. The configuration defines sheet reading, row filtering, transformations, validations, and result format. A complete working example is available in [`MFC_EXAMPLE.json`](MFC_EXAMPLE.json), and a demonstration workbook is available at [download `ex.xlsx`](demo/ex.xlsx).

## How Processing Works

For each configured sheet, the library reads rows from the specified Excel sheet and assigns them their original document row numbers. `read` conditions discard unnecessary rows during reading. Then come `pre` validations, options and transformations, `post` validations, and writing valid rows into a temporary SQLite database. Output tables and queries are executed after the sheets are processed. The row number in errors is the Excel row number starting from one, so filtering does not change the numbers.

A configuration error aborts the run with a `ConfigValidationError` exception. Row errors are recorded in `result.errors`; rows with errors are excluded from further processing. `validation.strict` stops the corresponding phase at the first erroneous row. `failFast` stops the entire pipeline after the first phase with errors.

## Top Level

### `output`

Required result setting. `type` accepts `excel`, `json`, or `object`. For JSON and object, specify `table`; for an Excel workbook — an array of `sheets`. The schema of output columns, their sources, and joins is described in the [Result Formation](#result-formation) section.

### `failFast`

Required boolean. When `true`, stops the pipeline after the first validation phase in which row errors are detected. When `false`, processing continues for the remaining phases and sheets.

### `sheets`

Required non-empty map of source sheet configurations. The key of each entry is the sheet ID used in `output`, SQLite tables, and error messages. Each entry is described below.

### `meta`

Required object with `includeMetadata` — boolean, includes workbook and sheet metadata in the result if the given result format supports it. Optional `constants` — a map of named constants (`string`, `number`, `boolean`, or `null`) available as `workbookMetadata` sources.

### `language`

Optional locale for error messages: `en` or `ru`. If not specified, `en` is used.

### `debug`

Optional object. `includeDatabase: true` includes a snapshot of the temporary SQLite database in the result. For normal processing, leave it `false` or omit the field.

### `logging`

Optional object. `enabled: true` enables progress messages in the console; `false` disables them. Logging is enabled by default.

## Source Sheet Settings

Each entry in `sheets` requires `structure`, `options`, `transformations`, `validation`, and `output`. `read` is optional.

### `structure`

`sheetIndex` — zero-based Excel sheet index. `dataStartRow` — zero-based index of the first data row. `headerRow` and `subHeaderRow` — optional zero-based indices of the header and subheader rows. In error messages, the header and subheader are displayed before the column key: `Header · Subheader (columnKey)`. If `headerRow` is not set, only the key is output.

`columns` — non-empty array of column descriptions. In each element:

- `key` — unique column key within the sheet, used by the rest of the configuration.
- `index` — zero-based Excel column index.
- `type` — how the value is read; valid types are listed separately below.
- `format` — optional Excel format string for `date`, `time`, `datetime`, and `value` types.

#### Type `auto`

Preserves the read cell type: string, number, or boolean.

#### Type `string`

Converts the read value to a string.

#### Type `number`

Converts the value to a number. If conversion is impossible, the original value is preserved for subsequent validation.

#### Type `boolean`

Reads boolean, numbers (`0` — false, others — true), and strings `true`/`false`, `1`/`0`, `yes`/`no`, `y`/`n`, `да`/`нет`.

#### Type `date`

Converts an Excel date to a formatted date string. `format` sets the format; default is `yyyy-mm-dd`.

#### Type `time`

Formats time from an Excel serial date/time into a string. Default is `hh:mm:ss`.

#### Type `datetime`

Formats date and time into a string. Default is `yyyy-mm-dd hh:mm:ss`.

#### Type `value`

Returns the string displayed by Excel taking the cell format into account (e.g., percentages, dates, and currencies). If `format` is specified, it overrides the cell format.

#### Type `formula`

Returns the formula with a leading `=`, if present; otherwise returns the value text.

#### Type `error`

Returns the Excel-displayed cell error text, e.g., `#N/A` or `#DIV/0!`.

#### Type `blank`

Returns `null` for every cell in the column.

Date and number formats use Excel/SheetJS notation, e.g., `dd.mm.yyyy`, `hh:mm`, or `0.00%`. Types `date`, `time`, and `datetime` are stored in SQLite as already formatted strings.

### `read`

Optional early filtering of rows by column values. It triggers during sheet reading, before `options`, `transformations`, and validation. `conditions` — array of conditions. `mode: 'all'` requires every condition to match; `mode: 'any'` keeps the row if at least one matches. An empty array of conditions does not discard rows.

A condition contains `column` — the column key from `structure.columns` — and `operator` — the condition name with arguments in parentheses. There is no separate `value` field anymore. String arguments are recommended to be enclosed in single quotes. Quotes and backslashes inside an argument can be escaped with a backslash.

```ts
read: {
  mode: 'all',
  conditions: [
    { column: 'status', operator: "equals('Активен')" },
    { column: 'score', operator: 'greaterThanOrEqual(50)' },
    { column: 'status', operator: "in('Активен','Завершён')" },
  ],
}
```

| Condition | Arguments | What it checks |
| --- | --- | --- |
| `equals(value)` | One value | Equals the argument. A number and its string representation match (`5` and `'5'`). |
| `notEquals(value)` | One value | Not equal to the argument. |
| `contains(text)` | One substring | Contains the substring; case-sensitive. |
| `notContains(text)` | One substring | Does not contain the substring; case-sensitive. |
| `startsWith(text)` | One prefix | Starts with the text; case-sensitive. |
| `endsWith(text)` | One suffix | Ends with the text; case-sensitive. |
| `greaterThan(value)` | One value | Greater than the argument. If both operands are numeric, they are compared as numbers; otherwise as strings. |
| `greaterThanOrEqual(value)` | One value | Greater than or equal to the argument; numeric comparison if both operands are numeric. |
| `lessThan(value)` | One value | Less than the argument; numeric comparison if both operands are numeric. |
| `lessThanOrEqual(value)` | One value | Less than or equal to the argument; numeric comparison if both operands are numeric. |
| `in(value1, value2, ...)` | One or more values | Matches at least one argument. |
| `notIn(value1, value2, ...)` | One or more values | Matches none of the arguments. |
| `isEmpty` | None; `isEmpty()` also allowed | `null`, `undefined`, or empty string. |
| `isNotEmpty` | None; `isNotEmpty()` also allowed | Value is not `null`, not `undefined`, and not an empty string. |

Unquoted arguments `true`, `false`, `null`, and numeric strings are interpreted as boolean, null, and number. Other unquoted arguments are treated as text.

### `options`

Required object with three boolean settings. They are applied before transformations.

| Option | Type | Description |
| --- | --- | --- |
| `skipEmptyRows` | `boolean` | When `true`, excludes rows where all read values are empty (`null`, `undefined`, or `''`). |
| `trim` | `boolean` | When `true`, removes whitespace from the edges of string values. |
| `nullifyEmpty` | `boolean` | When `true`, replaces an empty string with `null`. |

### `transformations`

Map `columnKey: string[]`. Each array element is a transformation name, optionally with arguments in parentheses. Transformations are applied in the specified order separately to the value of the corresponding column. An empty string is skipped; `null` and `undefined` are also skipped, except for `ifNullPaste`.

| Transformation | Arguments | What it does |
| --- | --- | --- |
| `toUpperCase` | None | Converts the string representation of the value to uppercase. |
| `toLowerCase` | None | Converts the string representation of the value to lowercase. |
| `trim` | None | Removes whitespace from both ends of the string. |
| `trimStart` | None | Removes whitespace from the beginning of the string. |
| `trimEnd` | None | Removes whitespace from the end of the string. |
| `substring(start, end?)` | Numeric indices | Extracts a part of the string using JavaScript's `substring`; `end` is optional. |
| `replace(search, replacement)` | Two strings | Replaces occurrences of the `search` text with `replacement`; the search is not a regex. |
| `toNumber` | None | Converts the value to a number; on failure leaves the original value. |
| `concat(separator, suffix)` | Two strings | Appends a separator and suffix to the string value. |
| `split(delimiter, joinBack?)` | String and optional boolean | Splits the string by the delimiter; with `joinBack: true` reassembles it with the same delimiter. |
| `padStart(length, padding?)` | Number and optional string | Pads the string on the left to the specified length; a space is used by default. |
| `padEnd(length, padding?)` | Number and optional string | Pads the string on the right to the specified length; a space is used by default. |
| `toDate` | None | Converts a recognizable date to an ISO string `YYYY-MM-DD`; on failure leaves the original value. |
| `toBoolean` | None | Converts `true`/`false`, `1`/`0`, `yes`/`no`, `y`/`n`, `да`/`нет`; leaves an unrecognized value unchanged. |
| `removeSubstring(text, from?, to?)` | Text and optional indices | Removes the first occurrence of the text that falls entirely within the range `[from,to)`. By default the range covers the string; negative indices count from the end. For example: `removeSubstring(' ГО', -3)`. |
| `ifNullPaste(value)` | One value | Substitutes the argument only when the value is `null` or `undefined`; it also executes for an empty cell. For example: `ifNullPaste('Не указано')`. |
| `calc(expression)` | Arithmetic string | Evaluates an expression where `x` is the current value. Numbers, parentheses, `+`, `-`, `*`, `/`, `%`, `**` are supported. For example: `calc(x/100)`. An invalid expression or non-numeric input creates a transformation error. |

Example of several transformations: `{ name: ['trim', 'toUpperCase'], code: ['padStart(8,0)'] }`.

### `validation`

`strict` — required boolean. If enabled, the phase stops at the first row with errors. `pre` and `post` — maps of column keys to arrays of rules. `pre` validates the original value before normalization; `post` — the result of options and transformations. All rules for a value must pass. Rules with arguments are written as strings, e.g., `inRange(0,100)`. In string arguments, use quotes if the value could be interpreted as a number or boolean.

The `!` prefix inverts the result of any rule: `!isTime` passes for values that do not pass `isTime`. The `isNotNull` check rejects `null`, `undefined`, and empty string.

| Validator | Arguments | What it checks |
| --- | --- | --- |
| `isNotNull` | None | Value is not `null`, not `undefined`, and not an empty string. |
| `isDate(format?)` | Optional format | A valid calendar date. `YYYY`, `MM`, `DD`, `HH`, `mm`, `ss`, and separators are supported. For example: `isDate(DD.MM.YYYY)`. |
| `inRange(min, max)` | Two numeric bounds | A number within the inclusive range `[min,max]`. |
| `dateRange(min, max, format?)` | Two dates and optional format | A date within the inclusive range. The format is applied to the value and bounds. For example: `dateRange(01.01.2020,31.12.2020,DD.MM.YYYY)`. |
| `isEmail` | None | Email address format. |
| `isPhone(mode?)` | Optional mode | Phone. Modes: `flexible`, `international`, `national`; default is `flexible`. |
| `minLength(length)` | Minimum length | The string representation of the value contains at least the specified number of characters. |
| `maxLength(length)` | Maximum length | The string representation of the value contains at most the specified number of characters. |
| `minValue(number)` | Number | The value is a number and is not less than the specified bound. |
| `maxValue(number)` | Number | The value is a number and is not greater than the specified bound. |
| `regex(pattern)` | Regular expression | The value matches the JavaScript regex. For example: `regex(^\\d{4}$)`. For commas or quotes, use quotes and escaping. |
| `isTime` | None | Time in `HH:mm` or `HH:mm:ss` format with valid hours, minutes, and seconds. |
| `startWith(prefix)` | Prefix | The string representation of the value starts with the specified prefix. |
| `endWith(suffix)` | Suffix | The string representation of the value ends with the specified suffix. |
| `isNumber` | None | A finite integer or fractional number. |
| `isFloat` | None | A number with a fractional part; an integer value does not pass. |
| `isInt` | None | An integer; a fractional value does not pass. |
| `inArray(value1, value2, ...)` | One or more values | Matches one argument. Comparison is strict or by string representation. For example: `inArray('Активен','Завершён')`. |

### Sheet `output`

Optional setting for the result destination. `keyField` selects the key for matching rows, `sheetName` — the output sheet name when used by the corresponding result schema.

## Result Formation

### `output.type`

Accepts `excel`, `json`, or `object`. Excel uses `output.sheets`, while JSON/object use the `output.table` schema.

### `output.table`

Array of JSON/object columns. For Excel, each element of `output.sheets` specifies `sheetName` and exactly one of `table` or `query`.

### Result Columns

Each column contains `name` (unique name), `type` (result value type), `label` (header), and `source`. Optional `format` sets the Excel output format. `source` must contain exactly one of the variants:

- `{ kind: 'column', sheet, key }` — a column of the processed source sheet.
- `{ kind: 'workbookMetadata', key }` — the file name or a constant from `meta.constants`.
- `{ kind: 'sheetMetadata', sheet, key }` — source sheet metadata.
- `{ kind: 'sheetName', sheet }` — the source sheet name.

### `table` and `joins`

`table` defines the output columns. Optional `joins` is located inside a specific output sheet, not at the top level. Each join contains `sheet` (sheet ID), `leftKey` (key of the main side), `rightKey` (key of the joined sheet), and `type` (`INNER` or `LEFT`). Each output sheet performs a separate query with its own set of joins.

### `query`

Instead of `table`, you can specify a SQL string `query`. It runs in the local SQLite database and can join `sheet_<id>` tables using regular SQL constructs. `joins` with `query` is forbidden. The resulting column names of the query are used as Excel headers.

### `output.sheetName`

Optional name for the single result sheet when the simplified `output.table` setting is used.

## Complete Example Fragment

```ts
const config = {
  output: { type: 'excel', sheets: [{ sheetName: 'Результат', table: [
    { name: 'status', type: 'string', label: 'Статус', source: { kind: 'column', sheet: 'orders', key: 'status' } },
  ] }] },
  failFast: false,
  sheets: {
    orders: {
      structure: {
        sheetIndex: 0, headerRow: 0, dataStartRow: 1,
        columns: [{ key: 'status', index: 0, type: 'string' }],
      },
      read: { conditions: [{ column: 'status', operator: "equals('Активен')" }] },
      options: { skipEmptyRows: true, trim: true, nullifyEmpty: true },
      transformations: { status: ['trim'] },
      validation: { strict: false, pre: {}, post: { status: ['isNotNull'] } },
      output: {},
    },
  },
  meta: { includeMetadata: false },
};
```

## See Also

- [Public Library API](LIBRARY_API_EN.md)
- [Demo Page](demo/index.html)
- [Example Workbook `ex.xlsx`](demo/ex.xlsx)