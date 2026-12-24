// 1 · 霁野原 · 滚石坡 — a meadow road between a high terrace and a river, then one ford. Boulders stand on the terrace's lip with powder behind them, and a string of kegs
// runs down the slope to the roadside: fire at the bottom walks up the hill, and the hill comes down on the road.
// Teaches: seats and orbs, fire on turf, kegs, what a rolling boulder does to a column, deep water beside a ford.
import * as N from 'ningine';
import { ss, lerp, bump, pdist, channel, vista, THEMES, inPlay } from './common.js';
import * as M from '@ningine/assets';
import { kegs } from './region.js';
import { setOut } from './mech.js';
import { level } from '../balance.js';

const T = THEMES.meadow, WL = -0.5, TOP = 6.2;
const river = [[9.5, -36], [7.6, -22], [7.2, -10], [7.6, 0], [6, 6], [1, 8.3], [-8, 9.5], [-22, 8.5]], ford = [1.2, 8.3];
/** the two slides (z of the middle of each), and the three grooves of a slide: boulders wait on the lip above them, behind a timber dam */
const SLIDES = [-15, -5], LANES = [-2.1, 0, 2.1], LIP = -7.1;
/** the west terrace, 0..1: its top leans a little toward the lip (so that what waits there leans on the dam), then the face */
const terrace = (x, z) => ss(-26, -21.5, z) * ss(2, -1.5, z) * (1 - 0.05 * N.sat((x + 10.8) / 3.7)) * ss(-1.8, -6.9, x);
const groove = (x, z) => { let k = 0; for (const z0 of SLIDES) for (const dz of LANES) k = Math.max(k, ss(1.05, 0.45, Math.abs(z - z0 - dz))); return k * ss(-10, -9.2, x) * ss(-1.4, -2.4, x); };   // (each begins behind its boulder: on the bare lip one would creep along the dam and round its end)

export default {
  id: 1, key: 'scree', glyph: 'flora', medal: ['#9be36a', '#2e8a4a'], seed: 17, size: [32, 64], theme: T, ...level('scree'),
  height(x, z, c) {
    const n = c.noise;
    let h = n.fbm2(x * 0.045, z * 0.045, 4) * 0.9 + n.n2(x * 0.016 + 3, z * 0.016) * 0.8 + 0.9;
    h = lerp(h, TOP + n.n2(x * 0.2, z * 0.2) * 0.05, terrace(x, z)) - groove(x, z) * 0.26;   // the west terrace and its slides
    h += bump(x, z, 0, 23, 9) * 1.6;                                      // the shrine's knoll
    h += N.mesa(c, x, z, -8.5, 17, 3.2, 1.6, 1.2) * 3;                     // an outcrop over the far bank
    h = lerp(h, 0.1, bump(x, z, ford[0], ford[1], 9));                     // the banks come down to the ford on both sides
    h = lerp(h, -2.0, channel(river, x, z, 1.7, 3.2));
    h = lerp(h, -0.8, Math.sqrt(bump(x, z, ford[0], ford[1], 6)));         // the ford: a wide shallow plate, deep water to either side of it
    return h + vista(c, x, z, { peak: 40 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.84, 0.66, ny), sand = 1 - ss(WL - 0.1, WL + 0.55, y);
    const path = ss(0.2, 0.6, c.noise.n2(x * 0.07 + 20, z * 0.07)) * ss(3.6, 0.4, Math.abs(x - 1 - Math.sin(z * 0.11) * 0.8)) * ss(9, 6, z) * 0.9 + ss(3.4, 0.6, Math.abs(x)) * ss(9, 12, z) * 0.7;
    o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = Math.min(1, path) * (1 - rock); o[3] = sand * 1.6;
  },
  water: [{ level: WL, flow: (x, z, o) => { const p = pdist(river, x, z); o[0] = p.dx; o[1] = p.dz; }, style: T.water, flowSpeed: 2.4 }],
  decorate(S, c) {
    const n = c.noise, g = S.game, lane = (x, z) => x > -2.5 && x < 5 && z > -31 && z < 12 || Math.abs(x) < 5 && z >= 12, slide = (x, z) => terrace(x, z) > 0.03 && x > -11;
    for (const [x, z, r] of [[-3.4, 20.2, 0.3], [3.4, 20.4, -0.3]]) S.addProp(M.lantern(g, 0xa8f0ff), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
    S.addProp(M.arch(g, 6, 3, true), { x: 0, z: -25.2, rot: 0.1, collider: [[0.5, 1.8, 0.5, -3, 1.8, 0], [0.5, 1.8, 0.5, 3, 1.8, 0]], feet: [[-3, 0, 0.6], [3, 0, 0.6]] }); S.blockers.push({ x: -3, z: -24.9, r: 0.7, s: null }, { x: 3, z: -25.5, r: 0.7, s: null });
    for (const [x, z, h, b] of [[-6.5, -28.5, 2.6, 0.5], [-13, 3.7, 3, 0.35], [6.5, 15.5, 2.2, 0.6]]) S.addProp(M.pillarMesh(g, h, b), { x, z, rot: x, collider: [0.45, h / 2, 0.45], block: 0.75, feet: [[0, 0, 0.7]] });
    S.addGrass(11000, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq) => sl < 0.9 && !lq && y > WL + 0.25 });
    S.addFlowers(460, { where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0 && n.n2(x * 0.09, z * 0.09 + 7) > 0.05 });
    S.addTrees('broadleaf', 9, { rect: inPlay(S, 1), minDist: 5.5, scale: [0.8, 1.15], where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0.3 && !lane(x, z) && !slide(x, z) && (x > -6 || Math.abs(z + 10) > 12) && Math.hypot(x, z - 23) > 7 && Math.hypot(x - 1, z + 28) > 6 && pdist(river, x, z).d > 6 });
    S.addTrees('broadleaf', 34, { seed: 140, minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl, lq) => !S.inPlay(x, z, -2) && sl < 0.5 && !lq && y > 0.2 && y < 14, scale: [1.2, 2] });
    S.addTrees('pine', 60, { minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -8) && sl < 0.8 && y > 6 && y < 40, scale: [1.2, 2.2] });
    S.addTrees('bush', 26, { minDist: 2.5, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0 && !lane(x, z) && !slide(x, z) && !(x < -6 && Math.abs(z + 10) < 12) });
    S.addRocks(22, { where: (x, z, y, sl, lq) => (!lq || lq.depth < 0.5) && sl < 1.4 && !lane(x, z) && !slide(x, z) && !(x < -5 && Math.abs(z + 10) < 13) && Math.hypot(x, z - 23) > 6, scale: [0.4, 1.3] });
    S.addRocks(40, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9 });
  },
  init(g) {
    // each slide: three boulders on the lip behind a timber dam, and a string of kegs from the roadside up the face to the dam's foot — and two more kegs by the ford
    const K = [], B = [];
    for (const z of SLIDES) { K.push({ x: -0.9, z: z + 0.3 }, { x: -3, z: z - 0.2 }, { x: -4.6, z: z + 0.2 }, { x: -6.1, z: z - 0.1 }); B.push({ kind: 'plank', a: [LIP, z - 3.3], b: [LIP, z + 3.3], on: 'edge', pin: true }); for (const dz of LANES) B.push({ kind: 'boulder', x: LIP - 1.25, z: z + dz }); }
    kegs(g, [...K, { x: 1.2, z: 4.6 }, { x: 1.2, z: 12 }]); setOut(g, B);
  },
  nodes: [[-2.5, -19.5, 'fire'], [3.5, 14.5, 'water']],   // ley blossoms: where, and of what
  spawns: [{ x: 1.5, z: -28.5 }], goal: { x: 0, z: 22.6 },
  cam: { x: 0, z: 1.5, dist: 82 },
  // one fire core below each chute, a third over the ford; then they are fed. Nothing is touched once a wave is called
  plan: [
    [['seat', -8.6, -10, 'fire'], ['seat', 4.8, 18.5, 'fire']],
    [['orb', 'fire', -8.6, -10, 1]],
    [['seat', -5, 15.5, 'water'], ['orb', 'fire', -8.6, -10, 1]],
    [['orb', 'fire', 4.8, 18.5, 2], ['orb', 'water', -5, 15.5, 1]],
    [['orb', 'fire', -8.6, -10, 2], ['orb', 'fire', 4.8, 18.5, 2], ['orb', 'water', -5, 15.5, 1]],
  ],
};
