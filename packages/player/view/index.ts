// view 层入口。view 只读 sim：拿到的是 SimView，对 sim 只有类型 import。
// 点击的结果通过 onPick 回调交给上层，view 自己不改任何模拟状态。

import type { SceneBounds } from '@ningine/core';
import type { Platform } from '../platform/types';
import type { SimView } from '@ningine/core';
import { createFixedCamera } from './camera';
import type { Pick } from './picking';
import { pickObject } from './picking';
import { createSceneRenderer } from './renderer';

export type { Pick } from './picking';

export interface ViewOptions {
  /** 场地范围（来自场景数据）。相机保证它完整出现在画面里。 */
  bounds: SceneBounds;
  colorOf(point: number): readonly number[];
  /** 点中物体时调用 */
  onPick(pick: Pick): void;
}

export interface View {
  /** 画一帧 */
  render(): void;
}

export function createView(platform: Platform, sim: SimView, options: ViewOptions): View {
  const sceneRenderer = createSceneRenderer(platform.canvas, sim, options.colorOf);
  const fixedCamera = createFixedCamera(sceneRenderer.gl, options.bounds);
  const camera = fixedCamera.camera;

  platform.onResize((width, height, pixelRatio) => {
    if (width === 0 || height === 0) return;
    sceneRenderer.resize(width, height, pixelRatio);
    fixedCamera.setAspect(width / height);
  });

  platform.onPointerDown((x, y) => {
    const pick = pickObject(camera, sim, x, y);
    if (pick !== null) options.onPick(pick);
  });

  return {
    render() {
      sceneRenderer.render(camera);
    },
  };
}
