// ningine/animation/animator — what a skeleton would like to look like just now: clips are functions that pose bones, base ones cross-fade into each other, others are laid over them once and are gone.
// It only says what is wanted. What comes of that in a body that has weight, stands on its feet and has things hanging from it is animation/physique.
import { damp, clamp, Ease } from '../core/math.js';

/** Accumulating pose buffer. Clips call set()/root()/squash(); values are blended by the current weight. */
export class Pose {
  constructor(skel) {
    this.skel = skel; this.n = skel.bones.length; this.idx = {}; skel.bones.forEach((b, i) => (this.idx[b.name] = i));
    this.r = new Float32Array(this.n * 3); this.z = new Float32Array(this.n * 3); this.p = new Float32Array(3); this.f = new Float32Array(7); this.t = new Float32Array(6); this.free = new Float32Array(this.n); this.s = 0; this.u = 0; this.w = 1;
  }
  reset() { this.r.fill(0); this.z.fill(0); this.p.fill(0); this.f.fill(0); this.t.fill(0); this.free.fill(0); this.s = this.u = 0; }
  has(name) { return this.idx[name] !== undefined; }
  /** add euler rotation (radians) to a bone, scaled by current weight */
  set(name, x = 0, y = 0, z = 0) { const i = this.idx[name]; if (i === undefined) return; const w = this.w, r = this.r; r[i * 3] += x * w; r[i * 3 + 1] += y * w; r[i * 3 + 2] += z * w; }
  /** make a bone, and all that hangs on it, larger by (x, y, z) of its size (one number: all round): a throat that fills, a tail that is thrown out, a horn that is drawn in */
  size(name, x = 0, y = x, z = x) { const i = this.idx[name]; if (i === undefined) return; const w = this.w, q = this.z; q[i * 3] += x * w; q[i * 3 + 1] += y * w; q[i * 3 + 2] += z * w; }
  /** the body is moved from where it stands: feet that are on the ground stay there, and the legs make up for it */
  root(x = 0, y = 0, z = 0) { const w = this.w; this.p[0] += x * w; this.p[1] += y * w; this.p[2] += z * w; }
  /** the whole of it turns about its own middle, and is somewhere else than where it stands by (x, y, z) — at once, with none of the give the rest has: a somersault, a spin, a hop */
  turn(x = 0, y = 0, z = 0) { const w = this.w, t = this.t; t[0] += x * w; t[1] += y * w; t[2] += z * w; }
  shift(x = 0, y = 0, z = 0) { const w = this.w, t = this.t; t[3] += x * w; t[4] += y * w; t[5] += z * w; }
  /** its feet leave the ground (1: all the way), and are posed like everything else for as long as they are off it; or only the leg that starts at this bone does */
  off(k = 1) { this.u += k * this.w; }
  let(name, k = 1) { const i = this.idx[name]; if (i !== undefined) this.free[i] += k * this.w; }
  /** its face: how far its eyes are shut, where they look (x, y), what mood it is in (−1 cross … 1 glad). Painted, not posed: whoever draws it hands `f` to the material (render/eyes: uEye) */
  /** its mouth: how far open (0 … 1), how its corners go (-1 down … 1 up); sad: how far the outer corners of its eyes hang (0 … 1) */
  lip(open = 0, curve = 0, sad = 0) { const w = this.w, f = this.f; f[4] += open * w; f[5] += curve * w; f[6] += sad * w; }
  face(shut = 0, x = 0, y = 0, mood = 0) { const w = this.w, f = this.f; f[0] += shut * w; f[1] += x * w; f[2] += y * w; f[3] += mood * w; }
  /** vertical squash/stretch amount (+ taller, − flatter), volume preserving */
  squash(v) { this.s += v * this.w; }
}

/** clips: { name: { fn(P, t, ctx), always?: true (it is on all the time, over whatever else the body does: how it feels, say), base?: true, cycle?: true (t is the phase of its stride), dur? } } — base clips cross-fade exclusively; others are overlays fired as one-shots, t running from 0 to 1 */
export class Animator {
  constructor(skel, clips) {
    this.skel = skel; this.pose = new Pose(skel); this.clips = clips; this.time = Math.random() * 10; this.phase = Math.random(); this.w = {}; this.tw = {}; this.fadeK = {}; for (const k in clips) { this.w[k] = 0; this.tw[k] = 0; this.fadeK[k] = 8; }
    this.shots = []; this.base = null;
  }
  /** cross-fade to a base clip */
  play(name, fade = 0.25) { if (this.base === name || !this.clips[name]) return; this.base = name; for (const k in this.clips) if (this.clips[k].base) { this.tw[k] = k === name ? 1 : 0; this.fadeK[k] = 3 / Math.max(fade, 0.02); } }
  /** fire a one-shot overlay clip (u = 0..1 over dur). opts: {dur, weight, hold (stay at end), onDone, fadeIn, fadeOut} */
  fire(name, opts = {}) { if (!this.clips[name]) return null; const s = { name, t: 0, dur: opts.dur ?? this.clips[name].dur ?? 0.5, weight: opts.weight ?? 1, hold: !!opts.hold, onDone: opts.onDone, fadeIn: opts.fadeIn ?? 0.06, fadeOut: opts.fadeOut ?? 0.12 }; this.shots.push(s); return s; }
  stop(shot, fade = 0.2) { if (shot) { shot.hold = false; shot.t = Math.max(shot.t, shot.dur - fade); } }
  has(name) { return this.shots.some((s) => s.name === name); }
  /** dt later: what it would like to look like → its Pose. ctx is what the clips are told of how it is getting about (`phase` of a cycle is `this.phase`) */
  compose(dt, ctx) {
    const P = this.pose; this.time += dt; P.reset();
    for (const k in this.clips) { const cl = this.clips[k]; if (!cl.base) continue; this.w[k] = damp(this.w[k], this.tw[k], this.fadeK[k], dt); const w = this.w[k]; if (w < 0.002) continue; P.w = w; cl.fn(P, cl.cycle ? this.phase : this.time, ctx); }
    for (const k in this.clips) { const cl = this.clips[k]; if (cl.always) { P.w = 1; cl.fn(P, this.time, ctx); } }
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i]; s.t += dt; let u = s.t / s.dur; if (u >= 1) { if (s.hold) u = 1; else { this.shots.splice(i, 1); if (s.onDone) s.onDone(); continue; } }
      P.w = s.weight * Ease.quadInOut(clamp(Math.min(1, s.t / s.fadeIn) * (s.hold ? 1 : Math.min(1, (s.dur - s.t) / s.fadeOut)), 0, 1)); this.clips[s.name].fn(P, u, ctx);
    }
    P.w = 1; return P;
  }
}
