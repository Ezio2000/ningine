// 固定的斜俯视相机。俯视的角度写死，不响应输入。
// 看向哪里、离多远都由场景数据里的场地范围算出：对准场地中心，
// 退到场地刚好完整出现在画面里为止。所以横屏、竖屏、不同大小的场地都能看全。

import type { OGLRenderingContext } from 'ogl';
import { Camera, Vec3 } from 'ogl';
import type { SceneBounds } from '@ningine/core';

/** 俯视的方向：从场地中心指向相机（不必是单位长度） */
const VIEW_FROM = [0, 18, 16] as const;
const FOV_DEGREES = 40;
/** 场地最多占画面的比例，剩下的是留白 */
const FRAME_FILL = 0.80;

export interface FixedCamera {
  readonly camera: Camera;
  /** 画面宽高比变化时调用（宽 / 高） */
  setAspect(aspect: number): void;
}

export function createFixedCamera(gl: OGLRenderingContext, bounds: SceneBounds): FixedCamera {
  const camera = new Camera(gl, { fov: FOV_DEGREES });

  // 看向场地包围盒中心
  const target = [
    (bounds.min[0] + bounds.max[0]) / 2,
    (bounds.min[1] + bounds.max[1]) / 2,
    (bounds.min[2] + bounds.max[2]) / 2,
  ] as const;

  // 相机的三个轴（单位向量）：back 从 target 指向相机，right 指向画面右方，up 指向画面上方
  const back = new Vec3(VIEW_FROM[0], VIEW_FROM[1], VIEW_FROM[2]).normalize();
  const right = new Vec3().cross(new Vec3(0, 1, 0), back).normalize();
  const up = new Vec3().cross(back, right);

  /**
   * 相机离 target 至少要多远，才能让场地的 8 个角都落在画面里。
   * 同时返回这些角离相机最近和最远的纵深，用来定近、远裁剪面。
   */
  function fit(aspect: number): { distance: number; nearest: number; farthest: number } {
    const tanVertical = Math.tan((FOV_DEGREES * Math.PI) / 360) * FRAME_FILL;
    const tanHorizontal = tanVertical * aspect;
    let distance = 0;
    let minBack = Infinity;
    let maxBack = -Infinity;
    for (let corner = 0; corner < 8; corner++) {
      const x = (corner & 1 ? bounds.max[0] : bounds.min[0]) - target[0];
      const y = (corner & 2 ? bounds.max[1] : bounds.min[1]) - target[1];
      const z = (corner & 4 ? bounds.max[2] : bounds.min[2]) - target[2];
      // 这个角在相机三个轴上的分量
      const alongRight = x * right.x + y * right.y + z * right.z;
      const alongUp = x * up.x + y * up.y + z * up.z;
      const alongBack = x * back.x + y * back.y + z * back.z;
      // 角到相机的纵深是 distance - alongBack；它在画面内的条件是
      // |alongRight| <= 纵深 * tanHorizontal 且 |alongUp| <= 纵深 * tanVertical
      distance = Math.max(
        distance,
        alongBack + Math.abs(alongRight) / tanHorizontal,
        alongBack + Math.abs(alongUp) / tanVertical,
      );
      minBack = Math.min(minBack, alongBack);
      maxBack = Math.max(maxBack, alongBack);
    }
    return { distance, nearest: distance - maxBack, farthest: distance - minBack };
  }

  function setAspect(aspect: number): void {
    const { distance, nearest, farthest } = fit(aspect);
    // 近裁剪面留出余量给摞高、弹起来的物体；远裁剪面盖过场地最远的角
    camera.perspective({ aspect, near: Math.max(0.1, nearest * 0.25), far: farthest * 2 });
    camera.position.set(
      target[0] + back.x * distance,
      target[1] + back.y * distance,
      target[2] + back.z * distance,
    );
    camera.lookAt([target[0], target[1], target[2]]);
    camera.updateMatrixWorld();
  }

  setAspect(1);
  return { camera, setAspect };
}

export interface Ray {
  origin: [number, number, number];
  /** 单位长度 */
  direction: [number, number, number];
}

const nearPoint = new Vec3();
const farPoint = new Vec3();

/**
 * 画布上的一点 → 世界坐标里从相机出发的射线。
 * x、y 是画布内的相对位置：左上角 (0, 0)，右下角 (1, 1)。
 */
export function screenToRay(camera: Camera, x: number, y: number, out: Ray): void {
  const ndcX = x * 2 - 1;
  const ndcY = 1 - y * 2;
  camera.updateMatrixWorld();
  nearPoint.set(ndcX, ndcY, -1);
  farPoint.set(ndcX, ndcY, 1);
  camera.unproject(nearPoint);
  camera.unproject(farPoint);
  farPoint.sub(nearPoint).normalize();
  out.origin[0] = nearPoint.x;
  out.origin[1] = nearPoint.y;
  out.origin[2] = nearPoint.z;
  out.direction[0] = farPoint.x;
  out.direction[1] = farPoint.y;
  out.direction[2] = farPoint.z;
}
