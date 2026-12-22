// 6 · 熔心 · 潮汐 — a caldera full of lava with a basalt causeway through it. At low tide the causeway is the short way; when the mountain rumbles the lava rises over it,
// and the column goes round by the west rim — where the vents breathe fire at high tide, and a crystal of lightning stands between them. Each rising tide the far cone
// throws a few bombs. Teaches: a tide of fire, vents, crystals that ring, steam, what is dry and out of reach.
import * as N from 'ningine';
import { ss, lerp, bump, channel, vista, THEMES, inPlay } from './common.js';
import * as M from '@ningine/assets';
import { fuelVents, darkMire } from './region.js';
import { tide, eruption, resonators } from './mech.js';
import { level } from '../balance.js';

const T = THEMES.ember, RIM = 2.8, VOL = [34, 52, -118];
const basin = (x, z, n) => ss(1.02, 0.88, Math.hypot((x - 1.5) / 12.4, (z + 2) / 16.6) + n * 0.05);
const causeway = [[0.5, -20], [-1.5, -11], [2.5, -3], [-0.5, 5], [1, 14]];
/** two stacks standing in the lava: dry at any tide, and nothing that walks gets up them */
const STACKS = [[-6.2, -4.5], [7.6, 2.5]];

export default {
  id: 6, key: 'caldera', glyph: 'fire', medal: ['#ffb070', '#8a2a2a'], seed: 67, size: [34, 64], theme: T, ...level('caldera'),
  height(x, z, c) {
    const n = c.noise, b = basin(x, z, n.n2(x * 0.12, z * 0.12));
    let h = RIM + n.fbm2(x * 0.06, z * 0.06, 4) * 0.5 + bump(x, z, 0, 23.5, 8) * 1.4;
    h += ss(13, 15.5, x) * ss(-21, -17, z) * ss(17, 13, z) * 6;                                 // the east rim is a wall: the way round is by the west
    h = lerp(h, -2.4 + n.n2(x * 0.2, z * 0.2) * 0.3, b);                                        // the lake of lava
    h = lerp(h, 0.5 + 2.3 * (ss(-14.5, -18.5, z) + ss(10, 14, z)), channel(causeway, x, z, 1.9, 1.1));   // the causeway: just above the lava at low tide, rising to the rim at both ends
    for (const [sx, sz] of STACKS) { const k = N.mesa(c, x, z, sx, sz, 1.9, 0.8, 0.4, 0.3); if (k > 0.01) h = Math.max(h, -1 + k * 4.6); }
    const far = c.border(x, z); if (far > 30) h += bump(x, z, VOL[0], VOL[2], 64) * 50;          // the far cone
    return h + vista(c, x, z, { peak: 46, rise: 9 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = Math.min(1, ss(0.86, 0.64, ny) + ss(1.6, 0.4, y) * 0.8), ash = ss(0.2, 0.6, c.noise.n2(x * 0.1 + 4, z * 0.1)) * 0.6;
    o[0] = (1 - rock) * (1 - ash); o[1] = rock * 1.5; o[2] = ash * (1 - rock); o[3] = ss(0.9, 0.2, y) * 1.2;
  },
  water: [{ level: 0, kind: 'lava', style: T.water, rise: 1.9, res: 0.9, flow: (x, z, o) => { o[0] = 0.3; o[1] = 0.2; }, flowSpeed: 0.5 }],
  decorate(S, c) {
    const n = c.noise, g = S.game, inB = (x, z) => basin(x, z, n.n2(x * 0.12, z * 0.12)) > 0.02, lane = (x, z) => Math.abs(x) < 5 || x < -10;
    S.addGrass(2400, { colors: T.grass.colors, tip: T.grass.tip, height: 0.4, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 2 && !inB(x, z) && n.n2(x * 0.12 + 4, z * 0.12) > 0.1 });
    S.addTrees('dead', 8, { rect: inPlay(S, 1), minDist: 5, scale: [0.8, 1.2], where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 2 && y < 4 && !inB(x, z) && !lane(x, z) && Math.hypot(x, z - 23.5) > 7 });
    S.addTrees('dead', 40, { seed: 150, minDist: 8, rect: [-110, -130, 220, 250], where: (x, z, y, sl, lq) => !S.inPlay(x, z, -4) && sl < 0.6 && !lq && y > 2 && y < 30, scale: [1.2, 2.2] });
    S.addRocks(26, { where: (x, z, y, sl, lq) => !lq && y > 2 && sl < 1.4 && !inB(x, z) && !lane(x, z), scale: [0.5, 1.4], colors: [0x3a3038, 0x8a6a60] });
    S.addCrystals(10, { rect: inPlay(S, 1), colors: [0xff7a30, 0xffe0a0], emissive: 0xff6a20, where: (x, z, y, sl, lq) => !lq && y > 2 && sl < 0.7 && !inB(x, z) && !lane(x, z), scale: [0.6, 1.2] });
    S.addRocks(40, { rect: [-110, -130, 220, 250], where: (x, z, y) => !S.inPlay(x, z, -8) && y > 1, scale: [2, 6], minDist: 10, colors: [0x3a3038, 0x8a6a60] });
    for (const [x, z, r] of [[-3.4, 20.8, 0.3], [3.4, 21, -0.3]]) S.addProp(M.lantern(g, 0xffc890), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
  },
  erupt(g) { eruption(g, VOL); },
  init(g) {
    tide(g, g.def.tide);
    fuelVents(g, [{ x: -13.4, z: -9 }, { x: -13.6, z: 3.5 }]);                 // on the rim road: at high tide whoever goes round by the west walks through their fire
    resonators(g, [{ x: -12.6, z: -5.6, el: 'volt' }, { x: 3.9, z: -7, el: 'ice' }]);   // lightning between the vents (fire that reaches it goes off, and it rings), frost beside the causeway
    darkMire(g, [{ x: -7.5, z: 16.5, r: 2.8 }]);                               // black water on the south rim, where the two ways meet again
  },
  nodes: [[5, -23.5, 'water'], [4.5, 18, 'ice']],   // ley blossoms: where, and of what
  spawns: [{ x: 0.5, z: -28.5 }], goal: { x: 0, z: 23 },
  cam: { x: 0, z: 1.5, dist: 84, minY: 1 },
  // stone on one stack and water on the other over the causeway; a seat in the mire fills by itself; then frost to hold them on the causeway until the lava comes
  plan: [
    [['seat', -6.2, -4.5, 'stone'], ['seat', 7.6, 2.5, 'water']],
    [['seat', -7.5, 16.5], ['orb', 'stone', -6.2, -4.5, 1]],
    [['seat', 5, 17, 'ice'], ['orb', 'stone', -6.2, -4.5, 1]],
    [['orb', 'water', 7.6, 2.5, 2], ['orb', 'ice', 5, 17, 1], ['seat', -3.5, 18.5, 'stone']],
    [['orb', 'stone', -3.5, 18.5, 2], ['orb', 'stone', -6.2, -4.5, 2], ['orb', 'ice', 5, 17, 1]],
    [['orb', 'stone', -3.5, 18.5, 2], ['orb', 'water', 7.6, 2.5, 2], ['seat', 9, 18, 'wind'], ['orb', 'wind', 9, 18, 2], ['orb', 'ice', 5, 17, 2]],
  ],
};
