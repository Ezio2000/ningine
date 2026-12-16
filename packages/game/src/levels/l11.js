// 08 · 藏灯殿 — indoors: three halls divided by walls with portcullis doorways. Tap a gate to drop or raise it.
// Teaches: routing by hand — funnel the column through the door you have prepared, and switch when a brute starts breaking it down.
import * as N from 'ningine';
import { ss, bump, w, THEMES } from './common.js';
import { gates } from './mech.js';
import * as P from '../props.js';
import * as M from '../models.js';
const T = THEMES.hall, WH = 3.0;
const DA = [-9, 0, 9], DB = [-6.5, 6.5], ZA = -15.5, ZB = 6.5;
const wallD = (x, z) => { // signed distance to the nearest wall face (negative inside a wall)
  let d = Math.min(13.4 - Math.abs(x), z + 29.6, 25.4 - z);
  const door = (xs, zz) => { let gap = 1e9; for (const dx of xs) gap = Math.min(gap, Math.abs(x - dx) - 1.75); return Math.max(Math.abs(z - zz) - 0.95, -gap); };
  return Math.min(d, door(DA, ZA), door(DB, ZB));
};

// raised galleries along both side walls of the middle court, each with a stair down toward the lamp: the hall's high ground
const GH = 1.9, GX = 10.4, GZ0 = -10.6, GZ1 = -2.2, STAIR = 4.2;
const gallery = (x, z) => { const ax = Math.abs(x); if (ax < GX - 2.6) return 0; const side = ss(GX - 2.2, GX - 1.9, ax), top = ss(GZ0 - 0.3, GZ0, z) * ss(GZ1 + 0.3, GZ1, z), stair = z > GZ1 ? Math.max(0, 1 - (z - GZ1) / STAIR) * ss(GX - 0.6, GX - 0.3, ax) * ss(GZ1 + STAIR + 0.2, GZ1 + STAIR, z) : 0; return GH * Math.max(side * top, stair * ss(GX - 2.2, GX - 1.9, ax) ? stair : 0); };

export default {
  id: 8, tier: 11, key: 'hall', hpScale: 2.1, glyph: 'lock', medal: ['#ffd9a0', '#7a4a6a'], seed: 113, size: [30, 62], theme: T, maxSlope: 0.8, meshRes: 0.5,
  height(x, z, c) { const d = wallD(x, z), n = c.noise; return Math.max(ss(0.22, -0.22, d) * (WH + n.n2(x * 0.3, z * 0.3) * 0.12), gallery(x, z)) + n.n2(x * 0.5, z * 0.5) * 0.03 + bump(x, z, 0, 21.6, 5) * 0.25; },
  splat(x, z, y, ny, o, c) {
    const gt = gallery(x, z) > 0.25 && ny > 0.8 && y < GH + 0.4 ? 1 : 0, wall = ss(0.3, 1.2, y) * (1 - gt), aisle = ss(1.9, 1.5, Math.abs(x)) * ss(-16, -14, z) + ss(1.9, 1.5, Math.abs(z + 4.5)) * ss(12.5, 11, Math.abs(x)) * ss(-14, -12, z) * ss(5, 3.5, z), ring = ss(0.5, 0.2, Math.abs(Math.hypot(x, z - 21.6) - 4.2)) + ss(0.4, 0.15, Math.abs(Math.hypot(x, z + 4.5) - 3.3));
    const car = Math.min(1, aisle) * (1 - wall) * (1 - gt); o[0] = (1 - wall) * (1 - car); o[1] = wall * 1.6; o[2] = car * 1.4; o[3] = Math.min(1, ring + gt * ss(GX - 1.35, GX - 1.75, Math.abs(x))) * (1 - wall) * 1.5;
  },
  tint(x, z, y, o, c) { const out = c.border(x, z), v = (0.94 + c.noise.n2(x * 0.05, z * 0.05) * 0.08) * (1 - ss(0.5, 5, out) * 0.6) * (y > 1.5 && !(gallery(x, z) > 0.25 && y < GH + 0.4) ? 0.82 : 1); o[0] = v * 1.03; o[1] = v; o[2] = v * 0.97; },
  vista: 40,
  decorate(S, c) {
    const g = S.game;
    for (const x of DA) S.addProp(P.arch(g, 3.9, 2.7), { x, z: ZA, y: 0 }); for (const x of DB) S.addProp(P.arch(g, 3.9, 2.7), { x, z: ZB, y: 0 });
    const pil = []; for (const x of [-7.5, 7.5]) for (const z of [-11, -4.5, 2]) pil.push({ x, z, y: 0 }); for (const x of [-9, 9]) for (const z of [11, 17]) pil.push({ x, z, y: 0 }); for (const x of [-4.5, 4.5]) pil.push({ x, z: -22, y: 0 });
    S.addInstanced(M.pillarMesh(g, 3.6, 0), pil, { collider: [0.5, 1.8, 0.5], block: 0.8 });
    for (const [x, z] of [[-12.2, -24], [12.2, -24], [-12.2, -10], [12.2, -10], [-12.2, 0], [12.2, 0], [-12.2, 10], [12.2, 10], [-12.2, 19], [12.2, 19], [-3.4, 18.4], [3.4, 18.4], [-4.5, -17.2], [4.5, -17.2], [0, 8.2]]) S.addProp(P.lantern(g, 0xffc878, 1.9), { x, z, y: 0, collider: [0.3, 0.95, 0.3], block: 0.55 });
    S.addTrees('bush', 10, { rect: [-13, -29, 26, 54], minDist: 4, opt: { leaf: [0x3a8a5a, 0x6cc070, 0xd8f08a] }, where: (x, z, y) => y < 0.3 && wallD(x, z) > 0.9 && wallD(x, z) < 1.6 && Math.abs(x) > 3 });
    S.updaters.push(() => { const t = S.eng.time; for (const [x, z] of [[-12.2, -10], [12.2, -10], [-12.2, 10], [12.2, 10], [0, 8.2], [-3.4, 18.4], [3.4, 18.4]]) g.particles.sprite('add', x, 1.6, z, 3.2 + Math.sin(t * 5 + x + z) * 0.25, N.SPR.glow, [1, 0.72, 0.36], 0.22); });
  },
  nodes: [[-4.5, -9], [4.5, 0], [0, 13]],
  init(g) { gates(g, [...DA.map((x) => ({ x, z: ZA })), ...DB.map((x) => ({ x, z: ZB }))], { max: 3 }); },
  spawns: [{ x: -6, z: -26 }, { x: 6, z: -26 }], goal: { x: 0, z: 21.6 },
  cam: { x: 0, z: 1.5, dist: 82 },
  mana: 300, loadout: ['pod', 'bubble', 'fire', 'ice', 'volt', 'stone', 'flora', 'pylon', 'jet', 'block', 'boulder'],
  waves: [
    [w('nib', 8, 0.8, 0), w('nib', 6, 0.9, 1, 3)],
    [w('jelly', 9, 0.55, 1, 0, { el: 'fire' }), w('nib', 8, 0.7, 0, 2, { el: 'water' })],
    [w('horn', 2, 3, 0), w('nib', 12, 0.5, 1, 2), w('hex', 2, 4, 0, 6)],                      // a door is a wall heavy enough to stop a ram
    [w('jelly', 14, 0.4, 0, 0, { el: 'volt' }), w('jelly', 6, 0.5, 1, 5, { el: 'volt' })],    // a race for the doors
    [w('brute', 2, 5, 1), w('ridge', 3, 2.2, 0, 1), w('hex', 3, 3, 1, 4), w('nib', 16, 0.4, 0, 6, { el: 'ice' })],
    [w('brute', 2, 3.5, 0), w('brute', 1, 1, 0, 8, { el: 'ice' }), w('brute', 2, 4, 1, 3), w('jelly', 14, 0.4, 1, 4, { el: 'fire' }), w('nib', 16, 0.4, 0, 6, { el: 'flora' }), w('horn', 3, 2.4, 1, 10), w('hex', 3, 3, 0, 12)],
  ],
};
