// sim 的行为测试：活跃列表、规律、事件、输入命令、只读查询。
// 由 scripts/test-sim.mjs 运行（npm run test:sim）。
// 不依赖任何平台——wasm 的实例化函数由调用方传入。
//
// 这里为了直接测活跃列表，import 了 sim 的内部文件；正常的上层代码只从 '../sim' import。

import { debugScene } from '../data/debugScene';
import { MATERIALS, MaterialId } from '../data/materials';
import type { RuleContext, Sim, WasmInstantiate } from '../sim';
import {
  clearEvents,
  createSim,
  destroySim,
  enqueueCommand,
  hashTransforms,
  initPhysics,
  loadScene,
  PHYSICS_STEPS_PER_RULE_STEP,
  registerRule,
  RULE_DT,
  stepSim,
  TRANSFORM_STRIDE,
  viewOf,
} from '../sim';
import type { ActiveList } from '../sim/active';
import { activate, createActiveList, deactivate, isActive, normalize } from '../sim/active';

export interface TestResult {
  name: string;
  ok: boolean;
  /** 失败时的说明 */
  detail: string;
}

// 调试场景里的物体编号（= 在 debugScene.objects 里的顺序）
const GROUND = 0;
const FIRST_BOX = 5;
const FIRST_BALL = 12;
const TORCH = 17;

function activeIds(list: ActiveList): number[] {
  return Array.from(list.ids.subarray(0, list.count));
}

function newScene(): Sim {
  const sim = createSim();
  loadScene(sim, debugScene);
  return sim;
}

function stepN(sim: Sim, steps: number): void {
  for (let i = 0; i < steps; i++) stepSim(sim);
}

/** 规律步里的活跃点，按遍历顺序 */
function visited(ctx: RuleContext): number[] {
  const ids: number[] = [];
  for (let i = 0; i < ctx.activeCount; i++) ids.push(ctx.activeAt(i));
  return ids;
}

export async function runSimTests(instantiate: WasmInstantiate): Promise<TestResult[]> {
  await initPhysics(instantiate);

  const results: TestResult[] = [];
  function test(name: string, body: () => void): void {
    try {
      body();
      results.push({ name, ok: true, detail: '' });
    } catch (error) {
      results.push({ name, ok: false, detail: error instanceof Error ? error.message : String(error) });
    }
  }
  function equal(actual: unknown, expected: unknown, what: string): void {
    const a = JSON.stringify(actual);
    const e = JSON.stringify(expected);
    if (a !== e) throw new Error(`${what}：期望 ${e}，实际 ${a}`);
  }

  // ---------------------------------------------------------------- 活跃列表

  test('活跃列表：不管加入顺序如何，遍历顺序都是点编号升序', () => {
    const list = createActiveList();
    for (const id of [9, 2, 13, 0, 7]) activate(list, id);
    normalize(list);
    equal(activeIds(list), [0, 2, 7, 9, 13], '遍历顺序');
  });

  test('活跃列表：重复加入不会出现两次', () => {
    const list = createActiveList();
    for (const id of [4, 4, 1, 4, 1]) activate(list, id);
    normalize(list);
    equal(activeIds(list), [1, 4], '遍历顺序');
  });

  test('活跃列表：移出的点不再被遍历', () => {
    const list = createActiveList();
    for (const id of [3, 1, 2]) activate(list, id);
    normalize(list);
    deactivate(list, 2);
    equal(isActive(list, 2), false, '移出后立刻查询');
    normalize(list);
    equal(activeIds(list), [1, 3], '遍历顺序');
  });

  test('活跃列表：移出后又加入的点只出现一次', () => {
    const list = createActiveList();
    for (const id of [5, 6]) activate(list, id);
    normalize(list);
    deactivate(list, 5);
    activate(list, 5);
    deactivate(list, 6);
    activate(list, 6);
    deactivate(list, 6);
    normalize(list);
    equal(activeIds(list), [5], '遍历顺序');
  });

  test('活跃列表：新加入的点要到下一次 normalize 才进入遍历范围', () => {
    const list = createActiveList();
    activate(list, 8);
    normalize(list);
    activate(list, 3);
    equal(activeIds(list), [8], 'normalize 之前');
    equal(isActive(list, 3), true, '新加入的点已经算活跃');
    normalize(list);
    equal(activeIds(list), [3, 8], 'normalize 之后');
  });

  test('活跃列表：超出初始容量会自动扩容', () => {
    const list = createActiveList(4);
    const expected: number[] = [];
    for (let id = 999; id >= 0; id -= 3) activate(list, id);
    for (let id = 0; id <= 999; id += 3) expected.push(id);
    normalize(list);
    equal(activeIds(list), expected, '遍历顺序');
  });

  // -------------------------------------------------------------------- 规律

  test('规律：每 6 个物理步跑一次，600 步跑 100 次', () => {
    const sim = newScene();
    const ticks: number[] = [];
    registerRule(sim, { name: 'count', step: (ctx) => void ticks.push(ctx.tick) });
    stepN(sim, 600);
    destroySim(sim);
    equal(ticks.length, 100, '规律步次数');
    equal(ticks.slice(0, 3), [6, 12, 18], '前三次的物理步数');
    equal(ticks.every((tick) => tick % PHYSICS_STEPS_PER_RULE_STEP === 0), true, '都落在 6 的倍数上');
  });

  test('规律：按注册顺序执行，dt 是 1/10 秒', () => {
    const sim = newScene();
    const order: string[] = [];
    let dt = 0;
    registerRule(sim, { name: 'b', step: () => void order.push('b') });
    registerRule(sim, { name: 'a', step: (ctx) => void (order.push('a'), (dt = ctx.dt)) });
    registerRule(sim, { name: 'c', step: () => void order.push('c') });
    stepN(sim, 12);
    destroySim(sim);
    equal(order, ['b', 'a', 'c', 'b', 'a', 'c'], '执行顺序');
    equal(dt, RULE_DT, 'dt');
    equal(RULE_DT, 0.1, 'RULE_DT');
  });

  test('规律：写入新值会激活点，写入相同的值不会', () => {
    const sim = newScene();
    const seen: number[][] = [];
    let step = 0;
    registerRule(sim, {
      name: 'write',
      step(ctx) {
        step++;
        seen.push(visited(ctx));
        if (step === 1) {
          ctx.setHeat(9, 5);
          ctx.setBurning(2, true);
          ctx.setWetness(11, 0.25);
          ctx.setCharge(4, -1);
          // 这些点的状态本来就是 0 / false，写同样的值不算变化
          ctx.setHeat(0, 0);
          ctx.setBurning(1, false);
          ctx.setWetness(3, 0);
          ctx.setCharge(5, 0);
        }
      },
    });
    stepN(sim, 12);
    const view = viewOf(sim);
    equal(seen, [[], [2, 4, 9, 11]], '两个规律步里遍历到的点');
    equal([view.pointHeat[9], view.pointBurning[2], view.pointWetness[11], view.pointCharge[4]], [5, 1, 0.25, -1], '写入的值');
    destroySim(sim);
  });

  test('规律：本步新激活的点下一步才被遍历，后面的规律能立刻读到新值', () => {
    const sim = newScene();
    const log: string[] = [];
    let step = 0;
    registerRule(sim, {
      name: 'first',
      step(ctx) {
        step++;
        if (step === 1) ctx.setHeat(6, 3);
      },
    });
    registerRule(sim, {
      name: 'second',
      step(ctx) {
        log.push(`count=${ctx.activeCount} active6=${ctx.isActive(6)} heat6=${ctx.heat(6)}`);
      },
    });
    stepN(sim, 12);
    destroySim(sim);
    equal(log, ['count=0 active6=true heat6=3', 'count=1 active6=true heat6=3'], '第二条规律看到的情况');
  });

  test('规律：sleep 把点移出活跃列表；之后再写入会重新激活', () => {
    const sim = newScene();
    const seen: number[][] = [];
    const flags: boolean[] = [];
    let step = 0;
    registerRule(sim, {
      name: 'sleep',
      step(ctx) {
        step++;
        seen.push(visited(ctx));
        if (step === 1) {
          ctx.setHeat(2, 1);
          ctx.setHeat(9, 1);
          ctx.setHeat(13, 1);
        }
        if (step === 2) {
          ctx.sleep(2);
          flags.push(ctx.isActive(2));
          // 9：先睡再写入新值，应该保持活跃且只出现一次
          ctx.sleep(9);
          ctx.setHeat(9, 2);
        }
        if (step === 3) ctx.sleep(13);
        if (step === 4) ctx.setCharge(2, 7);
      },
    });
    stepN(sim, 30);
    destroySim(sim);
    equal(seen, [[], [2, 9, 13], [9, 13], [9], [2, 9]], '五个规律步里遍历到的点');
    equal(flags, [false], 'sleep 之后立刻查询 isActive');
  });

  test('规律：读到的是点的材料属性，里面没有名字或物体身份', () => {
    const sim = newScene();
    const view = viewOf(sim);
    const head = view.objectFirstPoint(TORCH);
    const tail = head + 1;
    let headProps: unknown;
    let tailProps: unknown;
    let contextKeys: string[] = [];
    registerRule(sim, {
      name: 'props',
      step(ctx) {
        headProps = ctx.props(head);
        tailProps = ctx.props(tail);
        contextKeys = Object.keys(ctx);
      },
    });
    stepN(sim, 6);
    destroySim(sim);
    equal(view.objectPointCount(TORCH), 2, '火炬的点数');
    equal(headProps, MATERIALS[MaterialId.wood]!.props, '火炬头（木）');
    equal(tailProps, MATERIALS[MaterialId.iron]!.props, '火炬尾（铁）');
    equal(Object.keys(headProps as object).includes('name'), false, '属性里没有 name');
    const identity = contextKeys.filter((key) => /object|body|name|kind|shape/i.test(key));
    equal(identity, [], '规律上下文里和物体身份有关的成员');
  });

  test('规律：点的世界坐标跟着物体的位置和旋转走', () => {
    const sim = newScene();
    const view = viewOf(sim);
    const head = view.objectFirstPoint(TORCH);
    const a = [0, 0, 0];
    const b = [0, 0, 0];
    const center = [0, 0, 0];
    const ball = [0, 0, 0];
    let ballMatches = false;
    registerRule(sim, {
      name: 'position',
      step(ctx) {
        ctx.position(head, a);
        ctx.position(head + 1, b);
        // 球的点在球心，世界坐标应该就是球的位置
        ctx.position(view.objectFirstPoint(FIRST_BALL), ball);
        const o = FIRST_BALL * TRANSFORM_STRIDE;
        ballMatches = ball[0] === view.transforms[o] && ball[1] === view.transforms[o + 1] && ball[2] === view.transforms[o + 2];
        const t = TORCH * TRANSFORM_STRIDE;
        center[0] = view.transforms[t]!;
        center[1] = view.transforms[t + 1]!;
        center[2] = view.transforms[t + 2]!;
      },
    });
    stepN(sim, 120);
    destroySim(sim);
    // 头尾两点在局部坐标里相距 1.6，中点是物体中心；物体怎么转都应该成立
    const distance = Math.sqrt((a[0]! - b[0]!) ** 2 + (a[1]! - b[1]!) ** 2 + (a[2]! - b[2]!) ** 2);
    const middleError = Math.max(
      Math.abs((a[0]! + b[0]!) / 2 - center[0]!),
      Math.abs((a[1]! + b[1]!) / 2 - center[1]!),
      Math.abs((a[2]! + b[2]!) / 2 - center[2]!),
    );
    equal(Math.abs(distance - 1.6) < 1e-5, true, `火炬头尾距离应为 1.6（实际 ${distance}）`);
    equal(middleError < 1e-5, true, `火炬头尾的中点应为物体中心（误差 ${middleError}）`);
    equal(ballMatches, true, '球心的点坐标等于球的位置');
  });

  test('规律：只改点的状态时，不影响物理结果', () => {
    const plain = newScene();
    stepN(plain, 300);
    const expected = hashTransforms(plain);
    destroySim(plain);

    const sim = newScene();
    registerRule(sim, {
      name: 'busy',
      step(ctx) {
        for (let point = 0; point < 13; point++) {
          ctx.setHeat(point, ctx.heat(point) + 1);
          ctx.setBurning(point, !ctx.burning(point));
        }
        ctx.emit('busy', 0, -1, ctx.tick);
      },
    });
    stepN(sim, 300);
    const actual = hashTransforms(sim);
    destroySim(sim);
    equal(actual, expected, '位置和旋转的哈希');
  });

  // -------------------------------------------------------------------- 事件

  test('事件：带物理步数戳，按发出顺序排列，clearEvents 之后清空', () => {
    const sim = newScene();
    registerRule(sim, { name: 'one', step: (ctx) => ctx.emit('ignite', 3, -1, 1.5) });
    registerRule(sim, { name: 'two', step: (ctx) => ctx.emit('spread', 3, 4, ctx.tick) });
    stepN(sim, 12);
    const view = viewOf(sim);
    equal(view.events, [
      { tick: 6, kind: 'ignite', point: 3, other: -1, value: 1.5 },
      { tick: 6, kind: 'spread', point: 3, other: 4, value: 6 },
      { tick: 12, kind: 'ignite', point: 3, other: -1, value: 1.5 },
      { tick: 12, kind: 'spread', point: 3, other: 4, value: 12 },
    ], '事件列表');
    clearEvents(sim);
    equal(view.events.length, 0, '清空后的事件数');
    stepN(sim, 5);
    equal(view.events.length, 0, '没到规律步时不会有新事件');
    destroySim(sim);
  });

  // ---------------------------------------------------------------- 输入命令

  test('命令：冲量在下一个物理步生效', () => {
    // 推那摞盒子最上面的一个：它上面没有东西压着，可以自由上升
    const target = FIRST_BOX + 3;
    const o = target * TRANSFORM_STRIDE;

    const control = newScene();
    stepN(control, 121);
    const controlY = control.transforms[o + 1]!;
    destroySim(control);

    const sim = newScene();
    stepN(sim, 120);
    enqueueCommand(sim, { type: 'impulse', object: target, ix: 0, iy: 5, iz: 0, px: sim.transforms[o]!, py: sim.transforms[o + 1]!, pz: sim.transforms[o + 2]! });
    const before = sim.transforms[o + 1]!;
    equal(sim.commands.length, 1, '入队后、执行前的队列长度');
    stepSim(sim);
    const after = sim.transforms[o + 1]!;
    equal(sim.commands.length, 0, '执行后的队列长度');
    destroySim(sim);
    // 质量 1、冲量 5 → 速度 5，一步（1/60 秒）上升约 0.08
    equal(after > before + 0.05, true, `被推的盒子应该上升（${before} → ${after}）`);
    equal(after > controlY + 0.05, true, `应该高于没被推的对照（对照 ${controlY}，实际 ${after}）`);
  });

  test('命令：对固定物体和不存在的物体施加冲量没有任何效果', () => {
    const control = newScene();
    stepN(control, 200);
    const expected = hashTransforms(control);
    destroySim(control);

    const sim = newScene();
    stepN(sim, 100);
    enqueueCommand(sim, { type: 'impulse', object: GROUND, ix: 50, iy: 50, iz: 50, px: 0, py: 0, pz: 0 });
    enqueueCommand(sim, { type: 'impulse', object: 9999, ix: 50, iy: 50, iz: 50, px: 0, py: 0, pz: 0 });
    enqueueCommand(sim, { type: 'impulse', object: -1, ix: 50, iy: 50, iz: 50, px: 0, py: 0, pz: 0 });
    stepN(sim, 100);
    const actual = hashTransforms(sim);
    destroySim(sim);
    equal(actual, expected, '位置和旋转的哈希');
  });

  // ---------------------------------------------------------------- 只读查询

  test('射线查询：能命中正下方的物体，打空时返回 false', () => {
    const sim = newScene();
    stepN(sim, 1);
    const view = viewOf(sim);
    const hit = { body: -1, distance: 0 };
    // 那摞盒子在 x = -3 附近，最上面一个是物体 8，顶面高度 4
    equal(view.raycast(-3, 20, 0, 0, -1, 0, 100, hit), true, '从盒子堆正上方往下');
    equal(hit.body, FIRST_BOX + 3, '命中的物体');
    equal(Math.abs(hit.distance - 16) < 0.05, true, `命中距离应约为 16（实际 ${hit.distance}）`);
    equal(view.raycast(6, 20, 6, 0, -1, 0, 100, hit), true, '从空地正上方往下');
    equal(hit.body, GROUND, '命中地面');
    equal(view.raycast(-3, 20, 0, 0, 1, 0, 100, hit), false, '朝天上打');
    equal(view.raycast(-3, 20, 0, 0, -1, 0, 5, hit), false, '射程不够');
    destroySim(sim);
  });

  test('射线查询：是只读的，穿插在模拟中间不改变结果', () => {
    const control = newScene();
    stepN(control, 300);
    const expected = hashTransforms(control);
    destroySim(control);

    const sim = newScene();
    const view = viewOf(sim);
    const hit = { body: -1, distance: 0 };
    let hits = 0;
    for (let step = 0; step < 300; step++) {
      for (let k = 0; k < 6; k++) {
        if (view.raycast(-7.5 + k * 3 + (step % 7) * 0.1, 15, 12, 0, -0.75, -0.65, 100, hit)) hits++;
      }
      stepSim(sim);
    }
    const actual = hashTransforms(sim);
    destroySim(sim);
    equal(hits > 1000, true, `大部分射线应该命中（命中 ${hits} 次）`);
    equal(actual, expected, '位置和旋转的哈希');
  });

  return results;
}
