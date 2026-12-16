// 10 · 晶窟 — a lightless hollow threaded with tunnels. Great crystals answer a blow, or a foreign element, with a pulse of their own.
// Teaches: environmental reaction chains — strike the right crystal at the right moment; shield-breaking by element.
import * as N from 'ningine';
import { ss, lerp, bump, pdist, w, THEMES, inPlay, mesa } from './common.js';
import { resonators } from './mech.js';
import { darkMire } from './region.js';
import * as P from '../props.js';
import * as M from '../models.js';
const T = THEMES.cavern, WL = -0.5;
const ledges = [[-9.4, -10.2], [9.6, 0.6], [-7.6, 13.4]];
const rooms = [[0, -25, 5.6], [-7, -11.5, 6.4], [7.5, -1.5, 6.6], [-5.5, 11.5, 6], [1.5, 24, 6.2]];
const tunnels = [[[0, -25], [-4, -18], [-7, -11.5]], [[-7, -11.5], [0, -7], [7.5, -1.5]], [[7.5, -1.5], [2, 6], [-5.5, 11.5]], [[-5.5, 11.5], [-3, 18], [1.5, 24]], [[0, -25], [8, -19], [10, -10], [7.5, -1.5]], [[-7, -11.5], [-12, 0], [-5.5, 11.5]], [[7.5, -1.5], [11, 9], [9, 18], [1.5, 24]]];
const tw = [2.6, 2.5, 2.5, 2.6, 1.9, 1.9, 1.9];
const roomD = (x, z) => { let d = 1e9; for (const [cx, cz, r] of rooms) d = Math.min(d, Math.hypot(x - cx, z - cz) - r); return d; };
const sd = (x, z, n) => { let d = 1e9; for (const [cx, cz, r] of rooms) d = Math.min(d, Math.hypot(x - cx, z - cz) - r); tunnels.forEach((t, i) => { d = Math.min(d, pdist(t, x, z).d - tw[i]); }); return d + n * 1.1; };

export default {
  id: 10, tier: 9, key: 'cavern', hpScale: 1.6, glyph: 'gem', medal: ['#b89cff', '#2a1c6c'], seed: 97, size: [32, 62], theme: T, maxWade: 0.95,
  height(x, z, c) {
    const n = c.noise, d = sd(x, z, n.n2(x * 0.16, z * 0.16)), wall = ss(-0.4, 2.2, d);
    let h = n.fbm2(x * 0.08, z * 0.08, 3) * 0.45 + 0.3 + bump(x, z, 1.5, 24, 6) * 0.9;
    for (const [lx, lz] of ledges) h += mesa(c, x, z, lx, lz, 1.9, 1.2, 0.4, 0.3) * 2.5;       // flat-topped rock ledges inside the chambers: high ground, and they split the flow
    h = lerp(h, -1.25, bump(x, z, 9.5, -3, 4.4));                                             // glowing pool
    h += wall * (4.6 + n.fbm2(x * 0.12, z * 0.12, 3) * 1.4) + ss(2, 14, d) * 5;
    const far = c.border(x, z); return h + ss(2, 60, far) * (20 + n.ridge2(x * 0.02, z * 0.02, 3) * 30);
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.88, 0.64, ny) + ss(2.5, 4.5, y), vein = ss(0.42, 0.62, c.noise.ridge2(x * 0.07, z * 0.07, 2)) * ss(0.6, 0.9, ny), dirt = ss(0.1, 0.5, c.noise.n2(x * 0.1, z * 0.1 + 5)) * 0.6;
    o[0] = (1 - rock) * (1 - dirt); o[1] = rock * 1.5; o[2] = dirt * (1 - rock); o[3] = vein * 1.3 * (1 - ss(3, 5, y));
  },
  water: [{ level: WL, style: T.water, rect: [3, -10, 14, 14] }],
  decorate(S, c) {
    const n = c.noise, g = S.game, inside = (x, z) => sd(x, z, n.n2(x * 0.16, z * 0.16));
    S.addGrass(3600, { colors: T.grass.colors, tip: T.grass.tip, height: 0.42, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y < 2 && inside(x, z) > -2.2 && n.n2(x * 0.15, z * 0.15) > -0.1 });
    S.addFlowers(220, { colors: [0x9af0ff, 0xc8a8ff, 0xff9af0], glow: 0.7, where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y < 2 && inside(x, z) > -1.8 });
    S.addCrystals(34, { rect: inPlay(S, 0), minDist: 3, colors: [0x5a3cff, 0xe0d0ff], emissive: 0x8a6aff, where: (x, z, y, sl) => { const d = inside(x, z); return d > -0.9 && d < 1.2 && y < 4 && (d > 0.1 || roomD(x, z) < -0.5); }, scale: [0.7, 1.7] });
    S.addCrystals(18, { seed: 9, rect: inPlay(S, 0), minDist: 4, colors: [0x1aa0c0, 0xc0fff8], emissive: 0x3ad8d8, where: (x, z, y, sl) => { const d = inside(x, z); return d > 1.5 && d < 6 && sl < 1.2; }, scale: [1, 2.4] });
    S.addRocks(24, { where: (x, z, y, sl) => { const d = inside(x, z); return d > -1.2 && d < 0.2 && sl < 1.6 && roomD(x, z) < -0.6; }, scale: [0.5, 1.3], colors: [0x4a4670, 0xb0a8e0] });
    const spikes = S._scatter(46, 3.2, (x, z, y, sl) => { const d = inside(x, z); return d > 2.2 && d < 9; }, [-22, -36, 44, 76]), sm = N.toon(S.atm, { vertexColors: true, rim: 0.5, rimColor: 0x9a8cff });
    for (let v = 0; v < 3; v++) { const it = spikes.filter((p, i) => i % 3 === v).map((p) => ({ x: p.x, y: p.y - 0.4, z: p.z, s: S.rng.range(0.7, 1.5), rot: S.rng.next() * 6.28 })); if (it.length) S.root.add(N.instanced(P.spikeGeo(v + 2, 4.5), sm, it)); }
    const sh = S._scatter(40, 2.4, (x, z, y, sl, lq) => { const d = inside(x, z); return !lq && d > -1.6 && d < -0.2 && sl < 0.6; }, inPlay(S, 0)), mm = N.toon(S.atm, { vertexColors: true, emissive: 0x6a4ab8, rim: 0.5, rimColor: 0xd0c0ff });
    for (let v = 0; v < 2; v++) { const it = sh.filter((p, i) => i % 2 === v).map((p) => ({ x: p.x, y: p.y, z: p.z, s: S.rng.range(0.4, 1), rot: S.rng.next() * 6.28 })); if (it.length) S.root.add(N.instanced(M.mushroomGeo(v + 5, 2.4, 1.4, v ? [0x2a6a9a, 0x7af0ff] : [0x5a3a9a, 0xff8ad8]), mm, it)); }
  },
  init(g) { resonators(g, [{ x: -11, z: -14, el: 'fire' }, { x: 2.5, z: -9.5, el: 'water' }, { x: 4, z: 2.5, el: 'volt' }, { x: -9.5, z: 9, el: 'ice' }, { x: 4.5, z: 20.5, el: 'flora' }]); darkMire(g, [{ x: -1, z: -10.5 }, { x: 2, z: 2 }, { x: -5.5, z: 10.5 }]); },
  spawns: [{ x: 0, z: -26 }, { x: 2, z: -24 }], goal: { x: 1.5, z: 21.8 },
  cam: { x: 0, z: 1, dist: 82 },
  mana: 300, loadout: ['bastion', 'stone', 'volt', 'flora', 'ice', 'pod', 'jar', 'boulder', 'block'],
  waves: [
    [w('nib', 9, 0.8, 0), w('jelly', 5, 0.9, 1, 3, { el: 'stone' })],
    [w('jellyBig', 3, 2.6, 0, 0, { el: 'fire', shield: 'fire' }), w('nib', 10, 0.6, 1, 2)],
    [w('jelly', 10, 0.5, 0, 0, { el: 'volt' }), w('jellyBig', 2, 3, 1, 2, { el: 'water', shield: 'water' }), w('hex', 2, 4, 0, 6)],
    [w('nib', 17, 0.4, 0), w('ridge', 2, 2, 1, 4)],                                         // a crowd between the crystals, and two beneath them
    [w('brute', 2, 5, 0), w('horn', 2, 2.5, 1, 1), w('wing', 8, 0.8, 1, 3), w('hex', 3, 3, 0, 5), w('jelly', 10, 0.45, 1, 8, { el: 'stone' })],
    [w('brute', 2, 3.5, 0), w('brute', 1, 1, 0, 8, { el: 'stone' }), w('jellyBig', 3, 2.4, 1, 2, { el: 'flora', shield: 'flora' }), w('ridge', 3, 2.4, 0, 5), w('nib', 18, 0.4, 1, 6), w('hex', 3, 3, 0, 10), w('wing', 8, 0.8, 1, 12)],
  ],
};
