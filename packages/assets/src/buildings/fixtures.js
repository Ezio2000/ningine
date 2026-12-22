// Fixtures — the things a level sets down that are neither landmark nor piece: a powder keg, a storm bough, a brazier, a fuel vent, a ward stone, a prism,
// a resonant crystal, a spring cap. Models only: what each does, and what it is made of, is its game's affair.
import * as N from 'ningine';
const { THREE } = N;
import { TAU } from '../craft.js';
import { mat } from '../materials/materials.js';
import { EL } from '../themes/elements.js';
import { crystalGeometry } from '../nature/rocks.js';
import { mushroomGeo } from '../nature/plants.js';
const shade = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); N.addOutline(o); o.castShadow = true; return o; };
const geos = new Map(), geo = (key, make) => { let g = geos.get(key); if (!g) geos.set(key, (g = make())); return g; };

/** 火药桶: staves, two iron hoops, a red band that smoulders */
export function kegMesh(ctx) {
  const g = geo('keg', () => {
    const k = N.lathe(N.smoothPts([[0, 0], [0.4, 0], [0.5, 0.28], [0.53, 0.56], [0.5, 0.84], [0.4, 1.12], [0, 1.12]], 2), 12), c = new THREE.Color();
    N.paint(k, (x, y, z) => { const hoop = Math.abs(y - 0.2) < 0.05 || Math.abs(y - 0.92) < 0.05, band = Math.abs(y - 0.56) < 0.13, stave = Math.sin(Math.atan2(z, x) * 9) > 0.86; return c.set(hoop ? 0x3a3444 : band ? 0xd8503a : stave ? 0x6a4630 : y > 1.08 ? 0x8a6444 : 0xa87850).multiplyScalar(0.85 + y * 0.2); });
    N.glow(k, (x, y) => (Math.abs(y - 0.56) < 0.13 ? 0.35 : 0)); return k;
  });
  return mesh(g, mat(ctx, 'fx-keg', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xff5a30, rim: 0.3, outline: 0.02, outlineColor: 0x2a1c18 })));
}
/** 雷樱: a leaning violet trunk under a crown of blossom that holds a charge */
export function boughMesh(ctx, seed = 1) {
  const rng = new N.RNG(seed), parts = [], lean = rng.range(-0.5, 0.5);
  const trunk = N.tube(N.smoothPts([[0, -0.2, 0], [lean * 0.4, 1.1, 0.1], [lean, 2.2, -0.1], [lean * 1.5, 3.1, 0]], 4), (t) => 0.26 * (1.25 - t * 0.8), 7); N.paint(trunk, shade(0x3a2444, 0x7a5a8a, 0, 3)); N.glow(trunk, 0); parts.push(trunk);
  for (let i = 0; i < 7; i++) { const a = rng.next() * TAU, r = rng.range(0.25, 0.95), y = 2.3 + rng.range(0, 1.15), b = N.blob(rng.range(0.34, 0.56), 1, null, 0, 1, [1, 0.72, 1]); N.xform(b, { t: [lean * 1.2 + Math.cos(a) * r, y, Math.sin(a) * r] }); N.paint(b, shade(0x7a34c8, 0xf08ae0, y - 0.4, y + 0.4)); N.glow(b, (x, yy) => 0.04 + 0.12 * N.sat((yy - y) * 2)); parts.push(b); }
  return mesh(N.merge(parts), mat(ctx, 'fx-bough', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xb070ff, rim: 0.45, rimColor: 0xffd0ff, outline: 0.02, outlineColor: 0x2a1840 })));
}
/** 火盆: a faceted stone bowl on a stem, a bed of coals in it */
export function brazierMesh(ctx) {
  const g = geo('brazier', () => {
    const b = N.facet(N.lathe([[0, 0], [0.5, 0], [0.44, 0.12], [0.18, 0.2], [0.14, 0.72], [0.3, 0.84], [0.64, 1.06], [0.68, 1.14], [0.52, 1.12], [0.2, 1.0], [0, 1.0]], 8)); N.paint(b, shade(0x7c7a94, 0xd8d6e6, 0, 1.2)); N.glow(b, 0);
    const coal = N.blob(0.42, 1, null, 0, 1, [1, 0.32, 1]); N.xform(coal, { t: [0, 1.04, 0] }); N.paint(coal, () => 0x5a2a20); N.glow(coal, 0.5); return N.merge([b, coal]);
  });
  return mesh(g, mat(ctx, 'fx-brazier', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xff7a30, rim: 0.3, outline: 0.02, outlineColor: 0x2c2a3c })));
}
/** 燃素喷口: a low cracked mound with a throat of fire. noise: the world's, so that it sits in its ground */
export function ventMesh(ctx, seed = 1, noise = null) {
  const g = N.facet(N.blob(0.9, 2, noise, 0.3, 1.4, [1.15, 0.5, 1.15], seed)), c = new THREE.Color(), hot = new THREE.Color(0xff7a28);
  N.paint(g, (x, y, z) => { const k = N.sat(1.4 - Math.hypot(x, z) * 1.5) * N.sat(y * 3); return c.set(0x2c2430).lerp(hot, k); }); N.glow(g, (x, y, z) => N.sat(1.3 - Math.hypot(x, z) * 1.5) * N.sat(y * 3));
  const m = mesh(g, mat(ctx, 'fx-vent', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xff7020, rim: 0.3, outline: 0.02, outlineColor: 0x18121a }))); m.castShadow = false; return m;
}
/** 镇雷石: a tall five-sided stone, two bands that glow, a rope round its waist */
export function wardStoneMesh(ctx, seed = 1) {
  const rng = new N.RNG(seed), parts = [], c = new THREE.Color(), hi = new THREE.Color(0x9c98b8);
  const body = N.facet(N.lathe([[0, -0.6], [0.62, -0.6], [0.56, 0.3], [0.44, 1.5], [0.36, 2.5], [0.2, 3.0], [0, 3.15]], 5)); N.xform(body, { r: [rng.range(-0.08, 0.08), rng.next() * 6, rng.range(-0.08, 0.08)] });
  N.paint(body, (x, y, z) => { const band = Math.abs(y - 1.7) < 0.09 || Math.abs(y - 2.1) < 0.05; return c.set(band ? 0xc8a0ff : 0x5c5878).lerp(hi, N.sat(y / 3) * (band ? 0 : 1)); }); N.glow(body, (x, y) => (Math.abs(y - 1.7) < 0.09 || Math.abs(y - 2.1) < 0.05 ? 0.8 : 0)); parts.push(body);
  const rope = N.tube(N.smoothPts([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [Math.cos((i / 8) * TAU) * 0.5, 1.15 + Math.sin(i * 1.7) * 0.05, Math.sin((i / 8) * TAU) * 0.5]), 2), 0.055, 5); N.paint(rope, () => 0xe8dcc0); N.glow(rope, 0); parts.push(rope);
  return mesh(N.merge(parts), mat(ctx, 'fx-ward', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xb080ff, rim: 0.35, outline: 0.02, outlineColor: 0x1c1830 })));
}
/** 棱镜: a slender pedestal with a cut gem on it */
export function prismMesh(ctx) {
  const g = geo('prism', () => {
    const base = N.facet(N.lathe([[0, 0], [0.55, 0], [0.5, 0.18], [0.3, 0.26], [0.24, 1.5], [0.36, 1.62], [0.4, 1.78], [0, 1.78]], 6)); N.paint(base, shade(0x8a6a58, 0xe8c8a0, 0, 1.8)); N.glow(base, 0);
    const gem = N.facet(N.lathe([[0, 1.9], [0.34, 2.35], [0.3, 2.5], [0, 3.0]], 4)); N.paint(gem, shade(0xffd890, 0xffffff, 1.9, 3)); N.glow(gem, 0.75);
    return N.merge([base, gem]);
  });
  return mesh(g, mat(ctx, 'fx-prism', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xffd070, rim: 0.6, rimColor: 0xffffff, spec: 0.8, outline: 0.02, outlineColor: 0x3a2418 })));
}
/** 共鸣水晶: a tall cluster the colour of its element */
export function resonatorMesh(ctx, el, seed = 1) {
  const e = EL[el], g = crystalGeometry(seed, { n: 6, h: 3.4, colors: [e.dark, e.hi] }); N.glow(g, (x, yy) => 0.25 + 0.5 * N.sat(yy / 3));
  return mesh(g, mat(ctx, 'fx-reso-' + el, () => N.toon(ctx.atm, { vertexColors: true, emissive: e.color, rim: 0.9, rimColor: 0xffffff, spec: 0.9, outline: 0.02, outlineColor: e.dark })));
}
/** 弹伞菇: a broad springy cap, ribbed with light */
export function capMesh(ctx, seed = 1) {
  const g = mushroomGeo(seed, 0.9, 1.35, [0x35b888, 0x9aeac8]); N.glow(g, (x, yy, z) => (yy > 0.8 ? 0.05 + 0.16 * N.sat(Math.sin(Math.atan2(z, x) * 5) * Math.hypot(x, z)) : 0.08));
  const m = new THREE.Mesh(g, mat(ctx, 'fx-cap', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x40c890, rim: 0.6, rimColor: 0xffffff }))); m.castShadow = true; return m;
}
