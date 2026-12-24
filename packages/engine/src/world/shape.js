// ningine/world/shape — the vocabulary a world definition's `height`, `splat` and `islands` are written in: bumps, mesas, channels along a polyline,
// far mountains, blob and box masks, floating islands. Pure functions of (x, z) and the level context `c` ({noise, W, D, border}: see stage.levelCtx);
// they know nothing of any game, and one world may use them in any mixture.
import { smoothstep, sat, smin, polyDist, polyFar } from '../core/math.js';

const ss = smoothstep, _pd = {};
/** smooth radial bump 0..1 */
export const bump = (x, z, cx, cz, r) => { const d = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r); return d >= 1 ? 0 : (1 - d) * (1 - d); };
/** plateau mask with a noisy edge: 1 inside radius r, falling to 0 over `edge` */
export const mesa = (c, x, z, cx, cz, r, edge = 2.5, wob = 2.5, f = 0.09) => { const d = Math.hypot(x - cx, z - cz); if (edge > 0) { const w = Math.abs(wob) * 1.2; if (d - w > r + edge) return 0; if (d + w < r) return 1; } return ss(r + edge, r, d + c.noise.n2(x * f + cx, z * f - cz) * wob); };   // (its edge is only asked for where it can be)
/** distance to a polyline (a shared scratch result: read it before the next call) */
export const pdist = (pts, x, z) => polyDist(pts, x, z, _pd);
/** a channel carved along a polyline → blend factor 0..1 (1 at its middle) */
export const channel = (pts, x, z, half, bank) => (polyFar(pts, x, z, half + bank + 1e-3) ? 0 : 1 - ss(half, half + bank, pdist(pts, x, z).d));
/** distant mountains outside the play rect */
export const vista = (c, x, z, { start = 3, rise = 8, peak = 46, f = 0.011, base = 0, ridge = 1 } = {}) => { const b = c.border(x, z); if (b <= start) return 0; const k = ss(start, start + 55, b), far = ss(10, 120, b); return k * (rise + (far > 0 ? (ridge ? c.noise.ridge2(x * f, z * f, 4) : c.noise.fbm2(x * f, z * f, 4) * 0.5 + 0.5) * peak * far : 0)) + base * k; };   // (no peaks yet in the foothills)
/** blob mask sdf (negative inside) for islands: a union of circles [[cx, cz, r], …] with a noisy rim */
export const blobMask = (circles, wob = 1.6, f = 0.12) => (c) => (x, z) => { let d = 1e9; for (const [cx, cz, r] of circles) d = smin(d, Math.hypot(x - cx, z - cz) - r, 3.5); return d + c.noise.n2(x * f, z * f) * wob; };
/** the rect [x0, z0, w, d] that holds a set of circles */
export const rectOf = (circles, pad = 3) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [cx, cz, r] of circles) { x0 = Math.min(x0, cx - r); z0 = Math.min(z0, cz - r); x1 = Math.max(x1, cx + r); z1 = Math.max(z1, cz + r); } return [Math.floor(x0 - pad), Math.floor(z0 - pad), Math.ceil(x1 - x0 + pad * 2), Math.ceil(z1 - z0 + pad * 2)]; };
/** a floating island (an entry of a world's `islands`) from circles: a gently domed top with noise, at height y */
export const isle = (circles, y, { wob = 1.4, amp = 0.5, dome = 0.6, depth = 12, skirt = 5, thickness = 4, flatBottom = 0, splat = null } = {}) => ({
  circles, y, mask: blobMask(circles, wob), rect: rectOf(circles, 4), thickness, depth, skirt, flatBottom, splat,
  height: (x, z, c) => { let d = 1e9; for (const [cx, cz, r] of circles) d = Math.min(d, (Math.hypot(x - cx, z - cz) - r) / r); return y + c.noise.fbm2(x * 0.09 + y, z * 0.09, 3) * amp + sat(-d) * dome; },
});
/** rounded-box mask (for built platforms) with a chipped edge */
export const boxMask = (cx, cz, hx, hz, wob = 0.35, r = 1.2) => (c) => (x, z) => { const dx = Math.abs(x - cx) - hx + r, dz = Math.abs(z - cz) - hz + r; return Math.min(Math.max(dx, dz), 0) + Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) - r + c.noise.n2(x * 0.6, z * 0.6) * wob; };
/** the play rect of a stage, pulled in by a margin: [x0, z0, w, d] (for scatter helpers) */
export const playRect = (S, m = 0) => [-S.W / 2 + m, -S.D / 2 + m, S.W - m * 2, S.D - m * 2];
