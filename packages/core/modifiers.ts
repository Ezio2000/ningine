import type { Condition, Operand } from './definitions';
import type { Sim, SimView } from './world';
import { RULE_DT } from './constants';

type Reader = Pick<SimView, 'attribute' | 'hasTag'>;

function read(ctx: Reader, value: Operand, source: number, target: number): number {
  if (typeof value === 'number') return value;
  return 'self' in value ? ctx.attribute(source, value.self) : ctx.attribute(target, value.target);
}

export function matches(ctx: Reader, test: Condition, point: number, source = point): boolean {
  if ('all' in test) return test.all.every(c => matches(ctx, c, point, source));
  if ('any' in test) return test.any.some(c => matches(ctx, c, point, source));
  if ('tag' in test) return ctx.hasTag(point, test.tag) === test.exists;
  const left = ctx.attribute(point, test.attribute);
  const right = read(ctx, test.value, source, point);
  switch (test.op) {
    case '<': return left < right;
    case '<=': return left <= right;
    case '>': return left > right;
    case '>=': return left >= right;
    case '==': return left === right;
    case '!=': return left !== right;
  }
}

// 只暂存被写入的单元。所有条件和右值在提交前都读取原状态。
export function stepModifiers(sim: Sim): void {
  const ctx = sim.ruleContext;
  const { points, connections, definitions } = sim;
  const count = points.count;
  const values = new Map<number, number>();
  const tags = new Map<number, boolean>();
  let targets: Int32Array | undefined;
  for (let i = 0; i < ctx.activeCount; i++) {
    const source = ctx.activeAt(i);
    let continuous = false;
    for (const id of points.modifiers[source]!) {
      const rule = definitions.modifiers[id]!;
      if (!rule.requirements.every(c => matches(ctx, c, source))) continue;
      let size = 0;
      if (rule.target === 'Self') {
        size = 1;
      } else {
        // 范围和连接的目标即使在源点静止时也可能发生变化。
        targets ??= new Int32Array(count);
        continuous = true;
        if (rule.target === 'Connected') {
          for (const edge of connections.byPoint[source] ?? []) {
            if (!connections.alive[edge]) continue;
            const a = connections.a[edge]!;
            targets[size++] = a === source ? connections.b[edge]! : a;
          }
          targets.subarray(0, size).sort();
        } else {
          size = ctx.nearby(source, rule.target.radius, targets);
        }
      }
      for (let k = 0; k < size; k++) {
        const target = rule.target === 'Self' ? source : targets![k]!;
        if (!rule.targetRequirements.every(c => matches(ctx, c, target, source))) continue;
        for (const effect of rule.effects) {
          if (effect.type === 'RemovePoint') {
            ctx.requestRemoval(target);
          } else if ('tag' in effect) {
            tags.set(effect.tag * count + target, effect.type === 'AddTag');
          } else {
            const key = effect.attribute * count + target;
            const delta = read(ctx, effect.value, source, target) * (effect.perSecond ? RULE_DT : 1);
            const prev = values.get(key) ?? ctx.attribute(target, effect.attribute);
            values.set(key, effect.type === 'SetAttribute' ? delta :
              effect.type === 'AddAttribute' ? prev + delta : prev - delta);
          }
        }
      }
    }
    // 后面的提交会自动唤醒状态改变的点。
    if (!continuous) ctx.sleep(source);
  }
  for (const [key, value] of values) ctx.setAttribute(key % count, Math.floor(key / count), value);
  for (const [key, value] of tags) ctx.setTag(key % count, Math.floor(key / count), value);
}
