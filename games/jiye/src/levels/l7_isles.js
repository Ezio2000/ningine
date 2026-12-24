// 7 · 浮空群岛 · 坠空 — islands adrift over a cloud sea, joined by bridges. Whatever leaves an island is gone. The first bridge climbs to a high island, where boulders wait
// behind a timber across its head: whoever breaks through lets them down the bridge. Spring caps stand at the rims; awake, they throw outward. Wings ignore all of it.
// Teaches: ring-outs (wind, blasts, caps), sloping bridges as bowling lanes, traps that the column springs by itself, anti-air.
import * as N from 'ningine';
import { ss, isle, pdist, THEMES } from './common.js';
import * as M from '@ningine/assets';
import { updrafts, springCaps, kegs } from './region.js';
import { spanBridge, rebuildBridges, setOut } from './mech.js';
import { level } from '../balance.js';

const T = THEMES.sky;
const A = [[-1, -25, 5.6], [4.6, -23, 4.2]], Bc = [[-8.6, -8.5, 5.6], [-5, -4.5, 4.4]], D = [[1, 8, 6.8], [-5.6, 11.5, 4.6], [6.6, 4.6, 4.4]], E = [[0, 24.5, 6.2]];
/** three small islands nothing walks to: perches */
const PERCH = [[-11.6, 3.4, 3.1], [-9.2, 19.6, 3.1], [6.6, 17.2, 3.6]];
/** the head of the climbing bridge on the high island, and the way it runs: the island leans that way, so that what waits behind the dam rolls down the bridge when it is let go */
const HEAD = [-6.8, -12.6], UP = [-0.34, 0.94];
const lean = (x, z) => 0.3 * N.clamp((x - HEAD[0]) * UP[0] + (z - HEAD[1]) * UP[1], -1, 4.6);
const high = (() => { const I = isle(Bc, 6, { depth: 14, dome: 0.3, amp: 0.25 }), h0 = I.height; I.height = (x, z, c) => h0(x, z, c) + lean(x, z); return I; })();
/** the way they walk: nothing is planted on it */
const WAY = [[-1, -26], [-3, -22], [-6.4, -11.6], [-7.6, -7], [-5.5, -3], [-3.5, 7.5], [0.5, 12], [0, 22.5], [0, 24]], onWay = (x, z) => pdist(WAY, x, z).d < 3.2;
const sp = (x, z, y, ny, o, c) => { const rock = ss(0.86, 0.66, ny), tile = ss(0.25, 0.6, c.noise.n2(x * 0.1 + 3, z * 0.1)) * 0.8; o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = 0; o[3] = tile * (1 - rock); };

export default {
  id: 7, key: 'isles', glyph: 'vortex', medal: ['#a8dcff', '#3a64d0'], seed: 79, size: [34, 66], theme: T, ground: false, groundMesh: false, killY: -30, ...level('isles'),
  height: () => -300, splat: sp,
  islands: [isle(A, 2.4), high, isle(D, 2.6, { depth: 15 }), isle(E, 4, { depth: 13 }), ...PERCH.map((p) => isle([p], 5.3, { depth: 8, wob: 0.8, amp: 0.2 }))],
  decorate(S, c) {
    const n = c.noise, g = S.game, R = [-18, -33, 36, 66], rim = (surf, x, z, a, b) => surf.maskFn(x, z) < a && surf.maskFn(x, z) > b;
    S.addProp(M.arch(g, 4.4, 4, true), { x: 4, z: 25.25, rot: 0.79, collider: [[0.5, 2, 0.5, -2.2, 2, 0], [0.5, 2, 0.5, 2.2, 2, 0]], feet: [[-2.2, 0, 0.6], [2.2, 0, 0.6]] });
    S.addGrass(9000, { colors: T.grass.colors, tip: T.grass.tip, rect: R, where: (x, z, y, sl, lq, surf) => sl < 0.5 && surf.maskFn(x, z) < -0.5 });
    S.addFlowers(360, { rect: R, colors: [0xffffff, 0xffe27a, 0xa8d8ff, 0xffb8d8], where: (x, z, y, sl, lq, surf) => sl < 0.4 && surf.maskFn(x, z) < -1 && n.n2(x * 0.12, z * 0.12 + 7) > 0 });
    S.addTrees('broadleaf', 6, { rect: R, minDist: 6, scale: [0.65, 0.9], where: (x, z, y, sl, lq, surf) => sl < 0.4 && rim(surf, x, z, -1.2, -2.4) && !onWay(x, z) && Math.hypot(x - HEAD[0], z - HEAD[1]) > 7 });
    S.addTrees('bush', 16, { rect: R, minDist: 2.6, where: (x, z, y, sl, lq, surf) => sl < 0.5 && rim(surf, x, z, -0.9, -2.2) && !onWay(x, z) && Math.hypot(x - HEAD[0], z - HEAD[1]) > 7 });
    S.addRocks(12, { rect: R, where: (x, z, y, sl, lq, surf) => rim(surf, x, z, -1, -2.4) && !onWay(x, z) && Math.hypot(x - HEAD[0], z - HEAD[1]) > 7, scale: [0.4, 1.1], colors: [0xb0a8c0, 0xffffff] });
    // drifting rocks all around — the rest of the archipelago
    const rm = N.toon(S.atm, { vertexColors: true, map: S.texs[1], triplanar: 0.2, rim: 0.2 }), items = [[], [], []], rng = S.rng;
    for (let i = 0; i < 46; i++) { const a = rng.next() * 6.28, d = rng.range(30, 150), x = Math.cos(a) * d * 0.9, z = Math.sin(a) * d - 20, y = rng.range(-26, 14) - d * 0.05; if (Math.abs(x) < 24 && z > -40 && z < 40) continue; const s = rng.range(0.8, 3.2), rot = rng.next() * 6.28, far = Math.max(0, 1 - Math.hypot(x, z) / 70); items[i % 3].push({ x: x * (1 + far * 0.8), y: y - 9 - far * 10, z: z * (1 + far * 0.45), s: s * (0.5 + d / 260), rot }); }   // (the near ones keep low and to the side: nothing drifts between the eye and the battle)
    items.forEach((it, v) => { if (it.length) S.root.add(N.instanced(M.skyRockGeo(v + 1, 3 + v), rm, it, { cast: false })); });
    for (const [x, y, z, s] of [[-17.5, -5, 2, 0.8], [17.5, -4, 14, 0.7], [-15.5, -2, 25, 0.62], [16, -8, -22, 0.9]]) { const m = new N.THREE.Mesh(M.skyRockGeo(7 + x, 2.4), rm); m.position.set(x, y, z); m.scale.setScalar(s); m.castShadow = false; S.root.add(m); const y0 = y, ph = x; S.updaters.push(() => { m.position.y = y0 + Math.sin(S.eng.time * 0.5 + ph) * 0.5; m.rotation.y = S.eng.time * 0.04 + ph; }); }
  },
  init(g) {
    spanBridge(g, [-3, -22], [-6.4, -11.6], { kind: 'wood', width: 2.6 });    // the climb to the high island
    spanBridge(g, [-5.5, -3], [-3.5, 7.5], { kind: 'wood', width: 2.4 });     // down to the great island
    spanBridge(g, [0.5, 12], [0, 22.5], { kind: 'stone', width: 2.6 });       // and the last, of stone
    rebuildBridges(g);
    // the trap at the top of the climb: a timber across the bridge's head, three boulders behind it on ground that leans toward the bridge
    const at = (along, side) => [HEAD[0] + UP[0] * along - UP[1] * side, HEAD[1] + UP[1] * along + UP[0] * side], b = (along, side) => { const [x, z] = at(along, side); return { kind: 'boulder', x, z }; };
    setOut(g, [{ kind: 'plank', a: at(1.6, -1.9), b: at(1.6, 1.9), on: 'edge', pin: true }, b(2.9, -1), b(2.9, 1), b(4.6, 0)]);
    springCaps(g, [{ x: -3.3, z: 8.5, out: [-0.6, -0.8] }, { x: 0.8, z: 11.4, out: [0.98, 0.2] }]);   // where each bridge meets the great island: awake, they throw outward, over the rim
    updrafts(g, [{ x: 7.6, z: 2.8 }]);                                        // a current at the east rim: whatever is pushed that far goes up, and mostly over
    kegs(g, [{ x: 3, z: 8.6 }]);
  },
  nodes: [[4, 5.5, 'volt'], [-3.5, 26.5, 'wind']],   // ley blossoms: where, and of what
  spawns: [{ x: -1, z: -26 }, { x: 5, z: -24, fly: true }], goal: { x: 0, z: 22.8 },
  cam: { x: 0, z: 2, dist: 86, voidY: 2, bounds: { x0: -6, x1: 6, z0: -18, z1: 16 } },
  // every core on a perch: two of lightning by the last bridge (they wake the cap there, and reach the wings), fire over the descent (the bridge burns), stone across from it.
  // (Fire is kept well away from the lightning, and no orb of wind is thrown on a rock this small: either would clear the perch)
  plan: [
    [['seat', 5.9, 17.2, 'volt'], ['seat', 7.4, 17.3, 'volt'], ['seat', -11.6, 3.4, 'fire'], ['orb', 'volt', 6.65, 17.25, 1]],
    [['orb', 'volt', 6.65, 17.25, 1], ['orb', 'fire', -11.6, 3.4, 1]],
    [['orb', 'volt', 6.65, 17.25, 2], ['seat', -9.2, 19.6, 'stone']],
    [['orb', 'volt', 6.65, 17.25, 1], ['orb', 'stone', -9.2, 19.6, 1], ['orb', 'fire', -11.6, 3.4, 1]],
    [['orb', 'fire', -11.6, 3.4, 2], ['orb', 'stone', -9.2, 19.6, 2], ['orb', 'volt', 6.65, 17.25, 1]],
    [['orb', 'volt', 6.65, 17.25, 2], ['orb', 'stone', -9.2, 19.6, 2], ['orb', 'fire', -11.6, 3.4, 2]],
  ],
};
