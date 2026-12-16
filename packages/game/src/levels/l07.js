// 07 · 浮空群岛 — islands adrift above a cloud sea, stitched together by bridges. Flyers ignore them; everyone else can be thrown off.
// Teaches: aerial threats, bridge control (burn / build), wind & boulders as ring-out tools.
import * as N from 'ningine';
import { ss, w, THEMES, isle } from './common.js';
import { spanBridge } from './mech.js';
import { updrafts } from './region.js';
import * as P from '../props.js';
import * as M from '../models.js';
const T = THEMES.sky;
const A = [[-1, -24, 6.4], [5.5, -22, 4.6]], B = [[-7.5, -9, 6.2], [-3, -5.5, 4.6]], C = [[9, -8.5, 4.9]], D = [[1, 9.5, 7.2], [-6, 12.5, 4.8], [6.5, 5.5, 4.4]], E = [[0, 24.5, 6.2]];
const sp = (x, z, y, ny, o, c) => { const rock = ss(0.86, 0.66, ny), tile = ss(0.25, 0.6, c.noise.n2(x * 0.1 + 3, z * 0.1)) * 0.8; o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = 0; o[3] = tile * (1 - rock); };

export default {
  id: 7, key: 'sky', hpScale: 2.9, glyph: 'vortex', medal: ['#a8dcff', '#3a64d0'], seed: 71, size: [32, 64], theme: T, ground: false, groundMesh: false, killY: -30,
  height: () => -300, splat: sp,
  islands: [isle(A, 6), isle(B, 4.2), isle(C, 5.4, { depth: 9 }), isle(D, 2.4, { depth: 15 }), isle(E, 3.8, { depth: 13 })],
  decorate(S, c) {
    const n = c.noise, g = S.game;
    S.addGrass(9000, { colors: T.grass.colors, tip: T.grass.tip, rect: [-17, -32, 34, 64], where: (x, z, y, sl, lq, surf) => sl < 0.5 && surf.maskFn(x, z) < -0.5 });
    S.addFlowers(360, { rect: [-17, -32, 34, 64], colors: [0xffffff, 0xffe27a, 0xa8d8ff, 0xffb8d8], where: (x, z, y, sl, lq, surf) => sl < 0.4 && surf.maskFn(x, z) < -1 && n.n2(x * 0.12, z * 0.12 + 7) > 0 });
    S.addTrees('broadleaf', 7, { rect: [-17, -32, 34, 64], minDist: 6, scale: [0.65, 0.9], where: (x, z, y, sl, lq, surf) => sl < 0.4 && surf.maskFn(x, z) < -1.2 && surf.maskFn(x, z) > -2.4 && Math.hypot(x, z - 24.5) > 4.5 && Math.hypot(x + 1, z + 24) > 4 });
    S.addTrees('bush', 18, { rect: [-17, -32, 34, 64], minDist: 2.6, where: (x, z, y, sl, lq, surf) => sl < 0.5 && surf.maskFn(x, z) < -0.9 && surf.maskFn(x, z) > -2.2 });
    S.addRocks(14, { rect: [-17, -32, 34, 64], where: (x, z, y, sl, lq, surf) => surf.maskFn(x, z) < -1 && surf.maskFn(x, z) > -2.4, scale: [0.4, 1.1], colors: [0xb0a8c0, 0xffffff] });
    for (const [x, z, r] of [[-4.5, -20.5, 0.4], [6, 20.5, 2.4]]) S.addProp(P.arch(g, 4.4, 4, true), { x, z, rot: r, collider: [[0.5, 2, 0.5, -2.2, 2, 0], [0.5, 2, 0.5, 2.2, 2, 0]], block: 0 });
    // drifting rocks all around — the rest of the archipelago
    const rm = N.toon(S.atm, { vertexColors: true, rim: 0.3 }), items = [[], [], []], rng = S.rng;
    for (let i = 0; i < 46; i++) { const a = rng.next() * 6.28, d = rng.range(30, 150), x = Math.cos(a) * d * 0.9, z = Math.sin(a) * d - 20, y = rng.range(-26, 14) - d * 0.05; if (Math.abs(x) < 24 && z > -40 && z < 40) continue; items[i % 3].push({ x, y, z, s: rng.range(0.8, 3.2) * (1 + d / 90), rot: rng.next() * 6.28 }); }
    items.forEach((it, v) => { if (it.length) { const m = N.instanced(P.skyRockGeo(v + 1, 3 + v), rm, it, { cast: false }); S.root.add(m); } });
    for (const [x, y, z, s] of [[-17, -5, 0, 1.1], [17.5, -3, 3, 0.9], [-15, 0, 24, 0.8], [15.5, -8, -19, 1.2]]) { const m = new N.THREE.Mesh(P.skyRockGeo(7 + x, 2.4), rm); m.position.set(x, y, z); m.scale.setScalar(s); m.castShadow = false; S.root.add(m); const y0 = y, ph = x; S.updaters.push(() => { m.position.y = y0 + Math.sin(S.eng.time * 0.5 + ph) * 0.5; m.rotation.y = S.eng.time * 0.04 + ph; }); }
  },
  init(g) {
    spanBridge(g, [-3, -22], [-6, -10], { kind: 'wood', width: 2.3 });
    spanBridge(g, [6, -21], [9, -9], { kind: 'stone', width: 2.3 });
    spanBridge(g, [-4, -6], [-2, 8], { kind: 'wood', width: 2.3 });
    spanBridge(g, [9, -8], [7, 5], { kind: 'wood', width: 2.3 });
    spanBridge(g, [0.5, 11], [0, 23], { kind: 'stone', width: 2.6 });
    updrafts(g, [{ x: -2.8, z: -8.6 }, { x: 2.6, z: 12.8 }]);   // rim currents beside two bridge-heads
  },
  spawns: [{ x: -1, z: -25 }, { x: 5.5, z: -23, fly: true }], goal: { x: 0, z: 22.6 },
  cam: { x: 0, z: 2, dist: 84, voidY: 2, bounds: { x0: -6, x1: 6, z0: -18, z1: 16 } },
  mana: 300, loadout: ['jet', 'stele', 'wind', 'bellows', 'volt', 'pylon', 'stone', 'plank', 'boulder', 'block'],
  waves: [
    [w('nib', 8, 0.8, 0), w('jelly', 5, 1.3, 1, 3, { el: 'wind' })],
    [w('jelly', 8, 0.7, 0, 0, { el: 'water' }), w('wing', 5, 1.1, 1, 3)],
    [w('horn', 1, 1, 0), w('nib', 10, 0.6, 0, 3), w('wing', 5, 1, 1, 6, { el: 'volt' })],     // a ram on an island: give it something to run at, near an edge
    [w('wing', 9, 0.7, 1), w('jelly', 4, 0.9, 1, 3, { el: 'wind' })],                         // nothing but wings
    [w('brute', 2, 5, 0), w('hex', 2, 4, 0, 3), w('nib', 12, 0.5, 0, 4), w('wing', 8, 0.8, 1, 6, { el: 'ice' })],
    [w('brute', 2, 4, 0), w('wing', 10, 0.65, 1, 2), w('jelly', 12, 0.45, 0, 6, { el: 'water' }), w('wing', 6, 0.8, 1, 8, { el: 'volt' }), w('hex', 2, 3, 0, 10)],
  ],
};
