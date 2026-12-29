// The lands — seven pieces of country. A land is a shape (the engine's world/shape), what lies on it and stands about in it, who lives there, and its weather. What it is like to fight in is only
// ever a matter of what the ground is made of: grass that burns, sand that stays wet, ice with deep water under it, an edge with nothing beyond. Every one of them is made from a seed: the stream
// bends elsewhere, other stones lie in it, somebody else is at home.
//
// The field lies along x: one's own herd to the left. A wide screen looks at it from +z, a tall one from −x — so what is worth looking at stands beyond −z and beyond +x, and nothing tall on the
// two sides one looks in from.
import * as N from 'ningine';
import { THEMES, MUSIC, AMBIENCE, PROPS, makeProp, propMaterial, propModel, loadProps } from '@ningine/assets';
import { BALANCE } from './balance.js';
const { THREE, smoothstep: ss, clamp, lerp } = N, F = BALANCE.field, W2 = F.w / 2, D2 = F.d / 2;

// ── setting things about ──
/** one density of a model, as a geometry of its own (its corners are shared): what is drawn in many copies is drawn in one of them */
const views = new Map(), dense = (name, l) => {
  const G = propModel(name).geo, key = name + l; let g = views.get(key); if (g && g.src === G) return g; g = Object.assign(new THREE.BufferGeometry(), { src: G }); for (const a in G.attributes) g.setAttribute(a, G.attributes[a]); g.setIndex(G.index);
  const L = G.userData.lods[Math.min(l, G.userData.lods.length - 1)]; g.setDrawRange(L.start, L.count); g.boundingSphere = G.boundingSphere; g.boundingBox = G.boundingBox; views.set(key, g); return g;
};
class Dresser {
  constructor(st, seed) { this.st = st; this.rng = new N.RNG(seed * 31 + 5); }
  /** one of them, here. block: how wide it is in the way (0: not at all); sink: how deep it stands */
  one(name, x, z, { s = 1, rot = 0, block = 0, y, sink = 0, lod = 0, tilt = 0, wide = 0 } = {}) { const { mesh } = makeProp(this.st.atm, name, { scale: s, lod: () => lod }), yy = (y ?? this.st.yAt(x, z)) - sink; this.st.addProp(mesh, { x, z, y: yy, rot, block, collider: block ? [block * 0.75, 1.6, block * 0.75] : null }); mesh.rotation.z = tilt; mesh.receiveShadow = true; if (wide) this.st.keep(x, z, wide); return mesh; }
  /** many: [[x, z, scale?, turn?], …] */
  many(name, list, { lod = 1, cast = true, sink = 0.05, y } = {}) { if (!list.length) return; const st = this.st; st.root.add(N.instanced(dense(name, lod), propMaterial(st.atm, name), list.map(([x, z, s = 1, rot]) => ({ x, z, y: (y ?? st.yAt(x, z)) - sink * s, s, rot: rot ?? this.rng.next() * 6.283 })), { cast })); }
  /** up to n places in a ring round the field, from `near` to `far` metres beyond its rim, `gap` apart; where(x, z, y): does it want to stand there? far: only on the sides that are looked at */
  about(n, near, far, gap, where = () => true, back = false) { const out = [], st = this.st, r = this.rng; for (let i = 0; i < n * 14 && out.length < n; i++) { const x = r.range(-W2 - far, W2 + far), z = r.range(-D2 - far, D2 + far), b = Math.hypot(Math.max(Math.abs(x) - W2, 0), Math.max(Math.abs(z) - D2, 0)); if (b < near || b > far || (back && z > -D2 - near && x < W2 + near) || st.room(x, z, gap) < 1) continue; const y = st.yAt(x, z); if (y < -1e8 || !where(x, z, y)) continue; st.keep(x, z, gap * 0.8); out.push([x, z]); } return out; }
  /** the same, in the field itself, clear of where the herds are set down (the middle of either half) */
  inside(n, gap, where = () => true) { const out = [], st = this.st, r = this.rng; for (let i = 0; i < n * 30 && out.length < n; i++) { const x = r.range(-W2 + 2, W2 - 2), z = r.range(-D2 + 1.5, D2 - 1.5); if (st.room(x, z, gap) < 1 || !where(x, z, st.yAt(x, z))) continue; st.keep(x, z, gap); out.push([x, z]); } return out; }
  sized(list, a, b) { return list.map(([x, z]) => [x, z, this.rng.range(a, b)]); }
  grass(n, o) { this.st.addGrass(n, { rect: [-W2 - 26, -D2 - 26, F.w + 52, F.d + 52], ...o }); }
}
const T = (name, more = {}) => ({ ...THEMES[name], ...more });
/** a line through the field from one long side to the other, bending as the dice will have it */
const course = (rng, { x = 0, sway = 3.5 } = {}) => { const a = x + rng.range(-3, 3), out = []; for (let i = 0; i <= 8; i++) { const z = lerp(-D2 - 30, D2 + 22, i / 8); out.push([a + Math.sin(i * 0.9 + rng.next() * 1.4) * sway + rng.range(-1, 1), z]); } return out; };
const smoothLine = (pts) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 5; k++) { const t = k / 5, a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, pts.length - 1)], q = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([q(0), q(1)]); } out.push(pts[pts.length - 1]); return out; };
const base = (c, x, z, k = 0.22) => c.noise.fbm2(x * 0.06, z * 0.06, 3) * k;
/** low where one looks in from, rising where one looks to */
const rise = (x, z) => { const b = Math.max(-z - D2, 0), r = Math.max(x - W2, 0); return Math.hypot(b, r); };

export const LANDS = {
  fengqi: {
    name: '风起原', says: '草，浅溪，风', folk: ['purong', 'liaowei', 'wuhe', 'xueshe', 'paoni', 'zhiyuan', 'tuanjia'], native: ['wind', 'flora'], weather: 'gale', props: ['oak', 'birch', 'windmill', 'windmill_sails', 'arch', 'rock', 'cliff', 'dandelion'],
    make(rng) {
      const line = smoothLine(course(rng, { x: rng.range(-2, 2) })), hill = [rng.range(-6, 2), -D2 - 22];
      return {
        theme: T('meadow', { music: MUSIC.highland, battle: MUSIC.skirmish, ambience: AMBIENCE.brook }), wind: [0.35, 0.2],
        height: (x, z, c) => { const r = rise(x, z), b = c.border(x, z); return base(c, x, z) - N.channel(line, x, z, 0.9, 2.2) * 0.72 + ss(2, 26, r) * (1.6 + c.noise.fbm2(x * 0.035, z * 0.035, 3) * 4.2) + N.bump(x, z, hill[0], hill[1], 17) * 4.5 + ss(1, 9, b) * 0.35 * (r > 0 ? 1 : 0.2) + N.vista(c, x, z, { start: 34, rise: 5, peak: 58, f: 0.009 }) * (r > 20 ? 1 : 0.35); },
        splat: (x, z, y, ny, o, c) => { const w = N.channel(line, x, z, 1.4, 1.4); o[3] = w * 1.4; o[0] = 1 - w; o[1] = ss(0.82, 0.62, ny) * 2 + ss(24, 46, y) * 2; o[2] = ss(0.60, 0.78, c.noise.n2(x * 0.09 + 7, z * 0.09) * 0.5 + 0.5) * 0.7 * (1 - w); },
        water: [{ level: -0.30, wet: 0.3, style: THEMES.meadow.water, flow: (x, z, o) => { const p = N.pdist(line, x, z); if (p.d < 4) { o[0] = p.dx; o[1] = p.dz; } } }],
        decorate: (D, st) => {
          D.one('oak', -W2 - 4.5, -D2 - 6.5, { s: 1.12, rot: 1.2, sink: 0.2, wide: 3 }); D.one('arch', rng.range(2, 6), -D2 - 9, { s: 1.35, rot: 0.25, sink: 0.25, wide: 3 }); D.one('arch', W2 + 9, rng.range(-3, 3), { s: 1.2, rot: 1.3, sink: 0.3, wide: 3 }); D.one('cliff', W2 - 2, -D2 - 5.5, { s: 1.2, rot: -0.15, sink: 0.25, wide: 5 }); D.one('cliff', W2 + 6, D2 - 3, { s: 1.0, rot: 1.35, sink: 0.25, wide: 4 });
          for (const [x, z, s] of [[hill[0], hill[1], 1.5], [hill[0] + 13, hill[1] - 9, 1.2], [W2 + 26, -4, 1.4]]) { const m = D.one('windmill', x, z, { s, rot: 0.5, sink: 0.4, wide: 4 }), w = D.one('windmill_sails', x, z, { s, y: m.position.y }); w.position.set(m.position.x + Math.sin(0.5) * 1.95 * s, m.position.y + 6.35 * s, m.position.z + Math.cos(0.5) * 1.95 * s); w.rotation.set(0, 0.5, 0, 'YXZ'); st.updaters.push((dt) => { w.rotation.z += dt * 0.5; }); }
          D.many('birch', D.sized(D.about(26, 5, 38, 2.6, (x, z, y) => y > 0.2, true), 1.0, 1.6)); D.many('rock', D.sized(D.about(20, 1.2, 26, 1.4), 0.6, 1.5)); for (const [x, z] of D.inside(4, 1.6, (x, z, y) => y > -0.25)) D.one('rock', x, z, { s: 0.75, rot: rng.next() * 6, block: 0.6, lod: 1 }); D.many('dandelion', D.sized(D.about(34, 0.2, 14, 0.7, (x, z, y) => y > -0.1), 0.8, 1.3), { cast: false });
          D.grass(11500, { colors: [0x58a94c, 0x66b852, 0x86cc5e], tip: 0xe4f79a, height: 0.52, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > -0.24 }); st.addFlowers?.(260, { rect: [-W2 - 10, -D2 - 12, F.w + 24, F.d + 20] });
        },
      };
    },
  },
  liujin: {
    name: '流金谷', says: '一层层的水，偶有落石', folk: ['pugui', 'shishi', 'hewa', 'zhiyuan', 'cixie', 'paoni', 'liaowei'], native: ['stone', 'water'], weather: 'rocks', props: ['ginkgo', 'maplebush', 'karst', 'pavilion', 'amber', 'rock'],
    make(rng) {
      const P = [], put = (x, z, r) => P.push([x, z, r]); put(rng.range(-3, 3), rng.range(-2.5, 2.5), rng.range(3.4, 4.2)); put(rng.range(-11, -7), rng.range(-5.5, 5.5), rng.range(2.2, 2.9)); put(rng.range(7, 11), rng.range(-5.5, 5.5), rng.range(2.2, 2.9)); put(P[0][0] + rng.range(3.5, 5), P[0][2] > 3.8 ? 5.5 : -5.5, 2.4); const far = Array.from({ length: 9 }, (_, i) => [rng.range(-W2 - 2, W2 - 6), -D2 - 4.5 - (i % 3) * 4.2 - rng.range(0, 1.5), rng.range(2.6, 4.2), 0.55 + (i % 3) * 0.75]);
      const rim = (d, r) => Math.exp(-(((d - r) / 0.42) ** 2)), pool = (c, x, z) => { let h = 0, w = 0, e = 0; for (const [px, pz, r] of P) { const d = Math.hypot(x - px, z - pz) + c.noise.n2(x * 0.45, z * 0.45) * 0.7; h = Math.min(h, -0.5 * (1 - ss(r - 0.9, r - 0.1, d))); e = Math.max(e, rim(d, r)); w = Math.max(w, 1 - ss(r + 0.2, r + 1.3, d)); } return [h, w, e]; };
      const up = (c, x, z) => { let h = 0, w = 0; for (const [px, pz, r, t] of far) { const d = Math.hypot(x - px, (z - pz) * 1.25) + c.noise.n2(x * 0.4, z * 0.4) * 0.8, k = 1 - ss(r, r + 0.7, d); if (k > 0) { h = Math.max(h, k * t + rim(d, r - 0.2) * 0.16 - 0.24 * (1 - ss(r - 1, r - 0.3, d))); w = Math.max(w, k); } } return [h, w]; };
      return {
        theme: T('gilt'), wind: [0.15, 0.1],
        height: (x, z, c) => { const [h, , e] = pool(c, x, z), r = rise(x, z), [u] = z < -D2 + 1 ? up(c, x, z) : [0]; return base(c, x, z, 0.16) * (h < 0 ? 0.3 : 1) + h + e * 0.13 + u + ss(10, 34, r) * (2 + c.noise.fbm2(x * 0.04, z * 0.04, 3) * 5) + N.vista(c, x, z, { start: 36, rise: 4, peak: 34, f: 0.012 }) * (r > 20 ? 1 : 0.3); },
        splat: (x, z, y, ny, o, c) => { const [, w] = pool(c, x, z), [, u] = z < -D2 + 1 ? up(c, x, z) : [0, 0], k = Math.max(w, u); o[2] = k * 1.6; o[0] = 1 - k; o[1] = ss(0.8, 0.6, ny) * 1.8; o[3] = ss(0.58, 0.8, c.noise.n2(x * 0.1, z * 0.1) * 0.5 + 0.5) * (1 - k); },
        over: (x, z, y, st) => { let k = 0; for (const [px, pz, r] of P) if (Math.hypot(x - px, z - pz) < r + 0.8) k = 1; return k ? 'rock' : st.grassAt(x, z) ? 'turf' : 'soil'; },
        water: [{ level: -0.13, wet: 0.16, style: { ...THEMES.gilt.water, depthRange: 0.7 } }],
        decorate: (D, st) => {
          D.one('ginkgo', -W2 - 3.5, -D2 - 3, { s: 1.25, rot: 0.4, sink: 0.15, wide: 2.5 }); D.one('ginkgo', W2 + 5, D2 - 2.5, { s: 1.0, rot: 2, sink: 0.15, wide: 2.5 }); D.one('ginkgo', W2 + 4, -D2 - 3, { s: 1.15, rot: 4, sink: 0.15, wide: 2.5 }); D.one('pavilion', W2 - 4, -D2 - 15, { s: 1.25, rot: 0.2, wide: 4 }); D.one('pavilion', W2 + 15, 3, { s: 1.15, rot: 0.7, wide: 4 });
          D.many('karst', [[-20, -46, 1.6], [-4, -58, 2.0], [10, -50, 1.5], [24, -44, 1.8], [36, -26, 1.7], [44, -8, 2.0], [48, 14, 1.6], [-34, -40, 1.9], [30, -62, 2.4], [58, -30, 2.3]].map(([x, z, s]) => [x + rng.range(-3, 3), z + rng.range(-3, 3), s]), { sink: 1.2 });
          D.many('maplebush', D.sized(D.about(26, 0.8, 18, 1.5), 0.8, 1.5)); D.many('rock', D.sized(D.about(16, 1.2, 24, 1.6), 0.8, 1.7)); D.many('amber', D.sized(D.about(8, 1, 14, 1.6, () => true, true), 0.8, 1.5)); for (const [x, z] of D.inside(3, 1.5, (x, z, y) => y > -0.05)) D.one('amber', x, z, { s: 0.75, rot: rng.next() * 6, block: 0.55 });
          D.grass(6500, { colors: [0xc49a3e, 0xd6ae4a, 0xe8c45c], tip: 0xfff0a8, height: 0.42, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > -0.1 && !P.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.9) && !far.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.8) });
        },
      };
    },
  },
  minglei: {
    name: '鸣雷滩', says: '退潮的沙，雨，远雷', folk: ['leimian', 'tingyou', 'yupeng', 'cixie', 'hewa', 'paoni', 'zhizhu'], native: ['volt', 'water'], weather: 'storm', props: ['sakura', 'reef', 'jetty', 'stack', 'rock'],
    make(rng) {
      const o1 = rng.range(0, 40), pools = (c, x, z) => ss(0.10, 0.34, c.noise.fbm2(x * 0.085 + o1, z * 0.085 - o1, 2));
      return {
        theme: T('tide'), wind: [0.3, 0.35],
        height: (x, z, c) => { const r = Math.max(x - W2, 0), sea = ss(-D2 - 3.5, -D2 - 16, z) * 3.2, bank = Math.max(ss(W2 + 2, W2 + 9, x), ss(-W2 - 2, -W2 - 8, x)) * (1 - ss(-D2 - 1, -D2 - 7, z)); return base(c, x, z, 0.10) + 0.05 - pools(c, x, z) * 0.36 * (1 - bank) - sea + bank * (1.0 + c.noise.fbm2(x * 0.08, z * 0.08, 2) * 0.8) + ss(20, 60, r) * 3 * (1 - ss(-D2, -D2 - 20, z)); },
        splat: (x, z, y, ny, o, c) => { const g = ss(0.35, 0.75, y); o[0] = g; o[2] = (1 - g) * 1.2; o[3] = (1 - g) * ss(-0.05, -0.22, y) * 1.4; o[1] = ss(0.8, 0.6, ny) * 1.6; },
        over: (x, z, y, st) => (st.grassAt(x, z) ? 'turf' : 'sand'),
        water: [{ level: -0.12, wet: 0.5, style: THEMES.tide.water }],
        decorate: (D, st) => {
          D.one('sakura', -W2 - 4.5, -D2 - 1.5, { s: 1.3, rot: 0.3, sink: 0.15, wide: 3 }); D.one('sakura', W2 + 5, -D2 + 1, { s: 1.35, rot: 2.6, sink: 0.15, wide: 3 }); D.one('sakura', W2 + 6, D2 - 2, { s: 1.1, rot: 4.4, sink: 0.15, wide: 3 }); D.one('jetty', -5, -D2 - 11, { s: 1.35, rot: 0.12, y: -1.4 });
          D.many('stack', [[-26, -70, 1.6], [6, -86, 2.6], [34, -66, 1.9], [60, -50, 2.4], [-50, -56, 1.8]].map(([x, z, s]) => [x + rng.range(-6, 6), z, s]), { y: -2.4, sink: 0 }); D.many('reef', D.sized(D.about(9, 1.6, 16, 3, (x, z, y) => y > -1.6), 0.9, 1.6)); for (const [x, z] of D.inside(3, 2.0)) D.one('reef', x, z, { s: 0.62, rot: rng.next() * 6, block: 0.95, sink: 0.1 });
          D.many('rock', D.sized(D.about(12, 1, 14, 1.2, (x, z, y) => y > -0.8), 0.6, 1.2)); D.grass(5200, { colors: [0x4a9098, 0x5ca8a4, 0x7cc0b4], tip: 0xd0f4e8, height: 0.5, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > 0.42 }); st.addFlowers?.(120, { rect: [-W2 - 10, -D2 - 4, F.w + 24, F.d + 12], colors: [0xf0a8ec, 0xffd8f8] });
        },
      };
    },
  },
  xunyu: {
    name: '蕈雨林', says: '潮湿，会弹人的菇', folk: ['xunling', 'sunxiong', 'hewa', 'huanxi', 'zhizhu', 'yupeng', 'gutun'], native: ['flora', 'water'], weather: 'damp', props: ['shroom_teal', 'shroom_ember', 'shroom_small', 'rootarch', 'fern', 'lotus', 'shrine', 'rock', 'bouncer'],
    make(rng) {
      const s1 = rng.next() < 0.5 ? 1 : -1, pond = [rng.range(-3, 3), 5.2 * s1, 3.6, 2.4], pond2 = [rng.range(6, 10) * -s1, -4.5 * s1, 2.6, 2.0], dip = (c, x, z, p) => { const d = Math.hypot((x - p[0]) / p[2], (z - p[1]) / p[3]) + c.noise.n2(x * 0.4, z * 0.4) * 0.14; return 1 - ss(0.7, 1.05, d); };
      return {
        theme: T('mycel'), wind: [0.12, 0.08], fixtures: [[rng.range(-10, -6), rng.range(-6, 0) * s1], [rng.range(6, 10), rng.range(1, 6) * s1], [rng.range(-2, 2), rng.range(-5.5, -2.5) * s1]].map(([x, z]) => ({ kind: 'bouncer', x, z, look: 'bouncer', r: 1.15 })),
        height: (x, z, c) => { const r = rise(x, z), b = c.border(x, z); return base(c, x, z, 0.26) - Math.max(dip(c, x, z, pond), dip(c, x, z, pond2)) * 0.62 + ss(1.5, 14, r) * (1.4 + c.noise.fbm2(x * 0.07, z * 0.07, 3) * 2.4) + ss(12, 40, r) * 6 + ss(1, 8, b) * 0.3 + N.vista(c, x, z, { start: 30, rise: 6, peak: 34, f: 0.012 }) * (r > 18 ? 1 : 0.4); },
        splat: (x, z, y, ny, o, c) => { o[0] = 1; o[1] = ss(0.8, 0.58, ny) * 1.8; o[2] = ss(0.55, 0.75, c.noise.n2(x * 0.11, z * 0.11) * 0.5 + 0.5) * 0.8; o[3] = ss(-0.18, -0.34, y) * 1.6; },
        over: (x, z, y, st) => (st.grassAt(x, z) ? 'moss' : 'soil'), water: [{ level: -0.28, wet: 0.35, style: THEMES.mycel.water }],
        decorate: (D, st) => {
          D.one('shroom_teal', -W2 - 3, -D2 - 4, { s: 1.5, rot: 0.4, sink: 0.2, wide: 2 }); D.one('shroom_ember', 1.5, -D2 - 6.5, { s: 1.5, rot: 1.4, sink: 0.2, wide: 2 }); D.one('shroom_teal', W2 + 3.5, -D2 - 2, { s: 1.35, rot: 2.4, sink: 0.2, wide: 2 }); D.one('shroom_ember', W2 + 6, D2 - 3, { s: 1.4, rot: 3.3, sink: 0.2, wide: 2 }); D.one('shroom_teal', W2 + 12, 0, { s: 1.9, rot: 1, sink: 0.3, wide: 3 }); D.one('shrine', W2 - 3, -D2 - 9, { s: 1.5, rot: -0.35, sink: 0.2, wide: 4 }); D.one('rootarch', -6, -D2 - 11, { s: 1.9, rot: 0.2, sink: 0.4, wide: 4 }); D.one('rootarch', W2 + 9, 6.5, { s: 1.6, rot: 1.4, sink: 0.4, wide: 4 });
          D.many('shroom_ember', D.sized(D.about(7, 9, 34, 4, () => true, true), 1.4, 2.6)); D.many('shroom_teal', D.sized(D.about(9, 9, 38, 4, () => true, true), 1.4, 3.0)); D.many('shroom_small', D.sized(D.about(22, 0.8, 16, 1.1), 0.9, 1.9)); D.many('fern', D.sized(D.about(44, 0.3, 16, 1.0, (x, z, y) => y > -0.1), 0.9, 1.7), { cast: false }); D.many('rock', D.sized(D.about(14, 1, 18, 1.4), 0.7, 1.5));
          D.many('lotus', [[pond[0] - 1.2, pond[1] + 0.3, 0.8], [pond[0] + 1.3, pond[1] - 0.6, 0.65], [pond2[0], pond2[1], 0.7]], { cast: false, y: -0.27, sink: 0 }); for (const [x, z] of D.inside(2, 1.5, (x, z, y) => y > -0.1)) D.one('shroom_small', x, z, { s: 1.35, rot: rng.next() * 6, block: 0.5 });
          D.grass(8200, { colors: [0x4a9a44, 0x5eae4a, 0x80c258], tip: 0xd8f490, height: 0.34, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > -0.2 }); st.addFlowers?.(160, { rect: [-W2 - 8, -D2 - 10, F.w + 20, F.d + 16] });
        },
      };
    },
  },
  shuangjing: {
    name: '镜霜湖', says: '冰面，底下是深水', folk: ['shuanghu', 'liue', 'xuetu', 'leimian', 'liwei', 'gutun', 'rongxi'], native: ['ice'], weather: 'cold', props: ['snowpine', 'brazier', 'icespire', 'winterberry', 'snowdrift', 'arch', 'rock'],
    make(rng) {
      const bars = [[rng.range(-11, -8), rng.range(-5, 5), 2.6], [rng.range(8, 11), rng.range(-5, 5), 2.6], [rng.range(-2, 2), rng.range(-6, 6), 1.7]];
      return {
        theme: T('frost'), wind: [0.3, 0.15],
        height: (x, z, c) => { const n = c.noise.n2(x * 0.16, z * 0.16) * 1.3, e = Math.max(Math.abs(x) - W2 + 0.2, Math.abs(z) - D2 + 0.1) + n, r = rise(x, z), shore = ss(-0.6, 2.4, e); let bar = 0; for (const [a, b, q] of bars) bar = Math.max(bar, 1 - ss(q * 0.55, q, Math.hypot(x - a, z - b) + n * 0.4)); return lerp(-3.4, 0.45 + c.noise.fbm2(x * 0.08, z * 0.08, 3) * 0.5, Math.max(shore, bar)) + ss(5, 30, r) * (2.4 + c.noise.fbm2(x * 0.045, z * 0.045, 3) * 5) + N.vista(c, x, z, { start: 26, rise: 6, peak: 74, f: 0.010 }) * (r > 16 ? 1 : 0.35); },
        splat: (x, z, y, ny, o, c) => { o[0] = 1; o[1] = ss(0.82, 0.55, ny) * 2.2; o[3] = ss(0.05, -0.4, y) * 1.4; o[2] = 0; },
        over: () => 'snow', water: [{ level: 0.06, frozen: true, film: 0.02, wet: 0.2, style: THEMES.frost.water }],
        decorate: (D, st) => {
          D.one('brazier', -W2 - 3.2, -D2 - 2.4, { s: 1.15, rot: 0.4, wide: 2.4 }); D.one('arch', -W2 - 6, -D2 - 7, { s: 1.4, rot: 0.6, sink: 0.3, wide: 3 }); D.one('arch', W2 + 10, 4, { s: 1.5, rot: 1.5, sink: 0.3, wide: 3 }); D.one('icespire', W2 + 3, D2 - 2.5, { s: 1.2, rot: 1, wide: 2 }); D.one('icespire', W2 - 5, -D2 - 4, { s: 1.4, rot: 3, wide: 2 }); D.one('icespire', -4, -D2 - 7, { s: 1.0, rot: 5, wide: 2 });
          D.many('snowpine', D.sized(D.about(44, 3.5, 44, 2.4, (x, z, y) => y > 0.3, true), 1.1, 2.2), { sink: 0.2 }); D.many('snowpine', [[-W2 - 5, D2 - 4, 1.2], [-W2 - 8, 1, 1.5]], { sink: 0.2 }); D.many('winterberry', D.sized(D.about(16, 0.8, 11, 1.3), 0.9, 1.5)); D.many('snowdrift', D.sized(D.about(22, 0.6, 18, 1.8), 1, 2), { cast: false }); D.many('rock', D.sized(D.about(14, 1.5, 22, 1.6), 0.8, 1.7));
          for (const [a, b] of bars.slice(0, 2)) D.one('winterberry', a + 0.4, b - 0.3, { s: 0.8, rot: rng.next() * 6 });
        },
      };
    },
  },
  rongxin: {
    name: '熔心崖', says: '黑石，熔岩，温泉', folk: ['rongxi', 'liaowei', 'tuanjia', 'liwei', 'huanxi', 'gutun', 'pugui'], native: ['fire', 'stone'], weather: 'cinders', props: ['basalt', 'ruby', 'bones', 'fireplant', 'rock', 'karst'],
    make(rng) {
      const line = smoothLine(course(rng, { x: rng.range(-1.5, 1.5), sway: 2.6 })), fords = [rng.range(-6.5, -3), rng.range(3, 6.5)], spa = [rng.range(-11, -8.5), rng.range(3.5, 5.5) * (rng.next() < 0.5 ? 1 : -1), 2.4], ford = (z) => Math.max(...fords.map((f) => 1 - ss(0.9, 1.8, Math.abs(z - f)))), hot = (c, x, z) => 1 - ss(spa[2] - 0.7, spa[2] + 0.1, Math.hypot(x - spa[0], z - spa[1]) + c.noise.n2(x * 0.5, z * 0.5) * 0.5);
      return {
        theme: T('ember', { battle: MUSIC.surge }), wind: [0.2, 0.1],
        height: (x, z, c) => { const r = rise(x, z), b = c.border(x, z); return base(c, x, z, 0.18) - N.channel(line, x, z, 1.0, 1.3) * 0.95 * (Math.abs(z) < D2 + 1 ? 1 - ford(z) * 0.96 : 1) - hot(c, x, z) * 0.6 + Math.exp(-(((Math.hypot(x - spa[0], z - spa[1]) - spa[2] - 0.2) / 0.45) ** 2)) * 0.14 + ss(2, 16, r) * (2 + Math.floor(c.noise.n2(x * 0.06, z * 0.06) * 3 + 1.5) * 1.1) + ss(1, 8, b) * 0.4 + N.bump(x, z, 14, -112, 58) * 46 - N.bump(x, z, 14, -112, 11) * 9 + N.vista(c, x, z, { start: 40, rise: 4, peak: 30, f: 0.012 }) * (r > 20 ? 1 : 0.4); },
        splat: (x, z, y, ny, o, c) => { const s = 1 - ss(spa[2] + 0.1, spa[2] + 1.2, Math.hypot(x - spa[0], z - spa[1])); o[0] = 1 - s; o[1] = ss(0.85, 0.6, ny) * 2; o[2] = s * 1.6 + ss(0.6, 0.8, c.noise.n2(x * 0.1, z * 0.1) * 0.5 + 0.5) * 0.6; o[3] = N.channel(line, x, z, 1.0, 1.6) * 0.9 * (1 - ford(z)); },
        over: () => 'rock', water: [{ kind: 'lava', level: -0.34, wet: 0.9, style: THEMES.ember.water, flow: (x, z, o) => { const p = N.pdist(line, x, z); if (p.d < 4) { o[0] = p.dx; o[1] = p.dz; } } }, { level: (x, z) => (Math.hypot(x - spa[0], z - spa[1]) < spa[2] + 0.6 ? -0.10 : -1e9), rect: [spa[0] - 4, spa[1] - 4, 8, 8], res: 0.6, style: { shallow: 0x9af0dc, deep: 0x3cb4b4, foam: 0xffffff, spark: 0xffffff, depthRange: 0.7, foamWidth: 0.24 } }],
        decorate: (D, st) => {
          D.one('basalt', -W2 - 4, -D2 - 4, { s: 1.6, rot: 0.3, sink: 0.2, wide: 4 }); D.one('basalt', W2 + 4, -D2 - 1, { s: 1.7, rot: 1.6, sink: 0.2, wide: 4 }); D.one('basalt', W2 + 6, D2 - 3, { s: 1.4, rot: 2.6, sink: 0.2, wide: 4 }); D.one('bones', -3, -D2 - 10, { s: 1.9, rot: 0.25, sink: 0.3, wide: 6 }); D.one('bones', W2 + 14, 0, { s: 1.8, rot: 1.7, sink: 0.3, wide: 6 });
          D.many('basalt', D.sized(D.about(12, 7, 34, 4.5, () => true, true), 1.6, 3.2)); D.many('ruby', D.sized(D.about(14, 0.9, 15, 1.5), 0.7, 1.4)); D.many('fireplant', D.sized(D.about(30, 0.4, 14, 1.0), 0.8, 1.6), { cast: false }); D.many('rock', D.sized(D.about(14, 1, 20, 1.5), 0.8, 1.6)); for (const [x, z] of D.inside(3, 1.6, (x, z, y) => y > -0.15)) D.one('ruby', x, z, { s: 0.66, rot: rng.next() * 6, block: 0.55 });
        },
      };
    },
  },
  tianque: {
    name: '天阙', says: '云上的断台，四面是空的', folk: ['wuhe', 'xueshe', 'purong', 'shishi', 'tingyou', 'yupeng', 'shuanghu'], native: ['wind', 'volt'], weather: 'heaven', props: ['skyarch', 'skycolumn', 'islet', 'birch', 'rock'],
    make(rng) {
      const main = [[-8.5, 0, 8.6], [0, 0, 9.4], [8.5, 0, 8.6]], up = [[0, -24, 7], [-9, -26, 4]], east = [[30, 0, 7]];
      return {
        theme: T('sky', { battle: MUSIC.ascend }), wind: [0.35, 0.2], open: true, ground: false, groundMesh: false, floor: -16, killY: -16, over: (x, z, y, st) => (st.grassAt(x, z) ? 'turf' : 'rock'),
        islands: [N.isle(main, 0, { wob: 1.0, amp: 0.10, dome: 0.12, depth: 9, skirt: 4 }), N.isle(up, 2.6, { wob: 1.4, amp: 0.4, depth: 9, skirt: 4 }), N.isle(east, 2.2, { wob: 1.4, amp: 0.4, depth: 9, skirt: 4 })], height: () => -60,
        splat: (x, z, y, ny, o, c) => { const d = Math.min(...main.map(([a, b, r]) => Math.hypot(x - a, z - b) - r)), g = ss(-2.4, -0.6, d + c.noise.n2(x * 0.3, z * 0.3) * 1.6) + ss(0.35, 0.6, c.noise.n2(x * 0.12 + 5, z * 0.12)) * 0.9; const k = y > 1.4 ? 1 : clamp(g, 0, 1); o[0] = k; o[3] = (1 - k) * 1.3; o[1] = 0; o[2] = 0; },
        decorate: (D, st) => {
          D.one('skyarch', 0, -22, { s: 1.5, rot: 0.05, wide: 3 }); D.one('skycolumn', -9, -25, { s: 1.2, rot: 1, wide: 2 }); D.one('skycolumn', -12.6, -5.4, { s: 0.85, rot: 0.6, block: 0.8 }); D.one('skycolumn', 13, 4.2, { s: 0.85, rot: 3.4, block: 0.8 }); D.one('skyarch', 31, 0, { s: 1.4, rot: 1.55, wide: 3 });
          D.many('islet', [[-34, -44, 1.5], [18, -58, 2.4], [40, -40, 1.7], [62, -14, 2.2], [52, 22, 1.5], [-58, -30, 1.9], [4, -92, 3.6]].map(([x, z, s]) => [x + rng.range(-4, 4), z + rng.range(-4, 4), s]).filter(Boolean), { y: 0, sink: 0, lod: 0 }); D.many('birch', [[4.5, -26, 1.1], [-4, -28, 1.0], [33, -3, 1.1]]);
          D.grass(3600, { colors: [0x4ea85c, 0x62bc66, 0x84d06e], tip: 0xe8ffa0, height: 0.36, where: (x, z, y, sl) => { if (y < -20 || sl > 0.7) return false; if (y > 1.4) return true; const d = Math.min(...main.map(([a, b, r]) => Math.hypot(x - a, z - b) - r)); return ss(-2.4, -0.6, d + st.noise.n2(x * 0.3, z * 0.3) * 1.6) + ss(0.35, 0.6, st.noise.n2(x * 0.12 + 5, z * 0.12)) * 0.9 > 0.55; } }); st.addFlowers?.(140, { rect: [-W2 - 2, -D2 - 2, F.w + 4, F.d + 4] });
        },
      };
    },
  },
};
export const ORDER = ['fengqi', 'liujin', 'minglei', 'xunyu', 'shuangjing', 'rongxin'];
/** everything a land's scenery is modelled as: to be loaded before it is built */
export const loadLand = (key) => loadProps(LANDS[key].props.filter((p) => PROPS[p]));
/** a land, from a seed: what the engine's Stage is built from, and what a battle has to know of it */
export function makeLand(key, seed) {
  const L = LANDS[key], m = L.make(new N.RNG(seed * 101 + 17)); return { key, name: L.name, weather: L.weather, native: L.native, folk: L.folk, size: [F.w + 2, F.d + 2], seed: seed % 9973 + 1, meshRes: 0.6, vista: 190, maxWade: 0.8, maxSlope: 0.9, fixtures: [], ...m, decorate: (st) => m.decorate(new Dresser(st, seed), st) };
}
