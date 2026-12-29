// ningine/animation/animator — procedural skeletal animation: weighted clip blending with eased crossfades,
// stride-synced locomotion phase, one-shot overlays, spring (jiggle) bones and impulse reactions.
import { damp, springStep, clamp, Ease } from '../core/math.js';

/** Accumulating pose buffer. Clips call set()/size()/shift()/root()/squash(); values are blended by the current weight. */
export class Pose {
  constructor(skel) {
    this.skel = skel; this.n = skel.bones.length; this.idx = {}; skel.bones.forEach((b, i) => (this.idx[b.name] = i));
    this.r = new Float32Array(this.n * 3); this.z = new Float32Array(this.n * 3).fill(1); this.q = new Float32Array(this.n * 3); this.p = new Float32Array(3); this.s = 0; this.w = 1; this.sized = this.moved = false;
  }
  reset() { this.r.fill(0); this.p.fill(0); this.s = 0; if (this.sized) this.z.fill(1); if (this.moved) this.q.fill(0); }
  /** add euler rotation (radians) to a bone, scaled by current weight */
  set(name, x = 0, y = 0, z = 0) { const i = this.idx[name]; if (i === undefined) return; const w = this.w, r = this.r; r[i * 3] += x * w; r[i * 3 + 1] += y * w; r[i * 3 + 2] += z * w; }
  /** stretch a bone (and all that hangs on it) along its own axes: an eye that shuts, a bellows drawn out, a chest that fills. Several of them multiply */
  size(name, x = 1, y = 1, z = 1) { const i = this.idx[name]; if (i === undefined) return; const w = this.w, k = this.z; this.sized = true; k[i * 3] *= 1 + (x - 1) * w; k[i * 3 + 1] *= 1 + (y - 1) * w; k[i * 3 + 2] *= 1 + (z - 1) * w; }
  /** shift a bone from where it rests: a drumstick that lets go, a head drawn into its shell */
  shift(name, x = 0, y = 0, z = 0) { const i = this.idx[name]; if (i === undefined) return; const w = this.w, q = this.q; this.moved = true; q[i * 3] += x * w; q[i * 3 + 1] += y * w; q[i * 3 + 2] += z * w; }
  root(x = 0, y = 0, z = 0) { const w = this.w; this.p[0] += x * w; this.p[1] += y * w; this.p[2] += z * w; }
  /** vertical squash/stretch amount (+ taller, − flatter), volume preserving */
  squash(v) { this.s += v * this.w; }
  apply() {
    const B = this.skel.bones, r = this.r;
    for (let i = 0; i < this.n; i++) B[i].rotation.set(r[i * 3], r[i * 3 + 1], r[i * 3 + 2]);
    if (this.sized) for (let i = 1, z = this.z; i < this.n; i++) B[i].scale.set(z[i * 3], z[i * 3 + 1], z[i * 3 + 2]); if (this.moved) for (let i = 1, q = this.q; i < this.n; i++) { const t = B[i].userData.rest; B[i].position.set(t.x + q[i * 3], t.y + q[i * 3 + 1], t.z + q[i * 3 + 2]); }
    const root = B[0], rest = root.userData.rest, z = this.z, q = this.q; root.position.set(rest.x + this.p[0] + q[0], rest.y + this.p[1] + q[1], rest.z + this.p[2] + q[2]);
    const sy = 1 + this.s, sx = 1 / Math.sqrt(Math.max(sy, 0.2)); root.scale.set(sx * z[0], sy * z[1], sx * z[2]);
  }
}

/**
 * clips: { name: { fn(P, t, ctx), base?:true, speed?:1 } } — base clips cross-fade exclusively; others are overlays fired as one-shots.
 * springs: [{ bone, freq, damp, gain:[pitchFromAccel, rollFromLateral, yawFromTurn], chain?:multiplier }]
 */
export class Animator {
  constructor(skel, clips, springs = []) {
    this.skel = skel; this.pose = new Pose(skel); this.clips = clips; this.time = Math.random() * 10; this.phase = Math.random();
    this.w = {}; this.tw = {}; this.fadeK = {}; for (const k in clips) { this.w[k] = 0; this.tw[k] = 0; this.fadeK[k] = 8; }
    this.shots = []; this.base = null; this.ctx = { speed: 0, turn: 0, ax: 0, az: 0, t: 0 };
    this.springs = springs.map((s) => ({ ...s, x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, z: { x: 0, v: 0 } }));
    this.frozen = false; this._pvx = 0; this._pvz = 0;
  }
  /** cross-fade to a base clip */
  play(name, fade = 0.25) { if (this.base === name || !this.clips[name]) return; this.base = name; for (const k in this.clips) if (this.clips[k].base) { this.tw[k] = k === name ? 1 : 0; this.fadeK[k] = 3 / Math.max(fade, 0.02); } }
  /** fire a one-shot overlay clip (u = 0..1 over dur). opts: {dur, weight, hold (stay at end), onDone, at:{u,fn}} */
  fire(name, opts = {}) { if (!this.clips[name]) return null; const s = { name, t: 0, dur: opts.dur ?? this.clips[name].dur ?? 0.5, weight: opts.weight ?? 1, hold: !!opts.hold, onDone: opts.onDone, at: opts.at, fired: false, fadeIn: opts.fadeIn ?? 0.08, fadeOut: opts.fadeOut ?? 0.18, out: 0, ctx: opts.ctx }; this.shots.push(s); return s; }
  stop(shot, fade = 0.2) { if (shot) { shot.hold = false; shot.t = Math.max(shot.t, shot.dur - fade); } }
  has(name) { return this.shots.some((s) => s.name === name); }
  /** impulse into the spring bones (local-space direction) — hit reactions, landings */
  kick(lx, lz, strength = 1) { for (const s of this.springs) { const g = s.kick ?? 1; s.x.v += lz * strength * 9 * g; s.z.v -= lx * strength * 9 * g; } }
  /**
   * dt; motion: {speed (m/s), turn (rad/s), vx, vz (local-space velocity for spring accel)} ; phase advance is caller's job via advance()
   */
  advance(cycles) { this.phase += cycles; }
  update(dt, motion) {
    if (this.frozen) return; // pose held (e.g. frozen solid)
    const P = this.pose, c = this.ctx; this.time += dt; P.reset();
    c.speed = motion?.speed ?? 0; c.turn = damp(c.turn, motion?.turn ?? 0, 10, dt); c.t = this.time; c.phase = this.phase;
    const vx = motion?.vx ?? 0, vz = motion?.vz ?? 0, ax = clamp((vx - this._pvx) / Math.max(dt, 1e-3), -30, 30), az = clamp((vz - this._pvz) / Math.max(dt, 1e-3), -30, 30); this._pvx = vx; this._pvz = vz;
    c.ax = damp(c.ax, ax, 12, dt); c.az = damp(c.az, az, 12, dt);
    // base clips
    for (const k in this.clips) {
      const cl = this.clips[k]; if (!cl.base) continue;
      this.w[k] = damp(this.w[k], this.tw[k], this.fadeK[k], dt); const w = this.w[k]; if (w < 0.002) continue;
      P.w = w; cl.fn(P, cl.cycle ? this.phase : this.time * (cl.speed ?? 1), c);
    }
    // one-shots with eased envelopes
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt; let u = s.t / s.dur;
      if (s.at && !s.fired && u >= s.at.u) { s.fired = true; s.at.fn(); }
      if (u >= 1) { if (s.hold) u = 1; else { this.shots.splice(i, 1); if (s.onDone) s.onDone(); continue; } }
      const env = Math.min(1, s.t / s.fadeIn) * (s.hold ? 1 : Math.min(1, (s.dur - s.t) / s.fadeOut));
      P.w = s.weight * Ease.quadInOut(clamp(env, 0, 1)); this.clips[s.name].fn(P, u, s.ctx || c);
    }
    // spring bones: follow-through driven by acceleration and turning
    P.w = 1;
    for (const s of this.springs) {
      const g = s.gain || [0.02, 0.02, 0.1];
      springStep(s.x, clamp(-c.az * g[0], -0.9, 0.9), s.freq, s.damp, dt); springStep(s.z, clamp(c.ax * g[1], -0.9, 0.9), s.freq, s.damp, dt); springStep(s.y, clamp(-c.turn * g[2], -0.9, 0.9), s.freq, s.damp, dt);
      P.set(s.bone, clamp(s.x.x, -1.2, 1.2), clamp(s.y.x, -1.2, 1.2), clamp(s.z.x, -1.2, 1.2));
    }
    P.apply();
  }
}
