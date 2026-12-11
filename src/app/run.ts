// 装配：把平台、sim、view 接到一起。只接线，不放玩法逻辑。
// 这个文件和平台无关——每个平台的入口文件只需要 run(该平台的实现)。

import { DEFAULT_SCENE, SCENES } from '../data/scenes';
import type { Platform } from '../platform/types';
import type { Rule, SimView } from '../sim';
import {
  clearEvents,
  createSim,
  enqueueCommand,
  initPhysics,
  isRuleStepDue,
  loadScene,
  PHYSICS_DT,
  RAPIER_WASM_FILE,
  registerRule,
  stepPhysics,
  stepRules,
  viewOf,
} from '../sim';
import { createView } from '../view';
import { formatDeterminism, runDeterminismNow } from './determinism';
import { scenarioFixtureRule, stressLoadRule } from './fixtures';
import { createPerfStats, formatAndReset, recordFrame, recordPhysicsStep, recordRuleStep } from './perf';

// 一帧最多补多少个物理步。卡顿之后不追帧，宁可让模拟慢下来。
const MAX_STEPS_PER_FRAME = 5;
const STEP_MS = PHYSICS_DT * 1000;

// 画出头几帧之后再跑确定性校验（它会卡住一小会儿，先让画面出来）
const FRAMES_BEFORE_DETERMINISM_CHECK = 3;
// 性能面板多久刷新一次
const PERF_REFRESH_MS = 500;

// 点击冲量：沿视线的水平分量推一把，再加一点向上的分量
const CLICK_IMPULSE_FORWARD = 4;
const CLICK_IMPULSE_UP = 4;

// 压力场景的合成负载：邻近查询的半径
const STRESS_LOAD_RADIUS = 1.5;
// 调试场景：开始 4 秒后移除桥中间的一节（点 23，见 data/debugScene.ts），在屏幕上看桥断开
const DEBUG_BRIDGE_BREAK = { atTick: 240, point: 23 };
// 某个场景要额外挂上的测试规律（不是玩法，见 fixtures.ts）。参数是场景加载后的点数。
const SCENE_LOADS: Readonly<Record<string, (pointCount: number) => Rule>> = {
  debug: () => scenarioFixtureRule({ seedPoints: [], radius: 0, materialChanges: [], removals: [DEBUG_BRIDGE_BREAK] }),
  stress: (pointCount) => stressLoadRule(pointCount, STRESS_LOAD_RADIUS),
};

export interface RunOptions {
  /** 场景名（data/scenes.ts 里的键）。不认识或没给就用默认场景。 */
  scene?: string | null;
}

export interface App {
  /** 当前场景名 */
  readonly scene: string;
  /** 只读的 sim，调试用 */
  readonly sim: SimView;
}

export async function run(platform: Platform, options: RunOptions = {}): Promise<App> {
  // Rapier 的 wasm 在每个物理步里都会调用全局的 performance.now()（内部计时）。
  // 缺了它，wasm 能加载，但第一步就会抛出看不懂的 "RuntimeError: unreachable"。
  const perf = (globalThis as { performance?: { now?: unknown } }).performance;
  if (typeof perf?.now !== 'function') {
    throw new Error('当前平台没有全局 performance.now()，Rapier 无法运行。请在平台层补上它。');
  }

  await initPhysics((imports) => platform.instantiateWasm(RAPIER_WASM_FILE, imports));

  const sceneName = options.scene != null && Object.hasOwn(SCENES, options.scene) ? options.scene : DEFAULT_SCENE;
  const scene = SCENES[sceneName]!;

  const sim = createSim();
  loadScene(sim, scene);
  const load = SCENE_LOADS[sceneName];
  if (load !== undefined) registerRule(sim, load(sim.points.count));
  const simView = viewOf(sim);

  const view = createView(platform, simView, {
    bounds: scene.bounds,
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

  // 调试文字 = 确定性校验结果 + 性能面板。showDebugText 是可选的：
  // 平台没实现它就没地方显示，校验不用跑，耗时也不用统计。
  const showDebugText = platform.showDebugText?.bind(platform);
  const stats = createPerfStats();
  let determinismText = '确定性校验：计算中…';
  let perfText = '';
  const refreshDebugText = () => showDebugText?.(perfText === '' ? determinismText : `${determinismText}\n\n${perfText}`);
  refreshDebugText();
  let framesUntilCheck = showDebugText === undefined ? 0 : FRAMES_BEFORE_DETERMINISM_CHECK;

  let last = platform.now();
  let lastPerfRefresh = last;
  let accumulator = 0;

  function frame(): void {
    if (framesUntilCheck > 0 && --framesUntilCheck === 0) {
      // 用独立的 sim 跑基准场景，和屏幕上这个场景互不影响
      determinismText = formatDeterminism(runDeterminismNow());
      refreshDebugText();
    }

    const now = platform.now();
    const interval = now - last;
    accumulator += interval;
    last = now;

    let steps = 0;
    while (accumulator >= STEP_MS && steps < MAX_STEPS_PER_FRAME) {
      // 真实时间只在这里量，不进 sim
      const t0 = platform.now();
      stepPhysics(sim);
      const t1 = platform.now();
      recordPhysicsStep(stats, t1 - t0);
      if (isRuleStepDue(sim)) {
        stepRules(sim);
        recordRuleStep(stats, platform.now() - t1);
      }
      accumulator -= STEP_MS;
      steps++;
    }
    if (accumulator > STEP_MS) accumulator = 0;

    if (showDebugText !== undefined && now - lastPerfRefresh >= PERF_REFRESH_MS) {
      lastPerfRefresh = now;
      perfText = formatAndReset(stats, {
        scene: sceneName,
        objects: simView.liveObjectCount,
        activePoints: simView.activePointCount,
        points: simView.pointCount,
      });
      refreshDebugText();
    }

    const drawStart = platform.now();
    view.render();
    recordFrame(stats, interval, platform.now() - drawStart);
    clearEvents(sim);
    platform.requestFrame(frame);
  }
  platform.requestFrame(frame);

  return { scene: sceneName, sim: simView };
}
