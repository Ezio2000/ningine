// 装配：把平台、sim、view 接到一起。只接线，不放玩法逻辑。
// 这个文件和平台无关——每个平台的入口文件只需要 run(该平台的实现)。

import { debugScene } from '../data/debugScene';
import type { Platform } from '../platform/types';
import type { SimView } from '../sim';
import {
  clearEvents,
  createSim,
  enqueueCommand,
  initPhysics,
  loadScene,
  PHYSICS_DT,
  RAPIER_WASM_FILE,
  stepSim,
  viewOf,
} from '../sim';
import { createView } from '../view';
import { formatDeterminism, runDeterminismNow } from './determinism';

// 一帧最多补多少个物理步。卡顿之后不追帧，宁可让模拟慢下来。
const MAX_STEPS_PER_FRAME = 5;
const STEP_MS = PHYSICS_DT * 1000;

// 画出头几帧之后再跑确定性校验（它会卡住一小会儿，先让画面出来）
const FRAMES_BEFORE_DETERMINISM_CHECK = 3;

// 点击冲量：沿视线的水平分量推一把，再加一点向上的分量
const CLICK_IMPULSE_FORWARD = 4;
const CLICK_IMPULSE_UP = 4;

export interface App {
  /** 只读的 sim，调试用 */
  readonly sim: SimView;
}

export async function run(platform: Platform): Promise<App> {
  // Rapier 的 wasm 在每个物理步里都会调用全局的 performance.now()（内部计时）。
  // 缺了它，wasm 能加载，但第一步就会抛出看不懂的 "RuntimeError: unreachable"。
  const perf = (globalThis as { performance?: { now?: unknown } }).performance;
  if (typeof perf?.now !== 'function') {
    throw new Error('当前平台没有全局 performance.now()，Rapier 无法运行。请在平台层补上它。');
  }

  await initPhysics((imports) => platform.instantiateWasm(RAPIER_WASM_FILE, imports));

  const sim = createSim();
  loadScene(sim, debugScene);
  const simView = viewOf(sim);

  const view = createView(platform, simView, {
    onPick(pick) {
      // view 只报告“点中了什么”；写成输入命令交给 sim 的是这里
      enqueueCommand(sim, {
        type: 'impulse',
        object: pick.object,
        ix: pick.direction[0] * CLICK_IMPULSE_FORWARD,
        iy: CLICK_IMPULSE_UP,
        iz: pick.direction[2] * CLICK_IMPULSE_FORWARD,
        px: pick.point[0],
        py: pick.point[1],
        pz: pick.point[2],
      });
    },
  });

  // showDebugText 是可选的：平台没实现它就没地方显示结果，校验也不用跑
  const showDebugText = platform.showDebugText?.bind(platform);
  showDebugText?.('确定性校验：计算中…');
  let framesUntilCheck = showDebugText === undefined ? 0 : FRAMES_BEFORE_DETERMINISM_CHECK;

  let last = platform.now();
  let accumulator = 0;

  function frame(): void {
    if (framesUntilCheck > 0 && --framesUntilCheck === 0) {
      // 用独立的 sim 跑 600 步，和屏幕上这个场景互不影响
      showDebugText?.(formatDeterminism(runDeterminismNow()));
    }

    const now = platform.now();
    accumulator += now - last;
    last = now;

    let steps = 0;
    while (accumulator >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      stepSim(sim);
      accumulator -= STEP_MS;
      steps++;
    }
    if (accumulator > STEP_MS) accumulator = 0;

    view.render();
    clearEvents(sim);
    platform.requestFrame(frame);
  }
  platform.requestFrame(frame);

  return { sim: simView };
}
