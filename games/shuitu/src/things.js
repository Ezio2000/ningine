// Things — what may be found on the way and set down on a land. Each is a thing of matter like everybody else (matter.js: THING): it stands in the exchange, what reaches it goes onto it and
// into it, and its state is never anything but what it holds. What is written here is only what each does with what it holds. None of them knows whose it is.
import * as N from 'ningine';
import { Fixture } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';
import { THING } from './matter.js';
const T = B.things;

/** what each is called, and the one fact about it */
export const THINGS = {
  keg: { name: '火药桶', says: '一碰火就炸' }, brazier: { name: '火盆', says: '一直烧着' }, boulder: { name: '滚石', says: '沾什么带什么' }, hay: { name: '草垛', says: '干草扎的' }, vat: { name: '水缸', says: '一碰就碎' },
  icebox: { name: '冰鉴', says: '往外冒寒气' }, bough: { name: '雷樱', says: '枝上攒着电' }, pinwheel: { name: '纸风车', says: '隔一会儿鼓一阵风' }, cap: { name: '弹伞菇', says: '踩上去就弹起来' },
};

/** one of them, set down. It may be loose (a body of the engine's physics: anybody strong enough can shove it, or throw it) or stand fast */
class Thing extends Fixture {
  constructor(w, kind, x, z, o = {}) {
    const D = T[kind]; super(w, { env: kind, kind, mat: THING[kind], x, z, y: w.surfaceAt(x, z, w.stage.yAt(x, z)), h: D.tall ? D.tall / 2 : D.r, reach: D.r, tall: D.tall || D.r * 2, D, laid: {}, yaw: o.yaw || 0, ...o }); this.height = this.tall; const half = this.tall / 2, P = this.pos;
    if (D.mass || o.mass) { this.body = new N.Body({ shape: D.tall ? 'box' : 'sphere', radius: D.r, half: [D.r * 0.8, half, D.r * 0.8], mass: D.mass || o.mass, pos: [P.x, P.y + 0.03, P.z], friction: 0.8, restitution: 0.15, buoyancy: 1.2, user: this }); this.pos = this.body.pos; this.off = half; }
    else this.body = new N.Body({ shape: 'box', half: [D.r * 0.7, half, D.r * 0.7], mass: 0, pos: [P.x, P.y, P.z], user: this }); w.stage.physics.add(this.body); if (this.set) this.set();
  }
  get foot() { return this.body && this.body.invMass > 0 ? this.pos.y - this.off : this.y; }
  get radius() { return this.D.r; }
  get alive() { return !this.gone; }
  take(el, units, src) { if (this.gone) return 0; const C = this.world.chain, by = C.of(src, el), got = C.in(by, () => this.vessel.take(el, units)); if (got && by) this.laid[el] = by; return got; }
  /** it has been knocked, or something has gone off beside it */
  strike(force) { this.bumped(force); } hurt() {} bumped() {}
  end() { if (this.gone) return; this.gone = true; const w = this.world; w.exchange.remove(this); w.stage.physics.remove(this.body); w.show.thingGone(this); w.aftermath.burst(this, this.wide || 0); }
  update(dt) { if (this.gone) return; if (this.pos.y < this.world.floor) { this.end(); return; } super.update(dt); }
}
class Keg extends Thing {
  onTurn() { this.light(this.D.fuse); } onReact(rx, d) { super.onReact(rx, d); if (d.product === 'blast' && d.inside) this.light(0.05); } bumped(e) { if (e > this.D.knock) this.light(0.12); }
  light(t) { if (!(this.fuse > 0) && !this.gone && this.vessel.inside('fire') > 1) { this.fuse = t; this.lit = this.world.chain.now; } }
  tick(dt) { if (this.fuse > 0 && (this.fuse -= dt) <= 0) { if (this.vessel.inside('fire') > 1) this.world.chain.in(this.lit, () => this.goOff()); else this.fuse = 0; } }
  goOff() { const w = this.world; this.wide = this.D.blast; w.aftermath.happen(this, 'overload', { el: 'fire', with: 'fire', amount: 5, product: 'blast', vessel: this.vessel, powder: true }); this.end(); }
}
class Brazier extends Thing { set() { this.pours(this.D.every); } }
class Boulder extends Thing {}
class Hay extends Thing { onSpent() { this.end(); } }
class Vat extends Thing { bumped(e) { if (e > this.D.knock) { this.wide = this.D.spill; this.end(); } } }
class Icebox extends Thing { set() { const D = this.D, ex = this.world.exchange; this.source.supply({ el: 'ice', units: 1, every: D.every, by: this, reach: (n) => (!this.gone && n !== this && !n.everywhere && this.vessel.on('ice') > 0.5 && ex.gap(n, this) < D.reach ? D.units : 0) }); } }
class Bough extends Thing {
  tick() { const w = this.world, v = this.vessel; if (v.inside('volt') < v.m.store('volt') * 0.95 || !w.near(this.x, this.z, this.D.spread * 0.7)) return; const n = v.draw('volt', 99), at = { x: this.x, y: this.y + 1, z: this.z }; w.chain.in(w.chain.note('bough', this, null, this.laid.volt), () => { w.show.bough(this); w.exchange.spill(at.x, at.y, at.z, this.D.spread, 'volt', n, this); }); }
}
class Pinwheel extends Thing { tick(dt) { this.t = (this.t ?? this.D.every * 0.6) - dt; if (this.t > 0) return; this.t = this.D.every; const w = this.world, D = this.D, sx = Math.sin(this.yaw), sz = Math.cos(this.yaw), x = this.x + sx * D.ahead, z = this.z + sz * D.ahead; w.chain.in(w.chain.note('pinwheel', this), () => { w.show.give(this, { el: 'wind', units: D.units }, { x, y: this.y, z }, D.reach, true); w.release(this.source, x, this.y + 0.3, z, D.reach, 'wind', D.units, this, { dir: [sx, sz] }); }); } }
class Cap extends Thing {
  set() { this.world.stage.physics.remove(this.body); this.again = new Map(); }   // (one steps onto it, not round it)
  tick() { const w = this.world, D = this.D, quick = this.vessel.inside('quicken') > 0.3; w.loose(this.x, this.y + 0.6, this.z, D.r * 0.8, (t) => { if (w.time < (this.again.get(t) ?? 0)) return; this.again.set(t, w.time + D.again); w.chain.in(w.chain.note('cap', t, null, this.laid.quicken), () => { const n = t.take ? t : t.user; if (n && n.take) { w.exchange.touch(this, n); w.exchange.touch(n, this); } w.show.spring(this); w.shove(t, (w.rng.next() - 0.5) * 3, D.up * (quick ? 1.45 : 1), (w.rng.next() - 0.5) * 3); }); }); }
}
const MAKE = { keg: Keg, brazier: Brazier, boulder: Boulder, hay: Hay, vat: Vat, icebox: Icebox, bough: Bough, pinwheel: Pinwheel, cap: Cap };
export const setDown = (w, kind, x, z, o) => new MAKE[kind](w, kind, x, z, { ...(kind === 'keg' ? { mass: 2.6 } : kind === 'vat' ? { mass: 4.5 } : {}), ...o });
