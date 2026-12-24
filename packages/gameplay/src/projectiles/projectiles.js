// Projectile motion — how shots travel, with nothing about what they look like or what they do on arrival. A game extends these and adds both.
// A target is {pos, yaw, moveSpeed, speed?, fly?, center(out)}.
import { THREE, clamp } from 'ningine';

/** a lobbed shot: a ballistic arc to where a moving target will be when it lands */
export class Ballistic {
  /** o: {speed} */
  constructor(from, tgt, o) {
    this.p = from.clone(); const P = tgt.pos, d = Math.hypot(P.x - from.x, P.z - from.z); this.T = clamp(d / o.speed, 0.4, 1.3); const lead = tgt.fly ? tgt.speed * this.T * 0.9 : tgt.moveSpeed * this.T * 0.85;
    this.to = new THREE.Vector3(P.x + Math.sin(tgt.yaw) * lead, P.y + (tgt.fly ? 0 : 0.2), P.z + Math.cos(tgt.yaw) * lead); this.from = from.clone(); this.t = 0; this.h = 2.5 + d * 0.22; this.dead = false;
  }
  /** move on by dt → progress 0..1 (1: it has landed at `to`) */
  step(dt) { this.t += dt; const u = Math.min(1, this.t / this.T); this.p.lerpVectors(this.from, this.to, u); this.p.y += Math.sin(u * Math.PI) * this.h; return u; }
}

/** a fast orb that follows its target */
export class Homing {
  /** o: {speed}; it gives up after `life` seconds */
  constructor(from, tgt, o, life = 2) { this.p = from.clone(); this.tgt = tgt; this.speed = o.speed; this.life = life; this.dead = false; this.aim = new THREE.Vector3(); this.dir = new THREE.Vector3(); this.far = 0; }
  /** move on by dt → true once it arrives or its time is up. `aim` is the target's centre, `dir` the way from the orb to it */
  step(dt) {
    this.life -= dt; this.tgt.center(this.aim); const d = this.dir.subVectors(this.aim, this.p), l = d.length(), st = this.speed * dt;
    if (l <= st + 0.3 || this.life <= 0) return true;
    this.p.addScaledVector(d, st / l); return false;
  }
  /** where it is seen: the nearer it gets, the more it makes for where its target is *shown* (elbow.js: shift) */
  seen(out) { out.copy(this.p); const S = this.tgt.shift; if (S) { const d = this.p.distanceTo(this.aim); if (d > this.far) this.far = d; out.addScaledVector(S, 1 - d / (this.far || 1)); } return out; }
}

/** something that stays where it is for a while and acts at intervals (a whirlwind, a pool, a ward) */
export class Zone {
  /** o: {radius}; lasts `life` seconds and is due every `every` seconds, first at once */
  constructor(x, y, z, o, life, every) { this.x = x; this.y = y; this.z = z; this.radius = o.radius; this.t = 0; this.T = life; this.tick = 0; this.every = every; this.dead = false; }
  /** grow older by dt → how far through its life it is, 0..1 */
  age(dt) { this.t += dt; return this.t / this.T; }
  /** count dt down toward the next action → true when it is due */
  due(dt) { this.tick -= dt; if (this.tick <= 0) { this.tick = this.every; return true; } return false; }
  get over() { return this.t >= this.T; }
}
