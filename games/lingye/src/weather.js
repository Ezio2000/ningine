// Weather — what a land does of itself. Every land does one great thing that no other does: a wind that goes over all of it, a sluice that opens, a tide, caps that burst out of the ground, ice that cracks from
// shore to shore, melt that wells up, a court that falls to pieces. One sees it coming; it comes again and again; and nobody can overlook it. None of it asks who stands where: it pushes, it gives
// an element, or it makes the ground another ground — what that comes to is what it would come to anywhere. Each is a source, declared like any other (framework: Exchange.source), and what it brings is written
// down against it. After a while it turns, and goes on getting worse — for everybody alike, so that no battle ever stands still.
import { clamp, lerp, smoothstep } from 'ningine';
import { GRAVITY, Site, leap, yields } from '@ningine/gameplay';
import { BALANCE as B, WEATHER as K } from './balance.js';
import { Bouncer } from './things.js';
const F = B.field;

export class Weather {
  /** kinds: names out of KINDS (lands.js says which a land has) */
  constructor(W, kinds) { this.W = W; this.kinds = [].concat(kinds || []); this.t = 0; this.fierce = 0; this.turned = false; this.clock = {}; this.all = this.kinds.map((k) => new KINDS[k](W, this, K[k])); }
  /** between its calm and its worst, of a pair of numbers */
  of(pair) { return Array.isArray(pair) ? lerp(pair[0], pair[1], this.fierce) : pair; }
  step(dt) { this.t += dt; this.fierce = clamp((this.t - B.fight.calm) / B.fight.fierce, 0, 1); if (!this.turned && this.fierce > 0) { this.turned = true; this.W.tell('weather', { kinds: this.kinds }); } for (const w of this.all) w.step(dt); }
  /** has it been so many seconds since this last happened? (first: how soon the first time) */
  due(key, every, dt, first = every * 0.6) { const c = (this.clock[key] ?? first) - dt; this.clock[key] = c <= 0 ? every : c; return c <= 0; }
  /** a place in the country, on the battle's dice */
  spot(k = 0.94) { const r = this.W.rng; return [r.range(-F.w / 2, F.w / 2) * k, r.range(-F.d / 2, F.d / 2) * k]; }
}

/** 长风: a gust that goes over the country from one end to the other, as a front. Whatever is loose goes with it, the lighter the further, and so does whatever burns; whoever stands close behind something much heavier hardly feels it */
class Gale {
  constructor(W, C, o) { Object.assign(this, { W, C, o, on: null, src: W.exchange.source('长风', ['wind']) }); const w = W.exchange.wind, l = Math.hypot(w.x, w.z) || 1; this.dir = [w.x / l, w.z / l]; }
  /** is there something upwind of it that takes the brunt? */
  lee(t) { const [ux, uz] = this.dir, W = this.W, hid = (o, r, m) => { if (o === t || !(m > t.mass * 2.5)) return false; const dx = t.pos.x - o.pos.x, dz = t.pos.z - o.pos.z, a = dx * ux + dz * uz; return a > 0 && a < r + 1.9 && Math.abs(dx * uz - dz * ux) < r + 0.15; }; return W.beasts.some((b) => b.alive && !b.airborne && hid(b, b.radius, b.mass)) || W.stage.physics.bodies.some((b) => hid(b, b.half ? b.half[0] : b.radius, b.invMass > 0 ? b.mass : 99)); }
  step(dt) {
    const { W, C, o, dir: [ux, uz] } = this, w = W.exchange.wind, far = Math.abs(ux) * F.w / 2 + Math.abs(uz) * F.d / 2; let v = C.of(o.wind) * (0.8 + 0.2 * Math.sin(C.t * 0.9));
    if (!this.on && C.due('gale', C.of(o.every), dt, o.first)) { this.on = { s: -far - 1 - o.pace * o.warn, met: new Set(), pace: o.pace }; W.tell('front', { dir: this.dir, from: -far - 1, to: far + 2, pace: o.pace, warn: o.warn, k: 1 + C.fierce * 0.5, front: this.on }); }
    const G = this.on; if (G) {
      G.s += o.pace * dt; if (G.s > -far) { v += o.blows * smoothstep(-far, -far + 2, G.s) * (1 - smoothstep(far + 1, far + 4, G.s)); const hit = (t, take) => { const u = t.pos.x * ux + t.pos.z * uz; if (u > G.s || u < G.s - o.deep || G.met.has(t)) return; G.met.add(t); const k = this.lee(t) ? 0.25 : 1; W.push(t.pos.x, t.pos.y, t.pos.z, 0.05, C.of(o.push) * k, C.of(o.up) * k, { dir: this.dir, only: t }); if (take && k === 1) this.src.give(take, 'wind', o.units); }; for (const b of W.beasts) if (b.alive && !b.bubble && !b.grip) hit(b, b); for (const b of W.stage.physics.bodies) if (b.invMass > 0) hit(b, b.user && b.user.thing); }
      if (G.s > far + 4) this.on = null;
    } w.x = ux * v; w.z = uz * v;
  }
}
/** 涨落: a liquid rises, stands a while, and goes down again: what it covers is that liquid for as long as it does. Where it runs it takes along whoever stands in it. The land says which of its waters it is, how high it comes, and which way it runs (lands.js: tide) */
class Tide {
  constructor(W, C, o) { Object.assign(this, { W, C, o, d: W.def.tide, k: 0, was: -1, phase: 0, t: o.first, told: false, wait: 0 }); this.el = this.d.el; this.src = W.exchange.source(this.d.name, [this.el]); }
  step(dt) {
    const { W, C, o, d } = this; this.t -= dt; if (!this.phase && !this.told && this.t <= o.warn) { this.told = true; W.tell('rise', { el: this.el, warn: o.warn, tide: this }); }
    if (this.t <= 0) { this.phase = (this.phase + 1) % 4; this.t = [C.of(o.every), o.rise, C.of(o.holds), o.fall][this.phase]; if (!this.phase) this.told = false; if (this.phase === 1) { this.e = W.chain.note('tide', { pos: { x: 0, y: 0, z: 0 } }, { el: this.el }); W.tell('risen', { el: this.el, tide: this }); } if (this.phase === 3) W.tell('ebb', { el: this.el, tide: this }); }
    const p = this.phase, u = p === 1 ? 1 - this.t / o.rise : p === 2 ? 1 : p === 3 ? this.t / o.fall : 0; this.k = u * u * (3 - 2 * u);
    if (Math.abs(this.k - this.was) > 1e-4) { this.was = this.k; W.stage.setLiquidOffset(d.water || 0, d.high * this.k); this.wait = Math.max(this.wait, 0.01); }
    if (this.wait > 0 && (this.wait -= dt) <= 0) { this.wait = Math.abs(this.was - (p === 2 || p === 1 ? 1 : 0)) > 1e-3 ? 0.15 : 0; const over = this.el === 'fire' ? 'lava' : 'water', give = (q, u) => W.chain.in(this.e, () => this.src.give(q, this.el, u, this.e)); W.land.survey((q, now) => { if (now === over) give(q, o.units); }, (q, was) => { if (was === over) give(q, o.leaves); }); }
    if (d.runs && this.k > 0.2) for (const b of W.beasts) { if (!b.alive || b.airborne || !b.wade || b.fly) continue; const v = d.runs(b.pos.x, b.pos.z); if (!v) continue; const f = o.runs * this.k * yields(b.mass) * dt; b.vel.x += v[0] * f; b.vel.z += v[1] * f; if (Math.hypot(b.vel.x, b.vel.z) > 3.2 && (b.act || b.drive)) { b.act = b.drive = null; b.cool = Math.max(b.cool, 0.7); } }
  }
}
/** 惊雷: rain, and lightning that picks out whatever stands highest */
class Storm {
  constructor(W, C, o) { Object.assign(this, { W, C, o, mark: null, sky: W.exchange.source('雨', ['water']), bolt: W.exchange.source('天雷', ['volt']) }); this.sky.supply({ el: 'water', get units() { return C.of(o.rain); }, every: 1.1, reach: (n) => (n.everywhere || n.ground ? 0 : 1) }); }
  step(dt) {
    const { W, C, o } = this;
    if (this.mark && (this.mark.t -= dt) <= 0) { const m = this.mark; this.mark = null; const b = m.on && !m.on.dead && !m.on.gone ? m.on : null, x = b ? b.pos.x : m.x, z = b ? b.pos.z : m.z, y = b ? b.pos.y : W.groundAt(x, z), e = W.chain.note('strike', { pos: { x, y, z } }); W.chain.in(e, () => { this.bolt.release(x, y + 0.3, z, o.r, 'volt', o.volt, e); W.strike(x, y + 0.5, z, 1.2, o.force, {}); W.tell('bolt', { to: [x, y + (b ? b.height || 0.5 : 0), z] }); }); }
    if (!this.mark && C.due('bolt', C.of(o.every), dt, o.first)) { const [x, z] = C.spot(); let on = null, h = -1e9; for (const b of [...W.beasts, ...W.fixtures]) { if (b.dead || b.gone) continue; const d = Math.hypot(b.pos.x - x, b.pos.z - z), top = b.pos.y + (b.height || 1) - d * 0.35; if (top > h && d < 6) { h = top; on = b; } } this.mark = { on, x, z, t: o.warn }; W.tell('omen', { on, x, z, r: 1.4, t: o.warn, volt: true }); }
  }
}
/** 冒菇: a cap bursts out of the ground, as often as not under somebody's feet; and there it stands for a while, and whoever treads on it goes up again */
class Sprout {
  constructor(W, C, o) { Object.assign(this, { W, C, o, on: [], src: W.exchange.source('疯长', ['flora']), mist: W.exchange.source('潮气', ['water']) }); this.mist.supply({ el: 'water', get units() { return C.of(o.mist); }, every: 1.4, reach: (n) => (n.everywhere || n.ground ? 0 : 1) }); }
  step(dt) {
    const { W, C, o } = this;
    if (C.due('sprout', C.of(o.every), dt, o.first)) for (let i = 0; i < 1 + Math.round(C.fierce); i++) { const low = W.beasts.filter((b) => b.alive && !b.airborne && !b.fly), b = low.length && W.rng.next() < 0.6 ? W.rng.pick(low) : null; for (let k = 0; k < 8; k++) { const [x, z] = b && !k ? [b.pos.x, b.pos.z] : C.spot(0.9), s = W.stage.surfAt(x, z); if (!s || !(W.stage.walkCost(s, x, z) > 0) || W.fixtures.some((f) => !f.gone && Math.hypot(f.pos.x - x, f.pos.z - z) < 2) || this.on.some((q) => Math.hypot(q.x - x, q.z - z) < 2)) continue; this.on.push({ x, z, t: o.warn }); W.tell('swell', { x, z, t: o.warn }); break; } }
    for (let i = this.on.length - 1; i >= 0; i--) { const q = this.on[i]; if ((q.t -= dt) > 0) continue; this.on.splice(i, 1); const { x, z } = q, y = W.groundAt(x, z), e = W.chain.note('sprout', { pos: { x, y, z } }); W.chain.in(e, () => { W.push(x, y, z, o.r, o.out, o.up, {}); this.src.release(x, y + 0.3, z, 1.7, 'flora', o.units, e); const old = W.fixtures.filter((f) => f instanceof Bouncer && f.lasts && !f.gone); if (old.length >= o.most) old[0].go('sunk'); new Bouncer(W, x, z, { lasts: o.lasts }); W.tell('sprung', { x, y, z }); }); }
  }
}
/** 裂冰: the sheet cracks from one shore to the other, and along the crack there is no ice any more. What is open closes again: it is cold enough for that */
class Crack {
  constructor(W, C, o) { Object.assign(this, { W, C, o, on: null, air: W.exchange.source('寒气', ['ice']) }); this.air.supply({ el: 'ice', get units() { return C.of(o.cold); }, every: 1.6, reach: (n) => (n.everywhere || n.ground || W.fixtures.some((f) => !f.gone && f.vessel.m.own === 'fire' && f.vessel.on('fire') > 0.4 && Math.hypot(f.pos.x - n.pos.x, f.pos.z - n.pos.z) < 3) ? 0 : 1) }); }
  step(dt) {
    const { W, C, o } = this, r = W.rng;
    if (!this.on && C.due('crack', C.of(o.every), dt, o.first)) { const a = r.range(-0.6, 0.6) + (r.next() < 0.35 ? Math.PI / 2 : 0), x0 = r.range(-5, 5), z0 = r.range(-4, 4), pts = []; let bend = 0; for (let s = -18; s <= 18; s += 0.6) { bend = clamp(bend + r.range(-0.4, 0.4), -1.2, 1.2); const x = x0 + Math.cos(a) * s - Math.sin(a) * bend, z = z0 + Math.sin(a) * s + Math.cos(a) * bend, q = W.land.at(x, z); if (q && q.over === 'ice') pts.push([x, z]); } if (pts.length > 4) { this.on = { pts, t: o.warn }; W.tell('crack', { pts, t: o.warn }); } }
    if (this.on && (this.on.t -= dt) <= 0) { const { pts } = this.on, m = pts[pts.length >> 1], e = W.chain.note('crack', { pos: { x: m[0], y: 0, z: m[1] } }); this.on = null; W.chain.in(e, () => { let n = 0; for (const [x, z] of pts) W.land.near(x, z, o.wide, (q) => { if (q.over === 'ice') { q.vessel.draw('ice', 99); n++; } }); W.tell('cracked', { pts, n }); }); }
    if (C.due('heal', 0.6, dt)) W.land.near(0, 0, F.w * 0.6, (q) => { if (q.over === 'water' && q.afloat && !q.solid) this.air.give(q, 'ice', o.heals); });
  }
}
/** 崩台: a piece of the rim of what still stands trembles, and falls. The middle holds. (def.pieces: lands.js — {all: [{id, x, z, r, by: those beside it}], fallen, holds}) */
class Crumble {
  constructor(W, C, o) { Object.assign(this, { W, C, o, on: [], P: W.def.pieces }); }
  stands(c) { return !this.P.fallen.has(c.id) && !this.on.some((q) => q.c === c); }
  /** those at the rim: some side of them is open already */
  rim() { return this.P.all.filter((c) => this.stands(c) && !this.P.holds.has(c.id) && (c.rim || c.by.some((o) => !this.stands(o)))); }
  step(dt) {
    const { W, C, o, P } = this;
    if (C.due('crumble', C.of(o.every), dt, o.first)) { const L = this.rim(); for (let i = 0; i < o.many && L.length; i++) { const on = L.filter((c) => W.beasts.some((b) => b.alive && !b.airborne && P.at(b.pos.x, b.pos.z) === c)), c = on.length && W.rng.next() < 0.5 ? W.rng.pick(on) : W.rng.pick(L); L.splice(L.indexOf(c), 1); this.on.push({ c, t: o.warn + i * 0.35 }); W.tell('loose', { c, t: o.warn + i * 0.35 }); } }
    for (let i = this.on.length - 1; i >= 0; i--) { const q = this.on[i]; if ((q.t -= dt) > 0) continue; this.on.splice(i, 1); P.fallen.add(q.c.id); W.land.survey(); W.footing(); for (const f of W.fixtures) if (!f.gone && !f.body && P.at(f.pos.x, f.pos.z) === q.c) f.go('fell'); for (const b of W.stage.physics.bodies) if (b.invMass > 0) b.wake(); W.tell('fell', { c: q.c }); }
  }
}
/**
 * 托: under the isle the wind goes up, along its side and in over the edge. Whatever has gone over that edge falls into it, and if it is light enough it is borne straight up again, and in, and comes down hard on what is
 * left of the isle; what is heavier falls through. (So it is a trade: what is light is soon over the edge and soon back, what is heavy is hard to move, and gone if it goes)
 */
class Lift {
  constructor(W, C, o) { const st = W.stage; Object.assign(this, { W, o, on: new Set(), left: new Site((x, z) => { const s = st.surfAt(x, z); return !!s && st.walkCost(s, x, z) > 0; }, { step: 0.6, turns: 16 }) }); }
  step() { const { W } = this; for (const b of W.beasts) if (b.alive && !b.bubble && !b.grip) this.bear(b); for (const b of W.stage.physics.bodies) if (b.invMass > 0) this.bear(b); }
  bear(t) {
    const { W, o, on } = this, P = t.pos, V = t.vel; if (P.y < -o.deep && V.y <= 0 && t.mass <= o.bears) { leap(t, P.x, 0, P.z, o.over); if (t.shoved) t.tossed = true; on.add(t); W.tell('borne', { a: t }); }
    else if (P.y > 0.3 && on.delete(t)) { const q = this.left.near(P.x * o.home, P.z * o.home, 0, { far: o.far }); if (q) { const T = (V.y + Math.sqrt(Math.max(0, V.y * V.y + 2 * GRAVITY * P.y))) / GRAVITY; V.x = (q.x - P.x) / T; V.z = (q.z - P.z) / T; } }
  }
}
/** what sort of thing each of them is, for whoever has to say so with a sign */
export const SORT = { gale: 'wind', breeze: 'wind', sluice: 'water', surf: 'water', melt: 'fire', storm: 'volt', sprout: 'flora', crack: 'ice', crumble: 'wind', lift: 'wind' };
const KINDS = { gale: Gale, breeze: Gale, sluice: Tide, surf: Tide, melt: Tide, storm: Storm, sprout: Sprout, crack: Crack, crumble: Crumble, lift: Lift };
