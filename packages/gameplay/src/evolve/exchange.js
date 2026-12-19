// Geometry belongs to nodes. Acceptance, reaction and the cost of giving belong to their vessels.
import { Source, Vessel, isPortion } from './vessel.js';

export const share = (k) => (k <= 0.4 ? 1 : 1 - 0.75 * Math.min(1, (k - 0.4) / 0.6));
const EPS = 1e-4;

export class Exchange {
  constructor({ period = 0.5, carried = {}, drift = 2.5, product, impulse, run = (_, fn) => fn() } = {}) {
    this.period = period; this.carried = carried; this.drift = drift; this.run = run; this.product = product; this.impulse = impulse;
    this.nodes = []; this.supplies = []; this.wind = { x: 0, z: 0 }; this.t = period;
  }
  add(node, material) {
    if (material) node.vessel = new Vessel(node, material);
    if (!(node.vessel instanceof Vessel)) throw new TypeError('An exchange node needs a vessel');
    node.vessel.product = this.product;
    node._out = false;
    if (!this.nodes.includes(node)) this.nodes.push(node);
    return node;
  }
  remove(node) { node._out = true; this._dirty = true; }
  dist(n, x, y, z) {
    if (n.distTo) return n.distTo(x, y, z);
    const p = n.pos, dx = p.x - x, dy = p.y - y, dz = p.z - z;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (n.reach || 0);
  }
  // Reach can be a wide footprint on a plane. It says nothing about depth.
  base(node) { return node.baseY ?? node.pos.y; }
  lean(el, out = {}) { const k = (this.carried[el] || 0) * this.drift; out.x = this.wind.x * k; out.z = this.wind.z * k; return out; }
  gap(a, b) {
    const da = this.dist(a, b.pos.x, b.pos.y, b.pos.z) - (b.reach || 0);
    if (!b.distTo) return da;
    const db = this.dist(b, a.pos.x, a.pos.y, a.pos.z) - (a.reach || 0);
    return a.distTo ? Math.min(da, db) : db;
  }
  /** One entrance, also for direct hits and weather. Attribution never authorizes production. */
  deliver(node, portion, src, how = 'direct', at) {
    if (node._out) return 0;
    return this.run(src, () => node.vessel.take(portion, { src, how, at }));
  }
  /** A finite release is divided by distance. Only a declared field (e.g. an orb)
   * produces a fresh portion at each exposed location. Both use the same receivers. */
  release(x, y, z, r, input, src, exclude = null) {
    const field = input instanceof Source;
    if (!field && !isPortion(input)) throw new TypeError('Expected a source or an element portion');
    if (!(input.units > EPS)) return 0;
    const budget = field ? input : input.split(input.units);
    const at = { x, y, z, r, products: [] }, targets = [];
    this.impulse?.(budget.el, budget.units, at);
    let weight = 0;
    const include = (node, d) => {
      if (node._out || node === exclude || d > r) return;
      const k = r > 0 ? share(Math.max(0, d) / r) : 1;
      if (!node.vessel.accepts(budget.el, budget.units * k)) return;
      targets.push([node, k]); weight += k;
    };
    for (const node of this.nodes) include(node, this.dist(node, x, y, z));
    // Continuous terrain can supply a new, empty receiver where none existed.
    const site = this.site?.(at, budget.el, budget.units);
    if (site) include(site, 0);
    const scale = budget.units / Math.max(1, weight);
    let count = 0;
    for (const [node, k] of targets) {
      const part = field ? budget.produce(k) : budget.split(scale * k);
      if (this.deliver(node, part, src, 'release', at)) count++;
    }
    // The same gust must not lift its own fallout a second time on a later receiver.
    for (const fn of at.products) this.run(src, fn);
    return count;
  }
  supply(s) {
    if (!(s.source instanceof Source) || !(s.every > 0)) throw new TypeError('Supply needs a source and a period');
    s.t = s.first ?? s.every; this.supplies.push(s); return s;
  }
  step(dt) {
    const N = this.nodes;
    if (this._dirty) { this._dirty = false; for (let i = N.length - 1; i >= 0; i--) if (N[i]._out) N.splice(i, 1); }
    for (let i = 0, len = N.length; i < len; i++) if (!N[i]._out) N[i].vessel.update(dt);
    for (const s of this.supplies) {
      if (s.off) continue; s.t -= dt; if (s.t > 0) continue; s.t += s.every;
      for (let i = 0, len = N.length; i < len; i++) {
        const n = N[i]; if (n._out) continue;
        const k = s.reach ? s.reach(n) : 1;
        if (k > 0) this.deliver(n, s.source.produce(Math.min(1, k)), s.by ?? s.source.name, 'supply');
      }
    }
    this.t -= dt; if (this.t > 0) return; this.t += this.period;
    // Snapshot budgets before any handoff. A recipient cannot relay its new stock in the same round.
    const offers = [], len = N.length;
    for (const a of N) if (!a._out) for (const el in a.vessel.out) {
      const amount = a.vessel.offer(el);
      if (amount > EPS) offers.push([a, el, amount]);
    }
    for (const [a, el, budget] of offers) {
      const v = a.vessel, w = this.lean(el);
      let left = budget;
      for (let j = 0; j < len && left > EPS && !a._out; j++) {
        const b = N[j]; if (a === b || b._out) continue;
        const other = b.vessel, gap = this.gap(a, b);
        if (gap > 0) {
          const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
          const down = Math.max(0, (dx * w.x + dz * w.z) / (Math.hypot(dx, dz) || 1));
          if (gap > down + Math.min(v.conducts(el), other.conducts(el))) continue;
        }
        // Flow down the concentration gradient. Recheck the actual balance after each reaction.
        const u = Math.min(left, v.offer(el), (v.on(el) - other.on(el)) / 2);
        if (!other.accepts(el, u)) continue;
        this.deliver(b, v.withdraw(el, u), a, 'contact', a); left -= u;
      }
      left = Math.min(left, v.offer(el));
      if (!this.site || a._out || left <= EPS) continue;
      const at = { x: a.pos.x + w.x, y: this.base(a), z: a.pos.z + w.z, r: a.reach || 1 };
      const site = this.site(at, el, left);
      if (site?.vessel.accepts(el, left)) this.deliver(site, v.withdraw(el, left), a, 'contact', a);
    }
  }
}
