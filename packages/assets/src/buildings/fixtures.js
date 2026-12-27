// Fixtures — the things a level sets down that are neither landmark nor piece: a powder keg, a storm bough, a brazier, a fuel vent, a ward stone, a prism,
// a resonant crystal, a spring cap. Models only: what each does, and what it is made of, is its game's affair.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, G, part } from '../craft.js';
import { mat } from '../materials/materials.js';
import { EL } from '../themes/elements.js';
import { crystalGeometry } from '../nature/rocks.js';
const shade = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); N.addOutline(o); o.castShadow = true; return o; };

/** 火药桶: bellied staves, two iron hoops, a painted band that smoulders, and a fuse out of the lid */
export function kegMesh(ctx) {
  const g = G('keg', () => {
    const c = new THREE.Color(), at = [[0, 0.40], [0.05, 0.425], [0.2, 0.488], [0.38, 0.522], [0.47, 0.53], [0.65, 0.53], [0.74, 0.522], [0.92, 0.488], [1.07, 0.425], [1.12, 0.405]], R = (y) => { for (let i = 1; i < at.length; i++) if (y <= at[i][0]) return N.lerp(at[i - 1][1], at[i][1], (y - at[i - 1][0]) / (at[i][0] - at[i - 1][0])); return 0.4; };
    const wall = N.lathe([[0.0, 0], ...at.map(([y, r]) => [r, y]), [0.35, 1.12], [0.345, 1.06], [0, 1.06]], 28), p = wall.attributes.position, seam = (x, z) => Math.abs(Math.sin(Math.atan2(z, x) * 7)) < 0.32;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); if (Math.hypot(x, z) > 0.37 && seam(x, z)) { p.setX(i, x * 0.965); p.setZ(i, z * 0.965); } } wall.computeVertexNormals();
    N.paint(wall, (x, y, z) => { const r = Math.hypot(x, z), band = y > 0.46 && y < 0.66 && r > 0.4, st = Math.floor((Math.atan2(z, x) / TAU + 0.5) * 14), lid = y > 1.05 && r < 0.36; return c.set(band ? 0xe4361e : lid ? 0xaf693a : seam(x, z) ? 0x593019 : [0xb7753c, 0xc38242, 0xa26034][(st * 5) % 3]); }); N.glow(wall, (x, y, z) => (y > 0.46 && y < 0.66 && Math.hypot(x, z) > 0.4 ? 0.24 : 0));
    const parts = [wall]; for (const y of [0.25, 0.87]) { const r = R(y); parts.push(part(N.lathe([[r - 0.02, y - 0.062], [r + 0.026, y - 0.055], [r + 0.026, y + 0.055], [r - 0.02, y + 0.062]], 28), shade(0x362833, 0x766070, y - 0.05, y + 0.06))); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + y, k = N.blob(0.03, 1); N.xform(k, { t: [Math.cos(a) * (r + 0.026), y, Math.sin(a) * (r + 0.026)] }); parts.push(part(k, 0xe2ad65)); } }
    for (const k of [-1, 0, 1]) { const b = N.softBox(0.012, 0.02, k ? 0.52 : 0.66, { bevel: 0.004, seg: 1 }); N.xform(b, { t: [k * 0.17, 1.063, 0] }); parts.push(part(b, 0x54361f)); }
    parts.push(part(N.lathe([[0.0, 1.05], [0.15, 1.055], [0.165, 1.085], [0.14, 1.105], [0, 1.11]], 14), 0xb03424, 0.12)); parts.push(part(N.tube(N.smoothPts([[0, 1.08, 0], [0.02, 1.2, 0.02], [0.1, 1.29, 0.04], [0.2, 1.27, -0.02], [0.24, 1.33, -0.06]], 4), 0.034, 5), 0xffdb94)); { const tip = N.blob(0.04, 1); N.xform(tip, { t: [0.24, 1.34, -0.06] }); parts.push(part(tip, 0xffb050, 1)); }
    return N.merge(parts);
  });
  return mesh(g, mat(ctx, 'fx-keg', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xff6a30, rim: 0.2, spec: 0.12, outline: 0.02, outlineColor: 0x2a1c18 })));
}
/** 雷樱: a leaning violet trunk that forks, clouds of blossom on every fork, strands of it hanging */
export function boughMesh(ctx, seed = 1) {
  const g = G('bough' + seed, () => {
    const rng = new N.RNG(Math.abs(Math.round(seed * 97)) + 5), parts = [], lean = rng.range(-0.45, 0.45), bark = shade(0x2c1a3a, 0x765688, 0, 3.2), c = new THREE.Color(), lo = new THREE.Color(0x662ca8), mid = new THREE.Color(0xc262ce), hi = new THREE.Color(0xffb9ed);
    parts.push(part(N.tube(N.smoothPts([[0, -0.25, 0], [lean * 0.2 + 0.06, 0.5, 0.05], [lean * 0.75, 1.35, -0.08], [lean, 2.1, 0]], 4), (t) => 0.25 * (1 + Math.pow(1 - t, 5) * 0.9) * (1 - t * 0.42), 8), bark));
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + rng.next(); parts.push(part(N.tube(N.smoothPts([[Math.cos(a) * 0.12, 0.34, Math.sin(a) * 0.12], [Math.cos(a) * 0.4, 0.05, Math.sin(a) * 0.4], [Math.cos(a) * 0.72, -0.14, Math.sin(a) * 0.72]], 3), (u) => 0.1 * (1 - u * 0.7), 5), bark)); }
    // The same envelope and vertex count as a round flower head. Five folds catch the light all the way around it.
    const puff = (x, y, z, r) => {
      const b = N.blob(r, 2, noise, 0.2, 0.96 / r, [1, 0.72, 1], x * 7 + z * 3), p = b.attributes.position;
      const fold = (px, pz) => 0.5 + 0.5 * Math.cos(5 * Math.atan2(px, pz) + x * 6 + z);
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i), py = p.getY(i), pz = p.getZ(i), f = fold(px, pz), center = N.sat(1 - Math.hypot(px, pz) * 2.8 / r);
        p.setXYZ(i, px * (1 - f * 0.16), py * (1 - f * 0.13 - center * 0.35), pz * (1 - f * 0.16));
      }
      b.computeVertexNormals();
      N.paint(b, (px, py, pz, nx, ny) => {
        const t = N.sat(0.45 + ny * 0.33 + py * 0.53 - 0.14 * fold(px, pz) + noise.n3(px * 3 + x, py * 3, pz * 3 + z) * 0.14);
        return t < 0.5 ? c.copy(lo).lerp(mid, t * 2) : c.copy(mid).lerp(hi, t * 2 - 1);
      });
      N.glow(b, (px, py, pz) => 0.04 + 0.17 * N.sat(py * 3) * (1 - fold(px, pz) * 0.6)); parts.push(b.translate(x, y, z));
    };
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + rng.range(-0.3, 0.3), l = rng.range(0.75, 1.15), ex = lean + Math.cos(a) * l, ez = Math.sin(a) * l, ey = 2.55 + rng.range(0, 0.6); parts.push(part(N.tube(N.smoothPts([[lean, 2.0, 0], [lean + Math.cos(a) * l * 0.4, 2.3, Math.sin(a) * l * 0.4], [ex, ey, ez]], 3), (u) => 0.11 * (1 - u * 0.6), 6), bark));
      puff(ex, ey + 0.14, ez, rng.range(0.44, 0.58)); puff(ex + rng.range(-0.4, 0.4), ey + rng.range(0.1, 0.4), ez + rng.range(-0.4, 0.4), rng.range(0.28, 0.4));
      for (let k = 0; k < 3; k++) { const h = rng.range(0.3, 0.62), x = ex + rng.range(-0.34, 0.34), z = ez + rng.range(-0.34, 0.34); for (let q = 0; q < 3; q++) { const r = 0.075 - q * 0.017, b = N.lathe([[0, -r], [r, 0], [0, r]], 5); N.xform(b, { t: [x, ey - 0.16 - (h * (q + 0.6)) / 3, z] }); parts.push(part(b, q === 2 ? 0xf4b8ec : 0xc070d8, 0.08)); } }
    }
    puff(lean, 3.35, 0, 0.62); puff(lean + 0.3, 3.0, 0.34, 0.44); puff(lean - 0.34, 3.02, -0.26, 0.44); return N.merge(parts);
  }, 0.85);
  return mesh(g, mat(ctx, 'fx-bough', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xffa0f6, rim: 0.26, rimColor: 0xffd0ff, outline: 0.015, outlineColor: 0x54205b })));
}
/** 火盆: a faceted stone bowl on a stem, a bed of coals in it */
export function brazierMesh(ctx) {
  const g = G('brazier', () => {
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
  return mesh(N.occlude(N.merge(parts)), mat(ctx, 'fx-ward', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xb080ff, rim: 0.35, outline: 0.02, outlineColor: 0x1c1830 })));
}
/** 棱镜: a slender pedestal with a cut gem on it */
export function prismMesh(ctx) {
  const g = G('prism', () => {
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
/** 弹伞菇: a broad springy cap with a scalloped rim, ribbed with light and dotted pale, on a short stout stem */
export function capMesh(ctx, seed = 1) {
  const g = G('cap' + (Math.abs(seed) % 3), () => {
    const rng = new N.RNG(Math.abs(seed) % 3 + 11), c = new THREE.Color(), lo = new THREE.Color(0x147a68), mid = new THREE.Color(0x35bc92), hi = new THREE.Color(0xa6f2d0), under = new THREE.Color(0xe6fff0), top = [[1.40, 0.86], [1.22, 1.08], [0.92, 1.27], [0.56, 1.4], [0.24, 1.46], [0, 1.47]], rib = (x, z) => Math.cos(Math.atan2(z, x) * 11);
    const cap = N.lathe(N.smoothPts([[0, 0.94], [0.4, 0.86], [0.95, 0.74], [1.3, 0.68], [1.42, 0.75], ...top], 2), 44), p = cap.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z), k = N.smoothstep(0.5, 1.4, r), f = 1 + rib(x, z) * 0.035 * k; p.setXYZ(i, x * f, p.getY(i) - (1 - rib(x, z)) * 0.035 * k, z * f); } cap.computeVertexNormals();
    N.paint(cap, (x, y, z, nx, ny) => { const r = Math.hypot(x, z) / 1.4, k = rib(x, z) * 0.5 + 0.5; if (ny < -0.1) return c.copy(under).lerp(mid, 0.25 + 0.4 * (1 - k)); return c.copy(lo).lerp(mid, N.sat(0.25 + k * 0.55 * r + (1 - r) * 0.7)).lerp(hi, N.sat(Math.pow(Math.max(0, 1 - r), 2.2) * 0.55 + N.smoothstep(0.9, 1.0, r) * 0.55)); }); N.glow(cap, (x, y, z) => { const r = Math.hypot(x, z) / 1.4; return 0.02 + 0.14 * Math.pow(rib(x, z) * 0.5 + 0.5, 3) * r; });
    const parts = [cap, part(N.tube(N.smoothPts([[0, -0.2, 0], [0.03, 0.4, 0.02], [0, 0.92, 0]], 4), (t) => 0.3 * (1.35 - Math.sin(t * Math.PI) * 0.5), 10), shade(0xb8c8c0, 0xf4fff8, 0, 0.9)), part(N.lathe([[0.24, 0.5], [0.46, 0.4], [0.5, 0.44], [0.27, 0.6]], 18), 0xe8fff4)];
    for (let i = 0; i < 11; i++) { const a = i * 2.39996 + rng.range(-0.2, 0.2), r = 0.28 + 0.86 * Math.sqrt((i + 0.4) / 11), s = rng.range(0.075, 0.15) * (1.2 - r * 0.4); let y = 0; for (let q = 1; q < top.length; q++) if (r <= top[q - 1][0] && r >= top[q][0]) y = N.lerp(top[q][1], top[q - 1][1], (r - top[q][0]) / (top[q - 1][0] - top[q][0])); const d = N.blob(s, 1, null, 0, 1, [1, 0.34, 1]); N.xform(d, { r: [0, 0, -r * 0.55] }); N.xform(d, { t: [r, y + 0.01, 0] }); N.xform(d, { r: [0, a, 0] }); parts.push(part(d, 0xf2fff6, 0.06)); }
    return N.merge(parts);
  }, 0.4);
  const m = mesh(g, mat(ctx, 'fx-cap', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x40c890, rim: 0.3, rimColor: 0xe0fff0, spec: 0.25, outline: 0.012, outlineColor: 0x14584c }))); m.receiveShadow = true; return m;
}
