// Moments — picks out the stretches of a battle worth seeing again: bursts of the same kind of event close together in time.

/**
 * kinds: {name: {min, gap, per}} — a moment is `min` or more events no further than `gap` seconds apart, worth `per` points each.
 * now(): the battle's clock.
 */
export class Moments {
  constructor(kinds, now) { this.kinds = kinds; this.now = now; this.list = []; this._open = {}; }
  /** an event of kind `type` happened at (x, z) */
  mark(type, x, z) {
    const M = this.kinds[type], t = this.now(); let o = this._open[type];
    if (!o || t - o.last > M.gap) { this._close(type); o = this._open[type] = { type, t, last: t, n: 0, x: 0, z: 0 }; }
    o.n++; o.last = t; o.x += x; o.z += z;
  }
  /** a moment that needs no counting (a boss falls) */
  add(m) { this.list.push(m); }
  _close(type) { const o = this._open[type], M = this.kinds[type]; this._open[type] = null; if (o && o.n >= M.min) this.list.push({ type, t: o.t, n: o.n, score: o.n * M.per, x: o.x / o.n, z: o.z / o.n }); }
  /** the best moments in the order they happened. Close ones are one moment, and a kind that has already been shown counts for less each time */
  highlights(max = 8, round = (m) => m) {
    for (const k in this.kinds) this._close(k); const out = [];
    const left = new Set(this.list), shown = {};
    while (out.length < max && left.size) {
      let best = null, bs = -1; for (const m of left) { const s = m.score / (1 + 0.5 * (shown[m.type] || 0)); if (s > bs) { bs = s; best = m; } }
      left.delete(best); if (out.some((o) => Math.abs(o.t - best.t) < 6)) continue; out.push(best); shown[best.type] = (shown[best.type] || 0) + 1;
    }
    return out.sort((a, b) => a.t - b.t).map(round);
  }
}
