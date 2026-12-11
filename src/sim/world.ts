// Sim：把物理、部位点、活跃列表、事件、规律、命令组装在一起。
//
// 每个物理步（stepSim）的固定顺序：
//   1. 按入队顺序执行输入命令
//   2. 物理前进一步
//   3. 刷新变换数组
//   4. tick + 1；每 PHYSICS_STEPS_PER_RULE_STEP 步跑一次规律步
//
// 修改 sim 的入口只有这个文件导出的函数。view 拿到的是 SimView（只读接口）。

import type { ObjectDesc, SceneData, ShapeDesc } from '../data/debugScene';
import { MATERIALS } from '../data/materials';
import type { ActiveList } from './active';
import { activate, createActiveList, deactivate, isActive, normalize } from './active';
import type { Command, CommandQueue } from './commands';
import { createCommandQueue } from './commands';
import { PHYSICS_STEPS_PER_RULE_STEP, RULE_DT } from './constants';
import type { EventList, SimEvent } from './events';
import { clearEventList, createEventList, pushEvent } from './events';
import { hashFloat32 } from './hash';
import type { Physics, RayHit } from './physics';
import { createPhysics, TRANSFORM_STRIDE } from './physics';
import type { PointStore } from './points';
import { addPoint, createPointStore } from './points';
import type { Rule, RuleContext } from './rules';

export interface Sim {
  /** 已经走过的物理步数 */
  tick: number;
  physics: Physics;

  /** 物体数量。物体编号是 0..objectCount-1，按生成顺序分配，和刚体编号相同。 */
  objectCount: number;
  shapes: ShapeDesc[];
  /** 每个物体的第一个点编号；同一物体的点编号是连续的 */
  firstPoint: number[];
  pointCounts: number[];
  /** 每个物体 TRANSFORM_STRIDE 个数：位置 xyz + 旋转四元数 xyzw */
  transforms: Float32Array;

  points: PointStore;
  active: ActiveList;
  events: EventList;
  rules: Rule[];
  commands: CommandQueue;
  ruleContext: RuleContext;
}

const IDENTITY_ROTATION = [0, 0, 0, 1] as const;

/** 创建空的 sim。需要先 initPhysics()。 */
export function createSim(): Sim {
  const sim: Sim = {
    tick: 0,
    physics: createPhysics(),
    objectCount: 0,
    shapes: [],
    firstPoint: [],
    pointCounts: [],
    transforms: new Float32Array(64 * TRANSFORM_STRIDE),
    points: createPointStore(),
    active: createActiveList(),
    events: createEventList(),
    rules: [],
    commands: createCommandQueue(),
    ruleContext: undefined as unknown as RuleContext,
  };
  sim.ruleContext = createRuleContext(sim);
  return sim;
}

/** 释放 sim 占用的 wasm 内存。之后不能再使用这个 sim。 */
export function destroySim(sim: Sim): void {
  sim.physics.free();
}

/** 生成一个物体和它的部位点。返回物体编号。 */
export function spawnObject(sim: Sim, desc: ObjectDesc): number {
  const id = sim.physics.addBody({
    shape: desc.shape,
    position: desc.position,
    rotation: desc.rotation ?? IDENTITY_ROTATION,
    fixed: desc.fixed ?? false,
  });

  sim.objectCount = id + 1;
  sim.shapes.push(desc.shape);
  sim.firstPoint.push(sim.points.count);
  sim.pointCounts.push(desc.points.length);
  for (const point of desc.points) {
    if (point.material < 0 || point.material >= MATERIALS.length) {
      throw new Error(`spawnObject: 未知的材料编号 ${point.material}`);
    }
    addPoint(sim.points, id, point.material, point.offset[0], point.offset[1], point.offset[2]);
  }

  if (sim.objectCount * TRANSFORM_STRIDE > sim.transforms.length) {
    const next = new Float32Array(sim.transforms.length * 2);
    next.set(sim.transforms);
    sim.transforms = next;
  }
  sim.physics.readTransforms(sim.transforms);
  return id;
}

export function loadScene(sim: Sim, scene: SceneData): void {
  for (const object of scene.objects) spawnObject(sim, object);
}

/** 注册一条规律。规律按注册顺序执行。 */
export function registerRule(sim: Sim, rule: Rule): void {
  sim.rules.push(rule);
}

/** 输入命令入队，下一个物理步开头执行。 */
export function enqueueCommand(sim: Sim, command: Command): void {
  sim.commands.push(command);
}

/** 读完事件后由驱动方调用。 */
export function clearEvents(sim: Sim): void {
  clearEventList(sim.events);
}

/** 前进一个物理步。 */
export function stepSim(sim: Sim): void {
  const commands = sim.commands;
  for (let i = 0; i < commands.length; i++) {
    const c = commands[i]!;
    sim.physics.applyImpulseAtPoint(c.object, c.ix, c.iy, c.iz, c.px, c.py, c.pz);
  }
  commands.length = 0;

  sim.physics.step();
  sim.physics.readTransforms(sim.transforms);
  sim.tick++;

  if (sim.tick % PHYSICS_STEPS_PER_RULE_STEP === 0) {
    normalize(sim.active);
    const rules = sim.rules;
    for (let i = 0; i < rules.length; i++) rules[i]!.step(sim.ruleContext);
  }
}

/** 所有物体位置和旋转的哈希。 */
export function hashTransforms(sim: Sim): number {
  return hashFloat32(sim.transforms, sim.objectCount * TRANSFORM_STRIDE);
}

/** 点的世界坐标 = 物体位置 + 物体旋转作用在局部偏移上。只用加减乘，逐位确定。 */
export function pointWorldPosition(sim: Sim, point: number, out: { [index: number]: number }): void {
  const points = sim.points;
  const t = sim.transforms;
  const o = points.object[point]! * TRANSFORM_STRIDE;
  const vx = points.localX[point]!;
  const vy = points.localY[point]!;
  const vz = points.localZ[point]!;
  const qx = t[o + 3]!;
  const qy = t[o + 4]!;
  const qz = t[o + 5]!;
  const qw = t[o + 6]!;
  // v' = v + 2w(q × v) + 2 q × (q × v)
  const cx = qy * vz - qz * vy;
  const cy = qz * vx - qx * vz;
  const cz = qx * vy - qy * vx;
  out[0] = t[o]! + vx + 2 * (qw * cx + qy * cz - qz * cy);
  out[1] = t[o + 1]! + vy + 2 * (qw * cy + qz * cx - qx * cz);
  out[2] = t[o + 2]! + vz + 2 * (qw * cz + qx * cy - qy * cx);
}

function createRuleContext(sim: Sim): RuleContext {
  return {
    get tick() {
      return sim.tick;
    },
    dt: RULE_DT,

    get activeCount() {
      return sim.active.count;
    },
    activeAt(index) {
      return sim.active.ids[index]!;
    },
    isActive(point) {
      return isActive(sim.active, point);
    },

    props(point) {
      return MATERIALS[sim.points.material[point]!]!.props;
    },
    heat(point) {
      return sim.points.heat[point]!;
    },
    burning(point) {
      return sim.points.burning[point] === 1;
    },
    wetness(point) {
      return sim.points.wetness[point]!;
    },
    charge(point) {
      return sim.points.charge[point]!;
    },
    position(point, out) {
      pointWorldPosition(sim, point, out);
    },

    // 数组是 Float32Array，所以先舍入到 float32 再比较“有没有变化”
    setHeat(point, value) {
      const v = Math.fround(value);
      if (sim.points.heat[point] === v) return;
      sim.points.heat[point] = v;
      activate(sim.active, point);
    },
    setBurning(point, value) {
      const v = value ? 1 : 0;
      if (sim.points.burning[point] === v) return;
      sim.points.burning[point] = v;
      activate(sim.active, point);
    },
    setWetness(point, value) {
      const v = Math.fround(value);
      if (sim.points.wetness[point] === v) return;
      sim.points.wetness[point] = v;
      activate(sim.active, point);
    },
    setCharge(point, value) {
      const v = Math.fround(value);
      if (sim.points.charge[point] === v) return;
      sim.points.charge[point] = v;
      activate(sim.active, point);
    },
    sleep(point) {
      deactivate(sim.active, point);
    },

    emit(kind, point, other, value) {
      pushEvent(sim.events, { tick: sim.tick, kind, point, other, value });
    },
  };
}

// ---------------------------------------------------------------------------
// 给 view 的只读接口
// ---------------------------------------------------------------------------

/** 只读的数字数组（TypeScript 没有内置的只读类型化数组类型） */
export interface ReadonlyNumbers {
  readonly length: number;
  readonly [index: number]: number;
}

/** view 能看到的 sim：只有读取和只读查询，没有任何修改入口。 */
export interface SimView {
  readonly tick: number;
  readonly objectCount: number;
  /** 每个物体 TRANSFORM_STRIDE 个数：位置 xyz + 旋转四元数 xyzw */
  readonly transforms: ReadonlyNumbers;
  objectShape(object: number): ShapeDesc;
  /** 物体的第一个点编号；没有点时返回 -1 */
  objectFirstPoint(object: number): number;
  objectPointCount(object: number): number;

  readonly pointCount: number;
  readonly pointMaterial: ReadonlyNumbers;
  readonly pointHeat: ReadonlyNumbers;
  readonly pointBurning: ReadonlyNumbers;
  readonly pointWetness: ReadonlyNumbers;
  readonly pointCharge: ReadonlyNumbers;
  pointPosition(point: number, out: { [index: number]: number }): void;

  readonly events: readonly SimEvent[];

  /** 射线命中的最近物体。只读查询，不改变模拟状态。 */
  raycast(
    ox: number, oy: number, oz: number,
    dx: number, dy: number, dz: number,
    maxDistance: number,
    out: RayHit,
  ): boolean;
}

export function viewOf(sim: Sim): SimView {
  return {
    get tick() {
      return sim.tick;
    },
    get objectCount() {
      return sim.objectCount;
    },
    get transforms() {
      return sim.transforms;
    },
    objectShape(object) {
      return sim.shapes[object]!;
    },
    objectFirstPoint(object) {
      return sim.pointCounts[object]! > 0 ? sim.firstPoint[object]! : -1;
    },
    objectPointCount(object) {
      return sim.pointCounts[object]!;
    },

    get pointCount() {
      return sim.points.count;
    },
    get pointMaterial() {
      return sim.points.material;
    },
    get pointHeat() {
      return sim.points.heat;
    },
    get pointBurning() {
      return sim.points.burning;
    },
    get pointWetness() {
      return sim.points.wetness;
    },
    get pointCharge() {
      return sim.points.charge;
    },
    pointPosition(point, out) {
      pointWorldPosition(sim, point, out);
    },

    get events() {
      return sim.events;
    },

    raycast(ox, oy, oz, dx, dy, dz, maxDistance, out) {
      return sim.physics.castRay(ox, oy, oz, dx, dy, dz, maxDistance, out);
    },
  };
}
