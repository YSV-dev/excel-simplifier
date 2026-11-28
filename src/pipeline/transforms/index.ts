import { toUpperCase } from './to-upper-case.js'; import { toLowerCase } from './to-lower-case.js'; import { substring } from './substring.js'; import { trim } from './trim.js'; import { replace } from './replace.js'; import { toNumber } from './to-number.js'; import { concat } from './concat.js'; import { split } from './split.js'; import { trimStart } from './trim-start.js'; import { trimEnd } from './trim-end.js'; import { padStart } from './pad-start.js'; import { padEnd } from './pad-end.js'; import { toDate } from './to-date.js'; import { toBoolean } from './to-boolean.js';

import { removeSubstring } from './remove-substring.js';
import { ifNullPaste } from './if-null-paste.js';
import { calc } from './calc.js';

type TransformFactory = (value: unknown, ...args: never[]) => unknown;
export const transformFactories: Record<string, TransformFactory> = {
  toUpperCase, toLowerCase, substring, trim, replace, toNumber, concat, split,
  trimStart, trimEnd, padStart, padEnd, toDate, toBoolean, removeSubstring, ifNullPaste, calc,
};

export function parseTransformName(transformName: string): { name: string; args: string[] } {
  const match = /^([\w-]+)(?:\((.*)\))?$/.exec(transformName.trim());
  return match ? { name: match[1], args: match[2] ? splitArguments(match[2]) : [] } : { name: transformName, args: [] };
}

export function applyTransform(transformName: string, value: unknown): unknown {
  const { name, args } = parseTransformName(transformName);
  if (value === '' || ((value === null || value === undefined) && name !== 'ifNullPaste')) return value;
  const factory = transformFactories[name];
  if (!factory) throw new Error(`Unknown transform: ${name}`);
  const parsed = args.map(parseArgument);
  return (factory as (input: unknown, ...values: unknown[]) => unknown)(value, ...parsed);
}

function splitArguments(text: string): string[] {
  const args: string[] = [];
  let current = '';
  let quote = '';
  let escaped = false;
  for (const char of text) {
    if (escaped) { current += char; escaped = false; continue; }
    if (char === '\\' && quote) { current += char; escaped = true; continue; }
    if (quote) {
      current += char;
      if (char === quote) quote = '';
    } else if (char === '"' || char === "'") {
      quote = char;
      current += char;
    } else if (char === ',') {
      args.push(current.trim());
      current = '';
    } else current += char;
  }
  args.push(current.trim());
  return args;
}

function parseArgument(argument: string): unknown {
  const quoted = /^(?:'([\s\S]*)'|"([\s\S]*)")$/.exec(argument);
  if (quoted) return (quoted[1] ?? quoted[2]).replace(/\\([\\'"])/g, '$1');
  if (argument === 'true') return true;
  if (argument === 'false') return false;
  if (argument === 'null') return null;
  return argument !== '' && Number.isFinite(Number(argument)) ? Number(argument) : argument;
}
