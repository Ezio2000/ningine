// 03 · 风车丘陵 — terraced highland climbing to the lamp. Gusts sweep across; boulders roll downhill.
// Teaches: wind (swirl spreads auras, vortex drags bodies), gravity as a weapon, shielded foes, flyers.
import * as N from 'ningine';
import { ss, lerp, bump, mesa, vista, w, THEMES, inPlay } from './common.js';
import { gusts } from './mech.js';
import { updrafts } from './region.js';
import * as P from '../props.js';
const T = { ...THEMES.highland, atm: { ...THEMES.highland.atm, sunDir: [0.55, 0.6, -0.5] } }, WL = -0.55;   // viewed uphill: the camera stands at the foot of the terraces
const ramp = (x, xr, wd) => { const d = Math.abs(x - xr) / wd; return d >= 1 ? 0 : (1 - d * d) * (1 - d * d); };
const step = (x, z, zc, H, ramps, n) => { let r = 0; for (const xr of ramps) r = Math.max(r, ramp(x, xr, 5.5)); const e = lerp(0.8, 5.5, r); return ss(zc - e, zc + e, z + n * (1 - r) * 1.2) * H; };

export default {
  id: 3, key: 'highland', hpScale: 1.35, glyph: 'wind', medal: ['#d8e868', '#5c9a3a'], seed: 37, size: [30, 62], theme: T,
  height(x, z, c) {
    const n = c.noise, nz = n.n2(x * 0.14, z * 0.05);
    let h = n.fbm2(x * 0.05, z * 0.05, 4) * 0.9 + 0.6 + ss(-30, 26, z) * 2.2;
    h += step(x, z, -10, 3.4, [-8], nz) + step(x, z, 3, 3.4, [8.5], nz) + step(x, z, 13.5, 2.8, [-6, 7], nz);
    h += bump(x, z, 0, 24, 9) * 1.2;
    h = lerp(h, -1.5, bump(x, z, 7.5, -19, 6.2));                       // pond
    h += mesa(c, x, z, -12, 9.5, 2.9, 1.5, 1) * 2.6 + mesa(c, x, z, 12, -3.5, 2.8, 1.5, 1) * 2.6;   // windmill knolls
    return h + vista(c, x, z, { peak: 40, rise: 5, ridge: 0 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.88, 0.7, ny), sand = 1 - ss(WL - 0.1, WL + 0.5, y);
    const path = ss(0.15, 0.55, c.noise.n2(x * 0.08 + 11, z * 0.08)) * ss(0.75, 0.95, ny) * 0.8;
    o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = path * (1 - rock); o[3] = sand * 1.5;
  },
  water: [{ level: WL, style: T.water, rect: [-4, -30, 24, 22] }],
  decorate(S, c) {
    const n = c.noise;
    S.addGrass(10500, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.6 && !lq && y > WL + 0.25 });
    S.addFlowers(480, { colors: [0xffffff, 0xffe27a, 0xffc060, 0xfff6c0], where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0 && n.n2(x * 0.1, z * 0.1 + 7) > 0.05 });
    S.addTrees('broadleaf', 9, { rect: inPlay(S, 1), minDist: 7, opt: { leaf: [0x4a8a3a, 0x86b84a, 0xe0e070] }, where: (x, z, y, sl, lq) => sl < 0.3 && !lq && y > 0.3 && Math.abs(x) > 9.5 && Math.hypot(x, z - 24) > 8 });
    S.addTrees('broadleaf', 46, { seed: 200, minDist: 8, rect: [-110, -130, 220, 250], opt: { leaf: [0x4a8a3a, 0x86b84a, 0xe0e070] }, where: (x, z, y, sl) => !S.inPlay(x, z, -3) && sl < 0.7 && y > 0 && y < 30, scale: [1.2, 2.2] });
    S.addTrees('bush', 26, { minDist: 2.6, opt: { leaf: [0x5a8a3a, 0x90b850, 0xe8e078] }, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0 && Math.abs(x) > 7 });
    S.addRocks(26, { where: (x, z, y, sl, lq) => sl > 0.5 && sl < 2 && !lq, scale: [0.5, 1.4], colors: [0xb0aaa8, 0xfff4e0] });
    S.addRocks(40, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 5], minDist: 9, colors: [0xb0aaa8, 0xfff4e0] });
    S.mills = [];
    for (const [x, z, r] of [[-12, 9.5, 0.7], [12, -3.5, -0.6], [-34, -30, 0.6], [38, 8, -0.7], [-30, 34, 0.9]]) { const m = P.windmill(S.game, 7.5); S.addProp(m.group, { x, z, rot: r, collider: S.inPlay(x, z, -2) ? [1.5, 4, 1.5] : null, block: S.inPlay(x, z, -2) ? 2.2 : 0 }); S.mills.push(m); }
    S.updaters.push((dt) => { const k = 0.7 + (S.game.gust ? S.game.gust.k * 3.2 : 0); for (const m of S.mills) m.rotor.rotation.z += dt * k; });
  },
  init(g) {
    gusts(g, { period: 17, dur: 5.5, strength: 11 });
    updrafts(g, [{ x: 1, z: -2.6 }, { x: 7.5, z: 8 }, { x: 0.6, z: 11 }]);   // one current on the road, two beside it for whoever gets pushed
    for (const [x, z] of [[-8, -6.4], [8.5, 6.6], [-6, 16.6], [7, 16.8]]) g.spawnPiece('boulder', x, z);
  },
  spawns: [{ x: -5, z: -27 }, { x: 4, z: -27.5 }], goal: { x: 0, z: 21.6 },
  cam: { x: 0, z: -1.5, dist: 80, yaw: 180 },
  mana: 260, loadout: ['wind', 'bellows', 'vine', 'thorn', 'fire', 'water', 'boulder', 'block'],
  waves: [
    [w('jelly', 4, 1.6, 1, 0, { el: 'wind' }), w('nib', 5, 1, 0, 4)],                        // the first things that fly, few and slow to come
    [w('jelly', 9, 0.65, 0, 0, { el: 'fire' }), w('wing', 3, 1.8, 1, 4)],
    [w('nib', 8, 0.7, 0, 0, { el: 'fire' }), w('ridge', 2, 3, 1, 3)],                         // the first burrowers
    [w('nib', 15, 0.4, 0)],                                                                // a column marching straight through the currents
    [w('wing', 6, 1.0, 1), w('ridge', 2, 2.6, 0, 2), w('jelly', 9, 0.5, 0, 8, { el: 'wind' })],
    [w('brute', 2, 4, 0), w('nib', 12, 0.5, 1, 1, { el: 'wind' }), w('wing', 7, 0.9, 1, 8), w('jellyBig', 3, 2, 0, 12, { el: 'wind' })],
  ],
};
