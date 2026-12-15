// 01 · 霁野原 — rolling meadow, a river with two fords. Teaches: fire / water / lightning, wet enemies, boulders.
import * as N from 'ningine';
import { ss, lerp, bump, mesa, pdist, channel, vista, w, THEMES } from './common.js';

const river = [[-60, -9], [-22, -5], [-9, -1.5], [2, -4], [12, -1], [24, -6], [60, -12]];
const fords = [[-9.5, -1.8], [11.5, -1.4]];
const WL = -0.5;

export default {
  id: 1, key: 'meadow', glyph: 'flora', medal: ['#9be36a', '#2e8a4a'], seed: 11, size: [36, 62], theme: THEMES.meadow,
  height(x, z, c) {
    const n = c.noise;
    let h = n.fbm2(x * 0.045, z * 0.045, 4) * 1.5 + n.n2(x * 0.016 + 3, z * 0.016) * 1.6 + 0.6;
    h += bump(x, z, 0, 25, 10) * 1.8;                               // shrine knoll
    const m = mesa(c, x, z, -13, -20, 6.5, 2.2, 2.2); h += m * 5.2;   // cliff plateau (splits the approach)
    const m2 = mesa(c, x, z, 13, 9, 4.2, 1.8, 1.6); h += m2 * 3.4;    // rock outcrop
    // river
    const ch = channel(river, x, z, 1.6, 3.4); let bed = -1.75;
    for (const f of fords) bed = lerp(bed, -0.82, bump(x, z, f[0], f[1], 4.6));
    h = lerp(h, bed, ch);
    return h + vista(c, x, z, { peak: 42 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.84, 0.68, ny), sand = 1 - ss(WL - 0.1, WL + 0.55, y);
    const path = ss(0.25, 0.6, c.noise.n2(x * 0.07 + 20, z * 0.07)) * ss(4, 0, Math.abs(x + Math.sin(z * 0.12) * 6) - 2) * 0.9;
    o[0] = 1 - rock; o[1] = rock * 1.5; o[2] = path * (1 - rock); o[3] = sand * 1.6;
  },
  water: [{ level: WL, flow: (x, z, o) => { const p = pdist(river, x, z); o[0] = p.dx; o[1] = p.dz; }, style: THEMES.meadow.water, flowSpeed: 2.2 }],
  decorate(S, c) {
    const n = c.noise, lane = (x, z) => Math.abs(x) < 9 && z > -30 && z < 30;
    S.addGrass(11000, { colors: THEMES.meadow.grass.colors, tip: THEMES.meadow.grass.tip, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > WL + 0.25 });
    S.addFlowers(420, { where: (x, z, y, sl, lq) => sl < 0.4 && !lq && y > 0 && n.n2(x * 0.09, z * 0.09 + 7) > 0.1 });
    S.addTrees('broadleaf', 30, { minDist: 5, where: (x, z, y, sl, lq) => sl < 0.45 && !lq && y > 0.2 && !lane(x, z) && (Math.abs(x) > 12 || n.n2(x * 0.05, z * 0.05) > 0.3) && Math.hypot(x, z - 25) > 7 && Math.hypot(x, z + 28) > 6 });
    S.addTrees('pine', 70, { minDist: 6, rect: [-110, -130, 220, 240], where: (x, z, y, sl) => !S.inPlay(x, z, -4) && sl < 0.8 && y > 1 && y < 40, scale: [1.2, 2.2] });
    S.addTrees('bush', 34, { minDist: 2.5, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 0 && !lane(x, z) });
    S.addRocks(26, { where: (x, z, y, sl, lq) => (!lq || lq.depth < 0.5) && sl < 1.4 && !lane(x, z) && Math.hypot(x, z - 25) > 6, scale: [0.4, 1.4] });
    S.addRocks(40, { rect: [-110, -130, 220, 240], where: (x, z) => !S.inPlay(x, z, -6), scale: [1.5, 4.5], minDist: 9 });
  },
  spawns: [{ x: -4, z: -28 }, { x: 9, z: -27 }], goal: { x: 0, z: 25 },
  cam: { x: 0, z: 6, dist: 78 },
  mana: 220, loadout: ['fire', 'water', 'volt', 'block', 'boulder'],
  waves: [
    [w('nib', 6, 1.1, 0)],
    [w('nib', 6, 0.9, 1), w('dash', 3, 1.4, 0, 4)],
    [w('nib', 8, 0.7, 0), w('nib', 6, 0.8, 1, 2), w('dash', 4, 1, 1, 8)],
    [w('dash', 8, 0.6, 0), w('nib', 10, 0.5, 1, 3), w('brute', 1, 1, 0, 10)],
    [w('nib', 14, 0.45, 0), w('dash', 8, 0.6, 1, 2), w('brute', 2, 3, 1, 8)],
  ],
};
