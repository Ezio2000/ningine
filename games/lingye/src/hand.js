// The hand — somebody is taken hold of, carried, and set down, anywhere in one's own half of the country. Whoever is touched answers at once; whoever is held hangs from the finger, in full sight above it; a ring on the
// ground says where it would stand, and slides round whatever is in the way rather than say no; held over somebody, the two change places; let go of over nothing, it goes back. All of it can be done by two taps as
// well: one says who, the other where — and a second tap on a visitor simply bids it come along.
//
// What comes of it is for the run to say (run.js: take, move, part); this only knows what was meant.
import { GIFTS } from './bestiary.js';
import { wide } from './country.js';
import { BALANCE } from './balance.js';
const F = BALANCE.field, buzz = (n) => { try { navigator.vibrate?.(n); } catch { /* (nothing here to shake) */ } };
/** how far a finger, or a mouse, has to go before it is a pull and no tap (pixels) */
const PULL = { touch: 7, mouse: 4 };

export class Hand {
  /** flow: it knows the run, the view and the ledge */
  constructor(flow) { this.flow = flow; this.app = flow.app; this.held = null; this.chosen = null; }
  get view() { return this.app.view; }
  get run() { return this.flow.run; }
  get ledge() { return this.app.ledge; }
  get on() { return this.app.ui.root.dataset.mode === 'camp' && !this.flow.busy; }

  /**
   * What is meant by a point of the ground, for somebody (H: {u, gift, to: what was meant a moment ago}): somebody who stands there, a nest, or else the nearest place that has room → {x, z, nest?, with?, how}, or null.
   * tip: the point under the fingertip itself, which is not quite where whoever hangs from it hangs: a nest may be pointed at with either. over: whose body the finger is on, if it is on one
   */
  meant(H, g, tip = g, over = null) {
    const { run } = this, S = run.S, from = H.it ? null : H.u, last = H.to || {}; for (const p of tip === g ? [g] : [g, tip]) {
      for (const o of [...S.herd, ...S.gifts]) { if (o === from || (H.gift && o.rest)) continue; if (from && o.kind in GIFTS && from.rest) continue; const d = Math.hypot(o.x - p.x, o.z - p.z), k = wide(o) * (last.with === o.id ? 1.0 : 0.72); if (d < k) return { with: o.id, x: o.x, z: o.z, how: 'swap' }; }
      if (!H.gift && p.z > F.mine[1] + 0.35) { let best = null, bd = p === g ? 1.5 : 0.9; for (const q of run.country.nests) { if (run.nested(q.nest)) continue; const d = Math.hypot(q.x - p.x, q.z - p.z) - (last.nest === q.nest ? 0.25 : 0); if (d < bd) { bd = d; best = q; } } if (best) return { nest: best.nest, x: best.x, z: best.z, how: 'nest' }; }
    }
    const o = over && run.find(over); if (o && o !== from && !(H.gift && o.rest)) return { with: o.id, x: o.x, z: o.z, how: 'swap' };
    if (g.z < F.theirs[0] - 3 || Math.abs(g.x) > F.w / 2 + 4) return null; const full = (!from || from.rest) && !H.gift && run.field.length >= run.room, p = run.beside(g.x, g.z, H.u, H.to && !H.to.with && H.to.nest === undefined ? H.to : null); return p && { x: p.x, z: p.z, how: full ? 'full' : 'in' };
  }

  // ── a finger comes down, moves, and is lifted ──
  down(p) {
    if (!this.on) return; const it = this.ledge.at(p.x, p.y); if (it) { p.data = { it }; this.ledge.touch(it); return; }
    const q = this.view.pick(p.x, p.y, true); if (q) { p.data = { id: q.id, f: q.f || null, o: q.o || null }; if (q.f) q.f.poke = 1; }
  }
  /** → is it carrying somebody? (if not, the country itself is what is pulled at) */
  move(p) { const D = p.data; if (!D || !this.on) return !!this.held; if (p.moved < PULL[p.touch ? 'touch' : 'mouse']) return true; if (!this.held) this.grab(D, p); if (this.held) this.carry(p); return true; }
  up(p) { const D = p.data; p.data = null; if (this.held && D) { if (p.cancelled || !this.on) this.back(); else this.drop(); } }

  /** it is lifted: a visitor off the ledge, or one of one's own off its place */
  grab(D, p) {
    this.choose(null); const H = (this.held = { it: D.it || null, id: D.id || 'hand', f: D.f || null, o: D.o || null, to: null, away: false });
    if (H.it) { H.u = { id: 'hand', kind: H.it.kind, tier: 1 }; const g = this.view.ground(p.x, p.y); H.f = this.view.adopt(H.u, this.ledge.give(H.it), g); } else H.u = this.run.find(H.id);
    H.gift = H.u.kind in GIFTS; this.app.sfx('pick'); buzz(8); this.app.ui.facts(null); this.view.mark.show(wide(H.u)); this.view.lift(H); if (!H.it && !H.gift) this.app.ui.letGo(this.run.worth(H.u), false);
  }
  /** it goes where the hand goes */
  carry(p) {
    const H = this.held, V = this.view, tall = V.tallOn(H), y = p.touch ? p.y - 22 : p.y + tall * 0.42, g = V.ground(p.x, y); H.at = p; H.away = p.y > this.ledge.foot - 40;   // (a finger is thick: whoever hangs from it hangs above it. A mouse holds it by the middle)
    const was = H.to, to = (H.to = H.away ? null : this.meant(H, g, p.touch ? V.ground(p.x, p.y) : g, (V.pick(p.x, p.y, true, H.id, 0.6) || {}).id)); if (to && (!was || was.with !== to.with || was.nest !== to.nest || was.how !== to.how)) { this.app.sfx('tap', to.how === 'in' ? 1.5 : 1.8, 0.3); buzz(4); }
    V.carry(H, g.x, g.z, to); V.mark.at(to, to ? to.how : 'in'); if (!H.it && !H.gift) this.app.ui.letGo(this.run.worth(H.u), H.away); this.ledge.dim(H.away && !H.it);
  }
  /** near the edge of the picture the country goes by under it (a small screen does not show all of it) */
  update(dt) { const H = this.held; if (!H || !H.at) return; const E = this.app.eng, m = Math.min(46, E.width * 0.1), p = H.at, dx = p.x < m ? 1 - p.x / m : p.x > E.width - m ? -(1 - (E.width - p.x) / m) : 0; if (dx && this.app.shots.slide(dx * dt * 13)) this.carry(p); }
  /** it is let go of */
  drop() {
    const H = this.held, run = this.run, view = this.view; if (H.away && !H.it && !H.gift) { this.release(); run.part(H.u.id); this.app.sfx('drop'); view.sendOff(H.f); this.flow.sync(); return; }
    if (!H.to) return this.back(); const r = H.it ? run.take(H.it.i, H.to) : run.move(H.u.id, H.to); if (!r || r.no) { if (r && r.no) this.refuse(r.no); return this.back(); } this.release(); this.came(H, r);
  }
  /** it has got its place: down it comes; whoever stood there goes to where there is room; and if it was the third of a kind … */
  came(H, r, high = 0) {
    const view = this.view, u = r.unit || H.u; if (H.it) { view.rename(H.f, u); this.app.sfx('cry_' + u.kind, 1.1, 0.8); } const grown = r.grown; if (grown) view.grow(grown); this.flow.sync(grown ? grown.into.id : null); buzz(12); if (r.moved) view.hop(r.moved.id); if (!grown) view.settle(u.id, high);
  }
  refuse(why) { this.app.sfx('deny'); buzz([10, 40, 10]); this.app.ui.short(why); }
  /** back to where it was */
  back() { const H = this.held; this.release(); if (H.it) { this.ledge.take(H.it, this.view.disown(H.f)); this.app.sfx('drop', 0.9, 0.6); } else { this.view.hop(H.u.id); this.app.sfx('drop', 0.9, 0.6); } }
  release() { const H = this.held; this.held = null; this.view.mark.hide(); this.view.unhand(H); this.app.ui.letGo(null); this.ledge.dim(false); }
  /** whatever is going on, it is over (the page is left, the battle begins) */
  cancel() { if (this.held) this.back(); this.choose(null); }

  // ── by taps ──
  tap(p) {
    const { app, view } = this, m = app.ui.root.dataset.mode; if (m !== 'camp' && m !== 'fight') return; const it = m === 'camp' ? this.ledge.at(p.x, p.y) : null, C = this.chosen;
    if (it) { if (C && C.it === it) { this.choose(null); this.bid(it, null); return; } this.choose({ it }); app.sfx('cry_' + it.kind, 1.05, 0.8); app.ui.facts({ kind: it.kind, tier: 1 }, () => (this.ledge.items.includes(it) && !it.gone ? { x: it.x, y: it.y - it.tall * it.k * 0.5, r: it.wide * it.k } : null)); return; }
    const q = view.pick(p.x, p.y), mine = q && q.f && !q.f.side;
    if (C && m === 'camp' && this.on && !(q && q.f && q.f.side) && !(C.id && q && q.id === C.id)) { const u = C.it ? { kind: C.it.kind, tier: 1 } : this.run.find(C.id), g = view.ground(p.x, p.y), to = u && (C.id && mine ? { with: q.id } : C.it && mine ? null : this.meant({ it: C.it, u, gift: u.kind in GIFTS, to: null }, g)); if (to && (to.with || g.z > F.theirs[1] - 0.5)) { this.choose(null); if (C.it) this.bid(C.it, to); else { const r = this.run.move(C.id, to); if (r && r.no) this.refuse(r.no); else if (r) { this.app.sfx('drop'); this.came({ u }, r, 1.5); } } return; } }
    if (!q) { this.choose(null); app.ui.facts(null); return; }
    if (q.o) { if (m === 'camp' && typeof q.id === 'string') this.choose({ id: q.id, o: q.o }); app.ui.facts({ kind: q.o.kind }, () => (view.objects.has(q.id) ? view.spotOf(q.o) : null)); return; }
    const f = q.f; if (m === 'camp' && !f.side && this.on) this.choose({ id: q.id, f }); else this.choose(null); app.sfx('cry_' + f.unit.kind, 1.05, 0.7); const u = f.a ? { ...f.unit, ...f.a.keeps } : f.unit; app.ui.facts(u, () => (view.figures.get(q.id) === f ? view.spot(f) : null));
  }
  /** somebody has been pointed at: from now on the next tap says where to */
  choose(c) { if (this.chosen && this.chosen.f) this.chosen.f.picked = false; if (this.chosen && this.chosen.it) this.chosen.it.picked = false; this.chosen = c; if (!this.view) return; if (!c) { if (!this.held) { this.view.mark.hide(); this.view.offered = false; } return; } if (!this.on) return; if (c.f) c.f.picked = true; if (c.it) c.it.picked = true; this.view.mark.show(1); this.view.offered = !(c.it ? c.it.kind in GIFTS : c.o); }
  /** a visitor is bidden to come along, to there or wherever it likes: it jumps by itself */
  bid(it, to) {
    if (!this.on) return; const r = this.run.take(it.i, to); if (!r || r.no) { if (r) this.refuse(r.no); return; } this.app.ui.facts(null); const from = this.view.ground(it.x, it.y - 10), f = this.view.adopt({ id: 'hand', kind: it.kind, tier: 1 }, this.ledge.give(it), from); this.app.sfx('pick'); this.came({ it, f }, r, 2.2);
  }
}
