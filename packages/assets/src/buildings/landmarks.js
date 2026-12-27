// Landmarks — the lamp shrine, the dead court they come from, and scenery with a silhouette: windmill, stone lantern, ruin arch.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, G, courseGeo, part, shadeY, orbitGeo } from '../craft.js';
import { glowMat, mat, plainMat, stoneMat, withOutline } from '../materials/materials.js';
import { inkWaterTex } from '../textures/textures.js';
const pnoise = new N.Noise(303);
const shadeP = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); N.addOutline(o); o.castShadow = true; o.receiveShadow = true; return o; };
// ── the lamp shrine (goal) ──
const GOLD = shadeY(0xa87424, 0xf2cc70, 1.6, 2.1);
/** the metal of a lamp: a bowl, and four arms with a leaf at the root of each, that reach up and hold the flame. left: how much is left of every arm (1: all of it) */
function lampGold(left, bowl, arm, leaf) {
  const parts = [part(N.lathe(N.smoothPts([[0, 1.62], [0.3, 1.64], [0.56, 1.74], [0.74, 1.93], [0.8, 2.06], [0.755, 2.09], [0.6, 1.98], [0.3, 1.9], [0, 1.88]], 3), 24), bowl)];
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.4, c = Math.cos(a), z = Math.sin(a), P = N.smoothPts([[c * 0.6, 1.92, z * 0.6], [c * 1.02, 2.4, z * 1.02], [c * 1.0, 3.05, z * 1.0], [c * 0.62, 3.55, z * 0.62], [c * 0.34, 3.72, z * 0.34]], 4), n = Math.max(3, Math.round((P.length - 1) * left[i]) + 1), k = (n - 1) / (P.length - 1); parts.push(part(N.tube(P.slice(0, n), (u) => 0.105 * (1 - u * k * 0.72), 7), arm));
    const lf = N.blob(0.17, 1, null, 0, 1, [0.55, 1.25, 0.3]); N.xform(lf, { r: [0.5, 0, 0] }); N.xform(lf, { t: [0, 2.12, 0.86] }); N.xform(lf, { r: [0, Math.PI / 2 - a, 0] }); parts.push(part(lf, leaf)); }
  return N.merge(parts);
}
/** three courses of dressed stone, a gold inlay and a line of light in the top one, a carved stem, a golden bowl whose four arms hold the flame */
export function shrineMesh(ctx) {
  const group = new THREE.Group(), pale = [0x8e89a4, 0x9b96b0, 0xa39eb8], light = [0xa9a3bc, 0xb4aec6, 0xbcb6cc];
  const court = G('shrineCourt', () => N.merge([
    courseGeo(16, 1.98, 2.62, -1.3, 0.035, (i) => pale[(i * 7) % 3]), courseGeo(11, 1.28, 1.96, -0.9, 0.125, (i) => light[(i * 5) % 3], { a0: 0.2 }), part(N.lathe([[1.255, -0.6], [1.255, 0.17], [1.2, 0.205], [0.6, 0.206], [0, 0.207]], 40), 0xb6b0c6),   // (a lathe's profile runs from the foot outward and up, then in over the top: the other way round it is inside out)
    part(N.lathe([[1.1, 0.2], [1.09, 0.226], [1.0, 0.226], [0.99, 0.2]], 40), 0xd09c40, 0.03), part(N.lathe([[0.92, 0.2], [0.91, 0.22], [0.87, 0.22], [0.86, 0.2]], 40), 0x8fdcf4, 0.55),
  ]), 0.8);
  const cm = withOutline(new THREE.Mesh(court, mat(ctx, 'court', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x70d8ff, rim: 0.12, spec: 0.12, outline: 0.02, outlineColor: 0x35304e })))); cm.castShadow = true; cm.receiveShadow = true; group.add(cm);
  const stem = G('shrineStem', () => {
    const drum = N.lathe(N.smoothPts([[0.62, 0.2], [0.55, 0.32], [0.36, 0.5], [0.285, 0.85], [0.29, 1.2], [0.36, 1.5], [0.5, 1.68]], 3), 24), p = drum.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i), f = 1 - 0.09 * Math.pow(Math.abs(Math.sin(a * 6)), 0.6) * N.smoothstep(0.4, 0.6, y) * N.smoothstep(1.55, 1.35, y); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } drum.computeVertexNormals();
    return N.merge([part(drum, shadeY(0x9690ac, 0xc0bad0, 0.2, 1.7)), part(N.lathe([[0.4, 0.2], [0.7, 0.2], [0.73, 0.235], [0.7, 0.3], [0.56, 0.32], [0.4, 0.32]], 24), 0xb8b2ca), part(N.lathe([[0.26, 0.58], [0.4, 0.585], [0.42, 0.62], [0.4, 0.655], [0.26, 0.66]], 24), 0xd8a648)]);
  }, 0.8);
  const b = withOutline(new THREE.Mesh(stem, plainMat(ctx, 'marble', { rim: 0.3, rimColor: 0xcfe8ff, spec: 0.2, outline: 0.02, outlineColor: 0x35304e }))); b.castShadow = true; b.receiveShadow = true; group.add(b);
  const gold = G('shrineGold', () => lampGold([1, 1, 1, 1], GOLD, shadeY(0xa87424, 0xf6d888, 1.9, 3.7), shadeY(0xb88030, 0xf6d888, 1.9, 2.3)));
  const am = withOutline(new THREE.Mesh(gold, plainMat(ctx, 'gold', { spec: 0.6, rim: 0.4, rimColor: 0xfff0c0, outline: 0.016, outlineColor: 0x4a2c14 }))); am.castShadow = true; group.add(am);
  const fl = G('shrineFlame', () => { let g = new THREE.OctahedronGeometry(0.55, 1); g.deleteAttribute('uv'); g.scale(0.76, 1.28, 0.76); g = N.facet(g); return part(g, shadeY(0x1c84e0, 0x8fe2ff, -0.65, 0.65), (x, y) => 0.08 + 0.26 * N.sat(y + 0.4)); }, 0);
  const flame = new THREE.Mesh(fl, mat(ctx, 'lampflame', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0x58c8ff, rim: 0.6, rimColor: 0xe8fbff, spec: 0.7 }))); flame.position.y = 2.85; group.add(flame);
  const ring = new THREE.Mesh(orbitGeo(1.0, 5, 0.12), glowMat(ctx, 0xfff0b0, 'lampring')); ring.position.y = 2.85; group.add(ring);
  return { group, flame, ring };
}
/**
 * where they come from: a lamp court like the one you keep, given up long ago. The deep's black water has come up in the middle of it and put its lamp out. What is left of the courses is heaved, slumped and grown
 * over; the bowl lies toppled at the back of the pool, green with age, one arm broken off, its flame gone to dull stone between the others; a length of the stem lies across from it
 * (it faces +z: there the blocks are trodden level, and whoever comes up out of the water has somewhere to walk). grown: the colour of what has settled on it — grass, snow, ash: whatever the ground there is of.
 * returns a Group; userData.water: the black water (it turns about its y); userData.posts: what one has to walk round: [x, z, r]
 */
export function deadCourtMesh(ctx, grown = 0x86b65a) {
  const c = new THREE.Color(), group = new THREE.Group(), add = (geo, m) => { const o = withOutline(new THREE.Mesh(geo, m)); o.castShadow = o.receiveShadow = true; group.add(o); };
  add(G('deadCourt' + c.set(grown).getHexString(), () => {
    const rng = new N.RNG(11), moss = new THREE.Color(grown), wet = new THREE.Color(0x4a5078), off = (a) => Math.abs(Math.atan2(Math.cos(a), Math.sin(a))), way = (a) => N.smoothstep(0.5, 1.15, off(a));   // (off: how far from the way out, +z)
    const pale = [0xe2deee, 0xd2cede, 0xc4c0d4], tone = (k) => (i) => (x, y, z) => c.set(pale[(i * 7 + k) % 3]).multiplyScalar(0.94 + 0.1 * pnoise.n3(x, y, z)), parts = [
      courseGeo(16, 1.98, 2.62, -0.62, 0.12, tone(0), { gap: 0.05, bevel: 0.05, seg: 3, heave: (i, a) => { const w = way(a), u = [rng.next(), rng.next(), rng.next(), rng.next()]; return [w * (u[0] * u[0] * 0.5 - 0.03), w * (u[1] - 0.4) * 0.56, w * (u[2] - 0.5) * 0.48, 1 - w * Math.max(0, u[3] - 0.62) * 1.1]; } }),
      courseGeo(11, 1.3, 1.94, -0.4, 0.12, tone(5), { a0: 0.2, gap: 0.06, bevel: 0.05, seg: 3, heave: (i, a) => { const u = rng.next(), v = rng.next(); return off(a) < 0.9 || i === 9 || i === 5 ? null : [0.03 - u * 0.12, 0.14 + u * 0.36, (v - 0.5) * 0.4, 0.62 + v * 0.38]; } }),   // (the inner ones slump into the water)
    ];
    const drum = N.lathe([[0, -0.52], [0.27, -0.5], [0.31, -0.42], [0.285, 0], [0.3, 0.46], [0.24, 0.5], [0, 0.46]], 24), q = drum.attributes.position; for (let i = 0; i < q.count; i++) { const f = 1 - 0.1 * Math.pow(Math.abs(Math.sin(Math.atan2(q.getZ(i), q.getX(i)) * 6)), 0.6); q.setX(i, q.getX(i) * f); q.setZ(i, q.getZ(i) * f); } drum.computeVertexNormals(); part(drum, 0xe6e2f0); N.xform(drum, { r: [0.12, 0, Math.PI / 2 - 0.16] }); N.xform(drum, { r: [0, 0.62, 0], t: [1.5, 0.3, -1.16] }); parts.push(drum);   // a length of the stem
    for (const [x, z, s] of [[2.25, 0.62, 0.2], [1.72, 0.98, 0.13], [-2.1, 0.72, 0.17], [2.42, -1.35, 0.22], [-2.5, -0.55, 0.16], [0.75, -2.35, 0.18]]) { const g = N.facet(N.blob(s, 1, noise, 0.3, 1.5, [1.2, 0.75, 1], x * 5)); N.xform(g, { t: [x, 0.08, z] }); parts.push(part(g, pale[1])); }
    const g = N.merge(parts), C = g.attributes.color, P = g.attributes.position, Q = g.attributes.normal; for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = Math.hypot(x, z), a = Math.atan2(z, x); c.fromBufferAttribute(C, i).lerp(moss, 0.8 * N.smoothstep(2.12, 2.6, r + 0.25 * pnoise.n3(x * 2.4, y, z * 2.4)) * N.smoothstep(-0.12, 0.12, pnoise.n2(Math.cos(a) * 2.6, Math.sin(a) * 2.6)) * N.sat((Q.getY(i) - 0.15) * 2.2));   // what grows here creeps in over the edge, and has not come round everywhere
      c.lerp(wet, 0.8 * N.smoothstep(0.24, 0.12, y) * N.smoothstep(2.06, 1.9, r)); C.setXYZ(i, c.r, c.g, c.b); } return g;   // (and a dark line where the water stands)
  }, 0.85), stoneMat(ctx));
  add(G('deadLamp', () => {
    const gilt = new THREE.Color(0xbd9450), green = new THREE.Color(0x7db6a4), age = (lo, hi) => (x, y, z, nx, ny) => { const n = pnoise.fbm3(x * 1.6 + 3, y * 1.6, z * 1.6, 2); return c.set(0x35605f).lerp(green, N.sat(0.5 + ny * 0.38 + n * 0.45)).lerp(gilt, 0.85 * N.smoothstep(lo, hi, y + n * 0.3)); };   // (gold still at the tips of the arms and along the lip of the bowl)
    const flame = N.facet(new THREE.OctahedronGeometry(0.55, 1).deleteAttribute('uv').scale(0.7, 1.28, 0.7)); N.xform(flame, { r: [0.3, 0.4, 0.24], t: [0.08, 2.46, 0.02] });
    const g = N.merge([lampGold([1, 0.42, 1, 0.8], age(2.0, 2.1), age(2.9, 3.7), age(2.3, 2.5)), part(flame, shadeY(0x27457a, 0x86aade, 1.9, 3.1))]); N.xform(g, { t: [0, -1.7, 0] }); N.xform(g, { r: [0, 0.5, 0], s: 1.12 }); N.xform(g, { r: [-0.16, 0, 0.66] }); return N.xform(g, { t: [-0.35, 0.28, -1.5] });
  }, 0.8), plainMat(ctx, 'deadlamp', { rim: 0.24, rimColor: 0xd8f0ff, spec: 0.22, outline: 0.018, outlineColor: 0x23303a }));
  const water = new THREE.Mesh(G('blackWater', () => new THREE.CircleGeometry(2.02, 40).rotateX(-Math.PI / 2), 0), mat(ctx, 'blackwater', () => N.toon(ctx.atm, { map: inkWaterTex(), rim: 0.3, rimColor: 0x9fb2e8 }))); water.position.y = 0.13; group.add(water);   // (no shadow lies on water that deep)
  group.userData.water = water; group.userData.posts = [[-0.45, -1.62, 0.8], [-1.35, -1.75, 0.62], [1.5, -1.16, 0.55], [2.3, -0.2, 0.36], [-2.3, -0.3, 0.36], [2.3, -1.3, 0.36], [-2.3, 0.6, 0.3], [2.25, 0.62, 0.3], [0.7, -2.3, 0.36]]; return group;
}
/** hilltop windmill; returns {group, rotor} — spin rotor.rotation.z */
export function windmill(ctx, h = 7) {
  const group = new THREE.Group();
  const tower = G('millTower' + h, () => { const tower = N.lathe(N.smoothPts([[0, 0], [1.7, 0], [1.75, 0.3], [1.45, 0.6], [1.15, h * 0.55], [1.0, h - 0.3], [1.2, h - 0.1], [1.2, h], [0, h]], 3), 14);
  N.paint(tower, (x, y, z) => new THREE.Color(0xf2e8d8).multiplyScalar(0.84 + 0.16 * N.sat(y / h) + pnoise.n3(x * 2, y * 0.8, z * 2) * 0.05)); return tower; });
  group.add(mesh(tower, plainMat(ctx, 'plaster', { rim: 0.2, outline: 0.02, outlineColor: 0x5a4a44 })));
  const roof = G('millRoof' + h, () => { const roof = N.lathe(N.smoothPts([[0, h + 2.3], [0.5, h + 1.6], [1.2, h + 0.5], [1.65, h - 0.05], [1.5, h - 0.15], [0, h - 0.1]], 3), 14); N.paint(roof, shadeP(0xa84a3a, 0xe8785a, h, h + 2.3)); return roof; }, 0);
  group.add(mesh(roof, plainMat(ctx, 'roof', { rim: 0.24, outline: 0.02, outlineColor: 0x4a2420 })));
  const rotor = new THREE.Group(), sails = G('millSails', () => { const parts = []; for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU, spar = N.tube([[0, 0, 0], [0, 4.6, 0]], (t) => 0.09 * (1 - t * 0.4), 5); N.paint(spar, () => 0x7a5a40);
    const sail = N.softBox(1.15, 3.3, 0.06, { bevel: 0.03, seg: 3, pnoise, amp: 0.03 }); N.xform(sail, { t: [0.66, 2.75, 0.04] }); N.paint(sail, (x, y) => new THREE.Color(0xfff6e4).multiplyScalar(0.86 + 0.14 * N.sat(Math.sin(y * 4.5) * 2)));
    const g = N.merge([spar, sail]); N.xform(g, { r: [0, 0, a] }); parts.push(g);
  }
  const hub = N.blob(0.32, 1, pnoise, 0.05, 2, [1, 1, 1.4], 3); N.paint(hub, () => 0x6a4a34); parts.push(hub); return N.merge(parts); }, 0);
  rotor.add(mesh(sails, plainMat(ctx, 'sail', { rim: 0.3, outline: 0.016, outlineColor: 0x4a3a30, side: THREE.DoubleSide }))); rotor.position.set(0, h - 0.6, 1.45); group.add(rotor);
  return { group, rotor };
}
/** six-sided stone lantern: stepped foot, post, a lit chamber under an upswept roof */
export function lantern(ctx, color = 0xffd070, h = 1.7) {
  const geo = G('lantern' + color + '|' + h, () => { const k = h / 1.7, parts = [], stone = (g, lo = 0xa29eb6, hi = 0xdedbea) => { g.deleteAttribute('uv'); const f = N.facet(g); N.paint(f, shadeP(lo, hi, 0, h * 1.2)); N.glow(f, 0); parts.push(f); };
  stone(N.lathe([[0, 0], [0.5 * k, 0], [0.5 * k, 0.1 * k], [0.38 * k, 0.12 * k], [0.38 * k, 0.22 * k], [0.2 * k, 0.26 * k], [0.15 * k, 0.9 * k], [0.2 * k, 0.96 * k], [0.4 * k, 1.0 * k], [0.4 * k, 1.07 * k], [0, 1.07 * k]], 6));
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12, p = N.softBox(0.07 * k, 0.36 * k, 0.07 * k, { bevel: 0.015, seg: 2 }); N.xform(p, { t: [Math.cos(a) * 0.3 * k, 1.25 * k, Math.sin(a) * 0.3 * k] }); stone(p); }
  const core = N.lathe([[0, 1.08 * k], [0.24 * k, 1.1 * k], [0.26 * k, 1.25 * k], [0.24 * k, 1.4 * k], [0, 1.42 * k]], 6); core.deleteAttribute('uv'); N.paint(core, () => new THREE.Color(color)); N.glow(core, 1); parts.push(core);
  stone(N.lathe(N.smoothPts([[0, 1.42 * k], [0.56 * k, 1.42 * k], [0.62 * k, 1.5 * k], [0.46 * k, 1.47 * k], [0.2 * k, 1.6 * k], [0.08 * k, 1.78 * k], [0, 1.86 * k]], 2), 6), 0x8a5a52, 0xd89a78);
  const fin = N.blob(0.07 * k, 1, null, 0, 1, [1, 1.3, 1]); N.xform(fin, { t: [0, 1.9 * k, 0] }); N.paint(fin, () => 0xe8bc58); N.glow(fin, 0.2); parts.push(fin); return N.merge(parts); }, 0.85);
  return mesh(geo, mat(ctx, 'lantern' + color, () => N.toon(ctx.atm, { vertexColors: true, emissive: color, rim: 0.2, outline: 0.018, outlineColor: 0x2c2a3c })));
}
/** ruin arch spanning `w`; broken: how many of its nine stones have fallen out of the bow (0: it stands whole, with a keystone) */
export function arch(ctx, w = 5, h = 4.4, broken = 0) {
  return mesh(G(`arch${w}|${h}|${broken}`, () => { const parts = [];
  for (const s of [-1, 1]) { const p = N.softBox(0.95, h, 0.95, { bevel: 0.1, seg: 5, pnoise, amp: 0.05 }); N.xform(p, { t: [s * w / 2, h / 2, 0] }); parts.push(p); const cap = N.softBox(1.25, 0.34, 1.25, { bevel: 0.08, seg: 3, pnoise, amp: 0.03 }); N.xform(cap, { t: [s * w / 2, h + 0.1, 0] }); parts.push(cap); const base = N.softBox(1.3, 0.4, 1.3, { bevel: 0.08, seg: 3, pnoise, amp: 0.03 }); N.xform(base, { t: [s * w / 2, 0.15, 0] }); parts.push(base); }
  const n = 9; for (let i = 0; i < n; i++) { if (i < 7 && i >= 7 - broken) continue; const a = Math.PI * (i + 0.5) / n, b = N.softBox(w * 0.22, 0.62, 0.9, { bevel: 0.09, seg: 3, pnoise, amp: 0.04 }); N.xform(b, { r: [0, 0, a - Math.PI / 2] }); N.xform(b, { t: [-Math.cos(a) * w / 2, h + 0.3 + Math.sin(a) * w * 0.36, 0] }); parts.push(b); }
  if (!broken) { const key = N.softBox(w * 0.2, 0.86, 1.02, { bevel: 0.1, seg: 3, pnoise, amp: 0.03 }); N.xform(key, { t: [0, h + 0.36 + w * 0.36, 0] }); parts.push(key); }
  const g = N.merge(parts); N.paint(g, (x, y, z, nx, ny) => { const c = new THREE.Color(0xffffff).multiplyScalar(0.78 + 0.22 * N.sat(y / (h + 2)) + pnoise.n3(x, y, z) * 0.06); if (ny > 0.75 && y > h * 0.8 && pnoise.n3(x * 1.5, y, z * 1.5) > -0.1) c.lerp(new THREE.Color(0x86b65a), 0.7); return c; });
  return N.occlude(g, { strength: 0.8, cells: 34 }); }, 0), stoneMat(ctx));
}
