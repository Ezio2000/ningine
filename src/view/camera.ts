// 固定的斜俯视相机。位置和朝向写死，不响应输入。

import type { OGLRenderingContext } from 'ogl';
import { Camera, Vec3 } from 'ogl';

const EYE = [0, 18, 17] as const;
const TARGET = [0, 0, 1] as const;
const FOV_DEGREES = 40;
const NEAR = 0.1;
const FAR = 100;

export function createFixedCamera(gl: OGLRenderingContext): Camera {
  const camera = new Camera(gl, { fov: FOV_DEGREES, near: NEAR, far: FAR });
  camera.position.set(EYE[0], EYE[1], EYE[2]);
  camera.lookAt([TARGET[0], TARGET[1], TARGET[2]]);
  camera.updateMatrixWorld();
  return camera;
}

export function setCameraAspect(camera: Camera, aspect: number): void {
  camera.perspective({ aspect });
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
