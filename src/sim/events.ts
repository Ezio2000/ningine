// 事件列表：sim 里发生了什么（由规律发出），供 game 和 view 读取。
// 事件只追加；由驱动 sim 的一方（装配代码）在读完之后调用 clearEvents() 清空。

export interface SimEvent {
  /** 发生在第几个物理步 */
  readonly tick: number;
  /** 事件种类，由发出它的规律定义 */
  readonly kind: string;
  /** 相关的点编号 */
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
