import type { SheetValidationPhase } from '../config/config.js';
import { parseValidationRule } from '../config/validation-rule.js';
import { SOURCE_ROW_NUMBER, type PhaseResult, type ProcessingError, type RawRow } from '../processing/index.js';
import { isEmail, isPhone, minLength, maxLength, minValue, maxValue, regex } from './validators/index.js';
import { date } from './validators/date.validator.js';
import { dateRange, numberRange } from './validators/range.validator.js';
import { isTime, startWith, endWith, isNumber, isFloat, isInt, inArray } from './validators/index.js';
import { logProcess } from './logger.js';

export function validatePhase(rows: RawRow[], rules: SheetValidationPhase, phase: 'pre' | 'post', strict: boolean, sheetId = '', loggingEnabled = true, language: 'en' | 'ru' = 'en'): PhaseResult {
  logProcess({ process: `validation.${phase}`, message: 'Starting validation', details: { sheetId, rowCount: rows.length } }, loggingEnabled);
  const valid: RawRow[] = []; const errors: ProcessingError[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]; const rowErrors: ProcessingError[] = [];
    for (const [key, validations] of Object.entries(rules)) for (const rule of validations) {
      const parsedRule = parseValidationRule(rule);
      const name = parsedRule?.name ?? rule; const args = parsedRule?.args ?? [];
      const value = row[key]; let validValue: boolean;
      switch (name) {
        case 'isNotNull': validValue = value !== null && value !== undefined && value !== ''; break;
        case 'isDate': validValue = args.length === 1 && date(value, args[0]); break;
        case 'inRange': validValue = args.length === 2 && numberRange(value, Number(args[0]), Number(args[1])); break;
        case 'dateRange': validValue = args.length === 3 && dateRange(value, args[0], args[1], args[2]); break;
        case 'isEmail': validValue = isEmail(value); break;
        case 'isPhone': validValue = isPhone(value, (args[0] as 'international' | 'national' | 'flexible') ?? 'flexible'); break;
        case 'minLength': validValue = args.length === 1 && minLength(value, Number(args[0])); break;
        case 'maxLength': validValue = args.length === 1 && maxLength(value, Number(args[0])); break;
        case 'minValue': validValue = args.length === 1 && minValue(value, Number(args[0])); break;
        case 'maxValue': validValue = args.length === 1 && maxValue(value, Number(args[0])); break;
        case 'regex': validValue = args.length >= 1 && regex(value, args[0], args[1]); break;
        case 'isTime': validValue = isTime(value); break;
        case 'startWith': validValue = args.length === 1 && startWith(value, args[0]); break;
        case 'endWith': validValue = args.length === 1 && endWith(value, args[0]); break;
        case 'isNumber': validValue = isNumber(value); break;
        case 'isFloat': validValue = isFloat(value); break;
        case 'isInt': validValue = isInt(value); break;
        case 'inArray': validValue = args.length > 0 && inArray(value, args); break;
        default: validValue = true;
      }
      if (parsedRule?.negated) validValue = !validValue;
      if (!validValue) rowErrors.push({ phase, sheetId, row: typeof row[SOURCE_ROW_NUMBER] === 'number' ? row[SOURCE_ROW_NUMBER] : i, columnKey: key, message: validationMessage(name, args, language) });
    }
    if (rowErrors.length) { errors.push(...rowErrors); if (strict) return { rows: valid, errors, stopped: true }; }
    else valid.push(row);
  }
  logProcess({ process: `validation.${phase}`, message: 'Validation complete', details: { sheetId, validRows: valid.length, errorCount: errors.length } }, loggingEnabled);
  return { rows: valid, errors, stopped: false };
}

function validationMessage(name: string, args: string[], language: 'en' | 'ru'): string {
  const templates: Record<string, [string, string]> = {
    isNotNull: ['Field is required', 'Поле должно быть заполнено'], isDate: ['Field must contain a valid date', 'Поле должно содержать корректную дату'],
    inRange: [`Value must be between ${args[0]} and ${args[1]}`, `Значение должно быть от ${args[0]} до ${args[1]}`],
    dateRange: ['Date is outside the allowed range', 'Дата вне допустимого диапазона'],
    isEmail: ['Enter a valid email address', 'Укажите корректный адрес электронной почты'], isPhone: ['Enter a valid phone number', 'Укажите корректный номер телефона'], regex: ['Value has an invalid format', 'Значение имеет неверный формат'],
    minLength: [`Must contain at least ${args[0]} characters`, `Минимальная длина: ${args[0]} символа`], maxLength: [`Must contain no more than ${args[0]} characters`, `Максимальная длина: ${args[0]} символов`], minValue: [`Must be at least ${args[0]}`, `Значение должно быть не меньше ${args[0]}`], maxValue: [`Must be no more than ${args[0]}`, `Значение должно быть не больше ${args[0]}`],
  };
  return (templates[name] ?? ['Value is invalid', 'Недопустимое значение'])[language === 'ru' ? 1 : 0];
}
