// 物理：整个项目里唯一接触 Rapier 的模块。
// 对外只暴露数字和数组，Rapier 的类型和对象不出这个文件。
//
// wasm 的加载方式：构建时 esbuild 插件把包里的 rapier_wasm3d.js 替换成
// `export * from "./rapier_wasm3d_bg.js";`（原文件会直接 import .wasm，
// 只有部分打包器支持）。实例化由平台层提供的函数完成，再通过参数注入到这里，
// 所以 sim 不依赖任何平台。

import * as RAPIER from '@dimforge/rapier3d-deterministic';
import * as bg from '@dimforge/rapier3d-deterministic/rapier_wasm3d_bg.js';
import { GRAVITY_Y, PHYSICS_DT } from './constants';

/** 平台需要提供的 wasm 文件名（构建脚本会把它复制到产物目录） */
export const RAPIER_WASM_FILE = 'rapier_wasm3d_bg.wasm';

export type WasmImports = Record<string, Record<string, unknown>>;
/** 用给定的 imports 实例化 Rapier 的 wasm，返回实例的 exports。 */
export type WasmInstantiate = (imports: WasmImports) => Promise<Record<string, unknown>>;

let ready = false;

/** 加载 Rapier。整个程序只需调用一次，之后才能 createPhysics。 */
export async function initPhysics(instantiate: WasmInstantiate): Promise<void> {
  if (ready) return;
  const exports = await instantiate({
    './rapier_wasm3d_bg.js': bg as unknown as Record<string, unknown>,
  });
  bg.__wbg_set_wasm(exports);
  ready = true;
}

/** Rapier 的版本号。版本一变物理结果就可能变，校验码要跟着更新。 */
export function physicsVersion(): string {
  return RAPIER.version();
}

export type BodyShape =
  | { readonly kind: 'box'; readonly hx: number; readonly hy: number; readonly hz: number }
  | { readonly kind: 'sphere'; readonly radius: number };

export interface BodyDesc {
  readonly shape: BodyShape;
  readonly position: readonly [number, number, number];
  readonly rotation: readonly [number, number, number, number];
  readonly fixed: boolean;
}

/** 射线查询结果，由调用方提供对象来接收，避免每次分配。 */
export interface RayHit {
  /** 命中的刚体编号 */
  body: number;
  /** 命中点到射线起点的距离（方向向量长度的倍数） */
  distance: number;
}

/** 每个刚体的变换占 7 个数：位置 xyz + 旋转四元数 xyzw */
export const TRANSFORM_STRIDE = 7;

export interface Physics {
  /** 创建过的刚体总数（含已移除的）。刚体编号是 0..bodyCount-1，按创建顺序分配，不回收。 */
  readonly bodyCount: number;
  addBody(desc: BodyDesc): number;
  /** 移除刚体。编号不存在或已移除时返回 false。 */
  removeBody(body: number): boolean;
  /** 前进一个物理步（PHYSICS_DT） */
  step(): void;
  /** 把所有还在的刚体的变换写进 out（每个刚体 TRANSFORM_STRIDE 个数，位置由编号决定） */
  readTransforms(out: Float32Array): void;
  /** 在世界坐标的 point 处施加冲量 */
  applyImpulseAtPoint(body: number, ix: number, iy: number, iz: number, px: number, py: number, pz: number): void;
  /** 只读查询：射线命中的最近刚体。没有命中返回 false。 */
  castRay(
    ox: number, oy: number, oz: number,
    dx: number, dy: number, dz: number,
    maxDistance: number,
    out: RayHit,
  ): boolean;
  free(): void;
}

export function createPhysics(): Physics {
  if (!ready) throw new Error('physics: 先调用 initPhysics()');

  const world = new RAPIER.World({ x: 0, y: GRAVITY_Y, z: 0 });
  world.timestep = PHYSICS_DT;

  // 下标就是刚体编号；移除后对应位置变成 null，编号不回收
  const bodies: (RAPIER.RigidBody | null)[] = [];
  const colliders: (RAPIER.Collider | null)[] = [];
  const fixed: boolean[] = [];
  const bodyOfCollider = new Map<number, number>();
  // 还在的刚体编号，升序。每步只遍历它，开销不随“历史上创建过多少”增长。
  let live: number[] = [];
  let liveDirty = false;

  // 复用的临时对象
  const vecA = { x: 0, y: 0, z: 0 };
  const vecB = { x: 0, y: 0, z: 0 };
  const quat = { x: 0, y: 0, z: 0, w: 1 };
  const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 });

  function writeTransform(id: number, out: Float32Array): void {
    const body = bodies[id];
    if (body == null) return;
    const t = body.translation(vecA);
    const r = body.rotation(quat);
    const o = id * TRANSFORM_STRIDE;
    out[o] = t.x;
    out[o + 1] = t.y;
    out[o + 2] = t.z;
    out[o + 3] = r.x;
    out[o + 4] = r.y;
    out[o + 5] = r.z;
    out[o + 6] = r.w;
  }

  return {
    get bodyCount() {
      return bodies.length;
    },

    addBody(desc) {
      const [px, py, pz] = desc.position;
      const [rx, ry, rz, rw] = desc.rotation;
      const bodyDesc = (desc.fixed ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.dynamic())
        .setTranslation(px, py, pz)
        .setRotation({ x: rx, y: ry, z: rz, w: rw });
      const body = world.createRigidBody(bodyDesc);

      const shape = desc.shape;
      const colliderDesc =
        shape.kind === 'box'
          ? RAPIER.ColliderDesc.cuboid(shape.hx, shape.hy, shape.hz)
          : RAPIER.ColliderDesc.ball(shape.radius);
      const collider = world.createCollider(colliderDesc, body);

      const id = bodies.length;
      bodies.push(body);
      colliders.push(collider);
      fixed.push(desc.fixed);
      bodyOfCollider.set(collider.handle, id);
      live.push(id);
      return id;
    },

    removeBody(id) {
      const body = id >= 0 && id < bodies.length ? bodies[id] : null;
      if (body == null) return false;
      bodyOfCollider.delete(colliders[id]!.handle);
      // 连同它的碰撞体一起移除
      world.removeRigidBody(body);
      bodies[id] = null;
      colliders[id] = null;
      liveDirty = true;
      return true;
    },

    step() {
      world.step();
    },

    readTransforms(out) {
      if (liveDirty) {
        // filter 保持原有顺序，所以仍然是升序
        live = live.filter((id) => bodies[id] != null);
        liveDirty = false;
      }
      for (let i = 0; i < live.length; i++) writeTransform(live[i]!, out);
    },

    applyImpulseAtPoint(body, ix, iy, iz, px, py, pz) {
      const target = body >= 0 && body < bodies.length ? bodies[body] : null;
      if (target == null || fixed[body]) return;
      vecA.x = ix;
      vecA.y = iy;
      vecA.z = iz;
      vecB.x = px;
      vecB.y = py;
      vecB.z = pz;
      target.applyImpulseAtPoint(vecA, vecB, true);
    },

    castRay(ox, oy, oz, dx, dy, dz, maxDistance, out) {
      ray.origin.x = ox;
      ray.origin.y = oy;
      ray.origin.z = oz;
      ray.dir.x = dx;
      ray.dir.y = dy;
      ray.dir.z = dz;
      const hit = world.castRay(ray, maxDistance, true);
      if (hit === null) return false;
      const body = bodyOfCollider.get(hit.collider.handle);
      if (body === undefined) return false;
      out.body = body;
      out.distance = hit.timeOfImpact;
      return true;
    },

    free() {
      world.free();
    },
  };
}
