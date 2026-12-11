// 点选：画布上的一点 → 射线 → sim 的只读射线查询 → 点中了哪个物体。
// 这里只负责“找到”，点中之后做什么由上层决定（通过回调交出去）。

import type { Camera } from 'ogl';
import type { RayHit, SimView } from '../sim';
import type { Ray } from './camera';
import { screenToRay } from './camera';

export interface Pick {
  /** 点中的物体编号 */
  object: number;
  /** 命中点（世界坐标） */
  point: [number, number, number];
  /** 射线方向（单位长度，从相机指向场景） */
  direction: [number, number, number];
}

// 比相机的远裁剪面（camera.ts 里的 FAR）更远即可
const MAX_DISTANCE = 1000;
const ray: Ray = { origin: [0, 0, 0], direction: [0, 0, 0] };
const hit: RayHit = { body: -1, distance: 0 };

/** x、y 是画布内的相对位置（0..1）。没点中任何物体返回 null。 */
export function pickObject(camera: Camera, sim: SimView, x: number, y: number): Pick | null {
  screenToRay(camera, x, y, ray);
  const [ox, oy, oz] = ray.origin;
  const [dx, dy, dz] = ray.direction;
  if (!sim.raycast(ox, oy, oz, dx, dy, dz, MAX_DISTANCE, hit)) return null;
  return {
    object: hit.body,
    point: [ox + dx * hit.distance, oy + dy * hit.distance, oz + dz * hit.distance],
    direction: [dx, dy, dz],
  };
}
