// Land — the ground as an elemental body. It is a grid of squares, and a square is a vessel like anything else: it is made of something (turf, bare soil, rock, a river, melt, ice), what
// lands on it clings to it, meets what is there, fades, and is handed on to whatever touches it — whoever stands on it, and the squares beside it. That is all there is to a grass fire:
// turf is made of what is green, fire that gets onto it eats that and is the more for it (burning, as on a beam), and hands itself on to the next square, further downwind. Nothing here
// says "fire spreads"; nothing here knows fire. A charge runs through connected water, a puddle evens out, frost closes over a river the same way.
//
// What only the ground does, being the one thing that is everywhere:
//   - it is one node of the exchange for what is let go of over it (it lays that out over its squares), and a field for contact (evolve/exchange.js)
//   - where a liquid lies it bears no one — unless its matter says that what lies on it makes it firm (material.bears): then it is footing like any other, for what walks, rolls and
//     falls, until that is gone. And what is icy is slick
//   - it can be another ground than it was: a tide comes in over it or goes out, a piece of it falls away. Whoever moves the world says so (`survey`), and every square that is something else now
//     becomes that — what lay on it lies on it still
//   - what happens to many squares at once is one thing that happens: their meetings are told together, a few metres of ground at a time (what each of them leaves goes back into the
//     world there and then, like any other)
// A square that carries nothing but what it is made of costs nothing: only those that carry something are gone through (`live`).
// It draws nothing: what a square looks like is read off it by whoever draws (x, y, z, over, vessel, solid).
import { Vessel, carries } from './vessel.js';
import { share } from './exchange.js';

const NOWHERE = -1e9, TOLD = 4;

/** a square of ground: a vessel, and a node of the exchange */
export class Square {
  constructor(L, k) { const i = k % L.nx, j = (k / L.nx) | 0; this.L = L; this.k = k; this.i = i; this.j = j; this.x = L.x0 + (i + 0.5) * L.cell; this.z = L.z0 + (j + 0.5) * L.cell; this.y = L.level[k]; this.over = L.kind[k]; this.afloat = L.afloat[k] === 1; this.pos = { x: this.x, y: this.y, z: this.z }; this.reach = L.cell * 0.72; this.beat = 0.05; this.ground = true; this.laid = {}; this.on = false; this._v = null; }
  /** what is on it and in it. (There is one only while there is anything to say: untouched ground is what it is made of) */
  get vessel() { return this._v || (this._v = new Vessel(this, this.L.matter[this.over])); }
  get solid() { return this.L.firm[this.k] === 1; }
  get icy() { const o = this._v ? this._v.out : null; return this.over === 'ice' || (!!o && (o.ice > 0.3 || o.frozen > 0.2)); }
  /** from its rim, and no further up or down than something on it would be */
  distTo(x, y, z) { return Math.max(Math.hypot(x - this.x, z - this.z) - this.reach, Math.abs(y - this.y) - 0.6); }
  take(el, units, src) { const V = this.vessel, got = V.take(el, units); if (got > 0) { const C = this.L.world.chain, by = C && C.of(src, el); if (by) this.laid[el] = by; if (!this.on) { this.on = true; this.L.live.push(this); } } else if (!this.on) this._v = null; return got; }
  onReact(rx, d) { this.L.met(this, rx, d); }
  onSpent(v) { const m = v.m.spent, M = this.L.matter[m]; if (!M) return; this.over = this.L.kind[this.k] = m; const left = v.become(M); if (left.length) this.L.world.aftermath.shed(this, left); this.L.footed(this); }
  /** a river does not well up through what lies on it */
  wells() { return !this.afloat || !this.solid || !!(this.vessel.m.bears && this.vessel.m.bears[this.vessel.m.own] < 0); }
}
carries(Square);

export class Land {
  /**
   * world: {exchange, aftermath, rng, stage?: the engine's (its ground is told where ice bears and where it is slick), chain?}
   * matter: {name: Material} of every sort of ground there is
   * o: {x0, z0, w, d: the rect it covers, cell: how wide a square is, kindAt(x, z) → {over: which matter, y: how high it lies, afloat?: a liquid lies there} or null: no ground there,
   *   slick: how well what is icy holds what is on it, of 1, tell: {froze(square), broke(square), footing()}: a liquid bears there now, or no longer; where one can walk has changed}
   */
  constructor(world, matter, { x0, z0, w, d, cell = 0.8, kindAt, slick = 0.2, tell = {} }) {
    const nx = Math.ceil(w / cell), nz = Math.ceil(d / cell), n = nx * nz; Object.assign(this, { world, matter, x0, z0, w, d, cell, nx, nz, n, slick, tell, kindAt });
    this.kind = new Array(n).fill(null); this.born = new Array(n).fill(null); this.level = new Float32Array(n); this.afloat = new Uint8Array(n); this.firm = new Uint8Array(n); this.squares = new Array(n).fill(null); this.live = []; this.told = new Map(); this.pos = { x: 0, y: 0, z: 0 }; this.everywhere = true; this.dirty = false; this.wait = 0; this.turn = 0;
    for (let k = 0; k < n; k++) { const q = kindAt(x0 + ((k % nx) + 0.5) * cell, z0 + (((k / nx) | 0) + 0.5) * cell); if (!q) continue; this._set(k, q); }
    for (const m in matter) if (matter[m].source) world.exchange.sourceOf(matter[m]); world.exchange.add(this); if (world.stage) this._footing(world.stage);
  }
  _set(k, q) { const M = this.matter[q.over]; if (!M) throw new Error(`land: no matter ${q.over}`); this.kind[k] = this.born[k] = q.over; this.level[k] = q.y; this.afloat[k] = q.afloat ? 1 : 0; this.firm[k] = !q.afloat || M.firm(M.made) || q.over === 'ice' ? 1 : 0; }
  /**
   * The world has moved: a liquid stands higher or lower than it did, a piece of ground is gone. Every square is asked again what it is made of; where the answer is another one than it was the last time — whatever
   * the elements have made of it since — it becomes that. What lay on it stays, as far as it will hold it; the rest goes back into the world. A liquid that comes is as full of what it is as it is anywhere, and
   * takes that away with it again when it goes.
   * before(square, what it will be: a name, or null), after(square, what it was): whoever moved the world may have something to give it → how many have changed
   */
  survey(before = null, after = null) {
    let n = 0; for (let k = 0; k < this.n; k++) {
      const x = this.x0 + ((k % this.nx) + 0.5) * this.cell, z = this.z0 + (((k / this.nx) | 0) + 0.5) * this.cell, a = this.kindAt(x, z), was = this.born[k], now = a ? a.over : null; if (now === was) { if (a && this.level[k] !== a.y) { this.level[k] = a.y; const q = this.squares[k]; if (q) q.y = q.pos.y = a.y; } continue; }
      n++; const q = was === null ? null : this._square(k); if (q && before) before(q, now); if (!a) { this.kind[k] = this.born[k] = null; if (q) { q._v = null; q.laid = {}; } continue; }
      this._set(k, a); const s = this._square(k); s.over = a.over; s.y = s.pos.y = a.y; const V = s._v, M = this.matter[a.over]; if (V) { if (s.afloat && V.m.own) V.in[V.m.own] = V.out[V.m.own] = 0; const left = V.become(M); if (left.length) this.world.aftermath.shed(s, left); if (a.afloat) V.renew(); } s.afloat = !!a.afloat; if (after) after(s, was);
    }
    if (n) this.dirty = true; return n;
  }
  /** where a liquid bears is ground to everything that walks, rolls or is aimed there (the engine's Ground.crusts), and what is icy holds none of it well */
  _footing(st) {
    this._crust = (x, z) => { const k = this.index(x, z); return k >= 0 && this.afloat[k] && this.firm[k] && this.kind[k] !== 'ice' ? this.level[k] : NOWHERE; }; st.ground.crusts.push(this._crust);
    for (const w of st.waters) if (w.frozen) w.holed = (x, z) => { const k = this.index(x, z); return k >= 0 && this.afloat[k] === 1 && !this.firm[k]; };
    st.ground.slick = (x, y, z) => { const k = this.index(x, z); if (k < 0 || Math.abs(this.level[k] - y) > 0.6) return 1; const q = this.squares[k]; return (q ? q.icy : this.kind[k] === 'ice') ? this.slick : 1; };
  }
  index(x, z) { const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? -1 : j * this.nx + i; }
  _square(k) { return this.squares[k] || (this.squares[k] = new Square(this, k)); }
  /** the square at a point (null: no ground there) */
  at(x, z) { const k = this.index(x, z); return k < 0 || this.kind[k] === null ? null : this._square(k); }
  /** what lies on the ground at a point: {element: units} (nothing: the ground is as it was made) */
  lies(x, z) { const k = this.index(x, z), q = k < 0 ? null : this.squares[k]; return q && q._v ? q._v.out : NOTHING; }
  /** fn(square, how far its middle is) for every square whose middle is within r of a point */
  near(x, z, r, fn) {
    const c = this.cell, i0 = Math.max(0, Math.floor((x - r - this.x0) / c)), i1 = Math.min(this.nx - 1, Math.floor((x + r - this.x0) / c)), j0 = Math.max(0, Math.floor((z - r - this.z0) / c)), j1 = Math.min(this.nz - 1, Math.floor((z + r - this.z0) / c));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.nx + i; if (this.kind[k] === null) continue; const d = Math.hypot(this.x0 + (i + 0.5) * c - x, this.z0 + (j + 0.5) * c - z); if (d <= r) fn(this._square(k), d); }
  }
  // ── as a node of the exchange ──
  distTo(x, y, z) { const k = this.index(x, z); return k < 0 || this.kind[k] === null ? 1e9 : y - this.level[k]; }
  /**
   * What is let go of over the ground is laid out over it. A source reaches every square within r, each by how near it is; what somebody held and let go of is one amount, and is
   * shared by the nearest few — as many as it would cover well → what the ground took in all
   */
  take(el, units, src, how, at) {
    if (how === 'release') { let got = 0; const all = []; this.near(at.x, at.z, at.r, (q, d) => { if (Math.abs(q.y - at.y) < at.r + 1) all.push(q, d); }); for (let i = 0; i < all.length; i += 2) got += all[i].take(el, units * share(all[i + 1] / at.r), src); return got; }
    return how === 'spill' ? this.lay(at.x, at.z, Math.min(at.r, 2.2), el, units, src) : 0;
  }
  /** one amount comes down within r of a point, and there is no more of it than that: over as many squares as it covers well, the nearest first → what they took */
  lay(x, z, r, el, units, src = null) {
    const all = []; this.near(x, z, Math.max(r, this.cell * 0.75), (q, d) => all.push([q, d])); if (!all.length || !(units > 0)) return 0; all.sort((a, b) => a[1] - b[1] || a[0].k - b[0].k);
    let left = units; for (let n = Math.min(all.length, Math.max(1, Math.ceil(units / 0.7))), i = 0; i < all.length && n > 0 && left > 1e-4; i++) { const got = all[i][0].take(el, left / n, src); if (got > 0) { left -= got; n--; } } return units - left;
  }
  /** (as a field) something stands on it: a square whose matter lies open — a river, melt — has something to give it just by being that */
  rouse(node) { const p = node.pos, r = (node.reach || 0) + this.cell * 0.72; this.near(p.x, p.z, r, (q) => { if (q.on) return; const m = this.matter[q.over]; if (m.deep || !(m.made && Object.keys(m.made).length) || q.distTo(p.x, p.y, p.z) > (node.reach || 0)) return; q.on = true; this.live.push(q); }); }
  /** (as a field) which of its squares are within `far` of touching something */
  beside(node, far, out) { const p = node.pos, r = (node.reach || 0) + this.cell * 0.72 + far; this.near(p.x, p.z, r, (q) => { if (q !== node) out.push(q); }); }
  // ── what happens on it ──
  /** two elements have met on a square. What that leaves is put back into the world at once; that it happened is told together with whatever happens right beside it */
  met(q, rx, d) {
    this.world.aftermath.react(q, rx, d, false); const key = rx + (d.beat ? '~' : '') + ((q.i / TOLD) | 0) + ',' + ((q.j / TOLD) | 0); let p = this.told.get(key);
    if (!p) this.told.set(key, (p = { rx, d: { el: d.el, with: d.with, amount: 0, product: d.product, beat: !!d.beat, inside: false, vessel: q.vessel }, x: 0, y: 0, z: 0, n: 0, t: d.beat ? 0.5 : 0, laid: {}, on: [] })); if (d.beat && !p.on.includes(q)) p.on.push(q);
    const a = d.amount; p.d.amount += a; p.n += a; p.x += q.x * a; p.y += q.y * a; p.z += q.z * a; for (const el of [d.el, d.with]) if (!p.laid[el] && q.laid[el]) p.laid[el] = q.laid[el];
  }
  _tell(dt) { for (const [k, p] of this.told) if ((p.t -= dt) <= 0) { this.told.delete(k); if (p.n >= this.world.aftermath.least) { p.d.amount = Math.min(p.n, 3); const e = this.world.aftermath.happen({ pos: { x: p.x / p.n, y: p.y / p.n, z: p.z / p.n }, reach: Math.min(1.6, this.cell * 0.6 * Math.sqrt(p.n + 1)), height: 0.3, ground: true, kin: this, laid: p.laid }, p.rx, p.d); if (e) for (const q of p.on) q.laid[p.d.el] = e; } } }
  /** does the liquid here bear now, or has it stopped? */
  footed(q) {
    if (!q.afloat) return; const v = q.vessel, now = q.over === 'ice' || v.m.firm(v.out) ? 1 : 0; if (this.firm[q.k] === now) return; this.firm[q.k] = now; this.dirty = true;
    if (now) { if (this.tell.froze) this.tell.froze(q); } else { const st = this.world.stage; if (st) for (const b of st.physics.bodies) if (b.invMass > 0 && b.sleeping && Math.hypot(b.pos.x - q.x, b.pos.z - q.z) < 3) b.wake(); if (this.tell.broke) this.tell.broke(q); }
  }
  update(dt) {
    const L = this.live, S = 3; this.turn = (this.turn + 1) % S;   // (each square every third step, three steps at a time: nothing on the ground is in that much of a hurry)
    for (let i = L.length - 1; i >= 0; i--) { const q = L[i]; if (this.kind[q.k] === null) { q.on = false; L[i] = L[L.length - 1]; L.pop(); continue; } if (q.k % S !== this.turn) continue; const v = q.vessel; v.update(dt * S); this.footed(q); if (v.plain && (v.m.own === null ? v.bare && !this._worn(v) : v.full)) { q.on = false; q._v = null; q.laid = {}; L[i] = L[L.length - 1]; L.pop(); } }
    this._tell(dt); if (this.dirty && (this.wait -= dt) <= 0) { this.dirty = false; this.wait = 0.4; if (this.tell.footing) this.tell.footing(); }
  }
  /** has it less in it than it was made with? (then it is not as it was: it has burnt there) */
  _worn(v) { for (const el in v.m.made) if ((v.in[el] || 0) + (v.out[el] || 0) < v.m.made[el] - 1e-3) return true; return false; }
  /** nothing has ever happened here, and nobody asks it any more */
  dispose() { this.live.length = 0; this.world.exchange.remove(this); const st = this.world.stage; if (!st) return; const i = st.ground.crusts.indexOf(this._crust); if (i >= 0) st.ground.crusts.splice(i, 1); st.ground.slick = null; for (const w of st.waters) w.holed = null; }
  /** everything the ground carries, as one number (for a state hash) */
  get sum() { let s = 0; for (const q of this.live) s += q.vessel.sum; return s; }
}
const NOTHING = Object.freeze({});
