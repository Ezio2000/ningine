// @ningine/assets/nature/fauna — small things that live in a land and take no part in anything: butterflies over the grass, a flock of small birds that feeds on the ground and is off when anybody comes near,
// a fish that jumps. They are only drawn: nothing asks where they are, but for whoever would like to look at one (`near`). Each is a few copies of a body and a wing, moved by hand here (blender/props/fauna.py
// says what the pieces are); whoever owns them says where the large ones are just now (`frame`: scares) and when something has gone off (`startle`).
import * as N from 'ningine';
import { propModel, propMaterial } from '../props.js';
const { THREE } = N, TAU = Math.PI * 2, { sin, cos, abs, max, hypot, atan2 } = Math;
export const FAUNA_PROPS = ['moth_wing', 'moth_body', 'bird_body', 'bird_wing', 'minnow'];

/** the same shape, the other way round: a left wing of a right one */
function mirrored(geo) { const g = geo.clone(), P = g.attributes.position, Q = g.attributes.normal, ix = g.index.array.slice(); for (let i = 0; i < P.count; i++) { P.setX(i, -P.getX(i)); if (Q) Q.setX(i, -Q.getX(i)); } for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.setIndex(new THREE.BufferAttribute(ix, 1)); g.setDrawRange(geo.drawRange.start, geo.drawRange.count); return g; }
const _m = new THREE.Matrix4(), _w = new THREE.Matrix4(), _w2 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();

export class Fauna {
  /**
   * stage: the engine's; rng: dice of its own (nothing here is anybody's business). o: {moths: how many butterflies, birds: how many in the flock, fish: does one jump, tints: the colours butterflies come in,
   * bird: the colour of the birds, size: how large all of them are (a creature's metre), splash(x, y, z, k): a fish has gone in, or come out}
   */
  constructor(atm, stage, rng, o = {}) {
    Object.assign(this, { stage, rng, o, t: 0, size: o.size ?? 1 }); this.root = new THREE.Group(); this.root.userData.loose = true; stage.root.add(this.root); const W = stage.W / 2 - 1.5, D = stage.D / 2 - 1.5; this.W = W; this.D = D;
    const part = (name, n, left = false, cast = false) => { const geo = N.lodView(propModel(name).geo, 0), m = new THREE.InstancedMesh(left ? mirrored(geo) : geo, propMaterial(atm, name), n); m.frustumCulled = false; m.castShadow = cast; m.receiveShadow = false; m.count = n; for (let i = 0; i < n; i++) m.setMatrixAt(i, _m.makeScale(0, 0, 0)); this.root.add(m); return m; };
    // ── butterflies ──
    const nm = o.moths || 0, tints = o.tints || [0xffa040, 0x8ab8ff, 0xfff2a0]; this.moths = []; if (nm) { this.mothB = part('moth_body', nm); this.mothR = part('moth_wing', nm); this.mothL = part('moth_wing', nm, true); for (let i = 0; i < nm; i++) { const [x, z] = this.meadow(), y = this.ground(x, z) + rng.range(0.5, 1.2); this.moths.push({ pos: new THREE.Vector3(x, y, z), h: rng.next() * TAU, to: this.meadow(), t: rng.next() * 9, rest: 0, fast: 0, high: rng.range(0.5, 1.3) }); _c.set(rng.pick(tints)); this.mothR.setColorAt(i, _c); this.mothL.setColorAt(i, _c); } this.mothR.instanceColor.needsUpdate = this.mothL.instanceColor.needsUpdate = true; }
    // ── a flock of small birds ──
    const nb = o.birds || 0; this.birds = []; this.calm = 0; if (nb) { this.birdB = part('bird_body', nb, false, true); this.birdR = part('bird_wing', nb); this.birdL = part('bird_wing', nb, true); const at = this.feed([]) || [0, 0]; this.flock = { x: at[0], z: at[1], up: false, away: false }; for (let i = 0; i < nb; i++) { const a = rng.next() * TAU, d = rng.range(0.2, 1.1), x = at[0] + sin(a) * d, z = at[1] + cos(a) * d; this.birds.push({ pos: new THREE.Vector3(x, this.ground(x, z), z), h: rng.next() * TAU, ox: sin(a) * d, oz: cos(a) * d, t: rng.next() * 9, peck: rng.range(0.5, 3), hop: null, fly: null }); if (o.bird) { _c.set(o.bird); this.birdB.setColorAt(i, _c); this.birdR.setColorAt(i, _c); this.birdL.setColorAt(i, _c); } } }
    // ── a fish ──
    this.pools = []; if (o.fish) { this.fish = part('minnow', 1); for (let k = 0; k < 90 && this.pools.length < 14; k++) { const x = rng.range(-W, W), z = rng.range(-D, D), lq = stage.liquidAt(x, z); if (lq && lq.kind === 'water' && !lq.frozen && lq.depth > 0.2) this.pools.push([x, z]); } this.jump = null; this.wait = rng.range(2, 6); }
  }
  /** how high what one can stand on, or float on, is there */
  ground(x, z) { const y = this.stage.yAt(x, z), lq = this.stage.liquidAt(x, z, y); return y < -1e8 ? 0 : lq ? max(y, lq.level) : y; }
  /** somewhere in the land, over grass if there is some */
  meadow() { const r = this.rng; let p = null; for (let k = 0; k < 5; k++) { p = [r.range(-this.W, this.W), r.range(-this.D, this.D)]; if (this.stage.yAt(p[0], p[1]) > -1e8 && this.stage.grassAt(p[0], p[1])) break; } return p; }
  /** a piece of open ground for the flock, well away from whoever is about → [x, z], or null */
  feed(scares) { const r = this.rng, st = this.stage; for (let k = 0; k < 24; k++) { const x = r.range(-this.W, this.W), z = r.range(-this.D, this.D), s = st.surfAt(x, z); if (!s || !(st.walkCost(s, x, z) > 0) || st.liquidAt(x, z) || st.cover.inWay(x, z, 1.2)) continue; if (scares.every((q) => hypot(q.x - x, q.z - z) > q.r + 3.6)) return [x, z]; } return null; }
  /** the one nearest to (x, z), for whoever would like to look at it → {pos} (a butterfly on the wing, or a bird), or null */
  near(x, z, far = 5) { let best = null, bd = far; for (const L of [this.moths, this.birds]) for (const a of L) { const d = hypot(a.pos.x - x, a.pos.z - z); if (d < bd) { bd = d; best = a; } } return best; }
  /** something has gone off at (x, z): whatever is within r of it is away */
  startle(x, z, r) { for (const a of this.moths) if (hypot(a.pos.x - x, a.pos.z - z) < r) this.shoo(a, x, z); if (this.flock && !this.flock.up && this.birds.some((b) => hypot(b.pos.x - x, b.pos.z - z) < r)) this.rise([{ x, z, r }]); }
  shoo(a, x, z) { const q = atan2(a.pos.x - x, a.pos.z - z) + this.rng.range(-0.6, 0.6), d = this.rng.range(3, 6); a.to = [N.clamp(a.pos.x + sin(q) * d, -this.W, this.W), N.clamp(a.pos.z + cos(q) * d, -this.D, this.D)]; a.rest = 0; a.fast = 1.2; }
  /** the flock is up: to another piece of ground if there is one that is quiet, or else right away for a while */
  rise(scares) { const F = this.flock, r = this.rng, to = this.feed(scares), side = r.next() < 0.5 ? -1 : 1; F.up = true; F.away = !to; const [x, z] = to || [side * (this.W + 9), r.range(-this.D, this.D * 0.3)]; F.x = x; F.z = z; this.calm = r.range(5, 9);
    this.birds.forEach((b, i) => { const tx = x + b.ox, tz = z + b.oz, d = hypot(tx - b.pos.x, tz - b.pos.z); b.hop = null; b.fly = { from: b.pos.clone(), to: new THREE.Vector3(tx, to ? this.ground(tx, tz) : 7, tz), t: -i * 0.07 - r.next() * 0.1, T: d / 7.5 + 0.7, high: 1.6 + d * 0.16 }; }); }
  /** scares: [{x, z, r}]: whoever is large, and where */
  frame(dt, scares = []) {
    const r = this.rng, S = this.size; this.t += dt;
    // butterflies: toward where each means to go, never straight; down on a flower now and then
    this.moths.forEach((a, i) => {
      const P = a.pos; a.t += dt; a.fast = max(0, a.fast - dt); for (const q of scares) if (hypot(q.x - P.x, q.z - P.z) < q.r + 0.7 && !(a.fast > 0.6)) this.shoo(a, q.x, q.z); let flap;
      if (a.rest > 0) { a.rest -= dt; flap = 0.95 + 0.45 * sin(a.t * 2.4); } else { const dx = a.to[0] - P.x, dz = a.to[1] - P.z, d = hypot(dx, dz), v = (a.fast > 0 ? 2.8 : 1.25) * S; a.h = N.dampAngle(a.h, atan2(dx, dz) + sin(a.t * 2.3 + i) * 0.9, 3.2, dt); P.x += sin(a.h) * v * dt; P.z += cos(a.h) * v * dt; const low = d < 1 && a.sit; P.y = N.damp(P.y, this.ground(P.x, P.z) + (low ? 0.12 : a.high + 0.22 * sin(a.t * 5.1 + i)) * S, low ? 2.4 : 2.2, dt);
        if (d < 0.35) { if (a.sit) { a.rest = r.range(2, 5); a.sit = false; } a.to = this.meadow(); a.sit = r.next() < 0.4; a.high = r.range(0.5, 1.3); } flap = 0.22 + 1.05 * abs(sin(a.t * (a.fast > 0 ? 15 : 11))); }
      _e.set(a.rest > 0 ? 0 : -0.25, a.h, 0, 'YXZ'); _m.compose(P, _q.setFromEuler(_e), _s.setScalar(S)); this.mothB.setMatrixAt(i, _m); this.mothR.setMatrixAt(i, _w.makeRotationZ(flap).premultiply(_m)); this.mothL.setMatrixAt(i, _w.makeRotationZ(-flap).premultiply(_m));
    });
    if (this.moths.length) for (const m of [this.mothB, this.mothR, this.mothL]) m.instanceMatrix.needsUpdate = true;
    // the flock: on the ground it pecks and hops about; anybody within a few paces, and all of it is in the air
    if (this.flock) {
      const F = this.flock; if (!F.up) { if (scares.some((q) => this.birds.some((b) => hypot(q.x - b.pos.x, q.z - b.pos.z) < q.r + 2.2))) this.rise(scares); } else if (F.away && this.birds.every((b) => !b.fly || b.fly.t >= b.fly.T) && (this.calm -= dt) < 0) { const to = this.feed(scares); if (to) { F.away = false; F.x = to[0]; F.z = to[1]; this.birds.forEach((b, i) => { const tx = to[0] + b.ox, tz = to[1] + b.oz; b.fly = { from: b.pos.clone(), to: new THREE.Vector3(tx, this.ground(tx, tz), tz), t: -i * 0.09, T: hypot(tx - b.pos.x, tz - b.pos.z) / 8 + 0.8, high: 1.2 }; }); } else this.calm = 3; }
      this.birds.forEach((b, i) => {
        const P = b.pos; b.t += dt; let pitch = 0, wing = -1.25, bank = 0;   // (a folded wing lies along the body)
        if (b.fly) { const f = b.fly; f.t += dt; const u = N.sat(f.t / f.T); if (f.t > 0) { const e = u * u * (3 - 2 * u), px = P.x, pz = P.z, py = P.y; P.lerpVectors(f.from, f.to, e); P.y += sin(u * Math.PI) * f.high; if (hypot(P.x - px, P.z - pz) > 1e-4) b.h = N.dampAngle(b.h, atan2(P.x - px, P.z - pz), 12, dt); pitch = N.clamp(-(P.y - py) / max(1e-3, hypot(P.x - px, P.z - pz)), -0.7, 0.7) * 0.7; const brake = N.sat((u - 0.82) / 0.18); wing = sin(b.t * 30) * (0.95 - 0.4 * brake) + 0.25 * brake; pitch -= 0.5 * brake; }
          if (u >= 1 && !F.away) { b.fly = null; b.peck = r.range(0.3, 1.5); } if (u >= 1 && !this.birds.some((o) => o.fly && o.fly.t < o.fly.T)) F.up = F.away; }
        else { if (b.hop) { const h = b.hop; h.t += dt; const u = N.sat(h.t / 0.22); P.x = N.lerp(h.x0, h.x1, u); P.z = N.lerp(h.z0, h.z1, u); P.y = this.ground(P.x, P.z) + sin(u * Math.PI) * 0.12 * S; if (u >= 1) b.hop = null; } else if ((b.peck -= dt) < 0) { if (r.next() < 0.45) { const a = r.next() * TAU, d = r.range(0.25, 0.6), x = N.clamp(F.x + N.clamp(b.ox + sin(a) * d, -1.3, 1.3), -this.W, this.W), z = F.z + N.clamp(b.oz + cos(a) * d, -1.3, 1.3); b.ox = x - F.x; b.oz = z - F.z; b.hop = { t: 0, x0: P.x, z0: P.z, x1: x, z1: z }; b.h = atan2(x - P.x, z - P.z); b.peck = r.range(0.3, 1.2); } else { b.pk = 0.5; b.peck = r.range(0.8, 2.6); } }
          if (b.pk > 0) { b.pk -= dt; pitch = 0.95 * abs(sin((0.5 - b.pk) * 4 * Math.PI)); } }
        _e.set(pitch, b.h, bank, 'YXZ'); _m.compose(P, _q.setFromEuler(_e), _s.setScalar(S)); this.birdB.setMatrixAt(i, _m); const hinge = (s) => { if (wing < -1.2) _w.makeRotationY(s * 1.45).multiply(_w2.makeRotationZ(s * -0.5)); else _w.makeRotationZ(s * wing); return _w.premultiply(_w2.makeTranslation(s * 0.075, 0.15, 0.01)).premultiply(_m); }; this.birdR.setMatrixAt(i, hinge(1)); this.birdL.setMatrixAt(i, hinge(-1));
      });
      for (const m of [this.birdB, this.birdR, this.birdL]) m.instanceMatrix.needsUpdate = true;
    }
    // a fish: out of the water, over, and in again
    if (this.fish) {
      const J = this.jump; if (J) { J.t += dt; const u = J.t / J.T; if (u >= 1) { this.o.splash?.(J.x + sin(J.h) * J.far, J.y, J.z + cos(J.h) * J.far, 0.8); this.jump = null; this.fish.setMatrixAt(0, _m.makeScale(0, 0, 0)); } else { _p.set(J.x + sin(J.h) * J.far * u, J.y - 0.1 + sin(u * Math.PI) * J.high, J.z + cos(J.h) * J.far * u); _e.set(-cos(u * Math.PI) * 1.15, J.h, 0.25 * sin(u * 9), 'YXZ'); this.fish.setMatrixAt(0, _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(S * 1.25))); } this.fish.instanceMatrix.needsUpdate = true; }
      else if ((this.wait -= dt) < 0 && this.pools.length) { this.wait = r.range(3.5, 9); const [x, z] = r.pick(this.pools), lq = this.stage.liquidAt(x, z); if (lq && lq.kind === 'water' && !lq.frozen && lq.depth > 0.15 && scares.every((q) => hypot(q.x - x, q.z - z) > q.r + 0.8)) { this.jump = { t: 0, T: 0.85, x, z, y: lq.level, h: r.next() * TAU, far: r.range(0.7, 1.2) * S, high: r.range(0.5, 0.8) * S }; this.o.splash?.(x, lq.level, z, 0.7); } }
    }
  }
  dispose() { this.root.removeFromParent(); for (const m of this.root.children) { if (m === this.mothL || m === this.birdL) m.geometry.dispose(); m.dispose(); } }
}
