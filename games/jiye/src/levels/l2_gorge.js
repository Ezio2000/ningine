// 2 · 落樱峡 · 断桥 — three terraces cut apart by two ravines with a river far below, joined by wooden bridges. A bridge that burns through drops everyone on it; where a
// ravine narrows, a timber of your own is a crossing — and bait. Teaches: bridges as traps, timbers, knocking things off a deck, the route moving when a crossing goes.
import * as N from 'ningine';
import { ss, lerp, bump, vista, THEMES, inPlay } from './common.js';
import * as M from '@ningine/assets';
import { kegs, stormBoughs } from './region.js';
import { spanBridge, rebuildBridges } from './mech.js';
import { level } from '../balance.js';

const T = THEMES.blossom, WL = -6, TOP = 3;
/** the two ravines: the line each runs along, and how wide it is there (each has one narrows) */
const zA = (x) => -10 + 1.2 * Math.sin(x * 0.25 + 0.5), zB = (x) => 6.5 + 1.2 * Math.sin(x * 0.22 + 2);
const pinch = (d, r) => { const k = Math.max(0, 1 - (d / r) * (d / r)); return k * k; };
const halfA = (x) => 2.5 - 1.05 * pinch(x - 1.5, 3.6), halfB = (x) => 2.5 - 1.05 * pinch(x + 2.5, 3.6);
const BOUGHS = [{ x: -3.5, z: -2.5 }, { x: 4.5, z: -1 }, { x: 0, z: 14 }];
/** four flat-topped stacks, one beside the far head of each bridge: nothing that walks gets up there */
const STACKS = [[12.8, -3.2], [-11.8, -2.8], [11.8, 13.6], [-13.8, 13.2]];
const ravine = (x, z) => Math.max(1 - ss(halfA(x), halfA(x) + 1.4, Math.abs(z - zA(x))), 1 - ss(halfB(x), halfB(x) + 1.4, Math.abs(z - zB(x))));

export default {
  id: 2, key: 'gorge', glyph: 'plank', medal: ['#ffc2e0', '#a04a8a'], seed: 23, size: [34, 64], theme: T, ...level('gorge'),
  keep: BOUGHS.map((b) => [b.x, b.z, 1.8]),   // (no other tree in their crowns)
  height(x, z, c) {
    const n = c.noise;
    let h = TOP + n.fbm2(x * 0.05, z * 0.05, 4) * 0.8 + n.n2(x * 0.018 + 5, z * 0.018) * 0.7;
    h += bump(x, z, 0, 23, 9) * 1.4; for (const [sx, sz] of STACKS) h += N.mesa(c, x, z, sx, sz, 2.1, 0.9, 0.5) * 3.4;   // the shrine's knoll; the stacks
    h = lerp(h, -8.5 + n.n2(x * 0.3, z * 0.3) * 0.4, ravine(x, z));
    return h + vista(c, x, z, { peak: 44, rise: 10 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.86, 0.66, ny) + ss(1, -2, y), path = ss(0.25, 0.6, c.noise.n2(x * 0.08 + 11, z * 0.08)) * ss(3.5, 0.5, Math.abs(x - Math.sin(z * 0.16) * 2)) * 0.8;
    o[0] = 1 - Math.min(1, rock); o[1] = Math.min(1, rock) * 1.5; o[2] = path * (1 - Math.min(1, rock)); o[3] = 0;
  },
  water: [{ level: WL, flow: (x, z, o) => { o[0] = 1; o[1] = 0.1; }, style: T.water, flowSpeed: 3 }],
  decorate(S, c) {
    const n = c.noise, g = S.game, lane = (x, z) => Math.abs(x) < 4.5, brink = (x, z) => Math.abs(z - zA(x)) < 5.2 || Math.abs(z - zB(x)) < 5.2;
    for (const [x, z, r] of [[-3.4, 20.2, 0.3], [3.4, 20.4, -0.3]]) S.addProp(M.lantern(g, 0xffd0e8), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
    S.addProp(M.arch(g, 6, 3, true), { x: 0, z: -23.5, rot: 0.1, collider: [[0.5, 1.8, 0.5, -3, 1.8, 0], [0.5, 1.8, 0.5, 3, 1.8, 0]], feet: [[-3, 0, 0.6], [3, 0, 0.6]] }); S.blockers.push({ x: -3, z: -23.2, r: 0.7, s: null }, { x: 3, z: -23.8, r: 0.7, s: null });
    S.addGrass(10500, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > 1.5 });
    S.addFlowers(520, { colors: [0xffffff, 0xffc2e0, 0xff9ac8, 0xfff0a0], where: (x, z, y, sl, lq) => sl < 0.4 && y > 2 && n.n2(x * 0.09, z * 0.09 + 7) > 0 });
    S.addTrees('blossom', 9, { rect: inPlay(S, 1), minDist: 6, scale: [0.8, 1.1], where: (x, z, y, sl) => sl < 0.4 && y > 2 && !lane(x, z) && !brink(x, z) && !STACKS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 5) && Math.hypot(x, z - 23) > 7 && Math.hypot(x, z + 28) > 6 });
    S.addTrees('blossom', 30, { seed: 150, minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -2) && sl < 0.5 && y > 2 && y < 16, scale: [1.2, 2] });
    S.addTrees('pine', 50, { minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -8) && sl < 0.8 && y > 8 && y < 44, scale: [1.2, 2.2] });
    S.addTrees('bush', 22, { minDist: 2.6, where: (x, z, y, sl) => sl < 0.5 && y > 2 && !lane(x, z) && !brink(x, z) });
    S.addRocks(20, { where: (x, z, y, sl) => y > 2 && sl < 1.2 && !lane(x, z) && !brink(x, z) && Math.hypot(x, z - 23) > 6, scale: [0.4, 1.2] });
    S.addRocks(40, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9 });
  },
  init(g) {
    // two bridges over each ravine, well apart: the short way crosses one at the west and the next at the east
    for (const [x, zz] of [[-8.5, zA], [9.2, zA], [-10.1, zB], [8.5, zB]]) spanBridge(g, [x, zz(x) - 6], [x, zz(x) + 6], { kind: 'wood', width: 2.4 });
    rebuildBridges(g);
    kegs(g, [{ x: -6.4, z: zA(-8.5) - 5.1 }, { x: 11.6, z: zA(9.5) - 5.1 }, { x: 6.4, z: zB(8.5) - 5.1 }, { x: -12.6, z: zB(-10.5) - 5.1 }]);   // a keg at the head of each: fire there throws whoever is on the deck off it, and lights the deck
    stormBoughs(g, BOUGHS);
  },
  nodes: [[0, -1.5, 'fire'], [-4.5, 15.5, 'flora']],   // ley blossoms: where, and of what
  spawns: [{ x: 0, z: -28.5 }], goal: { x: 0, z: 22.6 },
  cam: { x: 0, z: 1.5, dist: 82, minY: 2 },
  // a fire core on the stack at the far head of each bridge burns it under them; where a ravine narrows, a timber is the short way — and burns too
  plan: [
    [['seat', 12.8, -3.2, 'fire'], ['seat', 11.8, 13.6, 'fire']],
    [['seat', -11.8, -2.8, 'fire']],
    [['seat', -13.8, 13.2, 'fire'], ['orb', 'fire', 12.8, -3.2, 1]],
    [['orb', 'fire', -11.8, -2.8, 2], ['orb', 'fire', 11.8, 13.6, 1], ['plank', 1.5, -13, 1.5, -5.2]],
    [['orb', 'fire', 12.8, -3.2, 2], ['orb', 'fire', -13.8, 13.2, 2], ['orb', 'fire', 11.8, 13.6, 1], ['plank', 1.5, -13, 1.5, -5.2]],
    [['orb', 'fire', -11.8, -2.8, 2], ['orb', 'fire', 11.8, 13.6, 2], ['orb', 'fire', -13.8, 13.2, 2], ['plank', 1.5, -13, 1.5, -5.2], ['plank', -2.5, 3.9, -2.5, 11.5]],
  ],
};
