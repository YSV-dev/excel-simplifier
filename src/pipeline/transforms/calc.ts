type Token = { type: 'number'; value: number } | { type: 'x' } | { type: 'operator'; value: string };

export function calc(value: unknown, expression: string): number {
  const x = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(x)) throw new Error(`calc requires a numeric value for x, received: ${String(value)}`);
  const tokens = tokenize(expression);
  let cursor = 0;

  const peek = (): Token | undefined => tokens[cursor];
  const isOperator = (...values: string[]): boolean => {
    const token = peek();
    return token?.type === 'operator' && values.includes(token.value);
  };
  const take = (): Token => {
    const token = tokens[cursor++];
    if (!token) throw new Error(`Unexpected end of calc expression: ${expression}`);
    return token;
  };
  const primary = (): number => {
    const token = take();
    if (token.type === 'number') return token.value;
    if (token.type === 'x') return x;
    if (token.type === 'operator' && token.value === '(') {
      const result = addition();
      const closing = take();
      if (closing.type !== 'operator' || closing.value !== ')') throw new Error(`Expected ')' in calc expression: ${expression}`);
      return result;
    }
    throw new Error(`Unexpected token in calc expression: ${expression}`);
  };
  const power = (): number => {
    const left = primary();
    if (isOperator('**')) {
      take();
      return left ** unary();
    }
    return left;
  };
  const unary = (): number => {
    if (isOperator('+', '-')) {
      const sign = (take() as Extract<Token, { type: 'operator' }>).value;
      return (sign === '-' ? -1 : 1) * unary();
    }
    return power();
  };
  const multiplication = (): number => {
    let result = unary();
    while (isOperator('*', '/', '%')) {
      const operator = (take() as Extract<Token, { type: 'operator' }>).value;
      const right = unary();
      if (operator === '*') result *= right;
      else if (operator === '/') result /= right;
      else result %= right;
    }
    return result;
  };
  function addition(): number {
    let result = multiplication();
    while (isOperator('+', '-')) {
      const operator = (take() as Extract<Token, { type: 'operator' }>).value;
      const right = multiplication();
      result = operator === '+' ? result + right : result - right;
    }
    return result;
  }

  const result = addition();
  if (cursor !== tokens.length || !Number.isFinite(result)) throw new Error(`Invalid calc expression: ${expression}`);
  return result;
}

function tokenize(expression: string): Token[] {
  const tokens: Token[] = [];
  let index = 0;
  while (index < expression.length) {
    if (/\s/.test(expression[index])) { index++; continue; }
    const number = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(expression.slice(index));
    if (number) {
      tokens.push({ type: 'number', value: Number(number[0]) });
      index += number[0].length;
      continue;
    }
    if (expression[index] === 'x') { tokens.push({ type: 'x' }); index++; continue; }
    const operator = expression.slice(index, index + 2) === '**' ? '**' : expression[index];
    if ('+-*/%()'.includes(operator[0])) {
      tokens.push({ type: 'operator', value: operator });
      index += operator.length;
      continue;
    }
    throw new Error(`Unsupported character in calc expression at position ${index}: ${expression}`);
  }
  if (!tokens.length) throw new Error('calc expression must not be empty');
  return tokens;
}
