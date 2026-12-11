// 确定性基准场景：调试场景 + 一段固定的脚本，跑 600 步，输出全部模拟状态的哈希。
// 同一段代码用在几处：
//   - scripts/test-determinism.mjs：在 Node 和 Bun 上跑，互相比较并和基准值比较（CI 在三种机器上跑它）
//   - 调试页面（app/run.ts）：启动后跑一遍，把哈希显示在屏幕上，方便在真机上核对
//   - app/simTest.ts：回放测试、两种桶大小的测试
// 不依赖任何平台——wasm 的实例化函数由调用方传入。
//
// 脚本覆盖的内容：冲量、运行中生成物体、用命令移除物体、规律改材料、
// 规律做邻近查询、规律申请移除物体。

import { debugScene } from '../data/debugScene';
import { MaterialId } from '../data/materials';
import type { Command, CommandLog, Sim, SimOptions, WasmInstantiate } from '../sim';
import {
  createSim,
  destroySim,
  enqueueCommand,
  hashState,
  hashToHex,
  initPhysics,
  loadScene,
  physicsVersion,
  registerRule,
  replay,
  stepSim,
} from '../sim';
import { scenarioFixtureRule } from './fixtures';

/**
 * 基准值：这个场景在任何设备、任何运行时上都应该得到的结果。
 * Rapier 版本、调试场景、下面的脚本、模拟节拍或步进顺序有变化时它会变。
 * 更新它之前要先说清楚结果为什么应该改变（见 README 的测试规矩）。
 */
export const GOLDEN = { rapier: '0.21.0', hash: 'e205a08f' } as const;

export const SCENARIO_STEPS = 600;
const REPORT_EVERY = 100;

// 调试场景里的编号（= 在 debugScene.objects 里的顺序）：
//   物体 5-8 是一摞盒子，9-11 是三个斜着落下的盒子，12-16 是球，17 是火炬
//   点 0-11 依次属于物体 5-16，点 12、13 是火炬的头和尾
// 运行中生成的两个物体依次得到编号 18、19，它们的点是 14、15 和 16。
const SCRIPTED_COMMANDS: readonly { readonly atTick: number; readonly command: Command }[] = [
  { atTick: 120, command: { type: 'impulse', object: 5, ix: 3, iy: 4, iz: -1, px: -3, py: 0.75, pz: 0.25 } },
  {
    atTick: 180,
    command: {
      type: 'spawn',
      desc: {
        shape: { kind: 'box', hx: 0.3, hy: 0.6, hz: 0.3 },
        position: [1, 6, -1],
        rotation: [0.6, 0, 0, 0.8],
        points: [
          { offset: [0, 0.4, 0], material: MaterialId.wood },
          { offset: [0, -0.4, 0], material: MaterialId.iron },
        ],
      },
    },
  },
  {
    atTick: 200,
    command: {
      type: 'spawn',
      desc: {
        shape: { kind: 'sphere', radius: 0.4 },
        position: [-1.5, 5, 1.5],
        points: [{ offset: [0, 0, 0], material: MaterialId.iron }],
      },
    },
  },
  { atTick: 300, command: { type: 'impulse', object: 12, ix: -2.5, iy: 5, iz: 1.5, px: 3, py: 0.5, pz: 0.125 } },
  { atTick: 420, command: { type: 'remove', object: 14 } },
  { atTick: 450, command: { type: 'impulse', object: 18, ix: 1, iy: 3, iz: 2, px: 1, py: 0.5, pz: -1 } },
];

const FIXTURE_SCRIPT = {
  seedPoints: [0, 5, 12],
  radius: 2,
  materialChanges: [
    { atTick: 60, point: 12, material: MaterialId.iron }, // 火炬头：木 → 铁
    { atTick: 240, point: 14, material: MaterialId.iron }, // 运行中生成的物体上的点
    { atTick: 300, point: 3, material: MaterialId.wood }, // 盒子堆最上面一个：铁 → 木
  ],
  removals: [{ atTick: 360, point: 4 }], // 点 4 属于物体 9
} as const;

// 基准场景默认的桶边长。场景里只有十几个点，用默认的桶大小时查询多半会走
// “桶比点还多就直接扫所有点”那条路；取大一点，让分桶那条路也被跨平台 CI 覆盖到。
const SCENARIO_CELL_SIZE = 4;

/** 新建一个处于初始状态的基准场景：调试场景 + 夹具规律。 */
export function createScenarioSim(options: SimOptions = { spatialCellSize: SCENARIO_CELL_SIZE }): Sim {
  const sim = createSim(options);
  loadScene(sim, debugScene);
  registerRule(sim, scenarioFixtureRule(FIXTURE_SCRIPT));
  return sim;
}

export interface ScenarioRun {
  /** 每 100 步的哈希（8 位十六进制），最后一个就是最终哈希 */
  checkpoints: string[];
  hash: string;
  /** 这次运行的命令日志：头部（场景名、Rapier 版本）和执行过的全部输入命令 */
  log: CommandLog;
  /** 结束时的概况，一行文字 */
  summary: string;
}

function summarize(sim: Sim): string {
  return `objects ${sim.liveObjectCount}/${sim.objectCount}  points ${sim.points.count}  active ${sim.active.count}`;
}

/** 按脚本跑一遍基准场景。需要先 initPhysics()。 */
export function runScenario(options?: SimOptions): ScenarioRun {
  const sim = createScenarioSim(options);
  const checkpoints: string[] = [];
  for (let step = 1; step <= SCENARIO_STEPS; step++) {
    for (const scripted of SCRIPTED_COMMANDS) {
      if (scripted.atTick === sim.tick) enqueueCommand(sim, scripted.command);
    }
    stepSim(sim);
    if (step % REPORT_EVERY === 0) checkpoints.push(hashToHex(hashState(sim)));
  }
  const run = { checkpoints, hash: hashToHex(hashState(sim)), log: sim.commandLog, summary: summarize(sim) };
  destroySim(sim);
  return run;
}

/** 从初始状态按日志回放基准场景，返回每 100 步的哈希。需要先 initPhysics()。 */
export function replayScenario(log: CommandLog, options?: SimOptions): string[] {
  const sim = createScenarioSim(options);
  const checkpoints: string[] = [];
  try {
    replay(sim, log, SCENARIO_STEPS, (current) => {
      if (current.tick % REPORT_EVERY === 0) checkpoints.push(hashToHex(hashState(current)));
    });
  } finally {
    destroySim(sim); // 日志头部对不上时 replay 会报错，也要把 sim 释放掉
  }
  return checkpoints;
}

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
  const rapierVersion = physicsVersion();
  const run = runScenario();
  const lines = [
    `rapier ${rapierVersion}  steps ${SCENARIO_STEPS}  ${run.summary}`,
    ...run.checkpoints.map((hash, i) => `step ${String((i + 1) * REPORT_EVERY).padStart(3, ' ')}  ${hash}`),
    `final     ${run.hash}`,
  ];
  const matchesGolden = rapierVersion === GOLDEN.rapier && run.hash === GOLDEN.hash;
  return { rapierVersion, steps: SCENARIO_STEPS, hash: run.hash, matchesGolden, lines };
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
