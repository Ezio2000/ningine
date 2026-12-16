// Crafted prop & structure meshes (lathes, lofted tubes, chamfered noisy solids) — nothing is a bare primitive.
import * as N from 'ningine';
import { EL } from './elements.js';
import { Assets } from './stage.js';
const { THREE } = N;
const TAU = Math.PI * 2;
const noise = new N.Noise(77);
const mats = new Map();
function mat(game, key, make) { let m = mats.get(key); if (!m) mats.set(key, (m = make())); return m; }
const STONE = ['#77788e', '#9b9cb2', '#c4c4d6', '#f0e6d2'], WOOD = ['#7a5236', '#a67648', '#c99a62', '#e8c890'];
export function stoneMat(game) { return mat(game, 'stone', () => N.toon(game.atm, { vertexColors: true, map: Assets.ground('tile', STONE, 21), triplanar: 0.55, rim: 0.3, outline: 0.018, outlineColor: 0x2c2a3c })); }
export function woodMat(game) { return mat(game, 'wood', () => N.toon(game.atm, { vertexColors: true, map: Assets.ground('wood', WOOD, 22), triplanar: 0.7, rim: 0.25, outline: 0.016, outlineColor: 0x3a2418 })); }
export function rockMat(game) { return mat(game, 'rock', () => N.toon(game.atm, { vertexColors: true, map: Assets.ground('rock', ['#6c6a80', '#8e8ca2', '#b8b6c6', '#e8dcc8'], 23), triplanar: 0.6, rim: 0.3, outline: 0.02, outlineColor: 0x2c2a3c })); }
export function plainMat(game, key = 'plain', o = {}) { return mat(game, key, () => N.toon(game.atm, { vertexColors: true, rim: 0.35, outline: 0.015, ...o })); }
export function glowMat(game, color, key) { return mat(game, 'glow' + key, () => N.toon(game.atm, { vertexColors: true, emissive: color, rim: 0.9, rimColor: 0xffffff, spec: 0.6 })); }
export function withOutline(mesh) { N.addOutline(mesh); return mesh; }
const geos = new Map();
const G = (key, make) => { let g = geos.get(key); if (!g) geos.set(key, (g = make())); return g; };

const shadeY = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };

export function blockMesh(game) {
  const g = G('block', () => {
    const body = N.softBox(1.46, 1.3, 1.46, { bevel: 0.12, seg: 5, noise, amp: 0.03, freq: 1.4 }); N.paint(body, (x, y, z, nx, ny) => new THREE.Color(0xffffff).multiplyScalar(0.8 + 0.2 * N.sat(y / 1.3 + 0.5)));
    const parts = [body];
    for (const sy of [-1, 1]) { const cap = N.softBox(1.6, 0.2, 1.6, { bevel: 0.07, seg: 4, noise, amp: 0.02 }); N.xform(cap, { t: [0, sy * 0.68, 0] }); N.paint(cap, () => new THREE.Color(sy > 0 ? 0xf4f0ff : 0xb8b4cc)); parts.push(cap); }
    for (let i = 0; i < 4; i++) { const d = N.softBox(0.46, 0.46, 0.07, { bevel: 0.03, seg: 2 }); N.xform(d, { r: [0, 0, Math.PI / 4] }); N.xform(d, { t: [0, 0, 0.74] }); N.xform(d, { r: [0, (i * Math.PI) / 2, 0] }); N.paint(d, () => 0xf2c860); N.glow(d, 0.22); parts.push(d); }
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(g, mat(game, 'blockstone', () => N.toon(game.atm, { vertexColors: true, map: Assets.ground('tile', STONE, 21), triplanar: 0.55, rim: 0.3, emissive: 0xffd070, outline: 0.018, outlineColor: 0x2c2a3c })))); m.castShadow = true; m.receiveShadow = true; return m;
}
export function plankMesh(game, len = 4.6) {
  const g = G('plank' + len, () => { const body = N.softBox(len, 0.34, 1.1, { bevel: 0.07, seg: 8, noise, amp: 0.02, freq: 2 }); N.paint(body, () => 0xffffff);
    const parts = [body]; for (const sx of [-1, 1]) { const ring = N.tube([[0, -0.2, -0.57], [0, 0.2, -0.57], [0, 0.2, 0.57], [0, -0.2, 0.57], [0, -0.2, -0.57]].map((p) => [p[0] + sx * (len / 2 - 0.5), p[1], p[2]]), 0.05, 5, { capStart: false, capEnd: false }); N.paint(ring, () => 0x5a4030); parts.push(ring); }
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(g, woodMat(game))); m.castShadow = true; m.receiveShadow = true; return m;
}
export function boulderMesh(game, r = 0.8, seed = 1) {
  const g = G('boulder' + r + seed, () => { const b = N.blob(r, 2, noise, 0.16, 1.3, [1, 0.94, 1], seed * 3.7); N.paint(b, (x, y, z, nx, ny) => new THREE.Color(0xffffff).multiplyScalar((0.78 + 0.22 * N.sat(ny * 0.5 + 0.5)) * (0.92 + 0.08 * Math.sin(y * 9 + x * 3)) * (noise.n3(x * 2.2, y * 2.2, z * 2.2) > 0.25 ? 0.86 : 1))); return b; });
  const m = withOutline(new THREE.Mesh(g, rockMat(game))); m.castShadow = true; return m;
}
export function seedMesh(game) {
  const g = G('seed', () => { const b = N.blob(0.34, 2, noise, 0.08, 2, [1, 1.1, 1], 5); N.paint(b, shadeY(0x5aa82a, 0xe8ff9a, -0.3, 0.35)); N.glow(b, (x, y) => N.sat(y * 2 + 0.3));
    const sprout = N.tube(N.smoothPts([[0, 0.3, 0], [0.05, 0.5, 0], [0.2, 0.62, 0.05]], 3), (t) => 0.05 * (1 - t * 0.6), 5); N.paint(sprout, () => 0xc8f070); N.glow(sprout, 0.6); return N.merge([b, sprout]); });
  const m = new THREE.Mesh(g, glowMat(game, 0x9ad840, 'seed')); m.castShadow = true; return m;
}

// ── elemental core turret: carved pedestal + element head + floating crystal + rings ──
function pedestalGeo() {
  return G('pedestal', () => {
    const prof = N.smoothPts([[0.0, 0], [0.62, 0], [0.66, 0.1], [0.52, 0.2], [0.4, 0.34], [0.34, 0.6], [0.36, 0.85], [0.5, 1.0], [0.56, 1.1], [0.46, 1.18], [0.0, 1.2]], 3);
    const g = N.lathe(prof, 14); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), f = 1 + Math.cos(a * 7) * 0.035 * (p.getY(i) > 0.25 && p.getY(i) < 0.95 ? 1 : 0); p.setXYZ(i, p.getX(i) * f, p.getY(i), p.getZ(i) * f); } g.computeVertexNormals();
    N.paint(g, (x, y) => { const c = new THREE.Color(0xe6e2f2); if (y > 0.96 && y < 1.16) c.set(0xf0c868); else if (y > 0.17 && y < 0.27) c.set(0xe8bc58); else if (y < 0.12) c.set(0x9c98b4); else c.multiplyScalar(0.78 + 0.22 * y); return c; });
    return g;
  });
}
function crystalGeo(el) {
  return G('crystal' + el, () => {
    const e = EL[el]; let g = new THREE.OctahedronGeometry(0.3, 0); g.scale(0.72, 1.3, 0.72); g.deleteAttribute('uv'); g = N.facet(g);
    const cm = new THREE.Color(e.color).lerp(new THREE.Color(e.hi), 0.35); N.paint(g, shadeY(e.dark, cm.getHex(), -0.5, 0.35)); N.glow(g, (x, y) => 0.3 + 0.35 * N.sat(y * 1.5 + 0.5)); return g;
  });
}
function ringGeo(r, tr = 0.03) { return G('ring' + r + tr, () => { const pts = []; for (let i = 0; i <= 24; i++) { const a = (i / 24) * TAU; pts.push([Math.cos(a) * r, 0, Math.sin(a) * r]); } const g = N.tube(pts, tr, 5, { capStart: false, capEnd: false }); N.paint(g, () => 0xffe6a0); N.glow(g, 0.5); return g; }); }
function headGeo(el) {
  return G('head' + el, () => {
    const e = EL[el], parts = [], col = (g, c, gl = 0) => { N.paint(g, typeof c === 'function' ? c : () => c); N.glow(g, gl); parts.push(g); return g; };
    if (el === 'fire') { // brazier bowl with three flame-tongue prongs
      col(N.lathe(N.smoothPts([[0.0, 1.16], [0.3, 1.18], [0.52, 1.34], [0.6, 1.52], [0.54, 1.56], [0.42, 1.44], [0.0, 1.38]], 3), 12), shadeY(0x7a3020, 0xffa040, 1.15, 1.6));
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU; col(N.tube(N.smoothPts([[Math.cos(a) * 0.5, 1.45, Math.sin(a) * 0.5], [Math.cos(a) * 0.72, 1.75, Math.sin(a) * 0.72], [Math.cos(a + 0.5) * 0.5, 2.1, Math.sin(a + 0.5) * 0.5]], 4), (t) => 0.09 * (1 - t * 0.85), 5), shadeY(0xc84a20, 0xffd060, 1.4, 2.1), 0.5); }
    } else if (el === 'water') { // lotus basin
      col(N.lathe(N.smoothPts([[0.0, 1.16], [0.25, 1.2], [0.6, 1.3], [0.7, 1.42], [0.6, 1.4], [0.3, 1.32], [0.0, 1.3]], 3), 14), shadeY(0x2a68c0, 0x9ad8ff, 1.15, 1.45));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, b = N.blob(0.26, 1, null, 0, 1, [0.55, 1, 0.16]); N.xform(b, { r: [0.6, 0, 0] }); N.xform(b, { t: [0, 1.46, 0.62], }); N.xform(b, { r: [0, a, 0] }); col(b, shadeY(0x3a88e0, 0xd0f0ff, 1.25, 1.7), 0.25); }
    } else if (el === 'volt') { // twin tuning prongs
      for (const s of [-1, 1]) col(N.tube(N.smoothPts([[s * 0.2, 1.15, 0], [s * 0.55, 1.4, 0], [s * 0.52, 1.9, 0], [s * 0.22, 2.25, 0]], 4), (t) => 0.1 * (1 - t * 0.6), 6), shadeY(0x5a38a8, 0xe0c8ff, 1.2, 2.25), 0.4);
      col(N.lathe([[0, 1.16], [0.36, 1.18], [0.3, 1.3], [0, 1.34]], 10), 0x8a6ad8);
    } else if (el === 'ice') { // frost spires
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, r = 0.42; let g = new THREE.ConeGeometry(0.16, 0.9, 5); g.deleteAttribute('uv'); g = N.facet(g); N.xform(g, { t: [0, 0.45, 0] }); N.xform(g, { r: [0.5, 0, 0] }); N.xform(g, { r: [0, a, 0] }); N.xform(g, { t: [Math.sin(a) * r, 1.2, Math.cos(a) * r] }); col(g, shadeY(0x5ab8e8, 0xf0ffff, 1.2, 1.9), 0.5); }
      col(N.lathe([[0, 1.16], [0.4, 1.18], [0.34, 1.3], [0, 1.32]], 10), 0xa8dcf0);
    } else if (el === 'wind') { // three swept blades
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, pts = []; for (let k = 0; k <= 6; k++) { const t = k / 6, aa = a + t * 1.7, rr = 0.25 + t * 0.5; pts.push([Math.cos(aa) * rr, 1.25 + t * 0.75, Math.sin(aa) * rr]); } col(N.tube(pts, (t) => 0.13 * (1 - t * 0.8), 5, { ellipse: 0.35 }), shadeY(0x2a9a80, 0xd0fff0, 1.2, 2.0), 0.4); }
      col(N.lathe([[0, 1.16], [0.36, 1.18], [0.28, 1.32], [0, 1.36]], 10), 0x58c8a8);
    } else if (el === 'stone') { // heavy monolith jaws
      for (const s of [-1, 1]) { const g = N.softBox(0.3, 0.95, 0.62, { bevel: 0.07, seg: 3, noise, amp: 0.03 }); N.xform(g, { r: [0, 0, -s * 0.28] }); N.xform(g, { t: [s * 0.42, 1.6, 0] }); col(g, shadeY(0x9a7a3a, 0xffe090, 1.2, 2.1), 0.15); }
      col(N.lathe([[0, 1.16], [0.5, 1.18], [0.46, 1.34], [0, 1.38]], 6), 0xc8a050);
    } else { // flora: bud with petals
      col(N.lathe(N.smoothPts([[0, 1.16], [0.3, 1.22], [0.36, 1.45], [0.2, 1.7], [0, 1.78]], 3), 10), shadeY(0x4a9a28, 0xd8ff80, 1.15, 1.8), 0.2);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, b = N.blob(0.3, 1, null, 0, 1, [0.5, 1, 0.14]); N.xform(b, { r: [0.75, 0, 0] }); N.xform(b, { t: [0, 1.42, 0.5] }); N.xform(b, { r: [0, a, 0] }); col(b, shadeY(0x5aaa30, 0xe8ffa0, 1.2, 1.7), 0.15); }
    }
    return N.merge(parts);
  });
}
/** heads of the element devices — utility pieces that shape the field instead of shooting at it */
function devHeadGeo(dev) {
  return G('dev' + dev, () => {
    const parts = [], col = (g, c, gl = 0) => { N.paint(g, typeof c === 'function' ? c : () => c); N.glow(g, gl); parts.push(g); return g; };
    if (dev === 'fountain') { // two-tier basin with arcing jets
      col(N.lathe(N.smoothPts([[0, 1.16], [0.3, 1.18], [0.78, 1.3], [0.9, 1.46], [0.8, 1.44], [0.4, 1.34], [0, 1.32]], 3), 16), shadeY(0x2a68c0, 0xa8dcff, 1.15, 1.5));
      col(N.lathe(N.smoothPts([[0, 1.3], [0.14, 1.32], [0.12, 1.62], [0.42, 1.72], [0.5, 1.84], [0.4, 1.82], [0, 1.74]], 3), 12), shadeY(0x3a88e0, 0xd8f4ff, 1.3, 1.85));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU, cx = Math.cos(a), cz = Math.sin(a); col(N.tube(N.smoothPts([[cx * 0.3, 1.8, cz * 0.3], [cx * 0.52, 2.02, cz * 0.52], [cx * 0.72, 1.86, cz * 0.72], [cx * 0.8, 1.5, cz * 0.8]], 4), (t) => 0.05 * (1 - t * 0.5), 5), shadeY(0x58b4ff, 0xeafaff, 1.5, 2.05), 0.7); }
    } else if (dev === 'jet') { // furnace with a horn nozzle pointing +z
      col(N.lathe(N.smoothPts([[0, 1.16], [0.34, 1.18], [0.56, 1.4], [0.5, 1.7], [0.3, 1.86], [0, 1.9]], 3), 12), shadeY(0x6a2818, 0xff9a40, 1.15, 1.9));
      const horn = N.lathe(N.smoothPts([[0.14, 0], [0.18, 0.3], [0.3, 0.62], [0.36, 0.7], [0.26, 0.7], [0.2, 0.5], [0.1, 0.1]], 3), 10); N.xform(horn, { r: [Math.PI / 2, 0, 0] }); N.xform(horn, { t: [0, 1.52, 0.3] }); col(horn, (x, y, z) => new THREE.Color(0x8a3a20).lerp(new THREE.Color(0xffd070), N.sat((z - 0.3) / 0.7)), 0.4);
      for (const sd of [-1, 1]) { const fin = N.blob(0.3, 1, null, 0, 1, [0.14, 0.9, 0.6]); N.xform(fin, { r: [0, 0, -sd * 0.5] }); N.xform(fin, { t: [sd * 0.52, 1.72, -0.1] }); col(fin, shadeY(0xa03818, 0xffc060, 1.4, 2.0), 0.3); }
    } else if (dev === 'pylon') { // slender conductor spire with insulator discs
      col(N.tube([[0, 1.16, 0], [0, 1.7, 0], [0, 2.05, 0]], (t) => 0.2 * (1 - t * 0.7), 7), shadeY(0x4a2a98, 0xd8c0ff, 1.15, 2.05), 0.3);
      for (const [y, r] of [[1.36, 0.44], [1.62, 0.34], [1.86, 0.24]]) col(N.lathe([[0, y - 0.04], [r, y - 0.03], [r * 1.05, y + 0.01], [r * 0.7, y + 0.06], [0, y + 0.07]], 12), shadeY(0x7a5ad0, 0xf0e4ff, y - 0.05, y + 0.08), 0.5);
      for (const sd of [-1, 1]) col(N.tube(N.smoothPts([[sd * 0.2, 1.3, 0], [sd * 0.56, 1.5, 0], [sd * 0.46, 1.95, 0]], 4), (t) => 0.05 * (1 - t * 0.6), 5), 0xb090ff, 0.5);
    } else if (dev === 'lantern') { // hexagonal frost lantern: posts, floor, hanging-eave roof
      col(N.lathe([[0, 1.16], [0.56, 1.18], [0.6, 1.28], [0.5, 1.34], [0, 1.36]], 6), shadeY(0x4a98c8, 0xc8ecff, 1.15, 1.36));
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; col(N.tube([[Math.cos(a) * 0.5, 1.32, Math.sin(a) * 0.5], [Math.cos(a) * 0.5, 2.62, Math.sin(a) * 0.5]], 0.04, 5), 0xd8f4ff, 0.3); }
      col(N.lathe(N.smoothPts([[0.74, 2.56], [0.6, 2.64], [0.3, 2.84], [0.08, 3.06], [0, 3.16]], 3), 6), shadeY(0x3a88c0, 0xf0ffff, 2.55, 3.16), 0.2);
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; let ic = new THREE.ConeGeometry(0.06, 0.3, 4); ic.deleteAttribute('uv'); ic = N.facet(ic); N.xform(ic, { r: [Math.PI, 0, 0] }); N.xform(ic, { t: [Math.cos(a) * 0.68, 2.42, Math.sin(a) * 0.68] }); col(ic, 0xeaffff, 0.6); }
    } else if (dev === 'bellows') { // a great horn facing +z between two vanes
      const horn = N.lathe(N.smoothPts([[0.1, 0], [0.16, 0.25], [0.34, 0.6], [0.6, 0.86], [0.66, 0.9], [0.54, 0.86], [0.28, 0.56], [0.08, 0.1]], 3), 14); N.xform(horn, { r: [Math.PI / 2, 0, 0] }); N.xform(horn, { t: [0, 1.66, -0.3] }); col(horn, (x, y, z) => new THREE.Color(0x1a8a70).lerp(new THREE.Color(0xd8fff0), N.sat((z + 0.3) / 0.9)), 0.3);
      col(N.lathe(N.smoothPts([[0, 1.16], [0.34, 1.18], [0.3, 1.4], [0.16, 1.5], [0, 1.52]], 3), 10), shadeY(0x2a9a80, 0x9af0d0, 1.15, 1.52));
      for (const sd of [-1, 1]) { const v = N.blob(0.36, 1, null, 0, 1, [0.1, 1, 0.75]); N.xform(v, { r: [0.5, 0, -sd * 0.25] }); N.xform(v, { t: [sd * 0.5, 1.9, -0.36] }); col(v, shadeY(0x2aa888, 0xe8fff8, 1.6, 2.3), 0.3); }
    } else if (dev === 'bubble') { // 浮沫釜: a round-bellied cauldron on three feet, froth piled over the rim
      col(N.lathe(N.smoothPts([[0, 1.2], [0.34, 1.22], [0.64, 1.42], [0.7, 1.66], [0.58, 1.84], [0.64, 1.9], [0.54, 1.93], [0.46, 1.78], [0, 1.7]], 3), 16), shadeY(0x1f5ab8, 0x9ad8ff, 1.2, 1.95));
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.5; col(N.tube(N.smoothPts([[Math.cos(a) * 0.3, 1.3, Math.sin(a) * 0.3], [Math.cos(a) * 0.56, 1.26, Math.sin(a) * 0.56], [Math.cos(a) * 0.6, 1.12, Math.sin(a) * 0.6]], 3), (t) => 0.07 * (1 - t * 0.3), 5), 0x2a68c0); }
      for (const [x, y, z, r] of [[0, 1.86, 0, 0.3], [0.26, 1.9, 0.12, 0.2], [-0.24, 1.88, 0.16, 0.22], [0.05, 1.92, -0.28, 0.19], [-0.1, 2.08, 0.02, 0.17], [0.2, 2.06, -0.1, 0.13], [0.42, 1.8, -0.2, 0.12], [-0.4, 1.78, -0.16, 0.13]]) { const b = N.blob(r, 2); N.xform(b, { t: [x, y, z] }); col(b, shadeY(0x8ad0ff, 0xffffff, y - r, y + r), 0.55); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, d = N.blob(0.055, 1); N.xform(d, { t: [Math.cos(a) * 0.7, 1.6, Math.sin(a) * 0.7] }); col(d, 0xeafaff, 0.6); }
    } else if (dev === 'jar') { // 蓄雷瓮: a tall urn bound in coils, three prongs reaching over its mouth
      col(N.lathe(N.smoothPts([[0, 1.16], [0.3, 1.18], [0.52, 1.42], [0.54, 1.74], [0.36, 2.0], [0.3, 2.1], [0.4, 2.2], [0.32, 2.24], [0.24, 2.12], [0, 2.1]], 3), 14), shadeY(0x3a2488, 0xb898ff, 1.15, 2.25));
      for (const [y, r] of [[1.46, 0.56], [1.62, 0.58], [1.78, 0.54]]) { const pts = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * TAU; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); } col(N.tube(pts, 0.035, 5, { capStart: false, capEnd: false }), 0xf0dcff, 0.7); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU + 0.3, cx = Math.cos(a), cz = Math.sin(a); col(N.tube(N.smoothPts([[cx * 0.5, 1.6, cz * 0.5], [cx * 0.74, 1.95, cz * 0.74], [cx * 0.62, 2.4, cz * 0.62], [cx * 0.3, 2.62, cz * 0.3]], 4), (t) => 0.055 * (1 - t * 0.5), 5), shadeY(0x7a5ad0, 0xffffff, 1.6, 2.65), 0.5); const tip = N.blob(0.07, 1); N.xform(tip, { t: [cx * 0.28, 2.64, cz * 0.28] }); col(tip, 0xffffff, 1); }
    } else { // pod: a fat bulb with a split crown and curling tendrils
      col(N.blob(0.52, 2, noise, 0.06, 1.4, [1, 0.92, 1]), shadeY(0x3a8a20, 0xc8f060, -0.5, 0.5)); N.xform(parts[0], { t: [0, 1.62, 0] });
      for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, b = N.blob(0.36, 1, null, 0, 1, [0.6, 1, 0.16]); N.xform(b, { r: [0.5, 0, 0] }); N.xform(b, { t: [0, 2.06, 0.3] }); N.xform(b, { r: [0, a, 0] }); col(b, shadeY(0x5aaa30, 0xf0ffa0, 1.9, 2.4), 0.2); }
      for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, cx = Math.cos(a), cz = Math.sin(a); col(N.tube(N.smoothPts([[cx * 0.4, 1.3, cz * 0.4], [cx * 0.78, 1.36, cz * 0.78], [cx * 0.86, 1.66, cz * 0.86], [cx * 0.66, 1.76, cz * 0.66]], 4), (t) => 0.06 * (1 - t * 0.7), 5), 0x6ab830); }
      col(N.lathe([[0, 1.16], [0.4, 1.18], [0.34, 1.3], [0, 1.32]], 10), 0x4a9a28);
    }
    return N.merge(parts);
  });
}
/** 地脉花: a blossom of light growing where a ley line surfaces. Half-closed around a floating seed of light until a core is set on it; then it opens flat around the core's base.
 *  returns {group, outer[], inner[], orb, halo} — petals are pivots; tilt them with rotation.x */
export function leyBlossom(game) {
  const group = new THREE.Group(), gold = (lo, hi, y0, y1) => shadeY(lo, hi, y0, y1);
  const petalGeo = (key, len, wid) => G('leyP' + key, () => { const g = N.blob(0.5, 2, null, 0, 1, [wid, len, 0.07]); N.xform(g, { t: [0, len * 0.5, 0] }); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / len, k = 1 - Math.pow(N.sat(y), 2.2) * 0.75; p.setX(i, p.getX(i) * k * (0.55 + 0.9 * Math.sin(N.sat(y) * 2.2))); p.setZ(i, p.getZ(i) + Math.sin(N.sat(y) * Math.PI) * 0.09 - Math.abs(p.getX(i)) * 0.25); } g.computeVertexNormals(); N.paint(g, (x, y) => { const t = N.sat(y / len), c = new THREE.Color(0x1a5ad0).lerp(new THREE.Color(0x4ac8ff), N.sat(t * 1.5)).lerp(new THREE.Color(0xe8fcff), N.sat(t * 2.2 - 1.15)); if (Math.abs(x) < 0.035 * (1 - t)) c.multiplyScalar(0.72); return c; }); N.glow(g, (x, y) => 0.02 + 0.3 * Math.pow(N.sat(y / len), 2)); return g; });
  const pm = mat(game, 'leyPetal', () => N.toon(game.atm, { vertexColors: true, emissive: 0x40b8ff, rim: 0.8, rimColor: 0xe8fcff, spec: 0.5, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  const ring = (n, len, wid, r, a0, list) => { for (let i = 0; i < n; i++) { const yaw = new THREE.Group(); yaw.rotation.y = a0 + (i / n) * TAU; const piv = new THREE.Group(); piv.position.set(0, 0.2, r); const m = new THREE.Mesh(petalGeo(len + '_' + wid, len, wid), pm); m.renderOrder = 3; piv.add(m); yaw.add(piv); group.add(yaw); list.push(piv); } };
  const outer = [], inner = []; ring(7, 1.7, 0.36, 0.2, 0, outer); ring(5, 1.25, 0.3, 0.1, 0.45, inner);
  // calyx and roots that crawl out over the ground
  const base = G('leyBase', () => { const parts = [], cup = N.lathe(N.smoothPts([[0, 0], [0.36, 0.02], [0.44, 0.14], [0.34, 0.3], [0.2, 0.34], [0, 0.3]], 3), 10); N.paint(cup, gold(0x14357a, 0x58c0ff, 0, 0.34)); N.glow(cup, 0.2); parts.push(cup);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, pts = []; for (let k = 0; k <= 7; k++) { const t = k / 7, aa = a + t * 1.1 * (i % 2 ? 1 : -1), rr = 0.3 + t * 1.25; pts.push([Math.cos(aa) * rr, 0.1 * (1 - t) + 0.03 + Math.sin(t * 6) * 0.03, Math.sin(aa) * rr]); } const g = N.tube(pts, (t) => 0.085 * (1 - t * 0.85), 5); N.paint(g, (x, y, z) => new THREE.Color(0x12306a).lerp(new THREE.Color(0x7ae0ff), N.sat((Math.hypot(x, z) - 0.3) / 1.25))); N.glow(g, (x, y, z) => 0.15 + 0.7 * N.sat((Math.hypot(x, z) - 0.5) / 1.0)); parts.push(g); }
    return N.merge(parts); });
  const bm = withOutline(new THREE.Mesh(base, mat(game, 'leyBase', () => N.toon(game.atm, { vertexColors: true, emissive: 0x40b8ff, rim: 0.4, outline: 0.012 })))); bm.receiveShadow = true; group.add(bm);
  const orbGeo = G('leyOrb', () => { const g = N.facet(new THREE.OctahedronGeometry(0.24, 0).deleteAttribute('uv')); N.xform(g, { s: [0.8, 1.35, 0.8] }); N.paint(g, () => 0xe8fcff); N.glow(g, 1); return g; });
  const orb = new THREE.Mesh(orbGeo, mat(game, 'leyOrb', () => N.toon(game.atm, { vertexColors: true, emissive: 0x7ad8ff, glowAll: 0.9, rim: 0.8, rimColor: 0xffffff }))); orb.position.y = 1.45; group.add(orb);
  const halo = new THREE.Mesh(ringGeo(0.4, 0.02), mat(game, 'leyHalo', () => N.toon(game.atm, { color: 0x9ae4ff, emissive: 0x7ad8ff, glowAll: 0.7, rim: 0 }))); halo.position.y = 1.45; group.add(halo);
  return { group, outer, inner, orb, halo };
}
/** 岩嶂: a cluster of basalt columns veined with amber — a wall that drinks reactions */
export function bastionMesh(game) {
  const geo = G('bastion', () => { const parts = []; for (const [x, z, r, h] of [[0, 0, 0.5, 2.1], [-0.36, 0.26, 0.36, 1.6], [0.38, 0.2, 0.34, 1.75], [0.05, -0.38, 0.36, 1.45], [0.36, -0.3, 0.26, 1.15], [-0.4, -0.24, 0.28, 1.2]]) {
    const g = N.facet(new THREE.CylinderGeometry(r * 0.86, r, h, 6, 1).deleteAttribute('uv')); N.xform(g, { r: [0, x * 3 + z, 0] }); N.xform(g, { t: [x, h / 2 - 1.05, z] });
    N.paint(g, (px, py, pz) => { const t = N.sat((py + 1.05) / h), c = new THREE.Color(0x4a4658).lerp(new THREE.Color(0xa49cb4), t); if (Math.abs(((py * 2.3 + px * 3) % 1) - 0.5) < 0.07) c.set(0xffc24a); if (py > h - 1.05 - 0.05) c.set(0xffd070); return c; }); N.glow(g, (px, py) => (Math.abs(((py * 2.3 + px * 3) % 1) - 0.5) < 0.07 ? 0.8 : 0)); parts.push(g); }
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(geo, mat(game, 'bastion', () => N.toon(game.atm, { vertexColors: true, emissive: 0xffc24a, rim: 0.4, rimColor: 0xfff0b0, outline: 0.015, spec: 0.3 })))); m.castShadow = true; m.receiveShadow = true; return m;
}
/** returns {group, crystal, rings[], head} */
export function coreMesh(game, el, dev = null) {
  const e = EL[el], group = new THREE.Group();
  const ped = withOutline(new THREE.Mesh(pedestalGeo(), plainMat(game, 'ped', { rim: 0.4, spec: 0.3 }))); ped.castShadow = true; group.add(ped);
  const head = withOutline(new THREE.Mesh(dev ? devHeadGeo(dev) : headGeo(el), mat(game, 'head' + el, () => N.toon(game.atm, { vertexColors: true, emissive: e.color, rim: 0.6, rimColor: e.hi, outline: 0.015, spec: 0.5 })))); head.castShadow = true; group.add(head);
  const crystal = new THREE.Mesh(crystalGeo(el), mat(game, 'cry' + el, () => N.toon(game.atm, { vertexColors: true, emissive: e.color, rim: 0.7, rimColor: e.hi, spec: 0.9 }))); crystal.position.y = 2.2; if (dev) crystal.scale.setScalar(0.62); group.add(crystal);
  const band = new THREE.Mesh(ringGeo(0.4, 0.04), mat(game, 'ring' + el, () => N.toon(game.atm, { color: e.color, emissive: e.color, glowAll: 0.55, rim: 0 }))); band.position.y = 0.66; group.add(band);
  const rings = []; for (let i = 0; i < 2; i++) { const r = new THREE.Mesh(ringGeo(0.5 + i * 0.16, 0.02), mat(game, 'ring' + el, () => N.toon(game.atm, { color: e.color, emissive: e.color, glowAll: 0.55, rim: 0 }))); r.position.y = 2.2; r.rotation.set(0.5 + i * 0.8, 0, 0.3 * i); group.add(r); rings.push(r); }
  return { group, crystal, rings, head, ped };
}

// ── the lamp shrine (goal) ──
export function shrineMesh(game) {
  const group = new THREE.Group();
  const base = N.lathe(N.smoothPts([[0, 0], [1.5, 0], [1.56, 0.14], [1.2, 0.24], [1.16, 0.4], [0.7, 0.5], [0.44, 0.9], [0.36, 1.6], [0.5, 1.82], [0.7, 1.9], [0.62, 2.02], [0, 2.06]], 3), 16);
  N.paint(base, (x, y) => { const c = new THREE.Color(0xb9b4d2).lerp(new THREE.Color(0xdcd8ea), N.sat(y / 2)); if (y > 1.78) c.set(0xe0b450); else if (y < 0.26) c.set(0x9d98bc); return c; });
  const b = withOutline(new THREE.Mesh(base, plainMat(game, 'marble', { rim: 0.5, rimColor: 0xcfe8ff, spec: 0.35, outline: 0.02, outlineColor: 0x4a4a78 }))); b.castShadow = true; b.receiveShadow = true; group.add(b);
  // cradle arms
  const arms = []; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; const t = N.tube(N.smoothPts([[Math.cos(a) * 0.55, 1.95, Math.sin(a) * 0.55], [Math.cos(a) * 1.05, 2.5, Math.sin(a) * 1.05], [Math.cos(a) * 0.95, 3.2, Math.sin(a) * 0.95], [Math.cos(a) * 0.4, 3.7, Math.sin(a) * 0.4]], 4), (u) => 0.1 * (1 - u * 0.7), 6); N.paint(t, shadeY(0xc89a40, 0xfff0b0, 1.9, 3.7)); arms.push(t); }
  const am = withOutline(new THREE.Mesh(N.merge(arms), plainMat(game, 'gold', { spec: 0.8, rim: 0.6 }))); am.castShadow = true; group.add(am);
  let fl = new THREE.OctahedronGeometry(0.55, 1); fl.deleteAttribute('uv'); fl.scale(0.8, 1.25, 0.8); fl = N.facet(fl); N.paint(fl, shadeY(0x2a9cf0, 0xa8f0ff, -0.6, 0.6)); N.glow(fl, (x, y) => 0.25 + 0.3 * N.sat(y + 0.5));
  const flame = new THREE.Mesh(fl, mat(game, 'lampflame', () => N.toon(game.atm, { vertexColors: true, emissive: 0x58c8ff, rim: 0.8, rimColor: 0xe8fbff, spec: 0.7 }))); flame.position.y = 2.85; group.add(flame);
  const ring = new THREE.Mesh(ringGeo(1.0, 0.035), glowMat(game, 0xfff0b0, 'lampring')); ring.position.y = 2.85; group.add(ring);
  const dais = N.lathe([[0, 0.52], [1.72, 0.52], [1.78, 0.46], [1.78, 0.36], [2.12, 0.34], [2.18, 0.28], [2.18, 0.18], [2.52, 0.16], [2.58, 0.1], [2.58, -0.4], [0, -0.4]], 20);
  N.paint(dais, (x, y, z) => { const r = Math.hypot(x, z), c = new THREE.Color(0xcfcbe4).multiplyScalar(0.84 + 0.16 * N.sat(y * 2)); if (y > 0.5 && r > 1.2 && r < 1.34) c.set(0x9ae8ff); else if ((y > 0.3 && y < 0.38) || (y > 0.12 && y < 0.2)) c.set(0xe0b450); return c; }); N.glow(dais, (x, y, z) => { const r = Math.hypot(x, z); return y > 0.5 && r > 1.2 && r < 1.34 ? 0.7 : 0; });
  const dm = withOutline(new THREE.Mesh(dais, mat(game, 'dais', () => N.toon(game.atm, { vertexColors: true, emissive: 0x8ae8ff, rim: 0.4, rimColor: 0xcfe8ff, spec: 0.3, outline: 0.02, outlineColor: 0x4a4a78 })))); dm.position.y = -0.5; dm.receiveShadow = true; group.add(dm);
  return { group, flame, ring };
}
/** a sliding portcullis for indoor doorways */
export function gateMesh(game, w = 3.3, h = 2.9) {
  const parts = []; for (let i = 0; i < 6; i++) { const x = (i / 5 - 0.5) * (w - 0.3), bar = N.tube([[x, 0, 0], [x, h, 0]], (t) => 0.085, 6); N.paint(bar, shadeY(0x4a4660, 0x9a94b8, 0, h)); parts.push(bar); const tip = N.lathe([[0, 0], [0.13, 0.08], [0, 0.34]], 5); N.xform(tip, { r: [Math.PI, 0, 0] }); N.xform(tip, { t: [x, 0.02, 0] }); N.paint(tip, () => 0xe0b450); parts.push(tip); }
  for (const y of [0.55, h - 0.35]) { const beam = N.softBox(w, 0.24, 0.24, { bevel: 0.05, seg: 2 }); N.xform(beam, { t: [0, y, 0] }); N.paint(beam, () => 0xd8ac4c); parts.push(beam); }
  const m = withOutline(new THREE.Mesh(N.merge(parts), plainMat(game, 'gate', { spec: 0.7, rim: 0.5 }))); m.castShadow = true; return m;
}
/** spawn rift: an arch of dark crystal prisms around a slowly turning portal. returns a Group; userData.spin is the disc */
export function riftMesh(game) {
  const geos = [], rng = new N.RNG(4), cA = new THREE.Color(0x2a1c48), cB = new THREE.Color(0xa67cff), c = new THREE.Color();
  for (let i = 0; i < 11; i++) {
    const a = -0.25 + (i / 10) * (Math.PI + 0.5), r = 1.75, h = 1.0 + rng.next() * 1.0 + Math.sin(a) * 0.5, rad = 0.2 + rng.next() * 0.12;
    let g = N.lathe([[0, -0.25], [rad, -0.25], [rad * 0.9, h * 0.55], [rad * 0.8, h * 0.78], [rad * 0.28, h * 0.95], [0, h]], 6); g.deleteAttribute('uv'); g = N.facet(g);
    N.xform(g, { r: [rng.range(-0.25, 0.25), rng.next() * 3, a - Math.PI / 2 + rng.range(-0.2, 0.2)] }); N.xform(g, { t: [Math.cos(a) * r, Math.sin(a) * r * 1.15 + 0.15, rng.range(-0.15, 0.15)] });
    N.paint(g, (x, y, z, nx, ny) => c.copy(cA).lerp(cB, N.sat(y / 3.2 * 0.7 + (nx + ny) * 0.2 + 0.1))); N.glow(g, (x, y) => N.sat(y / 3) * 0.55); geos.push(g);
  }
  for (const sx of [-1, 1]) { const base = N.blob(0.75, 2, noise, 0.25, 1.4, [1.1, 0.55, 1], sx * 3 + 9); N.xform(base, { t: [sx * 1.85, 0.1, 0] }); N.paint(base, (x, y, z, nx, ny) => c.copy(cA).lerp(new THREE.Color(0x6a58a0), N.sat(ny * 0.6 + 0.4))); N.glow(base, 0); geos.push(base); }
  const arch = withOutline(new THREE.Mesh(N.merge(geos), mat(game, 'rift', () => N.toon(game.atm, { vertexColors: true, emissive: 0x8a5cff, rim: 0.8, rimColor: 0xd0b0ff, outline: 0.02, spec: 0.7 })))); arch.castShadow = true;
  const d = N.lathe([[0, 0.06], [0.5, 0.05], [1.15, 0.03], [1.42, 0], [1.15, -0.03], [0.5, -0.05], [0, -0.06]], 28); d.rotateX(Math.PI / 2);
  N.paint(d, (x, y) => { const r = Math.hypot(x, y) / 1.42, a = Math.atan2(y, x), sw = Math.sin(a * 3 + r * 7) * 0.5 + 0.5; return c.setRGB(0.1, 0.05, 0.25).lerp(new THREE.Color(0xc8a4ff), N.sat((1 - r) * 0.5 + sw * 0.55 * r)); }); N.glow(d, (x, y) => { const r = Math.hypot(x, y) / 1.42, a = Math.atan2(y, x); return 0.25 + 0.6 * (Math.sin(a * 3 + r * 7) * 0.5 + 0.5) * (0.4 + 0.6 * r); });
  const disc = new THREE.Mesh(d, mat(game, 'riftdisc', () => N.toon(game.atm, { vertexColors: true, emissive: 0x9a6cff, rim: 0, side: THREE.DoubleSide }))); disc.position.y = 1.45;
  const g = new THREE.Group(); g.add(arch, disc); g.userData.spin = disc; return g;
}
export function riftBridgeMat(game) { return mat(game, 'riftbridge', () => N.toon(game.atm, { vertexColors: true, color: 0x5a3ca8, emissive: 0x6a4cff, glowAll: 0.35, rim: 0.9, rimColor: 0xd0b8ff, spec: 0.6 })); }
/** stone / rope bridge deck between two points (visual only). kind: 'stone' | 'wood' */
export function bridgeMesh(game, len, width = 2.2, kind = 'wood') {
  const parts = [], n = Math.max(3, Math.round(len / 0.75));
  if (kind === 'wood') {
    for (let i = 0; i < n; i++) { const g = N.softBox(0.62, 0.16, width, { bevel: 0.04, seg: 3, noise, amp: 0.02 }); const t = (i + 0.5) / n, sag = -Math.sin(t * Math.PI) * len * 0.035; N.xform(g, { r: [0, (noise.n2(i, 3) * 0.08), 0] }); N.xform(g, { t: [(t - 0.5) * len, sag, 0] }); N.paint(g, () => new THREE.Color(0xffffff).multiplyScalar(0.85 + noise.n2(i * 3, 1) * 0.15)); parts.push(g); }
    for (const s of [-1, 1]) { const pts = []; for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([(t - 0.5) * len, -Math.sin(t * Math.PI) * len * 0.035 + 0.02, s * (width / 2 - 0.12)]); } const rope = N.tube(pts, 0.06, 5); N.paint(rope, () => 0x6a4a30); parts.push(rope);
      for (const e of [-1, 1]) { const post = N.tube([[e * (len / 2 + 0.1), -0.3, s * width / 2], [e * (len / 2 + 0.1), 0.9, s * width / 2]], (t) => 0.1 * (1 - t * 0.3), 6); N.paint(post, () => 0x8a623c); parts.push(post); } }
    const m = withOutline(new THREE.Mesh(N.merge(parts), woodMat(game))); m.castShadow = true; m.receiveShadow = true; return m;
  }
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, arch = Math.sin(t * Math.PI) * len * 0.05; const g = N.softBox(len / n + 0.04, 0.5, width, { bevel: 0.08, seg: 3, noise, amp: 0.03 }); N.xform(g, { t: [(t - 0.5) * len, arch - 0.25, 0] }); N.paint(g, () => new THREE.Color(0xffffff).multiplyScalar(0.84 + noise.n2(i * 3, 7) * 0.16)); parts.push(g); }
  const m = withOutline(new THREE.Mesh(N.merge(parts), stoneMat(game))); m.castShadow = true; m.receiveShadow = true; return m;
}
/** ruined pillar / arch pieces for scenery */
export function pillarMesh(game, h = 3.2, broken = 0.3) {
  // a broken shaft ends in a level break (chipped round the rim, never above it), so whatever is stood on it sits flush; `stand` is that height
  const whole = broken < 0.15, H = whole ? h : h * (1 - broken * 0.25), top = whole ? H + 0.19 : H;
  const prof = N.smoothPts(whole ? [[0, 0], [0.62, 0], [0.64, 0.16], [0.46, 0.3], [0.42, H * 0.5], [0.44, H - 0.3], [0.58, H - 0.14], [0.56, H], [0, H]] : [[0, 0], [0.62, 0], [0.64, 0.16], [0.46, 0.3], [0.42, H * 0.5], [0.43, H - 0.05], [0.4, H], [0, H]], 3);
  const g = N.lathe(prof, 10), p = g.attributes.position, y0 = H - 0.5 - broken * 0.5; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), f = 1 + Math.cos(a * 8) * 0.04 * (y > 0.35 && y < H - 0.35 ? 1 : 0), cut = !whole && y > y0 && r > 0.3 ? Math.max(0, noise.n2(a * 2, 3 + h)) * 1.1 * broken * (y - y0) : 0; p.setXYZ(i, x * f, y - cut, z * f); }
  g.computeVertexNormals(); N.paint(g, (x, y) => new THREE.Color(0xffffff).multiplyScalar(0.8 + 0.2 * N.sat(y / h)));
  const parts = [g], pl = N.softBox(1.5, 0.3, 1.5, { bevel: 0.07, seg: 3, noise, amp: 0.03 }); N.xform(pl, { t: [0, 0.05, 0] }); N.paint(pl, () => new THREE.Color(0xd8d4e2)); parts.push(pl);
  if (broken < 0.15) { const ab = N.softBox(1.36, 0.26, 1.36, { bevel: 0.06, seg: 3, noise, amp: 0.03 }); N.xform(ab, { t: [0, h + 0.06, 0] }); N.paint(ab, () => new THREE.Color(0xf0ecf6)); parts.push(ab); }
  else for (let i = 0; i < 3; i++) { const rb = N.blob(0.26 + i * 0.05, 1, noise, 0.3, 1.5, [1, 0.7, 1], i * 5 + h); N.xform(rb, { t: [Math.cos(i * 2.2 + h) * (0.9 + i * 0.25), 0.12, Math.sin(i * 2.2 + h) * (0.9 + i * 0.25)] }); N.paint(rb, () => new THREE.Color(0xc4c0d0)); parts.push(N.facet(rb)); }   // fallen rubble
  for (let i = 0; i < 5; i++) { const a = i * 1.9 + h, y0 = 0.3 + (i / 5) * h * 0.55, iv = N.blob(0.2, 1, noise, 0.3, 2, [1.2, 0.6, 0.5], i * 3); N.xform(iv, { t: [Math.cos(a) * 0.46, y0, Math.sin(a) * 0.46] }); N.paint(iv, () => new THREE.Color(i % 2 ? 0x5a9a4a : 0x7cba58)); parts.push(iv); }   // creeping ivy
  const m = withOutline(new THREE.Mesh(N.merge(parts), stoneMat(game))); m.castShadow = true; m.receiveShadow = true; m.userData.stand = top; return m;
}
export function mushroomGeo(seed = 1, h = 2.4, capR = 1.4, colors = [0x5a3a9a, 0xff8ad8]) {
  const rng = new N.RNG(seed), bend = rng.range(-0.4, 0.4);
  const stem = N.tube(N.smoothPts([[0, -0.2, 0], [bend * 0.4, h * 0.5, 0], [bend, h, 0]], 4), (t) => 0.22 * (1.25 - t * 0.5), 7); N.paint(stem, shadeY(0xd8d0e8, 0xffffff, 0, h)); N.glow(stem, 0.1);
  const cap = N.lathe(N.smoothPts([[0, 0.55], [capR * 0.5, 0.48], [capR * 0.92, 0.2], [capR, -0.02], [capR * 0.86, -0.1], [capR * 0.4, 0.02], [0, 0.05]], 3), 12); N.xform(cap, { r: [0, 0, -bend * 0.4] }); N.xform(cap, { t: [bend, h, 0] });
  const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color(); N.paint(cap, (x, y, z, nx, ny) => c.copy(ny < -0.2 ? cB : cA).lerp(cB, ny < -0.2 ? 0 : N.sat(noise.n3(x * 2, y * 2, z * 2) * 1.5 - 0.3))); N.glow(cap, (x, y, z) => (y < h + 0.05 ? 0.85 : 0.12));
  return N.merge([stem, cap]);
}

/** rooted helpers that are not towers: a honey bloom, a flame bloom, a frost bloom, a bramble mat, a puffball */
export function plantMesh(game, kind) {
  const geo = G('plant_' + kind, () => {
    const parts = [], rng = new N.RNG(kind.length * 31 + kind.charCodeAt(0)), c = new THREE.Color();
    const stem = (h, lean = 0.12, r = 0.07, col = [0x3c8a3a, 0x9ad860]) => { const t = N.tube(N.smoothPts([[0, -0.1, 0], [lean * 0.4, h * 0.5, lean * 0.2], [lean, h, 0]], 3), (u) => r * (1.2 - u * 0.5), 6); N.paint(t, shadeY(col[0], col[1], 0, h)); N.glow(t, 0); parts.push(t); };
    const leaf = (a, len, y, col = 0x58b048) => { const l = N.blob(len, 1, null, 0, 1, [1, 0.12, 0.42]); N.xform(l, { r: [0, 0, 0.45] }); N.xform(l, { t: [len * 0.8, y, 0] }); N.xform(l, { r: [0, a, 0] }); N.paint(l, shadeY(col, 0xb8ec78, y - 0.2, y + 0.4)); N.glow(l, 0); parts.push(l); };
    const petals = (n, r, y, len, cols, tilt = 0.5, glow = 0.1, w = 0.5, cx = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + y, p = N.blob(len, 1, null, 0, 1, [1, 0.16, w]); N.xform(p, { r: [0, 0, tilt] }); N.xform(p, { t: [r + len * 0.7, y, 0] }); N.xform(p, { r: [0, a, 0] }); N.xform(p, { t: [cx, 0, 0] }); const A = new THREE.Color(cols[0]), B = new THREE.Color(cols[1]); N.paint(p, (x, yy, z) => c.copy(A).lerp(B, N.sat((Math.hypot(x - cx, z) - r) / (len * 1.6)))); N.glow(p, glow); parts.push(p); } };
    if (kind === 'honey') {
      stem(0.95, 0.1); leaf(0.4, 0.3, 0.3); leaf(3.4, 0.28, 0.45); petals(8, 0.14, 1.0, 0.27, [0xffd24a, 0xfff4b0], 0.28, 0.18, 0.55, 0.1); petals(6, 0.05, 1.08, 0.17, [0xffa030, 0xffe070], 0.7, 0.3, 0.6, 0.1);
      const heart = N.blob(0.2, 2, null, 0, 1, [1, 0.8, 1]); N.xform(heart, { t: [0.1, 1.1, 0] }); N.paint(heart, shadeY(0xffb028, 0xfffbe0, 0.95, 1.25)); N.glow(heart, 0.9); parts.push(heart);
    } else if (kind === 'ember') {
      stem(0.7, 0.08, 0.08, [0x6a3a2a, 0xc86a38]); leaf(1.2, 0.26, 0.22, 0x9a4a30); leaf(4.3, 0.26, 0.3, 0x9a4a30); petals(6, 0.1, 0.74, 0.26, [0xd83a1c, 0xff9a3a], 0.75, 0.25, 0.6, 0.08);
      const bud = N.lathe(N.smoothPts([[0, 0.72], [0.2, 0.84], [0.24, 1.02], [0.15, 1.26], [0.05, 1.46], [0, 1.56]], 3), 8); N.xform(bud, { t: [0.08, 0, 0] }); N.paint(bud, shadeY(0xff5a1c, 0xfff0a0, 0.74, 1.5)); N.glow(bud, (x, y) => 0.5 + 0.5 * N.sat((y - 0.8) * 1.4)); parts.push(bud);
    } else if (kind === 'rime') {
      stem(0.6, 0.06, 0.07, [0x5a8ab8, 0xc8ecff]); leaf(0.6, 0.26, 0.2, 0x7ab8d8); leaf(3.6, 0.26, 0.26, 0x7ab8d8);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, tl = i % 2 ? 0.95 : 0.55, sp = N.facet(N.lathe([[0, 0], [0.09, 0.12], [0.06, 0.4], [0, 0.62 + (i % 2) * 0.14]], 4)); N.xform(sp, { r: [0, 0, -tl] }); N.xform(sp, { t: [0.06, 0.66, 0] }); N.xform(sp, { r: [0, a, 0] }); N.paint(sp, shadeY(0x7ac8f0, 0xffffff, 0.6, 1.2)); N.glow(sp, (x, y) => 0.25 + 0.5 * N.sat(y - 0.7)); parts.push(sp); }
      const core = N.facet(N.lathe([[0, 0.62], [0.13, 0.8], [0.1, 1.05], [0, 1.3]], 5)); N.paint(core, shadeY(0xa8e4ff, 0xffffff, 0.6, 1.3)); N.glow(core, 0.8); parts.push(core);
    } else if (kind === 'vine') { // 钩藤: a coiled stalk as thick as a wrist, ending in a hooked claw
      const pts = []; for (let i = 0; i <= 12; i++) { const u = i / 12, a = u * 5.2, r = 0.26 * (1 - u * 0.75); pts.push([Math.cos(a) * r, u * 1.05, Math.sin(a) * r]); } const coil = N.tube(N.smoothPts(pts, 2), (u) => 0.1 * (1.15 - u * 0.5), 6); N.paint(coil, shadeY(0x2f6a2c, 0x8ad058, 0, 1.1)); N.glow(coil, 0); parts.push(coil);
      const hook = N.tube(N.smoothPts([[0.05, 1.03, 0.02], [0.12, 1.3, 0.05], [0.34, 1.44, 0.04], [0.54, 1.32, 0.02], [0.56, 1.1, 0]], 4), (u) => 0.08 * (1.1 - u * 0.95), 6); N.paint(hook, shadeY(0x6ab838, 0xe8ff9a, 1.0, 1.45)); N.glow(hook, (x, y) => 0.25 + 0.5 * N.sat((x - 0.2) * 2)); parts.push(hook);
      for (const [a, y] of [[0.6, 0.22], [2.6, 0.42], [4.5, 0.62], [5.9, 0.82]]) leaf(a, 0.24, y, 0x3f9a3a);
      for (let i = 0; i < 4; i++) { const u = 0.25 + i * 0.2, a = u * 5.2 + 1.2, r = 0.26 * (1 - u * 0.75) + 0.08, th = N.lathe([[0, 0], [0.04, 0.02], [0, 0.2]], 4); N.xform(th, { r: [0, 0, -1.2] }); N.xform(th, { t: [r, u * 1.05, 0] }); N.xform(th, { r: [0, -a, 0] }); N.paint(th, shadeY(0xb8e060, 0xffffc8, 0, 1.1)); N.glow(th, 0.3); parts.push(th); }
      const bud = N.blob(0.1, 1, null, 0, 1, [1, 1.3, 1]); N.xform(bud, { t: [0.1, 1.24, 0.04] }); N.paint(bud, () => 0xffe070); N.glow(bud, 0.9); parts.push(bud);
    } else if (kind === 'thorn') {
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + rng.range(-0.3, 0.3), L = rng.range(0.62, 0.92), v = N.tube(N.smoothPts([[0, 0.02, 0], [L * 0.4, 0.24, 0.1], [L * 0.8, 0.12, -0.08], [L, 0.02, 0]], 3), (u) => 0.075 * (1.15 - u * 0.6), 5); N.xform(v, { r: [0, a, 0] }); N.paint(v, shadeY(0x3a6a34, 0x8ac858, 0, 0.3)); N.glow(v, 0); parts.push(v);
        for (let k = 0; k < 3; k++) { const u = 0.3 + k * 0.28, th = N.lathe([[0, 0], [0.05, 0.02], [0, 0.26]], 4); N.xform(th, { r: [rng.range(-0.5, 0.5), 0, rng.range(-0.5, 0.5)] }); N.xform(th, { t: [L * u, 0.16 + Math.sin(u * 3) * 0.06, 0] }); N.xform(th, { r: [0, a, 0] }); N.paint(th, shadeY(0x8a4ab8, 0xf0c8ff, 0.1, 0.45)); N.glow(th, 0.3); parts.push(th); } }
      const knot = N.blob(0.2, 1, noise, 0.2, 2, [1, 0.6, 1], 3); N.xform(knot, { t: [0, 0.1, 0] }); N.paint(knot, () => 0x4a7a3c); N.glow(knot, 0); parts.push(knot);
    } else {
      stem(0.85, 0.16, 0.055); leaf(2.2, 0.26, 0.18); leaf(5.2, 0.24, 0.24);
      const ball = N.blob(0.36, 2, noise, 0.1, 3.2, [1, 1, 1], 9); N.xform(ball, { t: [0.16, 1.12, 0] }); N.paint(ball, (x, y, z) => c.set(0x9ad8c0).lerp(new THREE.Color(0xf4fff8), N.sat((y - 0.85) * 1.8))); N.glow(ball, 0.03); parts.push(ball);
      for (let i = 0; i < 12; i++) { const a = rng.next() * TAU, e = rng.range(-0.7, 1.2), d = 0.42, s = N.blob(0.055, 1); N.xform(s, { t: [0.16 + Math.cos(a) * Math.cos(e) * d, 1.12 + Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d] }); N.paint(s, () => 0xf0fff8); N.glow(s, 0.18); parts.push(s); }
    }
    return N.merge(parts);
  });
  const EM = { honey: 0xffc040, ember: 0xff6a20, rime: 0x9adcff, thorn: 0xb070e0, puff: 0xc8ffe8, vine: 0xb8e850 };
  return withOutline(new THREE.Mesh(geo, mat(game, 'plant_' + kind, () => N.toon(game.atm, { vertexColors: true, emissive: EM[kind], rim: 0.4, rimColor: 0xffffff, outline: 0.016, outlineColor: 0x24301c }))));
}

// ── gadgets: things that are neither walls nor towers ──
const loop = (r, y, n = 18) => { const pts = []; for (let i = 0; i <= n; i++) { const a = (i / n) * TAU; pts.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return pts; };
/** 燃素罐: a fat clay jar bound with rope, flame glyphs fired into its belly, a fuse of light at the neck */
export function kegMesh(game) {
  const geo = G('keg', () => { const parts = [], col = (g, c, gl = 0) => { N.paint(g, typeof c === 'function' ? c : () => c); N.glow(g, gl); parts.push(g); return g; };
    col(N.lathe(N.smoothPts([[0, -0.52], [0.34, -0.5], [0.54, -0.22], [0.56, 0.08], [0.42, 0.34], [0.25, 0.42], [0.28, 0.5], [0.2, 0.55], [0, 0.55]], 3), 16), (x, y, z) => new THREE.Color(0x7a3018).lerp(new THREE.Color(0xf08a48), N.sat(y + 0.55)).multiplyScalar(0.9 + 0.1 * Math.sin(y * 40)));
    for (const [y, r] of [[-0.3, 0.52], [0.2, 0.52]]) col(N.tube(loop(r, y), 0.04, 5, { capStart: false, capEnd: false }), 0xead4a0);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, f = N.lathe(N.smoothPts([[0, -0.16], [0.1, -0.08], [0.07, 0.06], [0, 0.2]], 3), 6); N.xform(f, { s: [1, 1, 0.35] }); N.xform(f, { t: [0, -0.05, 0.555] }); N.xform(f, { r: [0, a, 0] }); col(f, shadeY(0xff9a30, 0xfff0a0, -0.2, 0.15), 0.85); }
    col(N.tube(N.smoothPts([[0, 0.52, 0], [0.04, 0.68, 0.02], [0.14, 0.78, 0.03], [0.2, 0.72, 0]], 4), (t) => 0.035 * (1 - t * 0.4), 5), 0xfff0b0, 1);
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(geo, mat(game, 'keg', () => N.toon(game.atm, { vertexColors: true, emissive: 0xff8a30, rim: 0.4, rimColor: 0xffe0a0, outline: 0.016, outlineColor: 0x3a1a10 })))); m.castShadow = true; return m;
}
/** 霜砖: a block of clear ice cut in facets, frost flowers growing out of the top */
export function frostMesh(game) {
  const geo = G('frost', () => { const parts = [], c = new THREE.Color();
    const body = N.facet(N.softBox(1.42, 1.4, 1.42, { bevel: 0.2, seg: 2, noise, amp: 0.05, freq: 1.1 })); N.paint(body, (x, y, z) => c.set(0x58b0e8).lerp(new THREE.Color(0xf0ffff), N.sat(y * 0.6 + 0.5) * 0.75 + (noise.n3(x * 3, y * 3, z * 3) > 0.2 ? 0.2 : 0))); N.glow(body, (x, y) => 0.12 + 0.2 * N.sat(y)); parts.push(body);
    for (const [x, z, h, r] of [[0.2, 0.15, 0.5, 0.16], [-0.3, -0.1, 0.36, 0.13], [0.05, -0.38, 0.3, 0.11], [-0.2, 0.36, 0.26, 0.1], [0.42, -0.3, 0.22, 0.09]]) { const sp = N.facet(N.lathe([[0, 0], [r, h * 0.2], [r * 0.6, h * 0.7], [0, h]], 5)); N.xform(sp, { r: [x * 0.6, x * 9, -z * 0.6] }); N.xform(sp, { t: [x, 0.68, z] }); N.paint(sp, shadeY(0x9ad8ff, 0xffffff, 0.68, 0.68 + h)); N.glow(sp, 0.5); parts.push(sp); }
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(geo, mat(game, 'frost', () => N.toon(game.atm, { vertexColors: true, emissive: 0x8fe6ff, rim: 0.9, rimColor: 0xffffff, outline: 0.016, outlineColor: 0x2a5078, spec: 0.9 })))); m.castShadow = true; return m;
}
/** 风陀螺: a wide-shouldered top with three swept vanes */
export function topMesh(game) {
  const geo = G('top', () => { const parts = [], col = (g, c, gl = 0) => { N.paint(g, typeof c === 'function' ? c : () => c); N.glow(g, gl); parts.push(g); return g; };
    col(N.lathe(N.smoothPts([[0, -0.5], [0.07, -0.4], [0.3, -0.12], [0.5, 0.0], [0.52, 0.08], [0.44, 0.14], [0.2, 0.2], [0.1, 0.3], [0.09, 0.44], [0.15, 0.5], [0.1, 0.56], [0, 0.56]], 3), 18), shadeY(0x14806a, 0xb8ffe6, -0.5, 0.5));
    col(N.tube(loop(0.51, 0.05, 24), 0.04, 5, { capStart: false, capEnd: false }), 0xf4fff8, 0.8);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * TAU, v = N.blob(0.3, 1, null, 0, 1, [1, 0.12, 0.42]); N.xform(v, { r: [0.35, 0.5, 0] }); N.xform(v, { t: [0.56, 0.1, 0] }); N.xform(v, { r: [0, a, 0] }); col(v, (x, y, z) => new THREE.Color(0x2aa888).lerp(new THREE.Color(0xf0fff8), N.sat((Math.hypot(x, z) - 0.4) * 2.2)), 0.35); }
    col(N.blob(0.1, 1), 0xffffff, 1); N.xform(parts[parts.length - 1], { t: [0, 0.6, 0] });
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(geo, mat(game, 'top', () => N.toon(game.atm, { vertexColors: true, emissive: 0x58e8b8, rim: 0.6, rimColor: 0xd0fff0, outline: 0.016, outlineColor: 0x103830, spec: 0.6 })))); m.castShadow = true; return m;
}
/** 镇岳碑: a tall stele of banded stone on a plinth, lines of gold script, a capstone of light */
export function steleMesh(game) {
  const geo = G('stele', () => { const parts = [], c = new THREE.Color();
    const shaft = N.facet(new THREE.CylinderGeometry(0.4, 0.52, 3.2, 6, 16).deleteAttribute('uv')); N.xform(shaft, { t: [0, -0.05, 0] });
    N.paint(shaft, (x, y, z) => { const t = N.sat((y + 1.65) / 3.2); c.set(0x4a4658).lerp(new THREE.Color(0xb0a8c0), t); if (Math.abs(((y * 1.25 + 0.3) % 1) - 0.5) < 0.09) c.set(0xffc24a); return c; }); N.glow(shaft, (x, y, z) => (Math.abs(((y * 1.25 + 0.3) % 1) - 0.5) < 0.09 ? 0.8 : 0)); parts.push(shaft);
    const plinth = N.softBox(1.12, 0.3, 1.12, { bevel: 0.08, seg: 3, noise, amp: 0.02 }); N.xform(plinth, { t: [0, -1.74, 0] }); N.paint(plinth, () => 0x6a6478); N.glow(plinth, 0); parts.push(plinth);
    const collar = N.softBox(0.98, 0.18, 0.98, { bevel: 0.06, seg: 3 }); N.xform(collar, { t: [0, 1.52, 0] }); N.paint(collar, () => 0xc8c0d8); N.glow(collar, 0); parts.push(collar);
    const cap = N.facet(new THREE.ConeGeometry(0.44, 0.42, 6).deleteAttribute('uv')); N.xform(cap, { t: [0, 1.8, 0] }); N.paint(cap, shadeY(0xffc24a, 0xfff4c0, 1.6, 2.0)); N.glow(cap, 0.85); parts.push(cap);
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(geo, mat(game, 'stele', () => N.toon(game.atm, { vertexColors: true, emissive: 0xffc24a, rim: 0.4, rimColor: 0xfff0b0, outline: 0.016, spec: 0.3 })))); m.castShadow = true; m.receiveShadow = true; return m;
}
/** the mesh of a piece that is neither a core, a plant, nor one of the first building blocks — or null */
export function gadgetMesh(game, kind) { return kind === 'keg' ? kegMesh(game) : kind === 'frost' ? frostMesh(game) : kind === 'top' ? topMesh(game) : kind === 'stele' ? steleMesh(game) : null; }
