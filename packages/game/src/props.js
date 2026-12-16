// Scenery props — windmills, lanterns, ruin arches, lily pads, giant fungi, stalagmites, sky rocks. All lofted / lathed / noise-shaped.
import * as N from 'ningine';
import * as M from './models.js';
const { THREE } = N;
const TAU = Math.PI * 2, noise = new N.Noise(303);
const shadeY = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); N.addOutline(o); o.castShadow = true; o.receiveShadow = true; return o; };

/** hilltop windmill; returns {group, rotor} — spin rotor.rotation.z */
export function windmill(game, h = 7) {
  const group = new THREE.Group();
  const tower = N.lathe(N.smoothPts([[0, 0], [1.7, 0], [1.75, 0.3], [1.45, 0.6], [1.15, h * 0.55], [1.0, h - 0.3], [1.2, h - 0.1], [1.2, h], [0, h]], 3), 14);
  N.paint(tower, (x, y, z) => new THREE.Color(0xf2e8d8).multiplyScalar(0.84 + 0.16 * N.sat(y / h) + noise.n3(x * 2, y * 0.8, z * 2) * 0.05));
  group.add(mesh(tower, M.plainMat(game, 'plaster', { rim: 0.35, outline: 0.02, outlineColor: 0x5a4a44 })));
  const roof = N.lathe(N.smoothPts([[0, h + 2.3], [0.5, h + 1.6], [1.2, h + 0.5], [1.65, h - 0.05], [1.5, h - 0.15], [0, h - 0.1]], 3), 14); N.paint(roof, shadeY(0xa84a3a, 0xe8785a, h, h + 2.3));
  group.add(mesh(roof, M.plainMat(game, 'roof', { rim: 0.4, outline: 0.02, outlineColor: 0x4a2420 })));
  const rotor = new THREE.Group(), parts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, spar = N.tube([[0, 0, 0], [0, 4.6, 0]], (t) => 0.09 * (1 - t * 0.4), 5); N.paint(spar, () => 0x7a5a40);
    const sail = N.softBox(1.15, 3.3, 0.06, { bevel: 0.03, seg: 3, noise, amp: 0.03 }); N.xform(sail, { t: [0.66, 2.75, 0.04] }); N.paint(sail, (x, y) => new THREE.Color(0xfff6e4).multiplyScalar(0.86 + 0.14 * N.sat(Math.sin(y * 4.5) * 2)));
    const g = N.merge([spar, sail]); N.xform(g, { r: [0, 0, a] }); parts.push(g);
  }
  const hub = N.blob(0.32, 1, noise, 0.05, 2, [1, 1, 1.4], 3); N.paint(hub, () => 0x6a4a34); parts.push(hub);
  rotor.add(mesh(N.merge(parts), M.plainMat(game, 'sail', { rim: 0.3, outline: 0.016, outlineColor: 0x4a3a30, side: THREE.DoubleSide }))); rotor.position.set(0, h - 0.6, 1.45); group.add(rotor);
  return { group, rotor };
}
/** six-sided stone lantern: stepped foot, post, a lit chamber under an upswept roof */
export function lantern(game, color = 0xffd070, h = 1.7) {
  const k = h / 1.7, parts = [], stone = (g, lo = 0xa29eb6, hi = 0xdedbea) => { g.deleteAttribute('uv'); const f = N.facet(g); N.paint(f, shadeY(lo, hi, 0, h * 1.2)); N.glow(f, 0); parts.push(f); };
  stone(N.lathe([[0, 0], [0.5 * k, 0], [0.5 * k, 0.1 * k], [0.38 * k, 0.12 * k], [0.38 * k, 0.22 * k], [0.2 * k, 0.26 * k], [0.15 * k, 0.9 * k], [0.2 * k, 0.96 * k], [0.4 * k, 1.0 * k], [0.4 * k, 1.07 * k], [0, 1.07 * k]], 6));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12, p = N.softBox(0.07 * k, 0.36 * k, 0.07 * k, { bevel: 0.015, seg: 2 }); N.xform(p, { t: [Math.cos(a) * 0.3 * k, 1.25 * k, Math.sin(a) * 0.3 * k] }); stone(p); }
  const core = N.lathe([[0, 1.08 * k], [0.24 * k, 1.1 * k], [0.26 * k, 1.25 * k], [0.24 * k, 1.4 * k], [0, 1.42 * k]], 6); core.deleteAttribute('uv'); N.paint(core, () => new THREE.Color(color)); N.glow(core, 1); parts.push(core);
  stone(N.lathe(N.smoothPts([[0, 1.42 * k], [0.56 * k, 1.42 * k], [0.62 * k, 1.5 * k], [0.46 * k, 1.47 * k], [0.2 * k, 1.6 * k], [0.08 * k, 1.78 * k], [0, 1.86 * k]], 2), 6), 0x8a5a52, 0xd89a78);
  const fin = N.blob(0.07 * k, 1, null, 0, 1, [1, 1.3, 1]); N.xform(fin, { t: [0, 1.9 * k, 0] }); N.paint(fin, () => 0xe8bc58); N.glow(fin, 0.2); parts.push(fin);
  return mesh(N.merge(parts), N.toon(game.atm, { vertexColors: true, emissive: color, rim: 0.3, outline: 0.018, outlineColor: 0x2c2a3c }));
}
/** broken ruin arch spanning `w` */
export function arch(game, w = 5, h = 4.4, broken = false) {
  const parts = [];
  for (const s of [-1, 1]) { const p = N.softBox(0.95, h, 0.95, { bevel: 0.1, seg: 5, noise, amp: 0.05 }); N.xform(p, { t: [s * w / 2, h / 2, 0] }); parts.push(p); const cap = N.softBox(1.25, 0.34, 1.25, { bevel: 0.08, seg: 3, noise, amp: 0.03 }); N.xform(cap, { t: [s * w / 2, h + 0.1, 0] }); parts.push(cap); const base = N.softBox(1.3, 0.4, 1.3, { bevel: 0.08, seg: 3, noise, amp: 0.03 }); N.xform(base, { t: [s * w / 2, 0.15, 0] }); parts.push(base); }
  const n = 9; for (let i = 0; i < n; i++) { if (broken && (i === 5 || i === 6)) continue; const a = Math.PI * (i + 0.5) / n, b = N.softBox(w * 0.22, 0.62, 0.9, { bevel: 0.09, seg: 3, noise, amp: 0.04 }); N.xform(b, { r: [0, 0, a - Math.PI / 2] }); N.xform(b, { t: [-Math.cos(a) * w / 2, h + 0.3 + Math.sin(a) * w * 0.36, 0] }); parts.push(b); }
  if (!broken) { const key = N.softBox(w * 0.2, 0.86, 1.02, { bevel: 0.1, seg: 3, noise, amp: 0.03 }); N.xform(key, { t: [0, h + 0.36 + w * 0.36, 0] }); parts.push(key); }
  const g = N.merge(parts); N.paint(g, (x, y, z, nx, ny) => { const c = new THREE.Color(0xffffff).multiplyScalar(0.78 + 0.22 * N.sat(y / (h + 2)) + noise.n3(x, y, z) * 0.06); if (ny > 0.75 && y > h * 0.8 && noise.n3(x * 1.5, y, z * 1.5) > -0.1) c.lerp(new THREE.Color(0x86b65a), 0.7); return c; });
  return mesh(g, M.stoneMat(game));
}
/** lily pad cluster geometry (flat, slightly cupped) */
export function lilyGeo(seed = 1) {
  const rng = new N.RNG(seed), parts = [];
  for (let i = 0; i < 3; i++) { const r = rng.range(0.45, 0.8), g = N.lathe([[0, 0.02], [r * 0.6, 0.0], [r, 0.03], [r * 0.98, 0.07], [0, 0.05]], 9); N.xform(g, { t: [rng.range(-0.9, 0.9), 0, rng.range(-0.9, 0.9)], r: [0, rng.next() * 6, 0] }); N.paint(g, (x, y, z) => new THREE.Color(0x3c9a68).lerp(new THREE.Color(0x8ee08a), N.sat(Math.hypot(x, z) * 0.6 + noise.n2(x * 3, z * 3) * 0.3))); parts.push(g); }
  if (rng.chance(0.6)) { const f = N.flowerGeometry(0xffc8e4, 0xffe27a, 0x4f9a4a, { r: 0.26, h: 0.14, petals: 7 }); N.xform(f, { t: [rng.range(-0.5, 0.5), 0.02, rng.range(-0.5, 0.5)] }); N.glow(f, 0.35); parts.push(f); }
  return N.merge(parts);
}
/** stalagmite / stalactite cluster */
export function spikeGeo(seed = 1, h = 4, colors = [0x2a2644, 0x7c74b0]) {
  const rng = new N.RNG(seed), parts = [];
  for (let i = 0; i < 4; i++) { const hh = h * rng.range(0.35, 1) * (i ? 0.8 : 1), r = hh * rng.range(0.14, 0.22), ox = i ? rng.range(-1, 1) * h * 0.22 : 0, oz = i ? rng.range(-1, 1) * h * 0.22 : 0; const g = N.lathe(N.smoothPts([[0, -0.3], [r * 1.3, -0.3], [r, hh * 0.2], [r * 0.6, hh * 0.6], [r * 0.2, hh * 0.92], [0, hh]], 3), 7), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const n = noise.n3(p.getX(k) * 1.5 + seed, p.getY(k) * 0.8, p.getZ(k) * 1.5) * r * 0.3; p.setX(k, p.getX(k) + n + ox); p.setZ(k, p.getZ(k) + n + oz); } g.computeVertexNormals(); parts.push(g); }
  const g = N.merge(parts); N.paint(g, shadeY(colors[0], colors[1], 0, h)); return N.facet(g);
}
/** a chunk of floating rock with a grassy cap (sky vistas) */
export function skyRockGeo(seed = 1, r = 3, top = 0x6cc066, rock = [0x6a6680, 0xc4bccc]) {
  const g = N.blob(r, 3, noise, 0.34, 0.9 / r * 2, [1, 1.25, 1], seed * 5.1), p = g.attributes.position, cT = new THREE.Color(top), cA = new THREE.Color(rock[0]), cB = new THREE.Color(rock[1]), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > 0) p.setY(i, y * 0.22 + r * 0.05); else { const k = 1 + (y / r) * 0.75; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); p.setY(i, y * 1.3); } }
  g.computeVertexNormals(); N.paint(g, (x, y, z, nx, ny) => (ny > 0.55 && y > -0.2 ? c.copy(cT).multiplyScalar(0.9 + noise.n2(x, z) * 0.15) : c.copy(cA).lerp(cB, N.sat(0.5 + y / (r * 2) + ny * 0.3)))); return g;
}
/** colossal root / branch along a path; r0→r1 radius */
export function rootGeo(pts, r0 = 1.4, r1 = 0.5, colors = [0x4a3426, 0xa07c58]) {
  const g = N.tube(N.smoothPts(pts, 5), (t) => N.lerp(r0, r1, t) * (1 + Math.sin(t * 17) * 0.06), 9, { capStart: false }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = noise.n3(p.getX(i) * 0.6, p.getY(i) * 0.6, p.getZ(i) * 0.6) * 0.22; p.setXYZ(i, p.getX(i) + n, p.getY(i) + n, p.getZ(i) + n); } g.computeVertexNormals();
  const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color(); N.paint(g, (x, y, z, nx, ny) => c.copy(cA).lerp(cB, N.sat(ny * 0.5 + 0.5 + noise.n3(x * 1.5, y * 1.5, z * 1.5) * 0.3))); return g;
}
