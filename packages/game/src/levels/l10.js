// 11 · 天穹神木 (the finale) — the crown of the world-tree: bough-borne gardens around the lamp, three rifts, and the Warden.
// Everything at once: all seven elements, aerial swarms, ring-outs, and a colossus whose ward keeps changing.
import * as N from 'ningine';
import { ss, w, THEMES, isle } from './common.js';
import { spanBridge, warden } from './mech.js';
import { springCaps } from './region.js';
import * as P from '../props.js';
import * as M from '../models.js';
const T = THEMES.crown;
const A = [[0, -24, 6]], B = [[-9.5, -9.5, 6]], C = [[9.5, -10, 5.8]], D = [[-6.5, 5.5, 5.4]], E = [[7, 5, 5.2]], G = [[0, 20.5, 7.4]];
const sp = (x, z, y, ny, o, c) => { const rock = ss(0.86, 0.64, ny), gold = ss(0.3, 0.65, c.noise.n2(x * 0.12 + 2, z * 0.12)) * 0.75, dirt = ss(0.2, 0.6, c.noise.n2(x * 0.1, z * 0.1 + 9)) * 0.4; o[0] = (1 - rock) * (1 - gold * 0.6); o[1] = rock * 1.5; o[2] = dirt * (1 - rock); o[3] = gold * (1 - rock) * 0.9; };
const R = [-17, -32, 34, 64];

export default {
  id: 11, tier: 10, key: 'crown', hpScale: 2.05, glyph: 'lamp', medal: ['#ffe9a0', '#c8782a'], seed: 101, size: [32, 64], theme: T, ground: false, groundMesh: false, killY: -30, lamp: 25,
  height: () => -300, splat: sp,
  islands: [isle(A, 2.2, { depth: 10 }), isle(B, 3.6, { depth: 11 }), isle(C, 3.3, { depth: 11 }), isle(D, 4.7, { depth: 12 }), isle(E, 4.5, { depth: 12 }), isle(G, 6, { depth: 16, dome: 1 })],
  decorate(S, c) {
    const n = c.noise, g = S.game, THREE = N.THREE;
    S.addGrass(9000, { colors: T.grass.colors, tip: T.grass.tip, rect: R, where: (x, z, y, sl, lq, surf) => sl < 0.5 && surf.maskFn(x, z) < -0.5 });
    S.addFlowers(420, { rect: R, colors: [0xffffff, 0xffe27a, 0xffc8e0, 0xfff0b0], glow: 0.4, where: (x, z, y, sl, lq, surf) => sl < 0.4 && surf.maskFn(x, z) < -1 && n.n2(x * 0.12, z * 0.12 + 7) > -0.1 });
    S.addTrees('blossom', 6, { rect: R, minDist: 6, scale: [0.6, 0.85], opt: { leaf: [0xd89a2a, 0xf4c84a, 0xfff0a0], canopy: 0.8 }, rimColor: 0xfff8d0, where: (x, z, y, sl, lq, surf) => sl < 0.4 && surf.maskFn(x, z) < -1.2 && surf.maskFn(x, z) > -2.2 && Math.hypot(x, z - 20.5) > 5.5 && Math.hypot(x, z + 24) > 4 && Math.hypot(x + 9.5, z + 9.5) > 3 && Math.hypot(x - 9.5, z + 10) > 3 });
    S.addTrees('bush', 16, { rect: R, minDist: 2.6, opt: { leaf: [0x4a9a4a, 0x90c850, 0xf4e870] }, where: (x, z, y, sl, lq, surf) => sl < 0.5 && surf.maskFn(x, z) < -0.9 && surf.maskFn(x, z) > -2 });
    // the tree itself: a vast trunk beyond the field, boughs cradling every garden, canopy masses overhead
    const bark = N.toon(S.atm, { vertexColors: true, map: S.texs[1], triplanar: 0.5, rim: 0.3 }), parts = [];
    parts.push(P.rootGeo([[0, -70, -62], [-2, -20, -60], [3, 20, -58], [0, 62, -60]], 17, 11));
    const bough = (pts, r0, r1) => parts.push(P.rootGeo(pts, r0, r1));
    bough([[0, -12, -52], [-2, -8, -38], [0, -4.5, -24], [0, -5, -14]], 4.2, 1.6);
    bough([[-6, -14, -50], [-16, -8, -30], [-11, -3.4, -10], [-7.5, -2.6, 4], [-4, -3, 14]], 3.8, 1.2);
    bough([[6, -14, -50], [17, -8, -30], [11, -3.6, -11], [8, -2.8, 4], [4, -3, 14]], 3.8, 1.2);
    bough([[0, -30, -40], [0, -16, -10], [0, -6, 12], [0, -2.5, 21]], 5, 2.2);
    bough([[-11, -3.4, -10], [-20, 2, -4], [-28, 12, 4]], 1.6, 0.3); bough([[11, -3.6, -11], [21, 3, -6], [30, 14, 2]], 1.6, 0.3);
    const tm = new THREE.Mesh(N.merge(parts), bark); tm.castShadow = false; tm.receiveShadow = true; S.root.add(tm);
    const leafTex = N.leafTexture('round', 5), fmat = N.foliageMaterial(S.atm, leafTex, { rimColor: 0xfff8d0, sway: 0.03 }), rng = S.rng;
    const blobs = []; for (let i = 0; i < 26; i++) { const a = rng.next() * 6.28, d = rng.range(26, 70); blobs.push([Math.cos(a) * d * 1.3, rng.range(18, 52) - d * 0.15, -58 + Math.sin(a) * d * 0.5 - 6, rng.range(9, 17)]); }
    for (const [x, y, z, r] of [[-30, 10, 6, 7], [32, 12, 2, 7.5], [-34, 2, 30, 8], [34, 0, 28, 8], [-26, -6, -22, 6], [27, -7, -24, 6]]) blobs.push([x, y, z, r]);
    const can = new THREE.Mesh(N.canopyGeometry(blobs, new N.RNG(8), { cards: 1.1, cardSize: 0.42, colors: [0x2e7a3c, 0x6cba4a, 0xf0e070] }), fmat); can.castShadow = false; can.frustumCulled = false; S.root.add(can);
    const rm = N.toon(S.atm, { vertexColors: true, rim: 0.3 });
    for (const [x, y, z, s] of [[-17, -4, 16, 1], [17.5, -5, 17, 0.9], [-16.5, -2, -24, 0.8], [16, -6, -25, 1.1]]) { const m = new THREE.Mesh(P.skyRockGeo(3 + x, 2.4, 0x7cc05a, [0x5a4030, 0xb08a60]), rm); m.position.set(x, y, z); m.scale.setScalar(s); S.root.add(m); const y0 = y, ph = x; S.updaters.push(() => { m.position.y = y0 + Math.sin(S.eng.time * 0.5 + ph) * 0.5; m.rotation.y = S.eng.time * 0.05 + ph; }); }
    for (const [x, z, r] of [[-3.6, 16, 0.5], [3.6, 16, -0.5]]) S.addProp(P.lantern(g, 0xffe090, 2), { x, z, rot: r, collider: [0.3, 1, 0.3], block: 0.6 });
  },
  init(g) {
    spanBridge(g, [-2, -22], [-8, -11], { kind: 'wood', width: 2.4 });
    spanBridge(g, [2, -22], [8, -11.5], { kind: 'wood', width: 2.4 });
    spanBridge(g, [-9, -8], [-7, 4], { kind: 'stone', width: 2.4 });
    spanBridge(g, [9, -8.5], [7.5, 3.5], { kind: 'stone', width: 2.4 });
    spanBridge(g, [-6, 6.5], [-2, 18.5], { kind: 'wood', width: 2.4 });
    spanBridge(g, [6.5, 6], [2, 18.5], { kind: 'wood', width: 2.4 });
    spanBridge(g, [-8, -9.5], [8, -10], { kind: 'wood', width: 2.2 });
    springCaps(g, [{ x: -7.4, z: -8, out: [1, 0.15] }, { x: 6.8, z: -9.6, out: [-1, 0.1] }, { x: -5, z: 5.5, out: [1, 0] }, { x: 5, z: 5.5, out: [-1, 0] }]);
    warden(g);
  },
  spawns: [{ x: 0, z: -25.5 }, { x: -11, z: -10.5 }, { x: 11, z: -11 }], goal: { x: 0, z: 19.6 },
  cam: { x: 0, z: 1, dist: 86, voidY: 3, bounds: { x0: -6, x1: 6, z0: -18, z1: 14 } },
  mana: 380, loadout: ['fire', 'water', 'volt', 'ice', 'wind', 'flora', 'stone', 'fountain', 'jet', 'bellows', 'bubble', 'vine', 'block'],
  waves: [
    [w('nib', 8, 0.7, 0), w('jelly', 5, 0.8, 1, 2, { el: 'flora' }), w('jelly', 5, 0.8, 2, 4, { el: 'water' })],
    [w('wing', 8, 0.8, 1, 0, { el: 'volt' }), w('nib', 10, 0.6, 0, 1, { el: 'water' }), w('wing', 6, 0.9, 2, 5)],
    [w('horn', 2, 2.4, 0), w('nib', 10, 0.5, 1, 2, { el: 'volt' }), w('jelly', 10, 0.5, 2, 3, { el: 'fire' }), w('hex', 2, 4, 0, 6)],
    [w('brute', 2, 5, 0), w('wing', 10, 0.7, 1, 1, { el: 'ice' }), w('jellyBig', 3, 2.4, 2, 2, { el: 'ice', shield: 'ice' }), w('nib', 12, 0.45, 0, 6, { el: 'flora' })],
    [w('wing', 12, 0.55, 2), w('wing', 12, 0.55, 1, 1, { el: 'volt' }), w('brute', 2, 4, 0, 3, { el: 'fire' }), w('hex', 3, 3, 0, 5), w('jelly', 14, 0.4, 1, 8, { el: 'wind' }), w('ridge', 3, 2.2, 2, 8)],
    [w('boss', 1, 1, 0, 2, { shield: 'stone', shieldMul: 1.6 }), w('nib', 12, 0.6, 1, 6), w('wing', 10, 0.9, 2, 8), w('jelly', 12, 0.6, 1, 18, { el: 'fire' }), w('brute', 2, 6, 2, 22), w('wing', 12, 0.7, 2, 30, { el: 'volt' }), w('hex', 3, 4, 1, 26)],
  ],
};
