// Field — one land and everything that goes on on it: the ground, the weather, whoever has been set down there, whatever flies between them. It is the world the framework's rules run in, and
// it moves in even steps by a clock and a dice of its own, so the same company on the same land fights the same fight again.
// Whose side anybody is on is asked in three places here and nowhere else in what happens: whom one is after (`foes`, `furthest`), and who is left (`judge`).
// It draws nothing and makes no sound: it says what happens to `show` (show.js), and never asks it anything back.
import * as N from 'ningine';
import { Aftermath, Chain, Exchange, Soil, Vessel, blast, carries, loose, shove } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';
import { LAND, SEED, THING } from './matter.js';
import { Creature, useBody } from './creature.js';
import { letGo } from './habits.js';
import { rows } from './rows.js';
import { Sky } from './sky.js';
import { setDown } from './things.js';
const { THREE } = N;
export const STEP = 1 / 60;
const NOBODY = new Proxy({}, { get: () => () => {} }), clamp = N.clamp;

export class Field {
  /** land: what lands/ made (its stage definition, its weather) · stage: that definition, built · show: who draws what happens (none: nobody watches) */
  constructor(land, stage, show = null) { this.land = land; this.stage = stage; this.show = show || NOBODY; this.nav = stage.nav; this.floor = -14; this.nextId = 1; this.on = false; this.open(1); }
  /** an empty land, as it was before anybody came; `seed`: the dice of whatever happens on it next */
  open(seed) {
    const st = this.stage, ph = st.physics; if (this.things) for (const t of this.things) if (!t.gone) ph.remove(t.body); if (this.bits) for (const b of this.bits) ph.remove(b.body); st.ground.crusts.length = this.crusts ?? st.ground.crusts.length; this.crusts = st.ground.crusts.length; if (st.waters.length && this.sky && this.sky.level) st.setLiquidOffset(0, 0);
    this.seed = seed; this.rng = new N.RNG(seed); this.time = 0; this.footing = (this.footing || 0) + 1; this.over = null; this.overT = 0; this.beings = []; this.things = this.fixtures = []; this.shots = []; this.bits = []; this.nextId = 1;
    this.chain = new Chain(() => this.time, { heard: (e) => this.show.heard(e) }); this.exchange = new Exchange({ period: 0.5, carried: { fire: 1, steam: 1 }, drift: 2.5 });
    this.aftermath = new Aftermath(this, { rows: rows(this), least: B.reactions.least, seed: (at, n) => this.sprout(at, n), crystal: (at, el, n) => this.bind(at, el, n), tell: (rx, at, d, e) => this.show.reaction(rx, at, d, e) });
    this.soil = this.exchange.add(new Soil(this, LAND, { slick: B.matter.slick, tell: { froze: (f) => this.show.frozeOver(f), broke: (f) => this.show.broke(f), footing: () => { this.footing++; } } }));
    for (const el of ['water', 'lava']) { const s = this.exchange.sourceOf(LAND[el]); s.supply({ el: LAND[el].own, units: 1, every: el === 'lava' ? 0.6 : 1, by: s, reach: (n) => (n.soaksIn && n.soaksIn(el) ? 1 : 0) }); }
    this.sky = new Sky(this, this.land.sky); useBody(this);
  }
  /** everything a host is told to pass on (Vessel: onReact) comes through here */
  react(host, rx, d, event) { this.aftermath.react(host, rx, d, event); }
  groundAt(x, z) { return this.stage.yAt(x, z); }
  // ── who is there ──
  add(rec, side, x, z) { const c = new Creature(this, rec, side, x, z); this.beings.push(c); this.exchange.add(c); return c; }
  put(kind, x, z, o) { return setDown(this, kind, x, z, o); }
  foes(c) { return this.beings.filter((o) => o.alive && o.side !== c.side); }
  furthest(c, range) { let best = null, bd = 0; for (const o of this.foes(c)) { const d = c.gap(o); if (d < range && d > bd) { bd = d; best = o; } } return best; }
  /** is anybody at all within r of there? */
  near(x, z, r) { for (const o of this.beings) if (o.alive && Math.hypot(o.pos.x - x, o.pos.z - z) < r + o.radius) return true; return false; }
  // ── where things are ──
  /** the height of what one stands on there: the ground, or the liquid's face if it is too deep to stand in */
  surfaceAt(x, z, y) { const c = this.stage.ground.crustAt(x, z); return c > y ? c : y; }
  /** open water or melt within r of a point → {d, x, z, at, el, source} */
  liquidNear(x, z, r) { const st = this.stage, w = st.waters[0]; if (!w || w.frozen) return null; for (const q of [0, 0.5, 1]) for (let k = 0; k < (q ? 8 : 1); k++) { const px = x + Math.cos(k * 0.785) * r * q, pz = z + Math.sin(k * 0.785) * r * q, lq = Math.abs(px) < st.W / 2 && Math.abs(pz) < st.D / 2 ? st.liquidAt(px, pz) : null; if (lq && lq.depth > 0.1 && st.ground.crustAt(px, pz) < -1e8) return { d: r * q, x: px, z: pz, at: { x: px, y: lq.level, z: pz }, el: LAND[lq.kind].own, source: this.exchange.sourceOf(LAND[lq.kind]), _out: false }; } return null; }
  // ── what moves things: one shove for everything loose (the framework's), and who is in it ──
  loose(x, y, z, r, fn) { loose(this.beings, this.stage.physics.bodies, x, y, z, r, fn); }
  shove(t, vx, vy, vz) { if (t.user && t.user.event !== undefined) t.user.event = this.chain.now; shove(t, vx, vy, vz); }
  blast(x, y, z, r, out, up = out, o = null) { blast((fn) => this.loose(x, y, z, r, fn), out, up, { dir: o && o.dir, but: o && o.but, rng: this.rng, shove: (t, a, b, c) => this.shove(t, a, b, c) }); }
  /** a source lets go of `units` of an element at a point — every time one does, it is through here: wind let go is a gust besides, by its measure */
  release(S, x, y, z, r, el, units, by = null, o = null) { const n = S.release(x, y, z, r, el, units, by ?? this.chain.now); if (el === 'wind') this.blast(x, y, z, r, B.gust.out * units, B.gust.up * units, o); return n; }
  /** everybody and everything within r of a place that can be struck, whoever they are → fn(who, how far out, 0..1) */
  around(at, r, fn) { const see = (o) => { const d = Math.hypot(o.pos.x - at.x, o.pos.z - at.z) - (o.radius || 0.5); if (d < r && Math.abs(o.pos.y - at.y) < r + 1.6) fn(o, clamp(d / r, 0, 1)); }; for (const o of this.beings.slice()) if (o.alive) see(o); for (const f of this.things.slice()) if (!f.gone) see(f); }
  /** a blow that lands on a place: whoever is there is struck, the harder the nearer. by: whose weight it is — that is on nobody's toes but the others' */
  blow(x, y, z, r, force, by = null) { this.around({ x, y, z }, r, (o, q) => { if (o !== by) o.strike(force * (1 - 0.45 * q), { by, dx: o.pos.x - x, dz: o.pos.z - z }); }); }
  /** c has come among them: what clings to each passes to the other */
  touchAll(c, r) { const ex = this.exchange; for (const n of ex.nodes.slice()) if (n !== c && !n._out && !n.everywhere && ex.gap(n, c) < r - c.radius) { ex.touch(c, n); ex.touch(n, c); } }
  // ── what flies ──
  /** a lump of matter {el, units, from} thrown at somebody: it comes down where he will be. from: where it starts (default: the thrower's mouth) */
  lob(c, s, t, h, from = null) {
    const P = c ? { x: c.pos.x + Math.sin(c.yaw) * c.radius * 0.8, y: c.pos.y + c.height * 0.72, z: c.pos.z + Math.cos(c.yaw) * c.radius * 0.8 } : from, d = Math.hypot(t.pos.x - P.x, t.pos.z - P.z), T = c ? clamp(d / 11, 0.42, 1) : 0.85, lead = (t.went || 0) * T * 0.75; let x = t.pos.x + Math.sin(t.yaw || 0) * lead, z = t.pos.z + Math.cos(t.yaw || 0) * lead; const y0 = this.stage.yAt(x, z); if (y0 < -1e8) { x = t.pos.x; z = t.pos.z; } const g = this.stage.yAt(x, z), y = t.fly > 0 ? t.pos.y : g > -1e8 ? this.surfaceAt(x, z, g) : -1;
    const q = { a: P, b: { x, y, z }, p: { ...P }, t: 0, T, high: h.high ? 0 : 1.2 + d * 0.16, s, r: h.r * (c ? c.k : 1), h, by: c, event: this.chain.now, n: this.nextId++ }; this.shots.push(q); this.show.lobbed(q); return q;
  }
  /** a dart of green after whoever is nearest */
  fling(at, T) { let best = null, bd = T.reach; for (const o of this.beings) { const d = Math.hypot(o.pos.x - at.x, o.pos.z - at.z); if (o.alive && d < bd && d > 0.6) { bd = d; best = o; } } const n = at.host.vessel ? at.host.vessel.lift('quicken', 99) + at.host.vessel.lift('flora', 99) : 1; if (best) { const q = { p: { x: at.x, y: at.y + 0.5, z: at.z }, dart: best, T, units: n, t: 0, event: this.chain.now, s: { el: 'flora', units: n, from: null }, n: this.nextId++ }; this.shots.push(q); this.show.lobbed(q); } else this.exchange.spill(at.x, at.y, at.z, 2, 'flora', n, at.host); }
  fly(q, dt) {
    q.t += dt; if (q.dart) { const o = q.dart, dx = o.pos.x - q.p.x, dy = o.pos.y + o.height * 0.5 - q.p.y, dz = o.pos.z - q.p.z, l = Math.hypot(dx, dy, dz), st = q.T.speed * dt; if (l > st + 0.3 && q.t < 1.6 && o.alive) { q.p.x += (dx / l) * st; q.p.y += (dy / l) * st; q.p.z += (dz / l) * st; return false; } this.chain.in(q.event, () => { this.show.landed(q); if (o.alive) { o.strike(q.T.dmg, { rx: 'hyperbloom' }); o.take('flora', q.units, q.event); } else this.exchange.spill(q.p.x, q.p.y, q.p.z, 1.5, 'flora', q.units); }); return true; }
    const u = Math.min(1, q.t / q.T), { a, b, p } = q; p.x = a.x + (b.x - a.x) * u; p.z = a.z + (b.z - a.z) * u; p.y = a.y + (b.y - a.y) * u + Math.sin(u * Math.PI) * q.high; if (u < 1) return false;
    this.chain.in(q.event, () => { this.show.landed(q); const h = q.h, k = q.by ? q.by.much : 1; if (h.force) this.blow(b.x, b.y, b.z, q.r * 0.8, h.force * k); letGo(this, q.s, b.x, b.y + 0.15, b.z, q.r); if (h.up) this.blast(b.x, b.y, b.z, q.r * 0.9, h.up * 0.5, h.up); }); return true;
  }
  // ── what is left lying: crystals, and seeds. Both are matter: a small body, a vessel, a node ──
  bit(kind, m, at, r, mass, el, units) {
    const a = this.rng.next() * Math.PI * 2, b = new Bit(this, kind, m, r); b.body = this.stage.physics.add(new N.Body({ shape: 'sphere', radius: r, mass, pos: [at.x + Math.cos(a) * 0.4, at.y + r + 0.5, at.z + Math.sin(a) * 0.4], friction: 0.7, restitution: 0.35, angDamp: 0.4, buoyancy: 1.2, user: b })); b.pos = b.body.pos; b.body.vel.set(Math.cos(a) * 1.4, 3.6, Math.sin(a) * 1.4); b.vessel.take(el, units); b.event = this.chain.now; b.laid[el] = this.chain.now; this.bits.push(b); this.exchange.add(b); this.show.bit(b); return b;
  }
  closest(kind, at, join, ok) { let best = null, bd = join; for (const b of this.bits) { if (b.kind !== kind || b.gone) continue; const d = Math.hypot(b.pos.x - at.x, b.pos.y - at.y, b.pos.z - at.z); if (d < bd && ok(b)) { bd = d; best = b; } } return best; }
  /** stone has bound `units` of an element that lay there into a crystal, or into one of the same that lies close by → false: too little to hold together, or too many about already */
  bind(at, el, units) { const G = B.reactions.gem, m = THING.gem, near = this.closest('gem', at, G.join, (b) => b.vessel.wears === el && b.vessel.on(el) < m.hold(el) - 0.1); if (near) { near.vessel.take(el, units); return true; } if (units < G.min || this.bits.filter((b) => b.kind === 'gem').length >= G.max) return false; this.bit('gem', m, at, G.radius, G.mass, el, units); return true; }
  /** green has drunk: a knot of it, or one close by is so much the bigger → false likewise */
  sprout(at, units) { const S = B.reactions.seed, near = this.closest('seed', at, S.join, (b) => b.vessel.on('flora') < SEED.hold('flora') - 0.1); if (near) { near.vessel.take('flora', units); return true; } if (units < B.reactions.least || this.bits.filter((b) => b.kind === 'seed').length >= S.max) return false; this.bit('seed', SEED, at, 0.32, 0.7, 'flora', units); return true; }

  // ── time ──
  step(dt = STEP) {
    this.time += dt; this.sky.step(dt); for (const t of this.things) t.update(dt); for (const c of this.beings.slice()) c.update(dt); for (let i = this.shots.length - 1; i >= 0; i--) if (this.fly(this.shots[i], dt)) this.shots.splice(i, 1);
    for (let i = this.bits.length - 1; i >= 0; i--) { this.bits[i].update(dt); if (this.bits[i].gone) this.bits.splice(i, 1); } this.stage.physics.step(dt); this.soil.update(dt); this.exchange.step(dt); this.judge(dt);
  }
  /** is anybody left, of either side? → sets over: {won: true | false | null (nobody)} a moment after it is settled */
  judge(dt) { if (this.over) return; let a = 0, b = 0; for (const c of this.beings) if (c.alive) { if (c.side) b++; else a++; } if (a && b) return; if ((this.overT += dt) < 0.9) return; this.over = { won: a ? true : b ? false : null, time: this.time, story: this.chain.path() }; }
  /** the books: all the element there is, and all that was ever made (Exchange.books) */
  books() { let flying = 0; for (const q of this.shots) if (!q.s.from) flying += q.s.units; return { ...this.exchange.books(flying), born: Vessel.born }; }
  /** the whole state in one number: two fights are the same if this is, all the way */
  get print() { let h = 0; for (const c of this.beings) h = (h * 31 + c.pos.x * 1e3 + c.pos.z * 1e3 + c.hp) % 1e9; return h; }
}

/** a crystal or a seed: a small loose body with something in it */
class Bit {
  constructor(w, kind, m, r) { this.w = w; this.kind = kind; this.vessel = new Vessel(this, m); this.r = r; this.reach = r + 0.25; this.radius = r; this.height = r * 2; this.laid = {}; this.t = 0; this.gone = false; this.id = kind + w.nextId++; this.event = null; }
  get foot() { return this.pos.y - this.r; }
  take(el, units, src) { if (this.gone || this.t < 0.2) return 0; const C = this.w.chain, by = C.of(src, el), got = C.in(by, () => this.vessel.take(el, units)); if (got) { this.laid[el] = by; if (this.kind === 'seed') { if (this.vessel.on('fire') > 0) this.pop('burgeon'); else if (this.vessel.on('quicken') > 0) this.pop('hyperbloom'); } } return got; }
  onReact(rx, d) { this.w.react(this, rx, d); }
  update(dt) { this.t += dt; if (this.gone) return; this.vessel.update(dt); if (this.pos.y < this.w.floor || this.body.removed) { this.end(false); return; } if (this.kind === 'gem') { if (this.t > 1 && !(this.vessel.sum > 0.15)) this.end(); } else if (this.t > B.reactions.seed.life) this.pop('open'); }
  end(spill = true) { if (this.gone) return; this.gone = true; this.w.exchange.remove(this); this.w.stage.physics.remove(this.body); this.w.show.bitGone(this); if (spill) this.w.aftermath.burst(this); }
  /** a seed goes off: set off by fire or lightning that is a reaction like any other; left alone it only opens */
  pop(how) { if (this.gone) return; const w = this.w, S = B.reactions.seed, P = this.pos; w.chain.in(w.chain.now || this.event, () => { if (how === 'open') { w.show.opened(this); w.around({ x: P.x, y: P.y, z: P.z }, S.r, (o) => o.strike(S.dmg, { rx: 'bloom' })); } else w.aftermath.happen(this, how, { el: how === 'burgeon' ? 'fire' : 'volt', with: 'flora', amount: 1, vessel: this.vessel }); }); this.end(); }
}
carries(Bit);
