// 01 · 霁野原 — rolling meadow, a river with two fords. Teaches: fire / water / lightning, wet enemies, boulders.
import * as N from 'ningine';
import { ss, lerp, bump, mesa, pdist, channel, vista, w, THEMES, inPlay } from './common.js';
import * as P from '../props.js';
import * as M from '../models.js';
import { kegs } from './region.js';

const river = [[-60, -9], [-20, -5], [-8, -1.5], [1.5, -4], [10, -1], [22, -6], [60, -12]];
const fords = [[-8, -1.8], [9.5, -1.4]];
const WL = -0.5, T = THEMES.meadow;

export default {
  id: 1, key: 'meadow', hpScale: 1.8, glyph: 'flora', medal: ['#9be36a', '#2e8a4a'], seed: 11, size: [30, 62], theme: T,
  height(x, z, c) {
    const n = c.noise;
    let h = n.fbm2(x * 0.045, z * 0.045, 4) * 1.5 + n.n2(x * 0.016 + 3, z * 0.016) * 1.6 + 0.6;
    h += bump(x, z, 0, 24, 10) * 1.8;                                // shrine knoll
    h += mesa(c, x, z, -10.5, -18.5, 5.2, 2.2, 2) * 5;                // cliff plateau (splits the approach)
    h += mesa(c, x, z, 10.5, 9.5, 3.6, 1.8, 1.5) * 3.4;               // rock outcrop
    h += ss(6.5, 1.6, Math.abs(z + 13.5 + Math.sin(x * 0.2) * 1.2)) * 2.3;   // a ridge across the approach: a slow climb, then a run down to the river — whoever holds the crest shoots downhill both ways
    const ch = channel(river, x, z, 1.6, 3.4); let bed = -1.75;
    for (const f of fords) bed = lerp(bed, -0.82, bump(x, z, f[0], f[1], 4.6));
    h = lerp(h, bed, ch);
    return h + vista(c, x, z, { peak: 42 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.84, 0.68, ny), sand = 1 - ss(WL - 0.1, WL + 0.55, y);
    const path = ss(0.25, 0.6, c.noise.n2(x * 0.07 + 20, z * 0.07)) * ss(4, 0, Math.abs(x + Math.sin(z * 0.12) * 5) - 2) * 0.9;
    o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = path * (1 - rock); o[3] = sand * 1.6;
  },
  water: [{ level: WL, flow: (x, z, o) => { const p = pdist(river, x, z); o[0] = p.dx; o[1] = p.dz; }, style: T.water, flowSpeed: 2.2 }],
  decorate(S, c) {
    const n = c.noise, g = S.game, lane = (x, z) => Math.abs(x) < 7.5 && z > -30 && z < 30;
    S.addGrass(10500, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > WL + 0.25 });
    S.addFlowers(460, { where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0 && n.n2(x * 0.09, z * 0.09 + 7) > 0.05 });
    S.addTrees('broadleaf', 10, { rect: inPlay(S, 1), minDist: 5.5, scale: [0.8, 1.15], where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0.3 && !lane(x, z) && Math.hypot(x, z - 24) > 8 && Math.hypot(x, z + 27) > 7 && pdist(river, x, z).d > 6 });
    S.addTrees('broadleaf', 34, { seed: 140, minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl, lq) => !S.inPlay(x, z, -2) && sl < 0.5 && !lq && y > 0.2 && y < 14, scale: [1.2, 2] });
    S.addTrees('pine', 60, { minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -8) && sl < 0.8 && y > 6 && y < 40, scale: [1.2, 2.2] });
    S.addTrees('bush', 30, { minDist: 2.5, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0 && !lane(x, z) });
    S.addRocks(24, { where: (x, z, y, sl, lq) => (!lq || lq.depth < 0.5) && sl < 1.4 && !lane(x, z) && Math.hypot(x, z - 24) > 6, scale: [0.4, 1.3] });
    S.addRocks(40, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9 });
    for (const [x, z, r] of [[-3.2, 19.5, 0.3], [3.4, 19.8, -0.3]]) S.addProp(P.lantern(g, 0xa8f0ff), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
    S.addProp(P.arch(g, 4.4, 3.6, true), { x: -1, z: -20.5, rot: 0.15, collider: [[0.5, 1.8, 0.5, -2.2, 1.8, 0], [0.5, 1.8, 0.5, 2.2, 1.8, 0]] }); S.blockers.push({ x: -3.2, z: -20.8, r: 0.7, s: null }, { x: 1.2, z: -20.2, r: 0.7, s: null });
    for (const [x, z, h, b] of [[11.5, -14, 2.6, 0.5], [-12.5, 12, 3, 0.35], [6, 16.5, 2.2, 0.6]]) S.addProp(M.pillarMesh(g, h, b), { x, z, rot: x, collider: [0.45, h / 2, 0.45], block: 0.75 });
  },
  init(g) { kegs(g, [[-3.4, -15.8], [8.3, -15.6], [2.8, 10.2], [-2.8, 4.5]].map(([x, z]) => ({ x, z }))); },   // camp powder kegs beside both roads
  spawns: [{ x: -2.5, z: -27 }, { x: 7.5, z: -26.5 }], goal: { x: 0, z: 21.6 },
  cam: { x: 0, z: 1.5, dist: 80 },
  mana: 160, loadout: ['fire', 'water', 'block', 'boulder'],
  waves: [
    [w('nib', 7, 1.1, 0)],
    [w('nib', 8, 0.8, 0), w('jelly', 6, 0.9, 0, 5, { el: 'fire' })],                         // fire does nothing to a drop of fire: the water core's turn
    [w('nib', 11, 0.7, 1), w('fin', 4, 1.2, 1, 6)],                                          // the other ford — and something that likes the water
    [w('jelly', 20, 0.4, 0, 0, { el: 'water' })],                                           // a tight pack, soaking the road — made for a keg
    [w('brute', 2, 6, 0), w('nib', 12, 0.55, 1, 3), w('jellyBig', 2, 3, 0, 8, { el: 'fire' }), w('fin', 5, 0.8, 0, 11)],
  ],
};
