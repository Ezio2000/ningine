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
  /** up to n places in a ring round the field, from `near` to `far` metres beyond its rim, `gap` apart; where(x, z, y): does it want to stand there? back: only on the sides one looks to; open: the width of the view down the middle that is kept clear of it; front: also right before the lens (only what is low: that is where the visitors stand) */
  about(n, near, far, gap, where = () => true, { back = false, open = 0, front = false } = {}) { const out = [], st = this.st, r = this.rng; for (let i = 0; i < n * 14 && out.length < n; i++) { const x = r.range(-W2 - far, W2 + far), z = r.range(-D2 - far, D2 + far), b = beyond(x, z); if (b < near || b > far || (!front && ((z > D2 && Math.abs(x) < W2 + 3) || (x < -W2 && Math.abs(z) < D2 + 1))) || (back && z > -D2 - near && x < W2 + near) || (open && z < -D2 && Math.abs(x - 3) < open * (0.4 + b / 60)) || st.room(x, z, gap) < 1) continue; const y = st.yAt(x, z); if (y < -1e8 || !where(x, z, y)) continue; st.keep(x, z, gap * 0.8); out.push([x, z]); } return out; }
  /** the same, in the field itself, clear of where the herds are set down (the middle of either half) */
  inside(n, gap, where = () => true) { const out = [], st = this.st, r = this.rng; for (let i = 0; i < n * 30 && out.length < n; i++) { const x = r.range(-W2 + 1.6, W2 - 1.6), z = r.range(-D2 + 1.2, D2 - 1.2); if (st.room(x, z, gap) < 1 || !where(x, z, st.yAt(x, z))) continue; st.keep(x, z, gap); out.push([x, z]); } return out; }
  /** on both banks of a course, every so often, `off` metres from its middle, give or take */
  along(line, every, off, give = 0.5) { const out = [], r = this.rng; let left = 0; for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az) || 1; for (left -= l; left <= 0; left += every * r.range(0.6, 1.4)) { const t = 1 + left / l, k = r.chance(0.5) ? 1 : -1, d = off + r.range(-give, give); out.push([lerp(ax, bx, t) - ((bz - az) / l) * d * k, lerp(az, bz, t) + ((bx - ax) / l) * d * k]); } } return out; }
  sized(list, a, b) { return list.map(([x, z]) => [x, z, this.rng.range(a, b)]); }
  grass(n, o) { this.st.addGrass(n, { rect: [-W2 - 24, -D2 - 34, F.w + 54, F.d + 48], ...o }); }
}
/** how far beyond the rim of the field */
const beyond = (x, z) => Math.hypot(Math.max(Math.abs(x) - W2, 0), Math.max(Math.abs(z) - D2, 0));
const T = (name, more = {}) => ({ ...THEMES[name], ...more });
/** a line through the field from one long side to the other, bending as the dice will have it */
const course = (rng, { x = 0, sway = 3, from = 46, to = 18 } = {}) => { const a = x + rng.range(-2, 2), out = [], p = rng.range(0, 6); for (let i = 0; i <= 11; i++) { const z = lerp(-D2 - from, D2 + to, i / 11), far = Math.max(0, -z - D2) / from; out.push([a + Math.sin(i * 1.05 + p) * sway * (1 + far * 2.4) + rng.range(-0.8, 0.8) - far * 6, z]); } return smoothLine(out); };
const smoothLine = (pts) => { const out = []; for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 5; k++) { const t = k / 5, a = pts[Math.max(i - 1, 0)], b = pts[i], c = pts[i + 1], d = pts[Math.min(i + 2, pts.length - 1)], q = (j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); out.push([q(0), q(1)]); } out.push(pts[pts.length - 1]); return out; };
const base = (c, x, z, k = 0.22) => c.noise.fbm2(x * 0.06, z * 0.06, 3) * k;
/** how far beyond the rim on the two sides one looks to (0 on the others: they stay low, one looks in over them) */
const rise = (x, z) => Math.hypot(Math.max(-z - D2, 0), Math.max(x - W2, 0));
/** the country out there: it rolls, and then there are mountains — far enough that there is sky over them */
const country = (c, x, z, { roll = 2.4, from = 8, peak = 46, start = 62, up = 2, f = 0.011 } = {}) => { const r = rise(x, z), b = c.border(x, z); return ss(from, from + 34, r) * (up + c.noise.fbm2(x * 0.032, z * 0.032, 3) * roll) + N.vista(c, x, z, { start, rise: 5, peak, f }) * (r > 20 ? 1 : 0.3) + ss(2, 9, b) * (r > 0 ? 0.25 : 0.05); };

export const LANDS = {
  fengqi: {
    name: '风起原', says: '草，浅溪，风', turns: '起大风了', folk: ['purong', 'liaowei', 'wuhe', 'xueshe', 'paoni', 'zhiyuan', 'tuanjia'], native: ['wind', 'flora'], weather: 'gale', props: ['oak', 'birch', 'windmill', 'windmill_sails', 'arch', 'rock', 'cliff', 'dandelion'],
    make(rng) {
      const line = course(rng, { x: rng.range(-1.5, 1.5) }), hill = [rng.range(12, 18), -D2 - 30];
      return {
        theme: T('meadow', { music: MUSIC.highland, battle: MUSIC.skirmish, ambience: AMBIENCE.brook }), wind: [0.35, 0.2],
        height: (x, z, c) => base(c, x, z) - N.channel(line, x, z, 0.55, 1.5) * 0.62 * ss(-D2 - 46, -D2 - 38, z) + (country(c, x, z, { roll: 3.4, peak: 54, start: 78 }) + N.bump(x, z, hill[0], hill[1], 22) * 6.5 + N.mesa(c, x, z, -34, -104, 20, 5, 6) * 21 + N.mesa(c, x, z, -58, -92, 15, 5, 6) * 14) * (1 - N.channel(line, x, z, 1.5, 6) * 0.9),
        splat: (x, z, y, ny, o, c) => { const w = N.channel(line, x, z, 1.0, 0.8); o[3] = w * 1.4; o[0] = 1 - w; o[1] = ss(0.82, 0.62, ny) * 2 + ss(26, 48, y) * 2; o[2] = ss(0.66, 0.84, c.noise.n2(x * 0.09 + 7, z * 0.09) * 0.5 + 0.5) * 0.5 * (1 - w); },
        water: [{ level: -0.26, wet: 0.25, style: THEMES.meadow.water, flow: (x, z, o) => { const p = N.pdist(line, x, z); if (p.d < 4) { o[0] = p.dx; o[1] = p.dz; } } }],
        decorate: (D, st) => {
          D.one('oak', -W2 - 3.4, -D2 - 5.5, { s: 1.15, rot: 1.2, sink: 0.2, wide: 3 }); D.one('cliff', -W2 + 1.5, -D2 - 3.4, { s: 0.8, rot: 0.12, sink: 0.35, wide: 3.5 }); D.one('cliff', W2 + 2.5, -D2 - 3.6, { s: 1.05, rot: -0.2, sink: 0.3, wide: 4.5 }); D.one('arch', W2 - 3.5, -D2 - 11, { s: 1.4, rot: 0.3, sink: 0.25, wide: 3 }); D.one('arch', W2 + 9, rng.range(-2, 2), { s: 1.2, rot: 1.35, sink: 0.3, wide: 3 }); D.one('cliff', W2 + 4.6, D2 - 2, { s: 0.85, rot: 1.35, sink: 0.35, wide: 3.5 });
          for (const [x, z, s] of [[hill[0], hill[1], 1.5], [hill[0] + 17, hill[1] - 14, 1.35], [W2 + 24, -2, 1.35]]) { const m = D.one('windmill', x, z, { s, rot: 0.35, sink: 0.4, wide: 4 }), w = D.one('windmill_sails', x, z, { s, y: m.position.y }); w.position.set(m.position.x + Math.sin(0.35) * 1.95 * s, m.position.y + 6.35 * s, m.position.z + Math.cos(0.35) * 1.95 * s); w.rotation.set(0, 0.35, 0, 'YXZ'); st.updaters.push((dt) => { w.rotation.z += dt * 0.5; }); }
          D.many('arch', [[-36, -100, 3.4, 0.2], [-27, -101, 2.6, 0.5], [-56, -90, 2.8, -0.3]], { sink: 0.6 }); D.many('birch', D.sized(D.about(15, 9, 26, 3.2, (x, z, y) => y > 0, { back: true, open: 8 }), 1.0, 1.5)); D.many('birch', D.sized(D.about(46, 26, 74, 3.4, (x, z, y) => y > 0.4, { back: true, open: 7 }), 1.2, 2.2), { lod: 2 });
          D.many('rock', D.sized(D.about(16, 1.2, 22, 1.4), 0.5, 1.3)); D.many('rock', D.along(line, 1.5, 1.45, 0.45).filter(([, z]) => z > -30).map(([x, z]) => [x, z, rng.range(0.16, 0.5)]), { sink: 0.18, lod: 2 }); for (const [x, z] of D.inside(3, 1.5, (x, z, y) => y > -0.2)) D.one('rock', x, z, { s: 0.7, rot: rng.next() * 6, block: 0.6, lod: 1 }); D.many('dandelion', D.sized(D.about(40, 0.1, 12, 0.6, (x, z, y) => y > -0.1, { front: true }), 0.8, 1.4), { cast: false }); D.many('dandelion', D.sized(D.inside(6, 0.8, (x, z, y) => y > -0.1), 0.7, 1.1), { cast: false });
          D.grass(12500, { colors: [0x84ab52, 0x98ba58, 0xafc664], tip: 0xe8eb9e, height: 0.46, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > -0.2 }); st.addFlowers(620, { rect: [-W2 - 12, -D2 - 20, F.w + 28, F.d + 28], colors: [0xffffff, 0xffe690, 0xfff6d8] });
        },
      };
    },
  },
  liujin: {
    name: '流金谷', says: '一层层的水，偶有落石', turns: '山石松了', folk: ['pugui', 'shishi', 'hewa', 'zhiyuan', 'cixie', 'paoni', 'liaowei'], native: ['stone', 'water'], weather: 'rocks', props: ['ginkgo', 'maplebush', 'karst', 'pavilion', 'amber', 'rock'],
    make(rng) {
      const P = [[rng.range(-2, 2), rng.range(-1.5, 1.5), rng.range(3.0, 3.5)], [rng.range(-9, -6.5), rng.range(-4.5, 4.5), rng.range(1.8, 2.4)], [rng.range(6.5, 9), rng.range(-4.5, 4.5), rng.range(1.8, 2.4)]]; P.push([P[0][0] + rng.range(2.6, 4), P[0][1] > 0 ? -5 : 5, 2.0]);
      // steps of the same water, up the slope behind: each lies in the lip of the one above
      const far = Array.from({ length: 13 }, (_, i) => { const row = i % 4; return [-W2 - 4 + (i % 13) * 2.1 + rng.range(-1, 1), -D2 - 4.2 - row * 3.4 - rng.range(0, 1.2), rng.range(2.3, 3.5), 0.45 + row * 0.62]; });
      const rim = (d, r) => Math.exp(-(((d - r) / 0.36) ** 2)), pool = (c, x, z) => { let h = 0, w = 0, e = 0; for (const [px, pz, r] of P) { const d = Math.hypot(x - px, z - pz) + c.noise.n2(x * 0.5, z * 0.5) * 0.6; h = Math.min(h, -0.46 * (1 - ss(r - 0.8, r - 0.1, d))); e = Math.max(e, rim(d, r)); w = Math.max(w, 1 - ss(r + 0.2, r + 1.1, d)); } return [h, w, e]; };
      const step = (c, x, z) => { let h = 0, w = 0, lv = -1e9; for (const [px, pz, r, t] of far) { const d = Math.hypot(x - px, (z - pz) * 1.25) + c.noise.n2(x * 0.5, z * 0.5) * 0.7, k = 1 - ss(r, r + 0.6, d); if (k > 0) { const y = k * t + rim(d, r - 0.25) * 0.14 - 0.26 * (1 - ss(r - 0.9, r - 0.35, d)); if (y > h || (k > 0.98 && t > h)) { h = Math.max(h, y); if (d < r + 0.3) lv = Math.max(lv, t - 0.02); } w = Math.max(w, k); } } return [h, w, lv]; };
      return {
        theme: T('gilt'), wind: [0.15, 0.1],
        height: (x, z, c) => { const [h, , e] = pool(c, x, z), [u] = z < -D2 + 1 ? step(c, x, z) : [0]; return base(c, x, z, 0.14) * (h < 0 ? 0.3 : 1) + h + e * 0.12 + u + country(c, x, z, { roll: 3, up: 3, from: 16, peak: 26, start: 80 }); },
        splat: (x, z, y, ny, o, c) => { const [, w] = pool(c, x, z), [, u] = z < -D2 + 1 ? step(c, x, z) : [0, 0], k = Math.max(w, u); o[2] = k * 1.6; o[0] = 1 - k; o[1] = ss(0.78, 0.58, ny) * 1.8 * (1 - k * 0.7); o[3] = ss(0.62, 0.84, c.noise.n2(x * 0.1, z * 0.1) * 0.5 + 0.5) * (1 - k); },
        over: (x, z, y, st) => (P.some(([px, pz, r]) => Math.hypot(x - px, z - pz) < r + 0.7) ? 'rock' : st.grassAt(x, z) ? 'turf' : 'soil'),
        water: [{ level: -0.10, wet: 0.14, style: THEMES.gilt.water, rect: [-W2 - 8, -D2 - 3, F.w + 16, F.d + 12], res: 0.8 }, { level: (x, z, c) => step(c, x, z)[2], rect: [-W2 - 10, -D2 - 22, F.w + 20, 21], res: 0.5, style: THEMES.gilt.water }],
        decorate: (D, st) => {
          D.one('ginkgo', -W2 - 3.2, -D2 - 2.2, { s: 1.2, rot: 0.4, sink: 0.15, wide: 2.5 }); D.one('ginkgo', W2 + 3.4, -D2 - 2.6, { s: 1.15, rot: 4, sink: 0.15, wide: 2.5 }); D.one('ginkgo', W2 + 5, D2 - 1.5, { s: 1.0, rot: 2, sink: 0.15, wide: 2.5 }); D.one('pavilion', W2 - 1.5, -D2 - 17, { s: 1.4, rot: 0.2, wide: 4 }); D.one('pavilion', W2 + 15, 2, { s: 1.2, rot: 0.7, wide: 4 });
          D.many('karst', [[-22, -50, 1.5], [-9, -66, 1.8], [19, -56, 1.5], [30, -48, 1.9], [40, -30, 1.6], [48, -10, 1.9], [52, 12, 1.6], [-38, -46, 1.9], [6, -92, 2.4], [38, -78, 2.6], [66, -44, 2.5], [-30, -90, 2.4]].map(([x, z, s]) => [x + rng.range(-3, 3), z + rng.range(-3, 3), s]), { sink: 1.2 });
          D.many('maplebush', D.sized(D.about(30, 0.6, 16, 1.3), 0.7, 1.4)); D.many('maplebush', D.sized(D.about(30, 16, 44, 2.4, () => true, { back: true }), 1.2, 2.2), { lod: 2 }); D.many('rock', D.sized(D.about(16, 1.2, 22, 1.5), 0.6, 1.5)); D.many('amber', D.sized(D.about(10, 0.8, 14, 1.5, () => true, { back: true }), 0.8, 1.6)); for (const [x, z] of D.inside(3, 1.4, (x, z, y) => y > -0.03)) D.one('amber', x, z, { s: 0.75, rot: rng.next() * 6, block: 0.55 });
          const bare = (x, z) => P.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 0.75) || far.some(([a, b, r]) => Math.hypot(x - a, (z - b) * 1.25) < r + 0.7); D.grass(9000, { colors: [0xd4b06a, 0xe2be76, 0xeed08a], tip: 0xfff6d2, height: 0.36, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > -0.08 && !bare(x, z) }); st.addFlowers(150, { rect: [-W2 - 8, -D2 - 4, F.w + 16, F.d + 12], colors: [0xffd070, 0xfff0c0], where: (x, z, y, sl, lq) => sl < 0.45 && !lq && y > -0.05 && !bare(x, z) });
        },
      };
    },
  },
  minglei: {
    name: '鸣雷滩', says: '退潮的沙，雨，远雷', turns: '雷压下来了', folk: ['leimian', 'tingyou', 'yupeng', 'cixie', 'hewa', 'paoni', 'zhizhu'], native: ['volt', 'water'], weather: 'storm', props: ['sakura', 'reef', 'jetty', 'stack'],
    make(rng) {
      const o1 = rng.range(0, 40), pools = (c, x, z) => ss(0.06, 0.30, c.noise.fbm2(x * 0.105 + o1, z * 0.105 - o1, 2));
      return {
        theme: T('tide'), wind: [0.3, 0.35],
        height: (x, z, c) => { const r = Math.max(x - W2, 0), sea = ss(-D2 - 3, -D2 - 15, z) * 3.2, bank = Math.max(ss(W2 + 1.5, W2 + 7, x), ss(-W2 - 1.5, -W2 - 6, x)) * (1 - ss(-D2 - 1, -D2 - 7, z)); return base(c, x, z, 0.08) + 0.05 - pools(c, x, z) * 0.34 * (1 - bank) - sea + bank * (0.8 + c.noise.fbm2(x * 0.08, z * 0.08, 2) * 0.7) + ss(16, 60, r) * 4 * (1 - ss(-D2, -D2 - 20, z)) + N.vista(c, x, z, { start: 40, rise: 5, peak: 34 }) * ss(0, 30, r) * (1 - ss(-D2 + 4, -D2 - 16, z)); },
        splat: (x, z, y, ny, o, c) => { const g = ss(0.32, 0.7, y); o[0] = g; o[2] = (1 - g) * 1.2; o[3] = (1 - g) * ss(-0.05, -0.22, y) * 1.4; o[1] = ss(0.8, 0.6, ny) * 1.6; },
        over: (x, z, y, st) => (st.grassAt(x, z) ? 'turf' : 'sand'), water: [{ level: -0.12, wet: 0.5, style: THEMES.tide.water, rect: [-W2 - 130, -D2 - 230, F.w + 260, F.d + 250], res: 1.4 }],
        decorate: (D, st) => {
          D.one('sakura', -W2 - 3.4, -D2 - 3.4, { s: 1.25, rot: 0.3, sink: 0.15, wide: 3 }); D.one('sakura', W2 + 4, -D2 + 0.4, { s: 1.3, rot: 2.6, sink: 0.15, wide: 3 }); D.one('sakura', W2 + 5.5, D2 - 1, { s: 1.1, rot: 4.4, sink: 0.15, wide: 3 }); D.one('jetty', -5, -D2 - 11, { s: 1.5, rot: 0.12, y: -1.3 }); D.one('reef', -W2 + 1, -D2 - 4.5, { s: 1.9, rot: 0.7, sink: 0.3, wide: 2.5 }); D.one('reef', W2 - 2.5, -D2 - 4, { s: 1.7, rot: 2.2, sink: 0.3, wide: 2.5 });
          D.many('stack', [[-30, -78, 1.6], [14, -96, 2.6], [40, -72, 1.7], [70, -60, 2.4], [-62, -66, 1.9], [-14, -150, 2.6]].map(([x, z, s]) => [x + rng.range(-5, 5), z, s]), { y: -2.4, sink: 0 }); D.many('reef', D.sized(D.about(12, 1.6, 20, 3, (x, z, y) => y > -2.4, { back: true }), 0.7, 1.6)); for (const [x, z] of D.inside(3, 1.7)) D.one('reef', x, z, { s: 0.56, rot: rng.next() * 6, block: 0.85, sink: 0.1 });
          D.many('reef', D.sized(D.about(16, 0.8, 14, 1.2, (x, z, y) => y > -0.8), 0.16, 0.42), { lod: 2 }); D.grass(5600, { colors: [0x58989c, 0x6aaca8, 0x88c0b6], tip: 0xd0f0e6, height: 0.46, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > 0.38 }); st.addFlowers(300, { rect: [-W2 - 12, -D2 - 6, F.w + 28, F.d + 14], colors: [0xf4bcf4, 0xffe4fc, 0xd8c0ff], where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0.3 });
        },
      };
    },
  },
  xunyu: {
    name: '蕈雨林', says: '潮湿，会弹人的菇', turns: '草木疯长', folk: ['xunling', 'sunxiong', 'hewa', 'huanxi', 'zhizhu', 'yupeng', 'gutun'], native: ['flora', 'water'], weather: 'damp', props: ['shroom_teal', 'shroom_ember', 'shroom_small', 'rootarch', 'fern', 'lotus', 'shrine', 'rock', 'bouncer'],
    make(rng) {
      const s1 = rng.next() < 0.5 ? 1 : -1, pond = [rng.range(-2.5, 2.5), 4.4 * s1, 3.2, 2.0], pond2 = [rng.range(5, 8) * -s1, -4 * s1, 2.3, 1.7], dip = (c, x, z, p) => { const d = Math.hypot((x - p[0]) / p[2], (z - p[1]) / p[3]) + c.noise.n2(x * 0.4, z * 0.4) * 0.14; return 1 - ss(0.7, 1.05, d); };
      return {
        theme: T('mycel'), wind: [0.12, 0.08], fixtures: [[rng.range(-8, -5), rng.range(-4.5, 0) * s1], [rng.range(5, 8), rng.range(1, 4.5) * s1], [rng.range(-1.6, 1.6), rng.range(-4.5, -2) * s1]].map(([x, z]) => ({ kind: 'bouncer', x, z, look: 'bouncer', r: 1.15 })),
        height: (x, z, c) => base(c, x, z, 0.24) - Math.max(dip(c, x, z, pond), dip(c, x, z, pond2)) * 0.6 + country(c, x, z, { roll: 3.4, up: 3.2, from: 2, peak: 44, start: 54 }),
        splat: (x, z, y, ny, o, c) => { o[0] = 1; o[1] = ss(0.8, 0.58, ny) * 1.8; o[2] = ss(0.60, 0.80, c.noise.n2(x * 0.11, z * 0.11) * 0.5 + 0.5) * 0.7; o[3] = ss(-0.18, -0.34, y) * 1.6; },
        over: (x, z, y, st) => (st.grassAt(x, z) ? 'moss' : 'soil'), water: [{ level: -0.26, wet: 0.35, style: THEMES.mycel.water, rect: [-W2 - 6, -D2 - 6, F.w + 12, F.d + 14], res: 0.8 }],
        decorate: (D, st) => {
          D.one('shroom_teal', -W2 - 2.2, -D2 - 2.8, { s: 1.45, rot: 0.4, sink: 0.2, wide: 2 }); D.one('shroom_ember', -W2 + 6, -D2 - 6.5, { s: 1.3, rot: 1.4, sink: 0.2, wide: 2 }); D.one('shroom_ember', W2 + 2.4, -D2 - 1.6, { s: 1.5, rot: 2.4, sink: 0.2, wide: 2 }); D.one('shroom_teal', W2 - 5, -D2 - 11, { s: 1.5, rot: 2.4, sink: 0.2, wide: 2 }); D.one('shroom_ember', W2 + 5, D2 - 2, { s: 1.35, rot: 3.3, sink: 0.2, wide: 2 }); D.one('shroom_teal', W2 + 10, 0, { s: 1.9, rot: 1, sink: 0.3, wide: 3 }); D.one('shrine', W2 - 1, -D2 - 7.5, { s: 1.5, rot: -0.35, sink: 0.2, wide: 4 }); D.one('rootarch', -5, -D2 - 13, { s: 2.2, rot: 0.2, sink: 0.4, wide: 4 }); D.one('rootarch', W2 + 9, 6, { s: 1.6, rot: 1.4, sink: 0.4, wide: 4 });
          D.many('shroom_ember', D.sized(D.about(7, 12, 44, 5, () => true, { back: true, open: 6 }), 1.4, 2.6)); D.many('shroom_teal', D.sized(D.about(10, 14, 56, 5, () => true, { back: true, open: 6 }), 1.6, 3.4)); D.many('shroom_small', D.sized(D.about(24, 0.7, 14, 1.0), 0.8, 1.8)); D.many('fern', D.sized(D.about(56, 0.2, 14, 0.9, (x, z, y) => y > -0.1, { front: true }), 0.8, 1.6), { cast: false }); D.many('fern', D.sized(D.about(60, 14, 40, 1.6, () => true, { back: true }), 1.6, 3), { cast: false, lod: 2 }); D.many('rock', D.sized(D.about(14, 1, 18, 1.4), 0.6, 1.4));
          D.many('lotus', [[pond[0] - 1.1, pond[1] + 0.3, 0.8], [pond[0] + 1.2, pond[1] - 0.5, 0.65], [pond2[0], pond2[1], 0.7]], { cast: false, y: -0.25, sink: 0 }); for (const [x, z] of D.inside(2, 1.4, (x, z, y) => y > -0.1)) D.one('shroom_small', x, z, { s: 1.25, rot: rng.next() * 6, block: 0.5 });
          D.grass(9500, { colors: [0x70a252, 0x86b058, 0xa2c264], tip: 0xe4f0a0, height: 0.32, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > -0.2 }); st.addFlowers(330, { rect: [-W2 - 9, -D2 - 10, F.w + 20, F.d + 18], colors: [0xffffff, 0xb8c8ff, 0xffe8b0] });
        },
      };
    },
  },
  shuangjing: {
    name: '镜霜湖', says: '冰面，底下是深水', turns: '白毛风来了', folk: ['shuanghu', 'liue', 'xuetu', 'leimian', 'liwei', 'gutun', 'rongxi'], native: ['ice'], weather: 'cold', props: ['snowpine', 'brazier', 'icespire', 'winterberry', 'snowdrift', 'arch'],
    make(rng) {
      const bars = [[rng.range(-8.5, -6), rng.range(-4, 4), 2.1], [rng.range(6, 8.5), rng.range(-4, 4), 2.1], [rng.range(-2, 2), rng.range(-5, 5), 1.5]];
      return {
        theme: T('frost'), wind: [0.3, 0.15],
        height: (x, z, c) => { const n = c.noise.n2(x * 0.16, z * 0.16) * 1.2, e = Math.max(Math.abs(x) - W2 + 0.2, D2 * -1 - 9 - z, z - D2 + 0.1) + n, shore = ss(-0.6, 2.2, e); let bar = 0; for (const [a, b, q] of bars) bar = Math.max(bar, 1 - ss(q * 0.55, q, Math.hypot(x - a, z - b) + n * 0.4)); return lerp(-3.4, 0.42 + c.noise.fbm2(x * 0.08, z * 0.08, 3) * 0.4, Math.max(shore, bar)) + country(c, x, z, { roll: 3, up: 2.4, from: 12, peak: 88, start: 52, f: 0.010 }); },
        splat: (x, z, y, ny, o) => { o[0] = 1; o[1] = ss(0.80, 0.52, ny) * 2.2; o[3] = ss(0.05, -0.4, y) * 1.4; o[2] = 0; },
        over: () => 'snow', water: [{ level: 0.06, frozen: true, film: 0.02, wet: 0.2, style: THEMES.frost.water, rect: [-W2 - 8, -D2 - 18, F.w + 16, F.d + 26] }],
        decorate: (D, st) => {
          D.one('brazier', -W2 - 2.4, -D2 - 2.4, { s: 1.15, rot: 0.4, wide: 2.4 }); D.one('arch', -W2 - 5, -D2 - 6, { s: 1.4, rot: 0.6, sink: 0.3, wide: 3 }); D.one('arch', W2 + 9, 3, { s: 1.5, rot: 1.5, sink: 0.3, wide: 3 }); D.one('icespire', W2 + 2.4, D2 - 1.5, { s: 1.15, rot: 1, wide: 2 }); D.one('icespire', W2 + 2, -D2 - 3, { s: 1.5, rot: 3, wide: 2 }); D.one('icespire', -5, -D2 - 11.5, { s: 1.3, rot: 5, wide: 2 });
          D.many('snowpine', D.sized(D.about(20, 4, 20, 2.8, (x, z, y) => y > 0.3, { back: true, open: 9 }), 1.1, 1.9), { sink: 0.2 }); D.many('snowpine', D.sized(D.about(50, 20, 62, 3.2, (x, z, y) => y > 0.3, { back: true, open: 9 }), 1.3, 2.6), { sink: 0.2, lod: 2 }); D.many('snowpine', [[-W2 - 5, D2 - 5, 1.2], [-W2 - 8, 1, 1.5]], { sink: 0.2 }); D.many('winterberry', D.sized(D.about(18, 0.6, 11, 1.2, (x, z, y) => y > 0.1), 0.8, 1.4)); D.many('snowdrift', D.sized(D.about(26, 0.5, 18, 1.6, (x, z, y) => y > 0.1), 0.9, 1.9), { cast: false }); D.many('icespire', D.sized(D.about(12, 0.9, 20, 1.3, (x, z, y) => y > 0.1), 0.22, 0.55));
          for (const [a, b] of bars.slice(0, 2)) D.one('winterberry', a + 0.3, b - 0.2, { s: 0.7, rot: rng.next() * 6 });
        },
      };
    },
  },
  rongxin: {
    name: '熔心崖', says: '黑石，熔岩，温泉', turns: '火山醒了', folk: ['rongxi', 'liaowei', 'tuanjia', 'liwei', 'huanxi', 'gutun', 'pugui'], native: ['fire', 'stone'], weather: 'cinders', props: ['basalt', 'ruby', 'bones', 'fireplant'],
    make(rng) {
      const line = course(rng, { x: rng.range(-1, 1), sway: 2.4, from: 40 }), fords = [rng.range(-5.5, -2.5), rng.range(2.5, 5.5)], spa = [rng.range(-8.8, -7), rng.range(2.6, 4.2) * (rng.next() < 0.5 ? 1 : -1), 2.1], ford = (z) => (Math.abs(z) < D2 + 1 ? Math.max(...fords.map((f) => 1 - ss(0.8, 1.6, Math.abs(z - f)))) : 0), hot = (c, x, z) => 1 - ss(spa[2] - 0.7, spa[2] + 0.1, Math.hypot(x - spa[0], z - spa[1]) + c.noise.n2(x * 0.5, z * 0.5) * 0.5), hill = [4, -128];
      return {
        theme: T('ember', { battle: MUSIC.surge }), wind: [0.2, 0.1],
        height: (x, z, c) => { const r = rise(x, z), s = hot(c, x, z), y = lerp(base(c, x, z, 0.12), -0.27, s) - N.channel(line, x, z, 0.8, 1.1) * 0.9 * (1 - ford(z) * 0.96) * ss(-D2 - 42, -D2 - 34, z) + Math.exp(-(((Math.hypot(x - spa[0], z - spa[1]) - spa[2] - 0.2) / 0.4) ** 2)) * 0.12; return y + (ss(3, 16, r) * (1 + Math.floor(c.noise.n2(x * 0.06, z * 0.06) * 3 + 1.5) * 0.9) + country(c, x, z, { roll: 2, up: 1, from: 14, peak: 20, start: 80 })) * (1 - N.channel(line, x, z, 1.6, 5)) + N.bump(x, z, hill[0], hill[1], 74) * 74 - N.bump(x, z, hill[0], hill[1], 13) * 16; },
        splat: (x, z, y, ny, o, c) => { const s = 1 - ss(spa[2] + 0.1, spa[2] + 1.0, Math.hypot(x - spa[0], z - spa[1])); o[0] = 1 - s; o[1] = ss(0.85, 0.6, ny) * 2; o[2] = s * 1.6 + ss(0.66, 0.86, c.noise.n2(x * 0.1, z * 0.1) * 0.5 + 0.5) * 0.5; o[3] = N.channel(line, x, z, 0.8, 1.0) * 0.9 * (1 - ford(z)) + N.bump(x, z, hill[0], hill[1], 15) * 3 + (z < -60 ? ss(0.78, 0.9, 1 - Math.abs(c.noise.n2(Math.atan2(x - hill[0], z - hill[1]) * 3.2, 4.4)) * 2) * N.bump(x, z, hill[0], hill[1], 46) * 2.4 : 0); },
        over: () => 'rock', water: [{ kind: 'lava', level: -0.32, wet: 0.24, style: THEMES.ember.water, rect: [-W2 - 14, -D2 - 44, F.w + 28, F.d + 64], res: 0.8, flow: (x, z, o) => { const p = N.pdist(line, x, z); if (p.d < 4) { o[0] = p.dx; o[1] = p.dz; } } }, { level: (x, z) => (Math.hypot(x - spa[0], z - spa[1]) < spa[2] + 0.6 ? -0.05 : -1e9), rect: [spa[0] - 4, spa[1] - 4, 8, 8], res: 0.5, style: { shallow: 0xb4f0e4, deep: 0x54b4b8, foam: 0xffffff, spark: 0xffffff, depthRange: 0.5, foamWidth: 0.14, mirror: 0.2 } }],
        decorate: (D, st) => {
          D.one('basalt', -W2 - 3, -D2 - 3.2, { s: 1.5, rot: 0.3, sink: 0.2, wide: 4 }); D.one('basalt', W2 + 3.2, -D2 - 1, { s: 1.6, rot: 1.6, sink: 0.2, wide: 4 }); D.one('basalt', W2 + 6, D2 - 2, { s: 1.4, rot: 2.6, sink: 0.2, wide: 4 }); D.one('bones', -W2 + 3, -D2 - 11, { s: 2.1, rot: 0.25, sink: 0.4, wide: 6 }); D.one('bones', W2 + 14, 0, { s: 1.8, rot: 1.7, sink: 0.3, wide: 6 });
          D.many('basalt', D.sized(D.about(12, 9, 44, 5, () => true, { back: true, open: 9 }), 1.4, 3.0)); D.many('ruby', D.sized(D.about(16, 0.7, 15, 1.4), 0.7, 1.4)); D.many('fireplant', D.sized(D.about(36, 0.3, 14, 0.9), 0.7, 1.4), { cast: false }); D.many('basalt', D.sized(D.about(16, 0.9, 16, 1.4), 0.18, 0.42), { lod: 2 }); for (const [x, z] of D.inside(3, 1.4, (x, z, y) => y > -0.12)) D.one('ruby', x, z, { s: 0.6, rot: rng.next() * 6, block: 0.5 });
          st.plume = [hill[0], 60, hill[1]];
        },
      };
    },
  },
  tianque: {
    name: '天阙', says: '云上的断台，四面是空的', turns: '天变个不停', folk: ['wuhe', 'xueshe', 'purong', 'shishi', 'tingyou', 'yupeng', 'shuanghu'], native: ['wind', 'volt'], weather: 'heaven', props: ['skyarch', 'skycolumn', 'islet', 'birch', 'rock'],
    make(rng) {
      const main = [[-9.4, 0, 6.6], [-5, 0, 7.4], [1, 0, 7.8], [6.8, 0, 7.0]], up = [[3, -23, 6.5], [-6, -25, 4]], east = [[27, 0, 7]], far = (x, z) => Math.min(...main.map(([a, b, r]) => Math.hypot(x - a, z - b) - r)), green = (n, x, z) => clamp(ss(-1.7, -0.5, far(x, z) + n.n2(x * 0.3, z * 0.3) * 1.4) + ss(0.45, 0.7, n.n2(x * 0.12 + 5, z * 0.12)) * 0.9, 0, 1);
      return {
        theme: T('sky', { battle: MUSIC.ascend }), wind: [0.35, 0.2], open: true, ground: false, groundMesh: false, floor: -16, killY: -16, over: (x, z, y, st) => (st.grassAt(x, z) ? 'turf' : 'rock'),
        islands: [N.isle(main, 0, { wob: 0.9, amp: 0.08, dome: 0.10, depth: 9, skirt: 4 }), N.isle(up, 2.4, { wob: 1.4, amp: 0.4, depth: 9, skirt: 4 }), N.isle(east, 2.2, { wob: 1.4, amp: 0.4, depth: 9, skirt: 4 })], height: () => -60,
        splat: (x, z, y, ny, o, c) => { const k = y > 1.4 ? 1 : green(c.noise, x, z); o[0] = k; o[3] = (1 - k) * 1.3; o[1] = 0; o[2] = 0; },
        decorate: (D, st) => {
          D.one('skyarch', 3, -21.5, { s: 1.6, rot: 0.05, wide: 3 }); D.one('skycolumn', -6, -24.5, { s: 1.2, rot: 1, wide: 2 }); D.one('skycolumn', -10.4, -4.6, { s: 0.85, rot: 0.6, block: 0.8 }); D.one('skycolumn', 10.6, 3.6, { s: 0.85, rot: 3.4, block: 0.8 }); D.one('skyarch', 28, 0, { s: 1.4, rot: 1.55, wide: 3 });
          D.many('islet', [[-32, -46, 1.5], [22, -62, 2.4], [42, -40, 1.7], [66, -18, 2.2], [54, 20, 1.5], [-60, -34, 1.9], [-10, -104, 3.8], [84, -84, 3.4]].map(([x, z, s]) => [x + rng.range(-4, 4), z + rng.range(-4, 4), s]), { y: 0, sink: 0, lod: 0 }); D.many('birch', [[7.5, -25, 1.1], [-3, -27, 1.0], [30, -3, 1.1]]);
          D.grass(3800, { colors: [0x7cac58, 0x90ba60, 0xa8c86c], tip: 0xe8eea4, height: 0.34, where: (x, z, y, sl) => y > -20 && sl < 0.7 && (y > 1.4 || green(st.noise, x, z) > 0.55) }); st.addFlowers(260, { rect: [-W2 - 2, -D2 - 2, F.w + 4, F.d + 4], colors: [0xffffff, 0xfff0b8, 0xd8e4ff], where: (x, z, y, sl) => y > -20 && sl < 0.5 && green(st.noise, x, z) > 0.4 });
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
  const L = LANDS[key], m = L.make(new N.RNG(seed * 101 + 17)); return { key, name: L.name, weather: L.weather, native: L.native, folk: L.folk, size: [F.w + 2, F.d + 2], seed: seed % 9973 + 1, meshRes: 0.6, vista: 230, maxWade: 0.8, maxSlope: 0.9, fixtures: [], ...m, decorate: (st) => { for (let z = -D2 + 1; z < D2; z += 1.4) st.keep(-W2 - 1.7, z, 1.1); m.decorate(new Dresser(st, seed), st); } };   // (the strip beside one's own half is kept clear: that is where one lies who sits it out)
}
