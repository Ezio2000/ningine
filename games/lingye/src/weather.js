// Weather — what a land does of itself. Every weather is a source, declared like any other (framework: Exchange.source), and everything it brings is written down against it. In calm it is a presence;
// after a while it turns, and goes on getting worse — for everybody alike, so that no battle ever stands still.
import { clamp, lerp } from 'ningine';
import { BALANCE as B, WEATHER as K } from './balance.js';
import { Rock } from './things.js';

export class Weather {
  /** kinds: names out of KINDS (lands.js says which a land has) */
  constructor(W, kinds) { this.W = W; this.kinds = [].concat(kinds || []); this.t = 0; this.fierce = 0; this.turned = false; this.clock = {}; this.all = this.kinds.map((k) => new KINDS[k](W, this)); }
  /** between its calm and its worst, of a pair of numbers */
  of(pair) { return lerp(pair[0], pair[1], this.fierce); }
  step(dt) { this.t += dt; this.fierce = clamp((this.t - B.fight.calm) / B.fight.fierce, 0, 1); if (!this.turned && this.fierce > 0) { this.turned = true; this.W.tell('weather', { kinds: this.kinds }); } for (const w of this.all) w.step(dt); }
  /** has it been so many seconds since this last happened? */
  due(key, every, dt) { const c = (this.clock[key] ?? every * 0.6) - dt; this.clock[key] = c <= 0 ? every : c; return c <= 0; }
  /** a place in the field, on the battle's dice */
  spot(k = 0.94) { const F = B.field, r = this.W.rng; return [r.range(-F.w / 2, F.w / 2) * k, r.range(-F.d / 2, F.d / 2) * k]; }
}
class Gale { constructor(W, C) { this.W = W; this.C = C; this.a = Math.atan2(W.exchange.wind.z, W.exchange.wind.x); }
  step(dt) { const { W, C } = this, o = K.gale, w = W.exchange.wind; this.a += Math.sin(C.t * 0.13) * 0.05 * dt; const v = C.of(o.wind) * (0.75 + 0.25 * Math.sin(C.t * 0.9)); w.x = Math.cos(this.a) * v; w.z = Math.sin(this.a) * v; if (C.due('gust', C.of(o.every), dt)) { const k = 0.35 + 0.65 * C.fierce, [x, z] = C.spot(); W.push(x, W.groundAt(x, z), z, 6, o.push * k * v, 1.6 * k, { dir: [Math.cos(this.a), Math.sin(this.a)] }); W.tell('blow', { x, z, dir: [Math.cos(this.a), Math.sin(this.a)], k }); } } }
class Rocks { constructor(W, C) { this.W = W; this.C = C; }
  step(dt) { const { W, C } = this, o = K.rocks; if (C.t > 5 && C.due('rock', C.of(o.every), dt)) { const [x, z] = C.spot(0.8), big = W.rng.next() < 0.35 + 0.4 * C.fierce, r = new Rock(W, x, z, big ? 'boulder' : 'pebble', W.groundAt(x, z) + 11); r.body.vel.set(W.rng.range(-3, 3), -4, W.rng.range(-3, 3)); r.thrown = r; W.tell('omen', { x, z, r: r.reach + 0.4, t: 0.7 }); } } }
class Storm { constructor(W, C) { this.W = W; this.C = C; this.sky = W.exchange.source('雨', ['water']); this.bolt = W.exchange.source('天雷', ['volt']); this.sky.supply({ el: 'water', get units() { return C.of(K.storm.rain); }, every: 1.1, reach: (n) => (n.everywhere || n.ground ? 0 : 1) }); }
  step(dt) {
    const { W, C } = this, o = K.storm; if (C.due('drop', 0.5, dt)) for (let i = 0; i < C.of(o.drops); i++) { const [x, z] = C.spot(); this.sky.release(x, W.groundAt(x, z), z, 1.2, 'water', 0.6); }
    if (this.mark && (this.mark.t -= dt) <= 0) { const m = this.mark; this.mark = null; const b = m.on && (m.on.alive || (!m.on.gone && !m.on.kind)) ? m.on : null, x = b ? b.pos.x : m.x, z = b ? b.pos.z : m.z, y = b ? b.pos.y : W.groundAt(x, z), e = W.chain.note('strike', { pos: { x, y, z } }); W.chain.in(e, () => { this.bolt.release(x, y + 0.3, z, 1.8, 'volt', o.volt, e); W.strike(x, y + 0.5, z, 1.4, o.force, {}); W.tell('bolt', { to: [x, y + (b ? b.height || 0.5 : 0), z] }); }); }
    if (!this.mark && C.t > 4 && C.due('bolt', C.of(o.bolt), dt)) { const [x, z] = C.spot(); let on = null, h = -1e9; for (const b of [...W.beasts, ...W.fixtures]) { if (b.dead || b.gone) continue; const d = Math.hypot(b.pos.x - x, b.pos.z - z), top = b.pos.y + (b.height || 1) - d * 0.35; if (top > h && d < 8) { h = top; on = b; } } this.mark = { on, x, z, t: 0.8 }; W.tell('omen', { on, x, z, r: 1.4, t: 0.8, volt: true }); }   // it picks out whatever stands highest thereabouts
  } }
class Damp { constructor(W, C) { this.W = W; this.C = C; this.mist = W.exchange.source('潮气', ['water']); this.grow = W.exchange.source('疯长', ['flora']); this.mist.supply({ el: 'water', get units() { return C.of(K.damp.mist); }, every: 1.4, reach: (n) => (n.everywhere || n.ground ? 0 : 1) }); }
  step(dt) { const { W, C } = this, o = K.damp; if (C.due('grow', C.of(o.grow), dt)) { const [x, z] = C.spot(); this.grow.release(x, W.groundAt(x, z) + 0.3, z, 1.9, 'flora', o.units); W.tell('gush', { el: 'flora', x, y: W.groundAt(x, z) + 0.3, z, r: 1.9, units: 0.6 }); } } }
class Cold { constructor(W, C) { this.W = W; this.C = C; this.air = W.exchange.source('寒气', ['ice']); const o = K.cold, warm = (n) => W.fixtures.some((f) => !f.gone && f.vessel.m.own === 'fire' && f.vessel.on('fire') > 0.4 && Math.hypot(f.pos.x - n.pos.x, f.pos.z - n.pos.z) < o.warm); this.air.supply({ el: 'ice', get units() { return C.of(o.units); }, every: o.every, reach: (n) => (n.everywhere || n.ground || warm(n) ? 0 : 1) }); }
  step() {} }
class Cinders { constructor(W, C) { this.W = W; this.C = C; this.hill = W.exchange.source('火山', ['fire']); this.on = []; }
  step(dt) { const { W, C } = this, o = K.cinders; if (C.due('cinder', C.of(o.every), dt)) { const [x, z] = C.spot(); this.on.push({ x, z, t: 0.9 }); W.tell('omen', { x, z, r: 1.1, t: 0.9, fire: true }); } for (let i = this.on.length - 1; i >= 0; i--) { const q = this.on[i]; if ((q.t -= dt) > 0) continue; this.on.splice(i, 1); const y = W.groundAt(q.x, q.z), e = W.chain.note('cinder', { pos: { x: q.x, y, z: q.z } }); W.chain.in(e, () => { this.hill.release(q.x, y + 0.2, q.z, 1.5, 'fire', o.units, e); W.strike(q.x, y + 0.3, q.z, 1.1, o.force, {}); W.tell('gush', { el: 'fire', x: q.x, y: y + 0.2, z: q.z, r: 1.5, units: o.units }); }); } } }
/** up here it is every weather in turn */
class Heaven { constructor(W, C) { this.W = W; this.C = C; this.all = [Gale, Rocks, Cinders, Damp].map((k) => new k(W, C)); this.i = 0; }
  step(dt) { this.i = Math.floor(this.C.t / K.heaven.turn) % this.all.length; this.all[0].step(dt); if (this.i) this.all[this.i].step(dt); } }
const KINDS = { gale: Gale, rocks: Rocks, storm: Storm, damp: Damp, cold: Cold, cinders: Cinders, heaven: Heaven };
