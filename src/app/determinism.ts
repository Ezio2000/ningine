// 确定性校验：加载调试场景，跑固定步数，输出位置和旋转的哈希。
// 同一段代码用在两处：
//   - scripts/test-determinism.mjs：在 Node 和 Bun 上跑，互相比较并和基准值比较
//   - 调试页面（app/run.ts）：启动后跑一遍，把哈希显示在屏幕上，方便在真机上核对
// 不依赖任何平台——wasm 的实例化函数由调用方传入。

import { debugScene } from '../data/debugScene';
import type { WasmInstantiate } from '../sim';
import {
  createSim,
  destroySim,
  enqueueCommand,
  hashToHex,
  hashTransforms,
  initPhysics,
  loadScene,
  physicsVersion,
  stepSim,
} from '../sim';

/**
 * 基准值：这个校验在任何设备、任何运行时上都应该得到的结果。
 * Rapier 版本、调试场景、模拟节拍或步进顺序有变化时它会变；
 * 确认变化是有意的之后，把这里改成测试输出里的新值。
 */
export const GOLDEN = { rapier: '0.21.0', hash: 'c808c7b0' } as const;

const STEPS = 600;
const REPORT_EVERY = 100;

// 在固定的步数注入输入命令，把“输入 → 命令队列 → 物理”这条路径也纳入校验
// （物体 5 是那摞盒子最底下的一个，物体 12 是第一个球，编号 = 在 debugScene 里的顺序）
const SCRIPTED_IMPULSES = [
  { atTick: 120, object: 5, ix: 3, iy: 4, iz: -1, px: -3, py: 0.75, pz: 0.25 },
  { atTick: 300, object: 12, ix: -2.5, iy: 5, iz: 1.5, px: 3, py: 0.5, pz: 0.125 },
] as const;

export interface DeterminismResult {
  rapierVersion: string;
  steps: number;
  /** 最终哈希（8 位十六进制） */
  hash: string;
  /** Rapier 版本和最终哈希是否都等于 GOLDEN */
  matchesGolden: boolean;
  /** 完整输出，每行一条（含每 100 步的中间哈希，用来定位从哪里开始出现差异） */
  lines: string[];
}

/** 跑一遍校验。需要先 initPhysics()。使用独立的 sim，不影响其他正在运行的 sim。 */
export function runDeterminismNow(): DeterminismResult {
  const sim = createSim();
  loadScene(sim, debugScene);

  const rapierVersion = physicsVersion();
  const lines = [`rapier ${rapierVersion}  objects ${sim.objectCount}  steps ${STEPS}`];

  for (let step = 1; step <= STEPS; step++) {
    for (const s of SCRIPTED_IMPULSES) {
      if (sim.tick === s.atTick) {
        enqueueCommand(sim, { type: 'impulse', object: s.object, ix: s.ix, iy: s.iy, iz: s.iz, px: s.px, py: s.py, pz: s.pz });
      }
    }
    stepSim(sim);
    if (step % REPORT_EVERY === 0) {
      lines.push(`step ${String(step).padStart(3, ' ')}  ${hashToHex(hashTransforms(sim))}`);
    }
  }

  const hash = hashToHex(hashTransforms(sim));
  lines.push(`final     ${hash}`);
  destroySim(sim);

  const matchesGolden = rapierVersion === GOLDEN.rapier && hash === GOLDEN.hash;
  return { rapierVersion, steps: STEPS, hash, matchesGolden, lines };
}

/** 加载 Rapier（如果还没加载）并跑一遍校验。 */
export async function runDeterminism(instantiate: WasmInstantiate): Promise<DeterminismResult> {
  await initPhysics(instantiate);
  return runDeterminismNow();
}

/** 给人看的校验结果，用于显示在调试页面上。 */
export function formatDeterminism(result: DeterminismResult): string {
  if (result.matchesGolden) {
    return `确定性校验 ${result.steps} 步\n哈希 ${result.hash}  ✓ 与基准一致\nrapier ${result.rapierVersion}`;
  }
  return [
    `确定性校验 ${result.steps} 步`,
    `哈希 ${result.hash}  ✗ 与基准不一致`,
    `基准 ${GOLDEN.hash}（rapier ${GOLDEN.rapier}）`,
    ...result.lines,
  ].join('\n');
}
