// Aftermath — how what a meeting leaves gets back into the world, and how a reaction comes to be an event. A game writes one table of what each reaction does to whatever stands
// round the place it happened (`rows`: one row a reaction); this is the road every reaction takes to it, and it is the same one wherever the two elements met — on a creature, in the
// heart of a thing, on a patch of ground. Nothing here asks what kind of thing it happened on, nor whose it is.
//
// A meeting comes here from whatever it happened on (every vessel's host: `onReact(rx, d) → world.react(this, rx, d)`), and two things follow:
//   1. what it left that cannot stay there goes back into the world — always, whatever its size, and never more than there was of it: an element the thing cannot carry is spilt round
//      it · what the wind lifted comes down wider · what stone bound is a crystal · green that drank is a seed — and where that comes to nothing (too little of it, too many about)
//      the two lie where they lay, as if they had not met. (The same goes for a thing itself: when it is no more, all it held is spilt where it stood — `burst`)
//   2. if it was big enough to be an event (`least` — however the element came), it is told (`tell`: logged, shown, heard), the thing it happened on is told what that means to itself
//      (`host.feel`, optional), and the reaction's row is run. A row acts on the world through what is already there — blows, shoves, the exchange — so what it throws about is
//      elements again, and may meet and react in its turn.
// What it asks of a host is where it is, and nothing about what it is: `pos` {x,y,z}, and optionally `reach`, `foot` (the height of its foot, if pos is its middle), `height`.
import { meeting } from '../elements/reactions.js';

const TAU = Math.PI * 2;
const NOT_GROUND = { skip: (n) => n.everywhere || n.ground };

/** where something happened, read off whatever it happened on: its foot (x, y, z), how far it extends (r), its middle and its top, and the thing itself */
export function placeOf(h) { const P = h.pos, y = h.foot ?? P.y, tall = h.height ?? 0.5; return { x: P.x, y, z: P.z, r: h.reach || 1, mid: y + tall * 0.6, top: y + tall, host: h }; }

export class Aftermath {
  /**
   * world: {exchange, stage, rng, soil?, chain?}
   * rows: {rx: (at, d) → …} · least: a meeting that uses up less than this is no event · seed(at, units), crystal(at, el, units) → false: nothing came of it ·
   * tell(rx, at, d, event): it is an event
   */
  constructor(world, { rows = {}, least = 0.3, seed = null, crystal = null, tell = null } = {}) { Object.assign(this, { world, rows, least, seed, crystal, tell }); }
  /** two elements have met on `host` (its vessel says so). event: false — the host says it was nothing to see */
  react(host, rx, d, event = true) {
    const C = this.world.chain, at = placeOf(host), big = event && d.amount >= this.least, L = host.laid;
    if (!C) { if (this.leave(at, d) && big) this.happen(host, rx, d); return; }
    const e = big ? C.note(rx, host, L && L[d.el], L && L[d.with]) : null, m = d.product ? null : meeting(d.el, d.with); if (m && m.leaves && L) L[m.leaves] = e || L[d.el] || L[d.with];
    C.in(e || C.deeper(L && L[d.el], L && L[d.with]) || C.now, () => { if (this.leave(at, d) && big) this.run(at, rx, d, e); });
  }
  /** a reaction that is no meeting happens at `host` (a seed is set off): the same road */
  happen(host, rx, d = {}) { const C = this.world.chain, L = host.laid, at = placeOf(host); if (!C) { this.run(at, rx, d, null); return; } const e = C.note(rx, host, L && L[d.el], L && L[d.with]); C.in(e, () => this.run(at, rx, d, e)); }
  run(at, rx, d, e) { const h = at.host; if (this.tell) this.tell(rx, at, d, e); if (h.feel) h.feel(rx, d); const row = this.rows[rx]; if (row) row(at, d); }
  /** what a meeting left that does not stay where the two met: back into the world — that amount, and no more → false: nothing came of the meeting after all */
  leave(at, d) {
    const p = d.product; if (!p || p === 'blast' || !(d.amount > 0)) return true;               // (a blast is no matter: it is the reaction's row)
    if (p === 'scatter') { this.scatter(at, d.with, d.amount); return true; }
    if (p === 'seed' || p === 'crystal') {
      if (p === 'seed' ? this.seed && this.seed(at, d.amount) !== false : this.crystal && this.crystal(at, d.with, d.amount) !== false) return true;
      for (const el in d.used) if (d.vessel.m.carries(el, d.inside)) d.vessel.back(el, d.used[el], d.inside); return false;   // it did not hold together: what went into it lies where it lay
    }
    this.world.exchange.spill(at.x, at.y + 0.5, at.z, at.r + 1.4, p, d.amount, at.host); return true;
  }
  /**
   * Wind has lifted `amount` of an element off something: it comes down wider, and it is the same amount that comes down — half of it on whatever stands round, the rest (and what of that
   * half nobody took) on the ground beyond, downwind if there is a wind, to all sides if not
   */
  scatter(at, el, amount) {
    const { stage: st, exchange: ex, soil, rng } = this.world, w = ex.wind, wl = Math.hypot(w.x, w.z), a0 = wl > 0.15 ? Math.atan2(w.z, w.x) : rng.next() * TAU, step = at.r + 1.5, spots = [];
    const rest = amount * 0.5 + ex.spill(at.x, at.y + 0.4, at.z, at.r + 2.6, el, amount * 0.5, at.host, NOT_GROUND); if (!soil) return;
    for (const da of wl > 0.15 ? [0, 0.7, -0.7] : [0, 2.09, -2.09]) { const px = at.x + Math.cos(a0 + da) * step, pz = at.z + Math.sin(a0 + da) * step, py = st.yAt(px, pz); if (py > -1e8 && Math.abs(py - at.y) <= 2.2) spots.push(px, py, pz); }
    const each = rest / (spots.length / 3); if (!spots.length || each < 0.15) return;
    for (let i = 0; i < spots.length; i += 3) soil.land(spots[i], spots[i + 1], spots[i + 2], Math.max(0.9, at.r * 0.8), el, each, { sure: true, one: true, src: at.host });
  }
  /** a thing lets go of [el, units, …] where it stands, r wide: it falls to whatever is there */
  shed(host, all, r = 0) { if (!all.length) return; const at = placeOf(host); for (let i = 0; i < all.length; i += 2) this.world.exchange.spill(at.x, at.y + 0.5, at.z, r || at.r + 1.4, all[i], all[i + 1], host); }
  /** a thing is no more — broken, burnt, slain, worn out: everything it held, on it and in it, is let go of */
  burst(host, r = 0) { this.shed(host, host.vessel.drain(), r); }
}
