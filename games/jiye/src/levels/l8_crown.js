// 8 · 天穹神木 · 三道天桥 — the finale. A high root-shelf cut by three dry ravines, each crossed by one wooden bridge; the road zigzags from bridge to bridge. A bridge that
// burns through drops whoever is on it ten metres — the small ones do not get up, and the Warden loses a fifth of himself each time — and the only way out of a ravine is a
// ledge back up to the side they came from. Teaches: everything at once — bridges as the weapon, the Warden's changing wards, kegs, boughs, a prism, perches.
import * as N from 'ningine';
import { ss, lerp, bump, vista, THEMES, inPlay } from './common.js';
import * as M from '@ningine/assets';
import { kegs, stormBoughs, prisms } from './region.js';
import { spanBridge, rebuildBridges, warden } from './mech.js';
import { level } from '../balance.js';

const T = THEMES.crown, TOP = 8, FLOOR = -2, HW = 3.3;
/** the three ravines: where each lies, where its bridge is, and which way the ledge out of it climbs (along its north wall, away from the bridge) */
const RAV = [{ z: -14, bx: -8, dir: 1 }, { z: 0, bx: 8, dir: -1 }, { z: 13.5, bx: -6, dir: 1 }];
const BOUGHS = [{ x: -1, z: -7.5 }, { x: 1.5, z: 6.6 }];
/** a stack beside each bridge: out of reach of whatever walks, and far enough from the road that a stamp does not clear it */
const STACKS = [[-15, -7.2], [15, 6.6], [-13.6, 20.2]];

// Exposed roots follow the steep part of each bank, before it rises into the escape ledge.
// Sink both ends into the wall and keep the upper edge below the deck. Draw all three clefts together.
function rootBanks(S) {
  const roots = [], rng = new N.RNG(S.def.seed + 103);
  for (const { z, bx, dir } of RAV) {
    const root = (size, path) => {
      const pts = path.map(([x, drop, bulge]) => [x * dir, TOP - drop, z - HW - 0.45 + bulge]); roots.push(M.rootGeo(pts, size, 0.085, [0x654356, 0xffd686]));
      const line = N.smoothPts(pts, 5); line.forEach((p, i) => S.keep(p[0] ?? p.x, p[2] ?? p.z, N.lerp(size, 0.085, i / (line.length - 1)) + 0.11));   // (as thick as it is there, knots and all: what hangs from the lip later leaves it room)
    };
    const a = bx * dir, dip = rng.range(1.5, 2.9), fork = rng.range(-1.6, 1.4);
    root(0.72, [[-21, 1, -1], [-15, 0.65, 0], [a - 3, dip, 0.31], [a + 1, 4.2, 0.5], [a + 3, 6.6, -0.4]]);
    root(0.39, [[a - 6, 2, -0.53], [a - 3, dip, 0.34], [a - 1, 1.35, 0.4], [a + 2, 1.7, -0.6]]);
    root(0.76, [[6, 1.2, -1.2], [3, 0.74, 0.18], [fork, dip, 0.25], [a + 3, 1.0, 0.25], [a, 2.8, -0.25]]);
    root(0.41, [[4, 1.2, -0.34], [fork + 1, dip, 0.4], [fork, 3.8, 0.5], [fork - 3, 5, -0.32]]);
    root(0.54, [[17, 1, -1], [13, 0.6, 0.08], [10, 1.2, 0.15], [6, 3.2, -0.55]]);
  }
  S.root.add(new N.THREE.Mesh(N.merge(roots), N.toon(S.atm, { vertexColors: true, map: S.texs[1], triplanar: 0.18, rim: 0.14 })));
}

export default {
  id: 8, key: 'crown', glyph: 'lamp', medal: ['#d8ffe8', '#2a8a6a'], seed: 89, size: [36, 66], theme: T, killY: -40, ...level('crown'),
  keep: BOUGHS.map((b) => [b.x, b.z, 1.8]),
  height(x, z, c) {
    const n = c.noise;
    let h = TOP + n.fbm2(x * 0.05, z * 0.05, 4) * 0.4 + bump(x, z, 0, 25.5, 8) * 1.2;
    for (const [sx, sz] of STACKS) h += N.mesa(c, x, z, sx, sz, 2.1, 0.9, 0.5) * 3.4;
    for (const r of RAV) {
      const dz = z - r.z, inside = ss(HW + 0.7, HW, Math.abs(dz)), u = N.sat((x * r.dir - 3) / 13.5);       // u: how far up its ledge
      h = lerp(h, FLOOR + (TOP + 0.1 - FLOOR) * u * ss(-0.2, -0.9, dz) + n.n2(x * 0.3, z * 0.3) * 0.15 * (1 - u), inside);
    }
    return h + vista(c, x, z, { peak: 40, rise: 12, start: 4 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = Math.min(1, ss(0.86, 0.66, ny) + ss(7, 5.5, y) * 0.7), moss = ss(0.2, 0.6, c.noise.n2(x * 0.09 + 4, z * 0.09)) * 0.6;
    o[0] = (1 - rock) * (1 - moss * 0.5); o[1] = rock * 1.5; o[2] = ss(6, 0, y) * 0.8; o[3] = moss * (1 - rock) * 0.6;
  },
  decorate(S, c) {
    const n = c.noise, g = S.game, brink = (z) => RAV.some((r) => Math.abs(z - r.z) < HW + 2.2), near = (x, z) => RAV.some((r) => Math.hypot(x - r.bx, z - r.z) < 9) || STACKS.some(([sx, sz]) => Math.hypot(x - sx, z - sz) < 5), road = (x, z) => Math.abs(x) < 10 && !brink(z);
    for (const [x, z, r] of [[-3.4, 22.6, 0.3], [3.4, 22.8, -0.3]]) S.addProp(M.lantern(g, 0xc8ffe8), { x, z, rot: r, collider: [0.3, 0.9, 0.3], block: 0.6 });
    for (const [x, z, h, b, rot] of [[3.6, -25, 3, 0.5, 0.4], [-7.4, -28.4, 2.4, 0.8, 2.6]]) S.addProp(M.pillarMesh(g, h, b), { x, z, rot, collider: [[0.5, h / 2, 0.5, 0, h / 2, 0]], block: 0.7, feet: [[0, 0, 0.7]] });   // what is left of a gate, well apart: what comes last through here is as wide as a house
    S.addGrass(9000, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl) => sl < 0.6 && y > 7 });
    S.addFlowers(420, { colors: [0xffffff, 0xc8ffe0, 0xa8f0ff, 0xfff0a0], where: (x, z, y, sl) => sl < 0.4 && y > 7 && n.n2(x * 0.09, z * 0.09 + 7) > 0.05 });
    S.addTrees('broadleaf', 7, { rect: inPlay(S, 1), minDist: 6, scale: [0.9, 1.3], where: (x, z, y, sl) => sl < 0.4 && y > 7 && y < 9.5 && !brink(z) && !near(x, z) && Math.abs(x) > 10.5 && Math.hypot(x, z - 25.5) > 7 });
    S.addTrees('broadleaf', 40, { seed: 150, minDist: 7, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -3) && sl < 0.5 && y > 7 && y < 26 && !brink(z), scale: [1.6, 3] });
    S.addTrees('bush', 20, { minDist: 2.6, where: (x, z, y, sl) => sl < 0.5 && y > 7 && y < 9.5 && !brink(z) && !near(x, z) && !road(x, z) });
    S.addRocks(20, { where: (x, z, y, sl) => y > 7 && y < 9.5 && sl < 1 && !brink(z) && !near(x, z) && !road(x, z) && Math.hypot(x, z - 25.5) > 6, scale: [0.4, 1.2] });
    S.addRocks(26, { where: (x, z, y, sl) => y < 0 && sl < 0.6 && RAV.every((r) => Math.abs(x - r.bx) > 4), scale: [0.5, 1.4], minDist: 4 });
    S.addRocks(40, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9 });
    rootBanks(S);   // after what is scattered (it has always lain where it lies), before the vines (they take the room that is left)
  },
  init(g) {
    for (const r of RAV) spanBridge(g, [r.bx, r.z - 6.5], [r.bx, r.z + 6.5], { kind: 'wood', width: 3.2 });
    rebuildBridges(g);
    kegs(g, RAV.map((r) => ({ x: r.bx + 2.6 * r.dir, z: r.z - HW - 1.6 })));                 // a keg at the near head of each bridge
    stormBoughs(g, BOUGHS);                                                                   // a charged bough on each shelf between the ravines
    prisms(g, [{ a: [6.5, -8.9], b: [-5.5, -6.8] }]);                                         // the old beam-work looks along the first shelf
    warden(g);
  },
  nodes: [[-2.5, -9, 'fire'], [4, 8.6, 'water'], [5, 19.5, 'ice']],   // ley blossoms: where, and of what
  spawns: [{ x: 0, z: -29.5 }], goal: { x: 0, z: 25 },
  cam: { x: 0, z: 1.5, dist: 88, minY: 6 },
  // fire on the stack by each bridge (the bridge burns under them), water and stone by the lamp for whatever the Warden wears; then all of it fed
  plan: [
    [['seat', -15, -7.2, 'fire'], ['seat', 15, 6.6, 'fire'], ['orb', 'fire', -15, -7.2, 1]],
    [['seat', -13.6, 20.2, 'fire'], ['orb', 'fire', -15, -7.2, 1]],
    [['seat', 6, 22.5, 'water'], ['orb', 'fire', 15, 6.6, 2], ['orb', 'fire', -13.6, 20.2, 1]],
    [['seat', 10, 23.5, 'stone'], ['orb', 'stone', 10, 23.5, 2], ['orb', 'fire', -15, -7.2, 1], ['orb', 'fire', -13.6, 20.2, 1], ['orb', 'water', 6, 22.5, 2]],
    [['orb', 'fire', -13.6, 20.2, 2], ['orb', 'stone', 10, 23.5, 2], ['orb', 'water', 6, 22.5, 2], ['seat', -8, 24.5, 'ice'], ['orb', 'ice', -8, 24.5, 2]],
    [['orb', 'fire', 15, 6.6, 1], ['seat', 13.5, 21.5, 'flora'], ['orb', 'flora', 13.5, 21.5, 2], ['orb', 'ice', -8, 24.5, 2], ['seat', -4.5, 27.5, 'volt'], ['orb', 'volt', -4.5, 27.5, 2], ['seat', 4, 28, 'fire'], ['orb', 'fire', 4, 28, 2]],
  ],
};
