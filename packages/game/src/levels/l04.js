// 04 · 雷泽 — a drowned marsh under a standing storm. Everything wades, everything is wet. Lightning hunts the tallest thing you build.
// Teaches: electro-charged chains through wet crowds, freezing the soaked, lightning rods (stack height), deep channels & plank fords.
import * as N from 'ningine';
import { ss, lerp, bump, pdist, channel, vista, w, THEMES, inPlay, mesa } from './common.js';
import { storm } from './mech.js';
import { wardStones } from './region.js';
import * as M from '../models.js';
import * as P from '../props.js';
const T = THEMES.marsh, WL = 0;
const deep = [[[-40, -15], [-9, -13], [-2, -16.5], [6, -13]], [[40, -2], [10, -3.5], [3, -0.5], [-4, -3]], [[-40, 9], [-10, 8], [-3, 11.5], [5, 9]]];
const tors = [[-11.8, -4.6], [11.6, 2.4]];
const knolls = [[-9, -21, 5], [9, -18, 4.5], [-10, -6, 4.5], [8, -9, 3.6], [-3, 3, 4.6], [10, 5, 4.5], [-10, 15, 4.2], [6, 15, 4], [0, 24, 7]];

export default {
  id: 4, key: 'marsh', hpScale: 2.0, glyph: 'volt', medal: ['#8a7cf0', '#22306c'], seed: 41, size: [30, 62], theme: T, maxWade: 0.9, drownDepth: 1.2,
  height(x, z, c) {
    const n = c.noise; let h = n.fbm2(x * 0.07, z * 0.07, 4) * 0.55 - 0.42;
    for (const [kx, kz, r] of knolls) h += bump(x, z, kx, kz, r) * 1.15;
    for (const [tx, tz] of tors) h += mesa(c, x, z, tx, tz, 1.5, 1.0, 0.35, 0.3) * 2.7;   // rock tors: dry, out of reach, and the tallest thing around when the lightning comes
    for (const d of deep) h = lerp(h, -1.9, channel(d, x, z, 1.1, 1.5));
    return h + vista(c, x, z, { peak: 26, rise: 2.5, ridge: 0, start: 6 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.86, 0.7, ny), mud = 1 - ss(WL - 0.05, WL + 0.4, y), wet = ss(0.1, 0.5, c.noise.n2(x * 0.09, z * 0.09 + 3)) * 0.6;
    o[0] = (1 - rock) * (1 - mud); o[1] = rock * 1.4; o[2] = mud * 1.3 + wet * (1 - mud) * 0.5; o[3] = mud * ss(-0.5, -1.4, y);
  },
  water: [{ level: WL, style: T.water, res: 0.9 }],
  decorate(S, c) {
    const n = c.noise, g = S.game;
    S.addGrass(8000, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > 0.12 });
    S.addGrass(2600, { colors: [0x2a6a52, 0x3a8262, 0x54a070], tip: 0xc8f0a0, height: 1.25, width: 0.07, where: (x, z, y, sl, lq) => lq && lq.depth < 0.45 && n.n2(x * 0.2, z * 0.2) > -0.1 });
    S.addFlowers(160, { colors: [0x9af0ff, 0xc8a8ff, 0xfff0a0], glow: 0.5, where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0.2 && n.n2(x * 0.1, z * 0.1 + 7) > 0.2 });
    S.addTrees('dead', 14, { rect: inPlay(S, 1), minDist: 6, where: (x, z, y, sl, lq) => sl < 0.5 && (!lq || lq.depth < 0.3) && Math.abs(x) > 6 && Math.hypot(x, z - 24) > 8, scale: [1.1, 1.8] });
    S.addTrees('broadleaf', 60, { minDist: 7, rect: [-110, -130, 220, 250], opt: { leaf: [0x1c4a44, 0x2f7a5e, 0x7cd098], bark: [0x2c2430, 0x54464c] }, where: (x, z, y, sl) => !S.inPlay(x, z, -2) && sl < 0.8 && y > 0.2, scale: [1.4, 2.6], rimColor: 0x9af0d0 });
    S.addTrees('bush', 24, { minDist: 2.6, opt: { leaf: [0x1c4a44, 0x2f7a5e, 0x8ae0a8] }, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0.25 && Math.abs(x) > 5 });
    S.addRocks(22, { where: (x, z, y, sl, lq) => (!lq || lq.depth < 0.6) && sl < 1.4 && Math.abs(x) > 4, scale: [0.4, 1.2], colors: [0x5a6078, 0xb8c4d8] });
    S.addRocks(30, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4], minDist: 10, colors: [0x5a6078, 0xb8c4d8] });
    // lily pads & glowing fungi
    const pads = S._scatter(70, 2.2, (x, z, y, sl, lq) => lq && lq.depth > 0.25, [-S.W / 2 - 10, -S.D / 2 - 10, S.W + 20, S.D + 20]);
    const lm = N.toon(S.atm, { vertexColors: true, rim: 0.3, emissive: 0xffffff, side: N.THREE.DoubleSide });
    for (let v = 0; v < 3; v++) { const it = pads.filter((p, i) => i % 3 === v).map((p) => ({ x: p.x, y: WL + 0.03, z: p.z, s: S.rng.range(0.8, 1.4), rot: S.rng.next() * 6.28 })); if (it.length) S.root.add(N.instanced(P.lilyGeo(v + 1), lm, it, { cast: false })); }
    const sh = S._scatter(34, 2.5, (x, z, y, sl, lq) => !lq && y > 0.15 && sl < 0.5 && (Math.abs(x) > 4 || n.n2(x * 0.2, z * 0.2) > 0.2));
    const mm = N.toon(S.atm, { vertexColors: true, emissive: 0x9ae8ff, rim: 0.6, rimColor: 0xd0ffff });
    for (let v = 0; v < 2; v++) { const it = sh.filter((p, i) => i % 2 === v).map((p) => ({ x: p.x, y: p.y, z: p.z, s: S.rng.range(0.35, 0.8), rot: S.rng.next() * 6.28 })); if (it.length) S.root.add(N.instanced(M.mushroomGeo(v + 3, 2.2, 1.3, v ? [0x2a6a8a, 0x7af0ff] : [0x4a3a9a, 0xc8a0ff]), mm, it)); }
  },
  init(g) { storm(g, { period: 10 }); wardStones(g, [{ x: 2.5, z: -10.5 }, { x: -8.5, z: -2 }, { x: 3.5, z: 6.8 }]); },
  tick(g, dt) { const R = g.fx.rng; if (R.chance(dt * 9)) { const f = g.rig.target, x = f.x + R.range(-15, 15), z = f.z + R.range(-26, 20), y = g.stage.yAt(x, z); g.fx.p.emit({ pos: [x, Math.max(y, WL) + R.range(0.4, 2.2), z], count: 1, frame: N.SPR.glow, life: [2.5, 4.5], speed: [0.2, 0.6], size: [0.16, 0.32], color: R.pick([0xc8ff70, 0x9affd8, 0xa8c8ff]), fadeIn: 0.4, fadeOut: 0.4 }); if (y < WL && R.chance(0.5)) g.fx.ring(x, WL, z, 0.5, 0xbfe8ff, 0.5); } },   // fireflies follow the camera: not the battle's random numbers
  spawns: [{ x: -8, z: -27 }, { x: 8, z: -26 }], goal: { x: 0, z: 21.6 },
  cam: { x: 0, z: 1.5, dist: 80 },
  mana: 260, loadout: ['volt', 'pylon', 'top', 'puff', 'water', 'flora', 'wind', 'block', 'plank'],
  waves: [
    [w('nib', 8, 0.9, 0), w('jelly', 6, 0.9, 1, 3, { el: 'water' })],
    [w('hex', 1, 1, 0), w('nib', 8, 0.7, 0, 1), w('jelly', 6, 0.8, 1, 5, { el: 'volt' })],   // first healer, in the middle of a pack
    [w('jellyBig', 2, 3, 1, 0, { el: 'water', shield: 'water' }), w('nib', 8, 0.6, 0, 3)],   // first elemental wards
    [w('jelly', 12, 0.5, 1, 0, { el: 'volt' })],                                            // a swarm that chokes every core it passes
    [w('brute', 1, 1, 0), w('hex', 2, 4, 1, 2), w('nib', 12, 0.5, 0, 5, { el: 'volt' }), w('wing', 5, 1.2, 1, 9, { el: 'volt' })],
    [w('jellyBig', 2, 2.6, 0, 0, { el: 'volt', shield: 'volt' }), w('brute', 1, 1, 1, 2, { el: 'volt' }), w('wing', 6, 0.9, 0, 5, { el: 'volt' }), w('nib', 14, 0.45, 1, 6, { el: 'water' }), w('hex', 2, 3, 0, 10)],
  ],
};
