// Enemies — free-roaming agents: flow-field steering, knockback/ballistic motor, rigid-body coupling, elemental auras.
// A creature stands in the world's exchange like everything else: what reaches it there goes onto its aura (the vessel of the living).
import * as N from 'ningine';
import { makeCreature, EL, ICON } from '@ningine/assets';
import { Aura, heightDamage, shieldWear, stun, hinder, knock, separation, walkStep, GRAVITY } from '@ningine/gameplay';
const { THREE } = N;

export const ETYPES = {
  nib: { rig: 'nib', hp: 60, speed: 1.75, radius: 0.5, mass: 1, reward: 6, scale: 1.6, atk: 9, dmg: 1, height: 1.7 },
  dash: { rig: 'dash', hp: 42, speed: 3.3, radius: 0.55, mass: 0.8, reward: 7, scale: 1.55, atk: 6, dmg: 1, height: 1.2 },
  brute: { rig: 'brute', hp: 460, speed: 1.05, radius: 1.0, mass: 7, reward: 26, scale: 1.9, atk: 60, dmg: 3, height: 2.7, smasher: true },
  ray: { rig: 'ray', hp: 64, speed: 2.5, radius: 0.75, mass: 0.7, reward: 9, scale: 1.5, atk: 0, dmg: 1, height: 0.9, fly: 3.4 },
  shell: { rig: 'shell', hp: 240, speed: 1.15, radius: 0.9, mass: 4, reward: 18, scale: 1.75, atk: 26, dmg: 2, height: 1.65, shield: 5 },
  hex: { rig: 'hex', hp: 130, speed: 1.35, radius: 0.55, mass: 1, reward: 16, scale: 1.65, atk: 0, dmg: 2, height: 2.2, healer: true },
  boss: { rig: 'warden', hp: 4200, speed: 0.8, radius: 1.8, mass: 40, reward: 250, scale: 3.4, atk: 200, dmg: 20, height: 4.6, smasher: true, boss: true },
};
const _flow = { x: 0, z: 0, dist: 0, link: null, occ: null }, _n = new THREE.Vector3(), _nrm = [0, 0, 0], _list = [], _q = new THREE.Quaternion(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _sep = { x: 0, z: 0 }, _step = { x: 0, z: 0 };
const G = GRAVITY;

export class Enemy {
  constructor(game, kind, spawn, o = {}) {
    const T = (this.T = ETYPES[kind]); this.game = game; this.kind = kind; this.id = game.nextId++;
    this.maxHp = this.hp = T.hp * (o.hpMul ?? 1) * game.hpScale; this.speed = T.speed * (o.speedMul ?? 1); this.radius = T.radius; this.mass = T.mass; this.reward = Math.round(T.reward * (o.rewardMul ?? 1));
    this.innate = o.el || null; this.aura = new Aura(this); if (this.innate) { this.aura.innate = this.innate; this.aura.g[this.innate] = 1; }
    this.shieldEl = T.shield ? (o.shield || 'stone') : (o.shield || null); this.shieldMax = this.shield = this.shieldEl ? (T.shield || 4) * (o.shieldMul ?? 1) : 0;
    const tint = this.innate ? EL[this.innate].color : undefined;
    const c = (this.c = makeCreature(game.atm, T.rig, { scale: T.scale * (o.scale ?? 1), tint, tintAmt: 0.5, glow: this.innate ? EL[this.innate].hi : undefined }));
    this.scale = T.scale * (o.scale ?? 1); this.group = c.group; this.anim = c.anim; this.mat = c.mat; game.stage.root.add(this.group);
    this.surf = spawn.surf || game.stage.walkSurfaces[0]; this.pos = new THREE.Vector3(spawn.x + game.rng.range(-0.8, 0.8), 0, spawn.z + game.rng.range(-0.8, 0.8));
    this.fly = T.fly || 0; this.flyH = this.fly; const gy = this.groundY(); this.pos.y = gy + this.fly;
    this.vel = new THREE.Vector3(); this.yaw = Math.atan2(game.goal.x - this.pos.x, game.goal.z - this.pos.z); this.tilt = new THREE.Vector3(0, 1, 0);
    this.airborne = false; this.link = null; this.linkT = 0; this.stunT = 0; this.slow = 1; this.wade = null; this.attackT = 0; this.attacking = null; this.dead = false; this.dying = 0; this.removed = false; this.hitCd = 0; this.flash = 0; this.spawnT = 0; this.healT = 2; this.target = null;
    this.frozen = false; this.freezeResist = T.boss ? 0.3 : T.smasher ? 0.6 : 1; this.freezeBase = this.freezeResist; this.lastSrc = null; this.wob = game.rng.next() * 10; this.moveSpeed = 0; this.icd = new Map(); this.side = game.rng.sign(); this.leak = false; this.height = T.height * (o.scale ?? 1);
    this.mat.uniforms.uDissolve.value = 1; this.group.position.copy(this.pos); this.group.rotation.y = this.yaw;
    game.fx.rift(this.pos.x, gy, this.pos.z, 1.2 * this.radius + 0.5);
    this.creature = true; game.exchange.add(this);
  }
  // ── in the exchange ──
  get reach() { return this.radius; }
  /** is it wading in the level's water (or lava)? — what stands in either is supplied by it */
  soaksIn(kind) { return this.wade === kind; }
  /**
   * An element reaches it other than by a blow: an orb let go nearby (release), what the world keeps giving — rain, the river it wades, lava (supply) —
   * or something it stands in or brushes against (contact): a patch of ground does what each element it carries does to the living, anything burning burns.
   */
  take(el, units, src, how) {
    if (this.dead || this.spawnT < 0.3) return 0; const g = this.game;
    if (how === 'supply') return g.log.as(src, undefined, () => { if (el === 'fire') this.damage(12 * g.hpScale, 'fire', { gauge: 1, silent: true }); else { this.aura.apply(el, units); if (this.wade === 'water' && g.rng.chance(0.6)) g.fx.splash(this.pos.x, this.pos.y + 0.4, this.pos.z, 0.5); } return units; });   // fire that keeps coming is fire one stands in
    if (el === 'steam') { if (how === 'contact' && !(src && src.ground && g.ground.inside(src, this))) return 0; return g.log.as(src, 'vaporize', () => { this.damage(g.reactBase * 0.22, 'phys', { silent: true }); this.hinder(0.6, 0.7); return units; }); }   // steam is no aura: it scalds and blinds whoever is in it
    if (how === 'release') { this.applyElement(el, Math.min(2, units), src); return units; }
    if (!src.ground) { if (el !== 'fire' || this.fly) return 0; g.log.as(src, undefined, () => this.damage(9 * g.dmgScale, 'fire', { gauge: 1, src, silent: true })); return units; }
    if (!g.ground.inside(src, this)) return 0; const B = g.reactBase;
    return g.log.as(src, src.rx, () => {
      switch (el) {
        case 'water': this.applyElement('water', 1, src); break;
        case 'ice': this.slickT = 0.6; this.applyElement('ice', 1, src); break;
        case 'fire': this.damage(B * 0.22, 'fire', { gauge: 1, src, silent: true }); break;
        case 'volt': this.damage(B * 0.2, 'volt', { gauge: 1, src }); this.stun(0.18); this.center(_v); g.ribbons.bolt([src.x, src.y + 0.2, src.z], [_v.x, _v.y, _v.z], { width: 0.14, color: 0xc8b0ff, life: 0.14, jag: 0.5, forks: 0 }); break;
        case 'flora': this.applyElement('flora', 1, src); this.hinder(0.8, 0.7); break;
      }
      return units;
    });
  }
  /**
   * It passes on what clings to it, like anything else: one that is on fire sets light to the timber it brushes against, one that waded the river
   * wets the seat it stops at and tramples out the fire it walks through, one that carries a charge makes the next puddle live. (Not to its own kind:
   * the aura's own rules do that. And what it is by nature it keeps to itself.) Whatever it hands on is gone from it.
   */
  offers(O) { if (this.dead) return; const g = this.aura.g; for (let i = 0; i < CARRY.length; i++) { const el = CARRY[i]; if (el !== this.innate && g[el] > 0.3) O.push(el, el === 'fire' && this.aura.burning ? 0.5 : Math.min(0.5, g[el])); } }
  /** what it passed on it no longer carries — except the fire of one that is burning, which feeds on what else it carries */
  gave(el, got) { if (el === 'fire' && this.aura.burning) return 0; const lost = Math.min(this.aura.g[el], got); this.aura.shed(el, lost); return lost; }
  gives(b) { return !b.creature; }
  groundY() { const h = this.surf ? this.surf.heightAt(this.pos.x, this.pos.z) : N.NO_GROUND; return h > -1e8 ? h : (this.game.stage.ground.below(this.pos.x, this.pos.y + 0.5, this.pos.z, 1), this.game.stage.ground.y); }
  get cx() { return this.pos.x; } get cz() { return this.pos.z; }
  center(out) { return out.set(this.pos.x, this.pos.y + this.height * 0.5, this.pos.z); }

  /** what it carries shows as that matter coming off it: it drips, smoulders, crackles, sheds leaves and snow (the icons over its head say which, and how much is left) */
  shed(dt) {
    const g = this.game, ag = this.aura.g, R = g.fx.rng, P = this.pos, h = this.height, r = this.radius, S = N.SPR, at = () => [P.x + R.range(-r, r) * 0.8, P.y + R.range(0.2, 0.9) * h, P.z + R.range(-r, r) * 0.8];
    if (ag.water > 0 && this.innate !== 'water' && R.chance(dt * 7)) g.fx.p.emit({ pos: at(), count: 1, frame: S.drop, blend: 'alpha', life: [0.35, 0.55], vel: [0, -0.5, 0], gravity: 10, size: [0.1, 0.18], stretch: 0.06, color: 0x7cc4ff });
    if (ag.fire > 0 && this.innate !== 'fire' && R.chance(dt * (this.aura.burning ? 18 : 8))) { g.fx.p.emit({ pos: at(), count: 1, frame: S.flame, life: [0.3, 0.55], speed: [0.4, 1.4], dir: [0, 1, 0], spread: 0.3, size: [0.3, 0.6], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); if (this.aura.burning && R.chance(0.15)) g.fx.smoke(P.x, P.y + h, P.z, 1, 0.6, 0x2a2428); }
    if (ag.volt > 0 && this.innate !== 'volt' && R.chance(dt * 5)) { const q = at(); g.fx.forks(q[0], q[1], q[2], 1, 0xb088ff, 0.7, 0.1); }
    if ((ag.flora > 0 || ag.quicken > 0) && this.innate !== 'flora' && R.chance(dt * 4)) g.fx.p.emit({ pos: at(), count: 1, frame: ag.quicken > 0 ? S.sprout : S.leaf, blend: 'alpha', life: [0.6, 1], speed: [0.3, 1], gravity: 2.5, size: [0.12, 0.22], color: ag.quicken > 0 ? 0xb8f030 : 0x96d838, spin: 5 });
    if ((ag.ice > 0 || ag.frozen > 0) && this.innate !== 'ice' && R.chance(dt * 4)) g.fx.p.emit({ pos: at(), count: 1, frame: S.flake, blend: 'alpha', life: [0.6, 1], vel: [0, -0.4, 0], gravity: 0.8, size: [0.12, 0.22], color: 0xffffff, spin: 2, fadeIn: 0.2 });
    if (this.aura.superT > 0 && R.chance(dt * 3)) g.fx.p.emit({ pos: at(), count: 1, frame: S.crack, blend: 'alpha', life: [0.3, 0.5], size: [0.3, 0.5], color: 0xd8d0ff, fadeIn: 0.1 });
  }
  // ── what the aura asks of its host ──
  creditNow() { return this.game.log.who; }
  freezeBlocked() { return !!this.thawT && this.game.time < this.thawT; }
  // ── reactions come back through the game ──
  onReaction(type, data) { if (type === 'frozen') this.freezeResist = Math.max(0.2, this.freezeResist * 0.62); this.game.react(this, type, data); }
  /** `src` lays `u` of an element on it. What a tempered core lays on, its temper follows (淬): the second element meets the first on the aura, and that is the reaction */
  applyElement(el, u = 1, src = null) { if (this.dead || !el || el === 'phys') return 1; return this.game.log.as(src, undefined, () => { const m = this.takeElement(el, u, src), tp = src && src.temper; if (tp && tp !== el && !this.dead) this.takeElement(tp, 1, src); return m; }); }
  takeElement(el, u, src) { if (src) { const k = src.id + el, t = this.icd.get(k); if (t !== undefined && this.game.time - t < 0.8) return 1; this.icd.set(k, this.game.time); } return this.aura.apply(el, u, src); }
  /** wear the elemental shield down by `n`; when it goes, the wearer reels */
  hitShield(n) { if (this.shield <= 0) return; const g = this.game; this.shield -= n; g.fx.spray(this.pos.x, this.pos.y + this.height * 0.6, this.pos.z, 4, N.SPR.facet, EL[this.shieldEl].hi, { speed: [1.5, 4], size: [0.14, 0.28], spin: 9 }); if (this.shield <= 0) { this.shield = 0; this.stunT = 2.2; this.stunBy = g.log.who; g.fx.reaction('shatter', this.pos.x, this.pos.y, this.pos.z); g.audio.play('shatter'); this.anim.kick(0, -1, 2); } }
  /** amount, element, opts {gauge, src, dx, dz, kinetic, silent} */
  damage(amount, el = 'phys', o = {}) { return this.dead ? 0 : this.game.log.as(o.src, undefined, () => this.takeDamage(amount, el, o)); }
  takeDamage(amount, el, o) {
    const g = this.game; let mult = 1, brittle = 1, thin = 1; this.amp = null;
    let hm = 1; if (o.src && o.src.D && o.src.D.turret && !o.kinetic && o.src.alive) { hm = heightDamage(o.src.baseY - this.pos.y); if (hm > 1.12 && !o.silent && g.rng.chance(0.5)) g.fx.highGround(this.pos.x, this.pos.y + this.height, this.pos.z); }
    if (this.shield > 0) {
      const eff = shieldWear(this.shieldEl, el, amount, o.kinetic, o.gauge);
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
  stun(t) { stun(this, t, this.game.log.who); }
  /** its pace drops to `k` for `t` seconds. A stronger drag already on it stays, unless this one takes over */
  hinder(k, t, takeOver = false) { hinder(this, k, t, takeOver, this.game.log.who); }
  knock(vx, vy, vz) { this.game.log.shove(this); knock(this, vx, vy, vz); }
  die(o = {}) {
    if (this.dead) return; this.dead = true; this.dying = 0; const g = this.game; this.attacking = null;
    this.anim.frozen = false; this.mat.uniforms.uFrost.value = 0; if (!this.airborne && !this.fly) this.anim.play('rest', 0.2); this.anim.fire('die', { hold: true, ctx: { side: this.side, hip: this.c.spec.hip }, dur: this.T.boss ? 1.8 : this.c.spec.clips.die.dur });
    if (!this.leak) g.onKill(this, o.swept ? 'swept' : o.fell ? 'fell' : 'slain');
    g.audio.play('die', 0.8 + g.rng.next() * 0.5);
  }
  remove() { if (this.removed) return; this.removed = true; this.game.exchange.remove(this); this.group.removeFromParent(); this.mat.dispose(); this.mat.outlineMaterial?.dispose(); this.c.mesh.skeleton.dispose(); }

  update(dt) {
    const g = this.game, st = g.stage, P = this.pos, T = this.T;
    this.spawnT += dt; if (this.spawnT < 0.6) { this.mat.uniforms.uDissolve.value = 1 - N.Ease.cubicOut(this.spawnT / 0.6); } else if (!this.dead) this.mat.uniforms.uDissolve.value = 0;
    this.flash = Math.max(0, this.flash - dt * 5); this.mat.uniforms.uFlash.value = this.flash * 0.4; this.hitCd -= dt;
    if (this.dead) return this.updateDead(dt);
    this.wade = null;   // (found again below, if it is still in the water)
    this.aura.update(dt); if (this.dead) return; // burned to death by its own aura: no last step into the lamp
    const frozen = this.aura.frozen; if (frozen !== this.frozen) { this.frozen = frozen; this.anim.frozen = frozen; if (frozen) g.audio.play('freeze'); }
    this.mat.uniforms.uFrost.value = N.damp(this.mat.uniforms.uFrost.value, frozen ? 1 : this.aura.g.ice > 0 ? 0.3 : 0, 10, dt);
    if (this.group.visible) this.shed(dt);
    if (this.stunT > 0) this.stunT -= dt; if (this.freezeResist < this.freezeBase) this.freezeResist = Math.min(this.freezeBase, this.freezeResist + dt * 0.04);
    const active = !frozen && this.stunT <= 0;
    let wx = 0, wz = 0, wantSpeed = 0;

    if (this.fly) return this.updateFly(dt, active);

    if (this.airborne) {
      this.vel.y -= G * dt; P.addScaledVector(this.vel, dt);
      const s = st.ground.below(P.x, P.y + 0.4, P.z, 0.5), gy = st.ground.y;
      if (s && P.y <= gy) { // land
        const vy = -this.vel.y; P.y = gy; this.airborne = false; this.surf = s; this.vel.y = 0; this.vel.x *= 0.5; this.vel.z *= 0.5;
        g.fx.dust(P.x, gy, P.z, 5); this.anim.kick(0, 0, 0); this.anim.fire('hit', { ctx: { hx: 0, hz: 0.01 }, weight: 0.8 });
        if (vy > 7.5) { g.log.as(this.shoveBy || 'terrain', undefined, () => { this.damage((vy - 7.5) * 9 * (1 + this.mass * 0.15) * g.hpScale, 'phys', { kinetic: true, silent: true, fell: true }); g.fx.kick(P.x, gy, P.z, 1.2 + this.radius, 0xd8ccb0, 7); this.stun(0.5); }); } // knocked off high ground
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
    this.slow = 1; const gy0 = this.groundY(), onWater = this.surf === st.groundSurf, floe = onWater ? st.crustAt(P.x, P.z) : null;
    const lq = onWater && !floe ? st.liquidAt(P.x, P.z, gy0) : null; if (floe) this.slickT = 0.4;   // a frozen river carries them: no wading, no drowning — and no grip
    if (lq && lq.depth > (st.def.drownDepth ?? 1.15) && lq.kind !== 'lava' && !T.boss && !(st.waterFrozen > 0.5)) { g.fx.splash(P.x, lq.level, P.z, 1.6); g.audio.play('splash'); this.vel.set(0, 0, 0); this.hp = 0; this.die({ swept: true }); this.sunk = lq.level; return; }
    this.wade = lq && lq.depth > 0.12 ? lq.kind : null; if (this.wade === 'water') this.slow *= 0.72;   // wading: the water drags at it, and (through the exchange) keeps it wet; lava keeps it burning
    if (this.aura.g.ice > 0) this.slow *= 0.75;
    if (g.envSlow) this.slow *= g.envSlow(this);
    if (this.dsT > 0) { this.dsT -= dt; this.slow *= this.dsK; } // standing in a device's field (泉眼 / 霜灯)
    // wedged against scenery: after a while without progress, slip past static props
    if (this.ghostT > 0) this.ghostT -= dt;
    if (this.navV !== g.nav.version) { this.navV = g.nav.version; this.lastDist = undefined; }
    this.progT = (this.progT || 0) + dt; if (this.progT > 2.5) { this.progT = 0; g.nav.flow(this.surf, P.x, P.z, _flow); const d0 = _flow.dist; if (active && !this.attacking && !this.link && this.lastDist !== undefined && d0 < 1e8 && this.lastDist - d0 < 0.6) this.ghostT = 3; this.lastDist = d0; }
    // lost (knocked somewhere with no way to the lamp): the rift pulls it back
    if (active && !this.attacking) { g.nav.flow(this.surf, P.x, P.z, _flow); if (_flow.dist >= 1e8) { this.lostT = (this.lostT || 0) + dt; if (this.lostT > 3.5) { this.lostT = 0; this.recall(); return; } } else this.lostT = 0; }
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
        // a ley blossom within reach is trampled before anything else
        for (const n of g.nodes) if (n.alive && n.surf === this.surf && Math.hypot(n.x - P.x, n.z - P.z) < 1.9 + this.radius && Math.abs(n.y - P.y) < 2) { this.attacking = n; this.attackT = 0.25; break; }
        // blocked by a player structure → attack it
        if (this.attacking) { /* busy with the blossom */ }
        else if (_flow.occ && _flow.occ.alive && T.atk > 0 && !(_flow.occ.D && _flow.occ.D.fling)) { const pc = _flow.occ, d = Math.hypot(pc.body.pos.x - P.x, pc.body.pos.z - P.z) - pc.footR - this.radius; if (d < 0.55) { this.attacking = pc; this.attackT = 0; } }
        else if (T.smasher) { const pc = g.nearestPiece(P, this.radius + 1.6, this.height); if (pc) { this.attacking = pc; this.attackT = 0; } }
        // separation
        separation(this, g.enemies, _sep);
        wx += _sep.x; wz += _sep.z; const wl = Math.hypot(wx, wz); if (wl > 1) { wx /= wl; wz /= wl; }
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
    walkStep(g.nav, s, P, P.x + mvx * dt, P.z + mvz * dt, _step); let nx = _step.x, nz = _step.z;
    // knockback is not: it can shove them into water, off cliffs, off islands
    nx += this.vel.x * dt; nz += this.vel.z * dt;
    let hNew = s.heightAt(nx, nz); if (onWater) { const c = st.crustAt(nx, nz); if (c && hNew > -1e8 && hNew < c.level) hNew = c.level; }   // on the ice, not on the river bed under it
    if (hNew < -1e8 || hNew < P.y - 1.4) { P.x = nx; P.z = nz; this.airborne = true; this.vel.y = Math.max(this.vel.y, 0.5); this.vel.x += mvx * 0.3; this.vel.z += mvz * 0.3; }
    else if (hNew > P.y + 1.1 && Math.hypot(this.vel.x, this.vel.z) > 0.3) { this.vel.x *= -0.3; this.vel.z *= -0.3; } // slammed into a wall
    else { P.x = nx; P.z = nz; P.y = N.damp(P.y, hNew, 22, dt); if (Math.abs(P.y - hNew) > 0.6) P.y = hNew; }
    if (this.vel.y > 2.5) this.airborne = true; else this.vel.y = 0;
    this.collideBodies(dt);
    // wedged: the field says the way is open but a piece's body is in it — after two seconds without progress, break the piece
    if (active && !this.attacking && (wx || wz) && T.atk > 0) { this.jamT = (this.jamT || 0) + dt; if (this.jamT > 2) { if (this.jamX !== undefined && Math.hypot(P.x - this.jamX, P.z - this.jamZ) < 0.45) { const pc = g.nearestPiece(P, this.radius + 1.9, this.height); if (pc && !(pc.D && pc.D.fling)) { this.attacking = pc; this.attackT = 0; } } this.jamT = 0; this.jamX = P.x; this.jamZ = P.z; } }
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
    if (this.attackT <= 0) { this.attackT = this.T.smasher ? 1.5 : 1.0; const self = this;
      const hit = { at: { u: 0.5, fn() { if (self.dead || !pc.alive) return; pc.damage(Math.max(self.T.atk, pc.ley ? 8 : 0) * g.hpScale, self); const b = pc.body, k = self.T.smasher ? 5 * Math.min(b.mass, 6) : 0.8; b.applyImpulse((dx / d) * k, k * 0.5, (dz / d) * k, b.pos.x, b.pos.y + 0.4, b.pos.z); g.fx.hit('phys', (pc.body.pos.x + self.pos.x) / 2, self.pos.y + 0.8, (pc.body.pos.z + self.pos.z) / 2); g.audio.play('thud', self.T.smasher ? 0.6 : 1.2); if (self.T.smasher) g.shake(0.25); } } };
      if (!this.anim.fire('attack', hit)) { this.anim.fire('cast'); hit.at.fn(); } }
  }
  updateHealer(dt) {
    this.healT -= dt; if (this.healT > 0) return; this.healT = 4; const g = this.game; let any = false;
    for (const o of g.enemies) { if (o === this || o.dead || o.hp >= o.maxHp) continue; if (Math.hypot(o.pos.x - this.pos.x, o.pos.z - this.pos.z) < 6) { o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.2 + 30); any = true; g.fx.p.emit({ pos: [o.pos.x, o.pos.y + 0.5, o.pos.z], count: 6, frame: N.SPR.star, life: [0.6, 1], speed: [0.5, 1.5], dir: [0, 1, 0], spread: 0.4, radius: 0.5, size: [0.15, 0.3], color: 0xff9ae0 }); } }
    if (any) { this.anim.fire('cast'); g.fx.gather(this.pos.x, this.pos.y + 0.6, this.pos.z, 2.6, 10, N.SPR.petal, 0xff7ad8, { lift: 0.4, life: 0.5 }); g.audio.play('heal'); }
  }
  collideBodies(dt) {
    const g = this.game, ph = g.stage.physics, P = this.pos, r = this.radius, cy = P.y + Math.min(this.height * 0.45, r + 0.2), B = ph.bodies;
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; if (b.sensor || (b.user && (b.user.ghost || b.user.deck || b.user.link || b.user.flat || b.user.floe)) || (this.ghostT > 0 && b.invMass === 0)) continue; const rr = r + b.radius, dx = P.x - b.pos.x, dy = cy - b.pos.y, dz = P.z - b.pos.z; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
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
  recall() { const g = this.game, sp = g.spawns[(this.id + g.wave) % g.spawns.length], P = this.pos; g.fx.rift(P.x, P.y, P.z, 1.4); P.set(sp.x + g.rng.range(-1, 1), sp.y, sp.z + g.rng.range(-1, 1)); this.surf = sp.surf; P.y = this.groundY(); this.vel.set(0, 0, 0); this.airborne = false; this.link = null; this.spawnT = 0; g.fx.rift(P.x, P.y, P.z, 1.6); }
  reachGoal() { const g = this.game; this.leak = true; g.log.leak(this); g.lampHit(this); this.hp = 0; this.dead = true; this.dying = 0.75; this.attacking = null; g.fx.puff(this.pos.x, this.pos.y + 0.8, this.pos.z, 4, 0.9, 0x6a3048, 0.5, 0.6); }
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
    if (!this.fly && !this.airborne && !this.frozen) { if (this.c.spec.baseClip === 'float') a.play('float', 0.3); else a.play(this.moveSpeed > 0.25 ? 'walk' : 'idle', 0.3); }
    a.advance((this.moveSpeed * dt) / (this.c.spec.stride * this.scale));
    const dy = N.wrapAngle(this.yaw - (this._py ?? this.yaw)); this._py = this.yaw;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), lvx = this.vel.x * cy - this.vel.z * sy, lvz = this.vel.x * sy + this.vel.z * cy;
    a.update(dt, { speed: this.moveSpeed / this.scale, turn: dt > 0 ? dy / dt : 0, vx: lvx, vz: lvz + this.moveSpeed });
    // align to slope (grounded walkers), smooth
    if (!this.fly && !this.airborne && this.surf) { this.surf.normalAt(P.x, P.z, _n); this.tilt.lerp(_n, 1 - Math.exp(-6 * dt)).normalize(); } else this.tilt.lerp(_up, 1 - Math.exp(-4 * dt)).normalize();
    const grp = this.group; grp.position.copy(P); _q.setFromUnitVectors(_up, _v.copy(this.tilt).lerp(_up, 0.45).normalize()); grp.quaternion.setFromAxisAngle(_up, this.yaw).premultiply(_q);
  }
  /** aura icons + health pips, drawn as one-frame sprites */
  markers(camRight) {
    if (this.dead || this.spawnT < 0.5) return; const g = this.game, P = this.pos, y = P.y + this.height + 0.55, ic = g.iconSprites;
    this.aura.list(_list); const n = _list.length, s = 0.78, now = g.time, seen = this._seen || (this._seen = {}), ag = this.aura.g;
    for (const k in seen) if (!(ag[k] > 0) && k !== this.innate && !(k === 'superconduct' && this.aura.superT > 0)) delete seen[k];
    for (let i = 0; i < n; i++) { const k = _list[i], off = (i - (n - 1) / 2) * s * 0.98, t0 = seen[k] ?? (seen[k] = now), pop = 1 + 0.7 * Math.max(0, 1 - (now - t0) / 0.2), low = ag[k] !== undefined && ag[k] < 0.32 && k !== this.innate, al = low ? 0.4 + 0.6 * Math.abs(Math.sin(now * 9)) : 1, bob = Math.sin(now * 2.4 + i * 1.3 + this.id) * 0.05, ex = EL[k === 'frozen' ? 'ice' : k === 'quicken' ? 'flora' : k] || EL.phys;
      const px = P.x + camRight.x * off, pz = P.z + camRight.z * off; ic.sprite('alpha', px, y + 0.5 + bob, pz, s * pop, ICON[k], WHITE, al); }
    if (this.shield > 0) { const k = this.shield / this.shieldMax, c = SH[this.shieldEl] || SH.stone, m = 3 + Math.ceil(k * 4), rr = this.radius * 1.5 + 0.3; for (let i = 0; i < m; i++) { const a = now * 1.6 + this.id + (i / m) * 6.283; g.particles.sprite('alpha', P.x + Math.cos(a) * rr, P.y + this.height * (0.35 + 0.3 * Math.sin(now * 2 + i * 1.7)), P.z + Math.sin(a) * rr, 0.5 + this.radius * 0.3, N.SPR.facet, c, 0.95, a); }   // its ward: plates of that element circling it, fewer as it wears down
      ic.sprite('alpha', P.x, y + 0.5 + (n ? s * 1.1 : 0), P.z, s * 0.8, ICON[this.shieldEl], WHITE, 0.95); }
    if (this.hp < this.maxHp) { const pips = this.T.boss ? 12 : 5, k = this.hp / this.maxHp, col = k > 0.5 ? PIP_G : k > 0.25 ? PIP_Y : PIP_R, w = 0.2;
      for (let i = 0; i < pips; i++) { const off = (i - (pips - 1) / 2) * w, on = i < Math.ceil(k * pips - 1e-6); const px = P.x + camRight.x * off, pz = P.z + camRight.z * off; g.markers.sprite('alpha', px, y, pz, 0.28, N.SPR.dot, PIP_OFF, 0.8); if (on) g.markers.sprite('alpha', px, y, pz, 0.2, N.SPR.dot, col, 1); } }
  }
}
const _list3 = [0, 0, 0], WHITE = [1, 1, 1], PIP_G = [0.55, 0.95, 0.5], PIP_Y = [1, 0.85, 0.3], PIP_R = [1, 0.35, 0.3], PIP_OFF = [0.12, 0.1, 0.18];
/** the elements a creature can carry from one thing to the next */
const CARRY = ['fire', 'water', 'volt', 'ice', 'flora'];
const SH = { stone: [1, 0.76, 0.3], fire: [1, 0.45, 0.2], water: [0.25, 0.65, 1], volt: [0.72, 0.5, 1], ice: [0.55, 0.9, 1], flora: [0.6, 0.85, 0.2] };
