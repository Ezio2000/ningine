// 05 · 霜脊 — a knife-edge ridge above the clouds with a frozen tarn. Ice is slick; fire opens holes; the drop is forever.
// Teaches: freeze + shatter with rigid bodies, superconduct, knocking foes off the world, melting traps.
import * as N from 'ningine';
import { ss, lerp, bump, vista, w, THEMES, inPlay } from './common.js';
import { thinIce } from './mech.js';
import { sheerCold } from './region.js';
const T = { ...THEMES.frost, cloudLayers: [{ y: -24, cover: 1.7, opacity: 1, color: 0xc8daf6, shade: 0x7c9cde, scale: 0.016, speed: 0.004, seedOff: 0.3 }, { y: -13, cover: 0.6, opacity: 0.9, color: 0xdce8fa, shade: 0x94b2ea, scale: 0.024, speed: 0.008 }] };
const LV = 5.5, lake = (x, z, n) => ss(8.6, 7.2, Math.hypot((x - 1) * 0.92, (z - 1) * 1.05) + n * 1.2);
const half = (z) => 7.5 + bump(0, z, 0, 1, 16) * 6.5 + bump(0, z, 0, -26, 8) * 3 + bump(0, z, 0, 25, 9) * 3.5;
const cx = (z) => Math.sin(z * 0.09) * 2.2;

export default {
  id: 5, key: 'frost', hpScale: 3, glyph: 'ice', medal: ['#c8f0ff', '#3a78c8'], seed: 53, size: [30, 62], theme: T, killY: -16, vista: 300,
  height(x, z, c) {
    const n = c.noise, nz = n.n2(x * 0.12, z * 0.12), edge = half(z) + n.n2(z * 0.16, x * 0.05) * 1.6 - Math.abs(x - cx(z));
    const top = 6 + n.fbm2(x * 0.06, z * 0.06, 4) * 1.0 + bump(x, z, 0, 24, 8) * 1.4 + bump(x, z, -8.5, -8, 4) * 2.4 + bump(x, z, 10.5, 9, 3.6) * 2.6;
    let h = lerp(top, LV - 0.06, lake(x, z, nz));
    const k = ss(-0.2, 2.6, edge), far = c.border(x, z);                                  // cliff into the cloud sea
    h = lerp(-34 + n.fbm2(x * 0.03, z * 0.03, 3) * 5, h, k) - (1 - k) * ss(0, -6, edge) * 4;
    if (far > 30) h += ss(30, 110, far) * (38 + n.ridge2(x * 0.009, z * 0.009, 4) * 70);       // far peaks
    return h;
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.86, 0.62, ny) + ss(3, 0, y) * 0.6, ice = lake(x, z, c.noise.n2(x * 0.12, z * 0.12)), bare = ss(0.2, 0.6, c.noise.n2(x * 0.1 + 4, z * 0.1)) * 0.55;
    o[0] = (1 - rock) * (1 - ice); o[1] = rock * 1.5; o[2] = bare * (1 - rock) * (1 - ice); o[3] = ice * 1.6;
  },
  water: [{ level: (x, z, c) => (lake(x, z, c.noise.n2(x * 0.12, z * 0.12)) > 0.02 ? LV : -1e9), style: T.water, rect: [-12, -11, 26, 24], res: 0.8 }],
  decorate(S, c) {
    const n = c.noise, onLake = (x, z) => lake(x, z, n.n2(x * 0.12, z * 0.12)) > 0.05;
    S.addGrass(3200, { colors: T.grass.colors, tip: T.grass.tip, height: 0.42, where: (x, z, y, sl, lq) => sl < 0.5 && y > 5 && !onLake(x, z) && n.n2(x * 0.12 + 4, z * 0.12) > 0.05 });
    S.addTrees('pine', 12, { rect: inPlay(S, 1), minDist: 4.5, opt: { leaf: [0x3a6a78, 0x8ab8c8, 0xf4fbff] }, where: (x, z, y, sl) => sl < 0.5 && y > 5.2 && !onLake(x, z) && Math.abs(x - cx(z)) > 4.2 && Math.hypot(x, z - 24) > 7 && Math.hypot(x, z + 27) > 6, scale: [0.9, 1.4], rimColor: 0xffffff });
    S.addTrees('pine', 50, { seed: 240, minDist: 9, rect: [-130, -150, 260, 300], opt: { leaf: [0x3a6a78, 0x8ab8c8, 0xf4fbff] }, where: (x, z, y, sl) => !S.inPlay(x, z, -12) && sl < 0.9 && y > 0 && y < 55, scale: [1.6, 3], rimColor: 0xffffff });
    S.addRocks(26, { where: (x, z, y, sl) => y > 4.5 && sl < 1.6 && !onLake(x, z) && Math.abs(x - cx(z)) > 3.5, scale: [0.5, 1.5], colors: [0x7a88a8, 0xf0f6ff] });
    S.addCrystals(16, { rect: inPlay(S, 1), colors: [0x6ac0f0, 0xf0fcff], emissive: 0x4aa0e0, where: (x, z, y, sl) => y > 5 && sl < 0.7 && !onLake(x, z) && Math.abs(x - cx(z)) > 5, scale: [0.6, 1.3] });
    S.addRocks(46, { rect: [-130, -150, 260, 300], where: (x, z, y) => !S.inPlay(x, z, -10) && y > -5, scale: [2, 6], minDist: 10, colors: [0x7a88a8, 0xf0f6ff] });
  },
  init(g) { thinIce(g, { onIce: (x, z) => lake(x, z, g.stage.noise.n2(x * 0.12, z * 0.12)) > 0.5, level: LV }); sheerCold(g, { braziers: [{ x: -3, z: -16 }, { x: -3.5, z: -8 }, { x: 3, z: 16 }] }); },
  spawns: [{ x: -1.5, z: -27 }, { x: 3, z: -26 }], goal: { x: 0, z: 22 },
  cam: { x: 0, z: 1.5, dist: 80, minY: 3 },
  mana: 270, loadout: ['ice', 'lantern', 'jar', 'ember', 'fire', 'water', 'wind', 'bellows', 'boulder', 'block'],
  waves: [
    [w('jelly', 9, 0.75, 0, 0, { el: 'ice' }), w('nib', 4, 1, 1, 4)],
    [w('jellyBig', 2, 3, 0, 0, { el: 'ice', shield: 'ice' }), w('nib', 8, 0.7, 1, 2, { el: 'ice' })],   // ice wards want fire — and fire is what keeps you warm
    [w('wing', 5, 1.2, 0, 0, { el: 'ice' }), w('ridge', 2, 3, 1, 3)],
    [w('nib', 15, 0.4, 0)],                                                                // straight across the tarn
    [w('brute', 1, 1, 0, 0, { el: 'ice' }), w('brute', 1, 1, 0, 5), w('hex', 2, 4, 1, 3), w('nib', 12, 0.5, 0, 6, { el: 'ice' }), w('wing', 6, 1, 1, 9, { el: 'ice' })],
    [w('brute', 2, 4, 0), w('jellyBig', 3, 2.4, 1, 2, { el: 'ice', shield: 'ice' }), w('jelly', 12, 0.45, 0, 6, { el: 'ice' }), w('wing', 8, 0.8, 1, 10, { el: 'ice' }), w('nib', 14, 0.45, 1, 12, { el: 'ice' })],
  ],
};
