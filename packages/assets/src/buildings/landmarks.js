// Landmarks — the lamp shrine, the spawn rift, and scenery with a silhouette: windmill, stone lantern, ruin arch.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, shadeY, orbitGeo } from '../craft.js';
import { glowMat, mat, plainMat, stoneMat, withOutline } from '../materials/materials.js';
const pnoise = new N.Noise(303);
const shadeP = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); N.addOutline(o); o.castShadow = true; o.receiveShadow = true; return o; };
// ── the lamp shrine (goal) ──
export function shrineMesh(ctx) {
  const group = new THREE.Group();
  const base = N.lathe(N.smoothPts([[0, 0], [1.5, 0], [1.56, 0.14], [1.2, 0.24], [1.16, 0.4], [0.7, 0.5], [0.44, 0.9], [0.36, 1.6], [0.5, 1.82], [0.7, 1.9], [0.62, 2.02], [0, 2.06]], 3), 16);
  N.paint(base, (x, y) => { const c = new THREE.Color(0xb9b4d2).lerp(new THREE.Color(0xdcd8ea), N.sat(y / 2)); if (y > 1.78) c.set(0xe0b450); else if (y < 0.26) c.set(0x9d98bc); return c; });
  const b = withOutline(new THREE.Mesh(base, plainMat(ctx, 'marble', { rim: 0.5, rimColor: 0xcfe8ff, spec: 0.35, outline: 0.02, outlineColor: 0x4a4a78 }))); b.castShadow = true; b.receiveShadow = true; group.add(b);
  // cradle arms
  const arms = []; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4; const t = N.tube(N.smoothPts([[Math.cos(a) * 0.55, 1.95, Math.sin(a) * 0.55], [Math.cos(a) * 1.05, 2.5, Math.sin(a) * 1.05], [Math.cos(a) * 0.95, 3.2, Math.sin(a) * 0.95], [Math.cos(a) * 0.4, 3.7, Math.sin(a) * 0.4]], 4), (u) => 0.1 * (1 - u * 0.7), 6); N.paint(t, shadeY(0xc89a40, 0xfff0b0, 1.9, 3.7)); arms.push(t); }
  const am = withOutline(new THREE.Mesh(N.merge(arms), plainMat(ctx, 'gold', { spec: 0.8, rim: 0.6 }))); am.castShadow = true; group.add(am);
  let fl = new THREE.OctahedronGeometry(0.55, 1); fl.deleteAttribute('uv'); fl.scale(0.8, 1.25, 0.8); fl = N.facet(fl); N.paint(fl, shadeY(0x2a9cf0, 0xa8f0ff, -0.6, 0.6)); N.glow(fl, (x, y) => 0.25 + 0.3 * N.sat(y + 0.5));
  const flame = new THREE.Mesh(fl, mat(ctx, 'lampflame', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x58c8ff, rim: 0.8, rimColor: 0xe8fbff, spec: 0.7 }))); flame.position.y = 2.85; group.add(flame);
  const ring = new THREE.Mesh(orbitGeo(1.0, 5, 0.12), glowMat(ctx, 0xfff0b0, 'lampring')); ring.position.y = 2.85; group.add(ring);
  const dais = N.lathe([[0, 0.52], [1.72, 0.52], [1.78, 0.46], [1.78, 0.36], [2.12, 0.34], [2.18, 0.28], [2.18, 0.18], [2.52, 0.16], [2.58, 0.1], [2.58, -0.4], [0, -0.4]], 20);
  N.paint(dais, (x, y, z) => { const r = Math.hypot(x, z), c = new THREE.Color(0xcfcbe4).multiplyScalar(0.84 + 0.16 * N.sat(y * 2)); if (y > 0.5 && r > 1.2 && r < 1.34) c.set(0x9ae8ff); else if ((y > 0.3 && y < 0.38) || (y > 0.12 && y < 0.2)) c.set(0xe0b450); return c; }); N.glow(dais, (x, y, z) => { const r = Math.hypot(x, z); return y > 0.5 && r > 1.2 && r < 1.34 ? 0.7 : 0; });
  const dm = withOutline(new THREE.Mesh(dais, mat(ctx, 'dais', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x8ae8ff, rim: 0.4, rimColor: 0xcfe8ff, spec: 0.3, outline: 0.02, outlineColor: 0x4a4a78 })))); dm.position.y = -0.5; dm.receiveShadow = true; group.add(dm);
  return { group, flame, ring };
}
/** spawn rift: an arch of dark crystal prisms around a slowly turning portal. returns a Group; userData.spin is the disc */
export function riftMesh(ctx) {
  const geos = [], rng = new N.RNG(4), cA = new THREE.Color(0x2a1c48), cB = new THREE.Color(0xa67cff), c = new THREE.Color();
  for (let i = 0; i < 11; i++) {
    const a = -0.25 + (i / 10) * (Math.PI + 0.5), r = 1.75, h = 1.0 + rng.next() * 1.0 + Math.sin(a) * 0.5, rad = 0.2 + rng.next() * 0.12;
    let g = N.lathe([[0, -0.25], [rad, -0.25], [rad * 0.9, h * 0.55], [rad * 0.8, h * 0.78], [rad * 0.28, h * 0.95], [0, h]], 6); g.deleteAttribute('uv'); g = N.facet(g);
    N.xform(g, { r: [rng.range(-0.25, 0.25), rng.next() * 3, a - Math.PI / 2 + rng.range(-0.2, 0.2)] }); N.xform(g, { t: [Math.cos(a) * r, Math.sin(a) * r * 1.15 + 0.15, rng.range(-0.15, 0.15)] });
    N.paint(g, (x, y, z, nx, ny) => c.copy(cA).lerp(cB, N.sat(y / 3.2 * 0.7 + (nx + ny) * 0.2 + 0.1))); N.glow(g, (x, y) => N.sat(y / 3) * 0.55); geos.push(g);
  }
  for (const sx of [-1, 1]) { const base = N.blob(0.75, 2, noise, 0.25, 1.4, [1.1, 0.55, 1], sx * 3 + 9); N.xform(base, { t: [sx * 1.85, 0.1, 0] }); N.paint(base, (x, y, z, nx, ny) => c.copy(cA).lerp(new THREE.Color(0x6a58a0), N.sat(ny * 0.6 + 0.4))); N.glow(base, 0); geos.push(base); }
  const arch = withOutline(new THREE.Mesh(N.merge(geos), mat(ctx, 'rift', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x8a5cff, rim: 0.8, rimColor: 0xd0b0ff, outline: 0.02, spec: 0.7 })))); arch.castShadow = true;
  const d = N.lathe([[0, 0.06], [0.5, 0.05], [1.15, 0.03], [1.42, 0], [1.15, -0.03], [0.5, -0.05], [0, -0.06]], 28); d.rotateX(Math.PI / 2);
  N.paint(d, (x, y) => { const r = Math.hypot(x, y) / 1.42, a = Math.atan2(y, x), sw = Math.sin(a * 3 + r * 7) * 0.5 + 0.5; return c.setRGB(0.1, 0.05, 0.25).lerp(new THREE.Color(0xc8a4ff), N.sat((1 - r) * 0.5 + sw * 0.55 * r)); }); N.glow(d, (x, y) => { const r = Math.hypot(x, y) / 1.42, a = Math.atan2(y, x); return 0.25 + 0.6 * (Math.sin(a * 3 + r * 7) * 0.5 + 0.5) * (0.4 + 0.6 * r); });
  const disc = new THREE.Mesh(d, mat(ctx, 'riftdisc', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x9a6cff, rim: 0, side: THREE.DoubleSide }))); disc.position.y = 1.45;
  const g = new THREE.Group(); g.add(arch, disc); g.userData.spin = disc; return g;
}
/** hilltop windmill; returns {group, rotor} — spin rotor.rotation.z */
export function windmill(ctx, h = 7) {
  const group = new THREE.Group();
  const tower = N.lathe(N.smoothPts([[0, 0], [1.7, 0], [1.75, 0.3], [1.45, 0.6], [1.15, h * 0.55], [1.0, h - 0.3], [1.2, h - 0.1], [1.2, h], [0, h]], 3), 14);
  N.paint(tower, (x, y, z) => new THREE.Color(0xf2e8d8).multiplyScalar(0.84 + 0.16 * N.sat(y / h) + pnoise.n3(x * 2, y * 0.8, z * 2) * 0.05));
  group.add(mesh(tower, plainMat(ctx, 'plaster', { rim: 0.35, outline: 0.02, outlineColor: 0x5a4a44 })));
  const roof = N.lathe(N.smoothPts([[0, h + 2.3], [0.5, h + 1.6], [1.2, h + 0.5], [1.65, h - 0.05], [1.5, h - 0.15], [0, h - 0.1]], 3), 14); N.paint(roof, shadeP(0xa84a3a, 0xe8785a, h, h + 2.3));
  group.add(mesh(roof, plainMat(ctx, 'roof', { rim: 0.4, outline: 0.02, outlineColor: 0x4a2420 })));
  const rotor = new THREE.Group(), parts = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, spar = N.tube([[0, 0, 0], [0, 4.6, 0]], (t) => 0.09 * (1 - t * 0.4), 5); N.paint(spar, () => 0x7a5a40);
    const sail = N.softBox(1.15, 3.3, 0.06, { bevel: 0.03, seg: 3, pnoise, amp: 0.03 }); N.xform(sail, { t: [0.66, 2.75, 0.04] }); N.paint(sail, (x, y) => new THREE.Color(0xfff6e4).multiplyScalar(0.86 + 0.14 * N.sat(Math.sin(y * 4.5) * 2)));
    const g = N.merge([spar, sail]); N.xform(g, { r: [0, 0, a] }); parts.push(g);
  }
  const hub = N.blob(0.32, 1, pnoise, 0.05, 2, [1, 1, 1.4], 3); N.paint(hub, () => 0x6a4a34); parts.push(hub);
  rotor.add(mesh(N.merge(parts), plainMat(ctx, 'sail', { rim: 0.3, outline: 0.016, outlineColor: 0x4a3a30, side: THREE.DoubleSide }))); rotor.position.set(0, h - 0.6, 1.45); group.add(rotor);
  return { group, rotor };
}
/** six-sided stone lantern: stepped foot, post, a lit chamber under an upswept roof */
export function lantern(ctx, color = 0xffd070, h = 1.7) {
  const k = h / 1.7, parts = [], stone = (g, lo = 0xa29eb6, hi = 0xdedbea) => { g.deleteAttribute('uv'); const f = N.facet(g); N.paint(f, shadeP(lo, hi, 0, h * 1.2)); N.glow(f, 0); parts.push(f); };
  stone(N.lathe([[0, 0], [0.5 * k, 0], [0.5 * k, 0.1 * k], [0.38 * k, 0.12 * k], [0.38 * k, 0.22 * k], [0.2 * k, 0.26 * k], [0.15 * k, 0.9 * k], [0.2 * k, 0.96 * k], [0.4 * k, 1.0 * k], [0.4 * k, 1.07 * k], [0, 1.07 * k]], 6));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12, p = N.softBox(0.07 * k, 0.36 * k, 0.07 * k, { bevel: 0.015, seg: 2 }); N.xform(p, { t: [Math.cos(a) * 0.3 * k, 1.25 * k, Math.sin(a) * 0.3 * k] }); stone(p); }
  const core = N.lathe([[0, 1.08 * k], [0.24 * k, 1.1 * k], [0.26 * k, 1.25 * k], [0.24 * k, 1.4 * k], [0, 1.42 * k]], 6); core.deleteAttribute('uv'); N.paint(core, () => new THREE.Color(color)); N.glow(core, 1); parts.push(core);
  stone(N.lathe(N.smoothPts([[0, 1.42 * k], [0.56 * k, 1.42 * k], [0.62 * k, 1.5 * k], [0.46 * k, 1.47 * k], [0.2 * k, 1.6 * k], [0.08 * k, 1.78 * k], [0, 1.86 * k]], 2), 6), 0x8a5a52, 0xd89a78);
  const fin = N.blob(0.07 * k, 1, null, 0, 1, [1, 1.3, 1]); N.xform(fin, { t: [0, 1.9 * k, 0] }); N.paint(fin, () => 0xe8bc58); N.glow(fin, 0.2); parts.push(fin);
  return mesh(N.merge(parts), N.toon(ctx.atm, { vertexColors: true, emissive: color, rim: 0.3, outline: 0.018, outlineColor: 0x2c2a3c }));
}
/** broken ruin arch spanning `w` */
export function arch(ctx, w = 5, h = 4.4, broken = false) {
  const parts = [];
  for (const s of [-1, 1]) { const p = N.softBox(0.95, h, 0.95, { bevel: 0.1, seg: 5, pnoise, amp: 0.05 }); N.xform(p, { t: [s * w / 2, h / 2, 0] }); parts.push(p); const cap = N.softBox(1.25, 0.34, 1.25, { bevel: 0.08, seg: 3, pnoise, amp: 0.03 }); N.xform(cap, { t: [s * w / 2, h + 0.1, 0] }); parts.push(cap); const base = N.softBox(1.3, 0.4, 1.3, { bevel: 0.08, seg: 3, pnoise, amp: 0.03 }); N.xform(base, { t: [s * w / 2, 0.15, 0] }); parts.push(base); }
  const n = 9; for (let i = 0; i < n; i++) { if (broken && (i === 5 || i === 6)) continue; const a = Math.PI * (i + 0.5) / n, b = N.softBox(w * 0.22, 0.62, 0.9, { bevel: 0.09, seg: 3, pnoise, amp: 0.04 }); N.xform(b, { r: [0, 0, a - Math.PI / 2] }); N.xform(b, { t: [-Math.cos(a) * w / 2, h + 0.3 + Math.sin(a) * w * 0.36, 0] }); parts.push(b); }
  if (!broken) { const key = N.softBox(w * 0.2, 0.86, 1.02, { bevel: 0.1, seg: 3, pnoise, amp: 0.03 }); N.xform(key, { t: [0, h + 0.36 + w * 0.36, 0] }); parts.push(key); }
  const g = N.merge(parts); N.paint(g, (x, y, z, nx, ny) => { const c = new THREE.Color(0xffffff).multiplyScalar(0.78 + 0.22 * N.sat(y / (h + 2)) + pnoise.n3(x, y, z) * 0.06); if (ny > 0.75 && y > h * 0.8 && pnoise.n3(x * 1.5, y, z * 1.5) > -0.1) c.lerp(new THREE.Color(0x86b65a), 0.7); return c; });
  return mesh(g, stoneMat(ctx));
}
