export const readConditionNames = [
  'equals', 'notEquals', 'contains', 'notContains', 'startsWith', 'endsWith',
  'greaterThan', 'greaterThanOrEqual', 'lessThan', 'lessThanOrEqual',
  'in', 'notIn', 'isEmpty', 'isNotEmpty',
] as const;

export type ReadConditionName = typeof readConditionNames[number];
export interface ParsedReadCondition { name: ReadConditionName; args: unknown[] }

export function parseReadCondition(expression: unknown): ParsedReadCondition | null {
  if (typeof expression !== 'string' || !expression.trim()) return null;
  const text = expression.trim();
  const open = text.indexOf('(');
  const name = (open < 0 ? text : text.slice(0, open)).trim();
  if (!(readConditionNames as readonly string[]).includes(name)) return null;
  if (open < 0) return ['isEmpty', 'isNotEmpty'].includes(name) ? { name: name as ReadConditionName, args: [] } : null;
  if (!text.endsWith(')')) return null;
  const args = parseArguments(text.slice(open + 1, -1));
  return args ? { name: name as ReadConditionName, args } : null;
}

export function validateReadCondition(expression: unknown): string | null {
  if (typeof expression !== 'string' || !expression.trim()) return 'Condition operator must be a non-empty expression';
  const parsed = parseReadCondition(expression);
  if (!parsed) return 'Unsupported or malformed read condition';
  const { name, args } = parsed;
  if (['isEmpty', 'isNotEmpty'].includes(name)) return args.length === 0 ? null : `Condition "${name}" does not accept arguments`;
  if (['in', 'notIn'].includes(name)) return args.length > 0 ? null : `Condition "${name}" requires one or more values`;
  if (args.length !== 1) return `Condition "${name}" requires exactly one argument`;
  if (['greaterThan', 'greaterThanOrEqual', 'lessThan', 'lessThanOrEqual'].includes(name) && !isNumeric(args[0])) {
    return `Condition "${name}" requires one number`;
  }
  return null;
}

export function readConditionMatches(value: unknown, expression: unknown): boolean {
  const parsed = parseReadCondition(expression);
  if (!parsed) return false;
  const [expected] = parsed.args;
  const equal = (left: unknown, right: unknown): boolean => left === right ||
    (left !== null && left !== undefined && right !== null && right !== undefined && String(left) === String(right));
  const compare = (left: unknown, right: unknown): number => {
    const leftNumber = comparableNumber(left);
    const rightNumber = comparableNumber(right);
    if (leftNumber !== undefined && rightNumber !== undefined) return leftNumber - rightNumber;
    return String(left).localeCompare(String(right));
  };
  const text = String(value ?? '');
  switch (parsed.name) {
    case 'equals': return equal(value, expected);
    case 'notEquals': return !equal(value, expected);
    case 'contains': return text.includes(String(expected ?? ''));
    case 'notContains': return !text.includes(String(expected ?? ''));
    case 'startsWith': return text.startsWith(String(expected ?? ''));
    case 'endsWith': return text.endsWith(String(expected ?? ''));
    case 'greaterThan': return value !== null && value !== undefined && compare(value, expected) > 0;
    case 'greaterThanOrEqual': return value !== null && value !== undefined && compare(value, expected) >= 0;
    case 'lessThan': return value !== null && value !== undefined && compare(value, expected) < 0;
    case 'lessThanOrEqual': return value !== null && value !== undefined && compare(value, expected) <= 0;
    case 'in': return parsed.args.some(item => equal(value, item));
    case 'notIn': return !parsed.args.some(item => equal(value, item));
    case 'isEmpty': return value === null || value === undefined || value === '';
    case 'isNotEmpty': return value !== null && value !== undefined && value !== '';
  }
}

function parseArguments(text: string): unknown[] | null {
  if (!text.trim()) return [];
  const args: unknown[] = [];
  let current = '';
  let quote = '';
  let escaped = false;
  let wasQuoted = false;
  let closedQuote = false;
  for (const character of text) {
    if (escaped) { current += character; escaped = false; continue; }
    if (quote) {
      if (character === '\\') { escaped = true; continue; }
      if (character === quote) { quote = ''; closedQuote = true; continue; }
      current += character;
      continue;
    }
    if (character === "'" || character === '"') {
      if (current.trim() || closedQuote) return null;
      quote = character;
      wasQuoted = true;
      continue;
    }
    if (character === ',') {
      if (quote) return null;
      const argument = coerceArgument(current, wasQuoted, closedQuote);
      if (argument === invalidArgument) return null;
      args.push(argument);
      current = '';
      wasQuoted = false;
      closedQuote = false;
      continue;
    }
    if (closedQuote) {
      if (character.trim()) return null;
      continue;
    }
    current += character;
  }
  if (quote || escaped) return null;
  const argument = coerceArgument(current, wasQuoted, closedQuote);
  if (argument === invalidArgument) return null;
  args.push(argument);
  return args;
}

const invalidArgument = Symbol('invalid argument');
function coerceArgument(text: string, wasQuoted: boolean, closedQuote: boolean): unknown | typeof invalidArgument {
  if (wasQuoted) return closedQuote ? text : invalidArgument;
  const value = text.trim();
  if (!value) return invalidArgument;
  if (value === 'true') return true;
  if (value === 'false') return false;
  if (value === 'null') return null;
  return isNumeric(value) ? Number(value) : value;
}

function isNumeric(value: unknown): boolean {
  return (typeof value === 'number' || typeof value === 'string') && String(value).trim() !== '' && Number.isFinite(Number(value));
}

function comparableNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}
