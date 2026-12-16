// 02 · 落樱溪谷 — a gorge splits the valley; two timber bridges cross it. Bridges burn. Timbers you lay become new crossings.
// Teaches: flora + water = bloom seeds, fire detonates them; fire burns bridges; planks reroute the enemy.
import * as N from 'ningine';
import { ss, lerp, bump, mesa, pdist, channel, vista, w, THEMES } from './common.js';
import { spanBridge } from './mech.js';
import { stormBoughs } from './region.js';
import * as P from '../props.js';

const gorge = [[-60, -3], [-16, -5.5], [-6, -3.5], [3, -6.5], [12, -4], [60, -7]];
const WL = -3.7, T = THEMES.blossom;

export default {
  id: 2, key: 'blossom', hpScale: 2.0, glyph: 'seed', medal: ['#ffb0cc', '#b0447a'], seed: 23, size: [30, 62], theme: T, drownDepth: 0.8,
  height(x, z, c) {
    const n = c.noise;
    let h = n.fbm2(x * 0.05, z * 0.05, 4) * 1.2 + 1.2 + n.n2(x * 0.018, z * 0.018 + 4) * 1.4;
    h += bump(x, z, 0, 24, 9) * 1.6 + bump(x, z, -9, 9, 7) * 1.8;
    h += mesa(c, x, z, 12, -17, 5, 2, 2) * 4.2 + mesa(c, x, z, -13, 17, 4.5, 2, 1.6) * 3.6;
    const pin = 1 - 0.68 * bump(x, 0, 0.5, 0, 4.2);                                             // a pinch where a timber can span it
    const d = pdist(gorge, x, z).d, wall = ss(5.6 * pin, 2.6 * pin, d + n.n2(x * 0.25, z * 0.25) * 0.6 * pin);   // the gorge
    h = lerp(h, -4.9 + n.n2(x * 0.2, z * 0.2) * 0.4 + ss(0, 2.6, d) * 1.0, wall);
    return h + vista(c, x, z, { peak: 48, rise: 9 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.86, 0.66, ny) + ss(-0.3, -1.6, y) * 0.8, petals = ss(0.2, 0.55, c.noise.n2(x * 0.11 + 5, z * 0.11)) * ss(0.7, 0.95, ny) * 0.85;
    const path = ss(3.2, 0.6, Math.abs(x - Math.sin(z * 0.14) * 4)) * ss(0.1, 0.5, c.noise.n2(x * 0.09, z * 0.09 + 30) + 0.35) * 0.9;
    o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = path * (1 - rock); o[3] = petals * (1 - rock) * (1 - path);
  },
  water: [{ level: (x, z) => WL, flow: (x, z, o) => { const p = pdist(gorge, x, z); o[0] = p.dx; o[1] = p.dz; }, style: T.water, flowSpeed: 3.5, rect: [-70, -24, 140, 40] }],
  decorate(S, c) {
    const n = c.noise, g = (x, z) => pdist(gorge, x, z).d, lane = (x, z) => Math.abs(x - Math.sin(z * 0.14) * 4) < 4.5;
    S.addGrass(10000, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > -1 });
    S.addFlowers(520, { colors: [0xffffff, 0xffb8d8, 0xff8ab8, 0xfff0a0], where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0 && n.n2(x * 0.1, z * 0.1 + 7) > 0 });
    S.addTrees('blossom', 26, { minDist: 5.5, where: (x, z, y, sl, lq) => sl < 0.45 && !lq && y > 0 && g(x, z) > 7 && !lane(x, z) && Math.hypot(x, z - 24) > 7 && Math.hypot(x + 2, z + 27) > 6, rimColor: 0xfff0f6 });
    S.addTrees('blossom', 60, { seed: 300, minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -3) && sl < 0.8 && y > 0 && y < 38, scale: [1.3, 2.4], rimColor: 0xfff0f6 });
    S.addTrees('pine', 40, { minDist: 7, rect: [-120, -140, 240, 260], where: (x, z, y, sl) => !S.inPlay(x, z, -8) && sl < 0.9 && y > 10, scale: [1.3, 2.3] });
    S.addTrees('bush', 30, { minDist: 2.5, opt: { leaf: [0x3a8a5a, 0x6cc070, 0xc8f08a] }, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0 && !lane(x, z) && g(x, z) > 7 });
    S.addRocks(30, { where: (x, z, y, sl, lq) => sl < 1.6 && !lane(x, z) && (y > 0 ? g(x, z) > 7 : true), scale: [0.4, 1.3], colors: [0xa898a8, 0xfff0f0] });
    S.addRocks(36, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9, colors: [0xa898a8, 0xfff0f0] });
    for (const [x, z, r] of [[-11.8, -11.4, 0.4], [-8.2, 2.6, 2.8], [6.8, -12.6, 1.2], [10.3, 1.6, -0.6], [-3, 20, 0.3], [3.4, 20.5, -0.3]]) S.addProp(P.lantern(S.game, 0xffb8d0), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
  },
  init(g) {
    spanBridge(g, [-10, -12], [-10, 3.5], { kind: 'wood', width: 2.4 });
    spanBridge(g, [8.5, -13.5], [8.5, 2.5], { kind: 'wood', width: 2.4 });
    stormBoughs(g, [{ x: -7, z: 6.5 }, { x: 6, z: 5.5 }, { x: -4.5, z: -15 }]);   // charged blossom boughs at both bridge-foots and on the approach
  },
  spawns: [{ x: -2, z: -27 }, { x: 8, z: -26 }], goal: { x: 0, z: 21.6 },
  cam: { x: 0, z: 1.5, dist: 80 },
  mana: 170, loadout: ['flora', 'keg', 'honey', 'plank', 'fire', 'water', 'block', 'boulder'],
  waves: [
    [w('nib', 9, 0.9, 0)],
    [w('horn', 1, 1, 0), w('nib', 8, 0.8, 1, 3)],                                           // the first ram, alone: watch what it does to a core, and to a wall
    [w('jelly', 13, 0.55, 0, 0, { el: 'water' }), w('fin', 5, 1.0, 1, 4)],                    // water does nothing to them: think in pairs
    [w('fin', 9, 0.55, 1)],                                                                 // a sprint over one bridge — or through the stream under it
    [w('horn', 2, 4, 0), w('nib', 13, 0.55, 1, 2, { el: 'flora' }), w('brute', 1, 1, 1, 8)],
    [w('brute', 2, 5, 0), w('nib', 15, 0.45, 1, 1), w('horn', 1, 1, 0, 6), w('fin', 6, 0.6, 1, 12), w('jellyBig', 1, 1, 0, 14, { el: 'water' })],
  ],
};
