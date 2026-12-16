// Player pieces — physical building blocks (stone, timber, boulder) and elemental cores (turrets), plus projectiles & seeds.
import * as N from 'ningine';
import { EL } from './elements.js';
import * as M from './models.js';
const { THREE } = N;
const S = N.SPR, TAU = Math.PI * 2;

/** the level at which each piece first enters the hand (cleared levels unlock the next level's pieces) */
export const UNLOCK = { fire: 1, water: 1, block: 1, boulder: 1, flora: 2, plank: 2, honey: 2, keg: 2, thorn: 3, vine: 3, puff: 4, top: 4, ember: 5, jar: 5, rime: 6, frost: 6, wind: 3, bellows: 3, volt: 4, pylon: 4, ice: 5, lantern: 5, stone: 6, fountain: 6, jet: 7, stele: 7, pod: 8, bubble: 8, bastion: 9 };
export const PIECES = {
  block: { cost: 14, hp: 440, mass: 5, half: [0.78, 0.78, 0.78], footR: 0.95, icon: 'block', struct: true },
  plank: { cost: 5, hp: 220, mass: 2.2, half: [2.3, 0.17, 0.55], footR: 0.75, icon: 'plank', struct: true, flammable: true, buoyancy: 1.25 },
  boulder: { cost: 18, hp: 9999, mass: 7, radius: 0.8, footR: 0.8, icon: 'boulder', fling: true },
  fire: { cost: 55, hp: 260, el: 'fire', range: 9, cd: 1.7, dmg: 30 },
  water: { cost: 45, hp: 260, el: 'water', range: 8.5, cd: 0.55, dmg: 8 },
  volt: { cost: 65, hp: 260, el: 'volt', range: 8, cd: 1.25, dmg: 18 },
  ice: { cost: 60, hp: 260, el: 'ice', range: 5.2, cd: 1.6, dmg: 10 },
  wind: { cost: 70, hp: 260, el: 'wind', range: 9, cd: 4.2, dmg: 9 },
  stone: { cost: 75, hp: 320, el: 'stone', range: 11, cd: 3.0, dmg: 20 },
  flora: { cost: 50, hp: 260, el: 'flora', range: 8.5, cd: 1.5, dmg: 12 },
  // element devices: they don't shoot at a target, they change the ground enemies have to cross
  fountain: { cost: 40, hp: 260, el: 'water', dev: 'fountain', range: 4.4, cd: 0.9, dmg: 3 },
  jet: { cost: 60, hp: 260, el: 'fire', dev: 'jet', range: 5.6, cd: 0.28, dmg: 7 },
  pylon: { cost: 45, hp: 230, el: 'volt', dev: 'pylon', range: 7.5, cd: 0.45, dmg: 10 },
  lantern: { cost: 55, hp: 260, el: 'ice', dev: 'lantern', range: 4.6, cd: 1.0, dmg: 4 },
  bellows: { cost: 50, hp: 260, el: 'wind', dev: 'bellows', range: 6.5, cd: 3.4, dmg: 8 },
  pod: { cost: 55, hp: 260, el: 'flora', dev: 'pod', range: 6.5, cd: 4.2, dmg: 0 },
  bubble: { cost: 55, hp: 260, el: 'water', dev: 'bubble', range: 7, cd: 5.2, dmg: 6 },
  jar: { cost: 60, hp: 260, el: 'volt', dev: 'jar', range: 6.5, cd: 13, dmg: 15 },
  // gadgets: loose things with a body and one trick each
  keg: { cost: 16, hp: 50, mass: 2.2, radius: 0.5, footR: 0.55, el: 'fire', icon: 'fire', gadget: 'keg', dmg: 55, loose: true },
  frost: { cost: 10, hp: 240, mass: 4, half: [0.71, 0.7, 0.71], footR: 0.9, el: 'ice', icon: 'ice', gadget: 'frost', struct: true, melts: true },
  top: { cost: 32, hp: 9999, mass: 3, radius: 0.5, footR: 0.55, el: 'wind', icon: 'wind', gadget: 'top', loose: true },
  stele: { cost: 36, hp: 520, mass: 9, half: [0.5, 1.9, 0.5], footR: 0.85, el: 'stone', icon: 'stone', gadget: 'stele', struct: true },
  bastion: { cost: 30, hp: 720, mass: 7, half: [0.7, 1.05, 0.7], footR: 1.0, icon: 'stone', struct: true, wall: true, el: 'stone' },
  // plants: rooted helpers that are not towers — an economy bloom, contact blooms, a bramble mat, a one-shot puffball
  honey: { cost: 50, hp: 120, plant: 'honey', every: 10, give: 8 },
  thorn: { cost: 20, hp: 200, plant: 'thorn', el: 'flora', reach: 1.5, every: 0.6, dmg: 5, flat: true, wear: 5 },
  puff: { cost: 20, hp: 80, plant: 'puff', el: 'wind', reach: 2.1, dmg: 18 },
  ember: { cost: 25, hp: 140, plant: 'ember', el: 'fire', reach: 2.0, every: 0.6, dmg: 10 },
  rime: { cost: 20, hp: 140, plant: 'rime', el: 'ice', reach: 2.0, every: 0.9, dmg: 6 },
  vine: { cost: 35, hp: 160, plant: 'vine', el: 'flora', reach: 7.5, every: 4.6, dmg: 8 },
};
export const K = 1.15; // world scale of every piece (bodies and meshes together)
for (const k in PIECES) { const p = PIECES[k]; p.kind = k; if (p.plant) { p.mass = 1.6; p.half = p.flat ? [0.6, 0.16, 0.6] : [0.36, 0.5, 0.36]; p.footR = p.flat ? 0.2 : 0.55; p.icon = p.el || 'seed'; } else if (p.el && !p.wall && !p.gadget) { p.mass = 3.2; p.half = [0.56, 0.62, 0.56]; p.footR = 0.85; p.icon = p.el; p.turret = true; } if (p.half) p.half = p.half.map((v) => v * K); if (p.radius) p.radius *= K; p.footR *= K; }
const _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _c = new THREE.Vector3(), _up = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion(), _ID = new THREE.Quaternion();

export class Piece {
  constructor(game, kind, pos, yaw = 0, o = {}) {
    const D = (this.D = PIECES[kind]); this.game = game; this.kind = kind; this.id = game.nextId++; this.alive = true; this.level = 1; this.maxHp = this.hp = D.hp; this.footR = D.footR; this.el = D.el || null;
    this.cd = 0.6; this.t = game.rng.next() * 10; this.burnT = 0; this.burning = false; this.link = null; this.anchored = false; this.recoil = 0; this.pop = 0; this.spent = D.cost; this.kineticMul = 1; this.settleT = 0; this.life = o.life ?? Infinity; this.temp = !!o.temp;
    const q = o.quat ? o.quat.clone() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.body = new N.Body({ shape: D.radius ? 'sphere' : 'box', radius: D.radius, half: o.len ? [o.len / 2, D.half[1], D.half[2]] : D.half, mass: D.mass, pos: [pos.x, pos.y, pos.z], quat: q, friction: D.gadget === 'frost' ? 0.06 : D.gadget === 'top' ? 0.35 : D.radius ? 0.9 : 0.85, restitution: D.radius ? 0.25 : 0.05, buoyancy: D.buoyancy ?? (D.radius ? 0.25 : 0.3), angDamp: D.radius ? 0.25 : 0.6, rollDamp: D.radius ? 0.5 : 0, user: this });
    game.stage.physics.add(this.body);
    if (D.turret) { const c = M.coreMesh(game, D.el, D.dev); this.mesh = c.group; this.core = c; this.yOff = -D.half[1]; this.kineticMul = 0.4; this.body.invI = this.body.invI.map((v) => v * 0.22); this.body.angDamp = 1.6; } // cores are bottom-heavy: hard to tip, so uneven ground or a nudge won't topple them, a real blow still can
    else if (D.plant) { this.mesh = M.plantMesh(game, kind); this.yOff = -D.half[1]; this.kineticMul = 0.3; this.body.invI = this.body.invI.map((v) => v * 0.1); this.body.angDamp = 3; this.body.user = this; if (D.flat || kind === 'puff') this.ghost = true; this.pt = D.every || 0; }
    else if (D.gadget) { this.mesh = M.gadgetMesh(game, kind); this.yOff = 0; this.kineticMul = D.gadget === 'top' ? 0.42 : D.gadget === 'stele' ? 0.55 : D.gadget === 'frost' ? 0.8 : 0.3; if (D.gadget === 'keg') this.ghost = true; if (D.gadget === 'top') { this.spin = 0; this.spinA = 0; this.body.angDamp = 2; } this.home = new THREE.Vector3(pos.x, pos.y, pos.z); this.homeQ = q.clone(); this.state = 'settle'; this.stT = 0.9; if (D.gadget === 'stele' && !o.quat) { this.body.pos.y -= 0.2; this.home.y -= 0.2; this.body.setMass(0); this.state = 'stand'; } }   // a stele is set into the ground the moment it is placed
    else if (kind === 'block') { this.mesh = M.blockMesh(game); this.yOff = 0; }
    else if (kind === 'bastion') { this.mesh = M.bastionMesh(game); this.yOff = 0; }
    else if (kind === 'plank') { const ml = o.len ? Math.max(1.5, Math.round((o.len / K) * 2) / 2) : 4.6; this.mesh = M.plankMesh(game, ml); this.lenK = o.len ? o.len / K / ml : 1; this.yOff = 0; }
    else { this.mesh = M.boulderMesh(game, 0.8, 1 + (this.id % 3)); this.yOff = 0; this.kineticMul = 1.25; }
    this.inner = this.mesh; this.mesh = new THREE.Group(); this.mesh.add(this.inner); this.inner.position.y = this.yOff;
    if (D.dev === 'jar') this.cd = D.cd;
    game.stage.root.add(this.mesh); this.sync(); this.popIn();
  }
  popIn() { this.inner.scale.setScalar(0.01); this.game.eng.tweens.to(this.inner.scale, { x: K * (this.lenK || 1), y: K, z: K }, 0.42, { ease: N.Ease.backOut }); }
  sync() { this.mesh.position.copy(this.body.pos); this.mesh.quaternion.copy(this.body.quat); }
  get pos() { return this.body.pos; }
  /** half the standing height: a boulder has a radius, everything else a box */
  get halfH() { return this.D.radius || this.D.half[1]; }
  /** height of the base above terrain → range bonus for elevated cores */
  elevation() { const st = this.game.stage, P = this.body.pos; let low = 1e9; for (const s of st.surfaces) { const h = s.heightAt(P.x, P.z); if (h > -1e8 && h < low) low = h; } return low < 1e8 ? Math.max(0, P.y - this.halfH - low) : 0; }
  get range() { return this.D.range + (this.level - 1) * 1.1 + (this.node ? 1.5 : 0); }
  /** height of the base — what the high-ground rule measures from */
  get baseY() { return this.body.pos.y - this.halfH; }
  get dmg() { return this.D.dmg * (1 + (this.level - 1) * 0.6) * this.game.dmgScale * (this.node ? 1.35 : 1); }
  upgradeCost() { return this.level >= 3 ? 0 : Math.round(this.D.cost * (0.7 + 0.5 * this.level)); }
  upgrade() { this.level++; this.maxHp *= 1.3; this.hp = this.maxHp; this.spent += 0; const g = this.game; g.fx.rune(this.pos.x, this.pos.y - this.D.half[1], this.pos.z, 1.6, EL[this.el].hi, 0.9); g.fx.flare(this.pos.x, this.pos.y + 1.6, this.pos.z, 3, EL[this.el].hi, 0.4); this.inner.scale.setScalar(0.8); const us = K * (1 + (this.level - 1) * 0.1); g.eng.tweens.to(this.inner.scale, { x: us, y: us, z: us }, 0.5, { ease: N.Ease.elasticOut }); }
  damage(n, src) { if (!this.alive) return; const g = this.game; if (this.shield > 0) { const a = Math.min(this.shield, n); this.shield -= a; n -= a; this.recoil = 0.5; g.fx.p.emit({ pos: [this.pos.x, this.pos.y + 0.6, this.pos.z], count: 1, frame: S.hex, blend: 'add', life: [0.3, 0.3], size: [1.2, 1.2], grow: 1.6, color: 0xffd070, sEase: 1, fadeOut: 0.6 }); if (n <= 0) return; }
    this.hp -= n; this.recoil = 1; this.hpT = g.time;
    if (this.D.wall && src && src.damage && !src.dead && g.time - (this.thornT || 0) > 0.6) { this.thornT = g.time; src.damage(12 * g.hpScale, 'stone', { gauge: 1, src: this, silent: true }); g.fx.hit('stone', src.pos.x, src.pos.y + 0.7, src.pos.z, 0.7); } // 岩嶂 bites back
    if (this.D.gadget === 'frost' && src && src.applyElement && !src.dead) { src.applyElement('ice', 1, this); src.hinder(0.6, 1.2); }
    if (this.hp <= 0) this.destroy(true); }
  destroy(violent = false) {
    if (!this.alive) return; if (violent && this.D.gadget === 'keg' && !this.blown) return this.explode();
    this.alive = false; if (violent && this.D.gadget === 'frost') this.frostEnd(); const g = this.game, P = this.body.pos; g.log.lose(this); g.stage.physics.remove(this.body); { const r = this.body.radius + 2.5; for (const o of g.stage.physics.bodies) if (o.invMass > 0 && o.sleeping && o.pos.distanceToSquared(P) < r * r) o.wake(); } if (this.link) { g.nav.setLinkEnabled(this.link, false); this.link = null; }
    g.navDirty = true; g.fx.dust(P.x, P.y, P.z, 8, this.kind === 'plank' ? 0xc8a070 : 0xc8c4d0, 0.8);
    g.fx.p.emit({ pos: [P.x, P.y, P.z], count: 12, frame: S.shard, blend: 'alpha', life: [0.6, 1.1], speed: [2, 6], dir: [0, 1, 0], spread: 1, gravity: 18, size: [0.2, 0.5], color: this.kind === 'plank' ? 0x9a6a40 : 0xa8a8b8, spin: 9 });
    if (violent) g.audio.play('break');
    if (this.D.turret && violent) { // a shattered core releases its element
      const e = EL[this.el]; g.fx.explosion(P.x, P.y, P.z, 1.8, e.color, e.hi); g.area(P.x, P.y, P.z, 3.2, this.el, 20 * g.dmgScale, { gauge: 2, src: this }); }
    const m = this.mesh; g.eng.tweens.to(m.scale, { x: 0.01, y: 0.01, z: 0.01 }, 0.22, { ease: N.Ease.backIn, onDone: () => m.removeFromParent() });
  }
  update(dt) {
    const g = this.game, b = this.body, D = this.D; this.t += dt; this.sync();
    if (this.life < Infinity) { this.life -= dt; if (this.life <= 0) { this.destroy(false); return; } }
    if (this.recoil > 0) { this.recoil = Math.max(0, this.recoil - dt * 4); }
    if (this.shield > 0) { this.shieldT -= dt; if (this.shieldT <= 0) this.shield = 0; }
    if (b.pos.y < g.stage.physics.killY + 2) { this.destroy(false); return; }
    // rolling / sliding dust & rumble
    if (D.radius && b.grounded && b.speed > 2.5 && g.rng.chance(dt * 14)) { g.fx.dust(b.pos.x, b.pos.y - D.radius, b.pos.z, 1, 0xd0c4a8, 0.6); if (g.rng.chance(0.3)) g.audio.play('roll', 0.6 + b.speed * 0.05); }
    if (b.inFluid > 0.2 && b.speed > 1.5 && g.rng.chance(dt * 8)) { const lq = g.stage.liquidAt(b.pos.x, b.pos.z); if (lq) g.fx.splash(b.pos.x, lq.level, b.pos.z, 0.6); }
    // settle bookkeeping → navigation obstacles / bridges
    const still = b.sleeping || b.speed < 0.25;
    if (still !== this._still) { this._still = still; g.navDirty = true; if (!still && this.link && !this.anchored) { g.nav.setLinkEnabled(this.link, false); this.link = null; } }
    if (still && this.kind === 'plank' && !this.link && !this._triedLink) { this._triedLink = true; g.tryBridge(this); } if (!still) { this._triedLink = false; this.flat = false; }
    if (this.burning) this.updateBurn(dt);
    if (D.plant) return this.updatePlant(dt);
    if (D.gadget) return this.updateGadget(dt);
    if (D.turret) this.updateTurret(dt);
  }
  ignite() { if (!this.D.flammable || this.burning || !this.alive) return; this.burning = true; this.burnT = 0; this.game.audio.play('ignite'); }
  douse() { if (this.burning) { this.burning = false; const P = this.pos; this.game.fx.reaction('vaporize', P.x, P.y, P.z); } }
  updateBurn(dt) {
    const g = this.game, b = this.body, R = b.R, hx = b.half[0]; this.burnT += dt; this.hp -= dt * this.maxHp / 7; this.hpT = g.time;
    if (g.rng.chance(dt * 26)) { const t = g.rng.range(-hx, hx); g.fx.p.emit({ pos: [b.pos.x + R[0] * t, b.pos.y + R[3] * t + 0.2, b.pos.z + R[6] * t], count: 1, frame: S.flame, life: [0.4, 0.8], speed: [0.6, 2], dir: [0, 1, 0], spread: 0.3, size: [0.5, 1], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -3 }); }
    if (Math.floor(this.burnT * 2) !== Math.floor((this.burnT - dt) * 2)) { for (const e of g.enemies) { if (e.dead) continue; b.toLocal(e.pos.x, e.pos.y + 0.5, e.pos.z, _l); if (Math.abs(_l[0]) < hx + 1.2 && Math.abs(_l[2]) < 1.8 && Math.abs(_l[1]) < 2.5) e.damage(9 * g.dmgScale, 'fire', { gauge: 1, src: this, silent: true }); } }
    if (this.hp <= 0) this.destroy(true);
  }
  // ── turret behaviour ──
  updateTurret(dt) {
    const g = this.game, b = this.body, c = this.core, e = EL[this.el];
    // toppled cores shatter
    if (b.R[4] < 0.55 && !b.sleeping) { this.tipT = (this.tipT || 0) + dt; if (this.tipT > 0.5) { this.destroy(true); return; } } else if (b.R[4] < 0.55) { this.destroy(true); return; } else this.tipT = 0;
    const charge = N.sat(1 - this.cd / this.D.cd);
    c.crystal.position.y = (this.D.dev === 'lantern' ? 1.98 : this.D.dev === 'pylon' ? 2.34 : this.D.dev === 'jar' ? 2.5 : this.D.dev === 'bubble' ? 2.55 : 2.25) + Math.sin(this.t * 2.2) * 0.08 + this.recoil * 0.25; c.crystal.rotation.y += dt * (1 + charge * 3); const sc = (1 + charge * 0.15 - this.recoil * 0.25) * (this.D.dev === 'jar' ? 0.3 + charge * 0.75 : this.D.dev ? 0.62 : 1); c.crystal.scale.setScalar(sc);
    c.rings[0].rotation.y += dt * 1.6; c.rings[0].rotation.x = 0.5 + Math.sin(this.t) * 0.3; c.rings[1].rotation.y -= dt * 1.1; c.rings[1].rotation.z = 0.6 + Math.cos(this.t * 0.8) * 0.3; c.rings[0].position.y = c.rings[1].position.y = c.crystal.position.y;
    c.head.scale.y = 1 - this.recoil * 0.12; if (this.el === 'wind' && !this.D.dev) c.head.rotation.y += dt * (2 + charge * 6);
    if (g.rng.chance(dt * 2.5)) g.fx.p.emit({ pos: [b.pos.x, b.pos.y + 1.5, b.pos.z], count: 1, frame: S.dot, life: [0.6, 1.2], speed: [0.3, 0.9], dir: [0, 1, 0], spread: 0.6, radius: 0.5, size: [0.06, 0.12], color: e.hi });
    if (b.inFluid > 0.35) { this.hp -= dt * this.maxHp / 10; this.hpT = g.time; if (g.rng.chance(dt * 5)) g.fx.sparks(b.pos.x, b.pos.y + 0.8, b.pos.z, 2, 0xc8e8ff, 3, 4); if (this.hp <= 0) { this.destroy(true); return; } }
    if (this.boost > 0) { this.boost -= dt; if (g.rng.chance(dt * 14)) g.fx.sparks(b.pos.x, b.pos.y + 1.4, b.pos.z, 2, 0xe8d8ff, 4, 2); }
    if (this.jamT > 0) { this.jamT -= dt; const jc = this.jamEl === 'ice' ? JAM_ICE : JAM_VOLT; g.particles.sprite('add', b.pos.x, b.pos.y + 1.5, b.pos.z, 2.1 + Math.sin(this.t * 14) * 0.2, this.jamEl === 'ice' ? S.flake : S.fork, jc, 0.75, this.jamEl === 'ice' ? 0 : Math.floor(this.t * 12) * 1.9); c.crystal.rotation.y -= dt * (1 + charge * 3) * 0.8; }   // choked by cold or by a stray charge: it barely turns over
    this.cd -= dt * (this.jamT > 0 ? 0.3 : 1) * (this.boost > 0 ? 2.2 : 1) * (1 + 0.12 * (this.reso || 0)) * (this.rateK ?? 1); if (this.D.dev) return this.updateDevice(dt);
    if (this.cd > 0 || g.phase !== 'wave') return;
    const R = this.range, muzzle = _c.set(b.pos.x, b.pos.y + 1.6 * K, b.pos.z);
    const tgt = g.pickTarget(b.pos.x, b.pos.z, R, this.el, this.baseY); if (!tgt) return;
    this.cd = this.D.cd / (1 + (this.level - 1) * 0.12); this.recoil = 1; g.audio.play('shot_' + this.el, 0.9 + g.rng.next() * 0.2);
    const P = tgt.pos, dmg = this.dmg;
    switch (this.el) {
      case 'fire': g.projectiles.push(new Lob(g, muzzle, tgt, { el: 'fire', dmg, radius: 2.3, src: this, color: e.color, hi: e.hi, speed: 13, size: 0.55 })); g.fx.flare(muzzle.x, muzzle.y, muzzle.z, 1.8, e.hi, 0.2); g.fx.embers(muzzle.x, muzzle.y, muzzle.z, 5, e.hi, 3); g.fx.p.emit({ pos: [muzzle.x, muzzle.y, muzzle.z], count: 4, frame: S.flame, life: [0.25, 0.45], speed: [0.5, 2], dir: [0, 1, 0], spread: 0.8, size: [0.4, 0.7], grow: 0.3, color: e.hi, colorEnd: e.dark }); break;
      case 'flora': g.projectiles.push(new Lob(g, muzzle, tgt, { el: 'flora', dmg, radius: 2.1, src: this, color: e.color, hi: e.hi, speed: 12, size: 0.4, spore: true })); g.fx.p.emit({ pos: [muzzle.x, muzzle.y, muzzle.z], count: 4, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.4, 0.7], speed: [1, 3], dir: [0, 1, 0], spread: 0.9, gravity: 4, size: [0.14, 0.24], color: e.color, spin: 7 }); break;
      case 'water': g.projectiles.push(new Bolt(g, muzzle, tgt, { el: 'water', dmg, src: this, color: e.color, hi: e.hi, speed: 20, splash: 1.5, puddle: true })); g.fx.p.emit({ pos: [muzzle.x, muzzle.y, muzzle.z], count: 1, frame: S.crown, life: [0.22, 0.22], size: [0.3, 0.3], grow: 3, color: e.hi, sEase: 1, fadeOut: 0.6 }); break;
      case 'volt': { // chain lightning — jumps further through wet targets
        let from = [muzzle.x, muzzle.y + 0.6, muzzle.z], cur = tgt, hit = new Set(), jumps = 2 + this.level;
        for (let i = 0; i < jumps && cur; i++) { hit.add(cur); cur.center(_v); g.ribbons.bolt(from, [_v.x, _v.y, _v.z], { width: 0.34 - i * 0.04, color: e.color, life: 0.22, jag: 0.55, forks: i === 0 ? 2 : 1 }); g.ribbons.bolt(from, [_v.x, _v.y, _v.z], { width: 0.11, color: 0xffffff, life: 0.13, jag: 0.3, forks: 0 }); g.fx.hit('volt', _v.x, _v.y, _v.z, 0.9); if (i === 0) g.fx.flare(from[0], from[1], from[2], 2.2, e.hi, 0.16); g.areaObjects(_v.x, _v.y, _v.z, 1.8, 'volt'); cur.damage(dmg * Math.pow(0.82, i), 'volt', { gauge: 1, src: this, dx: _v.x - from[0], dz: _v.z - from[2] }); from = [_v.x, _v.y, _v.z];
          let best = null, bd = 1e9; for (const o of g.enemies) { if (o.dead || hit.has(o)) continue; const d = Math.hypot(o.pos.x - cur.pos.x, o.pos.z - cur.pos.z), reach = o.aura.g.water > 0 || cur.aura.g.water > 0 || o.aura.g.quicken > 0 ? 6.5 : 3.8; if (d < reach && d < bd) { bd = d; best = o; } } cur = best; }
        break; }
      case 'ice': { // frost nova around the core
        const gy = b.pos.y - this.D.half[1], fx = g.fx; fx.shock(b.pos.x, gy, b.pos.z, R, 0x58b8f0, 0.5, 0.5); fx.spikes(b.pos.x, gy, b.pos.z, R * 0.42, 7, e.color, { h: 1.2, colorEnd: 0x58b8f0, life: 0.7 }); fx.spikes(b.pos.x, gy, b.pos.z, R * 0.8, 12, e.color, { h: 0.9, colorEnd: 0x58b8f0, delay: 0.1, life: 0.7 });
        fx.decal(S.flake, b.pos.x, gy, b.pos.z, R * 1.5, 0x70c4f0, 1.3, { alpha: 0.3 }); g.fx.p.emit({ pos: [b.pos.x, gy + 0.4, b.pos.z], count: 20, frame: [S.flake, S.star], life: [0.5, 0.9], speed: [R * 0.9, R * 1.7], ringOut: 0.1, drag: 2.2, size: [0.18, 0.4], color: e.hi, spin: 4 }); g.fx.p.emit({ pos: [b.pos.x, gy + 0.3, b.pos.z], count: 6, frame: S.smoke, life: [0.7, 1.1], speed: [R * 0.4, R * 0.9], ringOut: 0.05, drag: 2, size: [0.9, 1.4], grow: 1.7, color: 0x9fd8f0, alpha: 0.16 });
        g.area(b.pos.x, gy, b.pos.z, R, 'ice', dmg, { gauge: 1, src: this, flat: true }); break; }
      case 'wind': g.projectiles.push(new Vortex(g, P.x, P.y, P.z, { dmg, src: this, radius: 4.2 + this.level * 0.4 })); g.ribbons.beam([muzzle.x, muzzle.y, muzzle.z], [P.x, P.y + 1, P.z], { width: 0.5, color: e.color, life: 0.25 }); break;
      case 'stone': { // hurls a real rigid boulder
        const pc = new Piece(g, 'boulder', { x: muzzle.x, y: muzzle.y + 0.9, z: muzzle.z }, 0, { life: 7, temp: true }); pc.by = this; pc.el = 'stone'; pc.kineticMul = 1.1 + this.level * 0.25; pc.body.mass = 4; g.pieces.push(pc);
        const d = Math.hypot(P.x - muzzle.x, P.z - muzzle.z), tt = N.clamp(d / 13, 0.45, 1.1), lead = tgt.moveSpeed * tt * 0.8, tx = P.x + Math.sin(tgt.yaw) * lead, tz = P.z + Math.cos(tgt.yaw) * lead;
        pc.body.vel.set((tx - muzzle.x) / tt, (P.y + 0.6 - muzzle.y - 0.9) / tt + 0.5 * 24 * tt, (tz - muzzle.z) / tt); pc.body.ang.set(g.rng.range(-4, 4), 0, g.rng.range(-4, 4)); pc.body.wake();
        g.fx.dust(muzzle.x, muzzle.y, muzzle.z, 4, 0xe0c890, 0.6); g.fx.p.emit({ pos: [muzzle.x, muzzle.y + 0.9, muzzle.z], count: 1, frame: S.hex, life: [0.3, 0.3], size: [0.5, 0.5], grow: 3.4, color: e.color, sEase: 1, fadeOut: 0.6 }); break; }
    }
  }
}
const _l = [0, 0, 0], JAM_ICE = [0.7, 0.95, 1], JAM_VOLT = [0.8, 0.6, 1];
// ── element devices ──
Piece.prototype.updatePlant = function (dt) {
  const g = this.game, b = this.body, D = this.D, P = b.pos, gy = this.baseY, t = this.t, wave = g.phase === 'wave', fx = g.fx, ps = g.particles, k = D.plant;
  if (!D.flat && b.R[4] < 0.5) { this.destroy(true); return; }
  this.inner.rotation.z = Math.sin(t * 1.7 + this.id) * 0.06 + this.recoil * 0.2; this.inner.rotation.x = Math.cos(t * 1.3 + this.id) * 0.04; this.pulse = Math.max(0, (this.pulse || 0) - dt * 3);
  const s = K * (1 + this.pulse * 0.22); if (this.inner.scale.x > 0.5 * K) this.inner.scale.set(s, K * (1 - this.pulse * 0.12), s);
  const near = (r) => { const out = []; for (const e of g.enemies) if (!e.dead && !e.fly && e.spawnT > 0.3 && Math.hypot(e.pos.x - P.x, e.pos.z - P.z) < r + e.radius && Math.abs(e.pos.y - gy) < 2.6) out.push(e); return out; };
  if (k === 'honey') {
    ps.sprite('add', P.x, P.y + 0.75, P.z, 1.5 + Math.sin(t * 3) * 0.12, S.glow, [1, 0.8, 0.3], 0.3 + (wave ? 0.25 * N.sat(1 - this.pt / D.every) : 0));
    if (!wave) return; this.pt -= dt; if (this.pt > 0) return; this.pt = D.every; this.pulse = 1; g.addMana(D.give, P.x, P.y + 1.4, P.z, 'honey'); g.audio.play('coin', 1.2);
    fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 6, frame: S.star, blend: 'add', life: [0.5, 0.9], speed: [1, 3], dir: [0, 1, 0], spread: 0.7, gravity: 3, size: [0.12, 0.22], color: 0xffe080, spin: 5 }); return;
  }
  if (k === 'puff') {
    if (g.rng.chance(dt * 1.5)) fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 1, frame: S.dot, blend: 'add', life: [1, 1.8], speed: [0.2, 0.6], dir: [0.4, 1, 0], spread: 0.6, size: [0.06, 0.1], color: 0xffffff });
    if (!wave || !near(D.reach).length) return; const R = 4.4;
    fx.shock(P.x, gy, P.z, R, EL.wind.hi, 0.5); fx.whirl(P.x, gy, P.z, R * 0.8, 16, EL.wind.color, { speed: 12, h: 2.4, rise: 4 }); fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 26, frame: S.dot, blend: 'add', life: [0.8, 1.6], speed: [3, 9], dir: [0, 0.5, 0], spread: 1, drag: 2, size: [0.08, 0.16], color: 0xffffff }); g.audio.play('gust'); g.audio.play('whoosh', 1.4);
    g.area(P.x, gy + 0.5, P.z, R, 'wind', D.dmg * g.dmgScale, { gauge: 1, src: this, air: true }); g.stage.physics.explode(P.x, gy - 0.3, P.z, R, 5, 0.7);
    for (const e of g.enemies) { if (e.dead || e.T.boss) continue; const dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz); if (d < R + e.radius && Math.abs(e.pos.y - gy) < 4) { e.knock((dx / (d || 1)) * 10, 6, (dz / (d || 1)) * 10); e.stun(1.5); } }
    g.log.lose(this, 'used'); this.destroy(false); return;
  }
  if (k === 'vine') { // 钩藤: lashes out at whoever has come furthest, and hauls it back
    ps.sprite('add', P.x, P.y + 1.0, P.z, 1.2 + Math.sin(t * 3) * 0.1, S.glow, COLS(EL.flora.color), 0.3); if (!wave) return; this.pt -= dt; if (this.pt > 0) return; this.pt = 0.3;
    let best = null, bs = 1e9; for (const o of g.enemies) { if (o.dead || o.under || o.T.boss || o.mass >= 6 || o.spawnT < 0.5 || o.bubT > 0 || g.time - (o.hookT || -9) < 3) continue; const d = Math.hypot(o.pos.x - P.x, o.pos.z - P.z); if (d > D.reach + o.radius || d < 2.2 || Math.abs(o.pos.y - gy) > 7) continue; const sc = Math.hypot(o.pos.x - g.goal.x, o.pos.z - g.goal.z) - (o.fly ? 30 : 0); if (sc < bs) { bs = sc; best = o; } }
    if (!best) return; this.pt = D.every; this.pulse = 1; const o = best, dx = P.x - o.pos.x, dz = P.z - o.pos.z, d = Math.hypot(dx, dz) || 1; o.hookT = g.time; o.center(_v);
    g.ribbons.beam([P.x, P.y + 1.2, P.z], [_v.x, _v.y, _v.z], { width: 0.34, color: EL.flora.color, life: 0.4 }); g.ribbons.beam([P.x, P.y + 1.2, P.z], [_v.x, _v.y, _v.z], { width: 0.12, color: 0xf4ffc0, life: 0.3 }); fx.hit('flora', _v.x, _v.y, _v.z, 1); g.audio.play('whoosh', 1.3); g.audio.play('puff', 0.8, 0.6);
    fx.p.emit({ pos: [_v.x, _v.y, _v.z], count: 8, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.4, 0.8], speed: [1, 4], dir: [dx / d, 0.6, dz / d], spread: 0.7, gravity: 6, size: [0.14, 0.26], color: EL.flora.color, spin: 7 });
    o.damage(D.dmg * g.dmgScale, 'flora', { gauge: 1, src: this, dx, dz }); if (o.dead) return; const m = Math.max(0.6, Math.sqrt(o.mass)), far = Math.max(0, d - 1.6);
    if (o.fly) { o.stun(1.8); o.shoveBy = this; o.vel.x += (dx / d) * far * 1.6; o.vel.z += (dz / d) * far * 1.6; o.vel.y = -3; }   // plucked out of the air
    else { g.log.as(this, undefined, () => o.knock((dx / d) * far * 1.9 * m, 5.6 * m, (dz / d) * far * 1.9 * m)); o.shoveBy = this; o.stun(0.9); o.hinder(0.55, 2.2); }
    return;
  }
  const e = EL[this.el], col = COLS(e.color);
  if (k === 'thorn') ps.sprite('add', P.x, gy + 0.45, P.z, D.reach * 2.1, S.ring, col, 0.22, 0, 1);
  else { ps.sprite('add', P.x, P.y + 0.7, P.z, 1.6 + Math.sin(t * 4 + this.id) * 0.15, S.glow, col, 0.35); ps.sprite('add', P.x, gy + 0.45, P.z, D.reach * 2, S.ring, col, 0.2, 0, 1);
    if (g.rng.chance(dt * 5)) fx.p.emit(k === 'ember' ? { pos: [P.x, P.y + 0.9, P.z], count: 1, frame: S.flame, life: [0.4, 0.7], speed: [0.5, 1.4], dir: [0, 1, 0], spread: 0.3, size: [0.25, 0.45], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -2 } : { pos: [P.x, P.y + 0.5, P.z], count: 1, frame: S.wisp, blend: 'alpha', life: [0.8, 1.4], speed: [0.2, 0.6], dir: [0, 0.3, 0], spread: 1, radius: 0.8, size: [0.4, 0.8], grow: 1.2, color: 0xd8f4ff, alpha: 0.45, fadeIn: 0.2, fadeOut: 0.5 }); }
  if (!wave) return; this.pt -= dt; if (this.pt > 0) return; this.pt = D.every; const hit = near(D.reach); if (!hit.length) return; this.pulse = 0.6;
  for (const o of hit) { o.damage(D.dmg * g.dmgScale, k === 'thorn' ? 'phys' : this.el, { gauge: 1, src: this, silent: k === 'thorn' }); if (k === 'thorn') { o.aura.apply('flora', 0.5); o.hinder(0.7, 0.8); if (g.rng.chance(0.5)) fx.sparks(o.pos.x, o.pos.y + 0.3, o.pos.z, 2, 0xc8a0ff, 3, 6); } else if (k === 'rime') { o.hinder(0.6, 1.1); } }
  if (k !== 'thorn') fx.hit(this.el, P.x, P.y + 0.6, P.z, 0.7); else if (D.wear) { this.hp -= D.wear; this.hpT = g.time; if (this.hp <= 0) { g.log.lose(this, 'used'); this.destroy(false); } }
};
Piece.prototype.updateDevice = function (dt) {
  const g = this.game, b = this.body, D = this.D, e = EL[this.el], R = this.range, P = b.pos, gy = this.baseY, fx = g.fx, ps = g.particles, rng = g.rng, wave = g.phase === 'wave', c = this.core, lvK = 1 + (this.level - 1) * 0.15;
  const inField = (o, r) => !o.dead && o.spawnT > 0.3 && Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < r + o.radius && Math.abs(o.pos.y - gy) < 4.5;
  const aimAt = (tgt) => { if (tgt) this.aim = N.dampAngle(this.aim ?? 0, Math.atan2(tgt.pos.x - P.x, tgt.pos.z - P.z), 7, dt); c.head.rotation.y = this.aim ?? 0; };
  switch (D.dev) {
    case 'fountain': { // 泉眼: everything inside stays wet (and a little slow); puts fires out
      if (rng.chance(dt * 30)) { const a = rng.next() * TAU, v = rng.range(1.6, 2.8); fx.p.emit({ pos: [P.x + Math.cos(a) * 0.4, P.y + 1.55, P.z + Math.sin(a) * 0.4], count: 1, frame: S.drop, blend: 'alpha', life: [0.55, 0.8], vel: [Math.cos(a) * v, 4.6, Math.sin(a) * v], gravity: 13, size: [0.12, 0.22], color: 0x58b4ff, stretch: 0.06 }); }
      ps.sprite('alpha', P.x, gy + 0.12, P.z, R * 2, S.ripple, COLS(0x2a90f0), 0.3 + 0.1 * Math.sin(this.t * 3), this.t * 0.3, 1); ps.sprite('add', P.x, gy + 0.1, P.z, R * 2.1, S.glow, COLS(0x2a80e0), 0.1, 0, 1);
      if (this.cd > 0) return; this.cd = D.cd; let any = false;
      for (const o of g.enemies) if (inField(o, R)) { any = true; o.applyElement('water', 1, this); o.hinder(0.85, 1.3, true); if (wave) o.damage(this.dmg, 'water', { gauge: 0, src: this, silent: true }); if (rng.chance(0.5)) fx.splash(o.pos.x, o.pos.y + 0.1, o.pos.z, 0.5); }
      g.areaObjects(P.x, gy + 0.4, P.z, R, 'water'); g.fields.add('puddle', P.x, gy, P.z, R * 0.7, { life: 2.2, max: R * 0.85, grow: 0.4 }); fx.decal(S.ripple, P.x, gy, P.z, R * 0.55, any ? 0x2a90f0 : 0x6cc4ff, 0.85, { grow: 3.5, alpha: any ? 0.8 : 0.4 }); break; }
    case 'lantern': { // 霜灯: a pool of cold that chills and slows
      if (rng.chance(dt * 22)) { const a = rng.next() * TAU, r = R * Math.sqrt(rng.next()); fx.p.emit({ pos: [P.x + Math.cos(a) * r, gy + rng.range(1.5, 3), P.z + Math.sin(a) * r], count: 1, frame: S.flake, life: [1, 1.6], vel: [0.3, -1.4, 0.2], size: [0.12, 0.24], color: 0xffffff, spin: 2, fadeIn: 0.2 }); }
      ps.sprite('alpha', P.x, gy + 0.12, P.z, R * 2, S.flake, COLS(0xeafcff), 0.26, this.t * 0.12, 1); ps.sprite('alpha', P.x, gy + 0.13, P.z, R * 2, S.shock, COLS(0x70d0ff), 0.5 + 0.15 * Math.sin(this.t * 2.5), 0, 1);
      if (this.cd > 0) return; this.cd = D.cd; let any = false;
      for (const o of g.enemies) if (inField(o, R)) { any = true; o.applyElement('ice', 1, this); o.hinder(0.68 / Math.sqrt(lvK), 1.4, true); if (wave) o.damage(this.dmg, 'ice', { gauge: 0, src: this, silent: true }); }
      g.areaObjects(P.x, gy + 0.4, P.z, R, 'ice'); if (any) { fx.shock(P.x, gy, P.z, R, 0x70d0ff, 0.5, 0.6); fx.p.emit({ pos: [P.x, gy + 0.3, P.z], count: 4, frame: S.smoke, radius: R * 0.7, flatSpawn: true, life: [0.9, 1.4], speed: [0.1, 0.5], size: [1, 1.5], grow: 1.5, color: 0x9fd8f0, alpha: 0.16 }); } break; }
    case 'jet': { // 喷焰口: a sustained cone of flame
      const tgt = wave ? g.pickTarget(P.x, P.z, R, 'fire', gy) : null; aimAt(tgt); if (!tgt) return;
      const sx = Math.sin(this.aim), sz = Math.cos(this.aim), mx = P.x + sx * 1.1, my = P.y + 1.0, mz = P.z + sz * 1.1, vy = (tgt.pos.y + 0.7 - my) * 1.6;
      if (rng.chance(dt * 70)) fx.p.emit({ pos: [mx, my, mz], count: 2, frame: S.flame, life: [0.3, 0.5], vel: [sx * R * 2.3, vy + 0.4, sz * R * 2.3], speed: [0, 1.6], drag: 1.4, size: [0.3, 0.55], grow: 2.8, color: e.hi, colorEnd: 0xb02000 });
      if (rng.chance(dt * 16)) fx.embers(mx + sx * R * 0.5, my, mz + sz * R * 0.5, 1, 0xffc060, 3); ps.sprite('add', mx, my, mz, 1.5, S.glow, COLS(e.color), 0.7);
      if (this.cd > 0) return; this.cd = D.cd; this.recoil = 0.3; if (rng.chance(0.25)) g.audio.play('ignite', 1.3, 0.5);
      for (const o of g.enemies) { if (!inField(o, R)) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if ((dx * sx + dz * sz) / d > 0.76 || d < 1.4) o.damage(this.dmg, 'fire', { gauge: 1, src: this, silent: true, dx: sx, dz: sz }); }
      g.areaObjects(P.x + sx * R * 0.6, tgt.pos.y + 0.5, P.z + sz * R * 0.6, 1.7, 'fire'); break; }
    case 'bellows': { // 风箱: a gust that throws enemies and loose bodies back — aim it at an edge
      const tgt = wave ? g.pickTarget(P.x, P.z, R, 'wind', gy) : null; aimAt(tgt);
      if (!tgt || this.cd > 0) return; this.cd = D.cd / lvK; this.recoil = 1; g.audio.play('gust', 1.1);
      const sx = Math.sin(this.aim), sz = Math.cos(this.aim), mx = P.x + sx * 1.1, my = P.y + 1.1, mz = P.z + sz * 1.1;
      fx.p.emit({ pos: [mx, my, mz], count: 16, frame: S.streak, radius: 0.5, life: [0.3, 0.5], vel: [sx * R * 2.6, 0.4, sz * R * 2.6], speed: [0, 3], drag: 1.2, size: [0.14, 0.26], stretch: 0.2, color: e.hi });
      fx.p.emit({ pos: [mx, my, mz], count: 5, frame: S.arc, blend: 'alpha', radius: 0.4, life: [0.35, 0.5], vel: [sx * R * 2, 0.2, sz * R * 2], drag: 1, size: [0.6, 1], grow: 2.2, color: 0xb8ffe4, spin: 5, fadeOut: 0.6 }); fx.dust(mx, gy, mz, 5, 0xd8e8d8, 0.7);
      for (const o of g.enemies) { if (!inField(o, R)) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if ((dx * sx + dz * sz) / d < 0.7 && d > 1.4) continue; const k = (1.15 - 0.5 * d / R) * lvK; o.damage(this.dmg, 'wind', { gauge: 1, src: this, dx: sx, dz: sz }); o.knock(sx * 11 * k, 3.4, sz * 11 * k); }
      for (const q of g.stage.physics.bodies) { if (q.invMass === 0 || q === b) continue; const dx = q.pos.x - P.x, dz = q.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if (d > R || Math.abs(q.pos.y - P.y) > 3 || (dx * sx + dz * sz) / d < 0.7) continue; if (q.user && q.user.D && q.user.D.turret) continue; q.wake(); const k = 9 / Math.max(1, q.mass * 0.4); q.vel.x += sx * k; q.vel.z += sz * k; q.vel.y += 1.6; }
      break; }
    case 'pylon': { // 雷桩: two of them within reach string a live wire between them
      const fire = this.cd <= 0; if (fire) this.cd = D.cd; this.arcT = (this.arcT || 0) - dt; const draw = this.arcT <= 0; if (draw) this.arcT = 0.09; let linked = false; const ty = 2.2 * K - D.half[1], top = [P.x, P.y + ty, P.z];
      for (const o of g.pieces) { if (o === this || !o.alive || o.D.dev !== 'pylon') continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz); if (d > Math.max(R, o.range) || d < 0.6 || Math.abs(o.pos.y - P.y) > 6) continue; linked = true; if (o.id < this.id) continue; // each pair is run by its older rod
        const ot = [o.pos.x, o.pos.y + ty, o.pos.z]; if (draw) { g.ribbons.bolt(top, ot, { width: wave ? 0.2 : 0.1, color: e.color, life: 0.12, jag: 0.26, forks: 0 }); g.ribbons.beam(top, ot, { width: wave ? 0.2 : 0.1, color: e.color, life: 0.13 }); if (wave) g.ribbons.beam(top, ot, { width: 0.06, color: 0xffffff, life: 0.13 }); }
        if (!fire || !wave) continue; const dm = (this.dmg + o.dmg) / 2;
        for (const en of g.enemies) { if (en.dead || en.spawnT < 0.3) continue; const t = N.sat(((en.pos.x - P.x) * dx + (en.pos.z - P.z) * dz) / (d * d)), wy = N.lerp(P.y, o.pos.y, t) - D.half[1]; if (Math.hypot(en.pos.x - (P.x + dx * t), en.pos.z - (P.z + dz * t)) > 0.95 + en.radius || Math.abs(en.pos.y - wy) > 3.2) continue;
          en.damage(dm, 'volt', { gauge: 1, src: this }); en.center(_v); fx.forks(_v.x, _v.y, _v.z, 2, 0xb088ff, 0.9, 0.5); g.ribbons.bolt([P.x + dx * t, wy + ty + D.half[1], P.z + dz * t], [_v.x, _v.y, _v.z], { width: 0.14, color: e.hi, life: 0.12, jag: 0.3, forks: 0 }); } }
      this.linked = linked; if (rng.chance(dt * (linked ? 6 : 2))) fx.sparks(P.x, P.y + ty, P.z, 2, e.hi, 4, 2);
      if (!linked && fire && wave) { const tgt = g.pickTarget(P.x, P.z, 2.8, 'volt', gy); if (tgt) { tgt.center(_v); g.ribbons.bolt(top, [_v.x, _v.y, _v.z], { width: 0.16, color: e.color, life: 0.16, jag: 0.4, forks: 0 }); tgt.damage(this.dmg * 0.5, 'volt', { gauge: 1, src: this }); fx.hit('volt', _v.x, _v.y, _v.z, 0.6); } }
      break; }
    case 'bubble': { // 浮沫釜: seals whoever is nearest the lamp into a bubble — it floats, helpless, and goes wherever it is pushed
      if (rng.chance(dt * 9)) fx.p.emit({ pos: [P.x + rng.range(-0.4, 0.4), P.y + 1.5, P.z + rng.range(-0.4, 0.4)], count: 1, frame: S.bubble, blend: 'alpha', life: [0.8, 1.5], speed: [0.4, 1], dir: [0, 1, 0], spread: 0.4, size: [0.12, 0.3], grow: 0.4, color: 0xd8f4ff, alpha: 0.8, fadeOut: 0.3 });
      ps.sprite('add', P.x, gy + 0.12, P.z, R * 2, S.ring, COLS(0x3a98f0), 0.1 + 0.06 * Math.sin(this.t * 2), 0, 1);
      if (this.cd > 0 || !wave) return; let n = 0; const cap = this.level, got = [];
      for (let k = 0; k < cap; k++) { let best = null, bs = 1e9; for (const o of g.enemies) { if (!inField(o, R) || o.under || o.T.boss || o.bubT > 0 || got.indexOf(o) >= 0 || o.frozen) continue; const sc = Math.hypot(o.pos.x - g.goal.x, o.pos.z - g.goal.z) + (o.mass >= 4 ? 40 : 0); if (sc < bs) { bs = sc; best = o; } } if (!best) break; got.push(best); }
      if (!got.length) return; this.cd = D.cd / lvK; this.recoil = 1; g.audio.play('splash', 1.4); g.audio.play('puff', 1.5, 0.5);
      for (const o of got) { o.center(_v); g.ribbons.beam([P.x, P.y + 1.6, P.z], [_v.x, _v.y, _v.z], { width: 0.3, color: e.color, life: 0.25 }); o.damage(this.dmg, 'water', { gauge: 1, src: this }); if (!o.dead) o.bubble(3.4 + this.level * 0.4, this); }
      break; }
    case 'jar': { // 蓄雷瓮: it does nothing for a long while, and then everything at once
      const ch = N.sat(1 - this.cd / D.cd), top = [P.x, P.y + 2.0, P.z];
      ps.sprite('add', P.x, P.y + 1.9, P.z, 1.2 + ch * 2.2 + Math.sin(this.t * (6 + ch * 20)) * 0.15 * ch, S.glow, COLS(e.color), 0.2 + 0.5 * ch); if (ch >= 1) ps.sprite('add', P.x, P.y + 1.9, P.z, 2.6, S.fork, COLS(e.hi), 0.5 + 0.4 * Math.abs(Math.sin(this.t * 19)), Math.floor(this.t * 12) * 1.9);
      for (let k = 0; k < 5; k++) ps.sprite('alpha', P.x + (k - 2) * 0.24, P.y + 3.1, P.z, 0.2, S.dot, k < Math.floor(ch * 5 + 1e-3) ? COLS(e.hi) : PIP_DIM, 0.95);
      if (rng.chance(dt * (1 + ch * 14))) fx.sparks(P.x, P.y + 1.9, P.z, 1, e.hi, 3, 2);
      if (!wave || ch < 0.3) return; this.scanT = (this.scanT || 0) - dt; if (this.scanT > 0) return; this.scanT = 0.2;
      let n = 0, near = false, big = null; for (const o of g.enemies) { if (!inField(o, R) || o.under) continue; n++; if (Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < 2.6) near = true; if (!big || o.hp > big.hp) big = o; }
      if (!n || !(ch >= 1 || (near && g.time - (this.hpT || -9) < 1.5) || (big.hp < this.dmg * (1 + 15 * Math.pow(ch, 1.5)) && big.maxHp > 150))) return;   // it waits for a full charge — unless it is about to be overrun, or what it holds is already enough
      const tgt = big, pw = this.dmg * (1 + 15 * Math.pow(ch, 1.5)); this.cd = D.cd; this.recoil = 1; tgt.center(_v); const hit = [_v.x, _v.y, _v.z];
      g.ribbons.bolt(top, hit, { width: 0.3 + ch * 0.5, color: e.color, life: 0.3, jag: 0.7, forks: 3 }); g.ribbons.bolt(top, hit, { width: 0.14 + ch * 0.2, color: 0xffffff, life: 0.2, jag: 0.35, forks: 0 }); fx.flare(top[0], top[1], top[2], 3 + ch * 5, e.hi, 0.25); fx.explosion(_v.x, _v.y, _v.z, 1 + ch * 1.6, e.color, e.hi); fx.forks(_v.x, _v.y, _v.z, 6, e.hi, 1.6, 1.4);
      g.audio.play('boom', 1.3, 0.3 + ch * 0.6); g.audio.play('zap', 0.6); g.shake(0.15 + ch * 0.5);
      tgt.damage(pw, 'volt', { gauge: 2, src: this }); if (!tgt.dead) tgt.stun(0.4 + ch * 0.8);
      for (const o of g.enemies) { if (o === tgt || o.dead || o.under || Math.hypot(o.pos.x - hit[0], o.pos.z - hit[2]) > 2.6 + ch * 1.6 + o.radius) continue; o.center(_v2); g.ribbons.bolt(hit, [_v2.x, _v2.y, _v2.z], { width: 0.14, color: e.hi, life: 0.18, jag: 0.5, forks: 0 }); o.damage(pw * 0.4, 'volt', { gauge: 1, src: this }); }
      g.areaObjects(hit[0], hit[1], hit[2], 2.4, 'volt'); break; }
    case 'pod': { // 孢囊: lobs seed-mines that wait for fire or lightning (or simply ripen and burst)
      if (rng.chance(dt * 3)) fx.p.emit({ pos: [P.x, P.y + 1.6, P.z], count: 1, frame: S.dot, radius: 0.6, life: [0.8, 1.4], speed: [0.2, 0.6], gravity: -0.5, size: [0.05, 0.1], color: 0xf4ff9a, fadeIn: 0.2 });
      if (this.cd > 0 || !wave) return; let mine = 0; for (const s of g.seeds) if (!s.dead && s.owner === this) mine++; if (mine >= 1 + this.level || g.seeds.length >= 16) { this.cd = 0.5; return; }
      const tgt = g.pickTarget(P.x, P.z, R, 'flora', gy); if (!tgt) { this.cd = 0.5; return; } this.cd = D.cd / lvK; this.recoil = 1; g.audio.play('puff', 0.8);
      const lead = tgt.moveSpeed * 0.9, tx = tgt.pos.x + Math.sin(tgt.yaw) * lead, tz = tgt.pos.z + Math.cos(tgt.yaw) * lead, d = Math.hypot(tx - P.x, tz - P.z), tt = N.clamp(d / 8, 0.5, 1), s = new Seed(g, P.x, P.y + 1.3, P.z); s.owner = this;
      s.body.vel.set((tx - P.x) / tt, (tgt.pos.y - P.y - 1.9) / tt + 12 * tt, (tz - P.z) / tt); g.seeds.push(s);
      fx.p.emit({ pos: [P.x, P.y + 1.7, P.z], count: 6, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.5, 0.9], speed: [1, 3], dir: [0, 1, 0], spread: 0.8, gravity: 5, size: [0.14, 0.26], color: e.color, spin: 7 }); break; }
  }
};

// ── projectiles ──
class Lob { // ballistic arc with trail; explodes on arrival
  constructor(g, from, tgt, o) { this.g = g; this.o = o; this.p = from.clone(); const P = tgt.pos, d = Math.hypot(P.x - from.x, P.z - from.z); this.T = N.clamp(d / o.speed, 0.4, 1.3); const lead = tgt.fly ? tgt.speed * this.T * 0.9 : tgt.moveSpeed * this.T * 0.85; this.to = new THREE.Vector3(P.x + Math.sin(tgt.yaw) * lead, P.y + (tgt.fly ? 0 : 0.2), P.z + Math.cos(tgt.yaw) * lead); this.from = from.clone(); this.t = 0; this.h = 2.5 + d * 0.22; this.trail = g.ribbons.trail({ width: o.size * 1.1, color: o.color, length: 12 }); this.dead = false; }
  update(dt) {
    const g = this.g, o = this.o; this.t += dt; const u = Math.min(1, this.t / this.T); this.p.lerpVectors(this.from, this.to, u); this.p.y += Math.sin(u * Math.PI) * this.h; this.trail.push(this.p.x, this.p.y, this.p.z);
    g.particles.sprite('add', this.p.x, this.p.y, this.p.z, o.size * 2.4, S.glow, COLS(o.hi), 0.9); g.particles.sprite('add', this.p.x, this.p.y, this.p.z, o.size * 1.1, S.dot, COLS(o.hi), 1);
    if (o.el === 'fire') { if (g.rng.chance(dt * 55)) g.fx.p.emit({ pos: [this.p.x, this.p.y, this.p.z], count: 1, frame: S.flame, life: [0.25, 0.5], speed: [0, 0.6], size: [0.35, 0.6], grow: 0.2, color: o.hi, colorEnd: o.color }); if (g.rng.chance(dt * 22)) g.fx.p.emit({ pos: [this.p.x, this.p.y, this.p.z], count: 1, frame: S.spark, life: [0.4, 0.8], speed: [0.3, 1.4], gravity: 6, size: [0.12, 0.26], color: 0xffd070, colorEnd: 0xff3010, spin: 3 }); g.particles.sprite('add', this.p.x, this.p.y, this.p.z, o.size * 1.8, S.flame, COLS(o.color), 0.9, Math.atan2(this.to.x - this.from.x, 1) * 0.2); }
    else if (o.spore && g.rng.chance(dt * 30)) g.fx.p.emit({ pos: [this.p.x, this.p.y, this.p.z], count: 1, frame: [S.leaf, S.dot], blend: 'alpha', life: [0.4, 0.8], speed: [0.2, 1], gravity: 2, size: [0.1, 0.2], color: o.color, spin: 6 });
    if (u >= 1) { this.dead = true; this.trail.dead = true; const p = this.to;
      if (o.spore) { g.fx.shock(p.x, p.y, p.z, o.radius, o.hi, 0.5, 0.8); g.fx.spikes(p.x, p.y, p.z, o.radius * 0.55, 5, 0xa8e850, { frame: S.vine, h: 1.1, life: 0.9, stagger: 0.2 }); g.fx.p.emit({ pos: [p.x, p.y + 0.5, p.z], count: 3, frame: S.flower, radius: o.radius * 0.5, life: [0.5, 0.7], size: [0.2, 0.3], grow: 3.4, color: o.hi, colorEnd: o.color, sEase: 1, spin: 2, fadeOut: 0.5, delay: [0, 0.25] }); g.fx.p.emit({ pos: [p.x, p.y + 0.5, p.z], count: 12, frame: S.dot, radius: o.radius * 0.8, life: [1, 1.8], speed: [0.1, 0.6], gravity: -0.5, size: [0.05, 0.11], color: 0xf4ff9a, fadeIn: 0.2 }); g.fx.p.emit({ pos: [p.x, p.y + 0.4, p.z], count: 14, frame: [S.leaf, S.dot, S.petal], blend: 'alpha', life: [0.7, 1.3], speed: [1, 3.5], ringOut: 0.6, drag: 2, gravity: 2, size: [0.16, 0.34], color: o.color, colorEnd: o.hi, spin: 6 }); g.audio.play('puff'); }
      else { g.fx.explosion(p.x, p.y, p.z, o.radius * 0.6, o.color, o.hi); g.fx.p.emit({ pos: [p.x, p.y + 0.15, p.z], count: 10, frame: S.flame, radius: o.radius * 0.6, flatSpawn: true, life: [0.4, 0.7], speed: [0.4, 1.6], dir: [0, 1, 0], spread: 0.3, size: [0.35, 0.7], grow: 0.3, color: o.hi, colorEnd: 0xb02000, gravity: -2.5, delay: [0.15, 0.75] }); g.stage.physics.explode(p.x, p.y, p.z, o.radius, 1.6, 0.5); g.audio.play('boom', 1.1); g.shake(0.12); }
      g.area(p.x, p.y, p.z, o.radius, o.el, o.dmg, { gauge: 1, src: o.src, air: true }); if (o.el === 'fire') g.fields.add('fire', p.x, p.y, p.z, o.radius * 0.62); }
  }
}
class Bolt { // fast homing orb
  constructor(g, from, tgt, o) { this.g = g; this.o = o; this.p = from.clone(); this.tgt = tgt; this.dead = false; this.trail = g.ribbons.trail({ width: 0.3, color: o.color, length: 8 }); this.life = 2; }
  update(dt) {
    const g = this.g, o = this.o, t = this.tgt; this.life -= dt; t.center(_v); const d = _v2.subVectors(_v, this.p), l = d.length(), st = o.speed * dt;
    if (l <= st + 0.3 || this.life <= 0) { this.dead = true; this.trail.dead = true; if (!t.dead) t.damage(o.dmg, o.el, { gauge: 1, src: o.src, dx: d.x, dz: d.z }); g.fx.hit(o.el, _v.x, _v.y, _v.z, 0.8); g.audio.play('plip', 0.9 + g.rng.next() * 0.4);
      if (o.splash) for (const e of g.enemies) if (e !== t && !e.dead && Math.hypot(e.pos.x - t.pos.x, e.pos.z - t.pos.z) < o.splash) e.applyElement(o.el, 1, o.src); g.areaObjects(_v.x, _v.y, _v.z, 1.5, o.el);
      if (o.puddle && !t.fly && !t.airborne && o.src && g.time > (o.src.puddleT || 0)) { o.src.puddleT = g.time + 2.8; g.fields.add('puddle', t.pos.x, t.pos.y, t.pos.z, 1.5, { life: 6, max: 2.0 }); }
      return; }
    this.p.addScaledVector(d, st / l); this.trail.push(this.p.x, this.p.y, this.p.z); if (o.el === 'water' && g.rng.chance(dt * 45)) g.fx.p.emit({ pos: [this.p.x, this.p.y, this.p.z], count: 1, frame: S.drop, life: [0.3, 0.55], speed: [0.2, 1], gravity: 9, size: [0.08, 0.16], color: o.hi, stretch: 0.05 }); g.particles.sprite('add', this.p.x, this.p.y, this.p.z, 0.75, S.bubble, COLS(o.hi), 0.95); g.particles.sprite('add', this.p.x, this.p.y, this.p.z, 1.2, S.glow, COLS(o.color), 0.5);
  }
}
class Vortex { // pulls enemies & loose bodies inward, swirls, then bursts outward
  constructor(g, x, y, z, o) { this.g = g; this.o = o; this.id = 'vx' + g.nextId++; this.by = g.log.creditOf(o.src); this.el = null; this.x = x; this.y = y; this.z = z; this.t = 0; this.T = 2.4; this.tick = 0; this.dead = false; g.audio.play('whoosh'); }
  update(dt) {
    const g = this.g, o = this.o, R = o.radius; this.t += dt; const u = this.t / this.T, c = EL[this.el || 'wind'];
    if (g.rng.chance(dt * 60)) { const a = g.rng.next() * TAU, r = R * g.rng.range(0.3, 1); g.fx.p.emit({ pos: [this.x + Math.cos(a) * r, this.y + g.rng.range(0.2, 2.5), this.z + Math.sin(a) * r], count: 1, frame: S.streak, life: [0.3, 0.5], vel: [-Math.sin(a) * 9 - Math.cos(a) * 3, 1.5, Math.cos(a) * 9 - Math.sin(a) * 3], size: [0.12, 0.2], stretch: 0.2, color: c.hi }); }
    g.particles.sprite('add', this.x, this.y + 0.2, this.z, R * 2 * (0.8 + 0.2 * Math.sin(this.t * 9)), S.ring, COLS(c.color), 0.5 * (1 - u), this.t * 5, 1); g.particles.sprite('add', this.x, this.y + 0.25, this.z, R * 1.9, S.spiral, COLS(c.hi), 0.75 * (1 - u * 0.7), -this.t * 7, 1); g.particles.sprite('add', this.x, this.y + 0.3, this.z, R * 1.05, S.spiral, COLS(c.color), 0.8 * (1 - u * 0.7), -this.t * 11 + 1, 1);
    if (g.rng.chance(dt * 9)) g.fx.p.emit({ pos: [this.x, this.y + g.rng.range(0.4, 2.2), this.z], count: 1, frame: S.arc, radius: R * 0.5, life: [0.25, 0.35], size: [0.6, 1], grow: 2.2, color: c.hi, sEase: 1, spin: 6, fadeOut: 0.6 }); if (g.rng.chance(dt * 14)) g.fx.p.emit({ pos: [this.x, this.y + 0.2, this.z], count: 1, frame: S.leaf, blend: 'alpha', radius: R * 0.8, life: [0.6, 1], speed: [2, 5], dir: [0, 1, 0], spread: 0.8, size: [0.14, 0.24], color: 0x8fe0a0, spin: 9 });
    for (const e of g.enemies) { if (e.dead) continue; const dx = this.x - e.pos.x, dz = this.z - e.pos.z, d = Math.hypot(dx, dz); if (d > R || d < 0.05) continue; const k = (e.T.boss ? 2 : 13) / Math.max(0.7, Math.sqrt(e.mass)); e.vel.x += ((dx / d) * k - (dz / d) * k * 0.5) * dt; e.vel.z += ((dz / d) * k + (dx / d) * k * 0.5) * dt; if (e.fly) e.vel.y -= 4 * dt; }
    for (const b of g.stage.physics.bodies) { if (b.invMass === 0) continue; const dx = this.x - b.pos.x, dz = this.z - b.pos.z, d = Math.hypot(dx, dz); if (d > R + 1 || d < 0.1) continue; b.wake(); const k = 16 / Math.max(1, b.mass * 0.5); b.vel.x += ((dx / d) * k - (dz / d) * k * 0.6) * dt; b.vel.z += ((dz / d) * k + (dx / d) * k * 0.6) * dt; b.vel.y += 5 * dt / Math.max(1, b.mass * 0.4); }
    this.tick -= dt; if (this.tick <= 0) { this.tick = 0.75;
      // a whirlwind takes on what it spins over: embers make a fire-whirl, a puddle a rain-spout, an ice sheet a blizzard, a live puddle a storm
      if (!this.el) for (const f of g.fields.list) { if (f.type === 'steam' || Math.abs(f.y - this.y) > 2 || Math.hypot(f.x - this.x, f.z - this.z) > R * 0.8 + f.r) continue; this.el = { fire: 'fire', puddle: 'water', ice: 'ice', shock: 'volt' }[f.type]; this.from = f; g.fx.reaction('swirl', this.x, this.y, this.z, this.el); g.log.reaction('swirl', this.x, this.z); break; }
      g.area(this.x, this.y, this.z, R, 'wind', o.dmg, { gauge: 1, src: o.src, air: true });
      if (this.el) { for (const e of g.enemies) { if (e.dead) continue; if (Math.hypot(e.pos.x - this.x, e.pos.z - this.z) < R + e.radius && Math.abs(e.pos.y - this.y) < 5) e.damage(o.dmg * 0.7, this.el, { gauge: 1, src: this }); } if (this.from) this.from.life -= 1.2; } }
    if (this.el && g.rng.chance(dt * 30)) { const a = g.rng.next() * TAU, r = R * g.rng.range(0.2, 0.9); g.fx.p.emit({ pos: [this.x + Math.cos(a) * r, this.y + g.rng.range(0.3, 2.6), this.z + Math.sin(a) * r], count: 1, frame: this.el === 'fire' ? S.flame : this.el === 'ice' ? S.flake : this.el === 'volt' ? S.fork : S.drop, life: [0.35, 0.6], vel: [-Math.sin(a) * 8, 2, Math.cos(a) * 8], size: [0.25, 0.5], color: c.hi, colorEnd: c.color, spin: 4 }); }
    if (this.t >= this.T) { this.dead = true; g.fx.shock(this.x, this.y, this.z, R * 1.3, c.hi, 0.5); g.fx.whirl(this.x, this.y, this.z, R, 14, c.color, { speed: 12, h: 2.4, rise: 3 }); g.stage.physics.explode(this.x, this.y - 0.5, this.z, R, 4, 0.7); for (const e of g.enemies) { if (e.dead) continue; const dx = e.pos.x - this.x, dz = e.pos.z - this.z, d = Math.hypot(dx, dz); if (d < R) e.knock((dx / (d || 1)) * 7, 4.5, (dz / (d || 1)) * 7); } g.audio.play('gust'); }
  }
}
const _cc = new THREE.Color(), _ca = [0, 0, 0];
function COLS(hex) { _cc.set(hex); _ca[0] = _cc.r; _ca[1] = _cc.g; _ca[2] = _cc.b; return [_cc.r, _cc.g, _cc.b]; }

/** Bloom seed: a rolling rigid body that bursts; fire → burgeon, lightning → hyperbloom */
export class Seed {
  constructor(g, x, y, z) {
    this.g = g; this.t = 0; this.dead = false; this.id = g.nextId++; this.by = g.log.who;   // whoever made it bloom (or lobbed it) answers for the burst
    this.body = new N.Body({ shape: 'sphere', radius: 0.34, mass: 0.7, pos: [x, y + 0.6, z], friction: 0.8, restitution: 0.45, angDamp: 0.3, buoyancy: 1.2, user: { seed: this, ghost: true } });
    this.body.vel.set(g.rng.range(-2, 2), 4.5, g.rng.range(-2, 2)); g.stage.physics.add(this.body); this.mesh = M.seedMesh(g); g.stage.root.add(this.mesh); this.mesh.scale.setScalar(0.01); g.eng.tweens.to(this.mesh.scale, { x: 1, y: 1, z: 1 }, 0.35, { ease: N.Ease.backOut });
  }
  update(dt) { this.t += dt; this.mesh.position.copy(this.body.pos); this.mesh.quaternion.copy(this.body.quat); const k = 1 + Math.max(0, this.t - 4.5) * 0.25 * (1 + Math.sin(this.t * 22) * 0.3); this.mesh.scale.setScalar(Math.min(k, 1.6) * Math.min(1, this.t * 3 + 0.05)); if (this.t > 6 || this.body.removed) this.pop('bloom'); }
  pop(type) { if (this.dead) return; this.dead = true; const g = this.g, P = this.body.pos; if (type !== 'bloom') g.log.reaction(type, P.x, P.z); g.log.as(this, type, () => this.burst(type)); }
  burst(type) { const g = this.g, P = this.body.pos, B = g.reactBase; g.stage.physics.remove(this.body); this.mesh.removeFromParent();
    if (type === 'burgeon') { g.fx.reaction('burgeon', P.x, P.y, P.z); g.area(P.x, P.y, P.z, 3.6, 'flora', B * 3.0, { gauge: 0, src: this, air: true }); g.stage.physics.explode(P.x, P.y - 0.3, P.z, 4.5, 6, 0.8); for (const e of g.enemies) { if (e.dead) continue; const dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz); if (d < 3.6) e.knock((dx / (d || 1)) * 6, 5, (dz / (d || 1)) * 6); } g.fields.add('fire', P.x, P.y, P.z, 1.9, { life: 3.6 }); g.audio.play('boom', 0.8); }
    else if (type === 'hyperbloom') { g.fx.reaction('hyperbloom', P.x, P.y, P.z); const t = g.pickTarget(P.x, P.z, 14, 'flora'); if (t) g.projectiles.push(new Bolt(g, P.clone(), t, { el: 'flora', dmg: B * 3.4, src: this, color: 0xb8f060, hi: 0xe8ffb0, speed: 17, rx: 'hyperbloom' })); g.audio.play('zap', 1.4); }
    else { g.fx.reaction('bloom', P.x, P.y, P.z); g.fx.ring(P.x, P.y, P.z, 2.2, 0xc8ff80, 0.4); g.area(P.x, P.y, P.z, 2.2, 'flora', B * 1.2, { gauge: 0, src: this, air: true }); g.audio.play('puff'); }
  }
}
export { Lob, Bolt, Vortex };

const PIP_DIM = [0.14, 0.1, 0.22], KEGC = [1, 0.55, 0.2], ICEC = [0.6, 0.9, 1];
/** an element lands on or beside a piece: fire sets off a 燃素罐 and melts a 霜砖, wind whips a 风陀螺 back up to speed, lightning tops up a 蓄雷瓮 */
Piece.prototype.onElement = function (el) {
  const k = this.D.gadget, g = this.game;
  if (k === 'keg') { if (el === 'fire' || el === 'volt') this.fuse(0.16 + g.rng.next() * 0.14); }
  else if (k === 'frost') { if (el === 'fire') { this.melted = true; this.frostEnd(); this.destroy(false); } else if (el === 'ice' || el === 'water') this.hp = Math.min(this.maxHp, this.hp + 30); }
  else if (k === 'top') { if (el === 'wind') { if (this.spin < 0.9) g.fx.ring(this.pos.x, this.pos.y, this.pos.z, 1.6, EL.wind.hi, 0.3); this.spin = 1; } else if (el !== 'stone' && el !== 'flora') { this.carry = el; this.carryT = 5; } }
  else if (this.D.dev === 'jar') { if (el === 'volt' && g.time - (this.fedT || -9) > 0.5 && this.cd > 0) { this.fedT = g.time; this.cd = Math.max(0, this.cd - this.D.cd * 0.2); } }
};
Piece.prototype.fuse = function (t) { if (this.fuseT !== undefined || !this.alive) return; this.fuseT = t; this.game.audio.play('ignite', 1.4, 0.6); };
Piece.prototype.explode = function () {
  if (this.blown) return; this.blown = true; const g = this.game, P = this.body.pos, R = 3.5, gy = P.y - this.halfH, e = EL.fire;
  g.fx.explosion(P.x, P.y, P.z, 2.6, e.color, e.hi); g.fx.shock(P.x, gy, P.z, R, e.hi, 0.4); g.shake(0.45); g.audio.play('boom', 0.9 + g.rng.next() * 0.3);
  g.log.as(this, undefined, () => { g.area(P.x, P.y, P.z, R, 'fire', this.D.dmg * g.dmgScale, { gauge: 2, src: this }); g.stage.physics.explode(P.x, P.y - 0.4, P.z, R + 1, 8, 0.8);
    for (const o of g.enemies) { if (o.dead || o.T.boss) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if (d < R + o.radius && Math.abs(o.pos.y - gy) < 4) { o.shoveBy = this; o.knock((dx / d) * 8, 5.5, (dz / d) * 8); } }
    g.fields.add('fire', P.x, gy, P.z, 1.9, { life: 4 }); });
  g.log.lose(this, 'used'); this.destroy(false);
};
/** a 霜砖 ends: broken, it bursts into a ring of cold and leaves a sheet of ice; melted, it leaves a pool */
Piece.prototype.frostEnd = function () {
  if (this.ended) return; this.ended = true; const g = this.game, P = this.body.pos, gy = P.y - this.halfH, fx = g.fx;
  if (this.melted) { g.fields.add('puddle', P.x, gy, P.z, 2.2, { life: 9, max: 2.6 }); fx.p.emit({ pos: [P.x, P.y, P.z], count: 10, frame: S.smoke, radius: 0.8, life: [0.6, 1.1], speed: [0.8, 2.2], dir: [0, 1, 0], spread: 0.4, size: [0.8, 1.4], grow: 1.5, color: 0xffffff, alpha: 0.35 }); g.audio.play('hiss', 1.1, 0.6); return; }
  fx.shock(P.x, gy, P.z, 2.8, 0xc8f2ff, 0.45); fx.spikes(P.x, gy, P.z, 1.6, 9, 0xeaffff, { h: 1.1, colorEnd: 0x8fe6ff, life: 0.7 }); fx.p.emit({ pos: [P.x, P.y, P.z], count: 14, frame: S.shard, life: [0.5, 0.9], speed: [3, 8], dir: [0, 1, 0], spread: 1, gravity: 16, size: [0.18, 0.4], color: 0xdff6ff, spin: 9 }); g.audio.play('shatter', 1.1);
  g.log.as(this, undefined, () => { g.area(P.x, P.y, P.z, 2.8, 'ice', 12 * g.dmgScale, { gauge: 2, src: this }); g.fields.add('ice', P.x, gy, P.z, 2.0, { life: 7, max: 2.4 }); });
};
Piece.prototype.updateGadget = function (dt) {
  const g = this.game, b = this.body, D = this.D, P = b.pos, wave = g.phase === 'wave', fx = g.fx, ps = g.particles, gy = P.y - this.halfH, rng = g.rng;
  switch (D.gadget) {
    case 'keg': { // 燃素罐: lies where you left it (or rolls where the slope, a gust or a blast sends it) until a crowd is on top of it
      const lit = this.fuseT !== undefined; ps.sprite('add', P.x, P.y + 0.45, P.z, lit ? 1.8 : 0.9 + Math.sin(this.t * 5) * 0.08, S.glow, KEGC, lit ? 0.9 : 0.4);
      if (lit) { this.fuseT -= dt; if (rng.chance(dt * 40)) fx.sparks(P.x, P.y + 0.6, P.z, 1, 0xfff0a0, 3, 6); const s = K * (1 + 0.25 * Math.sin(this.t * 40)); this.inner.scale.setScalar(s); if (this.fuseT <= 0) this.explode(); return; }
      if (!wave) return; let n = 0; for (const o of g.enemies) { if (o.dead || o.fly || o.under || o.spawnT < 0.4) continue; if (Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < 2.0 + o.radius && Math.abs(o.pos.y - gy) < 2.2) n += o.mass >= 3 ? 2 : 1; }
      ps.sprite('add', P.x, gy + 0.3, P.z, 4.2, S.ring, KEGC, n ? 0.55 : 0.1, 0, 1); if (n >= 2 || (n && b.speed > 1.5)) this.fuse(0.4); break; }
    case 'frost': { // 霜砖: a cheap wall that does not last. It slides where it is pushed; whoever breaks it is caught in what is left
      ps.sprite('add', P.x, P.y, P.z, 2.3, S.glow, ICEC, 0.16 + 0.05 * Math.sin(this.t * 2)); if (rng.chance(dt * 2)) fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 1, frame: S.flake, life: [0.8, 1.3], speed: [0.2, 0.6], dir: [0, -1, 0], spread: 1, radius: 0.7, size: [0.1, 0.2], color: 0xffffff, spin: 2, fadeIn: 0.2 });
      if (wave) { this.hp -= dt * this.maxHp / 42; if (this.hp < this.maxHp * 0.5) this.hpT = g.time; if (this.hp <= 0) { this.frostEnd(); this.destroy(false); } }
      break; }
    case 'top': { // 风陀螺: wound up when the wave starts, it runs down whoever comes near its post, swirling up whatever element it touches
      if (wave && !this._wave) { this.spin = 1; fx.ring(P.x, gy, P.z, 1.6, EL.wind.hi, 0.4); } else if (!wave && this._wave) { this.spin = 0; if (Math.hypot(P.x - this.home.x, P.z - this.home.z) > 1.2 || P.y < this.home.y - 1.5) { fx.ring(P.x, gy, P.z, 1.4, EL.wind.hi, 0.4); b.pos.copy(this.home); b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); b.wake(); fx.ring(P.x, gy, P.z, 1.8, EL.wind.hi, 0.5); } } this._wave = wave;
      const sp = this.spin; this.spinA += dt * (2.5 + sp * 34); if (this.carry && (this.carryT -= dt) <= 0) this.carry = null; const col = COLS(EL[this.carry || 'wind'].color);
      const wob = (1 - sp) * 0.22; _up.set(b.vel.x * 0.035 + Math.sin(this.t * 3) * wob, 1, b.vel.z * 0.035 + Math.cos(this.t * 3) * wob).normalize(); this.mesh.quaternion.setFromAxisAngle(_Y, this.spinA).premultiply(_q.setFromUnitVectors(_Y, _up));
      ps.sprite('add', P.x, P.y, P.z, 1.5 + sp * 0.5, S.glow, col, 0.2 + 0.35 * sp); ps.sprite('add', P.x, gy + 0.25, P.z, 1.5 + sp * 0.6, S.ring, col, 0.45 * sp, this.spinA * 0.3, 1);
      if (!wave || sp <= 0.03) { b.vel.x *= Math.exp(-3 * dt); b.vel.z *= Math.exp(-3 * dt); break; }
      this.spin = Math.max(0, sp - dt / 32); const f = g.fields.at(P.x, P.z, gy); if (f) { const el = FIELD_EL[f.type]; if (el) { this.carry = el; this.carryT = 5; } }
      let best = null, bd = 1e9; for (const o of g.enemies) { if (o.dead || o.fly || o.under || o.airborne || o.spawnT < 0.5 || Math.abs(o.pos.y - gy) > 2.5 || Math.hypot(o.pos.x - this.home.x, o.pos.z - this.home.z) > 8.5) continue; const d = Math.hypot(o.pos.x - P.x, o.pos.z - P.z); if (d < bd) { bd = d; best = o; } }
      const tx = best ? best.pos.x : this.home.x, tz = best ? best.pos.z : this.home.z, dx = tx - P.x, dz = tz - P.z, d = Math.hypot(dx, dz) || 1;
      if (best || d > 0.7) { const acc = (best ? 30 : 14) * (0.4 + 0.6 * sp); b.wake(); b.vel.x += (dx / d) * acc * dt; b.vel.z += (dz / d) * acc * dt; const vm = best ? 4 + 6.5 * sp : 4, v = Math.hypot(b.vel.x, b.vel.z); if (v > vm) { b.vel.x *= vm / v; b.vel.z *= vm / v; } }
      else { b.vel.x *= Math.exp(-4 * dt); b.vel.z *= Math.exp(-4 * dt); }
      if (rng.chance(dt * 22 * sp)) fx.p.emit({ pos: [P.x, gy + 0.2, P.z], count: 1, frame: S.streak, life: [0.2, 0.4], vel: [-b.vel.z * 0.4, 0.6, b.vel.x * 0.4], speed: [0, 1.5], size: [0.1, 0.2], stretch: 0.16, color: EL[this.carry || 'wind'].hi });
      break; }
    case 'stele': { // 镇岳碑: stands until a crowd comes alongside, then falls on it; between waves it rights itself
      if (this.state === 'settle') { this.stT -= dt; if (this.stT <= 0 && (b.sleeping || b.speed < 0.3)) { if (b.R[4] > 0.9) { this.home.copy(P); this.homeQ.copy(b.quat); b.setMass(0); b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); this.state = 'stand'; } else this.state = 'down'; g.navDirty = true; } break; }
      if (this.state === 'stand') { const R = 4.0; ps.sprite('add', P.x, gy + 0.14, P.z, R * 2, S.ring, COLS(EL.stone.color), wave ? 0.14 : 0.07, 0, 1); if (!wave) break;
        this.scanT = (this.scanT || 0) - dt; if (this.scanT > 0) break; this.scanT = 0.15; let n = 0, sx = 0, sz = 0;
        for (const o of g.enemies) { if (o.dead || o.fly || o.under || o.airborne || o.spawnT < 0.5 || Math.abs(o.pos.y - gy) > 2.2) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz); if (d < 1.2 || d > R + o.radius * 0.5) continue; const w = o.mass >= 3 ? 2 : 1; n += w; sx += (dx / d) * w; sz += (dz / d) * w; }
        const sl = Math.hypot(sx, sz); if (n < 2 || sl < n * 0.55) break;   // it wants them on one side of it, not all around
        b.setMass(D.mass); b.wake(); const J = D.mass * 4.2; b.applyImpulse((sx / sl) * J, 0, (sz / sl) * J, P.x, P.y + this.halfH * 0.9, P.z); this.state = 'fall'; this.stT = 0; g.audio.play('roll', 0.5); fx.dust(P.x, gy, P.z, 8, 0xe0c890, 1); g.navDirty = true; break; }
      if (this.state === 'fall') { this.stT += dt; if (this.stT > 0.5 && (b.sleeping || b.speed < 0.3)) { this.state = 'down'; this.stT = 0; g.navDirty = true; g.shake(0.4); fx.dust(P.x, P.y, P.z, 14, 0xe0c890, 1.4); fx.ring(P.x, P.y - 0.4, P.z, 3, EL.stone.hi, 0.4); g.audio.play('thud', 0.5); } break; }
      if (this.state === 'down') { if (g.phase === 'build') { this.state = 'rise'; this.stT = 0; b.setMass(0); b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); this.fromP = P.clone(); this.fromQ = b.quat.clone(); g.audio.play('link', 0.7); } break; }
      if (this.state === 'rise') { this.stT += dt; const u = N.Ease.cubicInOut(N.sat(this.stT / 0.9)); b.pos.lerpVectors(this.fromP, this.home, u); b.pos.y += Math.sin(Math.PI * u) * 0.8; b.quat.slerpQuaternions(this.fromQ, this.homeQ, u); b.updateRot(); if (u >= 1) { this.state = 'stand'; g.navDirty = true; fx.rune(P.x, gy, P.z, 1.6, EL.stone.color, 0.8); fx.dust(P.x, gy, P.z, 6, 0xe0c890, 0.8); } }
      break; }
  }
};
/** a 风陀螺 strikes: whatever it carries goes into the blow, and whatever clings to the struck goes onto the top */
Piece.prototype.onHitEnemy = function (o, e) {
  if (this.D.gadget !== 'top') return; const g = this.game; this.spin = Math.max(0, (this.spin || 0) - 0.035);
  if (this.carry && !o.dead) o.damage(9 * g.dmgScale, this.carry, { gauge: 1, src: this }); else for (const el of ['fire', 'water', 'volt', 'ice']) if (o.aura.g[el] > 0) { this.carry = el; this.carryT = 5; break; }
};
const FIELD_EL = { puddle: 'water', ice: 'ice', fire: 'fire', shock: 'volt' };
