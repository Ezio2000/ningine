// 3 · 风车丘 · 风口 — a high moor, cut by a trough the road has to walk along, and then a ledge above a tarn. Every gust rolls the boulders that lie in the trough
// from one end of it to the other, through whoever is in it; on the ledge, a gust off the land carries whoever it lifts out over the water.
// Teaches: gusts and what they move, updrafts, stone and wind, high ground that nothing can climb.
import * as N from 'ningine';
import { ss, lerp, bump, vista, THEMES, inPlay } from './common.js';
import * as M from '@ningine/assets';
import { updrafts } from './region.js';
import { gusts, setOut } from './mech.js';
import { level } from '../balance.js';

const T = THEMES.highland, WL = 0.6, FLOOR = 3.1;
/** the trough: 0 outside it, 1 on its floor. It is walled, but for a ramp down into it at the north-west and one up out of it at the south-east */
const gap = (x, z) => ss(lerp(-13.2, -18.6, ss(2.8, 1.6, Math.abs(x + 7))), -12.2, z) * ss(lerp(-5.2, -0.6, ss(2.8, 1.6, Math.abs(x - 7))), -6.2, z);
const tarn = (x, z) => ss(7.4, 6.3, Math.hypot((x - 11.8) * 0.95, z - 9));
/** the shelf west of the ledge: a wall to whoever walks below it, a perch to whatever is set on it */
const shelf = (x, z) => ss(1.6, 0.2, x) * ss(2.2, 3.6, z) * ss(16.6, 15.2, z) * ss(-15, -12, x);

export default {
  id: 3, key: 'gap', glyph: 'vortex', medal: ['#c8f0d8', '#3a8a78'], seed: 37, size: [34, 64], theme: T, ...level('gap'),
  height(x, z, c) {
    const n = c.noise;
    let h = 6 - ss(-9.5, -8.5, z) - 2.2 * ss(0.5, 5, z) + n.fbm2(x * 0.05, z * 0.05, 4) * 0.5 + n.n2(x * 0.02 + 5, z * 0.02) * 0.4;
    h += bump(x, z, 0, 23, 9) * 1.6 + shelf(x, z) * 3.3 + bump(x, z, -13, -22, 6) * 2 + bump(x, z, 14, -21, 6) * 2.4;
    h = lerp(h, FLOOR + Math.min(1.1, (x / 13.5) * (x / 13.5)), gap(x, z));   // the trough: a shallow bowl from end to end, so that what rolls in it comes back
    h = lerp(h, -1.6, tarn(x, z));
    return h + vista(c, x, z, { peak: 50, rise: 9 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = Math.min(1, ss(0.86, 0.66, ny) + tarn(x, z) * 0.6), floor = gap(x, z) > 0.9 ? 1 : 0, path = ss(0.25, 0.6, c.noise.n2(x * 0.08 + 11, z * 0.08)) * 0.5;
    o[0] = (1 - rock) * (1 - floor * 0.8); o[1] = rock * 1.5; o[2] = Math.max(path, floor) * (1 - rock); o[3] = 0;
  },
  water: [{ level: WL, style: T.water, rect: [2, 0, 22, 18] }],
  decorate(S, c) {
    const n = c.noise, g = S.game, lane = (x, z) => gap(x, z) > 0.02 || (Math.abs(x + 4) < 5 && z < -12) || (x > -2 && x < 6.5 && z > -6) || Math.hypot(x, z - 23) < 7;
    for (const [x, z, s] of [[-13, -22, 1], [14, -21, 0.9]]) { const w = M.windmill(g, 7 * s), a = x * 0.3; S.addProp(w.group, { x, z, rot: a, collider: [0.9, 3, 0.9], block: 1.2, feet: [[0, 0, 1.6]] }); for (const t of [-3, 0, 3]) S.keep(x + Math.cos(a) * t + Math.sin(a) * 1.4, z - Math.sin(a) * t + Math.cos(a) * 1.4, 1.8);   // (its sails need room to turn)
      S.updaters.push((dt) => { w.rotor.rotation.z += dt * (0.9 + (g.gust ? g.gust.k * 4 : 0)); }); }
    for (const [x, z, r] of [[-3.4, 20.2, 0.3], [3.4, 20.4, -0.3]]) S.addProp(M.lantern(g, 0xc8fff0), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
    S.addGrass(10000, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > 1.2 && gap(x, z) < 0.5 });
    S.addFlowers(420, { where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 2 && n.n2(x * 0.09, z * 0.09 + 7) > 0.05 });
    S.addTrees('pine', 8, { rect: inPlay(S, 1), minDist: 5.5, scale: [0.8, 1.15], where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 2 && !lane(x, z) && shelf(x, z) < 0.02 && tarn(x, z) < 0.01 });
    S.addTrees('pine', 60, { seed: 150, minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -4) && sl < 0.8 && y > 3 && y < 44, scale: [1.2, 2.2] });
    S.addTrees('bush', 20, { minDist: 2.6, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 2 && !lane(x, z) && tarn(x, z) < 0.01 });
    S.addRocks(22, { where: (x, z, y, sl, lq) => !lq && y > 2 && sl < 1.2 && !lane(x, z), scale: [0.4, 1.2] });
    S.addRocks(40, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9 });
  },
  init(g) {
    gusts(g, { dirs: [[1, 0.1], [-1, 0.1]], strength: 6 });
    setOut(g, [{ kind: 'boulder', x: -12, z: -9.2 }, { kind: 'boulder', x: -10.2, z: -8.4 }, { kind: 'boulder', x: 10.2, z: -10 }, { kind: 'boulder', x: 12, z: -9.2 }]);   // what lies in the trough, for the wind to roll
    updrafts(g, [{ x: 3, z: 6 }, { x: 2.8, z: 12.2 }]);                                            // two currents on the ledge above the tarn
  },
  nodes: [[-2, -22, 'stone'], [0.5, 17.5, 'wind']],   // ley blossoms: where, and of what
  spawns: [{ x: -4, z: -28.5 }], goal: { x: 0, z: 22.6 },
  cam: { x: 0, z: 1.5, dist: 84, minY: 2 },
  // stone above the trough (its boulders stay down there, and the wind rolls them), wind on the stack over the ledge; more boulders for the trough as the purse allows
  plan: [
    [['seat', 0, -17.2, 'stone'], ['seat', -4.5, 9, 'wind']],
    [['orb', 'stone', 0, -17.2, 1], ['boulder', -11, -10.2], ['boulder', 11, -8.2]],
    [['seat', -3, 13.5, 'fire'], ['orb', 'stone', 0, -17.2, 1]],
    [['orb', 'stone', 0, -17.2, 2], ['orb', 'fire', -3, 13.5, 1], ['orb', 'wind', -4.5, 9, 1]],
    [['seat', 6, -17.5, 'stone'], ['orb', 'stone', 6, -17.5, 1], ['orb', 'fire', -3, 13.5, 2], ['orb', 'wind', -4.5, 9, 1]],
    [['seat', -3, 6, 'volt'], ['orb', 'volt', -3, 6, 2], ['orb', 'stone', 6, -17.5, 2], ['orb', 'fire', -3, 13.5, 2], ['orb', 'volt', -3, 6, 2]],
  ],
};
