# Структура проекта `excel-tools`

## Назначение и поток данных

`excel-tools` — браузерная TypeScript-библиотека для чтения Excel/CSV, проверки и преобразования строк, объединения листов и выдачи результата в XLSX, JSON или виде объектов. `xlsx` читает и записывает книги, `sql.js` хранит обработанные листы и выполняет независимые joins/queries для каждой вкладки результата.

Типичный поток: `processFile`/`processWorkbook` → проверка настроек → чтение книги и выбранных колонок → pre-валидация → нормализация и трансформы → post-валидация → SQLite таблицы и joins → построение результата → закрытие SQLite. Ошибки строк возвращаются в `ProcessingResult.errors`. Параметр `logging.enabled` включает или отключает сообщения всех этапов в консоли.

## Публичный API

- `processFile(file, config)` читает браузерный `File`, добавляет его имя к метаданным и запускает обработку.
- `processWorkbook(arrayBuffer, config, meta?)` запускает конвейер и возвращает `Promise<ProcessingResult>`.
- `validateConfig(config)` проверяет схему конфигурации и выбрасывает `ConfigValidationError` с `issues`.
- `readWorkbook`, `readSheet`, `validatePhase`, `transform`, `buildOutput` доступны как отдельные функции этапов.
- `applyTransform`, `parseTransformName`, валидаторы и `logProcess` также экспортированы.
- Публичные типы и enum-ы: настройки, структура листов, источники выходных колонок, joins, правила валидации и типы ошибок/результатов.
- `ProcessingResult.data` — массив объектов, JSON строка или XLSX `Blob`; `meta` и снимок БД добавляются только по настройке.
- `meta.constants` в конфигурации позволяет задать константы для выходных колонок `workbookMetadata`.
- `language` выбирает английские (`en`, по умолчанию) или русские (`ru`) тексты ошибок; словари шаблонов журналов экспортированы из API.

Подробная схема параметров описана в [CONFIGURATION.md](CONFIGURATION_RU.md).

## Порядок обработки

1. `validateConfig` проверяет типы, ссылки на колонки и допустимые правила/трансформы.
2. `readWorkbook` читает `ArrayBuffer` через `xlsx`, `readSheet` извлекает колонки по индексам.
3. Исходные строки сохраняются в SQLite таблице `rows` вместе с ID листа и индексом строки.
4. `validatePhase(..., 'pre', ...)` выполняет исходные проверки и сохраняет локализованные ошибки.
5. `transform` фильтрует пустые строки, применяет опции листа и последовательность трансформов.
6. `validatePhase(..., 'post', ...)` проверяет нормализованные значения; прошедшие строки перезаписывают строки листа в SQLite.
7. В SQLite создаются `sheet_<id>` таблицы. Каждый выходной лист выполняет собственный join-запрос или прямой SQL query.
8. `buildOutput` разрешает источники колонок/метаданных и формирует требуемый формат.
9. `finally` закрывает SQLite независимо от успешного завершения.

## Каталог файлов

```text
.
├── CONFIGURATION.md                    # Справочник полей WorkbookProcessingConfig и примеры правил
├── PROJECT.md                          # Краткое описание проекта
├── PROJECT_NEED.md                     # Исходные требования
├── PROJECT_NOW.md                      # Текущее состояние/заметки проекта
├── structure.md                        # Архитектурное описание и эта карта файлов
├── jest.config.cjs                    # Конфигурация Jest
├── jest-transformer.cjs               # Трансформация TypeScript для Jest
├── tests/pipeline.test.cjs             # Тесты пайплайна
├── package.json                        # Скрипты и зависимости npm/pnpm
├── pnpm-lock.yaml                      # Зафиксированные версии зависимостей
├── pnpm-workspace.yaml                 # Настройки pnpm workspace
├── tsconfig.json                       # Компиляция TypeScript и деклараций
├── demo/
│   └── index.html                      # Браузерная демонстрация библиотеки
├── src/
│   ├── index.ts                        # Публичные экспорты API, типов и enum-ов
│   ├── process-file.ts                 # Входной процесс из браузерного File
│   ├── process-workbook.ts             # Оркестрация чтения, SQLite, валидации и joins
│   ├── sql-js.d.ts                     # Типовое объявление стороннего sql.js импорта
│   ├── config/
│   │   ├── config.ts                   # Enum-ы, типы и интерфейсы конфигурации
│   │   └── config-validator/
│   │       ├── index.ts                # Проверка формы, ссылок и допустимых правил
│   │       └── exceptions/
│   │           └── config-validation-error.ts # Ошибка конфигурации и тип проблемы
│   ├── io/
│   │   ├── read-workbook.ts            # Чтение ArrayBuffer через xlsx
│   │   └── read-sheet.ts               # Извлечение строк и колонок листа
│   ├── pipeline/
│   │   ├── logger.ts                   # Журналирование и словари сообщений en/ru
│   │   ├── validate-phase.ts           # Выполнение правил pre/post и создание ошибок
│   │   ├── transform.ts                # Опции листа и применение правил преобразования
│   │   ├── build-output.ts              # Независимые joins/queries → Excel/JSON/объекты
│   │   ├── transforms/
│   │   │   ├── index.ts                # Реестр, разбор имён и диспетчер трансформов
│   │   │   ├── concat.ts               # Соединение со строками/суффиксом
│   │   │   ├── pad-start.ts            # Дополнение слева (в конфиге padStart)
│   │   │   ├── pad-end.ts              # Дополнение справа (в конфиге padEnd)
│   │   │   ├── replace.ts              # Замена подстроки
│   │   │   ├── split.ts                # Разделение строки
│   │   │   ├── substring.ts            # Извлечение части строки
│   │   │   ├── calc.ts                # Безопасное арифметическое вычисление с x
│   │   │   ├── remove-substring.ts     # Удаление подстроки в заданном диапазоне
│   │   │   ├── if-null-paste.ts        # Подстановка значения для null
│   │   │   ├── to-boolean.ts           # Преобразование в boolean (в конфиге toBoolean)
│   │   │   ├── to-date.ts              # Преобразование в ISO дату (в конфиге toDate)
│   │   │   ├── to-lower-case.ts        # Нижний регистр
│   │   │   ├── to-number.ts            # Преобразование в number
│   │   │   ├── to-upper-case.ts        # Верхний регистр
│   │   │   ├── trim.ts                 # Обрезка с двух сторон
│   │   │   ├── trim-start.ts           # Обрезка слева (в конфиге trimStart)
│   │   │   └── trim-end.ts             # Обрезка справа (в конфиге trimEnd)
│   │   └── validators/
│   │       ├── index.ts                # Экспорты валидаторов
│   │       ├── date.validator.ts       # Строгая проверка календарной даты и формата
│   │       ├── range.validator.ts      # Числовые и календарные диапазоны
│   │       ├── email.validator.ts      # Email
│   │       ├── phone.validator.ts      # Телефон
│   │       ├── min-length.validator.ts # Минимальная длина
│   │       ├── max-length.validator.ts # Максимальная длина
│   │       ├── min-value.validator.ts  # Минимальное число
│   │       ├── max-value.validator.ts  # Максимальное число
│   │       └── regex.validator.ts      # Регулярное выражение
│   ├── processing/
│   │   └── index.ts                    # RawValue, RawRow, ProcessingError, PhaseResult
│   └── result/
│       └── index.ts                    # WorkbookMeta, ProcessingResult и SQLite snapshot типы
└── dist/                               # Собираемые JS bundle и TypeScript декларации
```

## Настройки разработки

- `pnpm run typecheck` проверяет типы без вывода файлов.
- `pnpm run build` пересобирает bundle и декларации в `dist/`.
- `pnpm run build:dev` создаёт bundle с sourcemap и декларации.
- `pnpm run watch` пересобирает bundle при изменениях.

Библиотека ориентирована на браузер. SQLite создаётся отдельно в памяти для каждого вызова обработки и закрывается после формирования результата.
