import type { Modification, Modifier } from './definitions';
import { RULE_DT } from './constants';
import { activate, normalize } from './active';
import { checkBounds, finite, type StepContext } from './errors';
import { evaluate, matches, type Reader } from './expressions';
import { rememberValue } from './points';
import type { Sim } from './world';

interface Contribution {
  source: number;
  name: string;
  value: number;
}

// 同一效果的不同来源先聚合，再把不同效果按运算类型合并。
type Groups = Map<Modification, Contribution[]>;
function combine(sim: Sim, point: number, id: number, groups: Groups, removed?: Set<number>) {
  const def = sim.definitions.attributes[id]!;
  let add = 0, multiply = 1, lower = def.min ?? -Infinity, upper = def.max ?? Infinity;
  function apply(effect: Modification, value: number) {
    switch (effect.operation) {
      case 'Add': add = finite(add + value, 'Add'); break;
      case 'Multiply': multiply = finite(multiply * value, 'Multiply'); break;
      case 'AtLeast': lower = Math.max(lower, value); break;
      case 'AtMost': upper = Math.min(upper, value); break;
    }
  }
  for (const [effect, contributions] of groups) {
    let selected: number | undefined;
    for (const { source, value } of contributions) {
      if (removed?.has(source)) continue;
      if (effect.stacking === 'PerSource') apply(effect, value);
      else if (selected === undefined) selected = value;
      else if (effect.stacking === 'Min') selected = Math.min(selected, value);
      else if (effect.stacking === 'Max') selected = Math.max(selected, value);
    }
    if (selected !== undefined) apply(effect, selected);
  }
  checkBounds(lower, upper, '修正');
  const base = sim.points.attributes[id]![point]!;
  const value = finite(finite(base + add, 'Add') * multiply, 'Multiply');
  return finite(Math.fround(Math.min(upper, Math.max(lower, value))), def.name);
}

function refresh(sim: Sim, context: StepContext, cells: Map<number, Groups>, removed?: Set<number>): void {
  const { points } = sim;
  const width = points.attributes.length;
  const modified = new Set<number>();
  // key 使用不变的属性列数，运行时新增点不会改变旧 key。
  for (const key of new Set([...sim.modified, ...cells.keys()])) {
    const point = Math.floor(key / width), id = key % width;
    if (!points.alive[point] || removed?.has(point) || !sim.ruleContext.hasAttribute(point, id)) continue;
    const groups = cells.get(key);
    const base = points.attributes[id]![point]!;
    let result = base;
    if (groups) {
      context.at = { attribute: sim.definitions.attributes[id]!.name, target: point, groups };
      result = combine(sim, point, id, groups, removed);
    }
    if (result !== base) modified.add(key);
    if (points.effective[id]![point] === result) continue;
    rememberValue(sim, point, id);
    points.effective[id]![point] = result;
    activate(sim.active, point);
  }
  sim.modified = modified;
}

function select(sim: Sim, source: number, selector: Modifier['target'], out: Int32Array) {
  if (selector === 'Self') {
    out[0] = source;
    return 1;
  }
  if (selector !== 'Connected') return sim.ruleContext.nearby(source, selector.radius, out);
  const edges = sim.connections;
  let size = 0;
  for (const edge of edges.byPoint[source] ?? []) {
    if (!edges.alive[edge]) continue;
    const a = edges.a[edge]!;
    out[size++] = a === source ? edges.b[edge]! : a;
  }
  out.subarray(0, size).sort();
  return size;
}

export function stepModifiers(sim: Sim, context: StepContext): void {
  const { ruleContext: ctx, points, definitions } = sim;
  const width = points.attributes.length;
  const values = new Map<number, { value: number; source: number; rule: string; index: number }>();
  const tags = new Map<number, boolean>();
  const cells = new Map<number, Groups>();
  const continuous = new Set<number>();
  let targets = new Int32Array(1);

  const site = { rule: '', source: 0, target: 0, section: '', index: -1 };
  function meets(rule: Modifier, section: 'requirements' | 'targetRequirements', reader: Reader) {
    site.section = section;
    const conditions = rule[section];
    for (let i = 0; i < conditions.length; i++) {
      site.index = i;
      if (!matches(reader, conditions[i]!, site.target, site.source)) return false;
    }
    return true;
  }

  function run(rule: Modifier, reader: Reader, source: number, temporary: boolean) {
    context.at = site;
    site.rule = rule.name;
    site.source = site.target = source;
    if (!meets(rule, 'requirements', reader)) return;
    site.section = 'target';
    site.index = -1;
    if (rule.target !== 'Self') {
      continuous.add(source);
      if (targets.length < points.count) targets = new Int32Array(points.count);
    }
    const size = select(sim, source, rule.target, targets);
    for (let k = 0; k < size; k++) {
      const target = targets[k]!;
      site.target = target;
      if (!meets(rule, 'targetRequirements', reader)) continue;
      site.section = 'effects';
      for (let i = 0; i < rule.effects.length; i++) {
        const effect = rule.effects[i]!;
        if ((effect.type === 'ModifyAttribute') !== temporary) continue;
        site.index = i;
        if (effect.type === 'RemovePoint') {
          ctx.requestRemoval(target);
        } else if ('tag' in effect) {
          tags.set(effect.tag * points.count + target, effect.type === 'AddTag');
        } else {
          const id = effect.attribute;
          if (!ctx.hasAttribute(target, id)) continue;
          const value = evaluate(reader, effect.value, source, target);
          if (value === null) continue;
          const key = target * width + id;
          if (effect.type === 'ModifyAttribute') {
            continuous.add(source);
            let groups = cells.get(key);
            if (!groups) cells.set(key, groups = new Map());
            let list = groups.get(effect);
            if (!list) groups.set(effect, list = []);
            list.push({ source, value, name: rule.name });
          } else {
            const delta = effect.perSecond ? value * RULE_DT : value;
            const prev = values.get(key)?.value ?? ctx.baseAttribute(target, id)!;
            const next = finite(effect.type === 'SetAttribute' ? delta :
              effect.type === 'AddAttribute' ? prev + delta : prev - delta, effect.type);
            values.set(key, { value: next, source, rule: rule.name, index: i });
          }
        }
      }
    }
  }

  const base = { attribute: ctx.baseAttribute, hasTag: ctx.hasTag, hasAttribute: ctx.hasAttribute };
  const temporary = definitions.modifiers.filter(rule => rule.effects.some(e => e.type === 'ModifyAttribute'));
  const permanent = definitions.modifiers.filter(rule => rule.effects.some(e => e.type !== 'ModifyAttribute'));
  for (let i = 0; i < ctx.activeCount; i++) {
    for (const rule of temporary) run(rule, base, ctx.activeAt(i), true);
  }
  refresh(sim, context, cells);
  // 修正生效或撤销时，休眠中的目标也要参加本步的永久规律。
  normalize(sim.active);
  for (let i = 0; i < ctx.activeCount; i++) {
    const source = ctx.activeAt(i);
    for (const rule of permanent) run(rule, ctx, source, false);
    if (!continuous.has(source)) ctx.sleep(source);
  }
  for (const [key, { value, source, rule, index }] of values) {
    const target = Math.floor(key / width);
    context.at = { rule, section: 'effects', index, source, target };
    ctx.setAttribute(target, key % width, value);
  }
  context.at = 'setTag';
  for (const [key, value] of tags) ctx.setTag(key % points.count, Math.floor(key / points.count), value);
  if (cells.size && (values.size || sim.removalRequests.length)) {
    refresh(sim, context, cells, sim.removalRequests.length ? new Set(sim.removalRequests) : undefined);
  }
}
