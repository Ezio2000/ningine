// A hash over the exact bits of a list of numbers (FNV-1a over each float64's two halves): two states hash alike only if they are bit for bit the same.
const _f = new Float64Array(1), _u = new Uint32Array(_f.buffer);
export class StateHash {
  constructor() { this.h = 0x811c9dc5; }
  add(...nums) { let h = this.h; for (const x of nums) { _f[0] = x; h = Math.imul(h ^ _u[0], 0x01000193); h = Math.imul(h ^ _u[1], 0x01000193); } this.h = h; return this; }
  get value() { return this.h >>> 0; }
}
