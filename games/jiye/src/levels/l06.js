// 06 · 熔心裂谷 — a caldera whose lava breathes. At low tide a basalt causeway cuts straight across; at high tide only the rim road remains.
// Teaches: water vs fire (vaporize), routes that change by themselves, building above the tide line, lava as a weapon.
import { SOURCES } from '../evolution.js';
import * as N from 'ningine';
import { ss, lerp, bump, mesa, pdist, channel, vista, w, THEMES, inPlay } from './common.js';
import { tide } from './mech.js';
import { fuelVents } from './region.js';
import { Piece } from '../pieces.js';
const T = THEMES.ember;
const causeway = [[-3, -22], [-4.5, -10], [-2, -1], [-4, 8], [-2.5, 20]];
const rim = [[3.5, -22], [8.5, -15], [10.5, -6], [10.5, 4], [8.5, 12], [3.5, 20]];
const VOL = [34, -118];

export default {
  id: 6, key: 'ember', hpScale: 1.3, glyph: 'fire', medal: ['#ffb050', '#a02818'], seed: 61, size: [30, 62], theme: T, vista: 300,
  height(x, z, c) {
    const n = c.noise;
    let h = 3 + n.fbm2(x * 0.06, z * 0.06, 4) * 0.8 + bump(x, z, 0, 24, 9) * 1.2;
    // caldera lake
    const lakeD = Math.hypot(x * 0.88, (z + 1) * 0.62) - 10.8 + n.n2(x * 0.14, z * 0.14) * 1.8, lk = ss(1.6, -1.2, lakeD);
    h = lerp(h, -1.6 + n.n2(x * 0.3, z * 0.3) * 0.3, lk);
    h = Math.max(h, lerp(-5, 0.62 + ss(13, 19.5, Math.abs(z + 1)) * 2.5 + n.n2(x * 0.5, z * 0.5) * 0.12, channel(causeway, x, z, 1.5, 1.6)));        // low road
    h = Math.max(h, lerp(-5, 3.1 + n.n2(x * 0.3, z * 0.3) * 0.25, channel(rim, x, z, 2.1, 1.3)));           // high road
    for (const [bx, bz, r, t] of [[-10, -6, 2.6, 2.4], [-10.5, 5, 2.3, 2.8], [3.6, -5, 1.8, 2.6], [4.2, 5, 1.7, 2.2]]) h = Math.max(h, lerp(-5, t, ss(r, r - 1.1, Math.hypot(x - bx, z - bz))));   // basalt stacks
    // far volcano
    const dv = Math.hypot(x - VOL[0], z - VOL[1]); h += ss(95, 12, dv) * 62 - ss(14, 4, dv) * 16;
    return h + vista(c, x, z, { peak: 34, rise: 6 });
  },
  splat(x, z, y, ny, o, c) {
    const rock = ss(0.9, 0.66, ny), ash = ss(0.15, 0.6, c.noise.n2(x * 0.09 + 2, z * 0.09)) * 0.7, hot = ss(1.5, 0.1, y) * 0.9 + ss(0.35, 0.7, c.noise.n2(x * 0.16, z * 0.16 + 9)) * ss(2, 0.6, y) * 0.5;
    const dv = Math.hypot(x - VOL[0], z - VOL[1]), cr = ss(26, 6, dv);
    o[0] = (1 - rock) * (1 - ash); o[1] = rock * 1.4; o[2] = ash * (1 - rock); o[3] = Math.max(hot, cr * 2) * 1.2;
  },
  water: [{ level: 0, kind: 'lava', style: T.water, rise: 1.9, res: 0.9, flow: (x, z, o) => { o[0] = 0.3; o[1] = 0.2; }, flowSpeed: 0.5 }],
  decorate(S, c) {
    const n = c.noise;
    S.addGrass(2600, { colors: T.grass.colors, tip: T.grass.tip, height: 0.4, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 2.4 && n.n2(x * 0.1 + 5, z * 0.1) > 0.1 });
    S.addTrees('dead', 12, { rect: inPlay(S, 1), minDist: 5, where: (x, z, y, sl, lq) => sl < 0.5 && !lq && y > 2.5 && (Math.abs(x) > 12.5 || Math.abs(z) > 21) && pdist(rim, x, z).d > 3.2 && Math.hypot(x, z - 24) > 7 && Math.hypot(x + 3, z + 27) > 6, scale: [1.1, 1.9] });
    S.addTrees('dead', 40, { seed: 210, minDist: 9, rect: [-110, -130, 220, 250], where: (x, z, y, sl) => !S.inPlay(x, z, -4) && sl < 0.8 && y > 2 && y < 30, scale: [1.4, 2.6] });
    S.addRocks(30, { where: (x, z, y, sl, lq) => !lq && y > 1.5 && sl < 1.6 && pdist(rim, x, z).d > 3.2 && pdist(causeway, x, z).d > 2.6, scale: [0.5, 1.5], colors: [0x3a3440, 0x9a8a8c] });
    S.addRocks(50, { rect: [-110, -130, 220, 250], where: (x, z, y) => !S.inPlay(x, z, -6) && y > 1, scale: [2, 6], minDist: 9, colors: [0x3a3440, 0x9a8a8c] });
    S.addCrystals(16, { rect: inPlay(S, 1), colors: [0xff5a1a, 0xffe090], emissive: 0xff7a2a, where: (x, z, y, sl, lq) => !lq && y > 2 && sl < 0.8 && pdist(rim, x, z).d > 3.2 && pdist(causeway, x, z).d > 3 && (Math.abs(x) > 8 || Math.abs(z) > 19), scale: [0.6, 1.3] });
  },
  erupt(g) { // the far cone answers each rising tide; a few bombs land on the field
    const f = g.fx.p, [vx, vz] = VOL, vy = 52;
    g.fx.flame({ pos: [vx, vy, vz], count: 40, life: [1.4, 2.6], speed: [10, 34], dir: [0, 1, 0.1], spread: 0.45, gravity: 10, size: [5, 11], grow: 0.4, color: 0xffe080, colorEnd: 0xe03000 });
    f.emit({ pos: [vx, vy, vz], count: 16, frame: N.SPR.smoke, blend: 'alpha', life: [3, 5], speed: [4, 12], dir: [0.2, 1, 0], spread: 0.4, size: [10, 18], grow: 2.4, color: 0x2a2028, alpha: 0.7 });
    for (let i = 0; i < 3; i++) g.eng.tweens.delay(1.2 + i * 0.7, () => {
      const live = g.enemies.filter((e) => !e.dead && !e.fly), t = live.length ? g.rng.pick(live).pos : { x: g.rng.range(-8, 8), z: g.rng.range(-18, 14) }, tx = t.x + g.rng.range(-2.5, 2.5), tz = t.z + g.rng.range(-2.5, 2.5), ty = Math.max(0, g.stage.yAt(tx, tz));
      const p = new Piece(g, 'boulder', { x: tx + 12, y: ty + 34, z: tz - 30 }, 0, { life: 9, temp: true }); g.exchange.deliver(p, SOURCES.meteor.produce(), 'lava'); p.kineticMul = 2.2; const T2 = 1.9; p.body.vel.set(-12 / T2, (ty - (ty + 34)) / T2 + 12 * T2, 30 / T2); p.body.ang.set(4, 2, 3); g.pieces.push(p);
      p.trail = g.ribbons.trail({ width: 0.5, color: 0xff8a30, length: 14, alpha: 0.7 }); const tick = (dt) => { if (!p.alive) { p.trail.dead = true; const i2 = g.tickers.indexOf(tick); if (i2 >= 0) g.tickers.splice(i2, 1); return; } p.trail.push(p.pos.x, p.pos.y, p.pos.z); if (g.fx.rng.chance(dt * 40)) { g.fx.flames(p.pos.x, p.pos.y, p.pos.z, 2, 1.2, 0xffd060, 0xc02800, { life: [0.25, 0.5] }); if (g.fx.rng.chance(0.4)) g.fx.smoke(p.pos.x, p.pos.y, p.pos.z, 1, 0.9, 0x2a2428); } if (p.body.grounded && !p.hit) { p.hit = true; g.fx.explosion(p.pos.x, p.pos.y - 0.5, p.pos.z, 2.6, 0xff6020, 0xffe090); g.area(p.pos.x, p.pos.y, p.pos.z, 3.4, 'fire', g.reactBase * 2.4, { cargo: [p.vessel.withdraw('fire', Infinity)], gauge: 2, src: p, air: true }); g.stage.physics.explode(p.pos.x, p.pos.y - 0.6, p.pos.z, 4.5, 5, 0.7); g.audio.play('boom'); g.shake(0.6); p.life = Math.min(p.life, 2.5); } }; g.tickers.push(tick);
    });
  },
  init(g) { tide(g, { low: 0, high: 1.65, lowT: 26, highT: 15, moveT: 5, first: 16 }); fuelVents(g, [{ x: 11.5, z: -12 }, { x: 11.5, z: 0 }, { x: -6.5, z: -18 }]); },
  tick(g, dt) { if (g.rng.chance(dt * 5)) { const x = g.rng.range(-13, 13), z = g.rng.range(-20, 16), lq = g.stage.liquidAt(x, z); if (lq && lq.depth > 0.2) { g.fx.flame({ pos: [x, lq.level + 0.1, z], count: 3, life: [0.5, 1], speed: [1, 3.5], dir: [0, 1, 0], spread: 0.3, size: [0.4, 0.9], grow: 0.3, color: 0xffe080, colorEnd: 0xe03000, gravity: 4 }); g.fx.embers(x, lq.level + 0.2, z, 2, 0xffd070, 2.5); } } },
  spawns: [{ x: -3, z: -27 }, { x: 5, z: -26.5 }], goal: { x: 0, z: 21.6 },
  cam: { x: 0, z: 1.5, dist: 80 },
  mana: 280, bot: ['stone', 'water', 'ice', 'wind'],
  waves: [
    [w('nib', 8, 0.8, 0, 0, { el: 'fire' }), w('dash', 4, 1, 1, 4)],
    [w('shell', 2, 3, 0, 0, { shield: 'fire' }), w('nib', 8, 0.7, 1, 3)],
    [w('dash', 10, 0.5, 1, 0, { el: 'fire' }), w('hex', 1, 1, 0, 3), w('nib', 8, 0.6, 0, 4)],
    [w('ray', 9, 0.8, 0, 0, { el: 'fire' })],                                              // over the lava, no matter the tide
    [w('brute', 2, 5, 0, 0, { el: 'fire' }), w('shell', 3, 2.4, 1, 2, { shield: 'fire' }), w('nib', 12, 0.5, 0, 6), w('hex', 2, 4, 1, 8)],
    [w('brute', 3, 3.5, 1, 0, { el: 'fire' }), w('nib', 16, 0.4, 0, 1, { el: 'fire' }), w('shell', 3, 2.5, 0, 6, { shield: 'stone' }), w('ray', 8, 0.8, 1, 9), w('hex', 2, 3, 1, 11)],
  ],
};
