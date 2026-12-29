// Lands — the slabs a run goes across. Each is a way of making one: out of a seed comes a stage definition (the engine's: ground, liquids, what grows there), a weather (sky.js), and who
// lives there and what the place has made of them. No two of a kind are the same: where the brook bends, where the pools lie and who is at home is the seed's to say.
import * as N from 'ningine';
import * as A from '@ningine/assets';
import { BALANCE as B } from './balance.js';
const { smoothstep: ss, lerp, bump, channel, pdist, playRect } = N, { THEMES } = A, SIZE = B.field.size, H = SIZE / 2;

/** they all hang in the same air: a pale sky, and a sea of cloud a long way down */
const air = (T, more = {}) => ({ ...T, atm: { ...T.atm, fogParams: [80, 380, -30, 0.012], ...more.atm }, sky: { zenith: 0x86a2f2, horizon: 0xe9e6fb, cloud: 0xffffff, cloudShade: 0xc6c4f0, cover: 0.34, ...more.sky }, cloudSea: { y: -15, deep: 13, cover: 0.5, color: 0xf7f2fc, shade: 0xaeb2ea, ...more.sea }, post: { ...T.post, bloom: 0.55, vignette: 0.12, ...more.post }, grass: { ...T.grass, ...more.grass }, water: { ...T.water, ...more.water }, tex: more.tex || T.tex });
/** a line across the slab from one side to the other, bending as the seed has it: [[x, z], …] */
const across = (rng, sway = 2.4, at = 0) => { const p = []; let z = at + rng.range(-1, 1); for (let x = -H - 3; x <= H + 3.1; x += (SIZE + 6) / 6) { z = N.clamp(z + rng.range(-sway, sway), at - 2.8, at + 2.8); p.push([x, z]); } return N.smoothPts(p, 3).map(([x, q]) => [x, q]); };
const spots = (rng, n, r0, r1, ok = () => true, apart = 1) => { const out = []; for (let k = 0; k < 200 && out.length < n; k++) { const r = rng.range(r0, r1), x = rng.range(-H + 1, H - 1), z = rng.range(-H + 1, H - 1); if (ok(x, z, r) && out.every(([a, b, q]) => Math.hypot(a - x, b - z) > (r + q) * apart)) out.push([x, z, r]); } return out; };
const back = (x, z) => z < -H + 2.2 || Math.abs(x) > H - 1.6;   // (large things stand at the back and along the sides: nothing hides the ground)

const MAKE = {
  /** 溪甸 — a meadow with a brook across it, shallow at a ford or two */
  meadow(rng) {
    const T = air(THEMES.meadow), line = across(rng), fords = [rng.range(-7, -3), rng.range(3, 7)], hill = [rng.sign() * rng.range(5, 8), rng.sign() * rng.range(5.5, 8)], WL = -0.06;
    return { name: '溪甸', theme: T, sky: { bolt: 'wild' }, slab: { colors: { turf: 0x74b450, loam: 0x6b4a38, clay: 0xa67d54, rock: 0x8d88a0 } },
      height(x, z, c) { const n = c.noise; let h = 0.42 + n.fbm2(x * 0.08, z * 0.08, 3) * 0.55 + bump(x, z, hill[0], hill[1], 5) * 1.3; const k = channel(line, x, z, 1.05, 1.7); h = lerp(h, -0.82, k); for (const f of fords) h = Math.max(h, lerp(-9, -0.42, ss(2.1, 1.2, Math.abs(x - f)) * k > 0.4 ? 1 : 0)); return h; },
      splat(x, z, y, ny, o, c) { const rock = ss(0.84, 0.68, ny), sand = ss(WL + 0.36, WL - 0.02, y), bare = ss(0.32, 0.62, c.noise.n2(x * 0.16 + 20, z * 0.16)) * 0.85; o[0] = 1 - rock; o[1] = rock * 1.4; o[2] = bare * (1 - rock) * (1 - sand); o[3] = sand * 1.7; },
      water: [{ level: WL, flow: (x, z, o) => { const p = pdist(line, x, z); o[0] = p.dx; o[1] = p.dz; }, style: T.water, flowSpeed: 1.4 }],
      decorate(S, c) {
        const n = c.noise; S.addTrees('broadleaf', 2, { rect: playRect(S, 1.4), minDist: 7, scale: [0.72, 0.95], where: (x, z, y, sl, lq) => back(x, z) && sl < 0.5 && !lq && y > 0.2 });
        S.addRocks(7, { where: (x, z, y, sl, lq) => pdist(line, x, z).d < 2.8 && pdist(line, x, z).d > 0.9 && sl < 1.4, scale: [0.3, 0.75], minDist: 2.4, rect: playRect(S, 1) }); S.addTrees('bush', 5, { rect: playRect(S, 0.8), minDist: 3, scale: [0.5, 0.75], where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0.1 && (back(x, z) || n.n2(x, z) > 0.3) });
        S.addGrass(4300, { rect: playRect(S, 0.1), colors: T.grass.colors, tip: T.grass.tip, height: 0.44, where: (x, z, y, sl, lq) => sl < 1 && !lq && y > WL + 0.16 }); S.addFlowers(230, { rect: playRect(S, 0.4), size: 1.15, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0.1 && n.n2(x * 0.2, z * 0.2 + 7) > 0.02 });
      },
      folk: [['lotus', 3], ['bamboo', 2], ['cloth', 2], ['straw', 2], ['stove', 1], ['kite', 1], ['tile', 1], ['teapot', 1]] };
  },
  /** 雨泽 — one shallow pool after another, and it rains */
  marsh(rng) {
    const T = air(THEMES.marsh, { atm: { sunDir: [0.34, 0.8, 0.4], sun: 0xe8ecff, sky: 0xaab8ea, ground: 0x5c7282, shadow: 0x6d7cc0, fog: 0xc3cbee, fog2: 0xdcdcf4 }, sky: { zenith: 0x6f86cc, horizon: 0xcfd4f0, cloud: 0xe8eaf8, cloudShade: 0x98a2d4, cover: 0.62 }, sea: { color: 0xe4e6f6, shade: 0x8e9ad6 }, water: { deep: 0x2f679c, shallow: 0x74b9cf } }), P = spots(rng, 7, 1.5, 2.9, () => true, 0.82), WL = 0;
    return { name: '雨泽', theme: T, sky: { rain: true, bolt: 'wild' }, slab: { colors: { turf: 0x3f8f72, loam: 0x4f4038, clay: 0x7f6c58, rock: 0x6e7290 } },
      height(x, z, c) { const n = c.noise, w = n.n2(x * 0.3, z * 0.3) * 0.35; let h = 0.3 + n.fbm2(x * 0.09, z * 0.09, 3) * 0.34; for (const [a, b, r] of P) h = lerp(h, -0.5, ss(r + 0.9, r - 0.7, Math.hypot(x - a, z - b) + w)); return h; },
      splat(x, z, y, ny, o, c) { const mud = ss(WL + 0.24, WL - 0.02, y), bare = ss(0.24, 0.6, c.noise.n2(x * 0.17 + 4, z * 0.17)); o[0] = 1; o[1] = 0; o[2] = Math.max(mud * 1.5, bare * 0.7); o[3] = ss(-0.1, -0.35, y) * 1.4; }, water: [{ level: WL, style: T.water }],
      decorate(S, c) {
        const n = c.noise; S.addTrees('blossom', 1, { rect: playRect(S, 1.6), scale: [0.85, 1], where: (x, z, y, sl, lq) => back(x, z) && !lq }); S.addTrees('dead', 1, { rect: playRect(S, 1.6), scale: [0.8, 1], where: (x, z, y, sl, lq) => back(x, z) && !lq }); S.addRocks(5, { rect: playRect(S, 1), minDist: 3, scale: [0.3, 0.7], where: () => true });
        S.addGrass(4200, { rect: playRect(S, 0.1), colors: T.grass.colors, tip: T.grass.tip, height: 0.52, where: (x, z, y, sl, lq) => !lq && y > WL + 0.06 }); S.addGrass(420, { rect: playRect(S, 0.3), colors: [0x5c8f58, 0x86a35c, 0xb3ad6a], tip: 0xe6d9a0, height: 1.25, size: 1.1, where: (x, z, y, sl, lq) => lq && lq.depth < 0.3 && n.n2(x * 0.4, z * 0.4) > 0.05 });
        const lily = rng.int(4, 7), g = A.lilyGeo(3), mat = N.toon(S.atm, { vertexColors: true, rim: 0.15 }), at = spots(rng, lily, 0.3, 0.5, (x, z) => { const l = S.liquidAt(x, z); return l && l.depth > 0.3; }); if (at.length) S.root.add(N.instanced(g, mat, at.map(([x, z, r]) => ({ x, z, y: WL + 0.03, s: r * 1.6, rot: x * 3 })), { cast: false }));
      },
      folk: [['parasol', 3], ['beads', 3], ['lotus', 3, 'water'], ['teapot', 2], ['gourd', 1], ['drum', 1, 'water'], ['magnet', 1]] };
  },
  /** 霜湖 — a lake frozen over from shore to shore, deep under the ice; and the cold */
  tarn(rng) {
    const T = air(THEMES.frost, { sea: { shade: 0xa4bcee } }), cx = rng.range(-1.5, 1.5), cz = rng.range(-1, 1), a = rng.range(6.6, 8), b = rng.range(4.4, 5.6), LV = 0, lake = (x, z, c) => ss(1.06, 0.9, Math.hypot((x - cx) / a, (z - cz) / b) + c.noise.n2(x * 0.22, z * 0.22) * 0.13);
    return { name: '霜湖', theme: T, sky: { cold: true }, slab: { colors: { turf: 0xeaf2fc, loam: 0xb9c6de, clay: 0x7e8aa6, rock: 0x6c7896 } },
      height(x, z, c) { const n = c.noise, m = lake(x, z, c); let h = 0.42 + n.fbm2(x * 0.09, z * 0.09, 3) * 0.5; h = lerp(h, LV - 0.05, m) - 1.9 * ss(0.72, 1, m); return h; },
      splat(x, z, y, ny, o, c) { const rock = ss(0.86, 0.66, ny), ice = lake(x, z, c), bare = ss(0.3, 0.62, c.noise.n2(x * 0.2 + 4, z * 0.2)) * 0.6; o[0] = (1 - rock) * (1 - ice); o[1] = rock * 1.4; o[2] = bare * (1 - rock) * (1 - ice); o[3] = ice * 1.6; }, water: [{ level: (x, z, c) => (lake(x, z, c) > 0.02 ? LV : -1e9), style: T.water, frozen: true }],
      decorate(S, c) {
        const dry = (x, z) => lake(x, z, c) < 0.02; S.addTrees('pine', 4, { rect: playRect(S, 1.2), minDist: 3, opt: { leaf: [0x54869a, 0x94bfd0, 0xeef8ff] }, scale: [0.62, 0.92], where: (x, z, y, sl) => back(x, z) && dry(x, z) && sl < 0.6, rimColor: 0xffffff }); S.addRocks(6, { rect: playRect(S, 0.8), minDist: 2.6, scale: [0.35, 0.8], colors: [0x7a88a8, 0xf0f6ff], where: (x, z) => dry(x, z) });
        S.addCrystals(3, { rect: playRect(S, 1), colors: [0x6ac0f0, 0xf0fcff], emissive: 0x4aa0e0, scale: [0.4, 0.7], where: (x, z) => back(x, z) && dry(x, z) }); S.addGrass(700, { rect: playRect(S, 0.2), colors: T.grass.colors, tip: T.grass.tip, height: 0.4, where: (x, z, y, sl) => dry(x, z) && sl < 0.6 && c.noise.n2(x * 0.25 + 4, z * 0.25) > 0.1 });
      },
      folk: [['snow', 4], ['porcelain', 3], ['tile', 1, 'ice'], ['drum', 1, 'ice'], ['cloth', 1, 'ice'], ['bamboo', 1], ['stove', 1]] };
  },
  /** 熔隙 — dark rock with a crack of melt across it, and a few places where it can be crossed */
  rift(rng) {
    const T = air(THEMES.ember, { atm: { sunDir: [0.4, 0.72, 0.42], sun: 0xffe6cc, sky: 0xd8b4c4, ground: 0x8a5a50, shadow: 0x8a6494, fog: 0xe8cfe0, fog2: 0xffdcc8 }, sky: { zenith: 0x9d8fd8, horizon: 0xf8dfe0, cloud: 0xfff2ee, cloudShade: 0xd0aecb, cover: 0.42 }, sea: { color: 0xfbe9ec, shade: 0xb99ad0 } }), line = across(rng, 2), over = [rng.range(-8, -4.5), rng.range(-1.6, 1.6), rng.range(4.5, 8)], LV = -0.3;
    return { name: '熔隙', theme: T, sky: { ember: true }, slab: { beds: [0.18, 0.7, 1.7], colors: { turf: 0x5c5060, loam: 0x4a3c48, clay: 0x5e4c56, rock: 0x4c4656 } },
      height(x, z, c) { const n = c.noise; let h = 0.4 + n.fbm2(x * 0.1, z * 0.1, 3) * 0.55 + Math.max(0, n.n2(x * 0.17 + 5, z * 0.17) - 0.35) * 1.6; const k = channel(line, x, z, 0.75, 1.15); let d = lerp(h, -1.15, k); for (const o of over) { const q = ss(1.75, 1.05, Math.abs(x - o)); d = lerp(d, Math.max(d, 0.02 + n.n2(x, z) * 0.06), q); } return d; },
      splat(x, z, y, ny, o, c) { const rock = ss(0.9, 0.7, ny), hot = ss(LV + 0.35, LV, y); o[0] = 1 - hot; o[1] = rock * 1.4 + 0.25; o[2] = ss(0.2, 0.6, c.noise.n2(x * 0.18, z * 0.18 + 5)) * (1 - hot); o[3] = hot * 1.6; }, water: [{ level: LV, kind: 'lava', flow: (x, z, o) => { const p = pdist(line, x, z); o[0] = p.dx; o[1] = p.dz; }, style: T.water, flowSpeed: 0.4 }],
      decorate(S) { S.addRocks(9, { rect: playRect(S, 0.8), minDist: 2.6, scale: [0.4, 1.15], colors: [0x4a424e, 0xb8a8ac], moss: null, where: (x, z, y) => back(x, z) && y > LV + 0.2 }); S.addCrystals(3, { rect: playRect(S, 1), colors: [0xb03018, 0xffb060], emissive: 0xd05020, scale: [0.35, 0.6], where: (x, z, y) => pdist(line, x, z).d < 3.4 && y > LV + 0.3 }); S.addTrees('dead', 1, { rect: playRect(S, 1.5), scale: [0.7, 0.9], where: (x, z, y) => back(x, z) && y > 0.2 }); S.addGrass(260, { rect: playRect(S, 0.3), colors: T.grass.colors, tip: T.grass.tip, height: 0.34, where: (x, z, y, sl) => y > LV + 0.4 && sl < 0.6 }); },
      folk: [['stove', 3], ['clay', 2], ['magnet', 2], ['cracker', 2], ['tile', 2, 'fire'], ['bonsai', 1], ['gourd', 1]] };
  },
  /** 风台 — three steps of turf with nothing at the edge, and a wind that comes in gusts */
  terrace(rng) {
    const T = air(THEMES.highland), up = rng.sign(), e1 = rng.range(-3.6, -2.4), e2 = rng.range(2.6, 3.8), ramps = [[e1, rng.range(-7, -3)], [e1, rng.range(3, 7)], [e2, rng.range(-6, -2)], [e2, rng.range(2, 6.5)]];
    const level = (x, z, c) => { const q = x * up + c.noise.n2(x * 0.2, z * 0.2) * 0.5, step = (e) => { let w = 0.32; for (const [a, b] of ramps) if (a === e) w = Math.max(w, 2.3 * ss(2.3, 1.2, Math.abs(z - b))); return ss(e + w, e - w, q); }; return 1.35 * step(e1) + 1.35 * step(e2); };
    return { name: '风台', theme: T, sky: { gust: true }, blows: up > 0 ? Math.PI / 2 : -Math.PI / 2, slab: { colors: { turf: 0xa4bc4c, loam: 0x86684a, clay: 0xb39468, rock: 0x9a92a0 } },
      height: (x, z, c) => 0.1 + level(x, z, c) + c.noise.fbm2(x * 0.1, z * 0.1, 3) * 0.22, splat(x, z, y, ny, o, c) { const rock = ss(0.88, 0.7, ny); o[0] = 1 - rock; o[1] = rock * 1.6; o[2] = ss(0.35, 0.65, c.noise.n2(x * 0.16 + 9, z * 0.16)) * (1 - rock) * 0.9; o[3] = 0; },
      decorate(S, c) { S.addRocks(8, { rect: playRect(S, 0.7), minDist: 2.4, scale: [0.3, 0.8], where: (x, z, y, sl) => sl < 1.6 && (back(x, z) || sl > 0.7) }); S.addGrass(4400, { rect: playRect(S, 0.05), colors: T.grass.colors, tip: T.grass.tip, height: 0.5, where: (x, z, y, sl) => sl < 0.9 }); S.addGrass(300, { rect: playRect(S, 0.2), colors: [0xd8c890, 0xeadfb0, 0xf6efd0], tip: 0xffffff, height: 1.05, where: (x, z, y, sl) => sl < 0.6 && c.noise.n2(x * 0.3 + 3, z * 0.3) > 0.2 }); S.addFlowers(110, { rect: playRect(S, 0.4), colors: [0xffffff, 0xffe27a], where: (x, z, y, sl) => sl < 0.4 }); },
      folk: [['bellows', 3], ['kite', 4], ['rattan', 2], ['drum', 2], ['ox', 1], ['cloth', 1, 'wind'], ['bamboo', 1]] };
  },
  /** 枯林 — dry grass, dead wood, and bales of hay left standing */
  grove(rng) {
    const T = air(THEMES.ruins, { atm: { sunDir: [0.55, 0.66, 0.4], sun: 0xffe2b4, sky: 0xe4d4ec, shadow: 0x8272b8, fog: 0xf0dce6, fog2: 0xffecd0 }, sky: { zenith: 0x8f9ae6, horizon: 0xf8e6e6, cloud: 0xfff6ee, cloudShade: 0xd4bad6 }, sea: { color: 0xfcf0ee, shade: 0xb8a8dc }, tex: [['grass', ['#b88a3c', '#d0a44c', '#e4c068', '#f4dc94']], THEMES.ruins.tex[1], THEMES.ruins.tex[2], THEMES.ruins.tex[2]] }), hay = spots(rng, 3, 1, 1.2, (x, z) => Math.abs(z) < 5.5 && Math.abs(x) < 8, 2);
    return { name: '枯林', theme: T, sky: { ember: 'wild', bolt: 'wild' }, things: hay.map(([x, z]) => ['hay', x, z]), slab: { colors: { turf: 0xd9b45c, loam: 0x7d5a3c, clay: 0xb08a5c, rock: 0x94806f } },
      height: (x, z, c) => 0.4 + c.noise.fbm2(x * 0.08, z * 0.08, 3) * 0.75 - channel([[-13, 1], [-4, -1], [5, 1.5], [13, -0.5]], x, z, 0.3, 1.6) * 0.4, splat(x, z, y, ny, o, c) { const rock = ss(0.84, 0.66, ny); o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = ss(0.2, 0.55, c.noise.n2(x * 0.15 + 2, z * 0.15)) * (1 - rock); o[3] = 0; },
      decorate(S, c) { S.addTrees('dead', 4, { rect: playRect(S, 1.3), minDist: 3.4, scale: [0.85, 1.25], where: (x, z, y, sl) => back(x, z) && sl < 0.6 }); S.addRocks(5, { rect: playRect(S, 0.8), minDist: 3, scale: [0.3, 0.8], where: (x, z, y, sl) => sl < 1 }); S.addGrass(4600, { rect: playRect(S, 0.05), colors: [0xc89a44, 0xdcb458, 0xecca78], tip: 0xfff0b8, height: 0.5, where: (x, z, y, sl) => sl < 0.9 }); S.addTrees('bush', 5, { rect: playRect(S, 0.8), minDist: 3, scale: [0.45, 0.7], opt: { leaf: [0x9a4a20, 0xd07830, 0xf0b050] }, where: (x, z, y, sl) => sl < 0.6 && (back(x, z) || c.noise.n2(x, z) > 0.35) }); },
      folk: [['straw', 3], ['ox', 2], ['cracker', 2], ['rattan', 2], ['kite', 2], ['bamboo', 1], ['stove', 1]] };
  },
  /** 北冥 — shoals in deep water. The water rises */
  north(rng) {
    const T = air(THEMES.sky, { atm: { sun: 0xeef2ff, sky: 0xb4c4f4, shadow: 0x5f74c8 }, sky: { zenith: 0x5f7fd8, horizon: 0xd4dcf8, cover: 0.5 }, sea: { shade: 0x8ea0e4 }, water: { shallow: 0x6fd0d8, deep: 0x1f5fae, depthRange: 1.5, foamWidth: 0.3 } }), P = spots(rng, 9, 1.7, 2.9, () => true, 0.62), WL = 0;
    return { name: '北冥', big: 'kun', theme: T, sky: { bolt: 'wild' }, slab: { depth: 5.6, colors: { turf: 0x5fae66, loam: 0xb09a74, clay: 0xcdb98e, rock: 0x7d86a8 } },
      height(x, z, c) { const n = c.noise, w = n.n2(x * 0.25, z * 0.25) * 0.5; let k = 0; for (const [a, b, r] of P) k = Math.max(k, ss(r + 1.5, r - 0.6, Math.hypot(x - a, z - b) + w)); return lerp(-0.6 + n.n2(x * 0.2 + 3, z * 0.2) * 0.12, 0.42 + n.n2(x * 0.3, z * 0.3) * 0.14, k); },
      splat(x, z, y, ny, o) { const sand = ss(WL + 0.34, WL + 0.06, y); o[0] = 1; o[1] = ss(0.84, 0.66, ny); o[2] = sand * 1.7; o[3] = 0; }, water: [{ level: WL, style: T.water, rise: 1 }],
      decorate(S) { S.addTrees('pine', 2, { rect: playRect(S, 1.4), minDist: 6, scale: [0.7, 0.9], where: (x, z, y) => back(x, z) && y > 0.3 }); S.addRocks(9, { rect: playRect(S, 0.8), minDist: 2.6, scale: [0.35, 0.95], where: (x, z, y) => y < 0.35 }); S.addGrass(2600, { rect: playRect(S, 0.1), colors: T.grass.colors, tip: T.grass.tip, height: 0.44, where: (x, z, y) => y > 0.22 }); S.addFlowers(60, { rect: playRect(S, 0.5), where: (x, z, y) => y > 0.3 }); },
      folk: [['lotus', 3, 'water'], ['parasol', 2], ['beads', 2], ['teapot', 1]] };
  },
  /** 钟山 — half of it lies under snow, half of it is burnt; and which it is, is not up to the land */
  bell(rng) {
    const T = air(THEMES.frost, { atm: { sun: 0xfff0dc, sky: 0xdccff0, ground: 0xa08a90, shadow: 0x7c70b8, fog: 0xe6dcf2, fog2: 0xffe4d8 }, sky: { zenith: 0x7f86dc, horizon: 0xf4e2ec, cloudShade: 0xc4b2e0 }, sea: { color: 0xf6edf6, shade: 0xa89cdc }, tex: [THEMES.frost.tex[0], THEMES.ember.tex[1], THEMES.ember.tex[2], ['lava', ['#2a0c08', '#8a2408', '#ff7a1a', '#ffd060']]] }), k = rng.sign(), half = (x, z, c) => ss(-1.6, 1.6, x * k + c.noise.n2(x * 0.2, z * 0.2) * 2.4), pool = [-k * rng.range(4.5, 6), rng.range(-3, 3), rng.range(2.6, 3.4)], WL = 0;
    return { name: '钟山', big: 'candle', theme: { ...T, glow: [1, 0.42, 0.1, 0.8] }, sky: { seasons: true, bolt: 'wild' }, slab: { depth: 5.6, colors: { turf: 0xdfe6f4, loam: 0x6a5a6c, clay: 0x5c4e60, rock: 0x504a60 } },
      height: (x, z, c) => lerp(0.45 + c.noise.fbm2(x * 0.09, z * 0.09, 3) * 0.7, -0.62, ss(pool[2] + 0.8, pool[2] - 0.6, Math.hypot(x - pool[0], z - pool[1]) + c.noise.n2(x * 0.3, z * 0.3) * 0.5)), splat(x, z, y, ny, o, c) { const h = half(x, z, c), rock = ss(0.86, 0.66, ny); o[0] = (1 - h) * (1 - rock); o[1] = rock * 1.4 + h * 0.7; o[2] = h * ss(0.1, 0.5, c.noise.n2(x * 0.2, z * 0.2)) * 1.2; o[3] = h * ss(0.42, 0.62, c.noise.n2(x * 0.3 + 8, z * 0.3)) * 1.3; },
      water: [{ level: WL, style: T.water }], decorate(S, c) { S.addTrees('pine', 2, { rect: playRect(S, 1.3), minDist: 3, opt: { leaf: [0x54869a, 0x94bfd0, 0xeef8ff] }, scale: [0.6, 0.85], where: (x, z, y) => back(x, z) && y > 0.2 && half(x, z, c) < 0.3 }); S.addTrees('dead', 2, { rect: playRect(S, 1.3), minDist: 3, scale: [0.8, 1.1], where: (x, z, y) => back(x, z) && y > 0.2 && half(x, z, c) > 0.7 }); S.addRocks(8, { rect: playRect(S, 0.8), minDist: 2.6, scale: [0.4, 1], colors: [0x5a5266, 0xd0c8dc], moss: null, where: (x, z, y) => y > 0.1 }); },
      folk: [['snow', 2], ['stove', 2], ['porcelain', 1], ['clay', 1], ['drum', 1]] };
  },
};
export const LANDS = Object.keys(MAKE).filter((k) => !['north', 'bell'].includes(k)), BIG = { 5: 'north', 9: 'bell' };
/** what the weather of a land is, in the few signs that stand for it at the landing (icons) */
export const SIGNS = { meadow: ['water', 'flora'], marsh: ['water', 'volt'], tarn: ['ice'], rift: ['fire', 'stone'], terrace: ['wind'], grove: ['flora', 'fire'], north: ['water'], bell: ['fire', 'ice'] };
/** a land of that kind, out of a seed → {kind, seed, name, def: what a Stage is built from, sky, folk: [[kind, how often, nature]], things, blows, big} */
export function makeLand(kind, seed) {
  const rng = new N.RNG(seed), L = MAKE[kind](rng), { name, sky, folk, things = [], blows, big = null, slab, ...def } = L;
  return { kind, seed, name, sky, folk, things, blows, big, def: { id: kind, seed: (seed % 9973) + 1, size: [SIZE, SIZE], meshRes: 0.4, maxSlope: 0.95, killY: -40, slab: { depth: 5, ...slab }, ...def } };
}
/** the engine's Stage, with this library's ground and what grows on it */
export class Slab extends N.Stage { constructor(host, land) { super(host, land.def, { groundTexture: A.groundTex }); } }
Object.assign(Slab.prototype, A.dressing);
