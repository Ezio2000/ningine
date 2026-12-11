// 回放：从初始状态开始，按命令日志把一局模拟原样重跑一遍。
//
// 调用方负责准备“初始状态”：新建 sim、加载同一个场景、按同样的顺序注册同样的规律。
// 之后的一切由日志决定。因为 sim 是确定的，回放每一步的状态都和原始运行逐位相同。

import type { LoggedCommand } from './commands';
import type { Sim } from './world';
import { enqueueCommand, stepSim } from './world';

/**
 * 回放到第 steps 步。每走完一步调用一次 onStep（用来取哈希等）。
 * sim 必须还没开始（tick 为 0），log 必须按执行顺序排列。
 */
export function replay(
  sim: Sim,
  log: readonly LoggedCommand[],
  steps: number,
  onStep?: (sim: Sim) => void,
): void {
  if (sim.tick !== 0) throw new Error('replay：sim 必须处于初始状态（tick 为 0）');
  let next = 0;
  while (sim.tick < steps) {
    while (next < log.length && log[next]!.tick === sim.tick) {
      enqueueCommand(sim, log[next]!.command);
      next++;
    }
    if (next < log.length && log[next]!.tick < sim.tick) {
      throw new Error(`replay：日志没有按步数排好（第 ${next} 条）`);
    }
    stepSim(sim);
    onStep?.(sim);
  }
}
