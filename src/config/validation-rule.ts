export interface ParsedValidationRule {
  name: string;
  args: string[];
  negated: boolean;
}

const noArgumentRules = new Set(['isNotNull', 'isEmail', 'isTime', 'isNumber', 'isFloat', 'isInt']);
const singleTextArgumentRules = new Set(['isDate', 'startWith', 'endWith']);
const oneIntegerArgumentRules = new Set(['minLength', 'maxLength']);
const oneNumberArgumentRules = new Set(['minValue', 'maxValue']);
const supportedRuleNames = new Set([
  ...noArgumentRules,
  ...singleTextArgumentRules,
  ...oneIntegerArgumentRules,
  ...oneNumberArgumentRules,
  'isPhone', 'isEmail', 'inRange', 'dateRange', 'regex', 'inArray',
]);

export function parseValidationRule(rule: unknown): ParsedValidationRule | null {
  if (typeof rule !== 'string' || !rule.trim()) return null;
  const text = rule.trim();
  const openParen = text.indexOf('(');
  if (openParen < 0) {
    const negated = text.startsWith('!');
    return { name: negated ? text.slice(1) : text, args: [], negated };
  }

  const rawName = text.slice(0, openParen).trim();
  const negated = rawName.startsWith('!');
  const name = negated ? rawName.slice(1) : rawName;
  if (!name || !text.endsWith(')')) return null;
  const argsText = text.slice(openParen + 1, -1);
  const args = splitArguments(argsText);
  return args ? { name, args, negated } : null;
}

/** Returns null when a rule is supported, otherwise a readable reason. */
export function validateValidationRule(rule: unknown): string | null {
  const parsed = parseValidationRule(rule);
  if (!parsed) return 'Rule must be a name or a name followed by a valid argument list';

  const { name, args } = parsed;
  if (!supportedRuleNames.has(name)) return `Unknown validation rule "${name}"`;

  if (noArgumentRules.has(name)) {
    return args.length === 0 ? null : `Rule "${name}" does not accept arguments`;
  }
  if (singleTextArgumentRules.has(name)) {
    const needsValue = name === 'isDate';
    return args.length === 1 && (!needsValue || args[0].length > 0)
      ? null
      : `Rule "${name}" requires one${needsValue ? ' non-empty' : ''} argument`;
  }
  if (oneIntegerArgumentRules.has(name)) {
    return args.length === 1 && isInteger(args[0]) && Number(args[0]) >= 0
      ? null
      : `Rule "${name}" requires one non-negative integer`;
  }
  if (oneNumberArgumentRules.has(name)) {
    return args.length === 1 && isNumber(args[0]) ? null : `Rule "${name}" requires one number`;
  }
  if (name === 'isPhone') {
    return args.length === 0 || (args.length === 1 && ['international', 'national', 'flexible'].includes(args[0]))
      ? null
      : 'Rule "isPhone" accepts international, national, or flexible';
  }
  if (name === 'inRange') {
    return args.length === 2 && args.every(isNumber) ? null : 'Rule "inRange" requires two numbers';
  }
  if (name === 'dateRange') {
    return args.length === 3 && args.every(arg => arg.length > 0)
      ? null
      : 'Rule "dateRange" requires minimum date, maximum date, and format';
  }
  if (name === 'regex') {
    if ((args.length !== 1 && args.length !== 2) || !args[0]) return 'Rule "regex" requires a pattern and optional flags';
    try {
      new RegExp(args[0], args[1]);
      return null;
    } catch {
      return 'Rule "regex" has an invalid pattern or flags';
    }
  }
  if (name === 'inArray') {
    return args.length > 0 ? null : 'Rule "inArray" requires one or more values';
  }
  return null;
}

function splitArguments(text: string): string[] | null {
  if (!text.trim()) return [];
  const result: string[] = [];
  let current = '';
  let argumentStarted = false;
  let quote = '';
  let parentheses = 0;
  let escaped = false;

  for (const character of text) {
    if (escaped) {
      current += character;
      argumentStarted = true;
      escaped = false;
      continue;
    }
    if (character === '\\' && quote) {
      current += character;
      argumentStarted = true;
      escaped = true;
      continue;
    }
    if (quote) {
      if (character === quote) quote = '';
      else current += character;
      argumentStarted = true;
      continue;
    }
    if (character === '"' || character === "'") {
      quote = character;
      argumentStarted = true;
      continue;
    }
    if (character === '(') parentheses++;
    if (character === ')') {
      if (parentheses === 0) return null;
      parentheses--;
    }
    if (character === ',' && parentheses === 0) {
      if (!current.trim() && !argumentStarted) return null;
      result.push(current.trim());
      current = '';
      argumentStarted = false;
    } else {
      current += character;
      if (!character.trim()) continue;
      argumentStarted = true;
    }
  }

  if (quote || escaped || parentheses !== 0 || (!current.trim() && !argumentStarted)) return null;
  result.push(current.trim());
  return result;
}

function isNumber(value: string): boolean {
  return value.trim() !== '' && Number.isFinite(Number(value));
}

function isInteger(value: string): boolean {
  return isNumber(value) && Number.isInteger(Number(value));
}
