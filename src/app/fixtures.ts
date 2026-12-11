// 测试夹具：不是玩法，也不是真正的规律。
// 有些功能（改材料、邻近查询、规律申请移除点）只能从规律上下文里调用，而项目里还没有规律；
// 这里用两条“假规律”把它们跑起来，一条给确定性场景用，一条给压力场景当负载。
//
// 夹具可以直接点名点编号——它们是脚本，不受“规律不判断物体身份”的约束。
// 真正的规律不许这么写。

import type { Rule } from '../sim';

/** 夹具里邻近查询结果的容量 */
const NEARBY_CAPACITY = 64;

export interface ScenarioFixtureScript {
  /** 第一个规律步里直接激活的点 */
  readonly seedPoints: readonly number[];
  /** 邻近查询的半径 */
  readonly radius: number;
  /** 在指定步数把指定点改成指定材料 */
  readonly materialChanges: readonly { readonly atTick: number; readonly point: number; readonly material: number }[];
  /** 在指定步数申请移除指定的点（物体会随之消失或拆开） */
  readonly removals: readonly { readonly atTick: number; readonly point: number }[];
}

/**
 * 确定性场景用的夹具。每个规律步：
 *   - 对每个活跃点做一次邻近查询，把结果（有哪些点、什么顺序）折算成一个数写进热量，
 *     这样查询结果只要有一点不同，状态哈希就会不同；
 *   - 把查到的邻居也激活（给它们带电），让活跃范围随物体的运动扩散开；
 *   - 按脚本改材料、申请移除。
 */
export function scenarioFixtureRule(script: ScenarioFixtureScript): Rule {
  const near = new Int32Array(NEARBY_CAPACITY);
  let seeded = false;
  return {
    name: 'fixture:scenario',
    step(ctx) {
      for (let i = 0; i < ctx.activeCount; i++) {
        const point = ctx.activeAt(i);
        const count = ctx.nearby(point, script.radius, near);
        // 对成员和顺序都敏感的签名；数值保持在 float32 能精确表示的整数范围内
        let signature = 0;
        for (let k = 0; k < count; k++) {
          signature = (signature * 31 + near[k]! + 1) % 4093;
          ctx.setCharge(near[k]!, 1);
        }
        ctx.setHeat(point, count * 4096 + signature);
      }

      if (!seeded) {
        seeded = true;
        for (const point of script.seedPoints) ctx.setCharge(point, 1);
      }
      for (const change of script.materialChanges) {
        if (change.atTick === ctx.tick) ctx.setMaterial(change.point, change.material);
      }
      for (const removal of script.removals) {
        if (removal.atTick === ctx.tick) ctx.requestRemoval(removal.point);
      }
    },
  };
}

/**
 * 压力场景的合成负载：让所有点一直保持活跃，每个活跃点每个规律步做一次邻近查询并写热量。
 * 量出来的是框架本身的开销：遍历活跃点、重建空间索引、查询。
 */
export function stressLoadRule(pointCount: number, radius: number): Rule {
  const near = new Int32Array(NEARBY_CAPACITY);
  let started = false;
  return {
    name: 'fixture:stress-load',
    step(ctx) {
      if (!started) {
        started = true;
        // 给每个点带电，把它们全部激活；之后没有人调用 sleep，所以会一直活跃
        for (let point = 0; point < pointCount; point++) ctx.setCharge(point, 1);
      }
      for (let i = 0; i < ctx.activeCount; i++) {
        const point = ctx.activeAt(i);
        ctx.setHeat(point, ctx.nearby(point, radius, near));
      }
    },
  };
}
