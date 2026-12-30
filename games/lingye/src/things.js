// Things: what lies about in a land, what may be found and set down there, and what a deed leaves standing. Each is a thing of matter like everything else (framework: evolve/fixture) — its state is
// what it holds, and what the elements do to it is what they do to anything. All that is said here is what a thing does with what it holds. Whatever is loose rolls, is blown about, and is thrown.
import * as N from 'ningine';
import { Fixture, Vessel, carries } from '@ningine/gameplay';
import { BALANCE as B, THINGS as T } from './balance.js';
import { THING } from './matter.js';
const { THREE } = N, TAU = Math.PI * 2;

class Thing extends Fixture {
  constructor(W, o) { super(W, o); this.look = o.look || o.env; this.t = 0; this.cause = W.chain.now; this.laid = {}; this.yaw = o.yaw ?? W.rng.next() * TAU; W.tell('thing', { t: this }); }
  /** it is no more: what it held is let go of where it stood */
  go(how = null) { if (this.gone) return; this.gone = true; this.world.aftermath.burst(this); this.world.exchange.remove(this); if (this.body) this.world.stage.physics.remove(this.body); this.world.tell('gone', { t: this, how }); }
  take(el, units, src) { if (this.gone) return 0; const got = this.vessel.take(el, units), by = got > 0 ? this.world.chain.of(src, el) : null; if (by) this.laid[el] = by; return got; }
  update(dt) { this.t += dt; this.vessel.update(dt); if (!this.gone && this.tick) this.tick(dt); }
  /** the k-th time so many seconds have gone by */
  due(every, dt) { return Math.floor(this.t / every) !== Math.floor((this.t - dt) / every); }
}
/** something that rolls: a ball of matter in the world's physics, which is also a node of the exchange */
class Loose extends Thing {
  constructor(W, o) {
    super(W, o); const r = o.r, y = o.at ?? this.y + r + 0.05; this.reach = r; this.height = r * 2; this.body = W.stage.physics.add(new N.Body({ shape: 'sphere', radius: r, mass: o.mass, pos: [o.x, y, o.z], friction: 0.8, restitution: o.bounce ?? 0.25, rollDamp: o.roll ?? 0.5, buoyancy: o.floats ?? 0.6, user: { kind: 'thing', thing: this } })); this.pos = this.body.pos;
  }
  get x() { return this.body ? this.body.pos.x : this._x; } set x(v) { this._x = v; }
  get z() { return this.body ? this.body.pos.z : this._z; } set z(v) { this._z = v; }
  get foot() { return this.pos.y - this.reach; }
  /** what it runs into feels it (Battle.moves.struck); and once it has been thrown it comes down on somebody or something */
  tick() { if (this.thrown && this.body.grounded && this.t > 0.2) { const by = this.thrown; this.thrown = null; this.world.within(by, 'thrown', () => { this.world.strike(this.pos.x, this.pos.y, this.pos.z, this.reach + 0.9, 12, { by, but: by }); this.world.tell('knock', { x: this.pos.x, y: this.pos.y, z: this.pos.z, k: 1.2 }); }); } if (this.lasts && this.t > this.lasts) { this.go('crumbled'); return; } if (this.wake) this.wake(); }   // (lasts: what a deed has knocked loose does not lie about for ever)
}
carries(Loose);

// ── what may be found, and set down ──
class Firebloom extends Thing { constructor(W, x, z) { super(W, { env: 'firebloom', mat: THING.firebloom, x, z, h: 0.5, reach: T.firebloom.reach }); this.pours(T.firebloom.every); } }
/** a bowl of coals somebody keeps burning */
class Brazier extends Thing { constructor(W, x, z) { super(W, { env: 'brazier', mat: THING.firebloom, x, z, h: 1.0, reach: T.brazier.reach, yaw: 0 }); this.height = 1.7; this.pours(T.brazier.every); this.body = W.stage.physics.add(new N.Body({ shape: 'box', half: [0.9, 0.7, 0.9], mass: 0, pos: [x, this.y + 0.7, z], user: { kind: 'thing', thing: this } })); } }
class Spring extends Thing {
  constructor(W, x, z) { super(W, { env: 'spring', mat: THING.spring, x, z, h: 0.2, reach: T.spring.reach }); }
  tick(dt) { if (this.due(T.spring.every, dt) && this.vessel.on('water') > 0.4) this.source.release(this.x, this.y + 0.2, this.z, T.spring.r, 'water', T.spring.units, this, { skip: (n) => n === this }); }
}
class Frostbloom extends Thing {
  constructor(W, x, z) { super(W, { env: 'frostbloom', mat: THING.frostbloom, x, z, h: 0.4, reach: T.frostbloom.reach }); }
  tick(dt) { if (this.due(T.frostbloom.every, dt) && this.vessel.on('ice') > 0.4) { this.source.release(this.x, this.y + 0.3, this.z, T.frostbloom.r, 'ice', T.frostbloom.units, this, { skip: (n) => n === this }); this.world.tell('gush', { el: 'ice', x: this.x, y: this.y + 0.3, z: this.z, r: T.frostbloom.r, units: 0.3, by: this }); } }
}
class Voltbloom extends Thing {
  constructor(W, x, z) { super(W, { env: 'voltbloom', mat: THING.voltbloom, x, z, h: 0.5, reach: T.voltbloom.reach }); }
  tick(dt) { if (!this.due(T.voltbloom.every, dt) || !(this.vessel.on('volt') > 0.8)) return; const W = this.world, b = W.nearest([...W.beasts, ...W.fixtures.filter((f) => f !== this && f.reach > 0.2)], this.x, this.z, { most: T.voltbloom.r }); if (!b) return; this.vessel.lift('volt', 1); this.source.give(b, 'volt', T.voltbloom.units, this); W.tell('arc', { from: [this.x, this.y + 0.9, this.z], to: [b.pos.x, b.mid ?? b.pos.y + 0.4, b.pos.z], big: true }); }
}
class Windseed extends Thing {
  constructor(W, x, z) { super(W, { env: 'windseed', mat: THING.windseed, x, z, h: 0.7, reach: T.windseed.reach }); }
  tick(dt) { if (!this.due(T.windseed.every, dt)) return; const o = T.windseed, W = this.world; W.push(this.x, this.y, this.z, o.r, o.out, o.up); this.source.release(this.x, this.y + 0.5, this.z, o.r, 'wind', o.units, this, { skip: (n) => n === this }); W.tell('gust', { x: this.x, y: this.y + 0.6, z: this.z, r: o.r, el: 'wind', all: true }); }
}
/** whoever treads on it is thrown up. lasts: so many seconds, and it is gone again (0: it stays) */
export class Bouncer extends Thing {
  constructor(W, x, z, o = {}) { super(W, { env: 'bouncer', mat: THING.shroom, x, z, h: 0.3, reach: 0.4, look: o.look || 'bouncer', yaw: 0 }); this.r = o.r || T.bouncer.r; this.bent = 0; this.lasts = o.lasts || 0; }
  tick(dt) { if (this.lasts && this.t > this.lasts) { this.go('sunk'); return; } this.bent = Math.max(0, this.bent - dt * 3); const W = this.world, o = T.bouncer; for (const b of W.beasts) if (b.alive && !b.airborne && !b.fly && !b.drive && Math.hypot(b.pos.x - this.x, b.pos.z - this.z) < this.r && b.mass < 12) { const k = Math.max(0.7, Math.sqrt(b.mass)); b.heave(Math.sin(b.yaw) * o.out * k, o.up * k, Math.cos(b.yaw) * o.out * k); this.bent = 1; W.tell('boing', { t: this, a: b }); } for (const q of W.stage.physics.bodies) if (q.invMass > 0 && q.vel.y < 1 && Math.hypot(q.pos.x - this.x, q.pos.z - this.z) < this.r && Math.abs(q.pos.y - this.y - 0.6) < q.radius + 0.4) { q.wake(); q.vel.y = 7; this.bent = 1; } }
}
/** a stone somebody stood up long ago: nothing else there is as high, and lightning knows it */
class Menhir extends Thing { constructor(W, x, z) { super(W, { env: 'menhir', mat: THING.rock, x, z, h: 1.2, reach: 0.75, yaw: 0 }); this.height = 2.9; this.body = W.stage.physics.add(new N.Body({ shape: 'box', half: [0.65, 1.45, 0.65], mass: 0, pos: [x, this.y + 1.45, z], user: { kind: 'thing', thing: this } })); } }
class Berrybush extends Thing {
  constructor(W, x, z) { super(W, { env: 'berrybush', mat: THING.berrybush, x, z, h: 0.4, reach: T.berrybush.reach }); }
  struck(f, by) { if (f > T.berrybush.breaks) this.blow(by); }
  onSpent() { this.blow(null); }
  blow(by) { if (this.gone) return; const o = T.berrybush, W = this.world, e = W.chain.note('pop', this, null, this.laid.fire, by && by.cause); this.cause = e; W.chain.in(e, () => { this.go('pop'); W.strike(this.x, this.y + 0.4, this.z, o.r, o.force, { by: this }); W.push(this.x, this.y, this.z, o.r, o.out, o.up); }); }
}
/** a boulder, or a pebble — or anything else that is only a stone */
export class Rock extends Loose { constructor(W, x, z, size = 'boulder', at = null, lasts = 0) { const o = T[size]; super(W, { env: 'boulder', look: 'boulder', mat: THING.rock, x, z, r: o.r, mass: o.mass, at, roll: 0.35 }); this.lasts = lasts; } }

// ── what a meeting leaves ──
/** what is green, and has drunk: it lies there a while and bursts. With fire in it, it goes off at once, and worse; with a charge in it, it flies at somebody */
export class Seed extends Loose {
  constructor(W, at, units) { const q = W.rng.next() * TAU; super(W, { env: 'seed', mat: THING.seed, x: at.x + Math.cos(q) * at.r * 0.6, z: at.z + Math.sin(q) * at.r * 0.6, at: at.y + 0.7, r: 0.27, mass: 0.5, floats: 1.5, roll: 0.9 }); this.units = units; this.vessel.in.flora = units; this.body.vel.set(Math.cos(q) * 2.4, 4, Math.sin(q) * 2.4); this.fuse = B.seed.fuse * W.rng.range(0.85, 1.2); }
  onTurn(t) { if (t.to === 'sprout') this.off('hyperbloom'); }
  onSpent() { this.off('burgeon'); }
  wake() { if (this.t > this.fuse) this.off('burst'); }
  off(rx) { if (this.gone) return; const W = this.world; if (rx !== 'hyperbloom') { W.aftermath.happen(this, rx, { amount: this.units, el: 'fire', with: 'flora' }); this.go(rx); return; } const o = B.rows.hyperbloom, b = W.nearest(W.beasts, this.pos.x, this.pos.z, { most: o.reach }), e = W.chain.note(rx, this, null, this.laid.volt); this.go(rx); if (b) W.chain.in(e, () => new Shot(W, { by: null, from: [this.pos.x, this.pos.y + 0.4, this.pos.z], chase: b, pace: o.pace, look: 'sprout', r: 0.4, hit: (who, x, y, z) => { W.strike(x, y, z, 0.9, o.force * (0.7 + 0.3 * this.units), {}); W.tell('react', { rx: 'hyperbloom', at: { x, y, z, mid: y, top: y + 0.5, r: 0.8 }, d: {}, e }); } })); }
}
/** an element that has set: it rolls, and it breaks — and then what was in it is back in the world */
export class Gem extends Loose {
  constructor(W, at, el, units) { const q = W.rng.next() * TAU; super(W, { env: 'gem', mat: THING.gem(el), x: at.x + Math.cos(q) * at.r * 0.5, z: at.z + Math.sin(q) * at.r * 0.5, at: at.y + 0.8, r: 0.32, mass: 1.1, roll: 0.5 }); this.el = el; this.vessel.in[el] = units; this.body.vel.set(Math.cos(q) * 2.2, 4.5, Math.sin(q) * 2.2); }
  struck(f, by) { if (f > B.crystal.breaks && this.t > 0.6) { this.cause = (by && by.cause) || this.cause; this.world.within(this, 'broke', () => this.go('broke')); } }
}
// ── what a deed leaves standing ──
class Standing extends Thing {
  constructor(W, o) { super(W, o); this.hp = o.hp; this.body = W.stage.physics.add(new N.Body({ shape: 'box', half: [o.wide, o.high / 2, o.wide], mass: 0, pos: [o.x, this.y + o.high / 2, o.z], user: { kind: 'thing', thing: this } })); }
  struck(f, by) { if ((this.hp -= f) <= 0) this.world.within(by, 'broke', () => this.go('broke')); }
}
export class Bamboo extends Standing { constructor(W, x, z, m) { super(W, { env: 'bamboo', mat: THING.bamboo, x, z, h: 0.8, reach: T.bamboo.reach, hp: T.bamboo.hp * m, wide: 0.42, high: 2.4 }); } onSpent() { this.go('burnt'); } }
export class Pillar extends Standing {
  constructor(W, x, z, d, m, by) { const old = W.fixtures.filter((f) => f instanceof Pillar && !f.gone); if (old.length >= d.most) old[0].go('sunk'); super(W, { env: 'pillar', mat: THING.rock, x, z, h: 1.0, reach: T.pillar.reach, hp: d.hp * m, wide: 0.45, high: 2.2 }); this.until = d.stands; this.by = by; }
  tick() { if (this.t > this.until) this.go('sunk'); }
}
const KINDS = { firebloom: Firebloom, spring: Spring, frostbloom: Frostbloom, voltbloom: Voltbloom, windseed: Windseed, bouncer: Bouncer, berrybush: Berrybush, menhir: Menhir, brazier: Brazier };
export function setDown(W, kind, x, z, o) { return kind === 'boulder' ? new Rock(W, x, z) : new KINDS[kind](W, x, z, o); }

// ── what is on its way ──
/** something thrown or shot: it flies until it meets somebody or something. to: a point it is lobbed at (high: how high), vel + g: just let go, chase: it follows that one */
export class Shot {
  constructor(W, o) {
    Object.assign(this, o); this.W = W; this.t = 0; this.gone = false; const a = o.by; this.pos = new THREE.Vector3(...(o.from || [a.pos.x, a.pos.y + a.height * 0.75, a.pos.z])); this.vel = new THREE.Vector3(); this.start = this.pos.clone(); this.cause = W.chain.now; this.g = o.g ?? 0;
    if (o.to) { const dx = o.to.x - this.pos.x, dz = o.to.z - this.pos.z, l = Math.hypot(dx, dz), t = Math.max(0.45, l / 12) * (0.6 + 0.4 * (o.high || 1)), y1 = W.groundAt(o.to.x, o.to.z), dy = (y1 < -1e8 ? this.pos.y - 1 : y1 + 0.4) - this.pos.y; this.g = 20; this.vel.set(dx / t, dy / t + 10 * t, dz / t); } else if (o.vel) this.vel.set(...o.vel); W.shots.push(this); W.tell('shot', { s: this });
  }
  step(dt) {
    const P = this.pos, V = this.vel, W = this.W; this.t += dt; if (this.chase) { const b = this.chase; if (!b.alive) { this.end(null); return; } V.set(b.pos.x - P.x, b.mid - P.y + Math.max(0, 1.6 - this.t * 3), b.pos.z - P.z).normalize().multiplyScalar(this.pace * Math.min(1, 0.4 + this.t * 1.5)); } else { V.y -= this.g * dt; const w = W.exchange.wind, k = this.light || 0; V.x += w.x * k * dt; V.z += w.z * k * dt; }
    P.addScaledVector(V, dt); for (const b of W.beasts) { if (!b.alive || (b === this.by && this.t < 0.5)) continue; const dx = b.pos.x - P.x, dy = b.mid - P.y, dz = b.pos.z - P.z, r = b.radius + this.r; if (dx * dx + dz * dz < r * r && Math.abs(dy) < b.height * 0.5 + this.r) { this.end(b); return; } }
    for (const f of W.fixtures) { if (f.gone || f.reach < 0.25) continue; const dx = f.pos.x - P.x, dz = f.pos.z - P.z, r = f.reach * 0.8 + this.r; if (dx * dx + dz * dz < r * r && Math.abs(f.pos.y - P.y) < (f.body && f.body.half ? f.body.half[1] : 0.6) + this.r) { this.end(f); return; } }
    const y = W.groundAt(P.x, P.z); if (P.y < y + this.r * 0.5) { P.y = y + this.r * 0.5; this.end(null); return; } if (this.t > 6 || P.y < -30 || (this.far && P.distanceTo(this.start) > this.far)) this.gone = true, W.tell('missed', { s: this });
  }
  end(who) { if (this.gone) return; this.gone = true; this.W.chain.in(this.cause, () => { this.hit(who, this.pos.x, this.pos.y, this.pos.z); this.W.tell('burst', { s: this, who }); }); }
}
/** a bubble: it drifts, and shuts round the first thing it meets — which then drifts too, and can do nothing about it, until it bursts. Its skin is of whatever its blower is of, and what does away with that does away with it */
export class Bubble {
  constructor(W, a, ux, uz, d, m) { Object.assign(this, { W, by: a, d, el: a.nature, t: 0, gone: false, inside: null, r: d.r * Math.sqrt(m), m, cause: W.chain.now, reach: d.r, laid: {} }); this.pos = new THREE.Vector3(a.pos.x + ux * (a.radius + 0.5), a.pos.y + a.height * 0.7, a.pos.z + uz * (a.radius + 0.5)); this.vel = new THREE.Vector3(ux * d.pace, 0, uz * d.pace); if (this.el) { this.skin = new Vessel(this, THING.bubble(this.el)); a.source.make(this.el, 2); W.exchange.add(this); } W.shots.push(this); this.look = 'bubble'; W.tell('shot', { s: this }); }
  get vessel() { return this.skin; }
  take(el, units, src) { if (this.gone || this.t < 0.3) return 0; const got = this.skin.take(el, units, src); if (!(this.skin.on(this.el) > 0.6)) this.pop(); return got; }
  offers() {} onReact(rx, d) { this.W.react(this, rx, d); }
  step(dt) {
    const P = this.pos, V = this.vel, W = this.W, w = W.exchange.wind; this.t += dt; if (this.inside) return; const k = Math.exp(-0.5 * dt); V.x = V.x * k + w.x * 1.6 * dt * 2; V.z = V.z * k + w.z * 1.6 * dt * 2; P.addScaledVector(V, dt); W.fence(P, V); const y = W.groundAt(P.x, P.z); if (y > -1e8) P.y += (y + 1.0 - P.y) * Math.min(1, dt * 3); if (this.t > this.d.lasts) { this.pop(); return; }
    for (const b of W.beasts) { if (!b.alive || b.bubble || (b === this.by && this.t < 0.9) || b.mass > 12 * this.m) continue; if (Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < b.radius + this.r && Math.abs(b.mid - P.y) < b.height * 0.5 + this.r) { this.shut(b); return; } }
    for (const f of W.fixtures) if (f.body && f.body.invMass > 0 && !f.gone && f.pos.distanceTo(P) < f.reach + this.r) { f.body.wake(); f.body.vel.set(V.x, 6, V.z); this.pop(); return; }
  }
  shut(b) { this.inside = b; b.bubble = this; b.act = b.drive = null; b.airborne = false; this.t = 0; this.r = Math.max(this.r, b.height * 0.62); this.W.chain.in(this.cause, () => { const e = this.W.chain.note('shut', b); this.cause = e; this.W.tell('shut', { s: this, a: b }); if (this.el) this.by.source ? this.by.source.give(b, this.el, 0.8, this.by) : 0; }); }
  /** it carries whoever is in it: up a little, and wherever the wind goes */
  carry(b, dt) { const W = this.W, w = W.exchange.wind, P = b.pos, y = W.groundAt(P.x, P.z), V = this.vel, k = Math.exp(-0.7 * dt); V.x = V.x * k + w.x * dt * 2.6; V.z = V.z * k + w.z * dt * 2.6; P.x += V.x * dt; P.z += V.z * dt; W.fence(P, V); P.y += ((y > -1e8 ? y : P.y) + this.d.lift - P.y) * Math.min(1, dt * 2.2); b.vel.set(V.x, 0, V.z); this.pos.set(P.x, P.y + b.height * 0.5, P.z); if (this.t > this.d.holds * (b.mass > 4 ? 0.6 : 1)) this.pop(); }
  pop() { if (this.gone) return; this.gone = true; const W = this.W, b = this.inside; if (b) { b.bubble = null; b.airborne = true; b.vel.y = 0; } if (this.el) W.exchange.remove(this); W.chain.in(this.cause, () => { if (this.el) { const u = this.skin.on(this.el); this.skin.clear(); W.exchange.spill(this.pos.x, this.pos.y, this.pos.z, 1.8, this.el, Math.min(u, this.d.units), this); } W.tell('popped', { s: this }); }); }
}
/** a whirlwind that walks: it draws in what is loose and lifts it; and whatever element it passes over comes along, and is handed to whoever it meets next */
export class Whirl {
  constructor(W, a, ux, uz, d, m) { Object.assign(this, { W, by: a, d, m, t: 0, gone: false, el: a.nature, reach: d.r * 0.7, laid: {}, cause: W.chain.now, height: 3 }); this.pos = new THREE.Vector3(a.pos.x + ux * 1.6, a.pos.y, a.pos.z + uz * 1.6); this.vel = new THREE.Vector3(ux * d.pace, 0, uz * d.pace); this.vessel = new Vessel(this, THING.whirl); this.r = d.r * Math.sqrt(m); this.last = d.lasts * Math.sqrt(m); W.exchange.add(this); W.whirls.push(this); W.tell('whirl', { w: this }); if (a.nature && a.nature !== 'wind') { const s = a.source; this.vessel.take(a.nature, s.make(a.nature, 2.2 * m)); this.laid[a.nature] = this.cause; } }
  take(el, units, src) { const got = this.vessel.take(el, units), by = got > 0 ? this.W.chain.of(src, el) : null; if (by) this.laid[el] = this.W.chain.deeper(by, this.cause); return got; }
  onReact(rx, d) { this.W.react(this, rx, d); }
  step(dt) {
    const W = this.W, P = this.pos, w = W.exchange.wind; this.t += dt; if (this.t > this.last) { this.gone = true; W.aftermath.burst(this); W.exchange.remove(this); return; } P.x += (this.vel.x + w.x * 1.2) * dt; P.z += (this.vel.z + w.z * 1.2) * dt; const y = W.groundAt(P.x, P.z); if (y > -1e8) P.y = y; this.vessel.update(dt);
    const beat = 0.3; if (Math.floor(this.t / beat) === Math.floor((this.t - dt) / beat)) return; const d = this.d; W.chain.in(this.cause, () => { W.push(P.x, P.y, P.z, this.r, d.draw, d.up, { but: this.by }); W.strike(P.x, P.y + 1, P.z, this.r * 0.8, d.force * beat * 2 * this.m, { but: this.by, by: this.by, flat: true }); if (this.el === 'wind' && this.by.source) this.by.source.release(P.x, P.y + 0.6, P.z, this.r, 'wind', d.units * this.m, this, { skip: (n) => n === this || n === this.by }); });
  }
}
carries(Whirl);
/** a thread from one thing to another: neither gets far from the other, and it is a wire — what one of them carries runs along it */
export class Thread {
  constructor(W, a, b, d, m, by) { Object.assign(this, { W, a, b, d, m, by, t: 0, gone: false, cause: W.chain.now }); this.long = Math.max(d.slack, Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) * 0.75); W.ties.push(this); W.tell('tie', { t: this }); }
  step(dt) {
    const { a, b, d, W } = this; this.t += dt; if (this.t > d.lasts || a.dead || a.gone || b.dead || b.gone || (this.t > 0.6 && (a.on?.('fire') > 0.8 || b.on?.('fire') > 0.8))) { this.gone = true; W.tell('untie', { t: this }); return; }   // (wool burns through)
    const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, l = Math.hypot(dx, dz) || 1, over = l - this.long; if (over > 0) { const f = d.pull * Math.min(2.2, over) * this.m * dt, ma = (a.body || a).mass || 50, mb = (b.body || b).mass || 50, s = ma + mb; if (a.vel || a.body) pull(a, (dx / l) * f * (mb / s) * 2, (dz / l) * f * (mb / s) * 2); if (b.vel || b.body) pull(b, (-dx / l) * f * (ma / s) * 2, (-dz / l) * f * (ma / s) * 2); }
    if (Math.floor(this.t / 0.35) !== Math.floor((this.t - dt) / 0.35)) W.chain.in(this.cause, () => { if (a.offers && b.take) W.exchange.touch(a, b); if (b.offers && a.take) W.exchange.touch(b, a); });
  }
}
const pull = (t, x, z) => { if (t.body) { if (t.body.invMass > 0) { t.body.wake(); t.body.vel.x += x; t.body.vel.z += z; } } else { t.vel.x += x; t.vel.z += z; } };
