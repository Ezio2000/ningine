// 压力场景：305 个物体、2000 个部位点，用来看手机上的性能。
//
// 数据是用下面这个小循环生成的，而不是手写 300 条。循环里只有整数运算和
// 加减乘，没有随机数，所以每次得到的数据完全相同。

import { MaterialId } from './materials';
import type { ObjectDesc, PointDesc, Quat, SceneData } from './sceneTypes';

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

// 盒子：8 个角各一个点
const BOX_OFFSETS: readonly (readonly [number, number, number])[] = [
  [-0.35, -0.35, -0.35], [0.35, -0.35, -0.35], [-0.35, 0.35, -0.35], [0.35, 0.35, -0.35],
  [-0.35, -0.35, 0.35], [0.35, -0.35, 0.35], [-0.35, 0.35, 0.35], [0.35, 0.35, 0.35],
];
// 球：4 个点
const SPHERE_OFFSETS: readonly (readonly [number, number, number])[] = [
  [0.25, 0, 0], [-0.25, 0, 0], [0, 0.25, 0], [0, 0, 0.25],
];

function pointsAt(offsets: readonly (readonly [number, number, number])[], index: number): PointDesc[] {
  return offsets.map((offset, k) => ({
    offset,
    material: (index + k) % 2 === 0 ? MaterialId.wood : MaterialId.iron,
  }));
}

const objects: ObjectDesc[] = [
  // 地面和四面矮墙：固定不动，没有部位点
  { shape: { kind: 'box', hx: HALF, hy: 0.5, hz: HALF }, position: [0, -0.5, 0], fixed: true, points: [] },
  { shape: { kind: 'box', hx: WALL, hy: 0.75, hz: HALF + 2 * WALL }, position: [-HALF - WALL, 0.75, 0], fixed: true, points: [] },
  { shape: { kind: 'box', hx: WALL, hy: 0.75, hz: HALF + 2 * WALL }, position: [HALF + WALL, 0.75, 0], fixed: true, points: [] },
  { shape: { kind: 'box', hx: HALF, hy: 0.75, hz: WALL }, position: [0, 0.75, -HALF - WALL], fixed: true, points: [] },
  { shape: { kind: 'box', hx: HALF, hy: 0.75, hz: WALL }, position: [0, 0.75, HALF + WALL], fixed: true, points: [] },
];

// 300 个会动的物体：200 个盒子（各 8 个点）+ 100 个球（各 4 个点）= 2000 个点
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
      shape: { kind: 'sphere', radius: 0.5 },
      position: [x, y, z],
      points: pointsAt(SPHERE_OFFSETS, index),
    });
  } else {
    objects.push({
      shape: { kind: 'box', hx: 0.5, hy: 0.5, hz: 0.5 },
      position: [x, y, z],
      rotation: ROTATIONS[index % ROTATIONS.length],
      points: pointsAt(BOX_OFFSETS, index),
    });
  }
}

export const stressScene: SceneData = {
  name: 'stress',
  bounds: { min: [-HALF - 2 * WALL, 0, -HALF - 2 * WALL], max: [HALF + 2 * WALL, 1.5, HALF + 2 * WALL] },
  objects,
};
