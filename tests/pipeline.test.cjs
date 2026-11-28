const { applyTransform } = require('../src/pipeline/transforms/index.ts');
const validators = require('../src/pipeline/validators/index.ts');
const { validatePhase } = require('../src/pipeline/validate-phase.ts');

function loadMfcExampleConfig(fs = require('fs')) {
  const vm = require('vm');
  const context = {};
  vm.runInNewContext(fs.readFileSync('MFC_EXAMPLE.json', 'utf8') + ';globalThis.config = MFC_SINGLE_MONTH_CONFIG', context);
  return context.config;
}

describe('transforms', () => {
  test.each([
    ['toUpperCase', 'hello', 'HELLO'], ['toLowerCase', 'HELLO', 'hello'],
    ['trim', '  hello  ', 'hello'], ['trimStart', '  hello  ', 'hello  '],
    ['trimEnd', '  hello  ', '  hello'], ['substring(1,4)', 'hello', 'ell'],
    ['replace(l,x)', 'hello', 'hexxo'], ['toNumber', '42', 42],
    ['concat(-,!)', 'hello', 'hello-!'], ['split(|)', 'a|b', ['a', 'b']],
    ['padStart(4,0)', '7', '0007'], ['padEnd(4,0)', '7', '7000'],
    ['calc(x/100)', 25, 0.25], ['calc((x+2)*3)', 4, 18], ['calc(x**2)', 3, 9],
  ])('applies %s', (name, input, expected) => expect(applyTransform(name, input)).toEqual(expected));

  test('removes a matching substring only inside the selected range', () => {
    expect(applyTransform("removeSubstring(' ГО', -3)", 'МФЦ Фрязино ГО')).toBe('МФЦ Фрязино');
    expect(applyTransform("removeSubstring('МФЦ ', 0, 4)", 'МФЦ Фрязино')).toBe('Фрязино');
    expect(applyTransform("removeSubstring('de', -3)", 'abcdef')).toBe('abcf');
    expect(applyTransform("removeSubstring('de', 0, 3)", 'abcdef')).toBe('abcdef');
  });
  test('ifNullPaste inserts primitive values only for nullish input', () => {
    expect(applyTransform("ifNullPaste('Нет данных')", null)).toBe('Нет данных');
    expect(applyTransform('ifNullPaste(0)', undefined)).toBe(0);
    expect(applyTransform('ifNullPaste(false)', null)).toBe(false);
    expect(applyTransform('ifNullPaste(null)', null)).toBeNull();
    expect(applyTransform("ifNullPaste('fallback')", 'value')).toBe('value');
  });
  test('converts dates and booleans and preserves empty values', () => {
    expect(applyTransform('toBoolean', 'yes')).toBe(true);
    expect(applyTransform('toDate', '2024-01-01')).toMatch(/^2024-01-01T/);
    expect(applyTransform('trim', '')).toBe('');
    expect(applyTransform('toNumber', null)).toBeNull();
  });
});

describe('validators', () => {
  test('checks time and numeric types', () => {
    expect(validators.isTime('23:59:59')).toBe(true);
    expect(validators.isTime('24:00')).toBe(false);
    expect(validators.isNumber('2.5')).toBe(true);
    expect(validators.isNumber('2')).toBe(true);
    expect(validators.isNumber(' ')).toBe(false);
    expect(validators.isNumber(true)).toBe(false);
    expect(validators.isNumber('x')).toBe(false);
    expect(validators.isFloat('2.5')).toBe(true);
    expect(validators.isFloat('2')).toBe(false);
    expect(validators.isInt('2')).toBe(true);
    expect(validators.isInt('2.5')).toBe(false);
  });
  test('checks string patterns and membership', () => {
    expect(validators.startWith('alpha', 'al')).toBe(true);
    expect(validators.endWith('alpha', 'ha')).toBe(true);
    expect(validators.inArray('x', ['x', 'y'])).toBe(true);
    expect(validators.inArray('z', ['x', 'y'])).toBe(false);
  });
  test('checks existing validators', () => {
    expect(validators.isEmail('a@example.com')).toBe(true);
    expect(validators.isPhone('1234567890', 'national')).toBe(true);
    expect(validators.minLength('abc', 3)).toBe(true);
    expect(validators.maxLength('abc', 3)).toBe(true);
    expect(validators.minValue(3, 2)).toBe(true);
    expect(validators.maxValue(3, 4)).toBe(true);
    expect(validators.regex('1234', '^\\d{4}$')).toBe(true);
    expect(validators.date('29.02.2024', 'DD.MM.YYYY')).toBe(true);
    expect(validators.numberRange(5, 0, 10)).toBe(true);
    expect(validators.dateRange('15.06.2024', '01.01.2024', '31.12.2024', 'DD.MM.YYYY')).toBe(true);
  });
  test('runs named rules through validation phase', () => {
    const result = validatePhase([{ value: '12' }], { value: ['isInt'] }, 'post', false, '', false);
    expect(result.errors).toHaveLength(0);
    const invalid = validatePhase([{ value: 'bad' }], { value: ['isInt'] }, 'post', false, '', false);
    expect(invalid.errors).toHaveLength(1);
  });
  test('negates validation rules prefixed with !', () => {
    const result = validatePhase([{ value: 'not a time', __sourceRowNumber: 17 }], { value: ['!isTime'] }, 'post', false, '', false);
    expect(result.errors).toHaveLength(0);
    const invalid = validatePhase([{ value: '12:30', __sourceRowNumber: 18 }], { value: ['!isTime'] }, 'post', false, '', false);
    expect(invalid.errors[0].row).toBe(18);
  });
});

describe('validation rule config parsing', () => {
  const { validateValidationRule } = require('../src/config/validation-rule.ts');

  test.each([
    'isNotNull', 'isDate(DD.MM.YYYY)', 'inRange(0,100)',
    'dateRange(01.01.2020,31.12.2030,DD.MM.YYYY)', 'isEmail', 'isPhone',
    'isPhone(national)', 'minLength(1)', 'maxLength(10)', 'minValue(-1.5)',
    'maxValue(12)', 'regex(^\\d{4}$)', 'regex(^a(b,c)$,i)', 'isTime',
    "startWith('hello, world')", 'endWith(world)', 'isNumber', 'isFloat',
    'isInt', "inArray('a,b',c)", '!isTime', '!isPhone(national)',
  ])('accepts %s', rule => expect(validateValidationRule(rule)).toBeNull());

  test.each([
    ['isNotNull(true)', 'does not accept arguments'],
    ['isPhone(unknown)', 'accepts international'],
    ['minLength(-1)', 'non-negative integer'],
    ['inRange(1)', 'requires two numbers'],
    ['regex([,z)', 'invalid pattern or flags'],
    ['unknownRule', 'Unknown validation rule'],
  ])('explains why %s is invalid', (rule, message) => {
    expect(validateValidationRule(rule)).toContain(message);
  });

  test('reports the invalid rule and its config path', () => {
    const { validateConfig } = require('../src/config/config-validator/index.ts');
    const fs = require('fs');
    const config = loadMfcExampleConfig(fs);
    config.sheets.rating.validation.post.mfcName = ['isNotNull(true)'];
    try {
      validateConfig(config);
      throw new Error('Expected invalid config');
    } catch (error) {
      expect(error.issues).toContainEqual(expect.objectContaining({
        path: 'sheets.rating.validation.post.mfcName[0]',
        message: expect.stringContaining('does not accept arguments'),
      }));
    }
  });
});

describe('source row numbers', () => {
  test('validation errors use 1-based document row numbers after read filters', () => {
    const XLSX = require('xlsx');
    const { readSheetWithRowNumbers } = require('../src/io/read-sheet.ts');
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ['Name', 'Status'], ['First', 'skip'], ['Second', 'keep'], ['Third', 'skip'],
    ]), 'Data');
    const rows = readSheetWithRowNumbers(workbook, {
      sheetIndex: 0, headerRow: 0, dataStartRow: 1,
      columns: [{ key: 'status', index: 1, type: 'string' }],
    }, { conditions: [{ column: 'status', operator: "equals('skip')" }] });
    const phase = validatePhase(rows, { status: ['isEmail'] }, 'pre', false, 'data', false);
    expect(phase.errors.map(error => error.row)).toEqual([2, 4]);
  });

  test('adds configured header and subheader labels to returned processing errors', async () => {
    const XLSX = require('xlsx');
    const { processWorkbook } = require('../src/process-workbook.ts');
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ['МФЦ'], ['Электронная почта'], ['bad-email'],
    ]), 'Rating');
    const data = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const config = {
      output: { type: 'object', table: [{ name: 'email', type: 'string', label: 'Email', source: { kind: 'column', sheet: 'rating', key: 'email' } }] },
      failFast: false, meta: { includeMetadata: false }, logging: { enabled: false },
      sheets: { rating: {
        structure: { sheetIndex: 0, headerRow: 0, subHeaderRow: 1, dataStartRow: 2, columns: [{ key: 'email', index: 0, type: 'string' }] },
        options: { skipEmptyRows: false, trim: false, nullifyEmpty: false },
        transformations: {}, validation: { strict: false, pre: { email: ['isEmail'] }, post: {} }, output: {},
      } },
    };
    const result = await processWorkbook(data, config);
    expect(result.errors[0]).toEqual(expect.objectContaining({
      row: 3, columnHeader: 'МФЦ', subHeader: 'Электронная почта', columnKey: 'email',
    }));
  });

  test('allows structures without headerRow and preserves the old error column key', async () => {
    const XLSX = require('xlsx');
    const { processWorkbook } = require('../src/process-workbook.ts');
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['bad-email']]), 'Rating');
    const data = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' });
    const config = {
      output: { type: 'object', table: [{ name: 'email', type: 'string', label: 'Email', source: { kind: 'column', sheet: 'rating', key: 'email' } }] },
      failFast: false, meta: { includeMetadata: false }, logging: { enabled: false },
      sheets: { rating: {
        structure: { sheetIndex: 0, dataStartRow: 0, columns: [{ key: 'email', index: 0, type: 'string' }] },
        options: { skipEmptyRows: false, trim: false, nullifyEmpty: false },
        transformations: {}, validation: { strict: false, pre: { email: ['isEmail'] }, post: {} }, output: {},
      } },
    };
    const result = await processWorkbook(data, config);
    expect(result.errors[0].columnKey).toBe('email');
    expect(result.errors[0].columnHeader).toBeUndefined();
  });

  test('uses the real MFC example header rows and column indexes', async () => {
    const fs = require('fs');
    const XLSX = require('xlsx');
    const { processWorkbook } = require('../src/process-workbook.ts');
    const config = loadMfcExampleConfig(fs);
    const inputName = fs.readdirSync('.').find(name => name.startsWith('rating_01_01_2026_31_01_2026'));
    const workbook = XLSX.readFile(inputName, { type: 'file' });
    const result = await processWorkbook(XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }), config);
    expect(result.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ columnKey: 'avg_wait_time', columnHeader: 'Среднее время ожидания заявителей в очереди', subHeader: 'Значение показателя' }),
      expect.objectContaining({ columnKey: 'population', columnHeader: 'Численность населения ГО' }),
    ]));
  });
});

describe('read conditions', () => {
  const { readConditionMatches } = require('../src/config/read-condition.ts');
  const { validateConfig } = require('../src/config/config-validator/index.ts');

  test.each([
    ['equals(5)', 5, true], ['notEquals(5)', 4, true],
    ["equals('text, with comma')", 'text, with comma', true],
    ['contains(ell)', 'hello', true], ['notContains(x)', 'hello', true],
    ["startsWith('МФЦ')", 'МФЦ Фрязино', true], ['endsWith(ГО)', 'Фрязино ГО', true],
    ['greaterThan(2)', 3, true], ['greaterThanOrEqual(3)', 3, true],
    ['lessThan(4)', 3, true], ['lessThanOrEqual(3)', 3, true],
    ["in('Активен','Завершён')", 'Активен', true], ['notIn(1,2)', 3, true],
    ['isEmpty', null, true], ['isNotEmpty', 'x', true],
  ])('evaluates %s', (condition, value, expected) => expect(readConditionMatches(value, condition)).toBe(expected));

  test('rejects malformed rules and legacy value properties', () => {
    expect(readConditionMatches('x', 'in()')).toBe(false);
    const config = loadMfcExampleConfig();
    config.sheets.rating.read = { conditions: [{ column: 'mfc_name', operator: 'equals', value: 'x' }] };
    expect(() => validateConfig(config)).toThrow(expect.objectContaining({
      issues: expect.arrayContaining([expect.objectContaining({ path: 'sheets.rating.read.conditions[0].value' })]),
    }));
  });

  test('validates read condition function arguments', () => {
    const config = loadMfcExampleConfig();
    config.sheets.rating.read = { conditions: [{ column: 'mfc_name', operator: 'greaterThan(text)' }] };
    expect(() => validateConfig(config)).toThrow(expect.objectContaining({
      issues: expect.arrayContaining([expect.objectContaining({ path: 'sheets.rating.read.conditions[0].operator' })]),
    }));
  });
});

describe('excel output', () => {
  test('writes each configured output sheet with its own table', async () => {
    const { buildOutput } = require('../src/pipeline/build-output.ts');
    const XLSX = require('xlsx');
    const config = {
      output: {
        type: 'excel',
        sheets: [
          { sheetName: 'Names', table: [{ name: 'name', type: 'string', label: 'Name', source: { kind: 'column', sheet: 'base', key: 'name' } }] },
          { sheetName: 'Scores', table: [{ name: 'score', type: 'number', label: 'Score', source: { kind: 'column', sheet: 'base', key: 'score' } }] },
        ],
      },
      sheets: { base: { structure: { columns: [{ key: 'name' }, { key: 'score' }] } } },
      meta: { includeMetadata: false }, logging: { enabled: false },
    };
    const blob = buildOutput([{ s0_name: 'Ada', s0_score: 10 }], config);
    const workbook = XLSX.read(await blob.arrayBuffer());
    expect(workbook.SheetNames).toEqual(['Names', 'Scores']);
    expect(XLSX.utils.sheet_to_json(workbook.Sheets.Names, { header: 1 })).toEqual([['Name'], ['Ada']]);
    expect(XLSX.utils.sheet_to_json(workbook.Sheets.Scores, { header: 1 })).toEqual([['Score'], [10]]);
  });

  test('runs per-sheet SQL queries, uses result headers, and logs complete SQL errors', async () => {
    const { buildOutputFromDatabase } = require('../src/pipeline/build-output.ts');
    const XLSX = require('xlsx');
    const database = {
      run: jest.fn(),
      prepare: jest.fn(query => {
        if (query === 'SELECT bad') throw new Error('SQLITE_ERROR: no such column: missing');
        return {
          getColumnNames: () => ['MFC name', 'Score'],
          step: (() => { let hasRow = false; return () => !hasRow && (hasRow = true); })(),
          getAsObject: () => ({ 'MFC name': 'Альфа', Score: 10 }),
          free: jest.fn(),
        };
      }),
    };
    const logSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const result = buildOutputFromDatabase(database, { base: [] }, {
      output: { type: 'excel', sheets: [
        { sheetName: 'Data', query: 'SELECT good' },
        { sheetName: 'Broken', query: 'SELECT bad' },
      ] },
      sheets: { base: { structure: { columns: [{ key: 'id', type: 'number' }] } } },
      meta: { includeMetadata: false }, failFast: false, logging: { enabled: true },
    });
    const workbook = XLSX.read(await result.data.arrayBuffer());
    expect(workbook.SheetNames).toEqual(['Data']);
    expect(XLSX.utils.sheet_to_json(workbook.Sheets.Data, { header: 1 })).toEqual([['MFC name', 'Score'], ['Альфа', 10]]);
    expect(result.errors).toEqual([expect.objectContaining({ phase: 'output', sheetId: 'Broken', message: expect.stringContaining('no such column: missing') })]);
    expect(logSpy).toHaveBeenCalledWith('[excel-tools]', expect.objectContaining({
      query: 'SELECT bad', stack: expect.stringContaining('no such column: missing'),
    }));
    logSpy.mockRestore();
  });

  test('executes each table output with its own joins', async () => {
    const { buildOutputFromDatabase } = require('../src/pipeline/build-output.ts');
    const XLSX = require('xlsx');
    const initSqlJs = require('sql.js/dist/sql-asm.js');
    const SQL = await initSqlJs();
    const db = new SQL.Database();
    const config = {
      output: { type: 'excel', sheets: [
        { sheetName: 'Joined', joins: [{ sheet: 'detail', leftKey: 'id', rightKey: 'baseId', type: 'LEFT' }], table: [
          { name: 'name', type: 'string', label: 'Name', source: { kind: 'column', sheet: 'base', key: 'name' } },
          { name: 'score', type: 'number', label: 'Score', source: { kind: 'column', sheet: 'detail', key: 'score' } },
        ] },
        { sheetName: 'Base only', table: [
          { name: 'name', type: 'string', label: 'Name', source: { kind: 'column', sheet: 'base', key: 'name' } },
        ] },
      ] },
      sheets: {
        base: { structure: { columns: [{ key: 'id', type: 'number' }, { key: 'name', type: 'string' }] } },
        detail: { structure: { columns: [{ key: 'baseId', type: 'number' }, { key: 'score', type: 'number' }] } },
      },
      meta: { includeMetadata: false }, failFast: false, logging: { enabled: false },
    };
    const result = buildOutputFromDatabase(db, {
      base: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Bea' }],
      detail: [{ baseId: 1, score: 9 }],
    }, config);
    const workbook = XLSX.read(await result.data.arrayBuffer());
    expect(workbook.SheetNames).toEqual(['Joined', 'Base only']);
    expect(XLSX.utils.sheet_to_json(workbook.Sheets.Joined, { header: 1, defval: null })).toEqual([
      ['Name', 'Score'], ['Ada', 9], ['Bea', null],
    ]);
    expect(XLSX.utils.sheet_to_json(workbook.Sheets['Base only'], { header: 1 })).toEqual([
      ['Name'], ['Ada'], ['Bea'],
    ]);
    db.close();
  });

  test('accepts the updated multi-sheet configuration example', () => {
    const { validateConfig } = require('../src/config/config-validator/index.ts');
    const fs = require('fs');
    const example = loadMfcExampleConfig(fs);
    expect(() => validateConfig(example)).not.toThrow();
  });

  test('accepts the configuration shown in the browser demo', () => {
    const { validateConfig } = require('../src/config/config-validator/index.ts');
    const fs = require('fs');
    const html = fs.readFileSync('demo/index.html', 'utf8');
    const match = html.match(/^    const BASE_CONFIG = (\{[\s\S]*?\n    \});/m);
    expect(match).not.toBeNull();
    const config = new Function(`return (${match[1]})`)();
    expect(() => validateConfig(config)).not.toThrow();
  });
});
