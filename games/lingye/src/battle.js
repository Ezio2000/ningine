// A battle: two herds on a piece of country, and nobody at the reins. It is a world in the framework's sense — an exchange that elements move through, ground that is a vessel square by square, an
// aftermath, a chain of what led to what — with creatures, things and weather in it. It runs in steps of one length, on dice of its own, and draws nothing: whoever shows it reads it and hears
// (`tell`) what happens. The same country, herds and seed always make the same battle.
//
// A creature belongs to a side, and a side is only three things: whom it walks towards, whom it means when it aims, and who has won. Those are asked here (`foes`, `standing`) and nowhere else.
import * as N from 'ningine';
import { Exchange, Aftermath, Chain, Land, loose, blast, shove, StateHash } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';
import { GROUND } from './matter.js';
import { Beast } from './creature.js';
import { groundOf } from './country.js';
import { rowsOf } from './rows.js';
import { Seed, Gem, setDown } from './things.js';
import { Weather } from './weather.js';

const STEP = 1 / 60;
export class Battle {
  /**
   * stage: the engine's Stage of this land; def: the land (lands.js: open, weather, wind …); seed; herds: [mine, theirs], each [{kind, tier, x, z, nature?, kept?, might?}, …];
   * things: [{kind, x, z}, …] set down beforehand; tell(what, data): something has happened that may be worth showing
   */
  constructor({ stage, def, seed = 1, herds = [[], []], things = [], tell = () => {} }) {
    this.stage = stage; this.def = def; this.seed = seed; this.rng = new N.RNG(seed * 7 + 3); this.tell = tell; this.time = 0; this.ended = null; this.last = null; this.beasts = []; this.fixtures = []; this.shots = []; this.ties = []; this.whirls = []; this.quiet = 0;
    this.chain = new Chain(() => this.time, { heard: (e) => tell('event', e) }); this.exchange = new Exchange(B.exchange); const W = this.exchange.wind, w0 = def.wind || [0.2, 0.1]; W.x = w0[0]; W.z = w0[1];
    this.aftermath = new Aftermath(this, { rows: rowsOf(this), least: B.least, seed: (at, u) => this.sow(at, u), crystal: (at, el, u) => this.bind(at, el, u), tell: (rx, at, d, e) => tell('react', { rx, at, d, e }) });
    if (def.tide) stage.setLiquidOffset(def.tide.water || 0, 0); if (def.pieces) def.pieces.fallen.clear();   // (as it was before anything happened here)
    const F = B.field; this.land = new Land(this, GROUND, { x0: -F.w / 2 - F.margin, z0: -F.d / 2 - F.margin, w: F.w + 2 * F.margin, d: F.d + 2 * F.margin, cell: F.cell, kindAt: (x, z) => groundOf(stage, def, x, z), slick: 0.16, tell: { froze: (q) => tell('froze', q), broke: (q) => tell('broke', q), footing: () => this.footing() } });
    this.ways = [new N.NavField(stage.walkSurfaces, { cell: 1, walkFn: (s, x, z) => stage.walkCost(s, x, z) }), new N.NavField(stage.walkSurfaces, { cell: 1, walkFn: (s, x, z) => stage.walkCost(s, x, z) })]; this.wayT = 0; this.nav = this.ways[0];
    this.moves = {
      others: this.beasts, floor: def.floor ?? -14, drown: B.blow.drown, drag: B.blow.drag, climb: [1.2, 0.55, 1.15], turn: 8,
      landed: (a, vy) => a.landed(vy), lost: (a) => a.lost('fell'), sunk: (a, lq) => a.founder(lq),
      struck: (a, b, closing) => { const by = b.user && b.user.thing; this.within(by, 'thrown', () => { const f = Math.max(0, closing - B.blow.bump[0]) * B.blow.bump[1] * Math.sqrt(b.invMass > 0 ? b.mass : a.mass);   /* (what runs into it — or, if that stands still, what it ran into it with: itself) */ if (f > 1) { a.strike(Math.min(60, f), { by }); this.tell('knock', { x: a.pos.x, y: a.pos.y + 0.5, z: a.pos.z, k: Math.min(1.5, f / 14) }); } if (by) this.exchange.touch(by, a); }); },
      skip: (a, b) => b.user && b.user.thing && b.user.thing.grip === a, shoulder: (b, vx, vy, vz) => { b.wake(); b.applyImpulse(vx, vy, vz, b.pos.x, b.pos.y, b.pos.z); },
    };
    stage.physics.onImpact = (a, b, jn) => { for (const [q, o] of [[a, b], [b, a]]) { const t = q && q.user && q.user.thing; if (t && t.struck && jn / Math.max(0.5, q.mass || 4) > 2.2) t.struck((jn / Math.max(0.5, q.mass || 4)) * 1.4, o && o.user && o.user.thing); } };
    stage.physics.onKill = (b) => { const t = b.user && b.user.thing; if (t && !t.gone) t.go(); };
    herds.forEach((h, side) => h.forEach((u) => this.beasts.push(new Beast(this, u, side)))); for (const t of things) setDown(this, t.kind, t.x, t.z); for (const p of def.fixtures || []) setDown(this, p.kind, p.x, p.z, p); this.weather = new Weather(this, def.weather); this.find();
  }
  // ── what the framework asks of a world ──
  groundAt(x, z) { return this.stage.yAt(x, z); }
  react(host, rx, d) { this.aftermath.react(host, rx, d); }
  get creatures() { return this.beasts; }
  /** ice has closed or broken somewhere: where one can walk is another matter now */
  footing() { for (const w of this.ways) w.rebuildBase(); this.wayT = 0; }
  // ── sides ──
  foes(a) { return this.beasts.filter((b) => b.alive && b.side !== a.side); }
  standing(side) { let n = 0; for (const b of this.beasts) if (b.alive && b.side === side) n++; return n; }
  /** how much of a side is left, of 1 */
  left(side) { let n = 0, m = 0; for (const b of this.beasts) if (b.side === side) { m += b.maxHp; if (b.alive) n += b.hp; } return m ? n / m : 0; }
  // ── finding ──
  /** from everywhere the way to the nearest foe, for both sides */
  find() { for (const s of [0, 1]) { const w = this.ways[s]; w.setGoals(this.beasts.filter((b) => b.alive && b.side !== s).map((b) => ({ surf: b.surf || this.stage.walkSurfaces[0], x: b.pos.x, z: b.pos.z }))); w.compute(); } }
  /** of a list, whoever is nearest to a point (least: no nearer than that; but: not this one) */
  nearest(list, x, z, { most = 1e9, but = null, far = false } = {}) { let best = null, bd = far ? -1 : most; for (const b of list) { if (b === but || b.dead || b.gone) continue; const p = b.pos, d = Math.hypot(p.x - x, p.z - z) - (b.reach || 0); if (d > most) continue; if (far ? d > bd : d < bd) { bd = d; best = b; } } return best; }
  /** fn(body, distance, dx, dz) for everybody alive whose rim is within r of a point, whoever it is */
  round(x, y, z, r, fn) { for (const b of this.beasts) { if (!b.alive) continue; const dx = b.pos.x - x, dz = b.pos.z - z, d = Math.hypot(dx, dz) - b.radius; if (d < r && Math.abs(b.pos.y + b.height * 0.4 - y) < r * 0.6 + b.height * 0.6 + 0.6) fn(b, Math.max(0, d), dx, dz); } }
  /** everything loose within r: whoever walks or flies, whatever rolls */
  each(x, y, z, r) { return (fn) => loose(this.beasts, this.stage.physics.bodies, x, y, z, r, fn); }
  // ── doing ──
  /** in the course of what `of` did (it, or what put it there) */
  within(of, what, fn) { const C = this.chain, e = of && of.cause ? of.cause : null; return e ? C.in(e, fn) : fn(); }
  /** one blow, to whatever it is that can feel one */
  hit(b, force, by) { if (b.struck) b.struck(force, by); else if (b.strike) b.strike(force, { by }); }
  /** a blow to everybody within r: `force` close in, less further out. o: {but, half + dir: only within that angle of a heading, flat: the same all over} */
  strike(x, y, z, r, force, o = {}) {
    let n = 0; const hit = (b, d, dx, dz) => { if (b === o.but || (o.dir && Math.abs(N.angleDelta(Math.atan2(dx, dz), o.dir)) > o.half && d > 0.2)) return; const k = o.flat ? 1 : 1 - 0.55 * Math.min(1, d / r); this.hit(b, force * k, o.by); n++; };
    this.round(x, y, z, r, hit); for (const t of this.fixtures) if (!t.gone && t.struck) { const dx = t.pos.x - x, dz = t.pos.z - z, d = Math.hypot(dx, dz) - t.reach; if (d < r) hit(t, Math.max(0, d), dx, dz); } return n;
  }
  /** a shove to everything loose within r (o: blast's; only: to that one) */
  push(x, y, z, r, out, up = 0, o = {}) { blast(o.only ? (fn) => fn(o.only, 0, 0, 0, 1) : this.each(x, y, z, r), out, up, { rng: this.rng, ...o, shove: (t, vx, vy, vz) => { if (o.dir2 && Math.abs(N.angleDelta(Math.atan2(t.pos.x - x, t.pos.z - z), o.dir2)) > o.half) return; shove(t, vx, vy, vz); if (t.shoved) t.shoved(); } }); }
  /** it lets go of `units` of whatever element it is of round a point (of none: nothing comes) */
  gush(a, x, y, z, r, units, o = null) { const s = a.source; if (!s || !(units > 0)) return; s.release(x, y, z, r, a.nature, units, a, o); this.tell('gush', { el: a.nature, x, y, z, r, units, by: a }); }
  /** nobody stands where another stands: whoever does is shouldered aside, the lighter further — over an edge, if that is what is there */
  apart(dt) { const L = this.beasts, k = Math.min(1, dt * B.blow.shoulder); for (let i = 0; i < L.length; i++) { const a = L[i]; if (!a.alive || a.airborne || a.grip || a.bubble) continue; for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b.alive || b.airborne || b.grip || b.bubble) continue; const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz) || 0.01, o = a.radius + b.radius - d; if (o <= 0 || Math.abs(a.pos.y - b.pos.y) > (a.height + b.height) * 0.4) continue; const m = (o * k) / (a.mass + b.mass) / d; a.pos.x -= dx * m * b.mass; a.pos.z -= dz * m * b.mass; b.pos.x += dx * m * a.mass; b.pos.z += dz * m * a.mass; } } }
  /** nobody leaves the country, but where it ends in thin air, or in deep water (def.open: everywhere, or at (x, z)): whatever is at P, going V, comes back from it */
  fence(P, V) { const o = this.def.open; if (o && (o === true || o(P.x, P.z))) return; const F = B.field, X = F.w / 2 - 0.1, Z = F.d / 2 - 0.1; if (Math.abs(P.x) > X) { P.x = Math.sign(P.x) * X; V.x *= -0.4; } if (Math.abs(P.z) > Z) { P.z = Math.sign(P.z) * Z; V.z *= -0.4; } }
  // ── what a meeting leaves that is no element ──
  sow(at, units) { const S = B.seed; if (units < S.least || this.fixtures.filter((f) => f instanceof Seed && !f.gone).length >= S.most) return false; new Seed(this, at, units); return true; }
  bind(at, el, units) { const C = B.crystal; if (units < C.least || this.fixtures.filter((f) => f instanceof Gem && !f.gone).length >= C.most) return false; new Gem(this, at, el, units); return true; }
  // ── time ──
  step(dt = STEP) {
    if (this.ended && this.quiet > 6) return; this.time += dt; const E = this.exchange; this.weather.step(dt); E.step(dt); this.land.update(dt);
    if ((this.wayT -= dt) <= 0) { this.wayT = 0.5; this.find(); }
    for (let i = 0; i < this.fixtures.length; i++) { const f = this.fixtures[i]; if (!f.gone) f.update(dt); } for (let i = 0; i < this.beasts.length; i++) this.beasts[i].step(dt);
    for (const L of [this.shots, this.ties, this.whirls]) for (let i = 0; i < L.length; i++) if (!L[i].gone) L[i].step(dt);
    this.apart(dt); this.stage.physics.step(dt); for (const L of [this.fixtures, this.shots, this.ties, this.whirls]) for (let i = L.length - 1; i >= 0; i--) if (L[i].gone) L.splice(i, 1);
    if (this.ended) { this.quiet += dt; return; } const a = this.standing(0), b = this.standing(1); if (a && b && this.time < B.fight.over) return;
    this.ended = { won: !b && a ? true : !a ? false : this.left(0) > this.left(1), t: this.time, best: this.chain.best }; this.tell('end', this.ended);
  }
  /** how it stands, as one number: two battles that are the same have the same one */
  hash() { const h = new StateHash(); for (const b of this.beasts) { h.add(b.pos.x); h.add(b.pos.y); h.add(b.pos.z); h.add(b.hp); h.add(b.vessel.sum); } for (const f of this.fixtures) { h.add(f.pos.x); h.add(f.pos.z); h.add(f.vessel.sum); } h.add(this.land.sum); h.add(this.time); return h.value; }
  dispose() { this.land.dispose(); if (this.def.tide) this.stage.setLiquidOffset(this.def.tide.water || 0, 0); if (this.def.pieces) this.def.pieces.fallen.clear(); const P = this.stage.physics; P.onImpact = P.onKill = null; for (const b of [...P.bodies]) if (b.user && b.user.thing) P.remove(b); this.beasts.length = this.fixtures.length = this.shots.length = 0; }
}
