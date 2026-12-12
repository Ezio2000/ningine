import type { Binding } from './definitions';
// 场景描述用到的类型。场景是纯数据：有哪些物体，每个物体由哪些点组成、点和点怎么连。
//
// 物体 = 一组用“连接”串起来的点。每个点自带形状、位置、朝向和材料，状态（属性和标签）
// 也挂在点上。整个物体是一个刚体，每个点是刚体上的一个碰撞形状。
// 点被移除后，物体如果断成几块，就拆成几个物体（见 sim/breakup.ts）。

export type Vec3 = readonly [x: number, y: number, z: number];
/** 四元数，需为单位长度 */
export type Quat = readonly [x: number, y: number, z: number, w: number];

export type ShapeDesc =
  | { readonly kind: 'box'; readonly hx: number; readonly hy: number; readonly hz: number }
  | { readonly kind: 'sphere'; readonly radius: number };

/** 部位点：物体的一块。 */
export interface PointDesc {
  readonly shape: ShapeDesc;
  /** 形状中心在物体局部坐标系里的位置 */
  readonly position: Vec3;
  /** 形状在物体局部坐标系里的朝向。不写就是不旋转。 */
  readonly rotation?: Quat;
  /** 材料在 Definitions.materials 中的下标 */
  readonly material: number;
  readonly initial?: Binding;
}

/** 一条连接：两个点在所属物体 points 数组里的下标。连接只有“存在”和“不存在”两种状态。 */
export type ConnectionDesc = readonly [a: number, b: number];

export interface ObjectDesc {
  readonly position: Vec3;
  readonly rotation?: Quat;
  /** true = 固定不动（地面等） */
  readonly fixed?: boolean;
  /** 至少一个点 */
  readonly points: readonly PointDesc[];
  /**
   * 连接表。物体的所有点必须靠这些连接连成一片，否则加载时报错。
   * 只有一个点的物体不需要写。连接是纯逻辑的：不要求两个形状真的挨着。
   */
  readonly connections?: readonly ConnectionDesc[];
}

/** 场地范围：一个轴对齐的盒子。相机保证它完整出现在画面里。 */
export interface SceneBounds {
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface SceneData {
  /** 场景名。用来在调试页面切换场景，也记在命令日志的头部。 */
  readonly name: string;
  readonly bounds: SceneBounds;
  readonly objects: readonly ObjectDesc[];
}
