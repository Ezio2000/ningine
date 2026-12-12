// 压力场景：305 个物体、2005 个部位点（也就是 2005 个碰撞形状），用来看手机上的性能。
//
// 数据是用下面这个小循环生成的，而不是手写 300 条。循环里只有整数运算和
// 加减乘，没有随机数，所以每次得到的数据完全相同。

import { MaterialId } from './materials';
import type { ConnectionDesc, ObjectDesc, PointDesc, Quat, SceneData, ShapeDesc, Vec3 } from '@ningine/core';

const HALF = 14; // 场地半宽
const WALL = 0.25; // 墙的半厚
const COLUMNS = 10; // 每层 10 x 10 个物体
const LAYERS = 3;
const SPACING = 2.4;

const ROTATIONS: readonly Quat[] = [
  [0, 0, 0, 1],
  [0.6, 0, 0, 0.8],
  [0, 0, 5 / 13, 12 / 13],
  [0, 0.28, 0, 0.96],
];

const Q = 0.25;

// “盒子”：8 个小方块拼成 2 x 2 x 2，整体是边长 1 的方块。下标的三个二进制位分别是 x、y、z 方向。
const CUBE_PART: ShapeDesc = { kind: 'box', hx: Q, hy: Q, hz: Q };
const CUBE_POSITIONS: readonly Vec3[] = [
  [-Q, -Q, -Q], [Q, -Q, -Q], [-Q, Q, -Q], [Q, Q, -Q],
  [-Q, -Q, Q], [Q, -Q, Q], [-Q, Q, Q], [Q, Q, Q],
];
// 相邻的小方块相连：下标只差一个二进制位的两个，共 12 条
const CUBE_CONNECTIONS: readonly ConnectionDesc[] = [
  [0, 1], [2, 3], [4, 5], [6, 7],
  [0, 2], [1, 3], [4, 6], [5, 7],
  [0, 4], [1, 5], [2, 6], [3, 7],
];

// “球团”：4 个小球排成 2 x 2 的一片，相邻的相连
const CLUMP_PART: ShapeDesc = { kind: 'sphere', radius: Q };
const CLUMP_POSITIONS: readonly Vec3[] = [[-Q, 0, -Q], [Q, 0, -Q], [-Q, 0, Q], [Q, 0, Q]];
const CLUMP_CONNECTIONS: readonly ConnectionDesc[] = [[0, 1], [2, 3], [0, 2], [1, 3]];

function pointsAt(shape: ShapeDesc, positions: readonly Vec3[], index: number): PointDesc[] {
  return positions.map((position, k) => ({
    shape,
    position,
    material: (index + k) % 2 === 0 ? MaterialId.wood : MaterialId.iron,
  }));
}

function fixedBox(hx: number, hy: number, hz: number, position: Vec3): ObjectDesc {
  return {
    position,
    fixed: true,
    points: [{ shape: { kind: 'box', hx, hy, hz }, position: [0, 0, 0], material: MaterialId.stone }],
  };
}

const objects: ObjectDesc[] = [
  // 地面和四面矮墙：固定不动，各一个点
  fixedBox(HALF, 0.5, HALF, [0, -0.5, 0]),
  fixedBox(WALL, 0.75, HALF + 2 * WALL, [-HALF - WALL, 0.75, 0]),
  fixedBox(WALL, 0.75, HALF + 2 * WALL, [HALF + WALL, 0.75, 0]),
  fixedBox(HALF, 0.75, WALL, [0, 0.75, -HALF - WALL]),
  fixedBox(HALF, 0.75, WALL, [0, 0.75, HALF + WALL]),
];

// 300 个会动的物体：200 个“盒子”（各 8 个点）+ 100 个“球团”（各 4 个点）= 2000 个点
for (let index = 0; index < COLUMNS * COLUMNS * LAYERS; index++) {
  const column = index % COLUMNS;
  const row = ((index - column) / COLUMNS) % COLUMNS;
  const layer = (index - column - row * COLUMNS) / (COLUMNS * COLUMNS);
  // 每个物体错开一点点，免得整整齐齐地摞成柱子
  const jitterX = (((index * 7) % 5) - 2) * 0.08;
  const jitterZ = (((index * 11) % 7) - 3) * 0.06;
  const x = (column - (COLUMNS - 1) / 2) * SPACING + jitterX;
  const z = (row - (COLUMNS - 1) / 2) * SPACING + jitterZ;
  const y = 1 + layer * 2;

  if (index % 3 === 2) {
    objects.push({
      position: [x, y, z],
      points: pointsAt(CLUMP_PART, CLUMP_POSITIONS, index),
      connections: CLUMP_CONNECTIONS,
    });
  } else {
    objects.push({
      position: [x, y, z],
      rotation: ROTATIONS[index % ROTATIONS.length],
      points: pointsAt(CUBE_PART, CUBE_POSITIONS, index),
      connections: CUBE_CONNECTIONS,
    });
  }
}

export const stressScene: SceneData = {
  name: 'stress',
  bounds: { min: [-HALF - 2 * WALL, 0, -HALF - 2 * WALL], max: [HALF + 2 * WALL, 1.5, HALF + 2 * WALL] },
  objects,
};
