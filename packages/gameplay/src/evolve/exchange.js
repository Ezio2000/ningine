// Exchange — how elements get from one thing to another. Everything in a world that can give or take an element stands in one exchange.
// There is one way an element comes into a world, and three ways it moves through it:
//
//   source    the one thing that makes an element out of nothing. A source is declared to the exchange by name (`source`), with the elements it
//             may make, and everything it makes is written down against it (`made`). It gives in two ways: it lets go of a set amount at a point,
//             once (`release`: a thrown orb, a core's shot landing) or hands it to one thing (`give`: a bolt that strikes), and it keeps giving,
//             steadily or now and then, to whatever it reaches (`supply`: rain, a river, a killing cold). Being a source is the only privilege in
//             this world; nothing else has one
//   spill     something lets go of an amount it held (`spill`: what a meeting left that the thing cannot keep, what the wind tore off it, what
//             bursts out of a broken core). Those within reach share it by how near they are, and all of them together get no more than there was
//   contact   things that touch pass on what clings to them (贴近传递) — and each element has its own way of reaching further: what the wind
//             carries goes downwind (顺风扩散), what a thing conducts crosses to the next thing that conducts it (传导), what sinks goes down
//             rather than up, and what rises up rather than down (水往低处走，火往高处爬). What is passed on is gone from the giver: an amount
//             with two neighbours is shared between them, never doubled
//
// So an element is made by a source, and by nothing else; everything after that carries it or turns it into another (elements/reactions.js).
// The exchange knows no element, and of matter only whether it is a source: it finds who is near whom and hands amounts over. What a thing does with what it is handed
// is its own business — though all of them do it with a Vessel. There is no other way in: whatever is to answer to an element is a node here.
//
// A node is anything with a place. It answers to (all but `take` or `offers` optional):
//   pos {x,y,z}, reach            where it is and how far it extends
//   distTo(x, y, z)               distance from its surface to a point, for things that are not round (a beam, a bridge, the ground itself)
//   everywhere                    true for a node that has no place of its own (the ground): how near it is to another is always asked of its distTo
//   take(el, units, src, how, at) → what it took. how: 'release' (a source let go of it) | 'spill' (something that held it did) | 'contact' |
//                                 'supply'; at: {x,y,z,r} of a release or a spill, the node that gave, or the supply
//   offers(out, had)              push [el, units, …] of what it lets go of each round — in all, not to each: those that touch it share it.
//                                 had: {el: units} it has been handed earlier in this same round (or null) — that is not its to offer yet
//   gives(node) → bool            does it touch this one at all? (who stands on what is the world's business, not the elements')
//   lift(el, units) → parted      it parts with up to `units` of what it offered, there and then — what it really still has of it. Only that is
//                                 handed over; so nothing is given that is not there any more (a fire doused a moment ago by the last taker's steam)
//   back(el, units)               what the taker would not have of it comes back
//   gave(el, taken, node)         something it offered was taken (for its own books: a node with no `lift` is taken at its word — and whatever it
//                                 says, its offer is that much smaller for the rest of the round: nobody can give what it has given already)
//   conducts(el) → metres         how far beyond itself it carries this element to another that conducts it too (wet things, lightning)
//   vessel, wells() → bool        something made of a matter that wells (sourceOf): does it just now? (always, if it does not say)
//
// Something spread wide — the ground — is made of a great many squares, each of them a thing like any other. It stands here as one node (what is let go of over it is its own to
// lay out), and is a field: it says which of its squares touch something, so that nobody has to go through them all:
//   live                          its squares that carry anything just now: nodes, each of which gives and is given to like the rest
//   rouse(node)                   something stands here: those of its squares that touch it, and have something to give by being what they are (a river), are live from now on
//   beside(node, far, out)        push those of its squares (carrying anything or not) that are within `far` metres of touching a node — one of its own squares, too
/** the share of a release that arrives at k = distance / reach: all of it close in, a quarter at the rim */
export const share = (k) => (k <= 0.4 ? 1 : 1 - 0.75 * Math.min(1, (k - 0.4) / 0.6));

const EPS = 1e-4;

/** Something that makes elements out of nothing — the one kind of thing that may. Get one from `exchange.source(name, elements)`. */
export class Source {
  constructor(ex, name, els) { this.ex = ex; this.name = name; this.els = els ? new Set(els) : null; this.made = {}; }
  /** may it make this element? */
  makes(el) { return !this.els || this.els.has(el); }
  _note(el, units) { if (!this.makes(el)) throw new Error(`source ${this.name} is no source of ${el}`); if (units > 0) this.made[el] = (this.made[el] || 0) + units; }
  /** everything it has made so far, as one number */
  get total() { let s = 0; for (const e in this.made) s += this.made[e]; return s; }
  /**
   * It lets go: `units` of `el` at (x,y,z), reaching r. Everything within r takes its share — all of it close in, a quarter at the rim.
   * by: who is named to the takers as having done it (default: the source). o.even: no falling off. o.skip(node): leave these out. → how many took some
   */
  release(x, y, z, r, el, units, by = null, o = null) {
    this._note(el, 0); const N = this.ex.nodes, at = { x, y, z, r }; let n = 0;
    for (let i = 0, len = N.length; i < len; i++) {
      const b = N[i]; if (b._out || !b.take || (o && o.skip && o.skip(b))) continue; const d = this.ex.dist(b, x, y, z); if (d > r) continue;
      const got = b.take(el, units * (o && o.even ? 1 : share(Math.max(0, d) / r)), by ?? this, 'release', at); if (got > 0) { n++; this._note(el, got); }
    }
    return n;
  }
  /** it makes `units` of `el` to be put straight into something it has just made (the charge of a seed it throws) → units */
  make(el, units) { this._note(el, units > 0 ? units : 0); return units > 0 ? units : 0; }
  /** it hands `units` of `el` to one thing (a shot that strikes it) → what that took */
  give(node, el, units, by = null) { this._note(el, 0); if (node._out || !node.take || !(units > 0)) return 0; const p = node.pos, got = node.take(el, units, by ?? this, 'release', { x: p.x, y: p.y, z: p.z, r: node.reach || 1 }); this._note(el, got); return got > 0 ? got : 0; }
  /**
   * It keeps giving: {el, units, every, reach?(node) → share 0..1, by?, first?}. Every `every` seconds each node that `reach` admits takes
   * units × its share (`by`: who is named to the takers). → the supply; set its `off` to stop it
   */
  supply(s) { this._note(s.el, 0); s.src = this; s.t = s.first ?? s.every; this.ex.supplies.push(s); return s; }
}

export class Exchange {
  /**
   * period: seconds between rounds of contact. carried: {element: 0..1} — how readily the wind bears each one along. drift: how many metres a
   * full wind adds to the reach of something it carries. sinks: {element: −1..1} — how much rather it goes down than up (below 0: up than down):
   * at 1 whoever is a metre lower gets twice the share of one that is level with the giver, and whoever is a metre higher none
   */
  constructor({ period = 0.5, carried = {}, drift = 2.5, sinks = {} } = {}) { this.period = period; this.carried = carried; this.drift = drift; this.sinks = sinks; this.nodes = []; this.fields = []; this.supplies = []; this.sources = new Map(); this.wind = { x: 0, z: 0 }; this.t = period; this._dirty = false; }
  add(node) { node._out = false; this.nodes.push(node); if (node.beside) this.fields.push(node); if (node.vessel && node.vessel.m.source) this.sourceOf(node.vessel.m); return node; }
  /** take a node out (safe while a round is under way: it is skipped from now on, and dropped before the next) */
  remove(node) { node._out = true; this._dirty = true; }
  /**
   * Declare a source: the one kind of thing that makes elements. `name` says what it is (asked for again, the same one is returned);
   * `els`: the elements it may make (none given: any). Everything it makes is counted in its `made`.
   */
  source(name, els = null) { let s = this.sources.get(name); if (!s) this.sources.set(name, (s = new Source(this, name, els))); return s; }
  /**
   * The source a matter is (material.source): one for all that is made of it, under the matter's name, and of its own element only. What is made of a matter that
   * wells (material.wells) keeps itself: a unit at a time its element comes forth in it again, until it is full. That is a supply like any other — what it
   * reaches is whatever is made of that matter — so it meets what lies there, as rain would
   */
  sourceOf(m) {
    const s = this.source(m.name, [m.own]);
    if (m.wells > 0 && !s.keeps) { s.keeps = m; s.supply({ el: m.own, units: 1, every: 1 / m.wells, reach: (n) => (n.vessel && n.vessel.m === m && !n.vessel.full && (!n.wells || n.wells()) ? 1 : 0) }); }
    return s;
  }
  /** everything every source has made so far: {element: units} — all the element there has ever been in this world, besides what things are made of */
  get made() { const out = {}; for (const s of this.sources.values()) for (const e in s.made) out[e] = (out[e] || 0) + s.made[e]; return out; }
  /** distance from a node's surface to a point */
  dist(n, x, y, z) { if (n.distTo) return n.distTo(x, y, z); const p = n.pos, dx = p.x - x, dy = p.y - y, dz = p.z - z; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (n.reach || 0); }
  /** how far downwind the wind shifts something it carries (a spark off a fire): {x, z} in metres, for `el` */
  lean(el, out = {}) { const k = (this.carried[el] || 0) * this.drift; out.x = this.wind.x * k; out.z = this.wind.z * k; return out; }
  /** the gap between two nodes (negative: they overlap) */
  gap(a, b) { if (b.everywhere) return b.distTo(a.pos.x, a.pos.y, a.pos.z) - (a.reach || 0); if (a.everywhere) return a.distTo(b.pos.x, b.pos.y, b.pos.z) - (b.reach || 0); if (a.distTo) return a.distTo(b.pos.x, b.pos.y, b.pos.z) - (b.reach || 0); if (b.distTo) return b.distTo(a.pos.x, a.pos.y, a.pos.z) - (a.reach || 0); const p = a.pos, q = b.pos, dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (a.reach || 0) - (b.reach || 0); }

  /**
   * Something lets go of what it held: `units` of `el` at (x,y,z), reaching r — and that is all there is of it. Those within r share it: each is
   * handed its part by how near it is (a full part close in, a quarter of one at the rim), the nearest first, and what one of them will not have
   * goes on to the rest. from: who let go (it is named to the takers, and takes none of it back). o.skip(node): leave these out.
   * → what nobody took (it is lost)
   */
  spill(x, y, z, r, el, units, from = null, o = null) {
    if (!(units > EPS)) return 0; const N = this.nodes, at = { x, y, z, r }, near = []; let W = 0;   // (its own list: a taker may spill in turn)
    for (let i = 0, len = N.length; i < len; i++) { const b = N[i]; if (b === from || b._out || !b.take || (o && o.skip && o.skip(b))) continue; const d = this.dist(b, x, y, z); if (d <= r) { const w = share(Math.max(0, d) / r); near.push(d, i, w); W += w; } }
    let left = units;
    for (let n = near.length / 3; n > 0 && left > EPS; n--) {   // (the nearest that is left, each time: few enough are ever in reach)
      let k = -1, best = Infinity; for (let j = 0; j < near.length; j += 3) if (near[j] < best) { best = near[j]; k = j; }
      const b = N[near[k + 1]], w = near[k + 2], part = n === 1 ? left : left * (w / W); near[k] = Infinity; W -= w; if (b._out) continue;
      const got = b.take(el, part, from, 'spill', at); if (got > 0) left -= Math.min(got, part);
    }
    return left > EPS ? left : 0;
  }
  /**
   * Two things have just come to touch (the world says so: one rolled into the other) and it will not wait for the next round: `a` passes to `b`
   * now what it would pass then. The same handing-on as a round of contact, and counted the same way
   */
  touch(a, b) {
    if (a === b || a._out || b._out || !a.offers || !b.take || (a.gives && !a.gives(b))) return; const O = []; a.offers(O, a._rcv);
    for (let k = 0; k < O.length; k += 2) { if (O[k + 1] > EPS) this._hand(a, b, O[k], O[k + 1]); if (a._out || b._out) break; }
  }
  /** `a` hands `b` up to `units` of `el` by contact: it parts with it first (no more than it has), `b` takes what it will, the rest goes back → what crossed */
  _hand(a, b, el, units) {
    const had = a.lift ? a.lift(el, units) : units; if (!(had > EPS)) return 0;
    const got = Math.max(0, Math.min(had, b.take(el, had, a, 'contact', a))); if (had > got && a.back) a.back(el, had - got);
    if (got > 0) { if (a.gave) a.gave(el, got, b); const r = b._rcv || (b._rcv = {}); r[el] = (r[el] || 0) + got; }
    return got;
  }
  step(dt) {
    const N = this.nodes, F = this.fields; if (this._dirty) { this._dirty = false; for (let i = N.length - 1; i >= 0; i--) if (N[i]._out) N.splice(i, 1); for (let i = F.length - 1; i >= 0; i--) if (F[i]._out) F.splice(i, 1); }
    for (const s of this.supplies) {
      if (s.off) continue; s.t -= dt; if (s.t > 0) continue; s.t += s.every;
      const pour = (b) => { if (b._out || !b.take) return; const k = s.reach ? s.reach(b) : 1; if (k > 0) { const got = b.take(s.el, s.units * k, s.by ?? s.src, 'supply', s); s.src._note(s.el, got); } };
      for (let i = 0, len = N.length; i < len; i++) pour(N[i]); for (const f of F) for (let i = 0, len = f.live.length; i < len; i++) pour(f.live[i]);
    }
    this.t -= dt; if (this.t > 0) return; this.t += this.period;
    // a round of contact. Each giver in turn offers what it had when the round began (what it has been handed since is not its to pass on yet:
    // `_rcv`), and those it reaches for an element share that offer, as they are level with it or not — what one of them will not have goes on to the rest
    const G = [], O = [], T = [], R = [], Q = [], S = [], w = this.wind, C = this.carried, drift = this.drift, blow = Math.hypot(w.x, w.z) * drift;
    for (const n of N) { n._rcv = null; if (n.beside) continue; if (n.offers) G.push(n); if (n.take && !n._out) for (const f of F) f.rouse(n); } for (const f of F) for (const c of f.live) { c._rcv = null; G.push(c); } const len = N.length;
    for (let i = 0; i < G.length; i++) {
      const a = G[i]; if (a._out) continue; O.length = 0; a.offers(O, a._rcv); if (!O.length) continue;
      T.length = 0;   // who is near enough to matter at all: [node, gap, how much of the gap the wind bridges for what it carries fully]
      const near = (b) => {
        if (b === a || b._out || !b.take || (a.gives && !a.gives(b))) return; const gap = this.gap(a, b); let down = 0;
        if (gap > 0) { if (!a.everywhere && !b.everywhere) { const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1; down = Math.max(0, (dx * w.x + dz * w.z) / d) * drift; } if (gap > down && !(a.conducts && b.conducts)) return; }
        T.push(b, gap, down);
      };
      for (let j = 0; j < len; j++) if (!N[j].beside) near(N[j]);
      if (F.length) { let far = blow; if (a.conducts) for (let k = 0; k < O.length; k += 2) far = Math.max(far, a.conducts(O[k])); for (const f of F) { Q.length = 0; f.beside(a, far, Q); for (const c of Q) near(c); } }
      for (let k = 0; k < O.length && !a._out; k += 2) {
        const el = O[k], c = C[el] || 0, down = this.sinks[el] || 0, h = a.pos.y; let left = O[k + 1], W = 0; R.length = S.length = 0;
        for (let t = 0; t < T.length; t += 3) {   // which of them does this element get across to?
          const gap = T[t + 1]; let ok = gap <= 0;
          if (!ok) { let far = T[t + 2] * c; if (gap > far && a.conducts) { const b = T[t]; if (b.conducts) far += Math.min(a.conducts(el), b.conducts(el)); } ok = gap <= far; }
          if (ok) { const q = down ? 1 + down * Math.max(-1, Math.min(1, h - T[t].pos.y)) : 1; if (q > 0) { R.push(T[t]); S.push(q); W += q; } }
        }
        for (let t = 0; t < R.length && !a._out; t++) {
          const b = R[t], part = (left * S[t]) / W; W -= S[t]; if (b._out || !(part > EPS)) continue;
          const got = this._hand(a, b, el, part); left -= got;
        }
      }
    }
  }
}
