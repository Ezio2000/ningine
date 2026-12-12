import type { SceneBounds, SimView, Vec3, WasmImports } from '@ningine/core';

/** 驱动模拟的宿主服务。无渲染器时同样使用这个接口。 */
export interface Platform {
  instantiateWasm(file: string, imports: WasmImports): Promise<Record<string, unknown>>;
  /** 单调时钟，毫秒。 */
  now(): number;
  /** 异步安排一帧并返回取消函数。 */
  requestFrame(callback: () => void): () => void;
  showDebugText?(text: string): void;
}

export interface Pick {
  object: number;
  /** 命中点的世界坐标。 */
  point: Vec3;
  /** 从相机指向场景的单位方向。 */
  direction: Vec3;
}

/** 只读模拟视图和表现数据。点选的游戏行为由播放器决定。 */
export interface RenderContext {
  readonly sim: SimView;
  readonly bounds: SceneBounds;
  colorOf(point: number): readonly number[];
  onPick(pick: Pick): void;
}

export interface Renderer {
  render(): void;
  /** 释放该实例创建的资源和订阅。 */
  dispose(): void;
}

export type RendererFactory = (context: RenderContext) => Renderer;

export interface PlayerOptions {
  scene?: string | null;
  /** 省略时只运行模拟。 */
  renderer?: RendererFactory;
}

export interface App {
  readonly scene: string;
  readonly sim: SimView;
  paused: boolean;
  /** 先卸载旧实例，再装入新实例。传 null 时只卸载，保留模拟状态。 */
  setRenderer(factory: RendererFactory | null): void;
  /** 停止调度，释放渲染器和模拟。可重复调用。 */
  destroy(): void;
}
