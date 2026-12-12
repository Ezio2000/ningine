import type { Platform } from './platform/types';
import type { CompiledProject, SimView } from '@ningine/core';
import {
  clearEvents,
  createSim,
  enqueueCommand,
  initPhysics,
  isRuleStepDue,
  loadScene,
  PHYSICS_DT,
  RAPIER_WASM_FILE,
  hashState, hashToHex, matches,
  stepPhysics,
  stepRules,
  viewOf,
} from '@ningine/core';
import { createView } from './view';
import { createPerfStats, formatAndReset, recordFrame, recordPhysicsStep, recordRuleStep } from './perf';

// 一帧最多补多少个物理步。卡顿之后不追帧，宁可让模拟慢下来。
const MAX_STEPS_PER_FRAME = 5;
const STEP_MS = PHYSICS_DT * 1000;

// 性能面板多久刷新一次
const PERF_REFRESH_MS = 500;

// 点击冲量：沿视线的水平分量推一把，再加一点向上的分量
const CLICK_IMPULSE_FORWARD = 4;
const CLICK_IMPULSE_UP = 4;

function rgb(hex: string) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
}

export interface App {
  /** 当前场景名 */
  readonly scene: string;
  /** 只读的 sim，调试用 */
  readonly sim: SimView;
  paused: boolean;
}

export async function run(platform: Platform, project: CompiledProject, requested?: string | null): Promise<App> {
  // Rapier 的 wasm 在每个物理步里都会调用全局的 performance.now()（内部计时）。
  // 缺了它，wasm 能加载，但第一步就会抛出看不懂的 "RuntimeError: unreachable"。
  const perf = (globalThis as { performance?: { now?: unknown } }).performance;
  if (typeof perf?.now !== 'function') {
    throw new Error('当前平台没有全局 performance.now()，Rapier 无法运行。请在平台层补上它。');
  }

  await initPhysics((imports) => platform.instantiateWasm(RAPIER_WASM_FILE, imports));

  if (project.version !== 2) throw new Error('无法识别的项目版本');
  const scene = project.scenes.find(s => s.name === requested) ?? project.scenes[0]!;
  const sceneName = scene.name;
  const sim = createSim(project.definitions);
  loadScene(sim, scene);
  const simView = viewOf(sim);
  const app = { scene: sceneName, sim: simView, paused: false };
  const colors = project.presentation.colors.map(rgb);
  const styles = project.presentation.styles.map(s => ({ condition: s.condition, color: rgb(s.color) }));
  const view = createView(platform, simView, {
    bounds: scene.bounds,
    colorOf(point) {
      for (const style of styles) if (matches(simView, style.condition, point)) return style.color;
      return colors[simView.pointMaterial[point]!]!;
    },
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

  const showDebugText = platform.showDebugText?.bind(platform);
  const stats = createPerfStats();
  let last = platform.now();
  let lastPerfRefresh = last;
  let accumulator = 0;

  function frame(): void {
    const now = platform.now();
    const interval = now - last;
    accumulator = app.paused ? 0 : accumulator + interval;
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
      const perfText = formatAndReset(stats, {
        scene: sceneName,
        objects: simView.liveObjectCount,
        activePoints: simView.activePointCount,
        points: simView.pointCount,
      });
      showDebugText(`Tick ${sim.tick}   ·   Hash ${hashToHex(hashState(sim))}\n${perfText}`);
    }

    const drawStart = platform.now();
    view.render();
    recordFrame(stats, interval, platform.now() - drawStart);
    clearEvents(sim);
    platform.requestFrame(frame);
  }
  platform.requestFrame(frame);

  return app;
}
