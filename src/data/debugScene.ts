// 调试场景的纯数据描述。
// 浏览器调试画面和确定性测试加载的是同一份数据。
//
// 注意：这里的数字都是字面量。旋转直接写四元数，不从角度用 sin/cos 换算，
// 这样场景的初始状态在所有设备上逐位相同。

import { MaterialId } from './materials';
import type { ObjectDesc, Quat, SceneData, ShapeDesc, Vec3 } from './sceneTypes';

const IDENTITY: Quat = [0, 0, 0, 1];
// 有理数四元数（3-4-5 和 5-12-13 勾股数），不需要 sin/cos 就是单位长度
const TILT_X: Quat = [0.6, 0, 0, 0.8];
const TILT_Y: Quat = [0, 0.6, 0, 0.8];
const TILT_Z: Quat = [0, 0, 5 / 13, 12 / 13];

const wood = MaterialId.wood;
const iron = MaterialId.iron;
const stone = MaterialId.stone;

const CENTER: Vec3 = [0, 0, 0];

/** 只有一个点的物体 */
function single(shape: ShapeDesc, position: Vec3, material: number, rotation: Quat = IDENTITY, fixed = false): ObjectDesc {
  return { position, rotation, fixed, points: [{ shape, position: CENTER, material }] };
}

function box(x: number, y: number, z: number, material: number, rotation: Quat = IDENTITY): ObjectDesc {
  return single({ kind: 'box', hx: 0.5, hy: 0.5, hz: 0.5 }, [x, y, z], material, rotation);
}

function ball(x: number, y: number, z: number, material: number): ObjectDesc {
  return single({ kind: 'sphere', radius: 0.5 }, [x, y, z], material);
}

/** 固定不动的石头盒子：地面、墙、桥墩 */
function fixedBox(hx: number, hy: number, hz: number, position: Vec3): ObjectDesc {
  return single({ kind: 'box', hx, hy, hz }, position, stone, IDENTITY, true);
}

// 桥的一节
const PLANK: ShapeDesc = { kind: 'box', hx: 0.5, hy: 0.1, hz: 0.5 };

export const debugScene: SceneData = {
  name: 'debug',
  // 地面加四面矮墙；高度留到桥面
  bounds: { min: [-8.5, 0, -8.5], max: [8.5, 1.8, 8.5] },
  objects: [
    // 物体 0-4（点 0-4）：地面和四面矮墙（防止球滚出去掉下深渊）
    fixedBox(8, 0.5, 8, [0, -0.5, 0]),
    fixedBox(0.25, 0.5, 8.5, [-8.25, 0.5, 0]),
    fixedBox(0.25, 0.5, 8.5, [8.25, 0.5, 0]),
    fixedBox(8, 0.5, 0.25, [0, 0.5, -8.25]),
    fixedBox(8, 0.5, 0.25, [0, 0.5, 8.25]),

    // 物体 5-8（点 5-8）：一摞盒子
    box(-3, 0.5, 0, wood),
    box(-3, 1.5, 0.1, iron),
    box(-2.9, 2.5, 0, wood),
    box(-3.1, 3.5, -0.1, iron),

    // 物体 9-11（点 9-11）：从高处落下、带初始倾斜的盒子
    box(0.2, 4, -2, wood, TILT_X),
    box(1.5, 6, 1, iron, TILT_Z),
    box(-0.5, 8, 0.5, wood, TILT_X),

    // 物体 12-16（点 12-16）：球
    ball(3, 1, 0, iron),
    ball(3.2, 3, 0.3, wood),
    ball(2.8, 5, -0.2, iron),
    ball(0, 2, 2.5, wood),
    ball(0.1, 6, 2.4, iron),

    // 物体 17（点 17、18）：“火炬”。头是一块斜着的木头（可燃），柄是铁（不可燃），头尾相连
    {
      position: [-0.5, 3, -3.5],
      rotation: TILT_Z,
      points: [
        { shape: { kind: 'box', hx: 0.25, hy: 0.25, hz: 0.25 }, position: [0, 0.65, 0], rotation: TILT_Y, material: wood },
        { shape: { kind: 'box', hx: 0.12, hy: 0.65, hz: 0.12 }, position: [0, -0.25, 0], material: iron },
      ],
      connections: [[0, 1]],
    },

    // 物体 18、19（点 19、20）：两个桥墩，只托住桥最外面的两节
    fixedBox(0.3, 0.75, 0.6, [-2.2, 0.75, 5.5]),
    fixedBox(0.3, 0.75, 0.6, [2.2, 0.75, 5.5]),

    // 物体 20（点 21-25）：五节木桥，一节连一节。中间一节没了，两截就各自从桥墩上翻下去
    {
      position: [0, 1.62, 5.5],
      points: [
        { shape: PLANK, position: [-2, 0, 0], material: wood },
        { shape: PLANK, position: [-1, 0, 0], material: wood },
        { shape: PLANK, position: [0, 0, 0], material: wood },
        { shape: PLANK, position: [1, 0, 0], material: wood },
        { shape: PLANK, position: [2, 0, 0], material: wood },
      ],
      connections: [[0, 1], [1, 2], [2, 3], [3, 4]],
    },
  ],
};
