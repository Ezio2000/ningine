// Player pieces — physical building blocks (stone, timber, boulder) and what the elements make of them (cores, devices, plants), plus projectiles & seeds.
// Every piece is a rigid body and a vessel at once: where it stands and what touches it is physics, what that does to it is elemental evolution.
// What a piece shows of the elements is matter, too: drips off a wet one, rime on a cold one, flames where it burns — never a light laid over it.
import * as N from 'ningine';
import * as M from '@ningine/assets';
import { Ballistic, Homing, Zone, Vessel } from '@ningine/gameplay';
const EL = M.EL;
const { THREE } = N;
const S = N.SPR, TAU = Math.PI * 2;

import { PIECES, ROSTER, K } from './kinds.js';
import { pieceDef, matOf, LEND, AIR, SEED } from './evolution.js';
/** how deep a thing must stand in a river or lava (metres, measured from its underside) before the liquid seeps into it */
const SOAK_DEPTH = 0.15;
export { PIECES, ROSTER, K, pieceDef };
/** how much of its element a piece that starts out already turned has inside (a seat that has just become a core has this much) */
const BORN = 4;
const _v = new THREE.Vector3(), _c = new THREE.Vector3();

/** what a kind looks like: the bare mesh, the parts of a core that move, how far the mesh hangs below the body's middle. One place for the world, the ghost and the card art */
export function pieceLook(ctx, D, o = {}) {
  if (D.turret) { const c = M.coreMesh(ctx, D.el, D.dev); return { mesh: c.group, core: c, yOff: -D.half[1] }; }
  if (D.plant) return { mesh: M.plantMesh(ctx, D.plant), yOff: -D.half[1] };
  if (D.seat) return { mesh: M.seatMesh(ctx), yOff: -D.half[1] };
  if (D.kind === 'block') return { mesh: M.blockMesh(ctx), yOff: 0 };
  if (D.kind === 'bastion') return { mesh: M.bastionMesh(ctx), yOff: 0 };
  if (D.kind === 'plank') { const ml = o.len ? Math.max(1.5, Math.round((o.len / K) * 2) / 2) : 4.6; return { mesh: M.plankMesh(ctx, ml), yOff: 0, lenK: o.len ? o.len / K / ml : 1 }; }
  return { mesh: M.boulderMesh(ctx, Math.round((D.radius / K) * 100) / 100, 1 + ((o.id || 0) % 3), o.carry || null), yOff: 0 };
}

export class Piece {
  constructor(game, kind, pos, yaw = 0, o = {}) {
    const D = (this.D = pieceDef(kind)); this.game = game; this.kind = kind; this.id = game.nextId++; this.alive = true; this.level = 1; this.maxHp = this.hp = D.hp; this.footR = D.footR; this.el = D.el || null;
    this.cd = 0.6; this.t = game.rng.next() * 10; this.burning = false; this.link = null; this.anchored = false; this.recoil = 0; this.spent = D.cost; this.kineticMul = 1; this.settleT = 0; this.life = o.life ?? Infinity; this.temp = !!o.temp; this.len = o.len || 0;
    const q = o.quat ? o.quat.clone() : new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    this.body = this.makeBody([pos.x, pos.y, pos.z], q); game.stage.physics.add(this.body);
    this.vessel = new Vessel(this, matOf(D)); this.carry = null; if (D.from && D.el && D.mat !== 'plant') this.vessel.fill(D.el, o.charge ?? BORN);   // one that is set down already turned
    this.mesh = new THREE.Group(); this.dress(); game.stage.root.add(this.mesh); this.sync(); this.popIn(); game.exchange.add(this);
  }
  // ── in the exchange: a piece takes what reaches it, and passes on what clings to it — as everything does, by the numbers of what it is made of ──
  get reach() { return this.footR; }
  distTo(x, y, z) { return this.game.stage.physics.pointDist(this.body, x, y, z, _n3); }
  /** what reaches it goes to its vessel — if it is more than its matter shrugs off, and that goes for rain and a river as for a shot */
  take(el, units, src, how) { if (!this.alive) return 0; const g = this.game, quiet = how === 'supply'; if (quiet) g.hush++; const got = this.vessel.take(el, units); if (quiet) g.hush--; return got; }
  /** what clings to it — and, while it is wet, the lightning inside it too: water is the way out for a charge (a 雷核 standing in a river makes the river live, and is the poorer for it) */
  offers(O, had) { const v = this.vessel; v.offers(O, had); if (v.on('volt') <= 0.15 && v.on('water') > 0.25 && v.inside('volt') > 0) O.push('volt', Math.min(v.m.pass('volt'), v.inside('volt'))); }
  lift(el, units) { const v = this.vessel, u = v.lift(el, units); return u > 0 || el !== 'volt' || !(v.on('water') > 0.25) ? u : v.draw(el, units); }
  back(el, units) { this.vessel.back(el, units); }
  /** who it touches: whatever is near enough — but the ground only while it is moving over it (what lies still on the ground keeps what clings to it; what rolls or slides smears it off). The same for every piece */
  gives(b) { return !b.terrain || (this.body.grounded && this.body.speed > 3); }
  /** a wet piece carries lightning on to the next wet thing */
  conducts(el) { return el === 'volt' && this.vessel.on('water') > 0.25 ? 1.5 : 0; }
  /** the source it is, if its matter is one (a core, a device, a grown plant, a wall): of its own element, and of nothing else */
  get source() { const m = this.vessel.m; return m.source ? this.game.sourceOf(m) : this.strikes || null; }   // (strikes: what a source threw strikes as that source — a 岩核's boulder)
  /** how much there is in it of what fire turns into fire (a beam; 0 for anything that does not burn) */
  get fuel() { return this.vessel.m.made.flora || 0; }
  /** frost clinging to it, 0..1: it slows whatever is not ice itself */
  get frost() { return this.el === 'ice' ? 0 : Math.min(1, this.vessel.on('ice') / this.vessel.m.hold('ice')); }
  /** 淬: what a thing that has become an element keeps inside besides its own */
  get temper() { return this.vessel.temper; }
  /** what it sends of its temper along with one shot: taken out of its store, so that much less is left → {el, units}, or null */
  lend() { const tp = this.vessel.temper, u = tp ? this.vessel.draw(tp, LEND) : 0; return u > 0 ? { el: tp, units: u } : null; }
  /** is it standing in the level's water (or lava)? */
  /** standing in a liquid of that kind: a hand's depth of it (0.15 m) is enough, however tall the thing is — a block in a shallow pool soaks as a seat does */
  soaksIn(kind) { if (!(this.body.wetDepth >= SOAK_DEPTH)) return false; const lq = this.game.stage.liquidAt(this.body.pos.x, this.body.pos.z); return !!lq && lq.kind === kind; }
  // ── what its vessel tells it ──
  onReact(rx, d) { this.game.product(this, rx, d); }
  /** a block that carries something stays a block; what a core throws is only ever a boulder */
  canTurn(t) { if (this.temp) return false; if (this.kind !== 'block') return true; const top = this.body.topY(), P = this.pos; for (const q of this.game.pieces) if (q !== this && q.alive && Math.abs(q.pos.x - P.x) < 1 && Math.abs(q.pos.z - P.z) < 1 && q.baseY > top - 0.4 && q.baseY < top + 0.6) return false; return true; }
  /** it becomes what its matter says — and if that is nothing this world has a piece for (ash), it is no more */
  onTurn(t) { if (pieceDef(t.to)) this.game.turn(this, t.to, 'turn'); else this.destroy(true); }
  onSpent() { const to = this.vessel.m.spent; if (pieceDef(to)) this.game.turn(this, to, 'spent'); else this.destroy(true); }
  onStep(lv, was) { this.setLevel(lv, was); }
  /** a rigid body for what it is now */
  makeBody(pos, quat) {
    const D = this.D, b = new N.Body({ shape: D.radius ? 'sphere' : 'box', radius: D.radius, half: this.len ? [this.len / 2, D.half[1], D.half[2]] : D.half, mass: D.mass, pos, quat, friction: D.radius ? 0.9 : 0.85, restitution: D.radius ? 0.25 : 0.05, buoyancy: D.buoyancy ?? (D.radius ? 0.25 : 0.3), angDamp: D.radius ? 0.25 : 0.6, rollDamp: D.radius ? 0.5 : 0, user: this });
    if (D.turret || D.seat) { b.invI = b.invI.map((v) => v * 0.22); b.angDamp = 1.6; } // cores are bottom-heavy: hard to tip, so uneven ground or a nudge won't topple them, a real blow still can
    else if (D.plant) { b.invI = b.invI.map((v) => v * 0.1); b.angDamp = 3; }
    return b;
  }
  /** the looks and the handling that go with what it is now (again whenever it becomes something else) */
  dress() {
    const D = this.D, L = pieceLook(this.game, D, this); if (this.inner) this.inner.removeFromParent();
    this.inner = L.mesh; this.core = L.core || null; this.yOff = L.yOff; this.lenK = L.lenK; this.mesh.add(this.inner); this.inner.position.y = this.yOff; this.rescale();
    if (!this.temp) this.kineticMul = D.turret || D.seat ? 0.4 : D.plant ? 0.3 : D.radius ? 1.25 : 1;   // (what a core throws keeps the force its core gave it)
    if (D.plant) { if (D.flat || D.plant === 'puff') this.ghost = true; this.pt = D.every || 0; }
    this.burstT = 0;
  }
  rescale() { const s = K * (1 + (this.D.turret ? (this.level - 1) * 0.1 : 0)); this.inner.scale.set(s * (this.lenK || 1), s, s); return s; }
  /**
   * It turns into another kind where it stands: same piece (id, what was spent on it, what it carries), new definition, looks and — if the shape
   * changed — body. What the new kind has more in hit points, it gains. Its vessel is given the new kind's material last: that may raise its
   * level at once, or turn it again (a water core frozen through is an empty seat for no time at all before it is an ice core).
   */
  become(kind) {
    const g = this.game, D0 = this.D, D = pieceDef(kind), b0 = this.body; this.D = D; this.kind = kind; this.el = D.el || null; this.footR = D.footR; this.level = 1; this.carry = null;
    this.hp = Math.min(D.hp, this.hp + Math.max(0, D.hp - this.maxHp)); this.maxHp = D.hp;
    if (D.radius !== D0.radius || D.mass !== D0.mass || (D.half && D0.half && D.half.some((v, i) => v !== D0.half[i]))) { // a different body, set down so that its foot is where the old one's was
      const b = this.makeBody([b0.pos.x, b0.pos.y + (this.halfH - (D0.radius || D0.half[1])), b0.pos.z], b0.quat); b.vel.copy(b0.vel); b.ang.copy(b0.ang); g.stage.physics.remove(b0); g.stage.physics.add(b); this.body = b; g.navDirty = true; }
    this.dress(); this.sync(); const s = this.rescale(); this.inner.scale.setScalar(s * 0.6); g.eng.tweens.to(this.inner.scale, { x: s * (this.lenK || 1), y: s, z: s }, 0.5, { ease: N.Ease.elasticOut });
    this.vessel.become(matOf(D)); return this;
  }
  /** its store has passed a step (up or down): hit points, reach and damage follow its level */
  setLevel(lv, was) {
    const g = this.game, k = Math.pow(1.3, lv - was), P = this.pos; this.level = lv; this.maxHp *= k; this.hp = lv > was ? this.hp + this.maxHp * (1 - 1 / k) : Math.min(this.hp, this.maxHp); g.tacT = 0; g.log.level(this);
    g.fx.level(this.el, P.x, P.y + 0.6, P.z, lv > was, this.baseY); if (lv > was) g.audio.play('upgrade'); else g.audio.play('hiss', 0.8, 0.6);
    const s = K * (1 + (this.D.turret ? (lv - 1) * 0.1 : 0)); this.inner.scale.setScalar(s * 0.8); g.eng.tweens.to(this.inner.scale, { x: s, y: s, z: s }, 0.5, { ease: N.Ease.elasticOut }); if (g.selected === this) g.setSelected(this);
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
  damage(n, src) { if (!this.alive) return; const g = this.game; if (this.shield > 0) { const a = Math.min(this.shield, n); this.shield -= a; n -= a; this.recoil = 0.5; g.fx.spray(this.pos.x, this.pos.y + 0.6, this.pos.z, 4, S.facet, 0xffd070, { speed: [1.5, 3.5], size: [0.14, 0.26], spin: 8 }); if (n <= 0) return; }
    this.hp -= n; this.recoil = 1; this.hpT = g.time;
    if (this.D.wall && src && src.damage && !src.dead && g.time - (this.thornT || 0) > 0.6) { this.thornT = g.time; src.damage(12 * g.hpScale, 'stone', { gauge: 1, src: this, silent: true }); g.fx.hit('stone', src.pos.x, src.pos.y + 0.7, src.pos.z, 0.7); } // 岩嶂 bites back
    if (this.hp <= 0) this.destroy(true); }
  destroy(violent = false) {
    if (!this.alive) return; this.alive = false; const g = this.game, P = this.body.pos; g.log.lose(this); g.exchange.remove(this); g.stage.physics.remove(this.body); { const r = this.body.radius + 2.5; for (const o of g.stage.physics.bodies) if (o.invMass > 0 && o.sleeping && o.pos.distanceToSquared(P) < r * r) o.wake(); } if (this.link) { g.nav.setLinkEnabled(this.link, false); this.link = null; }
    g.navDirty = true; g.fx.dust(P.x, P.y, P.z, 8, this.kind === 'plank' ? 0xc8a070 : 0xc8c4d0, 0.8);
    g.fx.p.emit({ pos: [P.x, P.y, P.z], count: 12, frame: S.shard, blend: 'alpha', life: [0.6, 1.1], speed: [2, 6], dir: [0, 1, 0], spread: 1, gravity: 18, size: [0.2, 0.5], color: this.kind === 'plank' ? 0x9a6a40 : 0xa8a8b8, spin: 9 });
    if (violent) g.audio.play('break');
    if (this.D.turret && violent) { // a shattered core gives back what it held: its element bursts out of it, for whatever is near to take
      const e = EL[this.el]; g.fx.explosion(P.x, P.y, P.z, 1.8, e.color, e.hi); g.area(P.x, P.y, P.z, 3.2, this.el, 20 * g.dmgScale, { src: this, dry: true }); g.exchange.spill(P.x, P.y, P.z, 3.2, this.el, Math.min(4, this.vessel.draw(this.el, 4)), this); }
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
    this.vessel.update(dt); if (!this.alive) return;   // (it may have burnt through just now)
    if (this.D !== D) return;                          // …or become something else: the new thing starts next frame
    if (this.fuel) this.updateBurn(dt);
    this.tread();
    if (D.radius) { const w = this.vessel.wears; if (w !== this.carry) this.wear(w); if (D.gem && !w && this.t > 1) { this.destroy(false); return; } }   // a crystal with nothing left in it crumbles
    this.shed(dt);
    if (this.burstT > 0) this.burstT -= dt;
    if (D.plant) return this.updatePlant(dt);
    if (D.turret) this.updateTurret(dt);
  }
  /**
   * Something that moves comes onto a patch of ground it was not on: the two touch now, without waiting for the exchange's next round (which is too
   * slow for a boulder rolling through a fire) — each passes the other what it would pass then, and is out what was taken.
   */
  tread() {
    const b = this.body; if (!(b.speed > 1)) return; const g = this.game, f = g.ground.at(b.pos.x, b.pos.z, b.pos.y - this.halfH + 0.3); if (f === this.trod) return; this.trod = f;
    if (f) { g.exchange.touch(f, this); g.exchange.touch(this, g.ground); }
  }
  /** what clings to a piece shows as that matter coming off it: drips, rime, licks of flame, sparks, leaves */
  shed(dt) {
    const g = this.game, o = this.vessel.out, b = this.body, rng = g.fx.rng; let any = false;   // (a look only: it draws nothing from the battle's own random numbers) for (const el in o) if (o[el] > 0.2) { any = true; break; } if (!any) return;
    const hx = b.half ? b.half[0] : b.radius, hy = this.halfH, hz = b.half ? b.half[2] : b.radius, top = b.pos.y + hy + (this.D.turret ? 1.4 : 0);
    for (const el in o) { const v = o[el]; if (!(v > 0.2) || el === this.el || (el === 'fire' && this.fuel) || !rng.chance(dt * (2 + 5 * Math.min(1, v)))) continue; const x = b.pos.x + rng.range(-hx, hx), z = b.pos.z + rng.range(-hz, hz), y = rng.range(b.pos.y - hy * 0.2, top);
      if (el === 'water') g.fx.p.emit({ pos: [x, y, z], count: 1, frame: S.drop, blend: 'alpha', life: [0.4, 0.6], vel: [0, -0.5, 0], gravity: 9, size: [0.1, 0.18], stretch: 0.06, color: 0x7cc4ff });
      else if (el === 'ice') g.fx.p.emit({ pos: [x, y, z], count: 1, frame: rng.chance(0.5) ? S.flake : S.crystal, blend: 'alpha', life: [0.7, 1.2], vel: [0, -0.3, 0], gravity: 0.6, size: [0.12, 0.24], color: 0xeaffff, spin: 2, fadeIn: 0.2 });
      else if (el === 'fire') { g.fx.flame({ pos: [x, y, z], count: 1, life: [0.3, 0.6], speed: [0.4, 1.4], dir: [0, 1, 0], spread: 0.3, size: [0.3, 0.6], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); if (b.speed > 2 && rng.chance(0.3)) g.fx.smoke(x, y, z, 1, 0.6, 0x2a2428); }
      else if (el === 'volt') g.fx.forks(x, y, z, 1, 0xb088ff, 0.6, 0.1);
      else if (el === 'flora') g.fx.p.emit({ pos: [x, y, z], count: 1, frame: S.leaf, blend: 'alpha', life: [0.7, 1.2], speed: [0.3, 1], gravity: 2, size: [0.12, 0.2], color: 0x96d838, spin: 5 });
      else if (el === 'wind') g.fx.p.emit({ pos: [x, y, z], count: 1, frame: S.gust, blend: 'alpha', life: [0.4, 0.6], speed: [1, 2.5], size: [0.4, 0.7], color: 0xd8fff0, alpha: 0.6, fadeIn: 0.2 });
      else if (el === 'stone') g.fx.p.emit({ pos: [x, y, z], count: 1, frame: S.chunk, blend: 'alpha', life: [0.5, 0.8], vel: [0, 0.6, 0], gravity: 9, size: [0.08, 0.16], color: 0xd8b070, spin: 6 }); }
  }
  /** what clings to a boulder has changed: it shows */
  wear(el) { this.carry = el; this.dress(); }
  /** something that carries an element strikes an enemy (called by the enemy it hit): a unit of it is knocked loose, for whoever stands there and the ground under them */
  onHitEnemy(e, energy) {
    const el = this.carry; if (!el || this.burstT > 0) return; this.burstT = 0.7; const g = this.game, P = this.body.pos, r = 1.6 + this.D.radius;
    g.fx.hit(el, P.x, P.y, P.z, 1.4); g.fx.kick(P.x, e.pos.y, P.z, r * 1.1);
    g.area(P.x, e.pos.y + 0.4, P.z, r, el, (10 + Math.min(20, energy)) * g.dmgScale, { src: this, air: true, dry: true });
    g.exchange.spill(P.x, e.pos.y + 0.4, P.z, r, el, this.vessel.lift(el, 1), this);
  }
  /** timber: the flame on it is its vessel's affair; here is what shows of it — and how much of the beam is left */
  updateBurn(dt) {
    const g = this.game, b = this.body, R = b.R, hx = b.half[0], v = this.vessel, lit = v.on('fire') > 0.05, left = v.inside('flora') / this.fuel;
    if (lit !== this.burning) { this.burning = lit; if (lit) g.audio.play('ignite'); else g.fx.smoke(b.pos.x, b.pos.y + 0.3, b.pos.z, 4, 0.9, 0x4a4448); }
    if (left < 1) { const hp = this.maxHp * Math.max(0.03, left); if (hp < this.hp) { this.hp = hp; this.hpT = g.time; } }
    if (lit && g.rng.chance(dt * 26)) { const t = g.rng.range(-hx, hx); if (g.rng.chance(0.1)) g.fx.smoke(b.pos.x + R[0] * t, b.pos.y + 0.8, b.pos.z + R[6] * t, 1, 0.8, 0x2a2428); g.fx.p.emit({ pos: [b.pos.x + R[0] * t, b.pos.y + R[3] * t + 0.2, b.pos.z + R[6] * t], count: 1, frame: S.flame, life: [0.4, 0.8], speed: [0.6, 2], dir: [0, 1, 0], spread: 0.3, size: [0.5, 1], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -3 }); }
  }
  // ── turret behaviour ──
  updateTurret(dt) {
    const g = this.game, b = this.body, c = this.core, e = EL[this.el];
    // toppled cores shatter
    if (b.R[4] < 0.55 && !b.sleeping) { this.tipT = (this.tipT || 0) + dt; if (this.tipT > 0.5) { this.destroy(true); return; } } else if (b.R[4] < 0.55) { this.destroy(true); return; } else this.tipT = 0;
    const charge = N.sat(1 - this.cd / this.D.cd);
    c.crystal.position.y = (this.D.dev === 'lantern' ? 1.98 : this.D.dev === 'pylon' ? 2.34 : 2.25) + Math.sin(this.t * 2.2) * 0.08 + this.recoil * 0.25; c.crystal.rotation.y += dt * (1 + charge * 3); const sc = (1 + charge * 0.15 - this.recoil * 0.25) * (this.D.dev ? 0.62 : 1); c.crystal.scale.setScalar(sc);
    c.rings[0].rotation.y += dt * 1.6; c.rings[0].rotation.x = 0.5 + Math.sin(this.t) * 0.3; c.rings[1].rotation.y -= dt * 1.1; c.rings[1].rotation.z = 0.6 + Math.cos(this.t * 0.8) * 0.3; c.rings[0].position.y = c.rings[1].position.y = c.crystal.position.y;
    c.head.scale.y = 1 - this.recoil * 0.12; if (this.el === 'wind' && !this.D.dev) c.head.rotation.y += dt * (2 + charge * 6);
    if (g.rng.chance(dt * 2.5)) g.fx.p.emit({ pos: [b.pos.x, b.pos.y + 1.5, b.pos.z], count: 1, frame: S.dot, blend: 'alpha', life: [0.6, 1.2], speed: [0.3, 0.9], dir: [0, 1, 0], spread: 0.6, radius: 0.5, size: [0.06, 0.12], color: e.hi });
    // 淬: the outer ring takes the colour of what it keeps besides its own, and bits of that circle the crystal
    const tp = this.temper; if (tp !== this._tp) { this._tp = tp; M.temperCore(g, c, this.el, tp); if (tp) { g.fx.gather(b.pos.x, b.pos.y + 0.4, b.pos.z, 1.6, 10, g.fx.bit(tp), EL[tp].color, { lit: tp === 'fire' || tp === 'volt', lift: 1.8 }); g.audio.play('link', 1.2, 0.6); } if (g.selected === this) g.setSelected(this); }
    if (tp && g.rng.chance(dt * 5)) { const a = this.t * 2.4, y = c.crystal.position.y * K + b.pos.y - this.D.half[1]; g.fx.p.emit({ pos: [b.pos.x + Math.cos(a) * 0.75, y, b.pos.z + Math.sin(a) * 0.75], count: 1, frame: g.fx.bit(tp), blend: tp === 'fire' || tp === 'volt' ? 'add' : 'alpha', life: [0.4, 0.7], vel: [-Math.sin(a) * 1.6, 0.4, Math.cos(a) * 1.6], size: [0.14, 0.26], color: EL[tp].color, spin: 4 }); }
    if (this.boost > 0) { this.boost -= dt; if (g.rng.chance(dt * 14)) g.fx.sparks(b.pos.x, b.pos.y + 1.4, b.pos.z, 2, 0xe8d8ff, 4, 2); }
    const pace = dt * (this.boost > 0 ? 2.2 : 1) * (1 + 0.12 * (this.reso || 0)) * (this.rateK ?? 1) * (1 - 0.6 * this.frost);   // frost on it slows it by up to six tenths
    this.cd -= pace; if (this.D.dev) return this.updateDevice(dt);
    this.fire();
  }
  /** a core's shot, when it is due and there is someone in reach */
  fire() {
    const g = this.game, b = this.body, e = EL[this.el];
    if (this.cd > 0 || g.phase !== 'wave') return;
    const R = this.range, muzzle = _c.set(b.pos.x, b.pos.y + 1.6 * K, b.pos.z);
    const tgt = g.pickTarget(b.pos.x, b.pos.z, R, this.el, this.baseY); if (!tgt) return;
    this.cd = this.D.cd / (1 + (this.level - 1) * 0.12); this.recoil = 1; g.audio.play('shot_' + this.el, 0.9 + g.rng.next() * 0.2);
    const P = tgt.pos, dmg = this.dmg, source = this.source, lent = this.lend();   // (what it shoots it makes, being a source of it; the temper that goes along is out of its store)
    switch (this.el) {
      case 'fire': g.projectiles.push(new Lob(g, muzzle, tgt, { el: 'fire', dmg, radius: 2.3, src: this, source, lent, color: e.color, hi: e.hi, speed: 13, size: 0.55 })); g.fx.embers(muzzle.x, muzzle.y, muzzle.z, 5, e.hi, 3); g.fx.flame({ pos: [muzzle.x, muzzle.y, muzzle.z], count: 4, life: [0.25, 0.45], speed: [0.5, 2], dir: [0, 1, 0], spread: 0.8, size: [0.4, 0.7], grow: 0.3, color: e.hi, colorEnd: e.dark }); break;
      case 'flora': g.projectiles.push(new Lob(g, muzzle, tgt, { el: 'flora', dmg, radius: 2.1, src: this, source, lent, color: e.color, hi: e.hi, speed: 12, size: 0.4, spore: true })); g.fx.p.emit({ pos: [muzzle.x, muzzle.y, muzzle.z], count: 4, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.4, 0.7], speed: [1, 3], dir: [0, 1, 0], spread: 0.9, gravity: 4, size: [0.14, 0.24], color: e.color, spin: 7 }); break;
      case 'water': g.projectiles.push(new Bolt(g, muzzle, tgt, { el: 'water', dmg, src: this, source, lent, color: e.color, hi: e.hi, speed: 20, splash: 1.5, puddle: true })); g.fx.p.emit({ pos: [muzzle.x, muzzle.y, muzzle.z], count: 1, frame: S.crown, blend: 'alpha', life: [0.22, 0.22], size: [0.3, 0.3], grow: 3, color: e.hi, sEase: 1, fadeOut: 0.6 }); g.fx.drops(muzzle.x, muzzle.y, muzzle.z, 3, 0.5); break;
      case 'volt': { // chain lightning — jumps further through wet targets
        let from = [muzzle.x, muzzle.y + 0.6, muzzle.z], cur = tgt, hit = new Set(), jumps = 2 + this.level;
        for (let i = 0; i < jumps && cur; i++) { hit.add(cur); cur.center(_v); g.ribbons.bolt(from, [_v.x, _v.y, _v.z], { width: 0.24 - i * 0.03, color: e.color, life: 0.2, jag: 0.55, forks: i === 0 ? 2 : 1 }); g.ribbons.bolt(from, [_v.x, _v.y, _v.z], { width: 0.08, color: 0xffffff, life: 0.12, jag: 0.3, forks: 0 }); g.fx.hit('volt', _v.x, _v.y, _v.z, 0.9); if (i === 0) g.fx.sparks(from[0], from[1], from[2], 5, e.hi, 5, 4); g.emit(this, _v.x, _v.y, _v.z, 1.8, 'volt'); cur.damage(dmg * Math.pow(0.82, i), 'volt', { gauge: 1, src: this, lent: i === 0 ? lent : null, dx: _v.x - from[0], dz: _v.z - from[2] }); from = [_v.x, _v.y, _v.z];
          let best = null, bd = 1e9; for (const o of g.enemies) { if (o.dead || hit.has(o)) continue; const d = Math.hypot(o.pos.x - cur.pos.x, o.pos.z - cur.pos.z), reach = o.wet || cur.wet || o.quick ? 6.5 : 3.8; if (d < reach && d < bd) { bd = d; best = o; } } cur = best; }
        break; }
      case 'ice': { // frost nova around the core
        const gy = b.pos.y - this.D.half[1], fx = g.fx; fx.spikes(b.pos.x, gy, b.pos.z, R * 0.42, 7, e.color, { h: 1.2, colorEnd: 0x58b8f0, life: 0.7 }); fx.spikes(b.pos.x, gy, b.pos.z, R * 0.8, 12, e.color, { h: 0.9, colorEnd: 0x58b8f0, delay: 0.1, life: 0.7 });
        fx.decal(S.frost, b.pos.x, gy, b.pos.z, R * 1.7, 0xe4f6ff, 1.5, { alpha: 0.5, grow: 1.2 }); fx.m({ pos: [b.pos.x, gy + 0.4, b.pos.z], count: 20, frame: [S.flake, S.star], life: [0.5, 0.9], speed: [R * 0.9, R * 1.7], ringOut: 0.1, drag: 2.2, size: [0.18, 0.4], color: e.hi, spin: 4 }); fx.m({ pos: [b.pos.x, gy + 0.3, b.pos.z], count: 8, frame: S.puff, life: [0.7, 1.1], speed: [R * 0.5, R * 1.1], ringOut: 0.05, drag: 2, size: [0.7, 1.1], grow: 1.7, color: 0xcfeaf6, alpha: 0.28 });
        g.area(b.pos.x, gy, b.pos.z, R, 'ice', dmg, { gauge: 1, src: this, lent, flat: true }); break; }
      case 'wind': { g.projectiles.push(new Vortex(g, P.x, P.y, P.z, { dmg, src: this, source, lent, radius: 4.2 + this.level * 0.4 })); const dx = P.x - muzzle.x, dy = P.y + 1 - muzzle.y, dz = P.z - muzzle.z; g.fx.m({ pos: [muzzle.x, muzzle.y, muzzle.z], count: 12, frame: S.streak, radius: 0.3, life: [0.22, 0.32], vel: [dx / 0.3, dy / 0.3, dz / 0.3], speed: [0, 2], size: [0.12, 0.22], stretch: 0.12, color: e.hi, alpha: 0.8 }); break; }
      case 'stone': { // hurls a real rigid boulder
        const pc = new Piece(g, 'boulder', { x: muzzle.x, y: muzzle.y + 0.9, z: muzzle.z }, 0, { life: 7, temp: true }); pc.by = this; pc.strikes = source; pc.el = 'stone'; pc.kineticMul = 1.1 + this.level * 0.25; pc.body.mass = 4; g.pieces.push(pc); if (lent) pc.vessel.take(lent.el, lent.units);   // what it throws carries its temper — as much of it as went out of the store
        const d = Math.hypot(P.x - muzzle.x, P.z - muzzle.z), tt = N.clamp(d / 13, 0.45, 1.1), lead = tgt.moveSpeed * tt * 0.8, tx = P.x + Math.sin(tgt.yaw) * lead, tz = P.z + Math.cos(tgt.yaw) * lead;
        pc.body.vel.set((tx - muzzle.x) / tt, (P.y + 0.6 - muzzle.y - 0.9) / tt + 0.5 * 24 * tt, (tz - muzzle.z) / tt); pc.body.ang.set(g.rng.range(-4, 4), 0, g.rng.range(-4, 4)); pc.body.wake();
        g.fx.dust(muzzle.x, muzzle.y, muzzle.z, 4, 0xe0c890, 0.6); g.fx.spray(muzzle.x, muzzle.y + 0.6, muzzle.z, 5, S.chunk, 0xc8a868, { speed: [1.5, 3.5], size: [0.1, 0.22] }); break; }
    }
  }
}
const _n3 = [0, 0, 0];
// ── element devices ──
Piece.prototype.updatePlant = function (dt) {
  const g = this.game, b = this.body, D = this.D, P = b.pos, gy = this.baseY, t = this.t, wave = g.phase === 'wave', fx = g.fx, k = D.plant;
  if (!D.flat && b.R[4] < 0.5) { this.destroy(true); return; }
  this.inner.rotation.z = Math.sin(t * 1.7 + this.id) * 0.06 + this.recoil * 0.2; this.inner.rotation.x = Math.cos(t * 1.3 + this.id) * 0.04; this.pulse = Math.max(0, (this.pulse || 0) - dt * 3);
  const s = K * (1 + this.pulse * 0.22); if (this.inner.scale.x > 0.5 * K) this.inner.scale.set(s, K * (1 - this.pulse * 0.12), s);
  if (k === 'bud') return;   // a bud only waits
  const near = (r) => { const out = []; for (const e of g.enemies) if (!e.dead && !e.fly && e.spawnT > 0.3 && Math.hypot(e.pos.x - P.x, e.pos.z - P.z) < r + e.radius && Math.abs(e.pos.y - gy) < 2.6) out.push(e); return out; };
  if (k === 'honey') {
    if (!wave) return; this.pt -= dt; if (this.pt > 0) return; this.pt = D.every; this.pulse = 1; g.addMana(D.give, P.x, P.y + 1.4, P.z, 'honey'); g.audio.play('coin', 1.2);
    fx.spray(P.x, P.y + 0.8, P.z, 6, S.drop, 0xffd060, { speed: [1, 3], gravity: 5, size: [0.1, 0.18], stretch: 0.05, spin: 0 }); return;
  }
  if (k === 'puff') {
    if (g.rng.chance(dt * 1.5)) fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 1, frame: S.dot, blend: 'alpha', life: [1, 1.8], speed: [0.2, 0.6], dir: [0.4, 1, 0], spread: 0.6, size: [0.06, 0.1], color: 0xffffff });
    if (!wave || !near(D.reach).length) return; const R = 4.4;
    fx.kick(P.x, gy, P.z, R, 0xe4f0e4); fx.whirl(P.x, gy, P.z, R * 0.8, 16, 0xe8fff4, { speed: 12, h: 2.4, rise: 4 }); fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 26, frame: S.dot, blend: 'alpha', life: [0.8, 1.6], speed: [3, 9], dir: [0, 0.5, 0], spread: 1, drag: 2, size: [0.08, 0.16], color: 0xffffff }); g.audio.play('gust'); g.audio.play('whoosh', 1.4);
    g.area(P.x, gy + 0.5, P.z, R, 'wind', D.dmg * g.dmgScale, { gauge: 1, src: this, air: true }); g.stage.physics.explode(P.x, gy - 0.3, P.z, R, 5, 0.7);
    for (const e of g.enemies) { if (e.dead || e.T.boss) continue; const dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz); if (d < R + e.radius && Math.abs(e.pos.y - gy) < 4) { e.knock((dx / (d || 1)) * 10, 6, (dz / (d || 1)) * 10); e.stun(1.5); } }
    g.log.lose(this, 'used'); this.destroy(false); return;
  }
  if (k !== 'thorn') {
    if (g.rng.chance(dt * 5)) fx.p.emit(k === 'ember' ? { pos: [P.x, P.y + 0.9, P.z], count: 1, frame: S.flame, life: [0.4, 0.7], speed: [0.5, 1.4], dir: [0, 1, 0], spread: 0.3, size: [0.25, 0.45], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -2 } : { pos: [P.x, P.y + 0.5, P.z], count: 1, frame: S.wisp, blend: 'alpha', life: [0.8, 1.4], speed: [0.2, 0.6], dir: [0, 0.3, 0], spread: 1, radius: D.reach * 0.6, size: [0.4, 0.8], grow: 1.2, color: 0xd8f4ff, alpha: 0.45, fadeIn: 0.2, fadeOut: 0.5 }); }
  if (!wave) return; this.pt -= dt; if (this.pt > 0) return; this.pt = D.every; const hit = near(D.reach); if (!hit.length) return; this.pulse = 0.6;
  for (const o of hit) { o.damage(D.dmg * g.dmgScale, k === 'thorn' ? 'phys' : this.el, { gauge: 1, src: this, silent: k === 'thorn' }); if (k === 'thorn') { this.source.give(o, 'flora', 0.5, this); o.hinder(0.7, 0.8); if (g.rng.chance(0.5)) fx.spray(o.pos.x, o.pos.y + 0.3, o.pos.z, 2, S.leaf, 0x7ab838, { speed: [1, 2.5], gravity: 5, size: [0.1, 0.18] }); } else if (k === 'rime') { o.hinder(0.6, 1.1); } }
  if (k !== 'thorn') fx.hit(this.el, P.x, P.y + 0.6, P.z, 0.7); else if (D.wear) { this.hp -= D.wear; this.hpT = g.time; if (this.hp <= 0) { g.log.lose(this, 'used'); this.destroy(false); } }
};
Piece.prototype.updateDevice = function (dt) {
  const g = this.game, b = this.body, D = this.D, e = EL[this.el], R = this.range, P = b.pos, gy = this.baseY, fx = g.fx, rng = g.rng, wave = g.phase === 'wave', c = this.core, lvK = 1 + (this.level - 1) * 0.15, source = this.source;
  /** what it does this beat carries its temper along: out of its store, over the field it works on */
  const temper = (x, y, z, r) => { const l = this.lend(); if (l) g.exchange.spill(x, y, z, r, l.el, l.units, this); };
  const inField = (o, r) => !o.dead && o.spawnT > 0.3 && Math.hypot(o.pos.x - P.x, o.pos.z - P.z) < r + o.radius && Math.abs(o.pos.y - gy) < 4.5;
  const aimAt = (tgt) => { if (tgt) this.aim = N.dampAngle(this.aim ?? 0, Math.atan2(tgt.pos.x - P.x, tgt.pos.z - P.z), 7, dt); c.head.rotation.y = this.aim ?? 0; };
  switch (D.dev) {
    case 'fountain': { // 泉眼: everything inside stays wet (and a little slow); puts fires out
      if (rng.chance(dt * 30)) { const a = rng.next() * TAU, v = rng.range(1.6, 2.8); fx.p.emit({ pos: [P.x + Math.cos(a) * 0.4, P.y + 1.55, P.z + Math.sin(a) * 0.4], count: 1, frame: S.drop, blend: 'alpha', life: [0.55, 0.8], vel: [Math.cos(a) * v, 4.6, Math.sin(a) * v], gravity: 13, size: [0.12, 0.22], color: 0x58b4ff, stretch: 0.06 }); }
      if (rng.chance(dt * 14)) { const a = rng.next() * TAU, r = R * Math.sqrt(rng.next()), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, y = g.stage.yAt(x, z); if (y > -1e8 && Math.abs(y - gy) < 2) fx.m({ pos: [x, y + 0.5, z], count: 1, frame: S.crown, life: [0.25, 0.25], size: [0.16, 0.16], grow: 3, color: 0xbfe2ff, alpha: 0.8, sEase: 1, fadeOut: 0.6 }); }   // its spray comes down all over the ground it keeps wet
      if (this.cd > 0) return; this.cd = D.cd; let any = false;
      for (const o of g.enemies) if (inField(o, R)) { any = true; source.give(o, 'water', 1, this); o.hinder(0.85, 1.3, true); if (wave) o.damage(this.dmg, 'water', { gauge: 0, src: this, silent: true }); if (rng.chance(0.5)) fx.splash(o.pos.x, o.pos.y + 0.1, o.pos.z, 0.5); }
      g.emit(this, P.x, gy + 0.4, P.z, R, 'water'); source.release(P.x, gy, P.z, R * 0.95, 'water', 1, this, ONLY_GROUND); /* it keeps the ground around it wet */ if (any) { temper(P.x, gy + 0.4, P.z, R); fx.drops(P.x, P.y + 1.5, P.z, 6, 1.1); } break; }
    case 'lantern': { // 霜灯: a pool of cold that chills and slows
      if (rng.chance(dt * 22)) { const a = rng.next() * TAU, r = R * Math.sqrt(rng.next()); fx.p.emit({ pos: [P.x + Math.cos(a) * r, gy + rng.range(1.5, 3), P.z + Math.sin(a) * r], count: 1, frame: S.flake, life: [1, 1.6], vel: [0.3, -1.4, 0.2], size: [0.12, 0.24], color: 0xffffff, spin: 2, fadeIn: 0.2 }); }
      if (rng.chance(dt * 3)) { const a = rng.next() * TAU, r = R * Math.sqrt(rng.next()), x = P.x + Math.cos(a) * r, z = P.z + Math.sin(a) * r, y = g.stage.yAt(x, z); if (y > -1e8 && Math.abs(y - gy) < 2) fx.decal(S.frost, x, y + 0.4, z, rng.range(0.9, 1.6), 0xeaf8ff, 2.2, { alpha: 0.55, grow: 1.2, fadeIn: 0.3 }); }   // rime keeps forming on the ground it chills
      if (this.cd > 0) return; this.cd = D.cd; let any = false;
      for (const o of g.enemies) if (inField(o, R)) { any = true; source.give(o, 'ice', 1, this); o.hinder(0.68 / Math.sqrt(lvK), 1.4, true); if (wave) o.damage(this.dmg, 'ice', { gauge: 0, src: this, silent: true }); }
      g.emit(this, P.x, gy + 0.4, P.z, R, 'ice'); if (any) temper(P.x, gy + 0.4, P.z, R); if (any) fx.m({ pos: [P.x, gy + 0.3, P.z], count: 5, frame: S.puff, radius: R * 0.7, flatSpawn: true, life: [0.9, 1.4], speed: [0.1, 0.5], size: [0.8, 1.3], grow: 1.5, color: 0xcfeaf6, alpha: 0.26 }); break; }
    case 'jet': { // 喷焰口: a sustained cone of flame
      const tgt = wave ? g.pickTarget(P.x, P.z, R, 'fire', gy) : null; aimAt(tgt); if (!tgt) return;
      const sx = Math.sin(this.aim), sz = Math.cos(this.aim), mx = P.x + sx * 1.1, my = P.y + 1.0, mz = P.z + sz * 1.1, vy = (tgt.pos.y + 0.7 - my) * 1.6;
      if (rng.chance(dt * 70)) fx.flame({ pos: [mx, my, mz], count: 2, life: [0.3, 0.5], vel: [sx * R * 2.3, vy + 0.4, sz * R * 2.3], speed: [0, 1.6], drag: 1.4, size: [0.3, 0.55], grow: 2.8, color: e.hi, colorEnd: 0xb02000 });
      if (rng.chance(dt * 16)) fx.embers(mx + sx * R * 0.5, my, mz + sz * R * 0.5, 1, 0xffc060, 3); if (rng.chance(dt * 5)) fx.smoke(mx + sx * R * 0.8, my + 0.4, mz + sz * R * 0.8, 1, 0.8, 0x2a2428);
      if (this.cd > 0) return; this.cd = D.cd; this.recoil = 0.3; if (rng.chance(0.25)) g.audio.play('ignite', 1.3, 0.5);
      for (const o of g.enemies) { if (!inField(o, R)) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if ((dx * sx + dz * sz) / d > 0.76 || d < 1.4) o.damage(this.dmg, 'fire', { gauge: 1, src: this, silent: true, dx: sx, dz: sz }); }
      this.puff = ((this.puff || 0) + 1) % 4; g.emit(this, P.x + sx * R * 0.6, tgt.pos.y + 0.5, P.z + sz * R * 0.6, 1.7, 'fire', this.puff ? 0.5 : 1); if (!this.puff) temper(P.x + sx * R * 0.6, tgt.pos.y + 0.5, P.z + sz * R * 0.6, 1.7); break; }   // every fourth lick is enough to set turf alight
    case 'bellows': { // 风箱: a gust that throws enemies and loose bodies back — aim it at an edge
      const tgt = wave ? g.pickTarget(P.x, P.z, R, 'wind', gy) : null; aimAt(tgt);
      if (!tgt || this.cd > 0) return; this.cd = D.cd / lvK; this.recoil = 1; g.audio.play('gust', 1.1);
      const sx = Math.sin(this.aim), sz = Math.cos(this.aim), mx = P.x + sx * 1.1, my = P.y + 1.1, mz = P.z + sz * 1.1;
      fx.m({ pos: [mx, my, mz], count: 16, frame: S.streak, radius: 0.5, life: [0.3, 0.5], vel: [sx * R * 2.6, 0.4, sz * R * 2.6], speed: [0, 3], drag: 1.2, size: [0.14, 0.26], stretch: 0.2, color: 0xe8fff4, alpha: 0.85 });
      fx.p.emit({ pos: [mx, my, mz], count: 5, frame: S.arc, blend: 'alpha', radius: 0.4, life: [0.35, 0.5], vel: [sx * R * 2, 0.2, sz * R * 2], drag: 1, size: [0.6, 1], grow: 2.2, color: 0xb8ffe4, spin: 5, fadeOut: 0.6 }); fx.dust(mx, gy, mz, 5, 0xd8e8d8, 0.7);
      for (const o of g.enemies) { if (!inField(o, R)) continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if ((dx * sx + dz * sz) / d < 0.7 && d > 1.4) continue; const k = (1.15 - 0.5 * d / R) * lvK; o.damage(this.dmg, 'wind', { gauge: 1, src: this, dx: sx, dz: sz }); o.knock(sx * 11 * k, 3.4, sz * 11 * k); }
      temper(P.x + sx * R * 0.5, gy + 0.6, P.z + sz * R * 0.5, R * 0.5);
      for (const q of g.stage.physics.bodies) { if (q.invMass === 0 || q === b) continue; const dx = q.pos.x - P.x, dz = q.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if (d > R || Math.abs(q.pos.y - P.y) > 3 || (dx * sx + dz * sz) / d < 0.7) continue; if (q.user && q.user.D && q.user.D.turret) continue; q.wake(); const k = 9 / Math.max(1, q.mass * 0.4); q.vel.x += sx * k; q.vel.z += sz * k; q.vel.y += 1.6; }
      break; }
    case 'pylon': { // 雷桩: two of them within reach string a live wire between them
      const fire = this.cd <= 0; if (fire) this.cd = D.cd; this.arcT = (this.arcT || 0) - dt; const draw = this.arcT <= 0; if (draw) this.arcT = 0.09; let linked = false; const ty = 2.2 * K - D.half[1], top = [P.x, P.y + ty, P.z];
      for (const o of g.pieces) { if (o === this || !o.alive || o.D.dev !== 'pylon') continue; const dx = o.pos.x - P.x, dz = o.pos.z - P.z, d = Math.hypot(dx, dz); if (d > Math.max(R, o.range) || d < 0.6 || Math.abs(o.pos.y - P.y) > 6) continue; linked = true; if (o.id < this.id) continue; // each pair is run by its older rod
        const ot = [o.pos.x, o.pos.y + ty, o.pos.z]; if (draw) g.ribbons.bolt(top, ot, { width: wave ? 0.16 : 0.07, color: e.color, life: 0.12, jag: 0.26, forks: 0 });   // the wire itself: a thread when idle, live when there is something to strike
        if (!fire || !wave) continue; const dm = (this.dmg + o.dmg) / 2;
        for (const en of g.enemies) { if (en.dead || en.spawnT < 0.3) continue; const t = N.sat(((en.pos.x - P.x) * dx + (en.pos.z - P.z) * dz) / (d * d)), wy = N.lerp(P.y, o.pos.y, t) - D.half[1]; if (Math.hypot(en.pos.x - (P.x + dx * t), en.pos.z - (P.z + dz * t)) > 0.95 + en.radius || Math.abs(en.pos.y - wy) > 3.2) continue;
          en.damage(dm, 'volt', { gauge: 1, src: this }); en.center(_v); fx.forks(_v.x, _v.y, _v.z, 2, 0xb088ff, 0.9, 0.5); g.ribbons.bolt([P.x + dx * t, wy + ty + D.half[1], P.z + dz * t], [_v.x, _v.y, _v.z], { width: 0.14, color: e.hi, life: 0.12, jag: 0.3, forks: 0 }); } }
      this.linked = linked; if (rng.chance(dt * (linked ? 6 : 2))) fx.sparks(P.x, P.y + ty, P.z, 2, e.hi, 4, 2);
      if (!linked && fire && wave) { const tgt = g.pickTarget(P.x, P.z, 2.8, 'volt', gy); if (tgt) { tgt.center(_v); g.ribbons.bolt(top, [_v.x, _v.y, _v.z], { width: 0.16, color: e.color, life: 0.16, jag: 0.4, forks: 0 }); tgt.damage(this.dmg * 0.5, 'volt', { gauge: 1, src: this }); fx.hit('volt', _v.x, _v.y, _v.z, 0.6); } }
      break; }
    case 'pod': { // 孢囊: lobs seed-mines that wait for fire or lightning (or simply ripen and burst)
      if (rng.chance(dt * 3)) fx.p.emit({ pos: [P.x, P.y + 1.6, P.z], count: 1, frame: S.dot, radius: 0.6, life: [0.8, 1.4], speed: [0.2, 0.6], gravity: -0.5, size: [0.05, 0.1], color: 0xf4ff9a, fadeIn: 0.2 });
      if (this.cd > 0 || !wave) return; let mine = 0; for (const s of g.seeds) if (!s.dead && s.owner === this) mine++; if (mine >= 1 + this.level || g.seeds.length >= 16) { this.cd = 0.5; return; }
      const tgt = g.pickTarget(P.x, P.z, R, 'flora', gy); if (!tgt) { this.cd = 0.5; return; } this.cd = D.cd / lvK; this.recoil = 1; g.audio.play('puff', 0.8);
      const lead = tgt.moveSpeed * 0.9, tx = tgt.pos.x + Math.sin(tgt.yaw) * lead, tz = tgt.pos.z + Math.cos(tgt.yaw) * lead, d = Math.hypot(tx - P.x, tz - P.z), tt = N.clamp(d / 8, 0.5, 1), s = new Seed(g, P.x, P.y + 1.3, P.z, source.make('flora', 1)); s.owner = this;
      s.body.vel.set((tx - P.x) / tt, (tgt.pos.y - P.y - 1.9) / tt + 12 * tt, (tz - P.z) / tt); g.seeds.push(s);
      fx.p.emit({ pos: [P.x, P.y + 1.7, P.z], count: 6, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.5, 0.9], speed: [1, 3], dir: [0, 1, 0], spread: 0.8, gravity: 5, size: [0.14, 0.26], color: e.color, spin: 7 }); break; }
  }
};

// ── projectiles ──
class Lob extends Ballistic { // ballistic arc with trail; explodes on arrival
  constructor(g, from, tgt, o) { super(from, tgt, o); this.g = g; this.o = o; this.trail = g.ribbons.trail({ width: o.size * 0.6, color: o.color, length: 9, alpha: 0.7 }); }
  update(dt) {
    const g = this.g, o = this.o, u = this.step(dt); this.trail.push(this.p.x, this.p.y, this.p.z);
    if (o.spore) g.particles.sprite('alpha', this.p.x, this.p.y, this.p.z, o.size * 1.5, S.dot, COLS(o.color), 1); else g.particles.sprite('add', this.p.x, this.p.y, this.p.z, o.size * 1.1, S.dot, COLS(o.hi), 1);
    if (o.el === 'fire') { if (g.rng.chance(dt * 55)) g.fx.flame({ pos: [this.p.x, this.p.y, this.p.z], count: 1, life: [0.25, 0.5], speed: [0, 0.6], size: [0.35, 0.6], grow: 0.2, color: o.hi, colorEnd: o.color }); if (g.rng.chance(dt * 22)) g.fx.p.emit({ pos: [this.p.x, this.p.y, this.p.z], count: 1, frame: S.spark, life: [0.4, 0.8], speed: [0.3, 1.4], gravity: 6, size: [0.12, 0.26], color: 0xffd070, colorEnd: 0xff3010, spin: 3 }); g.particles.sprite('add', this.p.x, this.p.y, this.p.z, o.size * 1.8, S.flame, COLS(o.color), 0.9, Math.atan2(this.to.x - this.from.x, 1) * 0.2); }
    else if (o.spore && g.rng.chance(dt * 30)) g.fx.p.emit({ pos: [this.p.x, this.p.y, this.p.z], count: 1, frame: [S.leaf, S.dot], blend: 'alpha', life: [0.4, 0.8], speed: [0.2, 1], gravity: 2, size: [0.1, 0.2], color: o.color, spin: 6 });
    if (u >= 1) { this.dead = true; this.trail.dead = true; const p = this.to;
      if (o.spore) { g.fx.spikes(p.x, p.y, p.z, o.radius * 0.55, 5, 0x7ab838, { frame: S.vine, h: 1.1, life: 0.9, stagger: 0.2 }); g.fx.spikes(p.x, p.y, p.z, o.radius * 0.9, 6, 0x8ac838, { frame: S.sprout, h: 0.7, life: 0.8, delay: 0.1, stagger: 0.2 }); g.fx.m({ pos: [p.x, p.y + 0.5, p.z], count: 3, frame: S.flower, radius: o.radius * 0.5, life: [0.5, 0.7], size: [0.2, 0.3], grow: 3.4, color: o.hi, colorEnd: o.color, sEase: 1, spin: 2, fadeOut: 0.5, delay: [0, 0.25] }); g.fx.m({ pos: [p.x, p.y + 0.5, p.z], count: 12, frame: S.dot, radius: o.radius * 0.8, life: [1, 1.8], speed: [0.1, 0.6], gravity: -0.5, size: [0.05, 0.11], color: 0xf4ff9a, fadeIn: 0.2 }); g.fx.p.emit({ pos: [p.x, p.y + 0.4, p.z], count: 14, frame: [S.leaf, S.dot, S.petal], blend: 'alpha', life: [0.7, 1.3], speed: [1, 3.5], ringOut: 0.6, drag: 2, gravity: 2, size: [0.16, 0.34], color: o.color, colorEnd: o.hi, spin: 6 }); g.audio.play('puff'); }
      else { g.fx.explosion(p.x, p.y, p.z, o.radius * 0.6, o.color, o.hi); g.fx.flame({ pos: [p.x, p.y + 0.15, p.z], count: 10, radius: o.radius * 0.6, flatSpawn: true, life: [0.4, 0.7], speed: [0.4, 1.6], dir: [0, 1, 0], spread: 0.3, size: [0.35, 0.7], grow: 0.3, color: o.hi, colorEnd: 0xb02000, gravity: -2.5, delay: [0.15, 0.75] }); g.stage.physics.explode(p.x, p.y, p.z, o.radius, 1.6, 0.5); g.audio.play('boom', 1.1); g.shake(0.12); }
      g.area(p.x, p.y, p.z, o.radius, o.el, o.dmg, { gauge: 1, src: o.src, source: o.source, lent: o.lent, air: true }); if (o.el === 'fire') o.source.release(p.x, p.y, p.z, o.radius, 'fire', 2, o.src, ONLY_GROUND); }
  }
}
class Bolt extends Homing { // fast homing orb
  constructor(g, from, tgt, o) { super(from, tgt, o); this.g = g; this.o = o; this.trail = g.ribbons.trail({ width: 0.16, color: o.color, length: 7, alpha: 0.6 }); }
  update(dt) {
    const g = this.g, o = this.o, t = this.tgt, _v = this.aim, d = this.dir;
    if (this.step(dt)) { this.dead = true; this.trail.dead = true; if (!t.dead) t.damage(o.dmg, o.el, { gauge: 1, src: o.src, source: o.source, lent: o.lent, dx: d.x, dz: d.z }); g.fx.hit(o.el, _v.x, _v.y, _v.z, 0.8); g.audio.play('plip', 0.9 + g.rng.next() * 0.4);
      if (o.splash) for (const e of g.enemies) if (e !== t && !e.dead && Math.hypot(e.pos.x - t.pos.x, e.pos.z - t.pos.z) < o.splash) e.applyElement(o.el, 1, o.src, o.source); g.emit(o.source, _v.x, _v.y, _v.z, 1.5, o.el, 0.5, o.src);
      if (o.puddle && !t.fly && !t.airborne && o.src && g.time > (o.src.puddleT || 0)) { o.src.puddleT = g.time + 2.8; o.source.release(t.pos.x, t.pos.y, t.pos.z, 2.4, 'water', 2, o.src, ONLY_GROUND); }
      return; }
    this.trail.push(this.p.x, this.p.y, this.p.z); if (o.el === 'water' && g.rng.chance(dt * 45)) g.fx.p.emit({ pos: [this.p.x, this.p.y, this.p.z], count: 1, frame: S.drop, blend: 'alpha', life: [0.3, 0.55], speed: [0.2, 1], gravity: 9, size: [0.08, 0.16], color: o.hi, stretch: 0.05 }); g.particles.sprite('alpha', this.p.x, this.p.y, this.p.z, 0.7, o.el === 'water' ? S.bubble : S.leaf, COLS(o.hi), 0.95, o.el === 'water' ? 0 : this.t * 9);
  }
}
class Vortex extends Zone { // pulls enemies & loose bodies inward, swirls, then bursts outward. It stands in the exchange while it lasts: moving air (AIR) takes up what reaches it, and hands it to whatever it turns over
  constructor(g, x, y, z, o) { super(x, y, z, o, 2.4, 0.75); this.g = g; this.o = o; this.id = 'vx' + g.nextId++; this.by = g.log.creditOf(o.src); this.el = null; this.pos = { x, y, z }; this.reach = o.radius * 0.8; this.vessel = new Vessel(this, AIR); g.exchange.add(this); g.audio.play('whoosh'); if (o.lent) this.take(o.lent.el, o.lent.units); }   // a tempered core's whirl is born with what the core lent it
  /** embers make a fire-whirl, a puddle a rain-spout, an ice sheet a blizzard, a live puddle a storm — whatever it spins over, or is thrown into it. It carries it like anything else, and is out what it hands on */
  take(el, units) { if (this.dead) return 0; const got = this.vessel.take(el, units); if (got) this.look(); return got; }
  offers(O, had) { this.vessel.offers(O, had); }
  lift(el, units) { return this.vessel.lift(el, units); }
  back(el, units) { this.vessel.back(el, units); }
  onReact(rx, d) { this.g.product(this, rx, d); }
  look() { const el = this.vessel.wears; if (el === this.el) return; this.el = el; if (el) { this.g.fx.reaction('swirl', this.x, this.y, this.z, el); this.g.log.reaction('swirl', this.x, this.z); } }
  update(dt) {
    const g = this.g, o = this.o, R = o.radius, u = this.age(dt); this.vessel.update(dt); this.look(); const c = EL[this.el || 'wind'];
    if (g.rng.chance(dt * 70)) { const a = g.rng.next() * TAU, r = R * g.rng.range(0.3, 1); g.fx.m({ pos: [this.x + Math.cos(a) * r, this.y + g.rng.range(0.2, 2.5), this.z + Math.sin(a) * r], count: 1, frame: S.streak, life: [0.3, 0.5], vel: [-Math.sin(a) * 9 - Math.cos(a) * 3, 1.5, Math.cos(a) * 9 - Math.sin(a) * 3], size: [0.12, 0.2], stretch: 0.2, color: 0xe8fff4, alpha: 0.8 }); }
    if (g.rng.chance(dt * 26)) { const a = g.rng.next() * TAU, r = R * g.rng.range(0.5, 1); g.fx.m({ pos: [this.x + Math.cos(a) * r, this.y + 0.25, this.z + Math.sin(a) * r], count: 1, frame: S.dust, life: [0.4, 0.7], vel: [-Math.sin(a) * 7 - Math.cos(a) * 4, 0.6, Math.cos(a) * 7 - Math.sin(a) * 4], drag: 1.5, size: [0.4, 0.7], grow: 1.8, color: 0xd8dcc8, alpha: 0.4 * (1 - u * 0.6) }); }   // the dust it drags round is what shows where it is
    if (g.rng.chance(dt * 9)) g.fx.m({ pos: [this.x, this.y + g.rng.range(0.4, 2.2), this.z], count: 1, frame: S.arc, radius: R * 0.5, life: [0.25, 0.35], size: [0.6, 1], grow: 2.2, color: 0xe8fff4, alpha: 0.7, sEase: 1, spin: 6, fadeOut: 0.6 }); if (g.rng.chance(dt * 14)) g.fx.p.emit({ pos: [this.x, this.y + 0.2, this.z], count: 1, frame: S.leaf, blend: 'alpha', radius: R * 0.8, life: [0.6, 1], speed: [2, 5], dir: [0, 1, 0], spread: 0.8, size: [0.14, 0.24], color: 0x8fe0a0, spin: 9 });
    for (const e of g.enemies) { if (e.dead) continue; const dx = this.x - e.pos.x, dz = this.z - e.pos.z, d = Math.hypot(dx, dz); if (d > R || d < 0.05) continue; const k = (e.T.boss ? 2 : 13) / Math.max(0.7, Math.sqrt(e.mass)); e.vel.x += ((dx / d) * k - (dz / d) * k * 0.5) * dt; e.vel.z += ((dz / d) * k + (dx / d) * k * 0.5) * dt; if (e.fly) e.vel.y -= 4 * dt; }
    for (const b of g.stage.physics.bodies) { if (b.invMass === 0) continue; const dx = this.x - b.pos.x, dz = this.z - b.pos.z, d = Math.hypot(dx, dz); if (d > R + 1 || d < 0.1) continue; b.wake(); const k = 16 / Math.max(1, b.mass * 0.5); b.vel.x += ((dx / d) * k - (dz / d) * k * 0.6) * dt; b.vel.z += ((dz / d) * k + (dx / d) * k * 0.6) * dt; b.vel.y += 5 * dt / Math.max(1, b.mass * 0.4); }
    if (this.due(dt)) {
      g.area(this.x, this.y, this.z, R, 'wind', o.dmg, { gauge: 1, src: o.src, source: o.source, air: true });
      if (this.el) g.log.as(this, undefined, () => { g.area(this.x, this.y, this.z, R, this.el, o.dmg * 0.7, { src: this, air: true, dry: true }); g.exchange.spill(this.x, this.y + 0.8, this.z, R, this.el, this.vessel.lift(this.el, 1), this); }); }   // each beat throws a unit of what it carries at whoever is in it
    if (this.el && g.rng.chance(dt * 30)) { const a = g.rng.next() * TAU, r = R * g.rng.range(0.2, 0.9); g.fx.p.emit({ pos: [this.x + Math.cos(a) * r, this.y + g.rng.range(0.3, 2.6), this.z + Math.sin(a) * r], count: 1, frame: g.fx.bit(this.el), blend: this.el === 'fire' || this.el === 'volt' ? 'add' : 'alpha', life: [0.35, 0.6], vel: [-Math.sin(a) * 8, 2, Math.cos(a) * 8], size: [0.25, 0.5], color: c.hi, colorEnd: c.color, spin: 4 }); }
    if (this.over) { this.dead = true; g.exchange.remove(this); for (const el in this.vessel.out) g.exchange.spill(this.x, this.y + 0.4, this.z, R, el, this.vessel.lift(el, 99), this);   // what it still carries comes down where it stops
      g.fx.kick(this.x, this.y, this.z, R * 1.2, 0xe0e8dc); g.fx.whirl(this.x, this.y, this.z, R, 14, 0xe8fff4, { speed: 12, h: 2.4, rise: 3 }); g.stage.physics.explode(this.x, this.y - 0.5, this.z, R, 4, 0.7); for (const e of g.enemies) { if (e.dead) continue; const dx = e.pos.x - this.x, dz = e.pos.z - this.z, d = Math.hypot(dx, dz); if (d < R) e.knock((dx / (d || 1)) * 7, 4.5, (dz / (d || 1)) * 7); } g.audio.play('gust'); }
  }
}
const _cc = new THREE.Color(), _ca = [0, 0, 0];
function COLS(hex) { _cc.set(hex); _ca[0] = _cc.r; _ca[1] = _cc.g; _ca[2] = _cc.b; return [_cc.r, _cc.g, _cc.b]; }

/**
 * Bloom seed: a rolling rigid body that bursts. It is a knot of green (SEED) — `flora` units of it, what the meeting that made it used up, or what a
 * 孢囊 made for it — and stands in the exchange like anything: fire that reaches it turns that green to fire (burgeon), lightning that reaches it lies
 * beside the green and quickens it (hyperbloom). What it bursts with is what it then holds, and no more.
 */
export class Seed {
  constructor(g, x, y, z, flora = 1) {
    this.g = g; this.t = 0; this.dead = false; this.id = g.nextId++; this.by = g.log.who;   // whoever made it bloom (or lobbed it) answers for the burst
    this.vessel = new Vessel(this, SEED); this.vessel.take('flora', flora);
    this.body = new N.Body({ shape: 'sphere', radius: 0.34, mass: 0.7, pos: [x, y + 0.6, z], friction: 0.8, restitution: 0.45, angDamp: 0.3, buoyancy: 1.2, user: { seed: this, ghost: true } });
    this.body.vel.set(g.rng.range(-2, 2), 4.5, g.rng.range(-2, 2)); g.stage.physics.add(this.body); this.pos = this.body.pos; this.reach = 0.9; g.exchange.add(this); this.mesh = M.seedMesh(g); g.stage.root.add(this.mesh); this.mesh.scale.setScalar(0.01); g.eng.tweens.to(this.mesh.scale, { x: 1, y: 1, z: 1 }, 0.35, { ease: N.Ease.backOut });
  }
  update(dt) { this.t += dt; this.mesh.position.copy(this.body.pos); this.mesh.quaternion.copy(this.body.quat); const k = 1 + Math.max(0, this.t - 4.5) * 0.25 * (1 + Math.sin(this.t * 22) * 0.3); this.mesh.scale.setScalar(Math.min(k, 1.6) * Math.min(1, this.t * 3 + 0.05)); if (this.t > 6 || this.body.removed) this.pop('bloom'); }
  take(el, units) { if (this.dead || this.t < 0.25 || el === 'flora') return 0; const v = this.vessel, got = v.take(el, units); if (!got) return 0; if (v.on('fire') > 0) this.pop('burgeon'); else if (v.on('volt') > 0) this.pop('hyperbloom'); return got; }
  pop(type) { if (this.dead) return; this.dead = true; this.g.exchange.remove(this); const g = this.g, P = this.body.pos; if (type !== 'bloom') g.log.reaction(type, P.x, P.z); g.log.as(this, type, () => this.burst(type)); }
  burst(type) { const g = this.g, P = this.body.pos, B = g.reactBase, v = this.vessel; g.stage.physics.remove(this.body); this.mesh.removeFromParent();
    if (type === 'burgeon') { g.fx.reaction('burgeon', P.x, P.y, P.z); g.area(P.x, P.y, P.z, 3.6, 'flora', B * 3.0, { src: this, air: true, dry: true }); g.stage.physics.explode(P.x, P.y - 0.3, P.z, 4.5, 6, 0.8); for (const e of g.enemies) { if (e.dead) continue; const dx = e.pos.x - P.x, dz = e.pos.z - P.z, d = Math.hypot(dx, dz); if (d < 3.6) e.knock((dx / (d || 1)) * 6, 5, (dz / (d || 1)) * 6); } g.exchange.spill(P.x, P.y, P.z, 3.6, 'fire', v.lift('fire', 99), this, ONLY_GROUND); g.exchange.spill(P.x, P.y, P.z, 3.6, 'flora', v.lift('flora', 99), this); g.audio.play('boom', 0.8); }   // the fire that set it off stays where it burst, with what was left of its green to eat
    else if (type === 'hyperbloom') { g.fx.reaction('hyperbloom', P.x, P.y, P.z); const t = g.pickTarget(P.x, P.z, 14, 'flora'); if (t) g.projectiles.push(new Bolt(g, P.clone(), t, { el: 'flora', dmg: B * 3.4, src: this, lent: { el: 'flora', units: v.lift('flora', 99) }, color: 0xb8f060, hi: 0xe8ffb0, speed: 17, rx: 'hyperbloom' })); g.audio.play('zap', 1.4); }   // the bolt carries its green to whoever it finds
    else { g.fx.reaction('bloom', P.x, P.y, P.z); g.fx.kick(P.x, P.y - 0.3, P.z, 2.2, 0xc8e0a0, 6); g.area(P.x, P.y, P.z, 2.2, 'flora', B * 1.2, { src: this, air: true, dry: true }); g.exchange.spill(P.x, P.y, P.z, 2.2, 'flora', v.lift('flora', 99), this); g.audio.play('puff'); }
  }
}
/** a source that only wets (lights, frosts) the ground lets go of this to nothing else */
const ONLY_GROUND = { skip: (n) => !n.terrain };
export { Lob, Bolt, Vortex };
