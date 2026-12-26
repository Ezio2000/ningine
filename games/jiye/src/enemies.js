// Enemies — free-roaming agents: flow-field steering, ballistic motor, rigid-body coupling.
// A creature stands in the world's exchange like everything else, and is a vessel like everything else: flesh is a material (evolution.js), what
// reaches it clings to it, meets what clings there already by the one table, and is handed on to what it touches. What a meeting *does* to
// something alive — a burn, a freeze, a blow that lands harder — is the creature's reading of it, and that is all this file adds.
import * as N from 'ningine';
import { makeCreature, EL, ICON } from '@ningine/assets';
import { Vessel, carries, heightDamage, stun, hinder, separation, fall, cross, stride, contacts, yields, GRAVITY } from '@ningine/gameplay';
import { fleshOf, wardOf, brittle as brittleness } from './evolution.js';
import { EVENT } from './reactions.js';
import { BALANCE as BAL } from './balance.js';
const { THREE } = N;

/**
 * Habits: the few things one of them may do of its own accord, whoever it is. Every one is something the world does anyway — an element let go of by a source, a pull on whatever is loose, a shove —
 * so what comes of it is the world's: a gust strips wards and rolls boulders whoever blew it, and what is drawn in strikes whoever stands in its way. (e, h: its row, g) → false: not now
 */
const HABITS = {
  /** those about it get some of their strength back */
  mend(e, h, g) {
    let any = false; const P = e.pos; for (const o of g.enemies) { if (o === e || o.dead || o.hp >= o.maxHp || !(Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < h.r)) continue; o.hp = Math.min(o.maxHp, o.hp + o.maxHp * h.share + h.flat); any = true; g.fx.p.emit({ pos: [o.pos.x, o.pos.y + 0.5, o.pos.z], count: 6, frame: N.SPR.star, life: [0.6, 1], speed: [0.5, 1.5], dir: [0, 1, 0], spread: 0.4, radius: 0.5, size: [0.15, 0.3], color: 0xff9ae0 }); }
    if (any) { e.anim.fire('cast'); g.fx.gather(P.x, P.y + 0.6, P.z, 2.6, 10, N.SPR.petal, 0xff7ad8, { lift: 0.4, life: 0.5 }); g.soundAt(P, 'heal'); }
  },
  /** it lets go of the element it is, where it stands (or down below, if it flies): on the ground, on what was built there, on its own kind alike */
  give(e, h, g) {
    const el = e.innate, S = g.sourceFor(e, el), P = e.pos, y = g.stage.yAt(P.x, P.z); if (!S || y < -1e8) return false; const lq = g.stage.liquidAt(P.x, P.z, y), at = lq ? lq.level : y;
    e.anim.fire('cast'); g.fx.orb(el, P.x, at, P.z, h.r); g.soundAt(P, 'shot_' + el, 0.8, 0.6); g.release(S, P.x, at, P.z, h.r, el, h.units, e, { skip: (n) => n === e, but: e });
  },
  /** whatever is loose about it comes to it: boulders, blocks, seats, its own kind */
  draw(e, h, g) { const P = e.pos; e.anim.fire('cast'); g.fx.gather(P.x, P.y + 0.6, P.z, h.r * 0.7, 16, N.SPR.chunk, 0x8a8078, { lift: 0.2, life: 0.55 }); g.soundAt(P, 'thud', 0.5); g.blast(P.x, P.y + e.height * 0.5, P.z, h.r, -h.pull, h.up, { but: e }); },
  /** it throws itself on ahead — over a wall, a ditch, a gap in the road — if there is somewhere to come down that it can jump to. (In the air it is as anything in the air: a shove carries it off, and a long way down hurts) */
  leap(e, h, g) {
    const P = e.pos, sx = Math.sin(e.yaw), sz = Math.cos(e.yaw), k = yields(e.mass), far = h.out * k * (2 * h.up * k / G), x = P.x + sx * far, z = P.z + sz * far, y = g.stage.yAt(x, z); if (e.link || y < -1e8 || y > P.y + 0.8 || !g.nav.walkable(g.stage.surfAt(x, z), x, z)) return false;
    e.attacking = null; g.fx.dust(P.x, P.y, P.z, 5); g.soundAt(P, 'thud', 1.7, 0.5); g.shove(e, sx * h.out, h.up, sz * h.out);
  },
};

/** who walks in: the figures are BALANCE.enemies */
export const ETYPES = BAL.enemies;
const C = BAL.creature;
const _flow = { x: 0, z: 0, dist: 0, link: null, occ: null }, _n = new THREE.Vector3(), _nrm = [0, 0, 0], _list = [], _q = new THREE.Quaternion(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _sep = { x: 0, z: 0 }, _step = { x: 0, z: 0 };
const G = GRAVITY;

export class Enemy {
  constructor(game, kind, spawn, o = {}) {
    const T = (this.T = ETYPES[kind]); this.game = game; this.kind = kind; this.id = game.nextId++;
    this.maxHp = this.hp = T.hp * (o.hpMul ?? 1) * game.hpScale; this.speed = T.speed * (o.speedMul ?? 1); this.radius = T.radius; this.mass = T.mass; this.reward = Math.round(T.reward * (o.rewardMul ?? 1));
    this.innate = o.el || T.el || null; this.vessel = new Vessel(this, fleshOf(this.innate, T.flesh)); this.laid = {}; this.frozenT = 0; this.superT = 0; this.quick = false; this.mult = 1;   // (one that is an element by nature comes coated in it: it is made of that)
    this.ward = null; this.shieldEl = null; this.shieldMax = 0; { const el = T.shield ? (o.shield || 'stone') : (o.shield || null); if (el) this.raiseWard(el, (T.shield || BAL.matter.warded.other) * (o.shieldMul ?? 1)); }
    const other = this.innate && this.innate !== T.el, tint = other ? EL[this.innate].color : undefined;   // (one that is of its own kind's element looks it already)
    const c = (this.c = makeCreature(game.atm, T.rig, { scale: T.scale * (o.scale ?? 1), tint, tintAmt: 0.5, glow: other ? EL[this.innate].hi : undefined }));
    this.scale = T.scale * (o.scale ?? 1); this.group = c.group; this.anim = c.anim; this.mat = c.mat; game.stage.root.add(this.group);
    this.girth = c.girth; this.shift = new THREE.Vector3();   // how much room its body takes, and how far from `pos` it is shown to find it (the framework's ElbowRoom; the battle knows only `pos`)
    this.surf = spawn.surf || game.stage.walkSurfaces[0]; this.pos = new THREE.Vector3(spawn.x + game.rng.range(-0.8, 0.8), 0, spawn.z + game.rng.range(-0.8, 0.8));
    this.fly = T.fly || 0; this.flyH = this.fly; this.aloft = 1; const gy = this.groundY(); this.pos.y = gy + this.fly;
    this.vel = new THREE.Vector3(); this.yaw = Math.atan2(game.goal.x - this.pos.x, game.goal.z - this.pos.z); this.tilt = new THREE.Vector3(0, 1, 0);
    this.airborne = false; this.link = null; this.linkT = 0; this.stunT = 0; this.slow = 1; this.wade = null; this.attackT = 0; this.attacking = null; this.dead = false; this.dying = 0; this.removed = false; this.hitCd = 0; this.flash = 0; this.spawnT = 0; this.habitT = 2; this.target = null;
    this.frozen = false; this.freezeResist = T.boss ? C.freeze.resist.boss : T.smasher ? C.freeze.resist.smasher : 1; this.freezeBase = this.freezeResist; this.lastSrc = null; this.wob = game.rng.next() * 10; this.moveSpeed = 0; this.icd = new Map(); this.side = game.rng.sign(); this.leak = false; this.height = T.height * (o.scale ?? 1);
    this.rise = 0.55 + 0.12 * (this.height + this.fly); this.deep = (this.height + this.fly) * 1.15; this.place(); this.group.rotation.y = this.yaw; game.fx.emerge(this.pos.x, gy, this.pos.z, 0.8 * this.radius + 0.5);
    this.creature = true; game.exchange.add(this);
  }
  // ── in the exchange ──
  get reach() { return this.radius; }
  /** is it wading in the level's water (or lava)? — what stands in either is supplied by it */
  soaksIn(kind) { return this.wade === kind; }
  /** the source it is, if it is an element by nature (its flesh says so): of that element, and of nothing else */
  get source() { const m = this.vessel.m; return m.source ? this.game.exchange.sourceOf(m) : null; }
  /** how much of an element clings to it */
  on(el) { return this.vessel.out[el] || 0; }
  /** wet: lightning runs through it (and jumps to it) — because water lies on it, or on the ward it wears */
  get wet() { return this.conducts('volt') > 0; }
  /**
   * An element reaches it — a source's shot or orb (release), what the world keeps giving (supply), what something let go of nearby (spill), what it
   * stands in or brushes against (contact). Whatever the way, the same thing happens: it goes onto its flesh and meets what clings there (vessel.take),
   * and those meetings come back as `onReact`. Then what the element does to something alive as it arrives: fire that is not a blow burns, lightning
   * jolts, steam scalds, a freeze takes hold, undergrowth snares — but for its own element, which does nothing to it. → what it took
   */
  take(el, units, src, how) {
    if (this.dead || this.spawnT < 0.3) return 0; const g = this.game; if (this.ward) return this.wardTake(el, units, src);
    return g.log.as(src && src.creature ? src.laid[el] : src, src && src.rx, () => {   // (what one creature hands another is put down to whoever laid it on the first)
      const v = this.vessel, got = v.take(el, units); if (!got || this.dead || el === this.innate) return got;
      this.laid[el] = g.log.who; const B = g.reactBase, k = Math.min(1, got) * 2;
      if (el === 'steam') { this.damage(B * C.scald * Math.min(1, k), 'phys', { silent: true }); this.hinder(0.6, 0.7); }
      else if (el === 'frozen') this.freeze(got);   // (a freeze is a freeze, whether it came of a meeting here or beside it)
      else if (how !== 'release') {   // (what a source strikes with, it has dealt already as a blow)
        if (el === 'fire') this.damage(B * C.burn * k, 'fire', { gauge: 0, src, silent: true });
        else if (el === 'volt') { this.damage(B * C.jolt * k, 'volt', { gauge: 0, src }); this.stun(0.18); if (src && src.pos) { this.seen(_v); g.ribbons.bolt([src.pos.x, src.pos.y + 0.2, src.pos.z], [_v.x, _v.y, _v.z], { width: 0.14, color: 0xc8b0ff, life: 0.14, jag: 0.5, forks: 0 }); } }
        else if (el === 'flora') { if (how === 'contact') this.hinder(0.8, 0.7); }
        else if (el === 'water' && how === 'supply' && this.wade === 'water' && g.rng.chance(0.6)) g.fx.splash(this.pos.x, this.pos.y + 0.4, this.pos.z, 0.5);
      }
      return got;
    });
  }
  // ── its ward: a coat of one element outside its flesh — matter, not a rule (evolution.js: wardOf) ──
  /** it puts on a ward `units` thick. from: the source that makes it (none: it came into the world wearing it) */
  raiseWard(el, units, from = null) {
    const w = (this.ward = new Vessel(this, wardOf(el, units)));   // (a meeting on the coat is a meeting like any other: what it leaves goes back to the world round the wearer, and what it does there is that reaction's row)
    this.shieldEl = el; this.shieldMax = units; if (from) w.out[el] = from.make(el, units); else w.coat(el, units);
  }
  /** how much of its ward is left */
  get shield() { return this.ward ? this.ward.on(this.shieldEl) : 0; }
  /** while the ward stands, whatever reaches the wearer — a shot, an orb, rain, the river it wades, what a neighbour brushes onto it — reaches the coat: the one table does the rest */
  wardTake(el, units, src) {
    const g = this.game; return g.log.as(src && src.creature ? src.laid[el] : src, src && src.rx, () => {
      const was = this.shield, got = this.ward.take(el, units); if (got) this.laid[el] = g.log.who; if (this.ward && this.shield < was - TRACE) g.fx.spray(this.pos.x, this.pos.y + this.height * 0.6, this.pos.z, 4, N.SPR.facet, EL[this.shieldEl].hi, { speed: [1.5, 4], size: [0.14, 0.28], spin: 9 });
      this.wardWorn(); return got;
    });
  }
  /** a blow knocks up to `n` off the ward. It is not gone: the pieces land round the wearer, that element still, for whatever stands there */
  crackWard(n) {
    const w = this.ward; if (!w || !(n > 0) || this.dead) return; const g = this.game, el = this.shieldEl, P = this.pos, u = w.lift(el, n);
    g.fx.spray(P.x, P.y + this.height * 0.6, P.z, 5, N.SPR.facet, EL[el].hi, { speed: [2, 5], size: [0.14, 0.3], spin: 9 }); if (u > 0) g.exchange.spill(P.x, P.y + this.height * 0.5, P.z, this.radius + 2.4, el, u, this); this.wardWorn();
  }
  /** nothing left of it: the ward is down, the wearer reels — and what else lay on the coat is on its hide now */
  wardWorn() {
    const w = this.ward; if (!w || this.dead || w.on(this.shieldEl) > TRACE) return; const g = this.game; this.ward = null;
    this.stunT = C.wardDown; this.stunBy = g.log.who; g.fx.reaction('shatter', this.pos.x, this.pos.y, this.pos.z); g.soundAt(this.pos, 'shatter'); this.anim.kick(0, -1, 2);
    for (const k in w.out) if (k !== this.shieldEl && w.out[k] > TRACE && !this.dead) g.log.as(this.laid[k], undefined, () => this.take(k, w.out[k], null, 'spill'));
  }
  /** it passes on what clings to it, like anything else: one that is on fire sets light to what it brushes against, one that waded the river wets the seat it stops at and tramples out the fire it walks through, one that carries a charge makes the next puddle live. Whatever it hands on is gone from it */
  offers(O, had) { if (!this.dead) this.outside.offers(O, had); }
  lift(el, units) { return this.outside.lift(el, units); }
  back(el, units) { this.outside.back(el, units); }
  conducts(el) { return this.outside.conducts(el); }
  /** what the world touches of it: its ward while one stands, its hide when none does. What reaches it, what it hands on, what runs through it and what is seen on it are all of this one layer — what lies under a ward stays under it */
  get outside() { return this.ward || this.vessel; }
  /**
   * Two elements met on it. The table has done its work on the elements already, and what the meeting does to the world round it is the same as
   * anywhere (game.react). Here is only what it is to something alive, before that: a blow that lands harder, a freeze that takes hold (or does
   * not: then it is no event), a freeze it is broken out of. Only a meeting of some size is read at all — a trace of damp hissing off a
   * hot hide is not a reaction anyone would see, or be hurt by.
   */
  /** it has taken in enough to be something else. The one thing anyone alive can become is a blast (what a keg becomes: evolution.js, powder): it goes off as fire and lightning do, wherever they meet — and all the fire that was in it is thrown as wide as the blast (there and then, not where it comes to lie) */
  onTurn(t) { if (t.to !== 'blast' || this.dead) return; const g = this.game; g.event(this, 'overload', { el: 'fire', with: 'fire', amount: t.at, product: 'blast', vessel: this.vessel }); this.hp = 0; this.die(); if (!this.bled) { this.bled = true; g.burst(this, BAL.reactions.overload.r); } }
  onReact(rx, d) {
    if (d.beat) return this.game.log.as(this.laid[d.el] || this.laid[d.with], undefined, () => this.game.react(this, rx, d));   // a pair wearing on it (a charge in the wet, fire in the green): the beat belongs to whoever laid its trigger
    let event = d.amount >= EVENT;
    if (event && d.vessel === this.vessel) {   // (on its hide: what happens on its ward is not on the one inside)
      if (rx === 'vaporize') this.mult = Math.max(this.mult, d.el === 'fire' ? C.amp.vaporize[0] : C.amp.vaporize[1]);
      else if (rx === 'melt') this.mult = Math.max(this.mult, d.el === 'fire' ? C.amp.melt[0] : C.amp.melt[1]);   // (if that was the freeze it stood in, it is free when the last of it is gone: elements)
      else if (rx === 'frozen') event = this.freeze(d.amount);                               // (d.amount: the freeze the two have become)
      else if (rx === 'shatter') this.thaw();                                                // it is broken out of the ice
      if (event) this.amp = rx;
    }
    this.game.react(this, rx, d, event);
  }
  /** what a reaction that happened on it does to it itself — its own hurt. (What it does to everything round it is that reaction's row, the same for a creature as for a stone: reactions.js) */
  feel(rx, d) {
    const B = this.game.reactBase;
    switch (rx) {
      case 'charged': this.damage(B * SHOCK * d.amount, 'volt', { gauge: 0 }); this.stun(0.3); break;          // a beat of the charge it carries: it is hurt by as much as has worn, and jolted
      case 'burning': this.damage(B * BURN * d.amount, 'fire', { gauge: 0, silent: true }); break;           // a beat of the fire eating what is green on it
      case 'shatter': this.damage(B * C.feel.shatter, 'phys', { gauge: 0 }); this.stun(0.5); break;   // the freeze bursts: the one inside takes the blow
      case 'aggravate': this.damage(B * C.feel.aggravate, 'volt', { gauge: 0 }); break;
      case 'spread': this.damage(B * C.feel.spread, 'flora', { gauge: 0 }); break;
    }
  }
  /** frost and water on it have left `amount` of freeze: it is frozen stiff, for longer the more there is → false if it cannot be (it has only just thawed) */
  freeze(amount) {
    const g = this.game; if (this.thawT && g.time < this.thawT) return false; const f = amount, dur = Math.max(C.freeze.least, 2 * Math.sqrt(5 * f + 4) - 4) * this.freezeResist;
    if (dur > this.frozenT) { this.frozenT = dur; this.laid.frozen = g.log.who; } this.freezeResist = Math.max(C.freeze.floor, this.freezeResist * C.freeze.wane); return true;
  }
  /** it can move again (what is left of the freeze on it wears off) */
  thaw() { this.frozenT = 0; this.thawT = this.game.time + C.freeze.grace; }
  /** a blow that strikes rather than burns lands on something frozen: it does what stone does to a freeze — all of it at once (elements/reactions.js: shatter) → true if it was */
  shatter() { if (!(this.frozenT > 0)) return false; this.onReact('shatter', { el: 'stone', with: 'frozen', amount: this.vessel.lift('frozen', 99), product: 'ice', inside: false, vessel: this.vessel }); return true; }
  /** fire and something green (or quickened) lie on it together: it burns. (The table has the fire eating it; the beats of that come as onReact) */
  get alight() { const o = this.outside.out; return o.fire > TRACE && (o.flora > TRACE || o.quicken > TRACE); }
  /** what clings to it, as time passes: it wears off; what lies side by side on it wears as it does anywhere (vessel.update) */
  elements(dt) {
    this.vessel.update(dt); if (this.ward) { this.ward.update(dt); this.wardWorn(); }   // (what lies on a ward wears it as it would wear anything: lightning in a ward of water, fire in one of green)
    if (this.frozenT > 0) { this.frozenT -= dt; if (this.frozenT <= 0 || !(this.on('frozen') > TRACE)) this.thaw(); }   // it thaws when its time is up, or when fire has melted the last of the freeze
    if (this.superT > 0) this.superT -= dt;
    this.quick = this.on('quicken') > TRACE;
  }
  groundY() { const h = this.surf ? this.game.stage.ground.heightOf(this.surf, this.pos.x, this.pos.z) : N.NO_GROUND; return h > -1e8 ? h : (this.game.stage.ground.below(this.pos.x, this.pos.y + 0.5, this.pos.z, 1), this.game.stage.ground.y); }
  get cx() { return this.pos.x; } get cz() { return this.pos.z; }
  center(out) { return out.set(this.pos.x, this.pos.y + this.height * 0.5, this.pos.z); }
  /** the middle of it where it is seen: for what is drawn at it, and nothing else */
  seen(out) { const P = this.group.position; return out.set(P.x, P.y + this.height * 0.5, P.z); }
  /** it is drawn where there is room for it */
  place() { const P = this.pos, S = this.shift; this.group.position.set(P.x + S.x, P.y + S.y - this.deep, P.z + S.z); }   // (deep: how far under the black water it is still, in the first moment of its life — the larger it is the longer it takes to climb out, `rise`. Only drawn, too: the battle has it on the ground from the start)

  /** what it carries shows as that matter coming off it: it drips, smoulders, crackles, sheds leaves and snow (the icons over its head say which, and how much is left) */
  shed(dt) {
    const g = this.game, ag = this.outside.out, own = this.ward ? this.shieldEl : this.innate, R = g.fx.rng, P = this.group.position, h = this.height, r = this.radius, hot = this.alight;
    for (let i = 0; i < SHOWN.length; i++) { const el = SHOWN[i]; if (!(ag[el] > 0) || el === own || !R.chance(dt * (el === 'fire' && hot ? 2.2 : 1) * DRIP[el])) continue; g.fx.cling(el, P.x + R.range(-r, r) * 0.8, P.y + R.range(0.2, 0.9) * h, P.z + R.range(-r, r) * 0.8, { quick: this.quick, hot }); }
    if (this.frozenT > 0 && own !== 'ice' && R.chance(dt * 4)) g.fx.cling('frozen', P.x + R.range(-r, r) * 0.8, P.y + R.range(0.2, 0.9) * h, P.z + R.range(-r, r) * 0.8);
    if (this.superT > 0 && R.chance(dt * 3)) g.fx.p.emit({ pos: [P.x + R.range(-r, r) * 0.8, P.y + R.range(0.2, 0.9) * h, P.z + R.range(-r, r) * 0.8], count: 1, frame: N.SPR.crack, blend: 'alpha', life: [0.3, 0.5], size: [0.3, 0.5], color: 0xd8d0ff, fadeIn: 0.1 });
  }
  // ── blows ──
  /**
   * A blow from `src` lays `u` of an element on it — if a source of that element struck (source, or src being one): then it makes that much. Nothing
   * else brings an element by striking. `lent` {el, units}: an amount that came along with the blow out of somebody's store (what a flying seed carries, a charge that forks):
   * it reaches the creature after the first, meets it there, and that is the reaction. → how much harder the blow lands for the meetings it set off
   */
  applyElement(el, u = 1, src = null, source = null, lent = null) {
    if (this.dead || !el || el === 'phys') return 1; const g = this.game, S = u > 0 ? g.sourceFor(source ?? src, el) : null;
    return g.log.as(src, undefined, () => {
      this.mult = 1; let fresh = true; if (src) { const k = src.id + el, t = this.icd.get(k); if (t !== undefined && g.time - t < 0.8) fresh = false; else this.icd.set(k, g.time); }   // (the same thing lays the same element on it once in a while, not with every tick)
      if (S && fresh) S.give(this, el, u, src);
      if (lent && lent.units > 0 && !this.dead) { const n = lent.units; lent.units = 0; this.take(lent.el, n, src, 'spill'); }
      return this.mult;
    });
  }
  /** amount, element, opts {gauge, src, dx, dz, kinetic, silent} */
  damage(amount, el = 'phys', o = {}) { return this.dead ? 0 : this.game.log.as(o.src, undefined, () => this.takeDamage(amount, el, o)); }
  takeDamage(amount, el, o) {
    const g = this.game; let mult = 1, brittle = 1, thin = 1; this.amp = null;
    let hm = 1; if (o.src && o.src.D && o.src.D.turret && !o.kinetic && o.src.alive) { hm = heightDamage(o.src.baseY - this.pos.y); if (hm > 1.12 && !o.silent && g.rng.chance(0.5)) g.fx.highGround(this.pos.x, this.pos.y + this.height, this.pos.z); }
    // a ward takes the blow for the wearer: little of it gets through — and whatever element came with it lands on the ward (take), not on the flesh.
    // A blow that strikes rather than burns knocks pieces off it, by its weight and by how brittle that matter is
    const warded = !!this.ward, weight = Math.min(2, amount / 40);
    if (el !== 'phys' && ((o.gauge ?? 1) > 0 || o.lent)) mult = this.applyElement(el, o.gauge ?? 1, o.src, o.source, o.lent);
    if (warded) { amount *= C.warded; mult = 1; if (o.kinetic) this.crackWard(brittleness(this.shieldEl) * weight); }
    if (this.dead) return 0;
    if (el === this.innate) amount *= C.ownElement;
    if ((o.kinetic || el === 'phys' || el === 'stone') && this.superT > 0) amount *= brittle = C.brittle;   // superconduct: brittle — anything that strikes rather than burns hits far harder
    if (el === this.vulnEl && g.time < this.vulnT) amount *= thin = C.exposed;                                    // swirl: scattered element, thinned resistance
    const amp = this.amp; if (o.kinetic && this.frozenT > 0) this.shatter();
    const dmg = amount * mult * hm; g.log.hurt(this, Math.min(dmg, Math.max(0, this.hp)), [[amp, mult], ['swirl', thin], ['superconduct', brittle]]); this.hp -= dmg; this.flash = Math.min(1, this.flash + 0.75);
    if (!o.silent && this.hitCd <= 0 && (dmg > this.maxHp * 0.04 || o.kinetic)) {
      this.hitCd = 0.3; const dx = o.dx ?? 0, dz = o.dz ?? 0, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lx = dx * cy - dz * sy, lz = dx * sy + dz * cy;
      this.anim.fire('hit', { ctx: { hx: lx, hz: lz || -1 }, weight: Math.min(1, 0.5 + dmg / this.maxHp * 2) }); this.anim.kick(lx, lz, 1.2);
    }
    if (this.hp <= 0) this.die(o);
    return dmg;
  }
  /** it cannot act for `t` seconds; a longer hold is not cut short */
  stun(t) { stun(this, t, this.game.log.who); }
  /** its pace drops to `k` for `t` seconds. A stronger drag already on it stays, unless this one takes over */
  hinder(k, t, takeOver = false) { hinder(this, k, t, takeOver, this.game.log.who); }
  die(o = {}) {
    if (this.dead) return; this.dead = true; this.dying = 0; const g = this.game; this.attacking = null;
    this.anim.frozen = false; this.mat.uniforms.uFrost.value = 0; if (!this.airborne && !this.fly) this.anim.play('rest', 0.2); this.anim.fire('die', { hold: true, ctx: { side: this.side, hip: this.c.spec.hip }, dur: this.T.boss ? 1.8 : this.c.spec.clips.die.dur });
    if (!this.leak) g.onKill(this, o.swept ? 'swept' : o.fell ? 'fell' : 'slain');
    g.soundAt(this.pos, 'die', 0.8 + g.rng.next() * 0.5); if (this.T.bears && !o.swept && g.stage.yAt(this.pos.x, this.pos.z) > -1e8) this.bear();
  }
  remove() { if (this.removed) return; this.removed = true; this.game.exchange.remove(this); this.group.removeFromParent(); this.mat.dispose(); this.mat.outlineMaterial?.dispose(); this.c.mesh.skeleton.dispose(); }

  update(dt) {
    const g = this.game, st = g.stage, P = this.pos, T = this.T;
    this.spawnT += dt; this.deep = this.spawnT < this.rise ? (this.height + this.flyH) * 1.15 * (1 - N.Ease.cubicOut(this.spawnT / this.rise)) : 0;
    this.flash = Math.max(0, this.flash - dt * 5); this.mat.uniforms.uFlash.value = this.flash * 0.4; this.hitCd -= dt;
    if (this.dead) return this.updateDead(dt);
    this.wade = null;   // (found again below, if it is still in the water)
    this.elements(dt); if (this.dead) return; // burned to death by what clings to it: no last step into the lamp
    const frozen = this.frozenT > 0; if (frozen !== this.frozen) { this.frozen = frozen; this.anim.frozen = frozen; }
    this.mat.uniforms.uFrost.value = N.damp(this.mat.uniforms.uFrost.value, frozen ? 1 : this.on('ice') > TRACE ? 0.3 : 0, 10, dt);
    if (this.group.visible) this.shed(dt);
    if (this.stunT > 0) this.stunT -= dt; if (this.freezeResist < this.freezeBase) this.freezeResist = Math.min(this.freezeBase, this.freezeResist + dt * C.freeze.mend);
    const active = !frozen && this.stunT <= 0;
    let wx = 0, wz = 0, wantSpeed = 0;

    if (this.fly) return this.updateFly(dt, active);

    if (this.airborne) {
      const how = fall(this, st.ground, dt, st.physics.killY + 4, _land);
      if (how > 0) { // land
        const vy = _land.vy, gy = _land.y, s = this.surf;
        g.fx.dust(P.x, gy, P.z, 5); this.anim.kick(0, 0, 0); this.anim.fire('hit', { ctx: { hx: 0, hz: 0.01 }, weight: 0.8 });
        if (vy > C.fall.safe) { g.log.as(this.shoveBy || 'terrain', undefined, () => { this.damage((vy - C.fall.safe) * C.fall.per * (1 + this.mass * C.fall.mass) * g.hpScale, 'phys', { kinetic: true, silent: true, fell: true }); g.fx.kick(P.x, gy, P.z, 1.2 + this.radius, 0xd8ccb0, 7); this.stun(0.5); }); } // knocked off high ground
        const lq = s === st.groundSurf ? st.liquidAt(P.x, P.z, gy) : null; if (lq && lq.depth > 0.2) { g.fx.splash(P.x, lq.level, P.z, 1.3); g.soundAt(P, 'splash'); }
      } else if (how < 0) { this.hp = 0; this.die({ fell: true }); g.soundAt(this.pos, 'fall'); }
      if (!frozen) this.anim.play('flail', 0.12);
      this.finish(dt, 0, 0); return;
    }

    // ── link traversal (bridges / ramps) ──
    if (this.link) {
      const L = this.link, a = this.linkFrom, b = this.linkTo, len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      if (!L.enabled) { this.link = null; this.attacking = null; this.airborne = true; this.vel.set(0, 0, 0); return; }
      if (active && this.attacking) { this.updateAttack(dt); if (this.attacking) { this.finish(dt, 0, 0); return; } }
      if (active && L.blockers && L.blockers.length && T.atk > 0) for (const q of L.blockers) { if (!q.p.alive) continue; const gap = ((a === L.a ? q.t : 1 - q.t) - this.linkT) * len - q.p.footR - this.radius; if (gap > -1 && gap < 0.4) { this.attacking = q.p; this.attackT = 0; this.finish(dt, 0, 0); return; } }
      cross(this, dt, active ? this.speed * this.slow : 0);
      this.finish(dt, active ? this.speed * this.slow : 0, 0); return;
    }

    // ── steering ──
    this.slow = 1; const gy0 = this.groundY(), lq = this.surf === st.groundSurf ? st.liquidAt(P.x, P.z, gy0) : null;   // (on ice it stands above the water: no wading, no drowning)
    if (lq && lq.depth > Math.max(st.def.drownDepth ?? C.drown, this.height * 0.45)) {   // a liquid carries off whatever it nearly covers — water or lava alike: the bigger it is, the deeper that has to be
      g.fx.splash(P.x, lq.level, P.z, 1.6); g.soundAt(P, 'splash'); this.vel.set(0, 0, 0); this.hp = 0; this.die({ swept: true }); this.sunk = lq.level; return; }
    this.wade = lq && lq.depth > 0.12 ? lq.kind : null; if (this.wade === 'water') this.slow *= C.wade;   // wading: the water drags at it, and (through the exchange) keeps it wet; lava keeps it burning
    if (this.on('ice') > TRACE) this.slow *= C.chilled;
    if (this.dsT > 0) { this.dsT -= dt; this.slow *= this.dsK; } // standing in a device's field (泉眼 / 霜灯)
    // wedged against scenery: after a while without progress, slip past static props
    if (this.ghostT > 0) this.ghostT -= dt;
    if (this.navV !== g.nav.version) { this.navV = g.nav.version; this.lastDist = undefined; }
    this.progT = (this.progT || 0) + dt; if (this.progT > 2.5) { this.progT = 0; g.nav.flow(this.surf, P.x, P.z, _flow); const d0 = _flow.dist; if (active && !this.attacking && !this.link && this.lastDist !== undefined && d0 < 1e8 && this.lastDist - d0 < 0.6) this.ghostT = 3; this.lastDist = d0; }
    // lost (knocked somewhere with no way to the lamp): the black water takes it, and gives it up again where it came from
    if (active && !this.attacking) { g.nav.flow(this.surf, P.x, P.z, _flow); if (_flow.dist >= 1e8) { this.lostT = (this.lostT || 0) + dt; if (this.lostT > 3.5) { this.lostT = 0; this.recall(); return; } } else this.lostT = 0; }
    if (active) {
      this.habit(dt); if (this.airborne) { this.finish(dt, 0, 0); return; }   // (it has thrown itself off its feet)
      if (this.attacking) this.updateAttack(dt);
      else {
        g.nav.flow(this.surf, P.x, P.z, _flow);
        const gd = Math.hypot(g.goal.x - P.x, g.goal.z - P.z);
        if (gd < 1.7 + this.radius && this.surf === g.goal.surf) { this.reachGoal(); return; }
        if (_flow.link && !_flow.occ) { const L = _flow.link, from = L.nb === g.nav.node(this.surf, P.x, P.z) && !L.oneWay ? L.b : L.a, to = from === L.a ? L.b : L.a, d = Math.hypot(from.x - P.x, from.z - P.z);
          if (d < 0.7) { this.link = L; this.linkFrom = from; this.linkTo = to; this.linkT = 0; this.linkOff = g.rng.range(-0.35, 0.35) * (L.user?.width ?? 1); }
          else { _flow.x = (from.x - P.x) / d; _flow.z = (from.z - P.z) / d; } }
        st.ground.normalOf(this.surf, P.x, P.z, _n); const grade = -(_n.x * _flow.x + _n.z * _flow.z) / Math.max(0.4, _n.y); this.grade = grade; this.slow *= N.clamp(1 - grade * C.climb[0], C.climb[1], C.climb[2]); // climbing is slow, descending quick
        wx = _flow.x; wz = _flow.z; wantSpeed = this.speed * this.slow;
        // a ley blossom within reach is trampled before anything else
        for (const n of g.nodes) if (n.alive && n.surf === this.surf && Math.hypot(n.x - P.x, n.z - P.z) < 1.9 + this.radius && Math.abs(n.y - P.y) < 2) { this.attacking = n; this.attackT = 0.25; break; }
        // blocked by a player structure → attack it
        if (this.attacking) { /* busy with the blossom */ }
        else if (_flow.occ && _flow.occ.alive && T.atk > 0 && !(_flow.occ.D && _flow.occ.D.fling)) { const pc = _flow.occ, d = Math.hypot(pc.body.pos.x - P.x, pc.body.pos.z - P.z) - pc.footR - this.radius; if (d < 0.55) { this.attacking = pc; this.attackT = 0; } }
        else if (T.smasher) { const pc = g.nearestPiece(P, this.radius + 1.6, this.height); if (pc) { this.attacking = pc; this.attackT = 0; } }
        // separation
        separation(this, g.enemies, _sep);
        wx += _sep.x; wz += _sep.z; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
      }
    }
    // ── integrate on the surface ──
    stride(this, st.ground, g.nav, dt, wx, wz, wantSpeed, frozen, _step); const mvx = _step.x, mvz = _step.z;
    this.collideBodies(dt);
    // wedged: the field says the way is open but a piece's body is in it — after two seconds without progress, break the piece
    if (active && !this.attacking && (wx || wz) && T.atk > 0) { this.jamT = (this.jamT || 0) + dt; if (this.jamT > 2) { if (this.jamX !== undefined && Math.hypot(P.x - this.jamX, P.z - this.jamZ) < 0.45) { const pc = g.nearestPiece(P, this.radius + 1.9, this.height); if (pc && !(pc.D && pc.D.fling)) { this.attacking = pc; this.attackT = 0; } } this.jamT = 0; this.jamX = P.x; this.jamZ = P.z; } }
    if (active && !this.attacking && (wx || wz)) this.yaw = N.dampAngle(this.yaw, Math.atan2(wx, wz), 7, dt);
    this.finish(dt, active && !this.attacking ? Math.hypot(mvx, mvz) : 0, 0);
  }
  updateFly(dt, active) {
    const g = this.game, st = g.stage, P = this.pos;
    if (!active || this.airborne) { this.aloft = 0; // falling out of the sky
      this.vel.y -= G * dt; P.addScaledVector(this.vel, dt); this.anim.play('flail', 0.1); const gy = st.yAt(P.x, P.z);
      if (P.y <= gy + 0.2 && gy > -1e8) { const vy = -this.vel.y; P.y = gy + 0.2; this.vel.set(0, 0, 0); g.fx.dust(P.x, gy, P.z, 6); if (vy > 6) g.log.as(this.shoveBy || 'terrain', undefined, () => this.damage(vy * 12, 'phys', { kinetic: true, silent: true, fell: true })); this.airborne = false; this.flyH = 0.3; }
      else if (P.y < st.physics.killY + 4) { this.hp = 0; this.die({ fell: true }); }
      this.finish(dt, 0, 0); return;
    }
    this.habit(dt); this.flyH = N.damp(this.flyH, this.fly, 1.5, dt);
    const dx = g.goal.x - P.x, dz = g.goal.z - P.z, d = Math.hypot(dx, dz) || 1; this.wob += dt;
    if (d < 1.8) { this.reachGoal(); return; } this.aloft = Math.min(this.flyH / this.fly, (d - 1.8) / 6.2);   // how much of its height it has: less and less as it comes down on the lamp (ElbowRoom: it is shown striking that, not something beside it)
    const px = -dz / d, pz = dx / d, wv = Math.sin(this.wob * 0.9) * 0.55 * Math.min(1, d / 10), sp = this.speed * (this.on('ice') > TRACE ? 0.7 : 1);
    let vx = (dx / d + px * wv) * sp, vz = (dz / d + pz * wv) * sp; const dr = Math.exp(-3 * dt), x0 = P.x, z0 = P.z;
    if (this.dodgeT > 0) { this.dodgeT -= dt; vx = (dx / d * 0.25 + px * this.dodge) * sp; vz = (dz / d * 0.25 + pz * this.dodge) * sp; }
    this.vel.x *= dr; this.vel.z *= dr; this.vel.y *= dr;
    P.x += (vx + this.vel.x) * dt; P.z += (vz + this.vel.z) * dt;
    let gy = st.yAt(P.x, P.z); if (gy < -1e8) gy = g.goal.y - 2; const lq = st.liquidAt(P.x, P.z, gy); if (lq) gy = lq.level;
    const ty = Math.max(gy + this.flyH, d < 8 ? g.goal.y + 1 + this.flyH * (d / 8) : -1e9) + this.vel.y * 0.2; P.y = N.damp(P.y, ty, 3, dt); P.y += this.vel.y * dt;
    if (this.vel.y > 6 || Math.hypot(this.vel.x, this.vel.z) > 9) { this.stunT = 1.2; this.stunBy = this.shoveBy; }
    this.yaw = N.dampAngle(this.yaw, Math.atan2(vx, vz), 5, dt); this.anim.play('walk', 0.2);
    this.collideBodies(dt);
    if (Math.hypot(P.x - x0, P.z - z0) < sp * dt * 0.35 && Math.hypot(this.vel.x, this.vel.z) < 1) { this.blockT = (this.blockT || 0) + dt; if (this.blockT > 0.5 && !(this.dodgeT > 0)) { this.blockT = 0; this.dodgeT = 1.6; this.dodge = this.dodge ? -this.dodge : (px * P.x + pz * P.z > 0 ? -1 : 1); } } else this.blockT = 0;   // a flyer pinned against a prop picks a side and goes round
    this.finish(dt, sp, 0);
  }
  updateAttack(dt) {
    const pc = this.attacking, g = this.game; if (!pc.alive) { this.attacking = null; return; }
    const dx = pc.body.pos.x - this.pos.x, dz = pc.body.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > pc.footR + this.radius + 1.6) { this.attacking = null; return; }
    this.yaw = N.dampAngle(this.yaw, Math.atan2(dx, dz), 9, dt); this.attackT -= dt;
    if (this.attackT <= 0) { this.attackT = this.T.smasher ? C.attack.smasherEvery : C.attack.every; const self = this;
      const hit = { at: { u: 0.5, fn() { if (self.dead || !pc.alive) return; pc.damage(Math.max(self.T.atk, pc.ley ? C.attack.leyAtLeast : 0) * g.hpScale, self); const k = self.T.smasher ? C.attack.smasherShove : C.attack.shove; g.shove(pc.body, (dx / d) * k, k * 0.5, (dz / d) * k); g.fx.hit('phys', (pc.body.pos.x + self.pos.x) / 2, self.pos.y + 0.8, (pc.body.pos.z + self.pos.z) / 2); g.soundAt(self.pos, 'thud', self.T.smasher ? 0.6 : 1.2); if (self.T.smasher) g.shake(0.25); } } };
      if (!this.anim.fire('attack', hit)) { this.anim.fire('cast'); hit.at.fn(); } }
  }
  /** what it does once every so many seconds, if it has a habit (its row in BALANCE.enemies says which, how often and how much; what each comes to is said in HABITS, for whoever has it) */
  habit(dt) { const h = this.T.habit; if (!h || (this.habitT -= dt) > 0) return; this.habitT = HABITS[h.does](this, h, this.game) === false ? 0.4 : h.every; }
  /** it is no more, and somebody was inside: they are where it stood, of the same element, and what clung to it falls on them (updateDead: burst) */
  bear() {
    const g = this.game, P = this.pos, [t, n] = this.T.bears; for (let i = 0; i < n; i++) { const e = new Enemy(g, t, { x: P.x, z: P.z, surf: this.surf }, { el: this.innate, hpMul: this.maxHp / (this.T.hp * g.hpScale) }); e.spawnT = e.rise; e.yaw = this.yaw; g.enemies.push(e); }
  }
  /** what it runs into (the framework's motor): bodies push it out or are shouldered aside, and a loose one that comes at it fast strikes it — that blow is what is said here */
  collideBodies(dt) {
    const g = this.game, P = this.pos, r = this.radius, cy = P.y + Math.min(this.height * 0.45, r + 0.2); _hit.self = this; _hit.cy = cy;
    contacts(this, g.stage.physics, g.nav, dt, cy, _hit);
  }
  struckBy(b, closing, nrm, cy) {
    const g = this.game, P = this.pos, r = this.radius, user = b.user, m = Math.min(b.mass, 12), e = closing * m, key = b.id; const last = this.icd.get(key);
    if (last === undefined || g.time - last > 0.35) { this.icd.set(key, g.time); g.log.as(user, undefined, () => {
      const base = e * C.kinetic * (user && user.kineticMul ? user.kineticMul : 1); this.damage(base, 'phys', { kinetic: true, dx: nrm[0], dz: nrm[2], src: user });
      if (user && user.el && !this.dead) this.damage(base * 0.3, user.el, { gauge: 1, src: user });
      g.fx.hit('phys', P.x - nrm[0] * r * 0.6, cy, P.z - nrm[2] * r * 0.6, 1.2); g.soundAt(P, 'thud', 0.7 + 3 / (m + 2)); if (e > 14) g.shake(Math.min(0.5, e * 0.012));
      const push = Math.min(14, e / this.mass * 0.6); g.shove(this, nrm[0] * push, Math.max(0, nrm[1]) * push + (e > 9 ? 2.5 : 0), nrm[2] * push);
      const im = Math.min(e * 0.35, b.mass * closing * 0.5) * (this.mass > 3 ? 1.6 : 1); b.applyImpulse(-nrm[0] * im, 0, -nrm[2] * im);
      if (user && user.onHitEnemy) user.onHitEnemy(this, e);
    }); }
  }
  recall() { const g = this.game, sp = g.spawns[(this.id + g.wave) % g.spawns.length], P = this.pos; g.fx.emerge(P.x, P.y, P.z, 1.2); P.set(sp.x + g.rng.range(-1, 1), sp.y, sp.z + g.rng.range(-1, 1)); this.surf = sp.surf; P.y = this.groundY(); this.vel.set(0, 0, 0); this.airborne = false; this.link = null; this.spawnT = 0; g.fx.emerge(P.x, P.y, P.z, 1.4); }
  reachGoal() { const g = this.game; this.leak = true; g.log.leak(this); g.lampHit(this); this.hp = 0; this.dead = true; this.dying = 0.75; this.attacking = null; g.fx.puff(this.pos.x, this.pos.y + 0.8, this.pos.z, 4, 0.9, 0x6a3048, 0.5, 0.6); }
  updateDead(dt) {
    this.dying += dt; const P = this.pos, st = this.game.stage; this.mat.uniforms.uFrost.value = 0;
    if (!this.bled && !this.airborne && !this.fly) { this.bled = true; this.game.log.as(this.hurtBy, undefined, () => this.game.burst(this)); }   // what clung to it falls round it, where it comes to lie: the next one along is burning, or wet, or live for it
    if (this.sunk !== undefined) { P.y = N.damp(P.y, this.sunk - this.height * 0.8, 1.5, dt); this.mat.uniforms.uDissolve.value = Math.min(1, this.dying / 0.9); if (this.dying > 0.9) this.remove(); this.anim.update(dt, null); this.place(); return; }
    if (this.airborne || this.fly) { this.vel.y -= G * dt; P.addScaledVector(this.vel, dt); const gy = st.yAt(P.x, P.z); if (gy > -1e8 && P.y <= gy + (this.fly ? 0.25 : 0)) { P.y = gy + (this.fly ? 0.25 : 0); this.vel.set(0, 0, 0); this.airborne = false; this.fly = 0; this.anim.play('rest', 0.15); st.game.fx.dust(P.x, gy, P.z, 4); } else if (this.fly) this.anim.play('flail', 0.15); }
    else { const dr = Math.exp(-4 * dt); this.vel.x *= dr; this.vel.z *= dr; const nx = P.x + this.vel.x * dt, nz = P.z + this.vel.z * dt, h = st.ground.heightOf(this.surf, nx, nz); if (h > -1e8) { P.x = nx; P.z = nz; P.y = N.damp(P.y, h, 20, dt); } }
    const t0 = this.T.boss ? 2.2 : 1.1; if (this.dying > t0) { const u = (this.dying - t0) / 0.9; this.mat.uniforms.uDissolve.value = u; if (u >= 1) this.remove(); }
    this.anim.update(dt, null); this.place();
  }
  /** common tail: animation, orientation, transform */
  finish(dt, moveSpeed, _) {
    const P = this.pos, a = this.anim; this.moveSpeed = N.damp(this.moveSpeed, moveSpeed, 10, dt);
    if (!this.fly && !this.airborne && !this.frozen) { if (this.c.spec.baseClip === 'float') a.play('float', 0.3); else a.play(this.moveSpeed > 0.25 ? 'walk' : 'idle', 0.3); }
    a.advance((this.moveSpeed * dt) / (this.c.spec.stride * this.scale));
    const dy = N.wrapAngle(this.yaw - (this._py ?? this.yaw)); this._py = this.yaw;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lvx = this.vel.x * cy - this.vel.z * sy, lvz = this.vel.x * sy + this.vel.z * cy;
    a.update(dt, { speed: this.moveSpeed / this.scale, turn: dt > 0 ? dy / dt : 0, vx: lvx, vz: lvz + this.moveSpeed });
    // align to slope (grounded walkers), smooth
    if (this.link) deckNormal(this, _n); else if (!this.fly && !this.airborne && this.surf) this.game.stage.ground.normalOf(this.surf, P.x, P.z, _n); else _n.copy(_up); this.tilt.lerp(_n, 1 - Math.exp(-6 * dt)).normalize();
    const grp = this.group; this.place(); _q.setFromUnitVectors(_up, _v.copy(this.tilt).lerp(_up, this.girth[0] > this.girth[1] ? 0.1 : 0.45).normalize());   /* (what goes on four legs lies along the slope, what goes on two leans into it) */ grp.quaternion.setFromAxisAngle(_up, this.yaw).premultiply(_q);
  }
  /** what clings to it, for the icons over its head */
  list(out) { out.length = 0; const o = this.outside.out, own = this.ward ? this.shieldEl : null;   /* (what its ward is made of has an icon of its own) */ if (this.superT > 0) out.push('superconduct'); if (this.frozenT > 0) out.push('ice'); for (let i = 0; i < SHOWN.length; i++) { const e = SHOWN[i]; if (o[e] > 0.05 && e !== own && !(e === 'ice' && this.frozenT > 0)) out.push(e); } if (this.quick) out.push('quicken'); return out; }
  /** element icons + health pips, drawn as one-frame sprites */
  markers(camRight) {
    if (this.dead || this.spawnT < 0.5) return; const g = this.game, P = this.group.position, y = P.y + this.height + 0.55, ic = g.iconSprites;
    this.list(_list); const n = _list.length, s = 0.78, now = g.time, seen = this._seen || (this._seen = {}), ag = this.outside.out;
    for (const k in seen) if (!_list.includes(k)) delete seen[k];
    for (let i = 0; i < n; i++) { const k = _list[i], off = (i - (n - 1) / 2) * s * 0.98, t0 = seen[k] ?? (seen[k] = now), pop = 1 + 0.7 * Math.max(0, 1 - (now - t0) / 0.2), low = ag[k] !== undefined && ag[k] < 0.32 && k !== this.innate, al = low ? 0.4 + 0.6 * Math.abs(Math.sin(now * 9)) : 1, bob = Math.sin(now * 2.4 + i * 1.3 + this.id) * 0.05, ex = EL[k === 'frozen' ? 'ice' : k === 'quicken' ? 'flora' : k] || EL.phys;
      const px = P.x + camRight.x * off, pz = P.z + camRight.z * off; ic.sprite('alpha', px, y + 0.5 + bob, pz, s * pop, ICON[k], WHITE, al); }
    if (this.shield > 0) { const k = this.shield / this.shieldMax, c = SH[this.shieldEl] || SH.stone, m = 3 + Math.ceil(k * 4), rr = this.radius * 1.5 + 0.3; for (let i = 0; i < m; i++) { const a = now * 1.6 + this.id + (i / m) * 6.283; g.particles.sprite('alpha', P.x + Math.cos(a) * rr, P.y + this.height * (0.35 + 0.3 * Math.sin(now * 2 + i * 1.7)), P.z + Math.sin(a) * rr, 0.5 + this.radius * 0.3, N.SPR.facet, c, 0.95, a); }   // its ward: plates of that element circling it, fewer as it wears down
      ic.sprite('alpha', P.x, y + 0.5 + (n ? s * 1.1 : 0), P.z, s * 0.8, ICON[this.shieldEl], WHITE, 0.95); }
    if (this.hp < this.maxHp) { const pips = this.T.boss ? 12 : 5, k = this.hp / this.maxHp, col = k > 0.5 ? PIP_G : k > 0.25 ? PIP_Y : PIP_R, w = 0.2;
      for (let i = 0; i < pips; i++) { const off = (i - (pips - 1) / 2) * w, on = i < Math.ceil(k * pips - 1e-6); const px = P.x + camRight.x * off, pz = P.z + camRight.z * off; g.markers.sprite('alpha', px, y, pz, 0.28, N.SPR.dot, PIP_OFF, 0.8); if (on) g.markers.sprite('alpha', px, y, pz, 0.2, N.SPR.dot, col, 1); } }
  }
}
carries(Enemy);
/** which way is up on the deck it is crossing */
function deckNormal(e, out) { const L = e.link, f = e.linkFrom, b = e.linkTo, l = Math.hypot(b.x - f.x, b.z - f.z) || 1, ya = f.surf.heightAt(f.x, f.z), yb = b.surf.heightAt(b.x, b.z), y = (t) => (L.user && L.user.yAt ? L.user.yAt(t, ya, yb) : N.lerp(ya, yb, t)), t0 = Math.max(0, e.linkT - 0.1), t1 = Math.min(1, e.linkT + 0.1), g = (y(t1) - y(t0)) / ((t1 - t0) * l || 1); return out.set((-g * (b.x - f.x)) / l, 1, (-g * (b.z - f.z)) / l).normalize(); }
/** what the motor asks of a creature as it runs into things: which bodies are not in its way, how it shoulders one aside, what a blow is to it */
const _hit = { self: null, cy: 0, skip(b) { const u = b.user; return (u && (u.ghost || u.deck || u.link || u.flat)) || (this.self.ghostT > 0 && b.invMass === 0); }, shove(b, vx, vy, vz) { this.self.game.shove(b, vx, vy, vz); }, struck(b, closing, nrm) { this.self.struckBy(b, closing, nrm, this.cy); } }, _land = { vy: 0, y: 0 };
const _list3 = [0, 0, 0], WHITE = [1, 1, 1], PIP_G = [0.55, 0.95, 0.5], PIP_Y = [1, 0.85, 0.3], PIP_R = [1, 0.35, 0.3], PIP_OFF = [0.12, 0.1, 0.18];
/** the elements that show over a creature's head, in this order; less than a trace of one is as good as none */
const SHOWN = ['fire', 'water', 'volt', 'ice', 'flora'], TRACE = 0.05;
/** how often (a second) what clings to a creature shows a mote of itself coming off */
const DRIP = { water: 7, fire: 8, volt: 5, flora: 4, ice: 4 };
/** what a unit of a charge wearing in the wet on it, and a unit of green burning on it, cost something alive — in reaction blows (reactBase) */
const SHOCK = C.shock, BURN = C.alight;
const SH = { stone: [1, 0.76, 0.3], fire: [1, 0.45, 0.2], water: [0.25, 0.65, 1], volt: [0.72, 0.5, 1], ice: [0.55, 0.9, 1], flora: [0.6, 0.85, 0.2] };
