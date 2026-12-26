// Plants — flowers and lily pads, the bloom seed, the ley blossom, giant mushrooms, and the rooted helper plants.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, G, shadeY, orbitGeo } from '../craft.js';
import { glowMat, mat, withOutline } from '../materials/materials.js';
import { EL } from '../themes/elements.js';
const pnoise = new N.Noise(303);
export function flowerGeometry(petal = 0xffffff, core = 0xffd24a, stem = 0x4f9a4a, { r = 0.2, h = 0.34, petals = 5 } = {}) {
  const pos = [], col = [], idx = [], cP = new THREE.Color(petal), cC = new THREE.Color(core), cS = new THREE.Color(stem), cT = cP.clone().lerp(new THREE.Color(0xffffff), 0.35);
  const tri = (a, b, c2, cols) => { const base = pos.length / 3; pos.push(...a, ...b, ...c2); for (const cc of cols) col.push(cc.r, cc.g, cc.b); idx.push(base, base + 1, base + 2); };
  tri([-0.022, 0, 0], [0.022, 0, 0], [0, h, 0], [cS, cS, cS]); tri([0, 0, -0.022], [0, 0, 0.022], [0, h, 0], [cS, cS, cS]);
  const tip = cS.clone().lerp(new THREE.Color(0xc8ec62), 0.64), throat = cP.clone().lerp(cC, 0.48).multiplyScalar(0.78);
  for (const side of [-1, 1]) tri([0, 0.04, -0.052], [0, 0.04, 0.052], [side * r * 1.32, h * 0.62, side * 0.07], [cS, cS, tip]);
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * TAU, w = (TAU / petals) * 0.42, c = [0, h, 0], point = (angle, d, dy) => [Math.cos(angle) * r * d, h + dy, Math.sin(angle) * r * d];
    const l = point(a - w, 0.63, 0.037), rgt = point(a + w, 0.63, 0.037), tl = point(a - w * 0.45, 1, 0.068), tr = point(a + w * 0.45, 1, 0.06);
    tri(c, rgt, l, [throat, cP, cP]); tri(l, rgt, tl, [cP, cP, cT]); tri(tl, rgt, tr, [cT, cP, cT]);
  }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, a2 = a + TAU / 5, rc = r * 0.34; tri([0, h + 0.06, 0], [Math.cos(a2) * rc, h + 0.03, Math.sin(a2) * rc], [Math.cos(a) * rc, h + 0.03, Math.sin(a) * rc], [cC, cC, cC]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); return g;
}

export function seedMesh(ctx) {
  const g = G('seed', () => { const b = N.blob(0.34, 2, noise, 0.08, 2, [1, 1.1, 1], 5); N.paint(b, shadeY(0x5aa82a, 0xe8ff9a, -0.3, 0.35)); N.glow(b, (x, y) => N.sat(y * 2 + 0.3));
    const sprout = N.tube(N.smoothPts([[0, 0.3, 0], [0.05, 0.5, 0], [0.2, 0.62, 0.05]], 3), (t) => 0.05 * (1 - t * 0.6), 5); N.paint(sprout, () => 0xc8f070); N.glow(sprout, 0.6); return N.merge([b, sprout]); });
  const m = new THREE.Mesh(g, glowMat(ctx, 0x9ad840, 'seed')); m.castShadow = true; return m;
}
/** 地脉花: a blossom of light growing where a ley line surfaces. Half-closed around a floating seed of light until a core is set on it; then it opens flat around the core's base.
 *  returns {group, outer[], inner[], orb, halo} — petals are pivots; tilt them with rotation.x */
/** el: the element it gives (its bud and the ring round it take that colour; the petals are the ley's own blue) */
export function leyBlossom(ctx, el = null) {
  const group = new THREE.Group(), gold = (lo, hi, y0, y1) => shadeY(lo, hi, y0, y1), E = el ? EL[el] : null;
  const petalGeo = (key, len, wid) => G('leyP' + key, () => { const g = N.blob(0.5, 2, null, 0, 1, [wid, len, 0.07]); N.xform(g, { t: [0, len * 0.5, 0] }); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / len, k = 1 - Math.pow(N.sat(y), 2.2) * 0.75; p.setX(i, p.getX(i) * k * (0.55 + 0.9 * Math.sin(N.sat(y) * 2.2))); p.setZ(i, p.getZ(i) + Math.sin(N.sat(y) * Math.PI) * 0.09 - Math.abs(p.getX(i)) * 0.25); } g.computeVertexNormals(); N.paint(g, (x, y) => { const t = N.sat(y / len), c = new THREE.Color(0x1a5ad0).lerp(new THREE.Color(0x4ac8ff), N.sat(t * 1.5)).lerp(new THREE.Color(0xe8fcff), N.sat(t * 2.2 - 1.15)); if (Math.abs(x) < 0.035 * (1 - t)) c.multiplyScalar(0.72); return c; }); N.glow(g, (x, y) => 0.02 + 0.3 * Math.pow(N.sat(y / len), 2)); return g; });
  const pm = mat(ctx, 'leyPetal', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x40b8ff, rim: 0.8, rimColor: 0xe8fcff, spec: 0.5, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }));
  const ring = (n, len, wid, r, a0, list) => { for (let i = 0; i < n; i++) { const yaw = new THREE.Group(); yaw.rotation.y = a0 + (i / n) * TAU; const piv = new THREE.Group(); piv.position.set(0, 0.2, r); const m = new THREE.Mesh(petalGeo(len + '_' + wid, len, wid), pm); m.renderOrder = 3; piv.add(m); yaw.add(piv); group.add(yaw); list.push(piv); } };
  const outer = [], inner = []; ring(7, 1.7, 0.36, 0.2, 0, outer); ring(5, 1.25, 0.3, 0.1, 0.45, inner);
  // calyx and roots that crawl out over the ground
  const base = G('leyBase', () => { const parts = [], cup = N.lathe(N.smoothPts([[0, 0], [0.36, 0.02], [0.44, 0.14], [0.34, 0.3], [0.2, 0.34], [0, 0.3]], 3), 10); N.paint(cup, gold(0x14357a, 0x58c0ff, 0, 0.34)); N.glow(cup, 0.2); parts.push(cup);
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3, pts = []; for (let k = 0; k <= 7; k++) { const t = k / 7, aa = a + t * 1.1 * (i % 2 ? 1 : -1), rr = 0.3 + t * 1.25; pts.push([Math.cos(aa) * rr, 0.1 * (1 - t) + 0.03 + Math.sin(t * 6) * 0.03, Math.sin(aa) * rr]); } const g = N.tube(pts, (t) => 0.085 * (1 - t * 0.85), 5); N.paint(g, (x, y, z) => new THREE.Color(0x12306a).lerp(new THREE.Color(0x7ae0ff), N.sat((Math.hypot(x, z) - 0.3) / 1.25))); N.glow(g, (x, y, z) => 0.15 + 0.7 * N.sat((Math.hypot(x, z) - 0.5) / 1.0)); parts.push(g); }
    return N.merge(parts); });
  const bm = withOutline(new THREE.Mesh(base, mat(ctx, 'leyBase', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x40b8ff, rim: 0.4, outline: 0.012 })))); bm.receiveShadow = true; group.add(bm);
  const orbGeo = G('leyOrb', () => { const g = N.facet(new THREE.OctahedronGeometry(0.24, 0).deleteAttribute('uv')); N.xform(g, { s: [0.8, 1.35, 0.8] }); N.paint(g, () => 0xe8fcff); N.glow(g, 1); return g; });
  const orb = new THREE.Mesh(orbGeo, mat(ctx, 'leyOrb' + (el || ''), () => N.toon(ctx.atm, { vertexColors: true, color: E ? E.hi : 0xffffff, emissive: E ? E.color : 0x7ad8ff, glowAll: 0.9, rim: 0.8, rimColor: 0xffffff }))); orb.position.y = 1.45; group.add(orb);
  const halo = new THREE.Mesh(orbitGeo(0.4, 3, 0.05), mat(ctx, 'leyHalo' + (el || ''), () => N.toon(ctx.atm, { color: E ? E.hi : 0x9ae4ff, emissive: E ? E.color : 0x7ad8ff, glowAll: 0.7, rim: 0 }))); halo.position.y = 1.45; group.add(halo);
  return { group, outer, inner, orb, halo };
}
export function mushroomGeo(seed = 1, h = 2.4, capR = 1.4, colors = [0x5a3a9a, 0xff8ad8]) {
  const rng = new N.RNG(seed), bend = rng.range(-0.4, 0.4);
  const stem = N.tube(N.smoothPts([[0, -0.2, 0], [bend * 0.4, h * 0.5, 0], [bend, h, 0]], 4), (t) => 0.22 * (1.25 - t * 0.5), 7); N.paint(stem, shadeY(0xd8d0e8, 0xffffff, 0, h)); N.glow(stem, 0.1);
  const cap = N.lathe(N.smoothPts([[0, 0.55], [capR * 0.5, 0.48], [capR * 0.92, 0.2], [capR, -0.02], [capR * 0.86, -0.1], [capR * 0.4, 0.02], [0, 0.05]], 3), 12); N.xform(cap, { r: [0, 0, -bend * 0.4] }); N.xform(cap, { t: [bend, h, 0] });
  const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color(); N.paint(cap, (x, y, z, nx, ny) => c.copy(ny < -0.2 ? cB : cA).lerp(cB, ny < -0.2 ? 0 : N.sat(noise.n3(x * 2, y * 2, z * 2) * 1.5 - 0.3))); N.glow(cap, (x, y, z) => (y < h + 0.05 ? 0.85 : 0.12));
  return N.merge([stem, cap]);
}
/** rooted helpers that are not towers: a honey bloom, a flame bloom, a frost bloom, a bramble mat, a puffball */
export function plantMesh(ctx, kind) {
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
    } else if (kind === 'bud') {   // 灵芽: a closed bud on a short stem, waiting to be told what to become
      stem(0.52, 0.06, 0.065); leaf(0.9, 0.24, 0.16); leaf(4.0, 0.22, 0.22);
      const bud = N.lathe(N.smoothPts([[0, 0.5], [0.15, 0.58], [0.19, 0.74], [0.11, 0.94], [0, 1.06]], 3), 8); N.xform(bud, { t: [0.06, 0, 0] }); N.paint(bud, shadeY(0x8ad070, 0xf4fff0, 0.5, 1.05)); N.glow(bud, (x, y) => 0.15 + 0.45 * N.sat((y - 0.7) * 2)); parts.push(bud);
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
  const EM = { bud: 0xd8ffd0, honey: 0xffc040, ember: 0xff6a20, rime: 0x9adcff, thorn: 0xb070e0, puff: 0xc8ffe8 };
  return withOutline(new THREE.Mesh(geo, mat(ctx, 'plant_' + kind, () => N.toon(ctx.atm, { vertexColors: true, emissive: EM[kind], rim: 0.4, rimColor: 0xffffff, outline: 0.016, outlineColor: 0x24301c }))));
}
/** lily pad cluster geometry (flat, slightly cupped) */
export function lilyGeo(seed = 1) {
  const rng = new N.RNG(seed), parts = [];
  for (let i = 0; i < 3; i++) { const r = rng.range(0.45, 0.8), g = N.lathe([[0, 0.02], [r * 0.6, 0.0], [r, 0.03], [r * 0.98, 0.07], [0, 0.05]], 9); N.xform(g, { t: [rng.range(-0.9, 0.9), 0, rng.range(-0.9, 0.9)], r: [0, rng.next() * 6, 0] }); N.paint(g, (x, y, z) => new THREE.Color(0x3c9a68).lerp(new THREE.Color(0x8ee08a), N.sat(Math.hypot(x, z) * 0.6 + pnoise.n2(x * 3, z * 3) * 0.3))); parts.push(g); }
  if (rng.chance(0.6)) { const f = flowerGeometry(0xffc8e4, 0xffe27a, 0x4f9a4a, { r: 0.26, h: 0.14, petals: 7 }); N.xform(f, { t: [rng.range(-0.5, 0.5), 0.02, rng.range(-0.5, 0.5)] }); N.glow(f, 0.35); parts.push(f); }
  return N.merge(parts);
}
