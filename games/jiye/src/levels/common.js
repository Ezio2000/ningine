// shared helpers for level terrain authoring
import * as N from 'ningine';
export const ss = N.smoothstep, lerp = N.lerp, clamp = N.clamp;
/** smooth radial bump 0..1 */
export const bump = (x, z, cx, cz, r) => { const d = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r); return d >= 1 ? 0 : (1 - d) * (1 - d); };
/** plateau mask with noisy edge: 1 inside radius r, falling to 0 over `edge` */
export const mesa = (c, x, z, cx, cz, r, edge = 2.5, wob = 2.5, f = 0.09) => ss(r + edge, r, Math.hypot(x - cx, z - cz) + c.noise.n2(x * f + cx, z * f - cz) * wob);
const _pd = {};
/** distance to polyline (shared scratch result) */
export const pdist = (pts, x, z) => N.polyDist(pts, x, z, _pd);
/** carve a channel along a polyline: returns blend factor 0..1 (1 at centre) */
export const channel = (pts, x, z, half, bank) => 1 - ss(half, half + bank, pdist(pts, x, z).d);
/** distant mountains outside the play rect */
export const vista = (c, x, z, { start = 3, rise = 8, peak = 46, f = 0.011, base = 0, ridge = 1 } = {}) => { const b = c.border(x, z); if (b <= start) return 0; const k = ss(start, start + 55, b); return k * (rise + (ridge ? c.noise.ridge2(x * f, z * f, 4) : c.noise.fbm2(x * f, z * f, 4) * 0.5 + 0.5) * peak * ss(10, 120, b)) + base * k; };
/** blob mask sdf (negative inside) for islands: union of circles with noisy rim */
export const blobMask = (circles, wob = 1.6, f = 0.12) => (c) => (x, z) => { let d = 1e9; for (const [cx, cz, r] of circles) d = N.smin(d, Math.hypot(x - cx, z - cz) - r, 3.5); return d + c.noise.n2(x * f, z * f) * wob; };
export const rectOf = (circles, pad = 3) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [cx, cz, r] of circles) { x0 = Math.min(x0, cx - r); z0 = Math.min(z0, cz - r); x1 = Math.max(x1, cx + r); z1 = Math.max(z1, cz + r); } return [Math.floor(x0 - pad), Math.floor(z0 - pad), Math.ceil(x1 - x0 + pad * 2), Math.ceil(z1 - z0 + pad * 2)]; };

/** floating island definition from circles: gentle domed top with noise */
export const isle = (circles, y, { wob = 1.4, amp = 0.5, dome = 0.6, depth = 12, skirt = 5, thickness = 4, flatBottom = 0, splat = null } = {}) => ({
  circles, y, mask: blobMask(circles, wob), rect: rectOf(circles, 4), thickness, depth, skirt, flatBottom, splat,
  height: (x, z, c) => { let d = 1e9; for (const [cx, cz, r] of circles) d = Math.min(d, (Math.hypot(x - cx, z - cz) - r) / r); return y + c.noise.fbm2(x * 0.09 + y, z * 0.09, 3) * amp + N.sat(-d) * dome; },
});
/** rounded-box mask (for built platforms) with a chipped edge */
export const boxMask = (cx, cz, hx, hz, wob = 0.35, r = 1.2) => (c) => (x, z) => { const dx = Math.abs(x - cx) - hx + r, dz = Math.abs(z - cz) - hz + r; return Math.min(Math.max(dx, dz), 0) + Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) - r + c.noise.n2(x * 0.6, z * 0.6) * wob; };
export const inPlay = (S, m = 0) => [-S.W / 2 + m, -S.D / 2 + m, S.W - m * 2, S.D - m * 2];

// wave shorthand: w('nib', count, gap, spawnIndex, delay, extra)
export const w = (t, n, gap = 1, sp = 0, delay = 0, extra = {}) => ({ t, n, gap, sp, delay, ...extra });

// themes live in the asset library; levels pick one (and may adjust a copy)
export { THEMES } from '@ningine/assets';
