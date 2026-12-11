// 平台接口：其他层需要平台做的所有事情都列在这里。
// 新增平台 = 在 platform/ 下新建一个目录实现这个接口，其他层不用改。
// platform 层不 import 任何其他层。

/** wasm 的 imports：模块名 → { 导入名 → 值 } */
export type WasmImports = Record<string, Record<string, unknown>>;

export interface Platform {
  /** 用来创建 WebGL 上下文的画布 */
  readonly canvas: HTMLCanvasElement;

  /**
   * 加载并实例化随程序一起分发的 wasm 文件，返回实例的 exports。
   * file 是文件名（例如 rapier_wasm3d_bg.wasm），文件放在哪里由平台自己决定。
   */
  instantiateWasm(file: string, imports: WasmImports): Promise<Record<string, unknown>>;

  /** 真实时间（毫秒）。只用来决定每帧推进多少个模拟步，不进入 sim。 */
  now(): number;

  /** 请求在下一帧调用 callback 一次 */
  requestFrame(callback: () => void): void;

  /**
   * 画布尺寸变化时调用 callback，注册时立即调用一次。
   * width / height 是逻辑像素，pixelRatio 是设备像素比。
   */
  onResize(callback: (width: number, height: number, pixelRatio: number) => void): void;

  /**
   * 可选。在屏幕角落显示几行调试文字（多行用 \n 分隔），再次调用会替换之前的内容。
   * 用来显示确定性校验的哈希，方便在真机上核对。
   * 平台没实现它时，不显示调试文字，也不会跑确定性校验。
   */
  showDebugText?(text: string): void;

  /**
   * 按下（鼠标或触摸）时调用 callback。
   * x、y 是画布内的相对位置：左上角 (0, 0)，右下角 (1, 1)。
   */
  onPointerDown(callback: (x: number, y: number) => void): void;
}
