// Rocks — rock and crystal archetypes for scattering, the throwable boulder, stalagmites, floating sky rocks.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, G } from '../craft.js';
import { blob, merge, paint, xform, facet, lathe, RNG } from 'ningine';
import { mat, rockMat, withOutline } from '../materials/materials.js';
import { groundTex } from '../textures/textures.js';
import { EL } from '../themes/elements.js';
const pnoise = new N.Noise(303);
const shadeP = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
/** rock archetype geometry (noise-displaced, optionally faceted) */
export function rockGeometry(noise, seed, { faceted = true, squash = [1, 0.7, 1], amp = 0.38, detail = 2, colors = [0x6f7486, 0xa9afbf], cuts = 7, moss = null } = {}) {
  const rng = new RNG(seed * 97 + 3), parts = [], n = 1 + (seed % 3 === 0 ? 2 : seed % 3 === 1 ? 1 : 0);
  for (let j = 0; j < n; j++) { // a main mass with one or two companions leaning on it
    const sc = j ? rng.range(0.42, 0.62) : 1; let g = blob(sc, detail, noise, amp * 0.7, 1.1, [squash[0] * rng.range(0.85, 1.15), squash[1] * (j ? 0.9 : 1), squash[2] * rng.range(0.85, 1.15)], seed * 3.1 + j * 7);
    const p = g.attributes.position, pl = []; for (let k = 0; k < cuts; k++) { const a = rng.next() * TAU, e = rng.range(-0.15, 0.9), nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e); pl.push([nx, ny, nz, sc * squash[1] * rng.range(0.55, 0.85) * (0.6 + 0.4 * Math.abs(ny)) + sc * (1 - Math.abs(ny)) * rng.range(0.25, 0.45)]); }
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [nx, ny, nz, d] of pl) { const o = x * nx + y * ny + z * nz - d; if (o > 0) { x -= nx * o; y -= ny * o; z -= nz * o; } } p.setXYZ(i, x, y, z); }
    if (j) { const a = rng.next() * TAU; xform(g, { r: [rng.range(-0.3, 0.3), rng.next() * 6, rng.range(-0.3, 0.3)] }); xform(g, { t: [Math.cos(a) * 0.95, -0.22, Math.sin(a) * 0.95] }); }
    parts.push(g);
  }
  let g = n > 1 ? merge(parts) : parts[0]; if (faceted) g = facet(g); else g.computeVertexNormals();
  const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cM = moss ? new THREE.Color(moss) : null, c = new THREE.Color();
  paint(g, (x, y, z, nx, ny) => { const band = 0.92 + 0.08 * Math.sin(y * 11 + x * 2), k = Math.min(1, Math.max(0, ny * 0.62 + 0.36 + y * 0.18)); c.copy(cA).lerp(cB, k * k * (3 - 2 * k)).multiplyScalar(band); if (cM && ny > 0.72 && noise.n3(x * 1.6, y, z * 1.6) > -0.15) c.lerp(cM, 0.75); return c; }); return g;
}

/** a cluster of six-sided prisms with faceted points */
export function crystalGeometry(seed, { n = 5, h = 1.6, colors = [0x7a5cff, 0xc8b0ff] } = {}) {
  const rng = new RNG(seed), geos = [], cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const hh = h * rng.range(0.42, 1) * (i === 0 ? 1.2 : 1), r = hh * rng.range(0.11, 0.17), tip = hh * rng.range(0.2, 0.32);
    let g = lathe([[0, -0.2], [r * 1.05, -0.2], [r * 0.92, hh * 0.5], [r * 0.86, hh - tip], [r * 0.3, hh - tip * 0.25], [0, hh]], 6); g.scale(1, 1, rng.range(0.7, 1)); g.deleteAttribute('uv'); g = facet(g);
    const a = rng.next() * TAU, tilt = i === 0 ? 0.08 : rng.range(0.25, 0.75), d = i === 0 ? 0 : rng.range(0.14, 0.36) * h;
    xform(g, { r: [Math.cos(a) * tilt, rng.next() * 3, Math.sin(a) * tilt] }); xform(g, { t: [Math.sin(a) * d, -0.1, -Math.cos(a) * d] });
    paint(g, (x, y, z, nx, ny) => c.copy(cA).lerp(cB, Math.min(1, Math.max(0, y / (h * 1.1) * 0.7 + (nx + ny) * 0.22 + 0.12)))); geos.push(g);
  }
  const g = merge(geos); const gl = new Float32Array(g.attributes.position.count); const p = g.attributes.position; for (let i = 0; i < gl.length; i++) gl[i] = Math.min(1, Math.max(0, p.getY(i) / h)) * 0.8; g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
  return g;
}

/** el: the element a boulder has taken on — the cracks in it glow with it */
export function boulderMesh(ctx, r = 0.8, seed = 1, el = null) {
  const e = el ? EL[el] : null, vein = (x, y, z) => noise.n3(x * 2.2, y * 2.2, z * 2.2) > 0.25;
  const g = G('boulder' + r + seed + (el || ''), () => { const b = N.blob(r, 2, noise, 0.16, 1.3, [1, 0.94, 1], seed * 3.7), tint = e ? new THREE.Color(e.hi) : null;
    N.paint(b, (x, y, z, nx, ny) => { if (e && vein(x, y, z)) return new THREE.Color(e.color); const c = new THREE.Color(0xffffff).multiplyScalar((0.78 + 0.22 * N.sat(ny * 0.5 + 0.5)) * (0.92 + 0.08 * Math.sin(y * 9 + x * 3)) * (vein(x, y, z) ? 0.86 : 1)); return e ? c.lerp(tint, 0.22) : c; });
    if (e) N.glow(b, (x, y, z) => (vein(x, y, z) ? 1 : 0)); return b; });
  const m = withOutline(new THREE.Mesh(g, e ? mat(ctx, 'rock' + el, () => N.toon(ctx.atm, { vertexColors: true, map: groundTex('rock', ['#6c6a80', '#8e8ca2', '#b8b6c6', '#e8dcc8'], 23), triplanar: 0.6, rim: 0.55, rimColor: e.hi, emissive: e.color, outline: 0.02, outlineColor: 0x2c2a3c })) : rockMat(ctx))); m.castShadow = true; return m;
}
/** stalagmite / stalactite cluster */
export function spikeGeo(seed = 1, h = 4, colors = [0x2a2644, 0x7c74b0]) {
  const rng = new N.RNG(seed), parts = [];
  for (let i = 0; i < 4; i++) { const hh = h * rng.range(0.35, 1) * (i ? 0.8 : 1), r = hh * rng.range(0.14, 0.22), ox = i ? rng.range(-1, 1) * h * 0.22 : 0, oz = i ? rng.range(-1, 1) * h * 0.22 : 0; const g = N.lathe(N.smoothPts([[0, -0.3], [r * 1.3, -0.3], [r, hh * 0.2], [r * 0.6, hh * 0.6], [r * 0.2, hh * 0.92], [0, hh]], 3), 7), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const n = pnoise.n3(p.getX(k) * 1.5 + seed, p.getY(k) * 0.8, p.getZ(k) * 1.5) * r * 0.3; p.setX(k, p.getX(k) + n + ox); p.setZ(k, p.getZ(k) + n + oz); } g.computeVertexNormals(); parts.push(g); }
  const g = N.merge(parts); N.paint(g, shadeP(colors[0], colors[1], 0, h)); return N.facet(g);
}
/** a chunk of floating rock with a grassy cap (sky vistas): a turfed crown that hangs over its edge, and a ragged root of rock below. Painted to be multiplied by a rock texture of mean brightness `mean` */
export function skyRockGeo(seed = 1, r = 3, top = 0x5cb45a, rock = [0x5c5874, 0xc8c0d0], mean = 0.62) {
  const g = N.blob(1, 4, null, 0), p = g.attributes.position, cT = new THREE.Color(top), cL = cT.clone().lerp(new THREE.Color(0xd8f08a), 0.45), cA = new THREE.Color(rock[0]), cB = new THREE.Color(rock[1]), c = new THREE.Color(), o = seed * 5.1;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const rim = 1 + pnoise.n2(x * 1.3 + o, z * 1.3) * 0.22;
    if (y > 0) { const d = Math.hypot(x, z); p.setXYZ(i, x * rim * r, (y * 0.16 + pnoise.n2(x * 2 + o, z * 2) * 0.05 * (1 - d * d)) * r, z * rim * r); }
    else { const u = -y, k = Math.pow(1 - u, 0.42) * (1 - 0.35 * u) * rim * (1 + pnoise.n3(x * 2.4 + o, y * 2.0, z * 2.4) * 0.34 * Math.min(1, u * 3)), a = Math.hypot(x, z) || 1; p.setXYZ(i, (x / a) * k * r, -(Math.pow(u, 1.25) * 1.5 + pnoise.n2(x * 3 + o, z * 3) * 0.16 * u) * r, (z / a) * k * r); }
  }
  g.computeVertexNormals(); const q = g.attributes.normal;
  N.paint(g, (x, y, z, nx, ny) => { const lip = y / r + 0.05 + pnoise.n2(Math.atan2(z, x) * 3 + o, 2) * 0.05; if (lip > 0) return c.copy(cT).lerp(cL, N.sat(0.35 + pnoise.n2(x * 0.7 / r * 3, z * 0.7 / r * 3 + o) * 0.6 + ny * 0.2)).multiplyScalar((0.72 + 0.28 * N.sat(lip * 9)) / mean); return c.copy(cA).lerp(cB, N.sat(0.42 + ny * 0.42 + (y / r) * 0.24 + Math.sin((y / r) * 13 + pnoise.n2(x, z) * 2) * 0.1)).multiplyScalar(0.84 / mean); });
  return N.occlude(g, { strength: 0.55, ground: false });
}
