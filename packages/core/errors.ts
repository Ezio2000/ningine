import type { Sim } from './world';

type Phase = 'physics' | 'rules';
type Location = string
  | { rule: string; section: string; index: number; source: number; target: number }
  | { attribute: string; target: number; groups: ReadonlyMap<unknown, readonly { name: string; source: number }[]> };

// 每个阶段独享一份位置。只在出错时格式化，不在遍历点时拼接诊断字符串。
export interface StepContext {
  at: Location;
}

function describe(at: Location): string {
  if (typeof at === 'string') return at;
  if ('rule' in at) {
    const index = at.index < 0 ? '' : '.' + at.index;
    return `${at.rule}.${at.section}${index} 来源 ${at.source} 目标 ${at.target}`;
  }
  const sources = [...at.groups.values()].flat().map(c => c.name + '@' + c.source);
  return `${at.attribute} 目标 ${at.target} 来源 ${sources}`;
}

export class SimulationError extends Error {
  constructor(readonly phase: Phase, readonly tick: number, readonly location: string, cause: unknown) {
    const label = phase === 'physics' ? '物理步' : '规律步';
    const message = cause instanceof Error ? cause.message : String(cause);
    super([`${label} ${tick}`, location, message].filter(Boolean).join(' '), { cause });
    this.name = 'SimulationError';
  }
}

// 一旦开始执行，命令、物理或规律可能已经部分提交。保留首次失败，禁止重试同一步。
export function executeStep(sim: Sim, phase: Phase, run: (sim: Sim, context: StepContext) => void): void {
  if (sim.failure) throw sim.failure;
  const context: StepContext = { at: '' };
  try {
    run(sim, context);
  } catch (cause) {
    sim.failure = new SimulationError(phase, sim.tick, describe(context.at), cause);
    throw sim.failure;
  }
}

export function finite(value: number, operation: string): number {
  if (!Number.isFinite(value)) throw new Error(operation + ' 非有限结果');
  return value;
}

export function checkBounds(lower: number, upper: number, operation: string): void {
  if (lower > upper) throw new Error(operation + '下限超过上限');
}
