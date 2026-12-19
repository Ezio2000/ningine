// Shared craft helpers of the library's hand-built meshes: one geometry per key, a vertical two-tone shade, and the noise every model is roughened with.
import * as N from 'ningine';
const { THREE } = N;
export const TAU = Math.PI * 2;
export const noise = new N.Noise(77);
const geos = new Map();
export const G = (key, make) => { let g = geos.get(key); if (!g) geos.set(key, (g = make())); return g; };
export const shadeY = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
/** a band of metal round something solid (a pedestal's waist), radius r */
export function bandGeo(r, tr = 0.03) { return G('band' + r + tr, () => { const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU; pts.push([Math.cos(a) * r, 0, Math.sin(a) * r]); } const g = N.tube(pts, tr, 5, { capStart: false, capEnd: false }); N.paint(g, () => 0xffe6a0); N.glow(g, 0.5); return g; }); }
/** n small shards set on a circle of radius r: turn the mesh and they circle whatever floats at its middle. (What attends a crystal in this library is matter in orbit — never a hoop of light) */
export function orbitGeo(r, n = 3, s = 0.07) { return G('orbit' + r + n + s, () => { const parts = []; for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 0.8 + 0.4 * ((i * 7) % 3) / 2; let g = new THREE.OctahedronGeometry(s * k, 0); g.deleteAttribute('uv'); g = N.facet(g); N.xform(g, { s: [0.62, 1.5, 0.62] }); N.xform(g, { r: [0.5 * Math.sin(i * 2.3), a, 0.4 * Math.cos(i * 1.7)] }); N.xform(g, { t: [Math.cos(a) * r, 0, Math.sin(a) * r] }); parts.push(g); } const g = N.merge(parts); N.paint(g, () => 0xffe6a0); N.glow(g, 0.5); return g; }); }
