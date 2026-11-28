# excel-tools

Браузерная TypeScript-библиотека для обработки Excel-книг по конфигурации. Файлы `.xlsx`, `.xls` и `.csv` читаются через `xlsx`; данные временно сохраняются и читаются из локальной in-memory SQLite через `sql.js`.

## Конфигурация и API

- `processFile(file, config): Promise<ProcessingResult>` — чтение браузерного `File` и обработка.
- `processWorkbook(data, config, meta?): Promise<ProcessingResult>` — обработка `ArrayBuffer`.
- `validateConfig`, `readWorkbook`, `readSheet`, `validatePhase`, `transform`, `buildOutput` — отдельные этапы.

`processWorkbook` асинхронен, поскольку инициализация `sql.js` асинхронна. Валидация конфига завершается исключением `ConfigValidationError`; ошибки строк находятся в `result.errors`. Ошибочные строки исключаются из дальнейших этапов. Режим `strict` останавливает обработку на первой ошибке фазы, а `failFast` останавливает конвейер после первой ошибки данных.

`config.output` содержит `type` (`excel`, `json` или `object`), таблицу `table` для JSON/object либо массив Excel-листов `sheets`. Каждый выходной лист использует либо `table` с собственными `joins`, либо прямой SQL `query` к SQLite-таблицам `sheet_<id>`. Заголовки SQL-результата становятся заголовками вкладки. Ошибки SQL-запросов возвращаются в `result.errors` и подробно журналируются. Для Excel результат `data` — `Blob` типа XLSX.

`WorkbookMeta.sheets` принимает записи `{ name, metadata }` по идентификатору листа из конфигурации. Если `name` не передан, фактическое имя вкладки определяется из исходной книги.

Полное описание параметров, их диапазонов и примеров конфигурации находится в [CONFIGURATION_RU.md](CONFIGURATION_RU.md). Для диагностики SQLite включите `debug.includeDatabase`; демо показывает снимок таблиц в раскрываемом блоке.

## Разработка

- `pnpm run typecheck` — проверка типов.
- `pnpm test` — Jest-тесты валидаторов, трансформов, SQL output и этапа валидации.
- `pnpm run build` — сборка браузерного bundle и деклараций типов в `dist/`.
- `demo/index.html` — страница ручной проверки загрузки файла.

SQLite создаётся отдельно для каждого запуска в памяти и закрывается после формирования результата. Node.js API, потоковая обработка и правила/преобразования помимо перечисленных в типах не входят в текущий scope.
