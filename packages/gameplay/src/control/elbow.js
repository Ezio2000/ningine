// Elbow room — where an agent is *shown*. The motor knows an agent by a point and a radius, and lets a crowd squeeze: that is the battle's business, and stays what it is. But a body is longer, or
// broader, than its radius, and two that are drawn in one place go through each other. So each is shown as near to where it is as it finds room: out of the others (the lighter makes way for the
// heavier), out of whatever solid it has come up against, out of the rock beside it, on the deck it is crossing; and one that flies goes over what it would fly into.
// Only shown: all it writes is `shift` (how far from pos an agent is drawn), and nothing a battle hangs on may read that.
// An agent is what the motor's is, and besides: girth: [half its length, half its breadth], shift: a Vector3.
import { damp, widest } from 'ningine';

/** how far from where it is a body may be shown at most (m); how soon it goes back when nothing keeps it (1/s); how soon it is where there is room (1/s), but never faster than a quick step aside (m/s); how much air two of them keep between them (m) */
const MOST = 2, BACK = 2.2, EASE = 10, PACE = 3.4, GAP = 0.06;
/** over what it flies: how much air there is between, how far ahead it looks (m); how thick a flyer is, for the one above it */
const AIR = 1, AHEAD = [0, 1.7, 3.4], THICK = 1.05;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const _n = [0, 0, 0], _c = { x: 0, z: 0, d: 0 }, NONE = [];

export class ElbowRoom {
  /**
   * stage: the engine's ({ground, physics, posts: what one walks round, as wide as it is drawn}). o.solid(agent, body): is that body in its way at all? (default: every body that is no sensor)
   * o.over(x, z, r, agent) → the height of whatever stands within r of there and a flyer has to clear (−1e9: nothing)
   */
  constructor(stage, { solid = () => true, over = () => -1e9 } = {}) { this.stage = stage; this.solid = solid; this.over = over; this.walk = []; this.wing = []; this.pairs = []; }
  /** once a frame, when everything has moved */
  settle(list, dt) {
    const W = this.walk, F = this.wing, P = this.pairs; W.length = F.length = P.length = 0; if (!(dt > 0)) return; const back = Math.exp(-BACK * dt);
    for (const a of list) {
      const q = a.elbow || (a.elbow = { x: 0, y: 0, z: 0, ux: 0, uz: 1, h: 0, r: 0, far: 0, m: 1, by: [], low: [], posts: [], wide: [] }); if (a.airborne || (a.dead && a.fly) || a.sunk !== undefined) { a.shift.y = damp(a.shift.y, 0, 6, dt); continue; }   // (one that is thrown about, or goes under, is shown there)
      q.m = a.dead ? a.mass * 0.12 : a.mass;   // (who has fallen is nudged aside by who comes after)
      const [l, w] = a.girth, s = Math.sin(a.yaw), c = Math.cos(a.yaw), long = l >= w; q.h = Math.abs(l - w); q.r = Math.min(l, w); q.far = Math.max(l, w); q.ux = long ? s : c; q.uz = long ? c : -s;   // the outline: a line with rounded ends, along the body or across its shoulders
      q.x *= back; q.y *= back; q.z *= back; if (a.fly) F.push(a); else { W.push(a); this.find(a, q); }
    }
    for (let i = 0; i < W.length; i++) { const a = W[i], q = a.elbow; for (let j = i + 1; j < W.length; j++) { const b = W[j], o = b.elbow, dx = a.pos.x + q.x - b.pos.x - o.x, dz = a.pos.z + q.z - b.pos.z - o.z, R = q.far + o.far + 0.4; if (dx * dx + dz * dz < R * R && a.pos.y < b.pos.y + b.height * 0.7 && b.pos.y < a.pos.y + a.height * 0.7) P.push(a, b); } }
    for (let it = 0; it < 4; it++) { for (let i = 0; i < P.length; i += 2) part(P[i], P[i + 1]); for (const a of W) this.fit(a, a.elbow, it & 1); }
    for (const a of W) this.land(a, a.elbow, dt);
    this.fly(F, dt);
  }
  /** the solid things within its reach — and those so low that it steps over them, or on them */
  find(a, q) {
    const B = this.stage.physics.bodies, by = q.by, low = q.low, X = a.pos.x + q.x, Z = a.pos.z + q.z, y = a.pos.y; by.length = low.length = 0;
    for (let i = 0; i < B.length; i++) { const b = B[i], R = b.radius + q.far + 0.3, dx = X - b.pos.x, dz = Z - b.pos.z; if (dx * dx + dz * dz > R * R || b.sensor) continue; const top = b.topY(); if (2 * b.pos.y - top > y + a.height || top < y) continue; if (top < y + 0.6 && b.half) low.push(b); else if (this.solid(a, b)) by.push(b); }
    const S = this.stage.posts || NONE; q.posts.length = q.wide.length = 0;
    for (let i = 0; i < S.length; i++) { const p = S[i], dx = X - p.x, dz = Z - p.z; if (Math.abs(dx) > 6 || Math.abs(dz) > 6 || p.gone || p.y > y + a.height || p.y + p.wide.length / 2 < y) continue; const w = widest(p.wide, y - p.y + 0.5, y - p.y + a.height), R = w + q.far + 0.3; if (w > 0 && dx * dx + dz * dz < R * R) { q.posts.push(p); q.wide.push(w); } }
  }
  /** out of what is solid, out of the rock, no further off than it may be, and on its deck */
  fit(a, q, rock) {
    const ph = this.stage.physics, G = this.stage.ground, P = a.pos, L = a.link, n = q.h > 0.12 ? 1 : 0;   // (n: a long body is asked at both ends and in the middle, a round one in the middle)
    for (const b of q.by) { const brim = (b.user && b.user.brim) || 0; for (let k = -n; k <= n; k++) {
      const d = ph.pointDist(b, P.x + q.x + q.ux * q.h * k, clamp(b.pos.y, P.y + 0.3, P.y + a.height * 0.6), P.z + q.z + q.uz * q.h * k, _n) - brim, l = Math.hypot(_n[0], _n[2]); if (d >= q.r || l < 0.05) continue; const m = (q.r - d) * 0.8 / l; q.x += _n[0] * m; q.z += _n[2] * m; } }   // (brim: how much wider than its body a thing is drawn)
    for (let i = 0; i < q.posts.length; i++) { const p = q.posts[i], w = q.wide[i] + q.r; for (let k = -n; k <= n; k++) { const x = P.x + q.x + q.ux * q.h * k - p.x, z = P.z + q.z + q.uz * q.h * k - p.z, l = Math.hypot(x, z); if (l >= w || l < 0.01) continue; const m = (w - l) * 0.8 / l; q.x += x * m; q.z += z * m; } }
    if (!L && a.surf && rock) for (let k = 0; k < 4; k++) { const g = k & 1 ? -1 : 1, e = (k < 2 ? q.h + q.r * 0.85 : q.r * 0.85) * g, dx = k < 2 ? q.ux : -q.uz, dz = k < 2 ? q.uz : q.ux, h = G.heightOf(a.surf, P.x + q.x + dx * e, P.z + q.z + dz * e) - P.y - 0.75; if (h > 0) { const m = Math.min(0.25, h * 0.4) * g; q.x -= dx * m; q.z -= dz * m; } }   // (the ground rises there faster than it could step: a wall)
    const most = MOST / (1 + a.mass * 0.08), d = Math.hypot(q.x, q.z); if (d > most) { q.x *= most / d; q.z *= most / d; }
    if (L) { const f = a.linkFrom, t = a.linkTo, l = Math.hypot(t.x - f.x, t.z - f.z) || 1, nx = (t.z - f.z) / l, nz = -(t.x - f.x) / l, off = (P.x - f.x) * nx + (P.z - f.z) * nz, side = q.x * nx + q.z * nz, w = Math.max(0, (L.user && L.user.width ? L.user.width : 1) - q.r * 0.8), to = clamp(off + side, -w, w) - off - side; q.x += nx * to; q.z += nz * to; }
  }
  /** shown there, with its feet on what is under them — if that is the ground it stands on, and not the foot or the top of a cliff */
  land(a, q, dt) {
    const G = this.stage.ground, P = a.pos, S = a.shift, L = a.link; let y = 0;
    if (L && L.enabled !== false) { const f = a.linkFrom, t = a.linkTo, l = Math.hypot(t.x - f.x, t.z - f.z) || 1, u = Math.min(1, a.linkT) + (S.x * (t.x - f.x) + S.z * (t.z - f.z)) / (l * l), ya = f.surf.heightAt(f.x, f.z), yb = t.surf.heightAt(t.x, t.z), v = clamp(u, 0, 1); y = S.y = (L.user && L.user.yAt ? L.user.yAt(v, ya, yb) : ya + (yb - ya) * v) - P.y; }   // (who falls on a deck lies on it, whatever the ground far below it is)
    else if (a.surf) { const h0 = G.heightOf(a.surf, P.x, P.z); for (let k = 0; ; k++) { y = G.heightOf(a.surf, P.x + q.x, P.z + q.z) - h0; if (y > -0.9 && y < 0.7) break; q.x *= 0.5; q.z *= 0.5; if (k > 1) { q.x = q.z = 0; y = 0; break; } } y = G.heightOf(a.surf, P.x + S.x, P.z + S.z) - h0; if (!(y > -1.2 && y < 1.2)) y = 0;
      for (const b of q.low) { const t = b.topY() - P.y; if (t > y && this.stage.physics.pointDist(b, P.x + S.x, P.y + t - 0.05, P.z + S.z, _n) < 0.12) y = t; } }   // (a timber on the ground: it treads on it, not through it)
    const dx = (q.x - S.x) * (1 - Math.exp(-EASE * dt)), dz = (q.z - S.z) * (1 - Math.exp(-EASE * dt)), k = Math.min(1, (PACE * dt) / (Math.hypot(dx, dz) || 1)); S.x += dx * k; S.z += dz * k; S.y = damp(S.y, y, 16, dt);
  }
  /** those in the air: over whatever stands in the way, and no two at one height in one place */
  fly(F, dt) {
    for (const a of F) { const q = a.elbow, P = a.pos, s = Math.sin(a.yaw), c = Math.cos(a.yaw), r = q.r; let top = -1e9; for (const d of AHEAD) top = Math.max(top, this.over(P.x + s * d, P.z + c * d, r, a)); q.need = Math.min(6, Math.max(0, top + AIR - P.y)); if (q.y < q.need) q.y = q.need; }
    for (let it = 0; it < 3; it++) for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) { const a = F[i], b = F[j], A = a.elbow, B = b.elbow, dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, R = (A.far + B.far) * 0.8; if (dx * dx + dz * dz > R * R) continue; const dy = a.pos.y + A.y - b.pos.y - B.y, g = THICK - Math.abs(dy); if (g <= 0) continue; const m = (dy >= 0 ? g : -g) * 0.5; A.y = Math.max(A.need - 0.2, A.y + m); B.y = Math.max(B.need - 0.2, B.y - m); }
    for (const a of F) { const q = a.elbow, S = a.shift; S.x = damp(S.x, 0, 4, dt); S.z = damp(S.z, 0, 4, dt); S.y = damp(S.y, clamp(q.y, -1, 6), q.y > S.y ? 3.2 : 1.8, dt); }
  }
}
/** two bodies on the ground, as far apart as their outlines need */
function part(a, b) {
  const A = a.elbow, B = b.elbow; nearest(a.pos.x + A.x - b.pos.x - B.x, a.pos.z + A.z - b.pos.z - B.z, A, B, a.id < b.id ? 1 : -1); const g = A.r + B.r + GAP - _c.d; if (g <= 0) return;
  const k = B.m / (A.m + B.m), m = g * 0.7; A.x += _c.x * m * k; A.z += _c.z * m * k; B.x -= _c.x * m * (1 - k); B.z -= _c.z * m * (1 - k);
}
/** the shortest way from body B's middle line to A's, A standing at (rx, rz) from B: its direction and length → _c. (Lines that cross, or lie in one another: off to the side of the longer one) */
function nearest(rx, rz, A, B, way) {
  const b = A.ux * B.ux + A.uz * B.uz, d = A.ux * rx + A.uz * rz, e = B.ux * rx + B.uz * rz, D = 1 - b * b; let s = D > 0.02 ? (b * e - d) / D : (Math.max(-A.h, -d - B.h) + Math.min(A.h, -d + B.h)) / 2; s = clamp(s, -A.h, A.h);
  const t = clamp(b * s + e, -B.h, B.h); s = clamp(b * t - d, -A.h, A.h); const x = rx + A.ux * s - B.ux * t, z = rz + A.uz * s - B.uz * t, l = Math.hypot(x, z);
  if (l > 0.03) { _c.x = x / l; _c.z = z / l; _c.d = l; return; }
  const O = A.h > B.h ? A : B, nx = -O.uz, nz = O.ux, k = rx * nx + rz * nz, g = k > 0.01 ? 1 : k < -0.01 ? -1 : way; _c.x = nx * g; _c.z = nz * g; _c.d = l;
}
