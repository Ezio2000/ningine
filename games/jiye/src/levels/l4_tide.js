// 4 · 雷泽 · 涨水 — a tidal flat under a storm. At low water the short way is straight across the mud; then the tide comes in and takes everything that stands on it,
// and what is left of the column goes round by the dyke. The rain keeps everything wet, so lightning runs through all of it — and the sky's own bolts come down on
// whatever stands tallest. Teaches: a tide (hold them on the flat), rain as a supply, wet means live, tall things call lightning, dry rock nothing can climb.
import * as N from 'ningine';
import { ss, lerp, bump, channel, vista, THEMES, inPlay } from './common.js';
import * as M from '@ningine/assets';
import { wardStones } from './region.js';
import { storm, tide } from './mech.js';
import { level } from '../balance.js';

const T = THEMES.marsh, WL = 0, BANK = 2.5;
/** the dyke: the long dry way round by the east */
const dyke = [[3, -23.5], [9, -20.5], [12.6, -14], [12.8, 4], [10, 11.5], [4.5, 15.5]];
/** rock tors in the flat: dry at any tide, and nothing that walks gets up them */
const TORS = [[-5.6, -11], [5.2, -2.5], [-5.4, 6.5]];
const flat = (z) => ss(-26, -20.5, z) * ss(18, 12.5, z);

export default {
  id: 4, key: 'tide', glyph: 'volt', medal: ['#8a7cf0', '#22306c'], seed: 43, size: [34, 64], theme: T, drownDepth: 1.1, ...level('tide'),
  height(x, z, c) {
    const n = c.noise, f = flat(z);
    let h = lerp(BANK + n.fbm2(x * 0.06, z * 0.06, 4) * 0.5, 0.16 + n.fbm2(x * 0.09, z * 0.09, 3) * 0.1 - ss(0.25, 0.6, n.n2(x * 0.13 + 4, z * 0.13)) * 0.42, f);   // two banks, and the mud between them with its pools
    h += bump(x, z, 0, 23.5, 8) * 1.4;
    h = Math.max(h, (BANK - 0.2) * channel(dyke, x, z, 1.5, 1.1));
    for (const [tx, tz] of TORS) h = Math.max(h, N.mesa(c, x, z, tx, tz, 1.9, 0.8, 0.4, 0.3) * 3.4);
    return h + vista(c, x, z, { peak: 26, rise: 2.5, ridge: 0, start: 6 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.86, 0.66, ny), mud = ss(1.6, 0.9, y) * (1 - rock);
    o[0] = (1 - rock) * (1 - mud); o[1] = rock * 1.5; o[2] = mud * 0.6; o[3] = mud * ss(0.2, 0.6, c.noise.n2(x * 0.1, z * 0.1)) * 0.9;
  },
  water: [{ level: WL, style: T.water, res: 0.9, rise: 1.6, wet: 0.14, film: 0.045 }],   // (at low water the hollows of the flat are just as high as the sea: a film of it is left standing in them)
  decorate(S, c) {
    const n = c.noise, g = S.game, dry = (y) => y > 1.9;
    for (const [x, z, r] of [[-3.4, 20.6, 0.3], [3.4, 20.8, -0.3]]) S.addProp(M.lantern(g, 0xd8c8ff), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
    S.addGrass(9000, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && (dry(y) || n.n2(x * 0.2, z * 0.2) > 0.25) });
    S.addFlowers(300, { colors: [0xc8b0ff, 0xffffff, 0x9ad8ff], where: (x, z, y, sl, lq) => sl < 0.4 && !lq && dry(y) && n.n2(x * 0.09, z * 0.09 + 7) > 0.05 });
    S.addTrees('dead', 7, { rect: inPlay(S, 1), minDist: 6, scale: [0.8, 1.15], where: (x, z, y, sl, lq) => sl < 0.3 && !lq && y < 0.6 && Math.abs(x) > 6 && x < 9 });
    S.addTrees('broadleaf', 8, { rect: inPlay(S, 1), minDist: 6, scale: [0.8, 1.1], where: (x, z, y, sl) => sl < 0.4 && dry(y) && y < 3 && Math.abs(x) > 6 && Math.hypot(x, z - 23.5) > 7 && (z < -25 || z > 18) });
    S.addTrees('dead', 40, { seed: 150, minDist: 8, rect: [-110, -130, 220, 250], where: (x, z, y, sl, lq) => !S.inPlay(x, z, -3) && sl < 0.5 && !lq && y < 12, scale: [1.2, 2] });
    S.addTrees('bush', 18, { minDist: 2.6, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && dry(y) && y < 3 && Math.abs(x) > 5 });
    S.addRocks(24, { where: (x, z, y, sl, lq) => sl < 1.2 && Math.abs(x) > 4 && (!lq || lq.depth < 0.4) && Math.hypot(x, z - 23.5) > 6, scale: [0.4, 1.2] });
    S.addRocks(36, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9 });
  },
  init(g) {
    storm(g);
    tide(g, g.def.tide);
    wardStones(g, [{ x: 2.2, z: -15 }, { x: -1.5, z: 2.5 }]);
  },
  nodes: [[6, -25.8, 'volt'], [-5, 19.5, 'ice']],   // ley blossoms: where, and of what
  spawns: [{ x: -1, z: -28.5 }], goal: { x: 0, z: 23 },
  cam: { x: 0, z: 1.5, dist: 84 },
  // bare seats on the tors (the rain fills them by itself), stone on the far bank (rain does nothing to it; water does nothing to what is water), a tall stack by the
  // road for the sky's bolts, and blocks to hold the column on the mud until the tide has it
  plan: [
    [['seat', -5.6, -11], ['seat', 5.2, -2.5], ['seat', -5.4, 6.5], ['seat', -4.5, 18.5, 'stone']],
    [['block', 3.2, -10], ['block', 3.2, -10], ['block', 3.2, -10], ['orb', 'stone', -4.5, 18.5, 1]],
    [['orb', 'stone', -4.5, 18.5, 1], ['block', -1.5, 4], ['block', 0.4, 4], ['block', 2.3, 4], ['seat', -9.5, 17.5, 'stone']],
    [['orb', 'stone', -9.5, 17.5, 2], ['orb', 'stone', -4.5, 18.5, 2], ['seat', -12.5, 19.5]],
    [['seat', 9.5, 19.5, 'stone'], ['orb', 'stone', 9.5, 19.5, 2], ['orb', 'stone', -9.5, 17.5, 2], ['block', -3.4, 4], ['block', 4.2, 4]],
    [['orb', 'stone', 9.5, 19.5, 2], ['seat', 12.5, 18, 'stone'], ['orb', 'stone', 12.5, 18, 2], ['seat', -7, 21.5, 'stone'], ['orb', 'stone', -7, 21.5, 2]],
  ],
};
