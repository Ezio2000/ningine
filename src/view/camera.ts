// 固定的斜俯视相机。朝向写死，不响应输入。
// 唯一会变的是到场地的距离：屏幕比较窄（竖屏）时自动拉远，保证横屏竖屏都能看全场地。

import type { OGLRenderingContext } from 'ogl';
import { Camera, Vec3 } from 'ogl';

/** 相机看向的点 */
const TARGET = [0, 0, 1] as const;
/** 屏幕足够宽时相机的位置。更窄的屏幕会沿着“从 TARGET 指向这里”的方向往后退。 */
const BASE_EYE = [0, 18, 17] as const;
const FOV_DEGREES = 40;
const NEAR = 0.5;
const FAR = 500;

// 必须始终完整出现在画面里的范围：调试场景的场地（地面加四面矮墙）。
// 场地大小改了的话这里要跟着改。
const FRAME_MIN = [-8.5, 0, -8.5] as const;
const FRAME_MAX = [8.5, 1, 8.5] as const;
/** 场地最多占画面的比例，剩下的是留白 */
const FRAME_FILL = 0.94;

export function createFixedCamera(gl: OGLRenderingContext): Camera {
  const camera = new Camera(gl, { fov: FOV_DEGREES, near: NEAR, far: FAR });
  setCameraAspect(camera, 1);
  return camera;
}

// 相机的三个轴（单位向量）：back 从 TARGET 指向相机，right 指向画面右方，up 指向画面上方
const back = new Vec3(BASE_EYE[0] - TARGET[0], BASE_EYE[1] - TARGET[1], BASE_EYE[2] - TARGET[2]);
const BASE_DISTANCE = back.len();
back.normalize();
const right = new Vec3().cross(new Vec3(0, 1, 0), back).normalize();
const up = new Vec3().cross(back, right);

/**
 * 相机离 TARGET 至少要多远，才能让场地的包围盒完整落在画面里。
 * 对包围盒的 8 个角分别算出需要的距离，取最大的。
 */
function distanceToFit(aspect: number): number {
  const tanVertical = Math.tan((FOV_DEGREES * Math.PI) / 360) * FRAME_FILL;
  const tanHorizontal = tanVertical * aspect;
  let distance = 0;
  for (let corner = 0; corner < 8; corner++) {
    const x = (corner & 1 ? FRAME_MAX[0] : FRAME_MIN[0]) - TARGET[0];
    const y = (corner & 2 ? FRAME_MAX[1] : FRAME_MIN[1]) - TARGET[1];
    const z = (corner & 4 ? FRAME_MAX[2] : FRAME_MIN[2]) - TARGET[2];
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
  }
  return distance;
}

/** 画面宽高比变化时调用（宽 / 高）。 */
export function setCameraAspect(camera: Camera, aspect: number): void {
  camera.perspective({ aspect });
  const distance = Math.max(BASE_DISTANCE, distanceToFit(aspect));
  camera.position.set(
    TARGET[0] + back.x * distance,
    TARGET[1] + back.y * distance,
    TARGET[2] + back.z * distance,
  );
  camera.lookAt([TARGET[0], TARGET[1], TARGET[2]]);
  camera.updateMatrixWorld();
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
