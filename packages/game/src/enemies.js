// Enemies — free-roaming agents: flow-field steering, knockback/ballistic motor, rigid-body coupling, elemental auras.
import * as N from 'ningine';
import { makeCreature } from './creatures.js';
import { Aura, EL, ICON, heightDamage } from './elements.js';
const { THREE } = N;

export const ETYPES = {
  // 凝团: drops of raw element. They hop; what they are made of decides what they leave behind
  jelly: { rig: 'jelly', hp: 40, speed: 1.9, radius: 0.5, mass: 0.7, reward: 5, scale: 1.25, atk: 5, dmg: 1, height: 1.05, hop: 1.55, jelly: true },
  jellyBig: { rig: 'jelly', hp: 190, speed: 1.3, radius: 0.9, mass: 2.6, reward: 12, scale: 2.3, atk: 18, dmg: 2, height: 1.9, hop: 1.05, jelly: true, split: 2 },
  // 蛮族: the folk of the wilds — clubs, a shaman, a chief in armour of its element
  nib: { rig: 'nib', hp: 60, speed: 1.75, radius: 0.5, mass: 1, reward: 6, scale: 1.6, atk: 9, dmg: 1, height: 1.7, tribe: true },
  brute: { rig: 'brute', hp: 460, speed: 1.05, radius: 1.0, mass: 7, reward: 26, scale: 1.9, atk: 60, dmg: 3, height: 2.7, smasher: true, chief: true },
  hex: { rig: 'hex', hp: 130, speed: 1.35, radius: 0.55, mass: 1, reward: 16, scale: 1.65, atk: 0, dmg: 2, height: 2.2, healer: true },
  // 蜥: four kinds, four ways of not going where the path goes
  fin: { rig: 'fin', hp: 96, speed: 2.35, radius: 0.65, mass: 1.5, reward: 10, scale: 1.55, atk: 10, dmg: 1, height: 1.15, swim: true, el: 'water' },
  ridge: { rig: 'ridge', hp: 230, speed: 1.3, radius: 0.85, mass: 3.6, reward: 17, scale: 1.7, atk: 30, dmg: 2, height: 1.4, burrow: true, el: 'stone' },
  wing: { rig: 'wing', hp: 66, speed: 2.5, radius: 0.75, mass: 0.7, reward: 9, scale: 1.5, atk: 0, dmg: 1, height: 0.9, fly: 3.4, bomb: true, el: 'fire' },
  horn: { rig: 'horn', hp: 320, speed: 1.2, radius: 0.95, mass: 5, reward: 20, scale: 1.75, atk: 34, dmg: 2, height: 1.75, charger: true, el: 'volt' },
  boss: { rig: 'warden', hp: 4200, speed: 0.8, radius: 1.8, mass: 40, reward: 250, scale: 3.4, atk: 200, dmg: 20, height: 4.6, smasher: true, boss: true },
};
const SHIELD_EFF = { fire: { water: 2, ice: 1, volt: 1, stone: 0.5, wind: 0.5, flora: 0.25, fire: 0 }, water: { flora: 2, ice: 1.5, volt: 1.5, fire: 1, stone: 0.5, wind: 0.5, water: 0 }, volt: { ice: 2, fire: 1.5, flora: 1, stone: 0.5, wind: 0.5, water: 0.5, volt: 0 }, ice: { fire: 2, volt: 1.5, stone: 1, wind: 0.5, water: 0.25, flora: 0.25, ice: 0 }, flora: { fire: 2, volt: 1, ice: 1, stone: 0.5, wind: 0.5, water: 0.25, flora: 0 }, stone: { stone: 1.5, fire: 0.5, water: 0.5, volt: 0.5, ice: 0.5, wind: 0.25, flora: 0.5 } };
const _flow = { x: 0, z: 0, dist: 0, link: null, occ: null }, _n = new THREE.Vector3(), _nrm = [0, 0, 0], _list = [], _q = new THREE.Quaternion(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3();
const G = 24;

const _gc = new THREE.Color(), _gcc = {}; const GLOWC = (hex) => _gcc[hex] || (_gc.set(hex), (_gcc[hex] = [_gc.r, _gc.g, _gc.b]));
export class Enemy {
  constructor(game, kind, spawn, o = {}) {
    const T = (this.T = ETYPES[kind]); this.game = game; this.kind = kind; this.id = game.nextId++;
    this.maxHp = this.hp = T.hp * (o.hpMul ?? 1) * game.hpScale; this.speed = T.speed * (o.speedMul ?? 1); this.radius = T.radius; this.mass = T.mass; this.reward = Math.round(T.reward * (o.rewardMul ?? 1));
    this.innate = o.el || T.el || null; this.aura = new Aura(this); if (this.innate) { this.aura.innate = this.innate; this.aura.g[this.innate] = 1; }
    this.shieldEl = o.shield || (T.chief && o.el ? o.el : (T.jelly || T.tribe) && o.el === 'stone' ? 'stone' : null); this.shieldMax = this.shield = this.shieldEl ? (T.chief ? 5 : T.jelly ? (T.split ? 3.5 : 2) : 2.5) * (o.shieldMul ?? 1) : 0;   // a chief wears its element as armour; stone hardens whatever is made of it
    if (this.innate === 'wind' && (T.jelly || T.tribe)) this.speed *= 1.3;
    const tint = this.innate ? EL[this.innate].color : undefined;
    const c = (this.c = makeCreature(game.atm, T.rig, { scale: T.scale * (o.scale ?? 1), tint, tintAmt: T.jelly ? 0.86 : 0.5, glow: this.innate ? EL[this.innate].hi : undefined }));
    this.scale = T.scale * (o.scale ?? 1); this.group = c.group; this.anim = c.anim; this.mat = c.mat; game.stage.root.add(this.group);
    this.surf = spawn.surf || game.stage.walkSurfaces[0]; this.pos = new THREE.Vector3(spawn.x + game.rng.range(-0.8, 0.8), 0, spawn.z + game.rng.range(-0.8, 0.8));
    this.fly = T.fly || (T.jelly && this.innate === 'wind' ? 1.5 : 0); this.flyH = this.fly; this.hopPh = game.rng.next(); this.hopN = 0; this.under = false; this.cycT = game.rng.range(2.2, 4); this.chargeCd = game.rng.range(1, 2.5); this.chargeT = 0; this.rearT = 0; this.dazeT = 0; this.bombCd = game.rng.range(1.5, 3); this.zapT = game.rng.range(2, 4); this.swimD = 0; const gy = this.groundY(); this.pos.y = gy + this.fly;
    this.vel = new THREE.Vector3(); this.yaw = Math.atan2(game.goal.x - this.pos.x, game.goal.z - this.pos.z); this.tilt = new THREE.Vector3(0, 1, 0);
    this.airborne = false; this.link = null; this.linkT = 0; this.stunT = 0; this.slow = 1; this.wetT = 0; this.attackT = 0; this.attacking = null; this.dead = false; this.dying = 0; this.removed = false; this.hitCd = 0; this.flash = 0; this.spawnT = 0; this.healT = 2; this.target = null;
    this.frozen = false; this.freezeResist = T.boss ? 0.3 : T.smasher ? 0.6 : 1; this.freezeBase = this.freezeResist; this.lastSrc = null; this.wob = game.rng.next() * 10; this.moveSpeed = 0; this.icd = new Map(); this.side = game.rng.sign(); this.leak = false; this.height = T.height * (o.scale ?? 1);
    this.mat.uniforms.uDissolve.value = 1; this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    game.fx.ring(this.pos.x, gy, this.pos.z, 1.4 * this.radius + 0.6, 0xb090ff, 0.6); game.fx.glow(this.pos.x, gy + 0.8, this.pos.z, 2.5, 0x9070ff, 0.5);
  }
  groundY() { const h = this.surf ? this.surf.heightAt(this.pos.x, this.pos.z) : N.NO_GROUND; return h > -1e8 ? h : (this.game.stage.ground.below(this.pos.x, this.pos.y + 0.5, this.pos.z, 1), this.game.stage.ground.y); }
  get cx() { return this.pos.x; } get cz() { return this.pos.z; }
  center(out) { return out.set(this.pos.x, this.pos.y + this.height * 0.5, this.pos.z); }

  // ── reactions come back through the game ──
  onReaction(type, data) { if (type === 'frozen') this.freezeResist = Math.max(0.2, this.freezeResist * 0.62); this.game.react(this, type, data); }
  applyElement(el, u = 1, src = null) { if (this.dead || this.under || !el || el === 'phys') return 1; return this.game.log.as(src, undefined, () => this.takeElement(el, u, src)); }
  takeElement(el, u, src) { if (src) { const k = src.id + el, t = this.icd.get(k); if (t !== undefined && this.game.time - t < 0.8) return 1; this.icd.set(k, this.game.time); } return this.aura.apply(el, u, src); }
  /** wear the elemental shield down by `n`; when it goes, the wearer reels */
  hitShield(n) { if (this.shield <= 0) return; const g = this.game; this.shield -= n; g.fx.ring(this.pos.x, this.pos.y + 0.3, this.pos.z, this.radius * 1.6, EL[this.shieldEl].hi, 0.3); if (this.shield <= 0) { this.shield = 0; this.stunT = 2.2; this.stunBy = g.log.who; g.fx.reaction('shatter', this.pos.x, this.pos.y, this.pos.z); g.audio.play('shatter'); this.anim.kick(0, -1, 2); } }
  /** amount, element, opts {gauge, src, dx, dz, kinetic, silent} */
  damage(amount, el = 'phys', o = {}) { return this.dead ? 0 : this.game.log.as(o.src, undefined, () => this.takeDamage(amount, el, o)); }
  takeDamage(amount, el, o) {
    const g = this.game; let mult = 1, brittle = 1, thin = 1; this.amp = null;
    if (this.under) { if (!(o.kinetic || el === 'stone')) return 0; this.surface(true); amount *= 1.5; }   // under the ground nothing reaches it but a blow that shakes the ground itself
    if (this.swimD > 0 && el !== 'volt' && el !== 'ice' && !o.kinetic) amount *= 0.5;                       // half under water: only what the water carries gets through whole
    if (this.dazeT > 0) amount *= 1.5;
    if (this.bubT > 0 && o.kinetic) this.bubT = Math.min(this.bubT, 0.01);
    let hm = 1; if (o.src && o.src.D && o.src.D.turret && !o.kinetic && o.src.alive) { hm = heightDamage(o.src.baseY - this.pos.y); if (hm > 1.12 && !o.silent && g.rng.chance(0.5)) g.fx.highGround(this.pos.x, this.pos.y + this.height, this.pos.z); }
    if (this.shield > 0) {
      const eff = o.kinetic ? (this.shieldEl === 'ice' || this.shieldEl === 'stone' ? 1.6 : 0.5) * Math.min(2, amount / 40) : (SHIELD_EFF[this.shieldEl]?.[el] ?? 0.3) * (o.gauge ?? 1);
      amount *= 0.12; this.hitShield(eff);
    } else if (el !== 'phys' && (o.gauge ?? 1) > 0) mult = this.applyElement(el, o.gauge ?? 1, o.src);
    if (this.dead) return 0;
    if (el === this.innate) amount *= 0.15;
    if ((o.kinetic || el === 'phys' || el === 'stone') && this.aura.superT > 0) amount *= brittle = 1.8;   // superconduct: brittle — anything that strikes rather than burns hits far harder
    if (el === this.vulnEl && g.time < this.vulnT) amount *= thin = 1.35;                                    // swirl: scattered element, thinned resistance
    const amp = this.amp; if (o.kinetic && this.aura.frozen) { this.aura.shatter(); }
    const dmg = amount * mult * hm; g.log.hurt(this, Math.min(dmg, Math.max(0, this.hp)), [[amp, mult], ['swirl', thin], ['superconduct', brittle]]); this.hp -= dmg; this.flash = Math.min(1, this.flash + 0.75);
    if (!o.silent && this.hitCd <= 0 && (dmg > this.maxHp * 0.04 || o.kinetic)) {
      this.hitCd = 0.3; const dx = o.dx ?? 0, dz = o.dz ?? 0, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lx = dx * cy - dz * sy, lz = dx * sy + dz * cy;
      this.anim.fire('hit', { ctx: { hx: lx, hz: lz || -1 }, weight: Math.min(1, 0.5 + dmg / this.maxHp * 2) }); this.anim.kick(lx, lz, 1.2);
    }
    if (this.hp <= 0) this.die(o);
    return dmg;
  }
  /** it cannot act for `t` seconds; a longer hold is not cut short */
  stun(t) { if (t > this.stunT) { this.stunT = t; this.stunBy = this.game.log.who; } }
  /** its pace drops to `k` for `t` seconds. A stronger drag already on it stays, unless this one takes over */
  hinder(k, t, takeOver = false) { this.dsK = takeOver ? k : Math.min(this.dsK ?? 1, k); this.dsT = t; this.hinderBy = this.game.log.who; }
  knock(vx, vy, vz) { if (this.under) return; this.game.log.shove(this); if (this.chargeT > 0) { vx *= 0.3; vz *= 0.3; vy = 0; } if (this.bubT > 0) { this.vel.x += vx * 1.5; this.vel.z += vz * 1.5; return; }   // in a bubble it weighs nothing: every push carries
    const k = 1 / Math.max(0.6, Math.sqrt(this.mass)); this.vel.x += vx * k; this.vel.z += vz * k; if (vy > 0) { this.vel.y = Math.max(this.vel.y, vy * k); if (vy * k > 2.5) { this.airborne = true; this.link = null; } } }
  die(o = {}) {
    if (this.dead) return; this.dead = true; this.dying = 0; const g = this.game; this.attacking = null;
    this.anim.frozen = false; this.mat.uniforms.uFrost.value = 0; if (!this.airborne && !this.fly) this.anim.play('rest', 0.2); this.anim.fire('die', { hold: true, ctx: { side: this.side, hip: this.c.spec.hip }, dur: this.T.boss ? 1.8 : this.c.spec.clips.die.dur });
    if (!this.leak) g.onKill(this, o.swept ? 'swept' : o.fell ? 'fell' : 'slain');
    if (this.under) { this.under = false; this.group.visible = true; }
    if (this.T.jelly && !this.leak && !o.swept && !(this.pos.y < g.stage.physics.killY + 5)) this.burst();
    g.audio.play('die', 0.8 + g.rng.next() * 0.5);
  }
  /** a 凝团 comes apart: what it was made of stays on the ground, and a big one leaves two small ones */
  burst() {
    const g = this.game, P = this.pos, el = this.innate, gy = this.fly ? g.stage.yAt(P.x, P.z) : P.y, big = !!this.T.split, r = big ? 2.2 : 1.5, e = EL[el || 'phys'];
    g.fx.p.emit({ pos: [P.x, P.y + 0.4, P.z], count: big ? 16 : 9, frame: N.SPR.drop, blend: 'alpha', life: [0.4, 0.8], speed: [2, 6], dir: [0, 1, 0], spread: 1, gravity: 16, size: [0.14, 0.3], color: e.color, stretch: 0.05 }); g.fx.ring(P.x, gy, P.z, r, e.hi, 0.4);
    g.log.as(this, undefined, () => {
      if (gy > -1e8) { if (el === 'fire') { g.fields.add('fire', P.x, gy, P.z, r * 0.8, { life: big ? 5 : 3.5 }); g.areaObjects(P.x, gy + 0.4, P.z, r, 'fire', true); } else if (el === 'water') g.fields.add('puddle', P.x, gy, P.z, r * 0.9, { life: 6 }); else if (el === 'ice') g.fields.add('ice', P.x, gy, P.z, r * 0.9, { life: 6 }); }
      if (el === 'volt' || el === 'ice' || el === 'fire') for (const pc of g.pieces) if (pc.alive && !pc.temp && Math.hypot(pc.pos.x - P.x, pc.pos.z - P.z) < r + pc.footR && Math.abs(pc.pos.y - P.y) < 3) this.afflict(pc, el, big ? 1.6 : 1);
      if (el === 'wind') { g.stage.physics.explode(P.x, gy - 0.2, P.z, r + 1.2, big ? 6 : 3.5, 0.8); g.fx.whirl(P.x, gy, P.z, r, 10, e.color, { speed: 10, h: 1.6, rise: 3 }); g.audio.play('gust', 1.3, 0.5); }
    });
    if (big && this.surf) for (let k = 0; k < this.T.split; k++) { const a = this.yaw + (k ? 1 : -1) * 1.6, m = new Enemy(g, 'jelly', { x: P.x + Math.sin(a) * 0.7, z: P.z + Math.cos(a) * 0.7, surf: this.surf }, { el, hpMul: 1 }); m.pos.x = P.x + Math.sin(a) * 0.7; m.pos.z = P.z + Math.cos(a) * 0.7; m.pos.y = P.y; m.spawnT = 0.6; m.mat.uniforms.uDissolve.value = 0; m.airborne = true; m.vel.set(Math.sin(a) * 3, 5.5, Math.cos(a) * 3); m.reward = 2; g.enemies.push(m); }
  }
  /** what an element does to something the player built: fire eats wood and plants, cold and lightning choke a core for a while */
  afflict(pc, el, k = 1) {
    const g = this.game; if (!pc.alive || !el || pc.spent === undefined) return; const P = pc.pos;
    if (el === 'fire') { if (pc.D.flammable) pc.ignite(); if (pc.D.plant || pc.D.flammable || pc.D.melts) pc.damage(12 * k * g.hpScale, this); g.fx.embers(P.x, P.y + 0.6, P.z, 4, 0xffa040, 3); }
    else if (el === 'ice' || el === 'volt') { if (pc.D.turret) { pc.jamT = Math.max(pc.jamT || 0, (el === 'ice' ? 2.2 : 1.5) * k); pc.jamEl = el; } g.fx.hit(el, P.x, P.y + 0.8, P.z, 0.7); }
    else if (el === 'water') { if (pc.burning) pc.douse(); }
  }
  /** 钻脊蜥 comes up — on its own, or shaken out by a blow */
  surface(forced) {
    if (!this.under) return; const g = this.game, P = this.pos; this.under = false; this.group.visible = true; this.cycT = forced ? 6 : 4.2; if (this.digShot) { this.anim.stop(this.digShot, 0.05); this.digShot = null; }
    this.anim.fire('emerge', { ctx: { hip: this.c.spec.hip } }); g.fx.dust(P.x, P.y, P.z, 12, 0xc8a878, 1.2); g.fx.ring(P.x, P.y, P.z, 2.4, 0xffe0a0, 0.4); g.audio.play('thud', 0.7);
    g.fx.p.emit({ pos: [P.x, P.y + 0.2, P.z], count: 10, frame: N.SPR.shard, blend: 'alpha', life: [0.5, 0.9], speed: [3, 7], dir: [0, 1, 0], spread: 0.8, gravity: 18, size: [0.15, 0.35], color: 0x9a7a58, spin: 9 });
    if (forced) { this.stunT = Math.max(this.stunT, 2); this.dazeT = 2; g.fx.reaction('shatter', P.x, P.y, P.z); }
    else { g.stage.physics.explode(P.x, P.y - 0.4, P.z, 2.4, 3, 1); for (const pc of g.pieces) if (pc.alive && !pc.temp && Math.hypot(pc.pos.x - P.x, pc.pos.z - P.z) < 1.4 + pc.footR && Math.abs(pc.pos.y - P.y) < 2.5) pc.damage(this.T.atk * 0.4 * g.hpScale, this); }
  }
  remove() { if (this.removed) return; this.removed = true; this.group.removeFromParent(); this.mat.dispose(); this.mat.outlineMaterial?.dispose(); this.c.mesh.skeleton.dispose(); }

  update(dt) {
    const g = this.game, st = g.stage, P = this.pos, T = this.T;
    this.spawnT += dt; if (this.spawnT < 0.6) { this.mat.uniforms.uDissolve.value = 1 - N.Ease.cubicOut(this.spawnT / 0.6); } else if (!this.dead) this.mat.uniforms.uDissolve.value = 0;
    this.flash = Math.max(0, this.flash - dt * 5); this.mat.uniforms.uFlash.value = this.flash * 0.4; this.hitCd -= dt;
    if (this.dead) return this.updateDead(dt);
    this.aura.update(dt); if (this.dead) return; // burned to death by its own aura: no last step into the lamp
    const frozen = this.aura.frozen; if (frozen !== this.frozen) { this.frozen = frozen; this.anim.frozen = frozen; if (frozen) g.audio.play('freeze'); }
    this.mat.uniforms.uFrost.value = N.damp(this.mat.uniforms.uFrost.value, frozen ? 1 : this.aura.g.ice > 0 ? 0.3 : 0, 10, dt);
    this.hopping = false; if (this.dazeT > 0) this.dazeT -= dt;
    if (this.T.jelly) this.updateJelly(dt);
    if (this.stunT > 0) this.stunT -= dt; if (this.freezeResist < this.freezeBase) this.freezeResist = Math.min(this.freezeBase, this.freezeResist + dt * 0.04);
    if (this.bubT > 0) return this.updateBubble(dt);
    const active = !frozen && this.stunT <= 0;
    let wx = 0, wz = 0, wantSpeed = 0;

    if (this.fly) return this.updateFly(dt, active);

    if (this.airborne) {
      this.vel.y -= G * dt; P.addScaledVector(this.vel, dt);
      const s = st.ground.below(P.x, P.y + 0.4, P.z, 0.5), gy = st.ground.y;
      if (s && P.y <= gy) { // land
        const vy = -this.vel.y; P.y = gy; this.airborne = false; this.surf = s; this.vel.y = 0; this.vel.x *= 0.5; this.vel.z *= 0.5;
        g.fx.dust(P.x, gy, P.z, 5); this.anim.kick(0, 0, 0); this.anim.fire('hit', { ctx: { hx: 0, hz: 0.01 }, weight: 0.8 });
        if (vy > 7.5) { g.log.as(this.shoveBy || 'terrain', undefined, () => { this.damage((vy - 7.5) * 9 * (1 + this.mass * 0.15) * g.hpScale, 'phys', { kinetic: true, silent: true, fell: true }); g.fx.ring(P.x, gy, P.z, 1.2 + this.radius, 0xfff0d0, 0.35); this.stun(0.5); }); } // knocked off high ground
        const lq = s === st.groundSurf ? st.liquidAt(P.x, P.z, gy) : null; if (lq && lq.depth > 0.2) { g.fx.splash(P.x, lq.level, P.z, 1.3); g.audio.play('splash'); }
      } else if (P.y < st.physics.killY + 4) { this.hp = 0; this.die({ fell: true }); g.audio.play('fall'); }
      if (!frozen) this.anim.play('flail', 0.12);
      this.finish(dt, 0, 0); return;
    }

    // ── link traversal (bridges / ramps) ──
    if (this.link) {
      const L = this.link, a = this.linkFrom, b = this.linkTo, len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      if (!L.enabled) { this.link = null; this.attacking = null; this.airborne = true; this.vel.set(0, 0, 0); return; }
      if (active && this.attacking) { this.updateAttack(dt); if (this.attacking) { this.finish(dt, 0, 0); return; } }
      if (active && L.blockers && L.blockers.length && T.atk > 0) for (const q of L.blockers) { if (!q.p.alive) continue; const gap = ((a === L.a ? q.t : 1 - q.t) - this.linkT) * len - q.p.footR - this.radius; if (gap > -1 && gap < 0.4) { this.attacking = q.p; this.attackT = 0; this.finish(dt, 0, 0); return; } }
      if (active) this.linkT += (this.speed * this.slow * dt) / len;
      const t = Math.min(1, this.linkT), ya = a.surf.heightAt(a.x, a.z), yb = b.surf.heightAt(b.x, b.z);
      const off = this.linkOff * Math.min(1, t * len, (1 - t) * len);   // spread out on the deck, back on the line at both ends: only the end points themselves are sure to be walkable
      P.x = N.lerp(a.x, b.x, t) + off * (b.z - a.z) / len; P.z = N.lerp(a.z, b.z, t) - off * (b.x - a.x) / len; P.y = L.user && L.user.yAt ? L.user.yAt(t, ya, yb) : N.lerp(ya, yb, t);
      this.yaw = N.dampAngle(this.yaw, Math.atan2(b.x - a.x, b.z - a.z), 8, dt);
      if (t >= 1) { this.surf = b.surf; this.link = null; }
      if (Math.hypot(this.vel.x, this.vel.z) > 3.5) { this.link = null; this.airborne = true; } // knocked off the bridge
      const dr = Math.exp(-5.5 * dt); this.vel.x *= dr; this.vel.z *= dr;   // a deck grips like the ground does: light shoves fade instead of adding up to a fall
      this.finish(dt, active ? this.speed * this.slow : 0, 0); return;
    }

    // ── steering ──
    this.slow = 1; const gy0 = this.groundY();
    const lq = this.surf === st.groundSurf ? st.liquidAt(P.x, P.z, gy0) : null;
    const swim = !!T.swim && !!lq && lq.kind !== 'lava' && !(st.waterFrozen > 0.5); this.swimD = swim && lq.depth > 0.28 ? lq.depth : 0; this.swimY = swim ? lq.level : 0;
    if (lq && lq.depth > (st.def.drownDepth ?? 1.15) && lq.kind !== 'lava' && !T.boss && !swim && !(this.fly) && !(st.waterFrozen > 0.5)) { g.fx.splash(P.x, lq.level, P.z, 1.6); g.audio.play('splash'); this.vel.set(0, 0, 0); this.hp = 0; this.die({ swept: true }); this.sunk = lq.level; return; }
    if (lq && lq.depth > 0.12) { if (lq.kind === 'lava') { this.wetT -= dt; if (this.wetT <= 0) { this.wetT = 0.5; g.log.as('lava', undefined, () => this.damage(12 * g.hpScale, 'fire', { gauge: 1, silent: true })); } } else { this.slow *= swim ? 1.5 : 0.72; if (swim && this.swimD > 0 && g.rng.chance(dt * 5)) g.fx.splash(P.x, lq.level, P.z, 0.45); this.wetT -= dt; if (this.wetT <= 0) { this.wetT = 0.9; g.log.as('terrain', undefined, () => this.applyElement('water', 1)); if (g.rng.chance(0.6)) g.fx.splash(P.x, lq.level, P.z, 0.5); } } }
    if (this.aura.g.ice > 0) this.slow *= 0.75;
    if (g.envSlow) this.slow *= g.envSlow(this);
    if (this.dsT > 0) { this.dsT -= dt; this.slow *= this.dsK; } // standing in a device's field (泉眼 / 霜灯)
    // wedged against scenery: after a while without progress, slip past static props
    if (this.ghostT > 0) this.ghostT -= dt;
    if (this.navV !== g.nav.version) { this.navV = g.nav.version; this.lastDist = undefined; }
    this.progT = (this.progT || 0) + dt; if (this.progT > 2.5) { this.progT = 0; g.nav.flow(this.surf, P.x, P.z, _flow); const d0 = _flow.dist; if (active && !this.attacking && !this.link && this.lastDist !== undefined && d0 < 1e8 && this.lastDist - d0 < 0.6) this.ghostT = 3; this.lastDist = d0; }
    // lost (knocked somewhere with no way to the lamp): the rift pulls it back
    if (active && !this.attacking && !this.swimD) { g.nav.flow(this.surf, P.x, P.z, _flow); if (_flow.dist >= 1e8) { this.lostT = (this.lostT || 0) + dt; if (this.lostT > 3.5) { this.lostT = 0; this.recall(); return; } } else this.lostT = 0; }
    if (active) {
      if (this.attacking) this.updateAttack(dt);
      else {
        g.nav.flow(this.surf, P.x, P.z, _flow);
        const gd = Math.hypot(g.goal.x - P.x, g.goal.z - P.z);
        if (gd < 1.7 + this.radius && this.surf === g.goal.surf) { this.reachGoal(); return; }
        if (_flow.link && !_flow.occ) { const L = _flow.link, from = L.nb === g.nav.node(this.surf, P.x, P.z) && !L.oneWay ? L.b : L.a, to = from === L.a ? L.b : L.a, d = Math.hypot(from.x - P.x, from.z - P.z);
          if (d < 0.7) { this.link = L; this.linkFrom = from; this.linkTo = to; this.linkT = 0; this.linkOff = g.rng.range(-0.35, 0.35) * (L.user?.width ?? 1); }
          else { _flow.x = (from.x - P.x) / d; _flow.z = (from.z - P.z) / d; } }
        this.surf.normalAt(P.x, P.z, _n); const grade = -(_n.x * _flow.x + _n.z * _flow.z) / Math.max(0.4, _n.y); this.grade = grade; this.slow *= N.clamp(1 - grade * 0.6, 0.6, 1.22); // climbing is slow, descending quick
        wx = _flow.x; wz = _flow.z; wantSpeed = this.speed * this.slow;
        if (this.swimD > 0 && _flow.dist >= 1e8) { wx = (g.goal.x - P.x) / (gd || 1); wz = (g.goal.z - P.z) / (gd || 1); }   // out in deep water there is no path to follow: it makes for the lamp and comes ashore where it can
        if (T.hop) { const h0 = this.hopPh % 1; this.hopPh += dt * T.hop * Math.min(1.15, this.slow + 0.15); const h = this.hopPh % 1; this.hopping = true; this.anim.ctx.hop = h; wantSpeed *= h > 0.25 && h < 0.78 ? 1.9 : 0; if (h0 < 0.78 && h >= 0.78) this.land(); }
        if (T.burrow && this.updateBurrow(dt, gd)) { /* under ground */ }
        if (T.charger) { const c = this.updateCharge(dt, wx, wz); if (c) { wx = c[0]; wz = c[1]; wantSpeed = c[2]; } }
        // a ley blossom within reach is trampled before anything else
        if (!this.under && !(this.chargeT > 0)) for (const n of g.nodes) if (n.alive && n.surf === this.surf && Math.hypot(n.x - P.x, n.z - P.z) < 1.9 + this.radius && Math.abs(n.y - P.y) < 2) { this.attacking = n; this.attackT = 0.25; break; }
        // blocked by a player structure → attack it
        if (this.attacking || this.under || this.chargeT > 0 || this.rearT > 0) { /* busy with the blossom, or not stopping for anything */ }
        else if (_flow.occ && _flow.occ.alive && T.atk > 0 && !(_flow.occ.D && (_flow.occ.D.fling || _flow.occ.D.loose))) { const pc = _flow.occ, d = Math.hypot(pc.body.pos.x - P.x, pc.body.pos.z - P.z) - pc.footR - this.radius; if (d < 0.55) { this.attacking = pc; this.attackT = 0; } }
        else if (T.smasher) { const pc = g.nearestPiece(P, this.radius + 1.6, this.height); if (pc) { this.attacking = pc; this.attackT = 0; } }
        // separation
        let sx = 0, sz = 0; const E = g.enemies;
        for (let i = 0; i < E.length; i++) { const o = E[i]; if (o === this || o.dead || o.fly || o.airborne || o.under !== this.under) continue; const dx = P.x - o.pos.x, dz = P.z - o.pos.z, rr = this.radius + o.radius + 0.15, d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-5) { const d = Math.sqrt(d2), k = (rr - d) / rr * (o.mass / (o.mass + this.mass)) * 2.2; sx += (dx / d) * k; sz += (dz / d) * k; } }
        wx += sx; wz += sz; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
        if (T.healer) this.updateHealer(dt);
      }
    }
    // ── integrate on the surface ──
    let sf = this.surf.frictionAt ? this.surf.frictionAt(P.x, P.z) : (this.surf.friction ?? 1); if (this.slickT > 0) { this.slickT -= dt; sf = Math.min(sf, 0.22); }   // on an ice sheet
    const fr = (frozen ? 0.5 : 5.5) * sf, s = this.surf; s.normalAt(P.x, P.z, _n);
    const kv = Math.hypot(this.vel.x, this.vel.z); if (frozen || sf < 0.6 || kv > 1.2) { const sl = frozen || sf < 0.6 ? 1 : 0.25; let px = _n.x, pz = _n.z;
      const back = px * wx + pz * wz; if (back < 0) { const k = back / (wx * wx + wz * wz); px -= wx * k; pz -= wz * k; }   // a slope carries a walker aside or along, never back against its own steps: on ice that pull can equal a chilled walker's pace and hold it for good
      this.vel.x += px * G * 0.8 * sl * dt; this.vel.z += pz * G * 0.8 * sl * dt; }
    const dr = Math.exp(-fr * dt); this.vel.x *= dr; this.vel.z *= dr;
    let mvx = wx * wantSpeed, mvz = wz * wantSpeed;
    if (sf < 0.6) { this.slipX = N.damp(this.slipX ?? mvx, mvx, 1.6, dt); this.slipZ = N.damp(this.slipZ ?? mvz, mvz, 1.6, dt); mvx = this.slipX; mvz = this.slipZ; } else { this.slipX = mvx; this.slipZ = mvz; }
    // walking is constrained to walkable cells (slide along obstacles); whoever was thrown onto a bad one may step off it
    let nx = P.x + mvx * dt, nz = P.z + mvz * dt;
    if (!this.swimD && !g.nav.walkable(s, nx, nz) && g.nav.walkable(s, P.x, P.z)) { if (g.nav.walkable(s, nx, P.z)) nz = P.z; else if (g.nav.walkable(s, P.x, nz)) nx = P.x; else { nx = P.x; nz = P.z; } }
    // knockback is not: it can shove them into water, off cliffs, off islands
    nx += this.vel.x * dt; nz += this.vel.z * dt;
    const hNew = s.heightAt(nx, nz);
    if (hNew < -1e8 || hNew < P.y - 1.4) { P.x = nx; P.z = nz; this.airborne = true; this.vel.y = Math.max(this.vel.y, 0.5); this.vel.x += mvx * 0.3; this.vel.z += mvz * 0.3; }
    else if (hNew > P.y + 1.1 && Math.hypot(this.vel.x, this.vel.z) > 0.3) { this.vel.x *= -0.3; this.vel.z *= -0.3; } // slammed into a wall
    else { P.x = nx; P.z = nz; P.y = N.damp(P.y, hNew, 22, dt); if (Math.abs(P.y - hNew) > 0.6) P.y = hNew; }
    if (this.vel.y > 2.5) this.airborne = true; else this.vel.y = 0;
    if (!this.under) this.collideBodies(dt);
    // wedged: the field says the way is open but a piece's body is in it — after two seconds without progress, break the piece
    if (active && !this.attacking && !this.under && !(this.chargeT > 0) && (wx || wz) && T.atk > 0) { this.jamT = (this.jamT || 0) + dt; if (this.jamT > 2) { if (this.jamX !== undefined && Math.hypot(P.x - this.jamX, P.z - this.jamZ) < 0.45) { const pc = g.nearestPiece(P, this.radius + 1.9, this.height); if (pc && !(pc.D && (pc.D.fling || pc.D.loose))) { this.attacking = pc; this.attackT = 0; } } this.jamT = 0; this.jamX = P.x; this.jamZ = P.z; } }
    if (active && !this.attacking && (wx || wz)) this.yaw = N.dampAngle(this.yaw, Math.atan2(wx, wz), 7, dt);
    this.finish(dt, active && !this.attacking ? Math.hypot(mvx, mvz) : 0, 0);
  }
  updateFly(dt, active) {
    const g = this.game, st = g.stage, P = this.pos;
    if (!active || this.airborne) { // falling out of the sky
      this.vel.y -= G * dt; P.addScaledVector(this.vel, dt); this.anim.play('flail', 0.1); const gy = st.yAt(P.x, P.z);
      if (P.y <= gy + 0.2 && gy > -1e8) { const vy = -this.vel.y; P.y = gy + 0.2; this.vel.set(0, 0, 0); g.fx.dust(P.x, gy, P.z, 6); if (vy > 6) g.log.as(this.shoveBy || 'terrain', undefined, () => this.damage(vy * 12, 'phys', { kinetic: true, silent: true, fell: true })); this.airborne = false; this.flyH = 0.3; }
      else if (P.y < st.physics.killY + 4) { this.hp = 0; this.die({ fell: true }); }
      this.finish(dt, 0, 0); return;
    }
    this.flyH = N.damp(this.flyH, this.fly, 1.5, dt);
    const dx = g.goal.x - P.x, dz = g.goal.z - P.z, d = Math.hypot(dx, dz) || 1; this.wob += dt;
    if (d < 1.8) { this.reachGoal(); return; }
    const px = -dz / d, pz = dx / d, wv = Math.sin(this.wob * 0.9) * 0.55 * Math.min(1, d / 10), sp = this.speed * (this.aura.g.ice > 0 ? 0.7 : 1);
    let vx = (dx / d + px * wv) * sp, vz = (dz / d + pz * wv) * sp; const dr = Math.exp(-3 * dt), x0 = P.x, z0 = P.z;
    if (this.dodgeT > 0) { this.dodgeT -= dt; vx = (dx / d * 0.25 + px * this.dodge) * sp; vz = (dz / d * 0.25 + pz * this.dodge) * sp; }
    this.vel.x *= dr; this.vel.z *= dr; this.vel.y *= dr;
    P.x += (vx + this.vel.x) * dt; P.z += (vz + this.vel.z) * dt;
    let gy = st.yAt(P.x, P.z); if (gy < -1e8) gy = g.goal.y - 2; const lq = st.liquidAt(P.x, P.z, gy); if (lq) gy = lq.level;
    const ty = Math.max(gy + this.flyH, d < 8 ? g.goal.y + 1 + this.flyH * (d / 8) : -1e9) + this.vel.y * 0.2; P.y = N.damp(P.y, ty, 3, dt); P.y += this.vel.y * dt;
    if (this.vel.y > 6 || Math.hypot(this.vel.x, this.vel.z) > 9) { this.stunT = 1.2; this.stunBy = this.shoveBy; }
    this.yaw = N.dampAngle(this.yaw, Math.atan2(vx, vz), 5, dt); this.anim.play(this.T.jelly ? 'idle' : 'walk', 0.2);
    if (this.T.bomb) { this.bombCd -= dt; if (this.bombCd <= 0) { this.bombCd = 0.4; for (const pc of g.pieces) { if (!pc.alive || pc.temp || pc.D.fling || pc.D.loose || Math.hypot(pc.pos.x - P.x, pc.pos.z - P.z) > 2.1 + pc.footR || pc.pos.y > P.y) continue; this.bombCd = 6; this.bomb(pc); break; } } }
    this.collideBodies(dt);
    if (Math.hypot(P.x - x0, P.z - z0) < sp * dt * 0.35 && Math.hypot(this.vel.x, this.vel.z) < 1) { this.blockT = (this.blockT || 0) + dt; if (this.blockT > 0.5 && !(this.dodgeT > 0)) { this.blockT = 0; this.dodgeT = 1.6; this.dodge = this.dodge ? -this.dodge : (px * P.x + pz * P.z > 0 ? -1 : 1); } } else this.blockT = 0;   // a flyer pinned against a prop picks a side and goes round
    this.finish(dt, sp, 0);
  }
  updateAttack(dt) {
    const pc = this.attacking, g = this.game; if (!pc.alive) { this.attacking = null; return; }
    const dx = pc.body.pos.x - this.pos.x, dz = pc.body.pos.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d > pc.footR + this.radius + 1.6) { this.attacking = null; return; }
    this.yaw = N.dampAngle(this.yaw, Math.atan2(dx, dz), 9, dt); this.attackT -= dt;
    if (this.attackT <= 0) { this.attackT = this.T.smasher ? 1.5 : 1.0; const self = this;
      const hit = { at: { u: 0.5, fn() { if (self.dead || !pc.alive) return; pc.damage(Math.max(self.T.atk, pc.ley ? 8 : 0) * g.hpScale, self); const b = pc.body, k = self.T.smasher ? 5 * Math.min(b.mass, 6) : 0.8; b.applyImpulse((dx / d) * k, k * 0.5, (dz / d) * k, b.pos.x, b.pos.y + 0.4, b.pos.z); g.fx.hit('phys', (pc.body.pos.x + self.pos.x) / 2, self.pos.y + 0.8, (pc.body.pos.z + self.pos.z) / 2); g.audio.play('thud', self.T.smasher ? 0.6 : 1.2); if (self.T.smasher) g.shake(0.25); if (pc.kind && pc.spent !== undefined) { if (self.innate) self.afflict(pc, self.innate); if (self.T.chief && self.innate) self.slam(pc); } } } };
      if (!this.anim.fire('attack', hit)) { this.anim.fire('cast'); hit.at.fn(); } }
  }
  /** sealed in a bubble (浮沫釜): lifted off the ground, helpless, drifting wherever it is pushed until the bubble goes. The heavy ones are only soaked and slowed */
  bubble(t, src) {
    const g = this.game; if (this.dead || this.under || this.T.boss) return; this.shoveBy = src;
    if (this.fly) { this.stun(1.6); this.stunBy = src; return; }
    if (this.mass >= 4) { this.hinder(0.5, t * 0.7); g.fx.splash(this.pos.x, this.pos.y + 0.4, this.pos.z, 1); return; }
    this.bubT = t; this.bubY = this.pos.y; this.link = null; this.attacking = null; this.airborne = false; this.chargeT = 0; this.rearT = 0; this.vel.y = 0; this.stunBy = src; g.fx.ring(this.pos.x, this.pos.y, this.pos.z, 1.4, 0xa8e4ff, 0.4);
  }
  updateBubble(dt) {
    const g = this.game, st = g.stage, P = this.pos, lift = 1.9 + this.radius; this.bubT -= dt;
    const gy = st.yAt(P.x, P.z), base = gy > -1e8 ? Math.max(gy, this.bubY - 3) : this.bubY - 0.5 * dt * 60 * dt; if (gy > -1e8) this.bubY = N.damp(this.bubY, gy, 1.5, dt); else this.bubY -= dt * 0.8;   // over the void it sinks slowly: get it back, or let it go
    P.y = N.damp(P.y, (gy > -1e8 ? base : this.bubY) + lift + Math.sin(g.time * 2.2 + this.id) * 0.18, 3.2, dt);
    const dr = Math.exp(-0.55 * dt); this.vel.x *= dr; this.vel.z *= dr; if (g.wind) { const w = g.wind(P.x, P.z); if (w) { this.vel.x += w[0] * dt * 2.2; this.vel.z += w[1] * dt * 2.2; } }
    P.x += this.vel.x * dt; P.z += this.vel.z * dt; this.anim.play('flail', 0.2); this.yaw += dt * 0.8;
    g.particles.sprite('alpha', P.x, P.y + this.height * 0.5, P.z, (this.radius * 2 + this.height) * 1.15 * (1 + Math.sin(g.time * 5 + this.id) * 0.03), N.SPR.bubble, BUB, 0.8); g.particles.sprite('add', P.x - 0.3, P.y + this.height * 0.8, P.z, this.radius * 1.2, N.SPR.glow, WHITE, 0.25);
    if (this.bubT <= 0 || this.frozen) { this.bubT = 0; this.airborne = true; this.vel.y = 0; this.surf = st.ground.below(P.x, P.y + 0.4, P.z, 0.5) || this.surf; g.fx.splash(P.x, P.y + this.height * 0.5, P.z, 1.4); g.audio.play('splash', 1.5, 0.6); this.applyElement('water', 1, this.shoveBy); this.stun(0.4); }
    this.finish(dt, 0, 0);
  }
  /** 蛮王: the blow carries on through the ground — everything built nearby feels it, and the chief's element stays where it struck */
  slam(pc) {
    const g = this.game, P = pc.pos, el = this.innate, gy = this.pos.y; g.fx.ring(P.x, gy, P.z, 3.4, el ? EL[el].hi : 0xffe0b0, 0.5); g.fx.dust(P.x, gy, P.z, 10, 0xd8c8a8, 1.2); g.stage.physics.explode(P.x, gy - 0.4, P.z, 3.2, 3.5, 0.8);
    for (const o of g.pieces) { if (o === pc || !o.alive || o.temp || Math.hypot(o.pos.x - P.x, o.pos.z - P.z) > 3.2 + o.footR || Math.abs(o.pos.y - P.y) > 3) continue; o.damage(this.T.atk * 0.3 * g.hpScale, this); if (el) this.afflict(o, el); }
    if (el === 'fire') g.fields.add('fire', P.x, gy, P.z, 1.6, { life: 4 }); else if (el === 'ice') g.fields.add('ice', P.x, gy, P.z, 1.8, { life: 6 }); else if (el === 'water') g.fields.add('puddle', P.x, gy, P.z, 1.8, { life: 6 });
  }
  /** 绒翼蜥 lets something fall on what it flies over */
  bomb(pc) {
    const g = this.game, P = this.pos, el = this.innate || 'fire', e = EL[el], T2 = pc.pos, gy = pc.baseY; this.anim.fire('attack');
    g.ribbons.beam([P.x, P.y - 0.2, P.z], [T2.x, T2.y + 0.4, T2.z], { width: 0.22, color: e.color, life: 0.22 }); g.fx.hit(el, T2.x, T2.y + 0.5, T2.z, 1); g.audio.play(el === 'fire' ? 'ignite' : 'zap', 1.2, 0.6);
    g.log.as(this, undefined, () => { pc.damage(7 * g.hpScale * (pc.D.plant ? 2 : 1), this); this.afflict(pc, el, 1); if (el === 'fire') g.fields.add('fire', T2.x, gy, T2.z, 1.2, { life: 3 }); else if (el === 'ice') g.fields.add('ice', T2.x, gy, T2.z, 1.4, { life: 5 }); else if (el === 'water') g.fields.add('puddle', T2.x, gy, T2.z, 1.4, { life: 5 }); });
  }
  /** a 凝团 between hops: the volt kind bleeds its charge into whatever core is near, the flora kind knits itself back together unless it is burning */
  updateJelly(dt) {
    const g = this.game, P = this.pos, el = this.innate; if (this.spawnT < 0.6) return;
    if (el === 'flora' && this.hp < this.maxHp && !this.aura.burning && !(this.aura.g.fire > 0)) { this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.07 * dt); if (g.rng.chance(dt * 3)) g.fx.p.emit({ pos: [P.x, P.y + 0.5, P.z], count: 1, frame: N.SPR.leaf, blend: 'alpha', life: [0.5, 0.9], speed: [0.4, 1.2], dir: [0, 1, 0], spread: 0.6, size: [0.12, 0.2], color: 0xb8f070, spin: 5 }); }
    if (el === 'volt') { this.zapT -= dt; if (this.zapT <= 0) { this.zapT = 0.5; let best = null, bd = 3.4; for (const pc of g.pieces) { if (!pc.alive || !pc.D.turret) continue; const d = Math.hypot(pc.pos.x - P.x, pc.pos.z - P.z) - pc.footR; if (d < bd && Math.abs(pc.pos.y - P.y) < 3) { bd = d; best = pc; } }
      if (best) { this.zapT = 5; g.ribbons.bolt([P.x, P.y + 0.6, P.z], [best.pos.x, best.pos.y + 0.9, best.pos.z], { width: 0.16, color: EL.volt.color, life: 0.18, jag: 0.5, forks: 1 }); g.audio.play('zap', 1.4, 0.4); this.afflict(best, 'volt', 1); this.anim.fire('cast'); } } }
  }
  /** every landing: a puff of dust, and the water kind leaves the ground wet behind it */
  land() { const g = this.game, P = this.pos; this.hopN++; if (g.rng.chance(0.5)) g.fx.dust(P.x, P.y, P.z, 1, 0xe0d8c8, 0.4); if (this.innate === 'water' && this.hopN % 3 === 0) g.fields.add('puddle', P.x, P.y, P.z, 1.0, { life: 4, max: 1.4 }); else if (this.innate === 'ice' && this.hopN % 4 === 0) g.fields.add('ice', P.x, P.y, P.z, 0.9, { life: 3, max: 1.2 }); }
  /** 钻脊蜥: a few seconds above ground, a few below. Below, nothing built stands in its way and nothing aimed can find it. returns true while under */
  updateBurrow(dt, gd) {
    const g = this.game, P = this.pos; this.cycT -= dt;
    if (!this.under) { if (this.cycT <= 0 && gd > 7 && !this.frozen) { this.under = true; this.digT = 0.45; this.cycT = 3.4; this.digShot = this.anim.fire('dig', { hold: true, ctx: { hip: this.c.spec.hip } }); g.fx.dust(P.x, P.y, P.z, 8, 0xc8a878, 1); g.audio.play('roll', 0.7); } return false; }
    if (this.digT > 0) { this.digT -= dt; if (this.digT <= 0) this.group.visible = false; }
    else { g.particles.sprite('alpha', P.x, P.y + 0.42, P.z, 2.2, N.SPR.scorch, MOUND, 0.55, this.id, 1); g.particles.sprite('alpha', P.x, P.y + 0.44, P.z, 1.5 + Math.sin(g.time * 9) * 0.15, N.SPR.ring, MOUND_HI, 0.6, 0, 1);
      if (g.rng.chance(dt * 16)) g.fx.p.emit({ pos: [P.x, P.y + 0.15, P.z], count: 1, frame: N.SPR.shard, blend: 'alpha', life: [0.3, 0.6], speed: [1.5, 4], dir: [0, 1, 0], spread: 0.7, gravity: 16, size: [0.12, 0.26], color: 0x9a7a58, spin: 9 }); if (g.rng.chance(dt * 7)) g.fx.dust(P.x, P.y, P.z, 1, 0xc8a878, 0.6); }
    if (this.cycT <= 0 || gd < 5.5) this.surface(false);
    return this.under;
  }
  /** 撞角蜥: something built ahead of it, in a straight line — it rears, then runs it down. A wall heavy enough stops it cold and leaves it reeling. returns [dirX, dirZ, speed] while it is winding up or running */
  updateCharge(dt, wx, wz) {
    const g = this.game, P = this.pos;
    if (this.rearT > 0) { this.rearT -= dt; this.yaw = N.dampAngle(this.yaw, Math.atan2(this.chX, this.chZ), 10, dt); if (this.rearT <= 0) { this.chargeT = Math.min(2.4, this.chD / (this.speed * 4.2) + 0.5); g.audio.play('whoosh', 0.7); } return [this.chX, this.chZ, 0]; }
    if (this.chargeT > 0) { this.chargeT -= dt; const sp = this.speed * 4.2 * Math.max(0.6, this.slow);
      if (g.rng.chance(dt * 30)) g.fx.dust(P.x, P.y, P.z, 1, 0xd8d0c0, 0.8); if (g.rng.chance(dt * 12) && this.innate) g.fx.sparks(P.x, P.y + 0.8, P.z, 2, EL[this.innate].hi, 3, 4);
      for (const pc of g.pieces) { if (!pc.alive || pc.temp || pc.ghost || pc.link || pc.flat) continue; const b = pc.body, dx = b.pos.x - P.x, dz = b.pos.z - P.z, d = Math.hypot(dx, dz), along = dx * this.chX + dz * this.chZ; if (along < -0.2 || d > pc.footR + this.radius + 0.35 || Math.abs(b.pos.y - P.y - 0.8) > 2.2) continue;
        const heavy = b.invMass === 0 || (pc.D.struct && b.mass >= 5 && !pc.D.melts); g.log.as(this, undefined, () => { pc.damage(this.T.atk * (pc.D.turret ? 0.7 : 1) * g.hpScale, this); if (this.innate) this.afflict(pc, this.innate, 1.2); });
        const k = heavy ? 4 : (pc.D.turret ? 2.6 : 8) * Math.min(b.mass, 5), low = pc.D.turret ? -0.3 : 0.3;   // a core is bottom-heavy: it is shoved, not thrown b.wake(); b.applyImpulse(this.chX * k, pc.D.turret ? 0 : k * 0.45, this.chZ * k, b.pos.x, b.pos.y + low, b.pos.z); g.fx.hit('phys', (b.pos.x + P.x) / 2, P.y + 0.9, (b.pos.z + P.z) / 2, 1.5); g.audio.play('thud', 0.6); g.shake(0.3);
        if (heavy) { this.chargeT = 0; this.chargeCd = 7; this.dazeT = 3.2; this.stunT = Math.max(this.stunT, 3.2); this.stunBy = pc; this.vel.x = -this.chX * 4; this.vel.z = -this.chZ * 4; g.fx.reaction('shatter', P.x, P.y + 1, P.z); g.log.as(pc, undefined, () => this.damage(this.maxHp * 0.14, 'phys', { kinetic: true, src: pc })); return [0, 0, 0]; }
        this.chargeT = Math.min(this.chargeT, 0.5); }
      if (this.chargeT <= 0) this.chargeCd = 7; return [this.chX, this.chZ, sp]; }
    this.chargeCd -= dt; if (this.chargeCd > 0 || this.link) return null; this.chargeCd = 0.4; let best = null, bd = 10;
    for (const pc of g.pieces) { if (!pc.alive || pc.temp || pc.ghost || pc.link || pc.flat || pc.D.fling || pc.D.loose) continue; const dx = pc.pos.x - P.x, dz = pc.pos.z - P.z, d = Math.hypot(dx, dz); if (d < 2.2 || d > bd || Math.abs(pc.baseY - P.y) > 1.6 || (dx * wx + dz * wz) / d < 0.6) continue; bd = d; best = pc; }
    if (!best) return null; const dx = best.pos.x - P.x, dz = best.pos.z - P.z; this.chX = dx / bd; this.chZ = dz / bd; this.chD = bd; this.rearT = 0.75; this.anim.fire('rear'); g.fx.ring(P.x, P.y, P.z, 1.8, 0xffc0c0, 0.5); g.audio.play('spawn', 0.6);
    g.ribbons.beam([P.x, P.y + 0.3, P.z], [best.pos.x, best.baseY + 0.3, best.pos.z], { width: 0.5, color: 0xff7060, life: 0.7 });
    return [this.chX, this.chZ, 0];
  }
  updateHealer(dt) {
    this.healT -= dt; if (this.healT > 0) return; this.healT = 4; const g = this.game; let any = false;
    for (const o of g.enemies) { if (o === this || o.dead || o.hp >= o.maxHp) continue; if (Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 6) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.2 + 30); any = true; g.fx.p.emit({ pos: [o.pos.x, o.pos.y + 0.5, o.pos.z], count: 6, frame: N.SPR.star, life: [0.6, 1], speed: [0.5, 1.5], dir: [0, 1, 0], spread: 0.4, radius: 0.5, size: [0.15, 0.3], color: 0xff9ae0 }); } }
    if (any) { this.anim.fire('cast'); g.fx.rune(this.pos.x, this.pos.y, this.pos.z, 3, 0xff7ad8, 1); g.audio.play('heal'); }
  }
  collideBodies(dt) {
    const g = this.game, ph = g.stage.physics, P = this.pos, r = this.radius, cy = P.y + Math.min(this.height * 0.45, r + 0.2), B = ph.bodies;
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; if (b.sensor || (b.user && (b.user.ghost || b.user.deck || b.user.link || b.user.flat)) || (this.ghostT > 0 && b.invMass === 0)) continue; const rr = r + b.radius, dx = P.x - b.pos.x, dy = cy - b.pos.y, dz = P.z - b.pos.z; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
      const d = ph.pointDist(b, P.x, cy, P.z, _nrm); if (d > r) continue;
      const pen = r - d; let nx = _nrm[0], nz = _nrm[2]; const nl = Math.hypot(nx, nz);
      if (b.invMass > 0 && !b.sleeping) {
        b.velAt(P.x - _nrm[0] * d, cy - _nrm[1] * d, P.z - _nrm[2] * d, _list3);
        const rvx = _list3[0] - this.vel.x, rvy = _list3[1] - this.vel.y, rvz = _list3[2] - this.vel.z, closing = rvx * _nrm[0] + rvy * _nrm[1] + rvz * _nrm[2];
        if (closing > 2.2) {
          const user = b.user, m = Math.min(b.mass, 12), e = closing * m, key = b.id; const last = this.icd.get(key);
          if (last === undefined || g.time - last > 0.35) { this.icd.set(key, g.time); g.log.as(user, undefined, () => {
            const base = e * 3.2 * (user && user.kineticMul ? user.kineticMul : 1); this.damage(base, 'phys', { kinetic: true, dx: _nrm[0], dz: _nrm[2], src: user });
            if (user && user.el && !this.dead) this.damage(base * 0.3, user.el, { gauge: 1, src: user });
            g.fx.hit('phys', P.x - _nrm[0] * r * 0.6, cy, P.z - _nrm[2] * r * 0.6, 1.2); g.audio.play('thud', 0.7 + 3 / (m + 2)); if (e > 14) g.shake(Math.min(0.5, e * 0.012));
            const push = Math.min(14, e / this.mass * 0.6); this.knock(_nrm[0] * push, Math.max(0, _nrm[1]) * push + (e > 9 ? 2.5 : 0), _nrm[2] * push);
            const im = Math.min(e * 0.35, b.mass * closing * 0.5) * (this.mass > 3 ? 1.6 : 1); b.applyImpulse(-_nrm[0] * im, 0, -_nrm[2] * im);
            if (user && user.onHitEnemy) user.onHitEnemy(this, e);
          }); }
        }
      }
      if (nl > 0.05 && _nrm[1] < 0.75) { nx /= nl; nz /= nl; const heavy = this.mass >= 4 && b.invMass > 0;
        if (heavy) { b.wake(); b.vel.x -= nx * 2.2 * dt * 10 / Math.max(1, b.mass * 0.3); b.vel.z -= nz * 2.2 * dt * 10 / Math.max(1, b.mass * 0.3); P.x += nx * pen * 0.3; P.z += nz * pen * 0.3; }
        else { const tx = P.x + nx * pen, tz = P.z + nz * pen; if (this.fly || g.nav.walkable(this.surf, tx, tz)) { P.x = tx; P.z = tz; } }
      }
    }
  }
  recall() { const g = this.game, sp = g.spawns[(this.id + g.wave) % g.spawns.length], P = this.pos; g.fx.glow(P.x, P.y + 0.8, P.z, 3, 0x9070ff, 0.4); g.fx.ring(P.x, P.y, P.z, 1.6, 0xb090ff, 0.5); P.set(sp.x + g.rng.range(-1, 1), sp.y, sp.z + g.rng.range(-1, 1)); this.surf = sp.surf; P.y = this.groundY(); this.vel.set(0, 0, 0); this.airborne = false; this.link = null; this.spawnT = 0; g.fx.ring(P.x, P.y, P.z, 1.8, 0xb090ff, 0.6); }
  reachGoal() { const g = this.game; this.leak = true; g.log.leak(this); g.lampHit(this); this.hp = 0; this.dead = true; this.dying = 0.75; this.attacking = null; g.fx.glow(this.pos.x, this.pos.y + 0.8, this.pos.z, 3, 0xff6080, 0.4); }
  updateDead(dt) {
    this.dying += dt; const P = this.pos, st = this.game.stage; this.mat.uniforms.uFrost.value = 0;
    if (this.sunk !== undefined) { P.y = N.damp(P.y, this.sunk - this.height * 0.8, 1.5, dt); this.mat.uniforms.uDissolve.value = Math.min(1, this.dying / 0.9); if (this.dying > 0.9) this.remove(); this.anim.update(dt, null); this.group.position.copy(P); return; }
    if (this.airborne || this.fly) { this.vel.y -= G * dt; P.addScaledVector(this.vel, dt); const gy = st.yAt(P.x, P.z); if (gy > -1e8 && P.y <= gy + (this.fly ? 0.25 : 0)) { P.y = gy + (this.fly ? 0.25 : 0); this.vel.set(0, 0, 0); this.airborne = false; this.fly = 0; this.anim.play('rest', 0.15); st.game.fx.dust(P.x, gy, P.z, 4); } else if (this.fly) this.anim.play('flail', 0.15); }
    else { const dr = Math.exp(-4 * dt); this.vel.x *= dr; this.vel.z *= dr; const nx = P.x + this.vel.x * dt, nz = P.z + this.vel.z * dt, h = this.surf.heightAt(nx, nz); if (h > -1e8) { P.x = nx; P.z = nz; P.y = N.damp(P.y, h, 20, dt); } }
    const t0 = this.T.boss ? 2.2 : 1.1; if (this.dying > t0) { const u = (this.dying - t0) / 0.9; this.mat.uniforms.uDissolve.value = u; if (u >= 1) this.remove(); }
    this.anim.update(dt, null); this.group.position.copy(P);
  }
  /** common tail: animation, orientation, transform */
  finish(dt, moveSpeed, _) {
    const P = this.pos, a = this.anim; this.moveSpeed = N.damp(this.moveSpeed, moveSpeed, 10, dt);
    if (!this.fly && !this.airborne && !this.frozen) { if (this.c.spec.baseClip === 'float') a.play('float', 0.3); else if (this.dazeT > 0 && a.clips.daze) a.play('daze', 0.25); else if (this.swimD > 0) a.play('swim', 0.3); else a.play((this.T.hop ? this.hopping : this.moveSpeed > 0.25) ? 'walk' : 'idle', this.T.hop ? 0.15 : 0.3); }
    a.advance((this.moveSpeed * dt) / (this.c.spec.stride * this.scale));
    const dy = N.wrapAngle(this.yaw - (this._py ?? this.yaw)); this._py = this.yaw;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lvx = this.vel.x * cy - this.vel.z * sy, lvz = this.vel.x * sy + this.vel.z * cy;
    a.update(dt, { speed: this.moveSpeed / this.scale, turn: dt > 0 ? dy / dt : 0, vx: lvx, vz: lvz + this.moveSpeed });
    // align to slope (grounded walkers), smooth
    if (!this.fly && !this.airborne && this.surf) { this.surf.normalAt(P.x, P.z, _n); this.tilt.lerp(_n, 1 - Math.exp(-6 * dt)).normalize(); } else this.tilt.lerp(_up, 1 - Math.exp(-4 * dt)).normalize();
    const grp = this.group; grp.position.copy(P); this.sinkY = N.damp(this.sinkY || 0, this.swimD > 0 ? Math.max(0, this.swimY - this.height * 0.5 - P.y) : 0, 6, dt); grp.position.y += this.sinkY; _q.setFromUnitVectors(_up, _v.copy(this.tilt).lerp(_up, 0.45).normalize()); grp.quaternion.setFromAxisAngle(_up, this.yaw).premultiply(_q);
  }
  /** aura icons + health pips, drawn as one-frame sprites */
  markers(camRight) {
    if (this.dead || this.spawnT < 0.5 || this.under) return; const g = this.game, P = this.pos, y = P.y + (this.sinkY || 0) + this.height + 0.55, ic = g.iconSprites;
    this.aura.list(_list); if ((this.innate === 'wind' || this.innate === 'stone') && !(this.shield > 0)) _list.push(this.innate);
    if (this.dazeT > 0) for (let k = 0; k < 3; k++) { const a = g.time * 5 + k * 2.09; g.particles.sprite('add', P.x + Math.cos(a) * 0.55, y + 0.1, P.z + Math.sin(a) * 0.55, 0.34, N.SPR.star, DAZE, 0.9); } const n = _list.length, s = 0.78, now = g.time, seen = this._seen || (this._seen = {}), ag = this.aura.g;
    for (const k in seen) if (!(ag[k] > 0) && k !== this.innate && !(k === 'superconduct' && this.aura.superT > 0)) delete seen[k];
    for (let i = 0; i < n; i++) { const k = _list[i], off = (i - (n - 1) / 2) * s * 0.98, t0 = seen[k] ?? (seen[k] = now), pop = 1 + 0.7 * Math.max(0, 1 - (now - t0) / 0.2), low = ag[k] !== undefined && ag[k] < 0.32 && k !== this.innate, al = low ? 0.4 + 0.6 * Math.abs(Math.sin(now * 9)) : 1, bob = Math.sin(now * 2.4 + i * 1.3 + this.id) * 0.05, ex = EL[k === 'frozen' ? 'ice' : k === 'quicken' ? 'flora' : k] || EL.phys;
      const px = P.x + camRight.x * off, pz = P.z + camRight.z * off; g.particles.sprite('add', px, y + 0.5 + bob, pz, s * 1.5 * pop, N.SPR.glow, GLOWC(ex.color), 0.14 * al); ic.sprite('alpha', px, y + 0.5 + bob, pz, s * pop, ICON[k], WHITE, al); }
    if (this.shield > 0) { const k = this.shield / this.shieldMax; g.particles.sprite('add', P.x, P.y + this.height * 0.5, P.z, this.radius * 3.2, N.SPR.bubble, SH[this.shieldEl] || SH.stone, 0.35 + 0.4 * k); ic.sprite('alpha', P.x, y + 0.5 + (n ? s * 1.1 : 0), P.z, s * 0.8, ICON[this.shieldEl], WHITE, 0.95); }
    if (this.hp < this.maxHp) { const pips = this.T.boss ? 12 : 5, k = this.hp / this.maxHp, col = k > 0.5 ? PIP_G : k > 0.25 ? PIP_Y : PIP_R, w = 0.2;
      for (let i = 0; i < pips; i++) { const off = (i - (pips - 1) / 2) * w, on = i < Math.ceil(k * pips - 1e-6); const px = P.x + camRight.x * off, pz = P.z + camRight.z * off; g.markers.sprite('alpha', px, y, pz, 0.28, N.SPR.dot, PIP_OFF, 0.8); if (on) g.markers.sprite('alpha', px, y, pz, 0.2, N.SPR.dot, col, 1); } }
  }
}
const BUB = [0.75, 0.92, 1], MOUND = [0.3, 0.2, 0.12], MOUND_HI = [0.85, 0.7, 0.45], DAZE = [1, 0.9, 0.4];
const _list3 = [0, 0, 0], WHITE = [1, 1, 1], PIP_G = [0.55, 0.95, 0.5], PIP_Y = [1, 0.85, 0.3], PIP_R = [1, 0.35, 0.3], PIP_OFF = [0.12, 0.1, 0.18];
const SH = { stone: [1, 0.76, 0.3], fire: [1, 0.45, 0.2], water: [0.25, 0.65, 1], volt: [0.72, 0.5, 1], ice: [0.55, 0.9, 1], flora: [0.6, 0.85, 0.2] };
