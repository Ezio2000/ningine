// 场景描述用到的类型。场景是纯数据：有哪些物体、各自的形状、位置和部位点。

export type Vec3 = readonly [x: number, y: number, z: number];
/** 四元数，需为单位长度 */
export type Quat = readonly [x: number, y: number, z: number, w: number];

export type ShapeDesc =
  | { readonly kind: 'box'; readonly hx: number; readonly hy: number; readonly hz: number }
  | { readonly kind: 'sphere'; readonly radius: number };

/** 部位点：挂在物体上的一个点，状态（热量、燃烧等）存在点上。 */
export interface PointDesc {
  /** 在物体局部坐标系里的位置 */
  readonly offset: Vec3;
  /** 材料编号，见 materials.ts */
  readonly material: number;
}

export interface ObjectDesc {
  readonly shape: ShapeDesc;
  readonly position: Vec3;
  readonly rotation?: Quat;
  /** true = 固定不动（地面等） */
  readonly fixed?: boolean;
  readonly points: readonly PointDesc[];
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
