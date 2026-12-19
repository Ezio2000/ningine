import { meeting } from '../elements/reactions.js';

const EPS = 1e-4, DEPTH = 4, TEMPER = 0.5;
const top = (o) => { let b = null, v = EPS; for (const e in o) if (o[e] > v) { v = o[e]; b = e; } return b; };

// The only constructors of a portion are a declared source, a withdrawal, a split and
// the products of a meeting. A portion is consumed before any callbacks can re-enter.
const mint = Symbol();
class Portion {
  #units;
  constructor(key, el, units) {
    if (key !== mint || !Number.isFinite(units) || units < 0) throw new TypeError('Invalid portion');
    this.el = el; this.#units = units; Object.freeze(this);
  }
  get units() { return this.#units; }
  static spend(part) { part.#units = 0; }
  split(limit) {
    const amount = Math.min(this.#units, limit);
    const part = new Portion(mint, this.el, amount);
    this.#units -= amount; return part;
  }
}

export const isPortion = (p) => p instanceof Portion;

export class Source {
  constructor(name, el, units) {
    if (!name || !el || !Number.isFinite(units) || units <= 0) throw new TypeError('Expected a named element source and positive output');
    this.name = name; this.el = el; this.units = units; Object.freeze(this);
  }
  produce(scale = 1) { return new Portion(mint, this.el, this.units * scale); }
}

// Readers (HUD, replay and combat) see live balances but cannot credit either layer.
const deny = () => false;
const readOnly = { set: deny, deleteProperty: deny, defineProperty: deny, setPrototypeOf: deny, preventExtensions: deny };

export class Vessel {
  #out = Object.create(null);
  #in = Object.create(null);
  #surface = new Proxy(this.#out, readOnly);
  #store = new Proxy(this.#in, readOnly);
  #events;
  get out() { return this.#surface; }
  get in() { return this.#store; }
  constructor(host, material) { this.host = host; this.m = material; this.level = 1; this._turned = null; }
  /** how much of `el` clings to its surface / lies inside it */
  on(el) { return this.#out[el] || 0; }
  inside(el) { return this.#in[el] || 0; }
  /** the element there is most of on the surface, and inside (null: none) */
  get wears() { return top(this.#out); }
  get keeps() { return top(this.#in); }
  get bare() { return !top(this.#out); }
  /** what a thing that has become an element keeps inside besides its own, if it is enough to tell (null: nothing) */
  get temper() { const own = this.m.own; if (!own) return null; let b = null, v = TEMPER; for (const e in this.#in) if (e !== own && this.#in[e] >= v) { v = this.#in[e]; b = e; } return b; }
  get empty() { return !top(this.#out) && !top(this.#in); }
  /** everything it carries, as one number (for a state hash) */
  get sum() { let s = 0; for (const e in this.#out) s += this.#out[e]; for (const e in this.#in) s += this.#in[e]; return s; }
  /** how far `el` is toward turning it, 0..1 (0 if that element makes nothing of it) */
  progress(el) { const t = this.m.turn(el); return t ? Math.min(1, (this.#in[el] || 0) / t.at) : 0; }
  /** the turn that is furthest along → {turn, k}, or null while nothing that could turn it is inside */
  get brewing() { let best = null, k = 0; for (const t of this.m.turns) { const v = (this.#in[t.el] || 0) / t.at; if (v > k) { k = v; best = t; } } return best ? { turn: best, k: Math.min(1, k) } : null; }

  get wet() { return this.on('ice') <= 0.05 && Math.max(this.m.wet, this.on('water'), this.on('steam')) > 0.15; }
  conducts(el) { return this.wet ? this.m.conduct(el) : 0; }
  offer(el) { return Math.min(this.m.give(el), Math.max(0, this.on(el) - this.m.reserve(el))); }
  accepts(el, units) { return units > EPS && units >= this.m.proof && this.m.takes(el); }

  /** All arrivals pass the same material test, including a source's own production. */
  take(portion, context) {
    if (!isPortion(portion)) throw new TypeError('Expected an element portion');
    const { el, units } = portion;
    if (!this.accepts(el, units)) return 0;
    Portion.spend(portion);
    const received = units * this.m.intake(el);
    this.#receive(el, received, context);
    return received;
  }
  #receive(el, units, context) {
    this.#lay(el, units, 0);
    this.#finish(context);
    this.host.onReceive?.(el, units, context);
  }
  #finish(context) {
    const events = this.#events;
    this.#events = null;
    if (events) for (const [rx, data] of events) {
      if (context?.at?.products && this.product) context.at.products.push(() => this.product(this.host, rx, data, context));
      else this.product?.(this.host, rx, data, context);
      this.host.onReact?.(rx, data, this, context);
    }
    this.#settle();
  }
  /** Debit first. Spending the last of a store can change the host immediately. */
  withdraw(el, limit, inside = false) {
    const layer = inside ? this.#in : this.#out, have = layer[el] || 0;
    const part = new Portion(mint, el, Math.min(have, limit));
    if (part.units > 0) {
      layer[el] = have - part.units;
      if (inside) this.#settle();
    }
    return part;
  }
  /** A shot is fixed at launch. An extra element always comes out of the store. */
  discharge() {
    const shot = this.m.shot;
    if (!shot) return [];
    const cargo = [shot.produce()], tp = this.temper;
    if (tp) cargo.push(this.withdraw(tp, TEMPER, true));
    return cargo;
  }
  /** onto the surface: react with what lies there, cling, and let the surplus in */
  #lay(el, u, depth) {
    const M = this.m, out = this.#out;
    const Y = []; u = this.#meet(out, el, u, Y, false);
    if (u > 0) { const on = Math.min(u, Math.max(0, M.hold(el) - (out[el] || 0))); if (on > 0) out[el] = (out[el] || 0) + on; const over = (u - on) * M.pour(el); if (over > EPS && M.store > 0) this.#sink(el, over, depth); }
    if (depth < DEPTH) for (let i = 0; i < Y.length; i += 2) this.#lay(Y[i], Y[i + 1], depth + 1);
  }
  /** into the inside: react with what is kept there, and stay */
  #sink(el, u, depth) {
    const M = this.m, inn = this.#in, Y = []; u = this.#meet(inn, el, u, Y, true);
    if (u > 0) inn[el] = Math.min(M.store, (inn[el] || 0) + u);
    if (depth < DEPTH) for (let i = 0; i < Y.length; i += 2) this.#sink(Y[i], Y[i + 1], depth + 1);
  }
  /** `u` of `el` meets everything in `layer` → what is left of it. What a meeting leaves in place is noted in Y (element, amount, …) and laid down afterwards */
  #meet(layer, el, u, Y, inside) {
    const M = this.m;
    for (const y in layer) {
      const have = layer[y]; if (!(have > EPS) || y === el) continue; if (!(u > 0)) break; const R = meeting(el, y); if (!R) continue; let amount, product = R.product || null;
      if (R.together) {
        amount = Math.min(have, u);  // coexisting elements notify the host without consuming either
      } else if (R.turns) {
        if (R.a === el) { layer[y] = 0; u += have; amount = have; }          // what lay there becomes what has come
        else if (R.both) { Y.push(y, u); amount = u; u = 0; }                // what has come becomes what lay there
        else continue;
      } else {
        if ((R.moves || R.fixes) && (inside || R.a !== el)) continue;        // wind and stone act as they arrive, and only on what lies open to them
        const mine = R.a === el, A = mine ? u : have, B = mine ? have : u, n = Math.min(A, B / R.per), ub = n * R.per;
        if (mine) { u -= n; layer[y] = have - ub; } else { layer[y] = have - n; u -= ub; }
        if (layer[y] < EPS) layer[y] = 0; if (u < EPS) u = 0;
        if (R.leaves) { if (M.takes(R.leaves)) Y.push(R.leaves, ub); else product = R.leaves; }   // it stays if this matter can carry it; else it is the world's
        amount = ub;
      }
      // A seed holds the flora used up in bloom. A blast is damage alone.
      const carried = product === 'seed' ? R.a : R.moves || R.fixes ? y : R.leaves;
      const cargo = product && carried ? new Portion(mint, carried, amount) : null;
      (this.#events ??= []).push([R.rx, { el, with: y, amount, product, inside, cargo }]);
    }
    return u;
  }
  /** has what is inside made it something else? */
  #settle() {
    const M = this.m, h = this.host, inn = this.#in;
    if (M.own) {
      const v = inn[M.own] || 0;
      if (v <= EPS && M.spent !== null) { inn[M.own] = 0; if (h.onSpent) h.onSpent(this); return; }
      let lv = 1; for (const s of M.steps) if (v >= s) lv++; if (lv !== this.level) { const was = this.level; this.level = lv; if (h.onStep) h.onStep(lv, was, this); }
    }
    for (const t of M.turns) if (t !== this._turned && (inn[t.el] || 0) >= t.at) { this._turned = t; if (h.onTurn) h.onTurn(t, this); return; }   // told once: a host that stays what it was (it burnt down, say) is not told again
  }
  /**
   * It is made of something else from now on (the host calls this when it turns, or falls back). What it carries stays:
   * what clung to the surface of the new thing's own element joins the store, and the new material is asked at once whether that is enough to turn again.
   */
  become(material) {
    const was = this.m; this.m = material; this.level = 1; this._turned = null; const own = material.own;
    if (own && this.#out[own] > 0) { this.#in[own] = this.inside(own) + this.on(own); this.#out[own] = 0; }
    for (const e in this.#in) this.#in[e] = material.takes(e) ? Math.min(this.#in[e], material.store) : 0;
    for (const e in this.#out) this.#out[e] = material.takes(e) ? Math.min(this.#out[e], material.hold(e)) : 0;
    if (was !== material) this.#settle(); return this;
  }
  /** Decay and seepage spend the surface balance. Fuel, if declared, arrives like any other input. */
  update(dt) {
    if (!(dt > 0)) return;
    const fuel = this.m.fuel;
    if (fuel && this.on(fuel.el) > EPS) this.take(fuel.produce(dt));
    const M = this.m, out = this.#out, inn = this.#in; let moved = false;
    for (const el in out) {
      if (!(out[el] > 0)) continue;
      const left = Math.max(0, out[el] - M.fade(el) * dt);
      const q = M.store > 0 ? Math.min(left, M.seep(el) * dt) : 0;
      out[el] = left - q > EPS ? left - q : 0;
      if (q > 0) { this.#sink(el, q, 0); moved = true; }
    }
    for (const el in inn) { const v = inn[el]; if (!(v > 0)) continue; const l = M.leak(el); if (l > 0) { inn[el] = v - l * dt > EPS ? v - l * dt : 0; if (el === M.own) moved = true; } }
    if (moved) this.#finish();
  }
  /** nothing clings to it and nothing is inside (the material stays) */
  clear() {
    for (const el in this.#out) delete this.#out[el];
    for (const el in this.#in) delete this.#in[el];
    this.level = 1; this._turned = null;
  }
  /**
   * What would `units` of `el` do to it now? Nothing is changed. → {took, turn, spent, level, reacts, temper}
   * turn: the first threshold it would cross ({el, at, to}); spent: it would fall back; level: where its steps would stand; reacts: the meetings on the way;
   * temper: what it would then keep besides its own element (if it stays what it is)
   */
  foresee(el, units) {
    const rec = { took: 0, turn: null, spent: false, level: this.level, reacts: [], temper: null };
    const v = new Vessel({ onTurn: (t) => { if (!rec.turn && !rec.spent) rec.turn = t; }, onSpent: () => { if (!rec.turn) rec.spent = true; }, onStep: (lv) => { rec.level = lv; }, onReact: (rx) => { rec.reacts.push(rx); } }, this.m);
    Object.assign(v.#out, this.#out); Object.assign(v.#in, this.#in); v.level = this.level;
    if (v.accepts(el, units)) { rec.took = units * v.m.intake(el); v.#receive(el, rec.took); }
    if (!rec.turn && !rec.spent) rec.temper = v.temper;
    return rec;
  }
}
