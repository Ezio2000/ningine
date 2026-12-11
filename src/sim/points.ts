// 部位点存储。物体由若干个部位点组成，状态挂在点上而不是物体上
// （例如火炬头可燃、火炬尾不可燃，是两个材料不同的点）。
//
// 这里只有字段，没有任何变化规则。每个字段一个数组、下标是点编号，
// 这样遍历活跃点时内存连续，对手机友好。

export interface PointStore {
  /** 已有的点数。点编号是 0..count-1，按创建顺序分配。 */
  count: number;

  // ---- 创建后不变 ----
  /** 所属物体编号 */
  object: Int32Array;
  /** 在所属物体局部坐标系里的位置 */
  localX: Float32Array;
  localY: Float32Array;
  localZ: Float32Array;

  // ---- 状态 ----
  /** 点是否还在（0 / 1）。所属物体被移除后变成 0，编号不回收。 */
  alive: Uint8Array;
  /** 材料编号（data/materials.ts 里 MATERIALS 的下标）。规律可以改，例如草烧成焦土。 */
  material: Uint16Array;
  /** 热量 */
  heat: Float32Array;
  /** 是否在燃烧（0 / 1） */
  burning: Uint8Array;
  /** 潮湿程度 */
  wetness: Float32Array;
  /** 带电量 */
  charge: Float32Array;
}

export function createPointStore(capacity = 256): PointStore {
  return {
    count: 0,
    object: new Int32Array(capacity),
    alive: new Uint8Array(capacity),
    material: new Uint16Array(capacity),
    localX: new Float32Array(capacity),
    localY: new Float32Array(capacity),
    localZ: new Float32Array(capacity),
    heat: new Float32Array(capacity),
    burning: new Uint8Array(capacity),
    wetness: new Float32Array(capacity),
    charge: new Float32Array(capacity),
  };
}

function grown<T extends Int32Array | Uint16Array | Uint8Array | Float32Array>(old: T, capacity: number): T {
  const next = new (old.constructor as new (n: number) => T)(capacity);
  next.set(old);
  return next;
}

function grow(store: PointStore): void {
  const capacity = store.object.length * 2;
  store.object = grown(store.object, capacity);
  store.alive = grown(store.alive, capacity);
  store.material = grown(store.material, capacity);
  store.localX = grown(store.localX, capacity);
  store.localY = grown(store.localY, capacity);
  store.localZ = grown(store.localZ, capacity);
  store.heat = grown(store.heat, capacity);
  store.burning = grown(store.burning, capacity);
  store.wetness = grown(store.wetness, capacity);
  store.charge = grown(store.charge, capacity);
}

/** 新增一个点，热量等状态为 0。返回点编号。 */
export function addPoint(
  store: PointStore,
  object: number,
  material: number,
  localX: number,
  localY: number,
  localZ: number,
): number {
  if (store.count === store.object.length) grow(store);
  const id = store.count++;
  store.object[id] = object;
  store.alive[id] = 1;
  store.material[id] = material;
  store.localX[id] = localX;
  store.localY[id] = localY;
  store.localZ[id] = localZ;
  return id;
}
