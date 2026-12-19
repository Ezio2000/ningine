// Exchange — how elements get from one thing to another. Everything in a world that can give or take an element stands in one exchange,
// and there are three ways an element moves through it:
//
//   release   a source lets go of a set amount at a point, once (a thrown orb, a shot landing, a blast): whatever is within reach takes its share
//   contact   things that touch pass on what clings to them (贴近传递) — and each element has its own way of reaching further: what the wind
//             carries goes downwind (顺风扩散), what a thing conducts crosses to the next thing that conducts it (传导)
//   supply    the world itself keeps giving, steadily or now and then, to whatever it reaches (rain, a river, a killing cold)
//
// The exchange knows no element and no material: it only finds who is near whom and hands amounts over. What a thing does with what it is handed
// is its own business — a Vessel on dead matter, an Aura on something alive, a level's scenery in whatever way it likes.
// There is no other way in: whatever is to answer to an element is a node here, and is told by `take`.
//
// A node is anything with a place. It answers to (all but `take` or `offers` optional):
//   pos {x,y,z}, reach            where it is and how far it extends
//   distTo(x, y, z)               distance from its surface to a point, for things that are not round (a beam, a bridge, the ground itself)
//   take(el, units, src, how, at) → what it took. how: 'release' | 'contact' | 'supply'; at: {x,y,z,r} of a release, or the node that gave
//   offers(out)                   push [el, units, …] of what it lets go of each round — in all, not to each: those that touch it share it
//   gives(node) → bool            will it pass anything to this one?
//   gave(el, taken, node) → lost  something it offered was taken. → how much of it the giver is out (nothing returned: all of it). That much is
//                                 gone from the offer for the rest of the round; 0 is for what giving does not lessen (a flame fed from within)
//
// Contact keeps count: what the takers of one round get out of an offer is never more than the offer, unless the giver says it lost less. So an
// amount that is passed on is neither doubled by having two neighbours nor made out of nothing — a giver offers no more than it has, and takes
// off itself what `gave` tells it. Release and supply are sources, and do not: everything in reach takes its share.
//   conducts(el) → metres         how far beyond itself it carries this element to another that conducts it too (wet things, lightning)
/** the share of a release that arrives at k = distance / reach: all of it close in, a quarter at the rim */
export const share = (k) => (k <= 0.4 ? 1 : 1 - 0.75 * Math.min(1, (k - 0.4) / 0.6));

const EPS = 1e-4;

export class Exchange {
  /**
   * period: seconds between rounds of contact. carried: {element: 0..1} — how readily the wind bears each one along. drift: how many metres a
   * full wind adds to the reach of something it carries
   */
  constructor({ period = 0.5, carried = {}, drift = 2.5 } = {}) { this.period = period; this.carried = carried; this.drift = drift; this.nodes = []; this.supplies = []; this.wind = { x: 0, z: 0 }; this.t = period; this._dirty = false; }
  add(node) { node._out = false; this.nodes.push(node); return node; }
  /** take a node out (safe while a round is under way: it is skipped from now on, and dropped before the next) */
  remove(node) { node._out = true; this._dirty = true; }
  /** distance from a node's surface to a point */
  dist(n, x, y, z) { if (n.distTo) return n.distTo(x, y, z); const p = n.pos, dx = p.x - x, dy = p.y - y, dz = p.z - z; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (n.reach || 0); }
  /** how far downwind the wind shifts something it carries (a spark off a fire): {x, z} in metres, for `el` */
  lean(el, out = {}) { const k = (this.carried[el] || 0) * this.drift; out.x = this.wind.x * k; out.z = this.wind.z * k; return out; }
  /** the gap between two nodes (negative: they overlap) */
  gap(a, b) { if (a.distTo) return a.distTo(b.pos.x, b.pos.y, b.pos.z) - (b.reach || 0); if (b.distTo) return b.distTo(a.pos.x, a.pos.y, a.pos.z) - (a.reach || 0); const p = a.pos, q = b.pos, dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z; return Math.sqrt(dx * dx + dy * dy + dz * dz) - (a.reach || 0) - (b.reach || 0); }

  /**
   * A source lets go: `units` of `el` at (x,y,z), reaching r. Everything within r takes its share — all of it close in, a quarter at the rim.
   * o.even: no falling off. o.skip(node): leave these out. → how many took some
   */
  release(x, y, z, r, el, units, src = null, o = null) {
    const N = this.nodes, at = { x, y, z, r }; let n = 0;
    for (let i = 0, len = N.length; i < len; i++) {
      const b = N[i]; if (b._out || !b.take || (o && o.skip && o.skip(b))) continue; const d = this.dist(b, x, y, z); if (d > r) continue;
      if (b.take(el, units * (o && o.even ? 1 : share(Math.max(0, d) / r)), src, 'release', at) > 0) n++;
    }
    return n;
  }
  /**
   * The world keeps giving: {el, units, every, reach?(node) → share 0..1, by?, first?}. Every `every` seconds each node that `reach` admits takes
   * units × its share (`by`: who is named as the source). → the supply; set its `off` to stop it
   */
  supply(s) { s.t = s.first ?? s.every; this.supplies.push(s); return s; }
  step(dt) {
    const N = this.nodes; if (this._dirty) { this._dirty = false; for (let i = N.length - 1; i >= 0; i--) if (N[i]._out) N.splice(i, 1); }
    for (const s of this.supplies) {
      if (s.off) continue; s.t -= dt; if (s.t > 0) continue; s.t += s.every;
      for (let i = 0, len = N.length; i < len; i++) { const b = N[i]; if (b._out || !b.take) continue; const k = s.reach ? s.reach(b) : 1; if (k > 0) b.take(s.el, s.units * k, s.by ?? s, 'supply', s); }
    }
    this.t -= dt; if (this.t > 0) return; this.t += this.period;
    const O = [], w = this.wind, C = this.carried, drift = this.drift;
    for (let i = 0, len = N.length; i < len; i++) {
      const a = N[i]; if (a._out || !a.offers) continue; O.length = 0; a.offers(O); if (!O.length) continue;
      for (let j = 0; j < len; j++) {
        const b = N[j]; if (b === a || b._out || !b.take || (a.gives && !a.gives(b))) continue; const gap = this.gap(a, b);
        let down = -1;   // how much of the gap the wind bridges (worked out only if something needs it)
        for (let k = 0; k < O.length; k += 2) {
          const el = O[k];
          if (gap > 0) { // not touching: is there a way across for this element?
            let far = 0; const c = C[el] || 0;
            if (c > 0) { if (down < 0) { const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 1; down = Math.max(0, (dx * w.x + dz * w.z) / d) * drift; } far = down * c; }
            if (gap > far && a.conducts && b.conducts) far += Math.min(a.conducts(el), b.conducts(el));
            if (gap > far) continue;
          }
          const left = O[k + 1]; if (!(left > EPS)) continue;   // the others have had all of it
          const got = b.take(el, left, a, 'contact', a);
          if (got > 0) { const lost = a.gave ? a.gave(el, got, b) : got; O[k + 1] = left - (typeof lost === 'number' ? Math.min(lost, got) : got); }
          if (a._out) break;
        }
        if (a._out) break;
      }
    }
  }
}
