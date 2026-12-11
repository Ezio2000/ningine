// 输入命令：外部影响 sim 的唯一入口。
// 命令先进队列，在下一个物理步开头按入队顺序执行。
// 以后做回放，只需要记录“第几步执行了哪些命令”。

export interface ImpulseCommand {
  readonly type: 'impulse';
  /** 物体编号 */
  readonly object: number;
  /** 冲量 */
  readonly ix: number;
  readonly iy: number;
  readonly iz: number;
  /** 作用点（世界坐标） */
  readonly px: number;
  readonly py: number;
  readonly pz: number;
}

export type Command = ImpulseCommand;

export type CommandQueue = Command[];

export function createCommandQueue(): CommandQueue {
  return [];
}
