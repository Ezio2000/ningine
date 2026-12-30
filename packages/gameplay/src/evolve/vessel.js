// Vessels — anything in the world that elements can gather on and in: a patch of ground, a block of stone, a bridge, a seat waiting for its element,
// a creature. A vessel has a surface and an inside, and a material that says how the two behave. One road leads through it — the same for all:
//
//   量变   an element arrives and clings to the surface, more of it each time, up to what the material holds
//   反应   where it meets another element it reacts (elements/reactions.js: meeting) — the two use each other up, one becomes the other,
//          one throws the other wider, or binds it. What a meeting leaves is an element again: it stays here and meets what else lies here,
//          or — if this matter cannot carry it — it is handed to the host to put back into the world (so is a seed, a blast, a scatter, a crystal)
//   渗透   what the surface cannot hold goes inside, if the material lets it; what lies on the surface keeps sinking in
//   质变   enough of one element inside, and the thing is something else (material.turns); a thing that has become an element lives on its store
//          of it, grows by it (steps) and falls back when it is gone (spent). What it has no room for any more as it turns is the world's (become)
//
// A vessel makes nothing. What is on it and in it came from somewhere — it arrived (take), or the thing was made of it (material.made; every unit
// that ever came into a world that way is counted in Vessel.born, as every unit a source made is counted against the source) — and it
// leaves only by fading, by a meeting, or by being handed on: `offers` says what it passes to what it touches, `lift` takes that (or any set
// amount) off the surface to be given elsewhere, `back` returns what was not taken; `draw` takes a set amount out of the inside; `drain` takes
// everything, when the thing itself is no more.
//
// The host is whatever the vessel belongs to. It is told, and decides what that means in its world — all optional:
//   onReact(rx, {el, with, amount, product, used, inside, vessel})   two elements met on it (inside: in its heart rather than on its surface;
//                                      vessel: this one — a host may wear more than one, flesh and a ward over it, and what is taken of a meeting is taken where it happened).
//                                      product: what they left that does not stay here — an element, or 'seed' | 'blast' | 'scatter' | 'crystal'
//                                      (a scatter or a crystal is of the element `with`, and `amount` of it).
//                                      used: {element: units} that went into it — a host for whom it comes to nothing after all can put them back (back)
//                                      With `beat: true` it is no meeting but a pair that lies together here and wears (lightning in water, fire
//                                      in what is green): told each time `amount` more of it has gone — on anything, by the same measure (a host that is only a small
//                                      part of something, and adds such things up with its neighbours, can ask to hear of less: `beat`)
//   onTurn({el, at, to}, vessel)       enough has gathered: become `to` (and give the vessel its new material: vessel.become)
//   canTurn(turn, vessel) → bool       a last word on whether it may
//   onSpent(vessel)                    nothing is left of what it was (material.spent says what it falls back to)
//   onStep(level, was, vessel)         it passed one of its material's steps, up or down
import { meeting, SLOW, RUNS } from '../elements/reactions.js';

const EPS = 1e-4, DEPTH = 4;
/** less than this of an element on a surface is a trace: it is not passed on */
const TRACE = 0.15;
/** a pair that lies together and wears is told to the host each time it has worn this much of each other on the thing: one beat of that reaction */
const BEAT = 0.4;
/** what a thing conducts runs on out of it by at least this much a round, however closely its matter holds what clings to it (a ward passes nothing on; a wet one is live all the same) */
const RUN = 0.5;
const top = (o) => { let b = null, v = EPS; for (const e in o) if (o[e] > v) { v = o[e]; b = e; } return b; };

export class Vessel {
  /** every unit of an element that things were made of from the first (material.made, fill): with what the sources made, all there ever was */
  static born = 0;
  constructor(host, material) {
    this.host = host; this.m = material; this.out = {}; this.in = {}; this.level = 1; this._turned = null; this._gone = false;
    const lies = material.deep ? this.in : this.out; for (const e in material.made) { lies[e] = material.made[e]; Vessel.born += material.made[e]; }   // (in the heart of it — or open, if it has none)
  }
  /** it is as full of what it is made of as if it had only just been made */
  renew() { const l = this.m.deep ? this.in : this.out; for (const e in this.m.made) { const u = this.m.made[e] - (l[e] || 0); if (u > 0) { l[e] = this.m.made[e]; Vessel.born += u; } } return this; }
  /** how much of `el` clings to its surface / lies inside it */
  on(el) { return this.out[el] || 0; }
  inside(el) { return this.in[el] || 0; }
  /** the element there is most of on the surface, and inside (null: none) */
  get wears() { return top(this.out); }
  get keeps() { return top(this.in); }
  get bare() { return !top(this.out); }
  get empty() { return !top(this.out) && !top(this.in); }
  /** has it as much of its own element as it can have? */
  get full() { const M = this.m, el = M.own; return el !== null && this.on(el) + this.inside(el) >= (M.store(el) || M.hold(el)) - EPS; }
  /** does nothing lie on it but what it is? */
  get plain() { for (const e in this.out) if (e !== this.m.own && this.out[e] > EPS) return false; return true; }
  /** everything it carries, as one number (for a state hash) */
  get sum() { let s = 0; for (const e in this.out) s += this.out[e]; for (const e in this.in) s += this.in[e]; return s; }
  /** how far `el` is toward turning it, 0..1 (0 if that element makes nothing of it) */
  progress(el) { const t = this.m.turn(el); return t ? Math.min(1, (this.in[el] || 0) / t.at) : 0; }
  /** the turn that is furthest along → {turn, k}, or null while nothing that could turn it is inside */
  get brewing() { let best = null, k = 0; for (const t of this.m.turns) { const v = (this.in[t.el] || 0) / t.at; if (v > k) { k = v; best = t; } } return best ? { turn: best, k: Math.min(1, k) } : null; }

  /**
   * `units` of `el` reach it. → what it took (0: it is proof against that little, or takes none of that — or it is full of it already, being made to be that and
   * nothing else, and there is nothing on it for more to meet). However it came — a splash, rain, a river: an amount that arrives at once and is less than its
   * matter is proof against does not touch it
   */
  take(el, units) {
    const M = this.m; if (!(units > 0) || !M.takes(el) || units < M.proof || (el === M.own && this.full && this.plain)) return 0;
    this._lay(el, units, 0, null); this._settle(); return units;
  }
  /** put `units` of `el` straight inside, as if it had always been there (a thing that starts out already turned: how a world is set up, not something that happens in it) */
  fill(el, units) { const u = Math.min(this.m.store(el) || units, units); Vessel.born += Math.max(0, u - (this.in[el] || 0)); this.in[el] = u; return this; }
  /** `units` of `el` go straight inside, and there meet what is kept (what one thing has kept is poured into another) */
  soak(el, units) { if (units > 0) { Vessel.born += units; this._sink(el, units, 0); this._settle(); } return this; }
  /** the same for its surface: `units` of `el` lie on it as if they always had (a thing that comes into the world wearing a coat of an element — a ward) */
  coat(el, units) { Vessel.born += Math.max(0, units - (this.out[el] || 0)); this.out[el] = units; return this; }
  // ── handing on: what leaves it for something else is gone from it ──
  /**
   * what it lets go of, this round, to whatever touches it: push [el, units, …] — of each element on its surface, what its material passes, and never
   * more than is there. had: {el: units} it was handed earlier in this round (exchange.step) — that much it does not pass on until the next
   */
  offers(O, had = null) {
    const o = this.out, M = this.m; for (const el in o) { const v = o[el] - ((had && had[el]) || 0); if (v > TRACE && o[el] >= M.brim(el)) { const u = Math.min(this._gives(el), v); if (u > 0) O.push(el, u); } }
    for (const el in RUNS) if (!(o[el] > TRACE) && this.in[el] > 0 && this.conducts(el) > 0) O.push(el, Math.min(this._gives(el), this.in[el]));   // what it conducts gets out of its inside as well: water on a thing is the way out for the charge in it
  }
  /** how much of `el` it hands on a round: what its matter passes — but what it conducts runs on whatever its matter keeps to itself, so never less than RUN of that */
  _gives(el) { const p = this.m.pass(el); return p < RUN && this.conducts(el) > 0 ? RUN : p; }
  /**
   * how far beyond itself (metres) it carries `el` to the next thing that carries it too: as far as its matter conducts — while something that element
   * runs through lies on it, or it is made of that and still has it (lightning and anything wet: a puddle, a soaked beam, a drenched creature, a river). 0: it does not
   */
  conducts(el) { const far = this.m.conduct(el), via = far > 0 ? RUNS[el] : null; if (via) for (let i = 0; i < via.length; i++) if (this.out[via[i]] > TRACE || (this.m.made[via[i]] > 0 && this.in[via[i]] > TRACE)) return far; return 0; }
  /** take up to `units` of `el` off its surface, to be given elsewhere → what came off. (What it conducts, and has none of on its surface, comes out of its inside) */
  lift(el, units) { const o = this.out, v = o[el] || 0, u = Math.min(v, units); if (!(u > 0)) return this.in[el] > 0 && this.conducts(el) > 0 ? this.draw(el, units) : 0; o[el] = v - u > EPS ? v - u : 0; return u; }
  /** what was lifted and not taken after all — or came to nothing — is back where it lay, on its surface or inside (it does not arrive anew: it never left) */
  back(el, units, inside = false) { const l = inside ? this.in : this.out; if (units > 0) l[el] = (l[el] || 0) + units; }
  /** take up to `units` of `el` out of its inside, to be given elsewhere → what came out. (If that was the last of what it lives on, it falls back) */
  draw(el, units) { const i = this.in, v = i[el] || 0, u = Math.min(v, units); if (!(u > 0)) return 0; i[el] = v - u > EPS ? v - u : 0; if (el === this.m.own) this._settle(); return u; }
  /**
   * onto the surface: react with what lies there, cling, and let the surplus in. Its own element meets what lies there like any other, and what is left
   * of it goes to the heart of the thing. up: it has just come out of the inside, which has no room for it, and does not go back in.
   * (Y: what the meetings left to lie here — element, amount, the meeting it came of)
   */
  _lay(el, u, depth, of, up = false) {
    const M = this.m, out = this.out, Y = []; if (up && !(M.takes(el) && M.hold(el) > 0)) return; u = this._meet(out, el, u, Y, false, of);
    if (u > 0 && el === M.own && !up) this._sink(el, u, depth, of);
    else if (u > 0) { const on = Math.min(u, Math.max(0, M.hold(el) - (out[el] || 0))); if (on > 0) out[el] = (out[el] || 0) + on; const over = up ? 0 : (u - on) * M.pour(el); if (over > EPS && M.deep) this._sink(el, over, depth, of); }
    if (depth < DEPTH) for (let i = 0; i < Y.length; i += 3) this._lay(Y[i], Y[i + 1], depth + 1, Y[i + 2]);
  }
  /** into the inside: react with what is kept there, and stay — or, if the inside has no room at all for this element, come straight back out */
  _sink(el, u, depth, of) {
    const M = this.m, inn = this.in, Y = []; u = this._meet(inn, el, u, Y, true, of);
    if (u > 0) { const room = M.store(el); if (room > 0) inn[el] = Math.min(room, (inn[el] || 0) + u); else this._lay(el, u, depth, of, true); }
    for (let i = 0; i < Y.length; i += 3) { if (!(M.store(Y[i]) > 0)) this._lay(Y[i], Y[i + 1], depth, Y[i + 2], true); else if (depth < DEPTH) this._sink(Y[i], Y[i + 1], depth + 1, Y[i + 2]); }
  }
  /**
   * `u` of `el` meets everything in `layer` → what is left of it. What a meeting leaves in place is noted in Y (element, amount, meeting) and laid
   * down afterwards. of: the meeting `el` was itself left by, if it was — it does not meet again what it has just come of (meltwater does not freeze
   * straight back onto the ice the fire has not got to yet; it does meet what is left of the fire)
   */
  _meet(layer, el, u, Y, inside, of) {
    const h = this.host, M = this.m;
    for (const y in layer) { const R = layer[y] > EPS && y !== el ? meeting(el, y) : null; if (R && R.each === 0 && R[R.on] === el && !(of && (y === of.a || y === of.b))) { const amount = u; u = 0; if (h.onReact) h.onReact(R.rx, { el, with: y, amount, product: null, inside, vessel: this }, this); return u; } }   // what it only sets off comes first: lightning that finds something quickened is spent on that
    for (const y in layer) {
      const have = layer[y]; if (!(have > EPS) || y === el) continue; if (!(u > 0)) break; if (of && (y === of.b || (of.each !== undefined && y === of.a))) continue;
      const R = meeting(el, y), u0 = u; if (!R || R.slow || (R.on && R[R.on] !== el) || (R.open && inside)) continue; let amount, product = R.product || null;   // (a slow pair only lies together: update wears it. What only `a` does as it comes, `b` does not; and what needs `b` to lie open does not get inside)
      if (R.each !== undefined) {                                            // whichever arrives is used up, and takes its measure of the other with it
        const used = Math.min(have, u * R.each), left = R.leaves ? Math.min(used * (R.gain ?? 1) + (R.plus || 0), u + used) : 0;
        layer[y] = have - used > EPS ? have - used : 0; amount = R.leaves ? left : u; u = 0;
        if (left > EPS) { if (M.carries(R.leaves, inside)) Y.push(R.leaves, left, R); else product = R.leaves; }
      } else {
        const mine = R.a === el, A = mine ? u : have, B = mine ? have : u, n = Math.min(A, B / R.per), ub = n * R.per;
        if (mine) { u -= n; layer[y] = have - ub; } else { layer[y] = have - n; u -= ub; }
        if (layer[y] < EPS) layer[y] = 0; if (u < EPS) u = 0;
        if (R.leaves) { const left = R.of === 'a' ? n : ub; if (M.carries(R.leaves, inside)) Y.push(R.leaves, left, R); else product = R.leaves; amount = left; }   // it stays if this matter can carry it; else it is the world's
        else amount = ub;
      }
      if (h.onReact) h.onReact(R.rx, { el, with: y, amount, product, used: { [el]: u0 - u, [y]: have - layer[y] }, inside, vessel: this }, this);
    }
    return u;
  }
  /** has what is inside made it something else? */
  _settle() {
    const M = this.m, h = this.host, inn = this.in;
    if (M.own) {
      const v = inn[M.own] || 0;
      if (v <= EPS && M.spent !== null) { inn[M.own] = 0; if (!this._gone) { this._gone = true; if (h.onSpent) h.onSpent(this); } return; }   // told once: a host that is simply no more (a beam burnt to ash) is not told again
      this._gone = false;
      let lv = 1; for (const s of M.steps) if (v >= s) lv++; if (lv !== this.level) { const was = this.level; this.level = lv; if (h.onStep) h.onStep(lv, was, this); }
    }
    for (const t of M.turns) if (t !== this._turned && (inn[t.el] || 0) >= t.at && (!h.canTurn || h.canTurn(t, this))) { this._turned = t; if (h.onTurn) h.onTurn(t, this); return; }   // told once: a host that stays what it was (it burnt down, say) is not told again
  }
  /**
   * It is made of something else from now on (the host calls this when it turns, or falls back). What it carries stays:
   * what clung to the surface of the new thing's own element joins the store, and the new material is asked at once whether that is enough to turn again.
   * → what there is no room for in it any more: [el, units, …], for whoever puts it back into the world (but not what turned it: the new thing is made of that)
   */
  become(material) {
    const was = this.m, by = this._turned && this._turned.el, left = []; this.m = material; this.level = 1; this._turned = null; this._gone = false; const own = material.own;
    if (own && this.out[own] > 0) { this.in[own] = (this.in[own] || 0) + this.out[own]; this.out[own] = 0; }
    for (const e in this.in) { const over = this.in[e] - material.store(e); if (over > EPS) { this.in[e] -= over; if (e !== by) left.push(e, over); } }
    if (was !== material) this._settle(); return left;
  }
  /** time passes: the surface fades and sinks in; the inside leaks */
  update(dt) {
    const M = this.m, h = this.host, out = this.out, inn = this.in; let moved = false;
    for (const el in out) { const v = out[el]; if (v > 0) { const w = v - M.fade(el) * dt; out[el] = w > EPS ? w : 0; } }
    if (M.deep) for (const el in out) { const v = out[el], s = v > EPS ? M.seep(el) : 0; if (s > 0) { const q = Math.min(v, s * dt); out[el] = v - q > EPS ? v - q : 0; this._sink(el, q, 0); moved = true; } }
    // what lies together and wears: on the surface, inside — and across the two, what lies on the thing and what lies in it (flame on timber, rain on something charged)
    // (and each beat of it is told to the host, like a meeting: what a charge in the wet or a fire in the green does round the thing is the world's to say, wherever the two lie)
    for (let i = 0; i < SLOW.length; i++) {
      const R = SLOW[i], q = dt * (M.wear[R.rx] ?? 1), open = this._wear(out, out, R, q, M.hold(R.a)) + this._wear(out, inn, R, q, M.hold(R.a)) + this._wear(inn, out, R, q, M.store(R.a)), n = open + this._wear(inn, inn, R, q, M.store(R.a));
      if (!(n > 0)) continue; moved = true; const W = this._worn || (this._worn = {}), w = (W[R.rx] = (W[R.rx] || 0) + n);
      if (w >= (h.beat ?? BEAT)) { W[R.rx] = 0; if (h.onReact) h.onReact(R.rx, { el: R.a, with: R.b, amount: w, product: null, inside: !(open > 0), beat: true, vessel: this }, this); }
    }
    for (const el in inn) { const v = inn[el]; if (!(v > 0)) continue; const l = M.leak(el); if (l > 0) { inn[el] = v - l * dt > EPS ? v - l * dt : 0; if (el === M.own) moved = true; } }
    if (moved) this._settle();
  }
  /** `a` in one layer and `b` in another (or the same) lie together and wear: so much a second (dt: as fast as time goes for that pair in this matter) of both — or, if `b` turns, of `b`, and `a` is the more for it (as far as there is room: `cap`) → how much went */
  _wear(la, lb, R, dt, cap) {
    const a = la[R.a], b = lb[R.b]; if (!(a > EPS) || !(b > EPS)) return 0;
    if (R.turns) { const n = Math.min(b, R.slow * dt); lb[R.b] = b - n > EPS ? b - n : 0; la[R.a] = Math.max(a, Math.min(cap, a + n)); return n; }
    const n = Math.min(a, b, R.slow * dt); la[R.a] = a - n > EPS ? a - n : 0; lb[R.b] = b - n > EPS ? b - n : 0; return n;
  }
  /** the thing is no more: everything on it and in it, out of it → [el, units, …], for whoever puts it back into the world */
  drain() { const all = []; for (const l of [this.out, this.in]) for (const el in l) if (l[el] > EPS) all.push(el, l[el]); this.clear(); return all; }
  /** nothing clings to it and nothing is inside (the material stays) */
  clear() { this.out = {}; this.in = {}; this.level = 1; this._turned = null; this._worn = null; }
  /**
   * What would `units` of `el` do to it now? Nothing is changed. → {took, turn, spent, level, reacts}
   * turn: the first threshold it would cross ({el, at, to}); spent: it would fall back; level: where its steps would stand; reacts: the meetings on the way
   */
  foresee(el, units) {
    const rec = { took: 0, turn: null, spent: false, level: this.level, reacts: [] }, real = this.host;
    const v = new Vessel({ onTurn: (t) => { if (!rec.turn && !rec.spent) rec.turn = t; }, onSpent: () => { if (!rec.turn) rec.spent = true; }, onStep: (lv) => { rec.level = lv; }, onReact: (rx) => { rec.reacts.push(rx); }, canTurn: real && real.canTurn ? (t) => real.canTurn(t, this) : null }, this.m);
    for (const e in this.m.made) Vessel.born -= this.m.made[e];   // (only looked at: nothing has come into the world)
    v.out = { ...this.out }; v.in = { ...this.in }; v.level = this.level; rec.took = v.take(el, units); return rec;
  }
}

/**
 * What a thing with a `vessel` is to an exchange, beyond where it stands and what it takes: what it passes on, parts with, takes back and conducts
 * is its vessel's to say — the same for everything. `carries(Class)` gives a class these (any it defines itself, it keeps); an object can spread `carrier`
 */
export const carrier = { offers(O, had) { this.vessel.offers(O, had); }, lift(el, units) { return this.vessel.lift(el, units); }, back(el, units) { this.vessel.back(el, units); }, conducts(el) { return this.vessel.conducts(el); } };
export function carries(Class) { const P = Class.prototype; for (const k in carrier) if (!Object.prototype.hasOwnProperty.call(P, k)) P[k] = carrier[k]; return Class; }
