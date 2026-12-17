// Shared craft helpers of the library's hand-built meshes: one geometry per key, a vertical two-tone shade, and the noise every model is roughened with.
import * as N from 'ningine';
const { THREE } = N;
export const TAU = Math.PI * 2;
export const noise = new N.Noise(77);
const geos = new Map();
export const G = (key, make) => { let g = geos.get(key); if (!g) geos.set(key, (g = make())); return g; };
export const shadeY = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
/** a thin torus-like ring of radius r */
export function ringGeo(r, tr = 0.03) { return G('ring' + r + tr, () => { const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU; pts.push([Math.cos(a) * r, 0, Math.sin(a) * r]); } const g = N.tube(pts, tr, 5, { capStart: false, capEnd: false }); N.paint(g, () => 0xffe6a0); N.glow(g, 0.5); return g; }); }
