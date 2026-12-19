// Vessels — anything in the world that elements can gather on and in: a patch of ground, a block of stone, a bridge, a seat waiting for its element.
// A vessel has a surface and an inside, and a material that says how the two behave. One road leads through it:
//
//   量变   an element arrives and clings to the surface, more of it each time, up to what the material holds
//   反应   where it meets another element it reacts (elements/reactions.js: meeting) — the two use each other up, one becomes the other,
//          one throws the other wider, or binds it. What a meeting leaves is an element again: it stays here and meets what else lies here,
//          or — if this matter cannot carry it — it is handed to the host to put back into the world (so is a seed, a blast, a scatter, a crystal)
//   渗透   what the surface cannot hold goes inside, if the material lets it; what lies on the surface keeps sinking in
//   质变   enough of one element inside, and the thing is something else (material.turns); a thing that has become an element lives on its store
//          of it, grows by it (steps) and falls back when it is gone (spent). What else it keeps inside is its temper: it gives that along with its own
//
// The host is whatever the vessel belongs to. It is told, and decides what that means in its world — all optional:
//   onReact(rx, {el, with, amount, product, inside}, vessel)   two elements met on it (inside: in its heart rather than on its surface).
//                                      product: what they left that does not stay here — an element, or 'seed' | 'blast' | 'scatter' | 'crystal'
//                                      (a scatter or a crystal is of the element `with`, and `amount` of it)
//   onTurn({el, at, to}, vessel)       enough has gathered: become `to` (and give the vessel its new material: vessel.become)
//   canTurn(turn, vessel) → bool       a last word on whether it may
//   onSpent(vessel)                    nothing is left of what it was (material.spent says what it falls back to)
//   onStep(level, was, vessel)         it passed one of its material's steps, up or down
import { meeting } from '../elements/reactions.js';

const EPS = 1e-4, DEPTH = 4, TEMPER = 0.5;
const top = (o) => { let b = null, v = EPS; for (const e in o) if (o[e] > v) { v = o[e]; b = e; } return b; };

export class Vessel {
  constructor(host, material) { this.host = host; this.m = material; this.out = {}; this.in = {}; this.level = 1; this._turned = null; }
  /** how much of `el` clings to its surface / lies inside it */
  on(el) { return this.out[el] || 0; }
  inside(el) { return this.in[el] || 0; }
  /** the element there is most of on the surface, and inside (null: none) */
  get wears() { return top(this.out); }
  get keeps() { return top(this.in); }
  get bare() { return !top(this.out); }
  /** what a thing that has become an element keeps inside besides its own, if it is enough to tell (null: nothing) */
  get temper() { const own = this.m.own; if (!own) return null; let b = null, v = TEMPER; for (const e in this.in) if (e !== own && this.in[e] >= v) { v = this.in[e]; b = e; } return b; }
  get empty() { return !top(this.out) && !top(this.in); }
  /** everything it carries, as one number (for a state hash) */
  get sum() { let s = 0; for (const e in this.out) s += this.out[e]; for (const e in this.in) s += this.in[e]; return s; }
  /** how far `el` is toward turning it, 0..1 (0 if that element makes nothing of it) */
  progress(el) { const t = this.m.turn(el); return t ? Math.min(1, (this.in[el] || 0) / t.at) : 0; }
  /** the turn that is furthest along → {turn, k}, or null while nothing that could turn it is inside */
  get brewing() { let best = null, k = 0; for (const t of this.m.turns) { const v = (this.in[t.el] || 0) / t.at; if (v > k) { k = v; best = t; } } return best ? { turn: best, k: Math.min(1, k) } : null; }

  /**
   * `units` of `el` reach it. → what it took (0: it is proof against that little, or takes none of that)
   * sure: no amount is too small (something steady, like weather, rather than a splash)
   */
  take(el, units, sure = false) {
    const M = this.m; if (!(units > 0) || !M.takes(el)) return 0; if (units < M.proof && !sure) return 0;
    this._lay(el, units, 0); this._settle(); return units;
  }
  /** put `units` of `el` straight inside, as if it had always been there (a thing that starts out already turned) */
  fill(el, units) { this.in[el] = Math.min(this.m.store || units, units); return this; }
  /** onto the surface: react with what lies there, cling, and let the surplus in */
  _lay(el, u, depth) {
    const M = this.m, out = this.out; if (el === M.own) { this._sink(el, u, depth); return; }   // its own element goes to the heart of it
    const Y = []; u = this._meet(out, el, u, Y, false);
    if (u > 0) { const on = Math.min(u, Math.max(0, M.hold(el) - (out[el] || 0))); if (on > 0) out[el] = (out[el] || 0) + on; const over = (u - on) * M.pour(el); if (over > EPS && M.store > 0) this._sink(el, over, depth); }
    if (depth < DEPTH) for (let i = 0; i < Y.length; i += 2) this._lay(Y[i], Y[i + 1], depth + 1);
  }
  /** into the inside: react with what is kept there, and stay */
  _sink(el, u, depth) {
    const M = this.m, inn = this.in, Y = []; u = this._meet(inn, el, u, Y, true);
    if (u > 0) inn[el] = Math.min(M.store, (inn[el] || 0) + u);
    if (depth < DEPTH) for (let i = 0; i < Y.length; i += 2) this._sink(Y[i], Y[i + 1], depth + 1);
  }
  /** `u` of `el` meets everything in `layer` → what is left of it. What a meeting leaves in place is noted in Y (element, amount, …) and laid down afterwards */
  _meet(layer, el, u, Y, inside) {
    const h = this.host, M = this.m;
    for (const y in layer) {
      const have = layer[y]; if (!(have > EPS) || y === el) continue; if (!(u > 0)) break; const R = meeting(el, y); if (!R) continue; let amount, product = R.product || null;
      if (R.turns) {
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
      if (h.onReact) h.onReact(R.rx, { el, with: y, amount, product, inside }, this);
    }
    return u;
  }
  /** has what is inside made it something else? */
  _settle() {
    const M = this.m, h = this.host, inn = this.in;
    if (M.own) {
      const v = inn[M.own] || 0;
      if (v <= EPS && M.spent !== null) { inn[M.own] = 0; if (h.onSpent) h.onSpent(this); return; }
      let lv = 1; for (const s of M.steps) if (v >= s) lv++; if (lv !== this.level) { const was = this.level; this.level = lv; if (h.onStep) h.onStep(lv, was, this); }
    }
    for (const t of M.turns) if (t !== this._turned && (inn[t.el] || 0) >= t.at && (!h.canTurn || h.canTurn(t, this))) { this._turned = t; if (h.onTurn) h.onTurn(t, this); return; }   // told once: a host that stays what it was (it burnt down, say) is not told again
  }
  /**
   * It is made of something else from now on (the host calls this when it turns, or falls back). What it carries stays:
   * what clung to the surface of the new thing's own element joins the store, and the new material is asked at once whether that is enough to turn again.
   */
  become(material) {
    const was = this.m; this.m = material; this.level = 1; this._turned = null; const own = material.own;
    if (own && this.out[own] > 0) { this.in[own] = (this.in[own] || 0) + this.out[own]; this.out[own] = 0; }
    for (const e in this.in) if (this.in[e] > material.store) this.in[e] = material.store;
    if (was !== material) this._settle(); return this;
  }
  /** time passes: the surface fades (or feeds), sinks in; the inside leaks */
  update(dt) {
    const M = this.m, out = this.out, inn = this.in; let moved = false;
    for (const el in out) {
      let v = out[el]; if (!(v > 0)) continue; const f = M.fade(el); v = f < 0 ? Math.max(v, Math.min(M.hold(el), v - f * dt)) : v - f * dt;
      if (v > EPS && M.store > 0) { const s = M.seep(el), g = M.feeds(el); if (s > 0) { const q = Math.min(v, s * dt); v -= q; this._sink(el, q, 0); moved = true; } if (g > 0) { this._sink(el, g * dt, 0); moved = true; } }
      out[el] = v > EPS ? v : 0;
    }
    for (const el in inn) { const v = inn[el]; if (!(v > 0)) continue; const l = M.leak(el); if (l > 0) { inn[el] = v - l * dt > EPS ? v - l * dt : 0; if (el === M.own) moved = true; } }
    if (moved) this._settle();
  }
  /** nothing clings to it and nothing is inside (the material stays) */
  clear() { this.out = {}; this.in = {}; this.level = 1; this._turned = null; }
  /**
   * What would `units` of `el` do to it now? Nothing is changed. → {took, turn, spent, level, reacts, temper}
   * turn: the first threshold it would cross ({el, at, to}); spent: it would fall back; level: where its steps would stand; reacts: the meetings on the way;
   * temper: what it would then keep besides its own element (if it stays what it is)
   */
  foresee(el, units) {
    const rec = { took: 0, turn: null, spent: false, level: this.level, reacts: [], temper: null }, real = this.host;
    const v = new Vessel({ onTurn: (t) => { if (!rec.turn && !rec.spent) rec.turn = t; }, onSpent: () => { if (!rec.turn) rec.spent = true; }, onStep: (lv) => { rec.level = lv; }, onReact: (rx) => { rec.reacts.push(rx); }, canTurn: real && real.canTurn ? (t) => real.canTurn(t, this) : null }, this.m);
    Object.assign(v.out, this.out); Object.assign(v.in, this.in); v.level = this.level; rec.took = v.take(el, units); if (!rec.turn && !rec.spent) rec.temper = v.temper; return rec;
  }
}
