// 原生规律接口，供底层机制和测试夹具使用。

/** 规律步里交给规律的上下文。 */
export interface RuleContext {
  /** 当前是第几个物理步 */
  readonly tick: number;
  /** 一个规律步的时长（秒） */
  readonly dt: number;

  // ---- 遍历活跃点 ----
  /** 本规律步开始时的活跃点数 */
  readonly activeCount: number;
  /** 第 index 个活跃点的编号，按点编号升序。0 <= index < activeCount */
  activeAt(index: number): number;
  /** 点当前是否活跃（本规律步里被 sleep() 的点会返回 false） */
  isActive(point: number): boolean;

  // ---- 读：材料属性和状态 ----
  defaults(point: number): readonly (number | null)[];
  hasAttribute(point: number, id: number): boolean;
  baseAttribute(point: number, id: number): number | null;
  attribute(point: number, id: number): number | null;
  hasTag(point: number, id: number): boolean;
  /** 点的世界坐标，写进 out[0..2] */
  position(point: number, out: { [index: number]: number }): void;
  /**
   * 附近的点：到 point 的真实距离不超过 radius 的其他点（不含 point 自己，不含已移除的点，
   * 不管它们活跃与否）。按点编号升序写进 out，返回写入的个数；
   * 结果多于 out 能放下的数量时，保留编号最小的那些。
   */
  nearby(point: number, radius: number, out: Int32Array): number;

  // ---- 写：值有变化时，点会自动加入活跃列表 ----
  setAttribute(point: number, id: number, value: number): void;
  setTag(point: number, id: number, value: boolean): void;
  /** 改变点的材料（例如草烧成焦土）。material 是材料编号。 */
  setMaterial(point: number, material: number): void;
  /** 声明这个点的状态已经不再变化，把它移出活跃列表 */
  sleep(point: number): void;

  /**
   * 申请移除这个点（例如烧尽）。只移除这一个点，不是它所属的整个物体。不会立刻发生：
   * 本规律步里所有规律跑完之后，被申请的点按编号升序统一移除。
   * 之后的事由 sim 处理：物体的点删光了就消失，断成几块就拆成几个物体（见 breakup.ts）。
   */
  requestRemoval(point: number): void;

  /** 发出事件。other 没有就传 -1。 */
  emit(kind: string, point: number, other: number, value: number): void;
}

export interface Rule {
  readonly name: string;
  /** 每个规律步调用一次。规律之间按注册顺序执行。 */
  step(ctx: RuleContext): void;
}
