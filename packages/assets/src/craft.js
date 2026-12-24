// Shared craft helpers of the library's hand-built meshes: one geometry per key, a vertical two-tone shade, and the noise every model is roughened with.
import * as N from 'ningine';
const { THREE } = N;
export const TAU = Math.PI * 2;
export const noise = new N.Noise(77);
const geos = new Map();
/** one geometry per key. shade: how dark its corners are baked (N.occlude); 0 for what shines, floats or rolls */
export const G = (key, make, shade = 0.7) => { let g = geos.get(key); if (!g) { g = make(); if (shade) N.occlude(g, { strength: shade }); geos.set(key, g); } return g; };
/** a piece for a model: a geometry with its paint (colour or function) and its glow */
export const part = (g, c, gl = 0) => { N.paint(g, typeof c === 'function' ? c : () => c); N.glow(g, gl); return g; };
/** a course of n dressed blocks laid in a ring from r0 to r1, y0 up to y1, with open joints; tone(i) → colour. heave(i, a) → what time has done to the block at angle a: null (it is gone), or [how far it has risen, how far it leans outward, how far to its side, how much of its length is left] */
export function courseGeo(n, r0, r1, y0, y1, tone, { bevel = 0.035, gap = 0.03, a0 = 0, seg = 4, heave = null } = {}) {
  const parts = [], rm = (r0 + r1) / 2, da = TAU / n, w = da * rm - gap;
  for (let i = 0; i < n; i++) { const h = heave ? heave(i, a0 + i * da) : [0, 0, 0, 1]; if (!h) continue; const g = N.softBox(w * h[3], y1 - y0, r1 - r0, { bevel, seg }), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const a = a0 + i * da + (p.getX(k) / rm), r = rm + p.getZ(k); p.setXYZ(k, Math.cos(a) * r, p.getY(k) + (y0 + y1) / 2 + noise.n2(i * 3.1, r0) * 0.018, Math.sin(a) * r); } const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = t; } g.computeVertexNormals(); part(g, tone(i)); if (heave) { const a = a0 + i * da; N.xform(g, { r: [0, a, 0] }); N.xform(g, { t: [-rm, -y1, 0] }); N.xform(g, { r: [h[2], 0, h[1]] }); N.xform(g, { t: [rm, y1 + h[0], 0] }); N.xform(g, { r: [0, -a, 0] }); } parts.push(g); }
  return N.merge(parts);
}
export const shadeY = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
/** a band of metal round something solid (a pedestal's waist), radius r */
export function bandGeo(r, tr = 0.03) { return G('band' + r + tr, () => { const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU; pts.push([Math.cos(a) * r, 0, Math.sin(a) * r]); } const g = N.tube(pts, tr, 5, { capStart: false, capEnd: false }); N.paint(g, () => 0xffe6a0); N.glow(g, 0.5); return g; }, 0); }
/** n small shards set on a circle of radius r: turn the mesh and they circle whatever floats at its middle. (What attends a crystal in this library is matter in orbit — never a hoop of light) */
export function orbitGeo(r, n = 3, s = 0.07) { return G('orbit' + r + n + s, () => { const parts = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 0.8 + 0.4 * ((i * 7) % 3) / 2; let g = new THREE.OctahedronGeometry(s * k, 0); g.deleteAttribute('uv'); g = N.facet(g); N.xform(g, { s: [0.62, 1.5, 0.62] }); N.xform(g, { r: [0.5 * Math.sin(i * 2.3), a, 0.4 * Math.cos(i * 1.7)] }); N.xform(g, { t: [Math.cos(a) * r, 0, Math.sin(a) * r] }); parts.push(g); } const g = N.merge(parts); N.paint(g, () => 0xffe6a0); N.glow(g, 0.5); return g; }, 0); }
