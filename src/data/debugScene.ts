// 调试场景的纯数据描述，以及场景描述用到的类型。
// 浏览器调试画面和确定性测试加载的是同一份数据。
//
// 注意：这里的数字都是字面量。旋转直接写四元数，不从角度用 sin/cos 换算，
// 这样场景的初始状态在所有设备上逐位相同。

import { MaterialId } from './materials';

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

export interface SceneData {
  readonly objects: readonly ObjectDesc[];
}

const IDENTITY: Quat = [0, 0, 0, 1];
// 有理数四元数（3-4-5 和 5-12-13 勾股数），不需要 sin/cos 就是单位长度
const TILT_X: Quat = [0.6, 0, 0, 0.8];
const TILT_Z: Quat = [0, 0, 5 / 13, 12 / 13];

const wood = MaterialId.wood;
const iron = MaterialId.iron;

function box(x: number, y: number, z: number, material: number, rotation: Quat = IDENTITY): ObjectDesc {
  return {
    shape: { kind: 'box', hx: 0.5, hy: 0.5, hz: 0.5 },
    position: [x, y, z],
    rotation,
    points: [{ offset: [0, 0, 0], material }],
  };
}

function ball(x: number, y: number, z: number, material: number): ObjectDesc {
  return {
    shape: { kind: 'sphere', radius: 0.5 },
    position: [x, y, z],
    points: [{ offset: [0, 0, 0], material }],
  };
}

export const debugScene: SceneData = {
  objects: [
    // 地面和四面矮墙（防止球滚出去掉下深渊）：固定不动，没有部位点
    { shape: { kind: 'box', hx: 8, hy: 0.5, hz: 8 }, position: [0, -0.5, 0], fixed: true, points: [] },
    { shape: { kind: 'box', hx: 0.25, hy: 0.5, hz: 8.5 }, position: [-8.25, 0.5, 0], fixed: true, points: [] },
    { shape: { kind: 'box', hx: 0.25, hy: 0.5, hz: 8.5 }, position: [8.25, 0.5, 0], fixed: true, points: [] },
    { shape: { kind: 'box', hx: 8, hy: 0.5, hz: 0.25 }, position: [0, 0.5, -8.25], fixed: true, points: [] },
    { shape: { kind: 'box', hx: 8, hy: 0.5, hz: 0.25 }, position: [0, 0.5, 8.25], fixed: true, points: [] },

    // 一摞盒子
    box(-3, 0.5, 0, wood),
    box(-3, 1.5, 0.1, iron),
    box(-2.9, 2.5, 0, wood),
    box(-3.1, 3.5, -0.1, iron),

    // 从高处落下、带初始倾斜的盒子
    box(0.2, 4, -2, wood, TILT_X),
    box(1.5, 6, 1, iron, TILT_Z),
    box(-0.5, 8, 0.5, wood, TILT_X),

    // 球
    ball(3, 1, 0, iron),
    ball(3.2, 3, 0.3, wood),
    ball(2.8, 5, -0.2, iron),
    ball(0, 2, 2.5, wood),
    ball(0.1, 6, 2.4, iron),

    // “火炬”：一根长条，头是木头（可燃），尾是铁（不可燃）
    {
      shape: { kind: 'box', hx: 0.15, hy: 0.9, hz: 0.15 },
      position: [-0.5, 3, -3.5],
      rotation: TILT_Z,
      points: [
        { offset: [0, 0.8, 0], material: wood },
        { offset: [0, -0.8, 0], material: iron },
      ],
    },
  ],
};
