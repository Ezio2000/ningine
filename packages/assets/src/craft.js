// Shared craft helpers of the library's hand-built meshes: one geometry per key, a vertical two-tone shade, and the noise every model is roughened with.
import * as N from 'ningine';
const { THREE } = N;
export const TAU = Math.PI * 2;
export const noise = new N.Noise(77);
const geos = new Map();
export const G = (key, make) => { let g = geos.get(key); if (!g) geos.set(key, (g = make())); return g; };
export const shadeY = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
