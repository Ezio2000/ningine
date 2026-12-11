// 确定性测试入口：加载调试场景，跑固定步数，输出位置和旋转的哈希。
// 不依赖任何平台——wasm 的实例化函数由调用方传入（见 scripts/test-determinism.mjs）。

import { debugScene } from '../data/debugScene';
import type { WasmInstantiate } from '../sim';
import {
  createSim,
  enqueueCommand,
  hashToHex,
  hashTransforms,
  initPhysics,
  loadScene,
  physicsVersion,
  stepSim,
} from '../sim';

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
  /** 完整输出，每行一条 */
  lines: string[];
}

export async function runDeterminism(instantiate: WasmInstantiate): Promise<DeterminismResult> {
  await initPhysics(instantiate);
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
  return { rapierVersion, steps: STEPS, hash, lines };
}
