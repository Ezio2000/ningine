// 场景对照表：名字 → 场景数据。调试页面按名字切换场景。

import { debugScene } from './debugScene';
import type { SceneData } from './sceneTypes';
import { stressScene } from './stressScene';

const ALL: readonly SceneData[] = [debugScene, stressScene];

export const SCENES: Readonly<Record<string, SceneData>> = Object.fromEntries(
  ALL.map((scene) => [scene.name, scene]),
);

export const DEFAULT_SCENE = debugScene.name;
