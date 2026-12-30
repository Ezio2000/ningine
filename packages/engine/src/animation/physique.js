// ningine/animation/physique — what a body does about what it would like to look like (animation/animator). It has weight: nothing about it starts or stops at once, and it leans into where it is going. It
// stands on its feet: one that is down stays where it is until it is lifted, the legs make up for whatever the rest does, and to turn round, or to be pushed, is to take steps. What hangs from it hangs.
// And when it is thrown it turns over in the air, comes down as it comes down, and has to get up again.
//
// It works in the frame its group stands in (yaw about y, one scale), and asks nothing of the world but how high the ground is under a foot. Whatever has bones can have one: which of them are legs,
// how it puts them down one after another, and what hangs loose on it is told to it (see Physique).
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { angleDelta, clamp, damp, lerp, sat, smoothstep, springOf } from '../core/math.js';
import { Animator } from './animator.js';

const TAU = Math.PI * 2, GRAVITY = 9.8, V = () => new Vector3(), Q = () => new Quaternion(), UP = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0);
const _e = new Euler(), _m = new Matrix4(), _x = V(), _z = V(), _a = V(), _b = V(), _c = V(), _d = V(), _k = V(), _n = V(), _q = Q(), _r = Q(), _s = Q(), _yaw = Q(), _back = Q(), _c4 = [1, 0, 0, 1];
const wrap = (x) => x - Math.floor(x), turnOf = (x) => wrap(x + 0.5) - 0.5;
/** the way something lies that runs along d (unit) and has its front toward p, as far as d lets it */
const lie = (d, p, out) => { _x.crossVectors(d, p); if (_x.lengthSq() < 1e-9) _x.set(1, 0, 0); _x.normalize(); _z.crossVectors(_x, d); return out.setFromRotationMatrix(_m.makeBasis(_x, d, _z)); };
/** how far a turn turns, about which axis → out (its length is the angle) */
const turnBy = (q, out) => { const k = q.w < 0 ? -1 : 1, s = Math.hypot(q.x, q.y, q.z), a = 2 * Math.atan2(s, q.w * k); return s < 1e-7 ? out.set(0, 0, 0) : out.set(q.x, q.y, q.z).multiplyScalar((a * k) / s); };

/** a leg: two bones, and the place that touches the ground. o: {hip, knee: names, end?: where its sole is at rest (straight under the knee), knees?: which way it bends there, if it stands straight ([0, 0, 1]: forward), flat?: a bone below it that is kept level, pair: legs of one pair are never lifted to put them right while those of another are} */
class Leg {
  constructor(B, o) {
    Object.assign(this, { hip: B.id[o.hip], knee: B.id[o.knee], flat: o.flat ? B.id[o.flat] : -1, pair: o.pair ?? 0, pole: V().set(...(o.knees || [0, 0, 1])), p: V(), a: V(), b: V(), t: 1, T: 0.2, up: false, did: false, on: 0, h: 0, g: 1 }); const h = B.of[this.hip].rest, k = B.of[this.knee].rest; this.end = o.end ? V().set(...o.end) : V().set(k.x, 0, k.z);
    _a.subVectors(this.end, h).normalize(); _b.subVectors(k, h); _b.addScaledVector(_a, -_b.dot(_a)); if (_b.length() > 0.05 * h.distanceTo(this.end)) this.pole.copy(_b).normalize();   // (it stands bent already: that is the way it bends)
    this.u1 = V().subVectors(k, h); this.u2 = V().subVectors(this.end, k); this.long = this.u1.length() + this.u2.length(); this.q1 = lie(_a.copy(this.u1).normalize(), this.pole, Q()).invert(); this.q2 = lie(_a.copy(this.u2).normalize(), this.pole, Q()).invert();
  }
}
/** a string of bones that hangs: [{i: which bone, axis: which way it runs at rest, len}] and where the end of each is just now, and how it moves. o: {freq, damp, droop: how much its weight pulls at it, air: how much the air does, most: how far (radians) a joint gives} */
class Strand { constructor(links, o) { this.links = links.map((l) => ({ ...l, x: V(), v: V() })); Object.assign(this, { freq: 3, damp: 0.3, droop: 0.1, air: 0.3, most: 1.0, soft: 0.9 }, o); this.fresh = true; } }

export class Physique {
  /**
   * sk: {bones, byName} (resources/model: makeSkeleton). o:
   *   clips: what it would like to look like (Animator)
   *   legs: [{hip, knee, end?, knees?, pair?}, …]; stride: metres it gets along with one round of its legs (at scale 1)
   *   gaits: [{upTo: how fast, in lengths of its own leg (√(speed² / leg·g)), on: [when each leg comes down, of a round], duty: how much of a round it stays down, lift, long?: its stride, of the usual one,
   *     body(P, ph, k, ctx): what the rest of it does over a round, as a clip would say it (k: how briskly, 0…1)}, …] from slow to fast
   *   loose: [{bones: [names, from the root of it to its end], …Strand}], reach(name) → how far, and which way, what is on a bone extends from it (for the last of a string)
   *   soft: how soft all of it is (1: as flesh is; 0: stone): it gives under its own weight, sways on after it has stopped, and takes its time coming back; big: {bone: how much larger than it was made} — a head, as a rule
   *   mid: how high the middle of it is when it stands, thick: how high when it lies, long: how far it reaches ahead and behind; supple: how quickly parts of it follow: {name: [turns a second, damping]} besides the usual
   */
  constructor(sk, o) {
    const id = (this.id = {}); sk.bones.forEach((b, i) => (id[b.name] = i)); this.of = sk.bones.map((b) => { const up = b.parent && id[b.parent.name] !== undefined && sk.byName[b.parent.name] === b.parent ? id[b.parent.name] : -1; return { b, up, at: b.userData.rest.clone(), rest: V(), lp: V(), lq: Q(), ls: V().set(1, 1, 1), gp: V(), gq: Q(), gs: V(), kq: Q(), kp: V(), ks: V().set(1, 1, 1) }; });
    for (const e of this.of) e.rest.copy(e.at).add(e.up < 0 ? _a.set(0, 0, 0) : this.of[e.up].rest); const n = this.of.length; this.anim = new Animator(sk, o.clips); this.x = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.px = new Float32Array(4); this.pv = new Float32Array(4);
    const bones = Object.fromEntries((o.loose || []).flatMap((l) => l.bones.map((b) => [b, 1]))), SUP = { root: [6.5, 0.72], spine: [6, 0.66], neck: [4.6, 0.58], neck2: [4.2, 0.55], head: [4.2, 0.54], jaw: [9, 0.8], ...(o.supple || {}) }, kinds = new Map(); this.kinds = []; this.kind = this.of.map(({ b }) => { if (bones[b.name]) return -1; const c = SUP[b.name] || o.supple?.rest || [6.5, 0.6], k = c.join(); if (!kinds.has(k)) { kinds.set(k, this.kinds.length); this.kinds.push({ c, m: [1, 0, 0, 1] }); } return kinds.get(k); });
    this.legs = (o.legs || []).map((l) => new Leg(this, l)); this.leg = this.legs.length ? this.legs.reduce((s, l) => s + l.long, 0) / this.legs.length : 0.4; this.gaits = o.gaits || null; this.g = 0; this.stride = o.stride ?? 1; this.duty = 0.6; this.lift = 0.1; if (this.gaits) this.legs.forEach((l, i) => (l.on = this.gaits[0].on[i] ?? 0));
    this.strands = (o.loose || []).map(({ bones: names, ...s }) => new Strand(names.map((name, k) => { const i = id[name], nx = names[k + 1], d = nx ? V().subVectors(this.of[id[nx]].rest, this.of[i].rest) : V().set(...(o.reach ? o.reach(name) : [0, 0.2, 0])); return { i, len: Math.max(0.04, d.length()), axis: d.normalize() }; }), s));
    this.mid = o.mid ?? (this.of[0].rest.y || 0.5); this.thick = o.thick ?? 0.3; this.long = o.long ?? 0.45; const s = id.spine !== undefined ? this.of[id.spine].rest : this.of[0].rest; this.heart = V().set(0, this.mid, (this.of[0].rest.z + s.z) / 2);
    this.q = Q(); this.w = V(); this.last = { x: 0, y: 0, z: 0, yaw: 0 }; this.vel = V(); this.acc = V(); this.turn = 0; this.grip = 1; this.gone = 0; this.slope = [0, 0]; this.look = [0, 0]; this.eyes = [0, 0]; this.there = false; this.spun = 0; this.side = 1; this.dead = false; this.ctx = { speed: 0, u: 0, turn: 0, ax: 0, az: 0, air: false }; this.onStep = null; this.soft = o.soft ?? 1; this.big = o.big || null; this.jelly = [0, 0]; this.jv = [0, 0];   // (jelly: how far the top of it hangs behind the foot of it, of its height)
  }
  play(name, fade) { this.anim.play(name, fade); }
  fire(name, o) { return this.anim.fire(name, o); }
  /** it is simply here from now on: on its feet, at rest, everything about it hanging as it hangs */
  stand(at) { const L = this.last; L.x = at.x; L.y = at.y; L.z = at.z; L.yaw = at.yaw; this.there = true; this.vel.set(0, 0, 0); this.acc.set(0, 0, 0); this.turn = 0; for (const l of this.legs) { this._home(l, at, l.p); l.up = false; l.t = 1; } for (const s of this.strands) s.fresh = true; }
  /** nothing that has happened to it has happened */
  fresh() { this.q.identity(); this.w.set(0, 0, 0); this.dead = false; this.gone = 0; this.spun = 0; this.v.fill(0); this.pv.fill(0); this.grip = 1; this.there = false; }
  /** something has hit it, and pushed it toward (x, z) (in the world): it gives, and comes back. k: about 1 for a cuff */
  kick(x, z, k = 1) { { const l0 = Math.hypot(x, z) || 1; this.jv[0] += (x / l0) * k * 1.5 * this.soft; this.jv[1] += (z / l0) * k * 1.5 * this.soft; } const c = Math.cos(this.last.yaw), s = Math.sin(this.last.yaw), l = Math.hypot(x, z) || 1, a = ((x * c - z * s) / l) * k, b = ((x * s + z * c) / l) * k, v = this.v, id = this.id, by = (n, p, y, r) => { const i = id[n]; if (i !== undefined && this.kind[i] >= 0) { v[i * 3] += p; v[i * 3 + 1] += y; v[i * 3 + 2] += r; } }; by('root', b * 3.2, a * 1.2, -a * 3.4); by('spine', b * 3.4, a * 2.0, -a * 2.6); by('neck', b * 2.4, a * 2, -a * 2); by('head', -b * 3.2, -a * 3, a * 3.4); this.pv[0] += a * 1.1; this.pv[2] += b * 1.1; this.pv[3] -= 1.1 * k; }
  /** it has come down at v metres a second: its legs take that */
  thump(v, s = 1) { const k = 0.7 + 0.5 * this.soft; this.pv[1] -= Math.min(4.2, (v * 0.34) / s) * k; this.pv[3] -= Math.min(2.6, v * 0.20) * k; }
  /** it is thrown, and flies off at (x, y, z) m/s (in the world); air: how long it will be up. Thrown hard it goes head over heels; `hard`: it will not come down on its feet */
  toss(x, y, z, air, hard = false) {
    const c = Math.cos(this.last.yaw), s = Math.sin(this.last.yaw), lx = x * c - z * s, lz = x * s + z * c, h = Math.hypot(lx, lz), v = Math.hypot(h, y * 0.7), n = Math.round(clamp((v - 5.5) / 5, 0, 2)); if (h > 0.3) this.w.set(lz / h, 0, -lx / h); else this.w.set(this.side, 0, 0.4 * this.side).normalize();
    this.side = lx >= 0 ? 1 : -1; const T = Math.max(0.25, air); this.spun = Math.max(n, hard ? 1 : 0); this.w.multiplyScalar(n || hard ? ((Math.max(n, hard ? 1 : n) - (hard ? 0.24 : 0)) * TAU) / T : Math.min(5, 0.7 * v)); if (n || hard) this.w.y += (Math.random() - 0.5) * 2.5;
  }
  /** it is all over, and it goes down toward (x, z) (in the world) */
  topple(x = 0, z = 0) { const c = Math.cos(this.last.yaw), s = Math.sin(this.last.yaw), a = x * c - z * s; this.dead = true; this.side = Math.abs(a) > 0.05 ? Math.sign(a) : Math.random() < 0.5 ? -1 : 1; if (this.up() > 0.6) { this.w.z -= this.side * 1.3; this.w.y += (Math.random() - 0.5) * 1.2; } }
  /** how upright it is: 1 on its feet, 0 on its side, −1 on its back */
  up() { return _n.copy(UP).applyQuaternion(this.q).y; }
  _home(l, at, out, x = at.x, z = at.z, yaw = at.yaw, ground = this.ground) { const c = Math.cos(yaw), s = Math.sin(yaw), e = l.end; out.set(x + (e.x * c + e.z * s) * at.s, 0, z + (e.z * c - e.x * s) * at.s); const y = ground ? ground(out.x, out.z) : null; out.y = (y === null || y === undefined || Math.abs(y - at.y) > this.leg * at.s * 0.8 ? at.y : y) + e.y * at.s; return out; }

  /**
   * dt later. at: {x, y, z, yaw, s} where it stands; m: {speed: how fast it goes by its own will, feel?: what it feels (handed on to its clips as ctx.feel, whatever that is), look?: {x, y, z}: what it is looking at, heed?: how much it cares, air?: it is off the ground, falling?: thrown, left?: how
   * long until it is down, down?: it is on the ground and not on its feet, hang?: somebody has it by the scruff, still?: it is stiff all over, ground?(x, z) → y, wind?: [x, z]}
   */
  update(dt, at, m = {}) {
    if (!(dt > 0)) return; dt = Math.min(dt, 1 / 15); this.ground = m.ground || null; const L = this.last; if (!this.there || Math.hypot(at.x - L.x, at.y - L.y, at.z - L.z) > 1.7) this.stand(at);
    // how it is carried
    const inv = 1 / dt, ox = this.vel.x, oz = this.vel.z, V0 = this.vel, A = this.acc; V0.x = damp(V0.x, (at.x - L.x) * inv, 22, dt); V0.y = damp(V0.y, (at.y - L.y) * inv, 22, dt); V0.z = damp(V0.z, (at.z - L.z) * inv, 22, dt); A.x = damp(A.x, clamp((V0.x - ox) * inv, -70, 70), 11, dt); A.z = damp(A.z, clamp((V0.z - oz) * inv, -70, 70), 11, dt); this.turn = damp(this.turn, clamp(angleDelta(L.yaw, at.yaw) * inv, -14, 14), 14, dt); L.x = at.x; L.y = at.y; L.z = at.z; L.yaw = at.yaw;
    const cy = Math.cos(at.yaw), sy = Math.sin(at.yaw), ax = A.x * cy - A.z * sy, az = A.x * sy + A.z * cy, lz = V0.x * sy + V0.z * cy, will = m.speed ?? 0, C = this.ctx; C.speed = will; C.feel = m.feel || null; C.turn = this.turn; C.ax = ax; C.az = az; C.air = !!m.air; C.u = will / Math.sqrt(GRAVITY * this.leg * at.s); _yaw.setFromAxisAngle(UP, at.yaw); _back.copy(_yaw).invert();
    { const J = this.jelly, W = this.jv, S = this.soft, w = 15.5, z = 0.2, h = Math.min(dt, 0.034); for (const [i, a] of [[0, A.x], [1, A.z]]) { W[i] += (-w * w * J[i] - 2 * z * w * W[i] - a * 1.15 * S * (m.still ? 0 : 1)) * h; J[i] = clamp(J[i] + W[i] * h, -0.2, 0.2); } }   // (what is soft does not stop when its feet do)
    if (!m.still) { this._pace(dt, at, will); const P = this.anim.compose(dt, C); if (this.big) { P.w = 1; for (const n in this.big) P.size(n, this.big[n]); } this._carry(dt, at, m, P, ax, az, lz); this._give(dt, P); this._face(P); }
    this._tumble(dt, at, m, ax, az); if (m.still) { this._stiff(at); this.grip = 0; } else { this._pose(); this._over(at); if (this.legs.length) { this._feet(dt, at, m, will); this._stand(at); } this._hang(dt, at, m); } this._write();
  }
  // ── how it gets about ──
  _pace(dt, at, will) {
    const G = this.gaits; if (!G) { this.anim.phase += (will * dt) / (this.stride * at.s); this.cps = will / (this.stride * at.s); return; } const u = this.ctx.u; while (this.g < G.length - 1 && u > G[this.g].upTo * 1.06) this.g++; while (this.g > 0 && u < G[this.g - 1].upTo * 0.92) this.g--;
    const g = G[this.g], k = 1 - Math.exp(-8 * dt); this.duty = lerp(this.duty, g.duty, k); this.lift = lerp(this.lift, g.lift, k); this.legs.forEach((l, i) => (l.on = wrap(l.on + turnOf(g.on[i] - l.on) * k))); this.cps = will / (this.stride * at.s * (g.long ?? 1)); this.anim.phase += this.cps * dt; this.go = damp(this.go ?? 0, will > 0.25 ? 1 : 0, 9, dt);
  }
  /** what being carried about does to it, on top of what it means to do */
  _carry(dt, at, m, P, ax, az, lz) {
    const g = this.gaits && this.gaits[this.g], grip = this.grip; if (g && g.body && this.go > 0.01) { P.w = this.go * grip; g.body(P, wrap(this.anim.phase), sat(this.ctx.u), this.ctx); P.w = 1; }
    P.set('root', clamp(az * 0.0085, -0.20, 0.17) * grip, 0, clamp(-ax * 0.011, -0.24, 0.24) * grip); const t = clamp(this.turn, -7, 7) * grip; P.set('spine', 0, t * 0.045, -t * lz * 0.008); P.set('neck', 0, t * 0.035, 0); P.set('head', -az * 0.004 * grip, t * 0.045, 0); P.root(0, -Math.min(0.10, Math.abs(az) * 0.0035) * this.leg * 2 * grip, clamp(-az * 0.0022, -0.07, 0.07) * grip);
    if (grip > 0.4 && this.ground && !m.air) { const L = this.long * at.s, W = this.thick * at.s, s = Math.sin(at.yaw), c = Math.cos(at.yaw), y = (x, z) => { const h = this.ground(at.x + x * c + z * s, at.z + z * c - x * s); return h === null || h === undefined || Math.abs(h - at.y) > 0.7 * this.leg * at.s ? at.y : h; }, k = 1 - Math.exp(-9 * dt); this.slope[0] += (-Math.atan2(y(0, L) - y(0, -L), 2 * L) - this.slope[0]) * k; this.slope[1] += (Math.atan2(y(W, 0) - y(-W, 0), 2 * W) - this.slope[1]) * k; } else { this.slope[0] = damp(this.slope[0], 0, 5, dt); this.slope[1] = damp(this.slope[1], 0, 5, dt); }
    P.set('root', this.slope[0] * 0.8, 0, this.slope[1] * 0.6);
    // the head goes where the eyes have gone already
    const lk = this.look, h = this.id.head !== undefined ? this.of[this.id.head].rest : this.heart; let ty = 0, tp = 0; if (m.look && !this.dead) { const hx = at.x + h.z * at.s * Math.sin(at.yaw), hz = at.z + h.z * at.s * Math.cos(at.yaw), dx = m.look.x - hx, dy = m.look.y - (at.y + h.y * at.s), dz = m.look.z - hz, c = Math.cos(at.yaw), s = Math.sin(at.yaw), fx = dx * c - dz * s, fz = dx * s + dz * c, a = Math.atan2(fx, fz), k = (1 - smoothstep(1.7, 2.7, Math.abs(a))) * (m.heed ?? 1); ty = clamp(a, -1.25, 1.25) * k; tp = clamp(-Math.atan2(dy, Math.hypot(fx, fz)), -0.7, 0.6) * k; }
    lk[0] = damp(lk[0], ty, 7, dt); lk[1] = damp(lk[1], tp, 7, dt); this.eyes[0] = clamp((ty - lk[0] * 0.85) * 1.6, -1, 1); this.eyes[1] = clamp(-(tp - lk[1] * 0.85) * 1.6, -1, 1); const nk = this.id.neck !== undefined ? 0.4 : 0; P.set('spine', 0, lk[0] * 0.10); P.set('neck', lk[1] * 0.3, lk[0] * nk * 0.9); P.set('head', lk[1] * 0.6, lk[0] * (0.85 - nk * 0.9));
  }
  /** what is wanted is not there at once: every bone gets to it as something of its weight would, and a little past it */
  _give(dt, P) {
    for (const k of this.kinds) springOf(k.c[0], k.c[1], dt, k.m); const { x, v, kind } = this, r = P.r; for (let i = 0; i < kind.length; i++) { const k = kind[i]; for (let q = i * 3; q < i * 3 + 3; q++) { if (k < 0) { x[q] = r[q]; continue; } const m = this.kinds[k].m, d = x[q] - r[q], w = v[q]; x[q] = r[q] + m[0] * d + m[1] * w; v[q] = m[2] * d + m[3] * w; } }
    const S = this.soft, m = springOf(5.2 / (1 + 0.32 * S), 0.52 / (1 + 0.55 * S), dt, _c4), t = [P.p[0], P.p[1], P.p[2], P.s]; for (let q = 0; q < 4; q++) { const d = this.px[q] - t[q], w = this.pv[q]; this.px[q] = t[q] + m[0] * d + m[1] * w; this.pv[q] = m[2] * d + m[3] * w; } this.px[1] = Math.max(this.px[1], -0.62 * this.mid); this.gone = damp(this.gone, sat(P.u), 26, dt);
  }
  _face(P) { this.face = P.f; }
  // ── off its feet ──
  _tumble(dt, at, m, ax, az) {
    const q = this.q, w = this.w, n = Math.max(1, Math.ceil(dt * 90)), h = dt / n, up0 = this.up(); this.mode = m.hang ? 'hang' : m.air && (m.falling || this.dead) ? 'air' : m.down || this.dead ? 'lie' : 'up'; if (this.mode === 'up' && up0 > 0.99999 && w.lengthSq() < 1e-6) { q.identity(); w.set(0, 0, 0); return; }
    for (let i = 0; i < n; i++) {
      if (this.mode === 'air') { const left = m.left ?? 1; if (this.spun === 0 || (left < 0.2 && !m.hard && !this.dead)) { turnBy(_q.copy(q).invert(), _a); const k = this.spun ? 90 : 26; w.x += (_a.x * k - w.x * 7) * h; w.y += (_a.y * k - w.y * 7) * h; w.z += (_a.z * k - w.z * 7) * h; } }
      else if (this.mode === 'lie') {   // it comes to rest on the side that is nearest; from its feet it goes over as a post does, faster and faster
        _a.copy(SIDE).applyQuaternion(q); const s = Math.abs(_a.y) > 0.12 ? Math.sign(_a.y) : -this.side; _b.copy(SIDE).multiplyScalar(s).applyQuaternion(q); _q.setFromUnitVectors(_b, UP); turnBy(_q, _c); const a = _c.length(), over = this.up();
        if (over > 0.35 && !this.laid) { const f = a > 1e-4 ? (9 + 26 * (1 - over)) / a : 0; w.addScaledVector(_c, f * h); } else { if (!this.laid) { this.laid = true; w.multiplyScalar(0.55); } w.x += (_c.x * 240 - w.x * 13) * h; w.y += -w.y * 6 * h; w.z += (_c.z * 240 - w.z * 13) * h; w.addScaledVector(UP, _c.y * 40 * h); }
      } else if (this.mode === 'hang') { turnBy(_q.copy(q).invert(), _c); w.x += (_c.x * 46 - w.x * 2.6 + clamp(-az, -40, 40) * 0.9) * h; w.z += (_c.z * 46 - w.z * 2.6 + clamp(ax, -40, 40) * 0.9) * h; w.y += (_c.y * 30 - w.y * 4) * h; }
      else { turnBy(_q.copy(q).invert(), _c); const f = up0 < 0.75 ? 62 : 110, d = up0 < 0.75 ? 12 : 16; w.x += (_c.x * f - w.x * d) * h; w.y += (_c.y * f - w.y * d) * h; w.z += (_c.z * f - w.z * d) * h; }
      const l = w.length(); if (l > 30) w.multiplyScalar(30 / l); if (l > 1e-6) { _q.setFromAxisAngle(_n.copy(w).divideScalar(w.length() || 1), w.length() * h); q.premultiply(_q).normalize(); }
    }
    if (this.mode !== 'lie') this.laid = false;
  }
  /** how high its middle is over the ground, lying as it lies */
  _high() { _n.copy(UP).applyQuaternion(_q.copy(this.q).invert()); return Math.abs(_n.x) * this.thick + Math.abs(_n.z) * this.long + (_n.y > 0 ? _n.y * this.mid : -_n.y * this.thick * 1.15); }
  _pose() {
    const B = this.of, x = this.x, z = this.anim.pose.z; for (let i = 0; i < B.length; i++) { const b = B[i], q = i * 3; b.lq.setFromEuler(_e.set(x[q], x[q + 1], x[q + 2])); b.lp.copy(b.at); b.ls.set(Math.max(0.02, 1 + z[q]), Math.max(0.02, 1 + z[q + 1]), Math.max(0.02, 1 + z[q + 2])); }
    const r = B[0], s = clamp(this.px[3], -0.45, 0.5), sx = 1 / Math.sqrt(1 + s); r.ls.multiply(_a.set(sx, 1 + s, sx)); r.lp.x += this.px[0]; r.lp.y += this.px[1]; r.lp.z += this.px[2]; const t = this.anim.pose.t; if (t[0] || t[1] || t[2]) { _q.setFromEuler(_e.set(t[0], t[1], t[2], 'YXZ')); _e.order = 'XYZ'; r.lp.sub(this.heart).applyQuaternion(_q).add(this.heart); r.lq.premultiply(_q); } r.lp.x += t[3]; r.lp.y += t[4]; r.lp.z += t[5];
  }
  /** … and all of it lies in the air, or on the ground, as it has been thrown */
  _over(at) {
    const r = this.of[0], h = this.heart; r.kq.copy(r.lq); r.kp.copy(r.lp); if (this.q.w < 0.9999999 || this.q.x || this.q.y || this.q.z) { const g = this.ground ? this.ground(at.x, at.z) : null, off = g === null || g === undefined ? 0 : Math.max(0, at.y - g), k = this.mode === 'hang' ? 0 : 1 - sat(off / (this.mid * at.s * 1.4 + 0.4)); r.lp.sub(h).applyQuaternion(this.q).add(h); r.lp.y += (this._high() - this.mid) * k; r.lq.premultiply(this.q); }
    this._through();
  }
  /** stiff all over: every joint as it was when that began */
  _stiff(at) { const r = this.of[0]; for (const b of this.of) { b.lq.copy(b.kq); b.lp.copy(b === r ? b.kp : b.at); b.ls.copy(b.ks); } this._over(at); }
  _through() { for (const b of this.of) { if (b.up < 0) { b.gq.copy(b.lq); b.gp.copy(b.lp); b.gs.copy(b.ls); continue; } const p = this.of[b.up]; b.gq.multiplyQuaternions(p.gq, b.lq); b.gp.copy(b.lp).multiply(p.gs).applyQuaternion(p.gq).add(p.gp); b.gs.multiplyVectors(p.gs, b.ls); } }
  // ── on its feet ──
  _lift(l, T, h) { l.a.copy(l.p); l.t = 0; l.T = Math.max(0.07, T); l.up = true; l.did = true; l.h = h; }
  _feet(dt, at, m, will) {
    const loose = m.air || m.down || m.hang || this.dead || this.gone > 0.5 || this.up() < 0.8, was = this.grip; this.grip = damp(this.grip, loose ? 0 : 1, loose ? 30 : 16, dt); if (loose) return; const s = at.s, going = will > 0.25 && !m.still, sw = 1 - this.duty, cps = Math.max(this.cps || 0, 0.01), reach = this.leg * s, V0 = this.vel, ph0 = this.anim.phase;
    if (was < 0.25 && this.grip >= was) for (const l of this.legs) { this._home(l, at, l.p); l.up = false; l.t = 1; }   // (it has just come down: wherever its feet are, there they stand)
    let lifted = -1; for (const l of this.legs) if (l.up) lifted = l.pair;
    const free = this.anim.pose.free; for (const l of this.legs) {
      if (free[l.hip] > 0.02) { l.g = 1 - sat(free[l.hip]); l.off = true; l.up = false; this._home(l, at, l.p); continue; } if (l.off) { l.off = false; l.p.copy(this._sole(l, at)); this._lift(l, 0.13, 0.03 * s); } l.g = damp(l.g, 1, 20, dt);
      const ph = wrap(ph0 - l.on - this.duty); if (ph >= sw) l.did = false; this._home(l, at, _a); const far = Math.hypot(l.p.x - _a.x, l.p.z - _a.z);
      if (!l.up && !m.still) { if (going) { if (ph < sw * 0.45 && !l.did) this._lift(l, (sw - ph) / cps, this.lift * s); else if (far > reach * 0.95) this._lift(l, Math.min(0.14, sw / cps), this.lift * s * 0.7); } else if (far > 0.10 * s + 0.12 * reach && (lifted < 0 || lifted === l.pair || far > reach * 0.9)) { this._lift(l, clamp(0.24 - far * 0.12, 0.11, 0.22), (0.04 + 0.10 * sat(far / reach)) * s); lifted = l.pair; } }
      if (l.up) {
        l.t += dt / l.T; const left = Math.max(0, 1 - l.t) * l.T, hold = going ? this.duty / cps : 0.10; this._home(l, at, l.b, at.x + V0.x * left, at.z + V0.z * left, at.yaw + this.turn * left); let dx = V0.x * hold * 0.5, dz = V0.z * hold * 0.5; const d = Math.hypot(dx, dz), most = reach * 0.62; if (d > most) { dx *= most / d; dz *= most / d; } l.b.x += dx; l.b.z += dz; if (this.ground) { const y = this.ground(l.b.x, l.b.z); l.b.y = (y === null || y === undefined || Math.abs(y - at.y) > reach * 0.8 ? at.y : y) + l.end.y * s; }
        if (l.t >= 1) { l.up = false; l.t = 1; l.p.copy(l.b); if (this.onStep) this.onStep(l.p, l, will); } else { const t = l.t, k = t * t * (3 - 2 * t) * 0.6 + t * 0.4; l.p.lerpVectors(l.a, l.b, k); l.p.y += l.h * Math.sin(Math.PI * Math.pow(t, 0.82)); }
      }
    }
  }
  /** where the sole of a leg that is posed, and not stood on, is just now */
  _sole(l, at) { const k = this.of[l.knee]; _a.copy(l.u2).multiply(k.gs).applyQuaternion(k.gq).add(k.gp).multiplyScalar(at.s).applyQuaternion(_yaw); _a.x += at.x; _a.y += at.y; _a.z += at.z; return _a; }
  /** the legs, bent so that their soles are where they are to be */
  _stand(at) {
    if (this.grip < 0.02) return; const cy = Math.cos(at.yaw), sy = Math.sin(at.yaw), s = at.s, B = this.of; for (const l of this.legs) {
      const h = B[l.hip], k = B[l.knee], p = B[h.up], dx = l.p.x - at.x, dz = l.p.z - at.z; _a.set((dx * cy - dz * sy) / s, (l.p.y - at.y) / s, (dx * sy + dz * cy) / s); const H = h.gp, l1 = _b.copy(l.u1).multiply(p.gs).length(), l2 = _b.copy(l.u2).multiply(p.gs).length(); _d.subVectors(_a, H); let d = _d.length() || 1e-3; _d.divideScalar(d);
      const st = clamp(d / ((l1 + l2) * 0.998), 1, 1.12), a1 = l1 * st, a2 = l2 * st; d = clamp(d, Math.abs(a1 - a2) * 1.02 + 1e-3, (a1 + a2) * 0.998); _k.copy(l.pole).applyQuaternion(p.gq); _k.addScaledVector(_d, -_k.dot(_d)); if (_k.lengthSq() < 1e-6) _k.set(0, 0, 1); _k.normalize(); const c = clamp((a1 * a1 + d * d - a2 * a2) / (2 * a1 * d), -1, 1), sn = Math.sqrt(1 - c * c);
      _b.copy(_d).multiplyScalar(c).addScaledVector(_k, sn); lie(_b, _k, _q).multiply(l.q1); _c.copy(_d).multiplyScalar(d).addScaledVector(_b, -a1).normalize(); lie(_c, _k, _r).multiply(l.q2); const g = this.grip * l.g; _s.copy(p.gq).invert().multiply(_q); h.lq.slerp(_s, g); _s.copy(_q).invert().multiply(_r); k.lq.slerp(_s, g); if (st > 1) h.ls.y *= lerp(1, st, g); if (l.flat >= 0) { const f = B[l.flat]; _s.copy(_r).invert(); f.lq.slerp(_s, g); }
    } this._through();
  }
  // ── what hangs from it ──
  _hang(dt, at, m) {
    const n = Math.max(1, Math.ceil(dt * 100)), h = dt / n, s = at.s, wx = m.wind ? m.wind[0] : 0, wz = m.wind ? m.wind[1] : 0, floor = at.y + 0.03 * s; for (const S of this.strands) {
      const w0 = S.freq * TAU; let j = 0; for (const l of S.links) {
        const b = this.of[l.i], p = this.of[b.up], w = w0 * Math.pow(S.soft, j++), K = w * w, C = 2 * S.damp * w, len = l.len * s; b.gp.copy(b.lp).multiply(p.gs).applyQuaternion(p.gq).add(p.gp); b.gq.multiplyQuaternions(p.gq, b.lq); b.gs.multiplyVectors(p.gs, b.ls); _a.copy(b.gp).multiplyScalar(s).applyQuaternion(_yaw); _a.x += at.x; _a.y += at.y; _a.z += at.z; _d.copy(l.axis).applyQuaternion(b.gq); _b.copy(_d).applyQuaternion(_yaw).multiplyScalar(len).add(_a);   // where it hangs from, and where its end would be
        if (S.fresh) { l.x.copy(_b); l.v.set(0, 0, 0); } else { const x = l.x, v = l.v, bx = this.vel.x * (1 - S.air), by = this.vel.y * (1 - S.air), bz = this.vel.z * (1 - S.air); for (let i = 0; i < n; i++) { v.x += ((_b.x - x.x) * K - (v.x - bx) * C + wx * S.air * 9) * h; v.y += ((_b.y - x.y) * K - (v.y - by) * C - GRAVITY * S.droop * 4) * h; v.z += ((_b.z - x.z) * K - (v.z - bz) * C + wz * S.air * 9) * h; x.addScaledVector(v, h); if (S.floor !== false && x.y < floor) { x.y = floor; if (v.y < 0) v.y = 0; } _c.subVectors(x, _a); const d = _c.length() || 1e-4; x.copy(_a).addScaledVector(_c, len / d); _c.divideScalar(d); const r = (v.x - bx) * _c.x + (v.y - by) * _c.y + (v.z - bz) * _c.z; v.addScaledVector(_c, -r * 0.6); } }
        _c.subVectors(l.x, _a).normalize().applyQuaternion(_back); _q.setFromUnitVectors(_d, _c); const a = 2 * Math.acos(Math.min(1, Math.abs(_q.w))); if (a > S.most) { _q.slerp(_r.identity(), 1 - S.most / a); _c.copy(_d).applyQuaternion(_q); l.x.copy(_c).applyQuaternion(_yaw).multiplyScalar(len).add(_a); l.v.multiplyScalar(0.92); } b.gq.premultiply(_q); b.lq.copy(p.gq).invert().multiply(b.gq);
      } S.fresh = false;
    }
  }
  _write() { const r = this.of[0]; for (const e of this.of) { const { b, lp, lq, ls } = e; if (e !== r) e.kq.copy(lq); e.ks.copy(ls); b.position.copy(lp); b.quaternion.copy(lq); b.scale.copy(ls); } }
}
