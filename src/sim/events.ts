// 事件列表：sim 里发生了什么，供 game 和 view 读取。
// 事件只追加；由驱动 sim 的一方（装配代码）在读完之后调用 clearEvents() 清空。
//
// 事件有两个来源：
//   - 规律用 ctx.emit() 发出的。规律不知道物体，所以这类事件只带点编号，object 为 -1。
//   - sim 自己发出的。目前只有一种：物体被移除（OBJECT_REMOVED）。

/** 物体被移除时 sim 发出的事件种类。命令移除和规律申请的移除都会发。 */
export const OBJECT_REMOVED = 'object-removed';

export interface SimEvent {
  /** 发生时已经走完的物理步数 */
  readonly tick: number;
  /** 事件种类。规律发出的由规律自己定义；sim 发出的见上面的常量。 */
  readonly kind: string;
  /** 相关的物体编号，没有则为 -1 */
  readonly object: number;
  /** 相关的点编号，没有则为 -1 */
  readonly point: number;
  /** 另一个相关的点编号，没有则为 -1 */
  readonly other: number;
  /** 附带的数值，含义由事件种类决定 */
  readonly value: number;
}

export type EventList = SimEvent[];

export function createEventList(): EventList {
  return [];
}

export function pushEvent(list: EventList, event: SimEvent): void {
  list.push(event);
}

export function clearEventList(list: EventList): void {
  list.length = 0;
}
