// 5 · 霜脊 · 冰湖 — a frozen tarn between two shores. The short way is straight over the ice, and only the ice carries: fire opens a hole and whatever stood there is
// gone, a keg frozen into the sheet opens a great one; what slides on ice does not stop. The cold frosts every core that is not kept warm.
// Teaches: ice as ground that can be taken away, sliding, the cold and what is warm, fire and stone on a frozen lake.
import * as N from 'ningine';
import { ss, lerp, bump, vista, THEMES, inPlay } from './common.js';
import * as M from '@ningine/assets';
import { kegs, sheerCold } from './region.js';
import { level } from '../balance.js';

const T = THEMES.frost, LV = 4, DEEP = 1.9;
const lake = (x, z, n) => ss(1.02, 0.9, Math.hypot(x / 10.6, (z + 1) / 11.2) + n * 0.05);
/** two rocks in the tarn: dry, and too steep for anything that walks */
const ISLETS = [[4.8, -5.5], [-4.4, 3.4]];

export default {
  id: 5, key: 'tarn', glyph: 'ice', medal: ['#c8f0ff', '#3a78c8'], seed: 53, size: [34, 64], theme: T, ...level('tarn'),
  height(x, z, c) {
    const n = c.noise, nz = n.n2(x * 0.12, z * 0.12), m = lake(x, z, nz);
    let h = 4.7 + n.fbm2(x * 0.06, z * 0.06, 4) * 0.7 + bump(x, z, 0, 23.5, 8) * 1.5;
    h += ss(10.8, 13.5, x) * ss(-17, -12.5, z) * ss(15, 10.5, z) * 5.5;                     // the east shore is a wall: the only way round the tarn is by the west
    h += ss(-14.8, -16.8, x) * 4;                                                           // and the mountain closes the west shore in
    h = lerp(h, LV - 0.06, m) - DEEP * ss(0.86, 1, m);                                      // a shore as shallow as a saucer, and then deep water: it is only the ice on it that carries
    for (const [ix, iz] of ISLETS) { const k = N.mesa(c, x, z, ix, iz, 1.9, 0.8, 0.4, 0.3); if (k > 0.01) h = Math.max(h, LV - 0.5 + k * 3.4); }
    return h + vista(c, x, z, { peak: 60, rise: 12 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = Math.min(1, ss(0.86, 0.62, ny)), ice = lake(x, z, c.noise.n2(x * 0.12, z * 0.12)) * (y < LV + 0.3 ? 1 : 0), bare = ss(0.2, 0.6, c.noise.n2(x * 0.1 + 4, z * 0.1)) * 0.55;
    o[0] = (1 - rock) * (1 - ice); o[1] = rock * 1.5; o[2] = bare * (1 - rock) * (1 - ice); o[3] = ice * 1.6;
  },
  water: [{ level: (x, z, c) => (lake(x, z, c.noise.n2(x * 0.12, z * 0.12)) > 0.02 ? LV : -1e9), style: T.water, frozen: true, rect: [-13, -14, 26, 26], res: 0.8 }],
  decorate(S, c) {
    const n = c.noise, onLake = (x, z) => lake(x, z, n.n2(x * 0.12, z * 0.12)) > 0.03, lane = (x, z) => Math.abs(x) < 6 || (x < -8.5 && x > -15.5);
    for (const [x, z, r] of [[-3.4, 20.8, 0.3], [3.4, 21, -0.3]]) S.addProp(M.lantern(S.game, 0xc8f0ff), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
    S.addGrass(3000, { colors: T.grass.colors, tip: T.grass.tip, height: 0.42, where: (x, z, y, sl, lq) => sl < 0.5 && y > LV + 0.3 && !onLake(x, z) && n.n2(x * 0.12 + 4, z * 0.12) > 0.05 });
    S.addTrees('pine', 10, { rect: inPlay(S, 1), minDist: 4.5, opt: { leaf: [0x54869a, 0x94bfd0, 0xeef8ff] }, where: (x, z, y, sl) => sl < 0.5 && y > LV + 0.4 && y < 6.5 && !onLake(x, z) && !lane(x, z) && Math.hypot(x, z - 23.5) > 7, scale: [0.9, 1.4], rimColor: 0xffffff });
    S.addTrees('pine', 50, { seed: 240, minDist: 9, rect: [-130, -150, 260, 300], opt: { leaf: [0x54869a, 0x94bfd0, 0xeef8ff] }, where: (x, z, y, sl) => !S.inPlay(x, z, -6) && sl < 0.9 && y > 4 && y < 60, scale: [1.6, 3], rimColor: 0xffffff });
    S.addRocks(22, { where: (x, z, y, sl) => y > LV + 0.3 && sl < 1.6 && !onLake(x, z) && !lane(x, z), scale: [0.5, 1.4], colors: [0x7a88a8, 0xf0f6ff] });
    S.addCrystals(12, { rect: inPlay(S, 1), colors: [0x6ac0f0, 0xf0fcff], emissive: 0x4aa0e0, where: (x, z, y, sl) => y > LV + 0.5 && sl < 0.7 && !onLake(x, z) && !lane(x, z), scale: [0.6, 1.2] });
    S.addRocks(40, { rect: [-130, -150, 260, 300], where: (x, z, y) => !S.inPlay(x, z, -8) && y > 2, scale: [2, 6], minDist: 10, colors: [0x7a88a8, 0xf0f6ff] });
  },
  init(g) {
    sheerCold(g, { braziers: [{ x: 3, z: -16 }, { x: -12.6, z: -2 }, { x: -4.5, z: 14 }] });
    kegs(g, [{ x: -0.5, z: -7.5 }, { x: 1.5, z: 0.5 }, { x: -1, z: 6.5 }]);   // powder frozen into the sheet: where one goes off, the ice is gone
  },
  nodes: [[-4, -20, 'fire'], [5, 17, 'stone']],   // ley blossoms: where, and of what
  spawns: [{ x: 1, z: -28.5 }, { x: -12.5, z: -26 }], goal: { x: 0, z: 23 },
  cam: { x: 0, z: 1.5, dist: 84, minY: 3 },
  // fire on the two rocks in the tarn (they are warm, and every shot is a hole), stone by the far shore to send boulders skating, a second fire for the west shore
  plan: [
    [['seat', 4.8, -5.5, 'fire'], ['seat', -4.4, 3.4, 'fire']],
    [['seat', -9.5, 14.5, 'fire']],
    [['orb', 'fire', 4.8, -5.5, 1], ['seat', 5, 15.5, 'stone']],
    [['orb', 'fire', -4.4, 3.4, 1], ['orb', 'fire', -9.5, 14.5, 1], ['orb', 'stone', 5, 15.5, 1]],
    [['orb', 'fire', 4.8, -5.5, 1], ['orb', 'fire', -9.5, 14.5, 2], ['orb', 'stone', 5, 15.5, 2], ['seat', 0, 16.5, 'fire']],
    [['orb', 'fire', -4.4, 3.4, 2], ['orb', 'fire', 0, 16.5, 2], ['orb', 'fire', 4.8, -5.5, 2], ['orb', 'fire', -9.5, 14.5, 1], ['orb', 'stone', 5, 15.5, 2]],
  ],
};
