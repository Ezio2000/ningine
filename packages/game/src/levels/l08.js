// 09 · 叠城遗迹 — a sunken road beneath a ruined viaduct. Two layers of battle, one over the other.
// Teaches: height (range, towers, dropping bodies on the road below), burning the scaffold to merge the columns.
import * as N from 'ningine';
import { ss, lerp, bump, mesa, vista, w, THEMES, boxMask, inPlay } from './common.js';
import { spanBridge } from './mech.js';
import { prisms } from './region.js';
import * as P from '../props.js';
import * as M from '../models.js';
const T = THEMES.ruins, DY = 5.3;
const RX = (z) => Math.sin(z * 0.11) * 2.2 - 2, roadD = (x, z) => Math.abs(x - RX(z));
const deckSplat = (x, z, y, ny, o, c) => { const rock = ss(0.9, 0.7, ny), moss = ss(0.25, 0.6, c.noise.n2(x * 0.3, z * 0.3)) * 0.55; o[0] = moss * (1 - rock); o[1] = rock * 1.4; o[2] = 0; o[3] = (1 - rock) * (1 - moss) * 1.4; };
const deck = (cx, cz, hx, hz) => ({ mask: boxMask(cx, cz, hx, hz, 0.3, 0.9), rect: [Math.floor(cx - hx - 3), Math.floor(cz - hz - 3), Math.ceil(hx * 2 + 6), Math.ceil(hz * 2 + 6)], thickness: 1.4, depth: 1.5, skirt: 1.3, flatBottom: 1.25, splat: deckSplat, tint: [1.2, 1.13, 1.02], height: (x, z, c) => DY + c.noise.n2(x * 0.4, z * 0.4) * 0.07 });

export default {
  id: 9, tier: 8, key: 'ruins', hpScale: 1.9, glyph: 'block', medal: ['#ffc890', '#9a5a48'], seed: 83, size: [30, 62], theme: T,
  height(x, z, c) {
    const n = c.noise;
    let h = n.fbm2(x * 0.05, z * 0.05, 4) * 0.9 + 0.9 + n.n2(x * 0.02, z * 0.02 + 6) * 0.8;
    h -= ss(4.8, 1.8, roadD(x, z)) * 1.1;                                              // the sunken road
    h += bump(x, z, 0, 24, 9) * 1.4;
    h += mesa(c, x, z, -9.5, 7, 3.2, 1.5, 1.2) * 3 + mesa(c, x, z, 7.5, -19, 3.2, 1.5, 1.2) * 2.8;
    return h + vista(c, x, z, { peak: 36, rise: 7 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.86, 0.68, ny), road = ss(4.0, 2.0, roadD(x, z)), dirt = ss(0.2, 0.6, c.noise.n2(x * 0.08 + 8, z * 0.08)) * 0.5;
    o[0] = (1 - rock) * (1 - road * 0.85); o[1] = rock * 1.5; o[2] = dirt * (1 - rock) * (1 - road) + road * 0.45; o[3] = road * (1 - rock) * 0.9;
  },
  islands: [deck(-5.6, -7, 8, 2.7), deck(8.4, 4.5, 2.8, 13.2)],
  decorate(S, c) {
    const n = c.noise, g = S.game, road = (x, z) => roadD(x, z) < 4.2, under = (x, z) => (x > -15 && x < 3.6 && Math.abs(z + 7) < 4) || (x > 4.6 && x < 12.2 && Math.abs(z - 4.5) < 14.5);
    S.addGrass(9000, { colors: T.grass.colors, tip: T.grass.tip, where: (x, z, y, sl, lq, surf) => surf === S.groundSurf && sl < 0.5 && !road(x, z) });
    S.addFlowers(320, { colors: [0xffffff, 0xffd27a, 0xff9a70, 0xe8c0ff], where: (x, z, y, sl, lq, surf) => surf === S.groundSurf && sl < 0.4 && !road(x, z) && n.n2(x * 0.1, z * 0.1 + 7) > 0.1 });
    S.addTrees('broadleaf', 8, { rect: inPlay(S, 1), minDist: 6, opt: { leaf: [0x6a7a30, 0xc09a3a, 0xf4d060] }, where: (x, z, y, sl, lq, surf) => surf === S.groundSurf && sl < 0.4 && roadD(x, z) > 6 && !under(x, z) && Math.hypot(x, z - 24) > 8, rimColor: 0xfff0b0, scale: [0.8, 1.1] });
    S.addTrees('broadleaf', 50, { seed: 260, minDist: 8, rect: [-110, -130, 220, 250], opt: { leaf: [0x6a7a30, 0xc09a3a, 0xf4d060] }, where: (x, z, y, sl) => !S.inPlay(x, z, -3) && sl < 0.7 && y > 0 && y < 30, scale: [1.3, 2.3], rimColor: 0xfff0b0 });
    S.addTrees('bush', 22, { minDist: 2.6, opt: { leaf: [0x5a7a30, 0xa0a840, 0xf0e070] }, where: (x, z, y, sl, lq, surf) => surf === S.groundSurf && sl < 0.5 && !road(x, z) && !under(x, z) });
    S.addRocks(20, { where: (x, z, y, sl, lq, surf) => surf === S.groundSurf && sl < 1.5 && !road(x, z) && !under(x, z), scale: [0.4, 1.2], colors: [0xb09a8a, 0xfff0d8] });
    S.addRocks(36, { rect: [-110, -130, 220, 250], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9, colors: [0xb09a8a, 0xfff0d8] });
    // the viaduct's bones: arches over the road, piers under the decks, a low parapet along their edges
    const gy = (x, z) => S.heightFn(x, z), rx = RX(-7);
    S.addProp(P.arch(g, 6, 3.5), { x: rx, z: -7, y: gy(rx, -7) - 0.1 });
    for (const x of [-10.8, 0.7]) S.addProp(P.arch(g, 3.2, 3.5), { x, z: -7, y: gy(x, -7) - 0.1 });
    const piers = []; for (const z of [-5, 0, 5, 10, 15]) for (const sx of [6.3, 10.5]) piers.push({ x: sx, z, y: gy(sx, z) - 0.2 }); for (const x of [-12.9, -8.6, 2]) for (const sz of [-9.1, -4.9]) piers.push({ x, z: sz, y: gy(x, sz) - 0.2 });
    S.addInstanced(M.pillarMesh(g, 4.4, 0), piers, { collider: [0.5, 2.2, 0.5], block: 0.8, surf: S.groundSurf });
    const posts = [], post = N.softBox(0.5, 0.78, 0.5, { bevel: 0.1, seg: 3, noise: n, amp: 0.03 }); N.paint(post, (x, y) => new N.THREE.Color(0xffffff).multiplyScalar(0.8 + 0.2 * N.sat(y + 0.5)));
    for (let x = -13.2; x <= 2; x += 1.5) { if (x > -11) posts.push({ x, z: -9.35, y: DY + 0.3 }); posts.push({ x, z: -4.65, y: DY + 0.3 }); }
    for (let z = -8.2; z <= 17.2; z += 1.5) { if (z > -4.8) posts.push({ x: 5.95, z, y: DY + 0.3 }); posts.push({ x: 10.85, z, y: DY + 0.3 }); }
    S.addInstanced(new N.THREE.Mesh(post, M.stoneMat(g)), posts.map((p) => ({ ...p, rot: p.x * 3 })), {});
    const gx = RX(13.5); S.addProp(P.arch(g, 7, 4.2), { x: gx, z: 13.5, collider: [[0.5, 2, 0.5, -3.5, 2, 0], [0.5, 2, 0.5, 3.5, 2, 0]] }); S.blockers.push({ x: gx - 3.5, z: 13.5, r: 0.8, s: S.groundSurf }, { x: gx + 3.5, z: 13.5, r: 0.8, s: S.groundSurf });
    for (const [x, z, r, b] of [[-10, 17, 0.5, true], [-11, -21, 1.2, true]]) S.addProp(P.arch(g, 4.2, 3.6, b), { x, z, rot: r, collider: [[0.5, 1.8, 0.5, -2.1, 1.8, 0], [0.5, 1.8, 0.5, 2.1, 1.8, 0]], block: 0 });
    for (const [x, z, h, br] of [[-6.5, 20.5, 3, 0.4], [4.6, 20, 2.4, 0.5], [-7.5, -24, 3.4, 0.3], [3.2, -1, 2.2, 0.6], [-7.6, 0.5, 2.8, 0.45], [3.4, -17, 2.6, 0.5]]) S.addProp(M.pillarMesh(g, h, br), { x, z, rot: x, collider: [0.45, h / 2, 0.45], block: 0.75, surf: S.groundSurf });
    for (const [x, z] of [[-3, 20.6], [2.6, 20.8], [-10.6, -15.6], [-14.2, -15.6], [6.6, 23.8], [10.2, 23.8]]) S.addProp(P.lantern(g, 0xffc070), { x, z, collider: [0.3, 0.9, 0.3], block: 0.6, surf: S.groundSurf });
  },
  init(g) {
    g.addBridge({ a: [-12.4, -15.4], b: [-12.4, -8.9], sa: 0, sb: 1, kind: 'stone', width: 2.4, burnable: false });   // west stair
    g.addBridge({ a: [8.4, 23.4], b: [8.4, 16.9], sa: 0, sb: 2, kind: 'stone', width: 2.4, burnable: false });       // south stair
    spanBridge(g, [0, -7], [8, -7], { kind: 'wood', width: 2.2, sa: 1, sb: 2 });                                     // scaffold (burns)
    for (const [x, z] of [[-7, -7], [8.4, 2]]) g.spawnPiece('boulder', x, z);
    prisms(g, [{ a: [-4.8, -22], b: [-1.4, -10] }, { a: [-2.8, 0], b: [0.9, 12] }]);
  },
  spawns: [{ x: -2.4, z: -27, s: 0 }, { x: -10.8, z: -7, s: 1 }], goal: { x: 0, z: 21.6, s: 0 },
  cam: { x: 0, z: 1.5, dist: 82 },
  mana: 300, loadout: ['bastion', 'pod', 'flora', 'jet', 'volt', 'stone', 'stele', 'block', 'boulder', 'plank'],
  waves: [
    [w('nib', 8, 0.8, 0), w('nib', 5, 1, 1, 4)],
    [w('jelly', 9, 0.55, 0, 0, { el: 'flora' }), w('nib', 8, 0.7, 1, 2, { el: 'flora' })],    // they knit themselves back together unless they burn
    [w('ridge', 3, 2.6, 0), w('wing', 5, 1.2, 1, 5)],
    [w('jelly', 13, 0.45, 1, 0, { el: 'volt' })],                                           // all of them on the upper deck
    [w('brute', 2, 5, 0), w('nib', 12, 0.5, 1, 1, { el: 'volt' }), w('hex', 2, 4, 0, 5), w('jellyBig', 2, 2.6, 1, 8, { el: 'flora', shield: 'flora' })],
    [w('brute', 2, 4, 1), w('brute', 2, 4, 0, 2), w('nib', 16, 0.4, 0, 4, { el: 'water' }), w('jelly', 12, 0.45, 1, 6, { el: 'flora' }), w('hex', 3, 3, 0, 10), w('wing', 8, 0.8, 1, 12), w('ridge', 2, 3, 0, 13)],
  ],
};
