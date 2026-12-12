import type { Condition, Operand } from './definitions';
import type { SimView } from './world';
import { StrictMath } from './strictMath';

export type Reader = Pick<SimView, 'attribute' | 'hasAttribute' | 'hasTag'>;

export function finite(value: number, operation: string): number {
  if (!Number.isFinite(value)) throw new Error(operation + ' 非有限结果');
  return value;
}

export function evaluate(ctx: Reader, expr: Operand, source: number, target: number): number | null {
  if (typeof expr === 'number') return expr;
  if ('self' in expr) return ctx.attribute(source, expr.self);
  if ('target' in expr) return ctx.attribute(target, expr.target);
  const { op, args } = expr;
  const x = evaluate(ctx, args[0]!, source, target);
  if (x === null) return null;
  switch (op) {
    case 'neg': return -x;
    case 'sin': case 'cos': case 'tan': case 'exp': case 'log':
      return finite(StrictMath[op](x), op);
  }
  const y = evaluate(ctx, args[1]!, source, target);
  if (y === null) return null;
  switch (op) {
    case '+': return finite(x + y, op);
    case '-': return finite(x - y, op);
    case '*': return finite(x * y, op);
    case '/':
      if (y === 0) throw new Error('除零');
      return finite(x / y, op);
    case 'min': return Math.min(x, y);
    case 'max': return Math.max(x, y);
    case 'atan2': case 'pow': return finite(StrictMath[op](x, y), op);
    case 'clamp': {
      const upper = evaluate(ctx, args[2]!, source, target);
      if (upper === null) return null;
      if (y > upper) throw new Error('clamp 下限超过上限');
      return Math.min(upper, Math.max(y, x));
    }
  }
}

export function matches(ctx: Reader, test: Condition, point: number, source = point): boolean {
  if ('all' in test) return test.all.every(c => matches(ctx, c, point, source));
  if ('any' in test) return test.any.some(c => matches(ctx, c, point, source));
  if ('tag' in test) return ctx.hasTag(point, test.tag) === test.exists;
  if ('exists' in test) return ctx.hasAttribute(point, test.attribute) === test.exists;
  const left = ctx.attribute(point, test.attribute);
  if (left === null) return false;
  const value = evaluate(ctx, test.value, source, point);
  if (value === null) return false;
  const right = finite(Math.fround(value), '比较');
  switch (test.op) {
    case '<': return left < right;
    case '<=': return left <= right;
    case '>': return left > right;
    case '>=': return left >= right;
    case '==': return left === right;
    case '!=': return left !== right;
  }
}
