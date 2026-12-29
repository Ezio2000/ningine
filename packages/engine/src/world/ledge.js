// ningine/world/ledge — where the ground steps. A step is a stretch of country that lies so much higher than what is round it, sheer along its rim but where a way leads up; the banks of a stream are one
// (everything that is not the stream), and so is a cliff. It is said once, by its outline, and three things follow from that: what it adds to a world's height, where one can walk (Stage.walkCost: no
// ramp, no way up), and where along its rim the pieces of its face stand and the grass hangs over (`faces`, `fringe`). What those pieces look like is not known here.
import { angleDelta, clamp, lerp, sat, smoothstep } from '../core/math.js';

/** how far (x, z) lies outside a closed outline [[x, z], …] (inside it: below 0) → a function (x, z, noise) for Step. round: how much of its corners is taken off; wob, f: how far its rim wavers, and how often */
export function area(pts, { round = 0.8, wob = 0.35, f = 0.3 } = {}) {
  const n = pts.length; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return (x, z, noise) => {
    const far = Math.max(x0 - x, x - x1, z0 - z, z - z1); if (far > 6) return far;   // (nobody asks how far off it is from so far off)
    let d = Infinity, s = 1; for (let i = 0, j = n - 1; i < n; j = i++) { const [ax, az] = pts[i], [bx, bz] = pts[j], ex = bx - ax, ez = bz - az, wx = x - ax, wz = z - az, t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1), qx = wx - ex * t, qz = wz - ez * t; d = Math.min(d, qx * qx + qz * qz); const a = z >= az, b = z < bz, c = ex * wz > ez * wx; if ((a && b && c) || (!a && !b && !c)) s = -s; }
    return s * Math.sqrt(d) - round + (wob && noise ? (noise.n2(x * f, z * f) + 0.4 * noise.n2(x * f * 2.7 + 9, z * f * 2.7)) * wob : 0);
  };
}
/** both together, and one without the other, of such functions; and one of them turned inside out */
export const both = (...m) => (x, z, c) => { let d = Infinity; for (const f of m) d = Math.min(d, f(x, z, c)); return d; };
export const without = (a, b) => (x, z, c) => Math.max(a(x, z, c), -b(x, z, c));
export const outside = (a) => (x, z, c) => -a(x, z, c);

export class Step {
  /**
   * mask(x, z, noise): how far outside the higher ground a point is; h: how much higher that is (or h(x, z)). ways: [[x, z, r], …] where one can get up: within r of there the step is a slope, `run` long.
   * sheer: how wide the wall itself is in plan; back: how far behind the rim it stands (its face is drawn before it); from: how high the lower side lies (below 0: it is a hollow in the country, and the country is what is higher)
   */
  constructor({ mask, h = 0.8, ways = [], run = null, sheer = 0.3, back = 0.14, from = 0 }) { Object.assign(this, { mask, h, ways, sheer, back, from }); this.run = run ?? (typeof h === 'number' ? Math.max(1.6, h * 2.4) : 2.4); }
  high(x, z) { return typeof this.h === 'number' ? this.h : this.h(x, z); }
  /** how much of a slope it is there, 0 … 1 */
  way(x, z) { let k = 0; for (const [a, b, r] of this.ways) k = Math.max(k, 1 - smoothstep(r * 0.62, r, Math.hypot(x - a, z - b))); return k; }
  /** what it adds to the height of the ground there */
  at(x, z, noise) { return this.from + this._at(x, z, noise); }
  _at(x, z, noise) {
    const d = this.mask(x, z, noise), R = this.run; if (d > R * 0.4) return 0; const h = this.high(x, z); if (d < -R) return h; const k = this.ways.length ? this.way(x, z) : 0, up = 1 - smoothstep(-this.back - this.sheer, -this.back, d); if (!(k > 0)) return h * up; const t = sat((R * 0.35 - d) / (R * 1.35)); return h * lerp(up, 0.5 * (t + t * t * (3 - 2 * t)), k);
  }
  /** 1 on top of it, 0 beside it (no wall between: for what lies on the ground) */
  on(x, z, noise) { return this.mask(x, z, noise) < -this.back ? 1 : 0; }
  /** its rim, as lines: [[[x, z], …], …], traced over a rect [x0, z0, w, d] on squares `cell` wide, the higher ground always to the same side */
  rim(noise, [x0, z0, w, d], cell = 0.4) {
    const nx = Math.ceil(w / cell) + 1, nz = Math.ceil(d / cell) + 1, S = new Float32Array(nx * nz); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) S[j * nx + i] = this.mask(x0 + i * cell, z0 + j * cell, noise) || 1e-6;
    const next = new Map(), at = new Map(), cut = (i, j, k) => { const key = (j * nx + i) * 2 + k; if (!at.has(key)) { const a = S[j * nx + i], b = k ? S[(j + 1) * nx + i] : S[j * nx + i + 1], t = a / (a - b); at.set(key, [x0 + (i + (k ? 0 : t)) * cell, z0 + (j + (k ? t : 0)) * cell]); } return key; };
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = S[j * nx + i] < 0, b = S[j * nx + i + 1] < 0, c = S[(j + 1) * nx + i + 1] < 0, e = S[(j + 1) * nx + i] < 0, m = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (e ? 8 : 0); if (m === 0 || m === 15) continue; const T = () => cut(i, j, 0), R = () => cut(i + 1, j, 1), B = () => cut(i, j + 1, 0), L = () => cut(i, j, 1), go = (p, q) => next.set(p, q);
      if (m === 1) go(L(), T()); else if (m === 2) go(T(), R()); else if (m === 3) go(L(), R()); else if (m === 4) go(R(), B()); else if (m === 5) { go(L(), T()); go(R(), B()); } else if (m === 6) go(T(), B()); else if (m === 7) go(L(), B()); else if (m === 8) go(B(), L()); else if (m === 9) go(B(), T()); else if (m === 10) { go(T(), R()); go(B(), L()); } else if (m === 11) go(B(), R()); else if (m === 12) go(R(), L()); else if (m === 13) go(R(), T()); else if (m === 14) go(T(), L());
    }
    const heads = new Set(next.keys()); for (const v of next.values()) heads.delete(v); const out = [], walk = (k) => { const l = []; while (k !== undefined && next.has(k)) { l.push(at.get(k)); const q = next.get(k); next.delete(k); k = q; } if (k !== undefined) l.push(at.get(k)); if (l.length > 1) out.push(l); }; for (const k of heads) walk(k); while (next.size) walk(next.keys().next().value); return out;
  }
  /** along its rim, every `gap` metres: fn(x, z, nx, nz: which way is down, k: how much of a slope it is there) */
  along(noise, rect, gap, fn) {
    const g = (x, z) => { const e = 0.35, a = this.mask(x + e, z, noise) - this.mask(x - e, z, noise), b = this.mask(x, z + e, noise) - this.mask(x, z - e, noise), l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    for (const L of this.rim(noise, rect)) { let long = 0; for (let i = 1; i < L.length; i++) long += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); if (long < gap * 0.8) continue; const n = Math.max(1, Math.round(long / gap)), step = long / n; let left = step / 2; for (let i = 1; i < L.length; i++) { const [ax, az] = L[i - 1], [bx, bz] = L[i], l = Math.hypot(bx - ax, bz - az) || 1e-6; for (left -= l; left <= 0; left += step) { const t = 1 + left / l, x = lerp(ax, bx, t), z = lerp(az, bz, t), [nx, nz] = g(x, z); fn(x, z, nx, nz, this.way(x, z)); } } }
  }
}
/**
 * The pieces that make a step's face. A piece is `wide` metres of wall, `high` metres high, that looks toward +z, its top at y = high, and reaches back into the hill: it is stood along the rim as high as the
 * ground steps there, and all of it larger where that is more than it was made for (`tall`). Where the rim turns too sharply for two of them to meet a narrower one stands between.
 * most: no piece is higher than that (where there is nothing below). yAt(x, z): the ground; kinds: how many different pieces there are → [{kind, x, y, z, rot, s: [x, y, z]}, …]
 */
export function faces(step, { noise, rect, yAt, rng, kinds = 3, wide = 1.95, high = 1, tall = 1.25, deep = 1, sink = 0, most = Infinity }) {
  const out = []; let last = -1, h = 0, m = 0; step.along(noise, rect, 0.8, (x, z) => { h += step.high(x, z); m++; }); if (!m) return out; const k = Math.max(1, Math.pow(h / m / tall, 0.86)), was = { x: 1e9, z: 1e9, a: 0 }, put = (x, z, nx, nz, way, w, back = 0) => {
    if (way > 0.42) return; const top = yAt(x - nx * 0.75, z - nz * 0.75), low = Math.max(top - most, Math.min(yAt(x + nx * 0.35, z + nz * 0.35), top - 0.1)), sy = top - low; if (sy < 0.18) return; let kind = Math.floor(rng.next() * kinds); if (kind === last && kinds > 1) kind = (kind + 1) % kinds; last = kind;
    out.push({ kind, x: x + nx * (0.02 - back), z: z + nz * (0.02 - back), y: low - sink * sy, rot: Math.atan2(nx, nz) + rng.range(-0.06, 0.06), s: [k * w * rng.range(1.0, 1.1), (sy / high) * (1 + sink), k * deep * rng.range(0.95, 1.08)] });
  }; step.along(noise, rect, wide * k, (x, z, nx, nz, way) => {
    const a = Math.atan2(nx, nz), d = Math.hypot(x - was.x, z - was.z); if (d < wide * k * 1.3 && Math.abs(angleDelta(was.a, a)) > 0.62) { const m = was.a + angleDelta(was.a, a) / 2, ux = Math.sin(m), uz = Math.cos(m), out_ = ((x - was.x) * uz - (z - was.z) * ux) * angleDelta(was.a, a) < 0 ? 0 : 0.1; let px = (x + was.x) / 2, pz = (z + was.z) / 2; for (let i = 0; i < 4; i++) { const q = step.mask(px, pz, noise); px -= ux * q; pz -= uz * q; } put(px, pz, ux, uz, way, 0.55, out_ * k); }
    put(x, z, nx, nz, way, 1); was.x = x; was.z = z; was.a = a;
  }); return out;
}
/** where grass hangs over the rim of a step → [{x, y, z, out: which way is down, as a turn}, …], about so many to a metre. band: from how far behind it to how far */
export function fringe(step, { noise, rect, yAt, rng, many = 6, where = null, band = [-0.14, 0.46] }) {
  const out = []; step.along(noise, rect, 1 / many, (x, z, nx, nz, way) => { if (way > 0.5) return; const b = rng.range(band[0], band[1]), y = yAt(x - nx * 0.8, z - nz * 0.8), p = [x - nx * b, z - nz * b]; if (y - yAt(x + nx * 0.4, z + nz * 0.4) < 0.2 || (where && !where(p[0], p[1], y))) return; out.push({ x: p[0], y: y + 0.01, z: p[1], out: Math.atan2(nx, nz) + rng.range(-0.55, 0.55) }); }); return out;
}
