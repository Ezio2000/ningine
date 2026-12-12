// 场景对照表：名字 → 场景数据。测试夹具专用。

import { debugScene } from './debugScene';
import type { SceneData } from '@ningine/core';
import { stressScene } from './stressScene';

const ALL: readonly SceneData[] = [debugScene, stressScene];

export const SCENES: Readonly<Record<string, SceneData>> = Object.fromEntries(
  ALL.map((scene) => [scene.name, scene]),
);
