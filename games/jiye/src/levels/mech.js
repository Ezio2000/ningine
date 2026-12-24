// Level mechanics — world systems that make each land play differently, and the set-pieces a level puts out: bridges that are put up again, boulders and timber
// dams made of the same pieces a player builds with, gusts, storms, tides, a far volcano, resonant crystals, the Warden.
// Whatever here gives an element or answers to one does it through the game's exchange (a supply, a release, a fixture that is matter) —
// never by reaching into a piece or a creature itself; and whatever moves something does it by a shove (game.shove, game.blast). What here *makes* an element says so:
// its matter is a source (evolution.js: SCENERY), or — weather — it is one declared by name (`game.source`). Nothing else in a level makes any.
import * as N from 'ningine';
import { EL } from '@ningine/assets';
import { Enemy } from '../enemies.js';
import { Piece, PIECES } from '../pieces.js';
import * as M from '@ningine/assets';
import { SCENERY } from '../evolution.js';
import { Fixture } from '../fixture.js';
import { EVENT } from '../reactions.js';
import { BALANCE as B } from '../balance.js';
/** the figures of everything set down here are BALANCE.fixtures */
const F = B.fixtures;
const { THREE } = N;
const S = N.SPR, TAU = Math.PI * 2;

/** build a bridge along a→b, trimmed to the walkable rims of the two surfaces it joins */
export function spanBridge(game, a, b, o = {}) { return game.addBridge({ ...o, ...N.fitSpan(game.stage, a, b, o) }); }

/**
 * What a level sets out of the pieces a player builds with: boulders on a ledge, a block on a brink, a timber dam across a chute. They are pieces like any other — a dam burns
 * through or is broken by whoever it bars, a blast throws the boulders, a gust starts them rolling — and when a fight is over they are set out again as they were.
 * list: [{kind, x, z, yaw?, dy?}], and for a timber {kind: 'plank', a: [x, z], b: [x, z], pin?: it is made fast at both ends, on?: 'edge' (it stands on its edge: a low wall)} — timbers before what they hold
 */
export function setOut(game, list) {
  const st = game.stage, out = [], up = new THREE.Vector3(0, 1, 0);
  const one = (o) => {
    if (o.kind !== 'plank') return game.spawnPiece(o.kind, o.x, o.z, o.yaw || 0, o.dy || 0);
    const D = PIECES.plank, a = o.a, b = o.b, ya = st.yAt(a[0], a[1]), yb = st.yAt(b[0], b[1]), dx = b[0] - a[0], dz = b[1] - a[1], d = Math.hypot(dx, dz), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.on === 'edge' ? Math.PI / 2 : 0, Math.atan2(-dz, dx), Math.atan2(yb - ya, d), 'YZX'));
    const p = new Piece(game, 'plank', { x: (a[0] + b[0]) / 2, y: (ya + yb) / 2 + (o.on === 'edge' ? D.half[2] : D.half[1]) + 0.02, z: (a[1] + b[1]) / 2 }, 0, { quat: q, len: d + 0.7 }); p.spent = 0; p._triedLink = true;
    if (o.pin) { p.body.setMass(0); p.body.vel.set(0, 0, 0); p.body.ang.set(0, 0, 0); p.anchored = true; }
    game.pieces.push(p); game.navDirty = true; return p;
  };
  const set = () => { for (const p of out) if (p.alive) p.destroy(false); out.length = 0; for (const o of list) out.push(one(o)); };
  // …and as a wave is called, whatever has gone since (a dam that caught the last of a fire, a boulder that rolled off) is made good
  const mend = () => { list.forEach((o, i) => { const p = out[i], x = o.x ?? (o.a[0] + o.b[0]) / 2, z = o.z ?? (o.a[1] + o.b[1]) / 2; if (p.alive && Math.hypot(p.pos.x - x, p.pos.z - z) < 1.6) return; if (p.alive) p.destroy(false); out[i] = one(o); }); };
  set(); game.rests.push(set); game.calls.push(mend); return out;
}

/** a level's wooden bridges are put up again when a fight is over, and what the black water threw across in their place (it holds a way open only while a wave lasts) is gone */
export function rebuildBridges(game) {
  game.rests.push(() => {
    for (const b of [...game.bridges]) if (b.stands && b.alive) { b.alive = false; b.drop(); b.mesh.removeFromParent(); b.stands.restored = false; }
    for (const b of [...game.bridges]) if (!b.alive && b.kind === 'wood' && !b.restored) { b.restored = true; game.addBridge(b.o); game.fx.dust(b.mid.x, b.mid.y, b.mid.z, 8, 0xe0d0b0, 0.9); }
    game.navDirty = true;
  });
}

/** 03 · periodic gusts: they push at everything loose, each thing by its weight and as well as the ground holds it; the whole meadow leans */
export function gusts(game, { period = F.gusts.period, dur = F.gusts.dur, strength = F.gusts.strength, dirs = [[1, 0.15], [-1, 0.1]], first = F.gusts.first } = {}) {
  const st = { t: first, on: 0, k: 0, dir: dirs[0], i: 0, warn: 0 }, wind = game.atm.uniforms.uWind.value, base = wind.clone(), ph = game.stage.physics;
  game.gust = st;
  game.tickers.push((dt) => {
    if (game.phase !== 'wave' && st.on <= 0) { st.k = N.damp(st.k, 0, 3, dt); return; }
    st.t -= dt;
    if (st.on > 0) {
      st.on -= dt; st.k = N.damp(st.k, st.on > 0.6 ? 1 : 0, 3, dt); const f = game.rig.target, d = st.dir;
      for (let i = 0; i < 3; i++) if (game.rng.chance(dt * 30)) { const x = f.x - d[0] * 16 + game.rng.range(-4, 4), z = f.z + game.rng.range(-26, 22), y = game.stage.yAt(x, z); game.fx.p.emit({ pos: [x, (y > -1e8 ? y : f.y) + game.rng.range(0.5, 5), z], count: 1, frame: game.rng.chance(0.7) ? S.streak : S.leaf, blend: 'add', life: [0.7, 1.2], vel: [d[0] * 26, 0.5, d[1] * 26], size: [0.1, 0.2], stretch: 0.14, color: 0xe8fff4, alpha: 0.55, fadeIn: 0.2, fadeOut: 0.4 }); }
      const push = strength * st.k * dt; game.loose(0, 0, 0, 1e4, (t) => { if (!t.sleeping) game.shove(t, d[0] * push, 0, d[1] * push); });   // (what has come to rest is held where it is: it is the first breath of a gust that stirs it, below)
    } else st.k = N.damp(st.k, 0, 3, dt);
    wind.x = N.damp(wind.x, st.k > 0.3 ? st.dir[0] : base.x, 2, dt); wind.y = N.damp(wind.y, st.k > 0.3 ? st.dir[1] : base.y, 2, dt); wind.z = base.z * (1 + st.k * 1.6); wind.w = base.w * (1 + st.k);
    if (st.t <= 1.4 && !st.warn && st.on <= 0) { st.warn = 1; st.dir = dirs[st.i++ % dirs.length]; game.audio.play('gust'); }
    if (st.t <= 0) { st.t = period; st.on = dur; st.warn = 0; game.audio.play('whoosh', 0.6); for (const b of ph.bodies) if (b.invMass > 0) b.wake(); }
  });
  return st;
}

/**
 * 04 · storm: rain keeps everything wet — creatures, ground and pieces alike, and by the same amount; and lightning seeks what stands tallest. A bolt is the same bolt wherever it comes
 * down: a charge let go there, for everything round it to take — a 雷核 grows by it, a 炎核 is half blown up by it, a wet crowd is live — and a blast.
 */
export function storm(game, { period = F.storm.period, wetEvery = F.storm.wetEvery, first = F.storm.first } = {}) {
  const st = { t: first, pending: null }, post = game.app.post;
  // the rain is a supply of the exchange: it falls on the living, on what lies on the ground, and on everything built — a fire core left out in it is an empty seat before long, and then a water core
  st.source = game.source('storm', ['water', 'volt']);   // the sky: a source of rain and of lightning
  st.source.supply({ el: 'water', units: 1, every: wetEvery, first: 0.1, by: st });   // (on everything under it alike)
  /** where the next one comes down: on a stone that calls it, else on the tallest thing built, else near somebody, else anywhere → {x, z, y: how high up it strikes, wide?} */
  const strikeAt = () => {
    if (st.lure && st.lure.t > 0) return { x: st.lure.x, z: st.lure.z, y: st.lure.top, wide: st.lure.wide, by: st.lure };
    let best = null, bh = 2.6;
    for (const p of game.pieces) { if (!p.alive || p.temp) continue; const h = p.elevation() + (p.D.dev === 'pylon' ? 5 : p.D.turret ? 2.4 : p.halfH * 2); if (h > bh) { bh = h; best = p; } }
    if (best && game.rng.chance(0.8)) return { x: best.pos.x, z: best.pos.z, y: best.body.topY() + (best.D.turret ? 1.6 : 0) };
    const live = game.enemies.filter((e) => !e.dead), e = live.length && game.rng.chance(0.6) ? game.rng.pick(live) : null, x = e ? e.pos.x + game.rng.range(-2, 2) : game.rng.range(-game.stage.W / 2 + 3, game.stage.W / 2 - 3), z = e ? e.pos.z + game.rng.range(-2, 2) : game.rng.range(-game.stage.D / 2 + 6, game.stage.D / 2 - 8);
    return { x, z, y: foot(x, z) };
  };
  const foot = (x, z) => { const y = game.stage.yAt(x, z), lq = game.stage.liquidAt(x, z, y); return lq ? lq.level : y; };
  game.tickers.push((dt) => {
    if (game.phase !== 'wave') return; st.t -= dt; if (!st.pending && st.t <= 1.3) st.pending = strikeAt(); if (!st.pending) return;
    const p = st.pending, R = game.fx.rng; if (R.chance(dt * 26)) game.fx.crawl(p.x, p.y, p.z, 2.6, 1, 0xc8b0ff, 0.06); if (R.chance(dt * 14)) game.ribbons.bolt([p.x, p.y + 0.3, p.z], [p.x + R.range(-0.5, 0.5), p.y + R.range(1.2, 2.6), p.z + R.range(-0.5, 0.5)], { width: 0.06, color: 0xe8dcff, life: 0.1, jag: 0.3, forks: 0 });   // the air there is already charged: leaders feel their way up from the ground
    if (st.t > 0) return; st.pending = null; st.t = period * game.rng.range(0.8, 1.2);
    const top = [p.x + game.rng.range(-5, 5), p.y + 46, p.z - 10], y = foot(p.x, p.z), r = p.wide ?? F.storm.r; game.ribbons.bolt(top, [p.x, p.y, p.z], { width: 0.9, color: 0xe8dcff, life: 0.34, jag: 2.2, forks: 3 }); game.ribbons.bolt(top, [p.x, p.y, p.z], { width: 0.4, color: 0xffffff, life: 0.3, jag: 1.4, forks: 0 });
    game.fx.kick(p.x, p.y, p.z, 5, 0xd8d0e8, 18); game.fx.crawl(p.x, p.y, p.z, 5, 7, 0xd8c8ff, 0.12); game.fx.stain('volt', p.x, p.y, p.z, 2.4, 5); game.fx.smoke(p.x, p.y + 0.5, p.z, 4, 1.2, 0x4a4458); game.fx.sparks(p.x, p.y + 0.5, p.z, 26, 0xf0e8ff, 12, 10); game.soundAt(p, 'thunder'); game.shake(0.7);
    post.tint.setRGB(1.12, 1.1, 1.22); game.eng.uiTweens.to(post.tint, { r: 1, g: 1, b: 1 }, 0.6);
    game.area(p.x, y + 0.5, p.z, r, 'volt', game.reactBase * F.storm.dmg, { gauge: F.storm.units, units: F.storm.units, air: true, src: st }); game.blast(p.x, y, p.z, F.storm.outR, F.storm.out); if (p.by) p.by.answered();
  });
  st.id = st.env = 'storm'; game.storm = st; return st;
}

/** 06 · lava tide: the molten level breathes — low roads flood and reopen, re-routing the whole battle. (What the lava does to whatever stands in it is the exchange's affair: lava is a supply of fire) */
export function tide(game, { low = F.tide.low, high = F.tide.high, lowT = F.tide.lowT, highT = F.tide.highT, moveT = F.tide.moveT, first = F.tide.first } = {}) {
  const stg = game.stage, st = { phase: 'low', t: first, off: low, warn: false, navT: 0 };
  const apply = () => stg.setLiquidOffset(0, st.off);
  apply(); stg.nav.rebuildBase();
  game.tide = st;
  game.tickers.push((dt) => {
    if (game.phase === 'wave' || st.phase !== 'low') st.t -= dt;
    if (st.phase === 'low' && st.t < 2.5 && !st.warn) { st.warn = true; game.audio.play('rumble'); game.shake(0.5); if (game.def.erupt) game.def.erupt(game); }
    if (st.t <= 0) { if (st.phase === 'low') { st.phase = 'rise'; st.t = moveT; } else if (st.phase === 'rise') { st.phase = 'high'; st.t = highT; } else if (st.phase === 'high') { st.phase = 'fall'; st.t = moveT; } else { st.phase = 'low'; st.t = lowT; st.warn = false; } }
    const target = st.phase === 'rise' ? N.lerp(high, low, N.Ease.quadInOut(N.sat(st.t / moveT))) : st.phase === 'fall' ? N.lerp(low, high, N.Ease.quadInOut(N.sat(st.t / moveT))) : st.phase === 'high' ? high : low;
    if (Math.abs(target - st.off) > 1e-4) { st.off = target; apply(); st.navT -= dt; if (st.navT <= 0) { st.navT = 0.4; stg.nav.rebuildBase(); game.navDirty = true; } st.moved = true; }
    else if (st.moved) { st.moved = false; stg.nav.rebuildBase(); game.navDirty = true; }
  });
  return st;
}

/**
 * A far volcano that answers each rising tide (a level calls this from `erupt`): a few bombs come down where the column is. A bomb is a boulder like any other — it strikes,
 * rolls, knocks things about — and it is the mountain's fire: a source, declared. at: [x, y, z] of the crater, for the plume
 */
export function eruption(game, at, n = F.volcano.bombs) {
  const g = game, f = g.fx.p, [vx, vy, vz] = at, V = F.volcano;
  g.fx.flame({ pos: [vx, vy, vz], count: 40, life: [1.4, 2.6], speed: [10, 34], dir: [0, 1, 0.1], spread: 0.45, gravity: 10, size: [5, 11], grow: 0.4, color: 0xffe080, colorEnd: 0xe03000 });
  f.emit({ pos: [vx, vy, vz], count: 16, frame: S.smoke, blend: 'alpha', life: [3, 5], speed: [4, 12], dir: [0.2, 1, 0], spread: 0.4, size: [10, 18], grow: 2.4, color: 0x2a2028, alpha: 0.7 });
  for (let i = 0; i < n; i++) g.eng.tweens.delay(1.2 + i * 0.7, () => {
    const live = g.enemies.filter((e) => !e.dead && !e.fly), t = live.length ? g.rng.pick(live).pos : { x: g.rng.range(-8, 8), z: g.rng.range(-18, 14) }, tx = t.x + g.rng.range(-2.5, 2.5), tz = t.z + g.rng.range(-2.5, 2.5), ty = Math.max(0, g.stage.yAt(tx, tz));
    const p = new Piece(g, 'boulder', { x: tx + 12, y: ty + 34, z: tz - 30 }, 0, { life: 9, temp: true }); p.el = 'fire'; p.strikes = g.source('volcano', ['fire']);   // what the mountain throws is the mountain's fire: a source
    p.kineticMul = V.force; const T2 = 1.9; p.body.vel.set(-12 / T2, (ty - (ty + 34)) / T2 + 12 * T2, 30 / T2); p.body.ang.set(4, 2, 3); g.pieces.push(p);
    p.trail = g.ribbons.trail({ width: 0.5, color: 0xff8a30, length: 14, alpha: 0.7 }); const tick = (dt) => { if (!p.alive) { p.trail.dead = true; const i2 = g.tickers.indexOf(tick); if (i2 >= 0) g.tickers.splice(i2, 1); return; } p.trail.push(p.pos.x, p.pos.y, p.pos.z); if (g.fx.rng.chance(dt * 40)) { g.fx.flames(p.pos.x, p.pos.y, p.pos.z, 2, 1.2, 0xffd060, 0xc02800, { life: [0.25, 0.5] }); if (g.fx.rng.chance(0.4)) g.fx.smoke(p.pos.x, p.pos.y, p.pos.z, 1, 0.9, 0x2a2428); } if (p.body.grounded && !p.hit) { p.hit = true; g.fx.explosion(p.pos.x, p.pos.y - 0.5, p.pos.z, 2.6, 0xff6020, 0xffe090); g.area(p.pos.x, p.pos.y, p.pos.z, V.r, 'fire', g.reactBase * V.dmg, { gauge: 2, src: p, air: true }); g.blast(p.pos.x, p.pos.y - 0.3, p.pos.z, V.r, V.out); g.soundAt(p.pos, 'boom'); g.shake(0.6); p.life = Math.min(p.life, 2.5); } }; g.tickers.push(tick);
  });
}

/**
 * 10 · resonant crystals: each is solid with its element, and a source of it. Another that gets into it meets that as it would anywhere — and such a meeting shakes it, as a hard knock does:
 * it rings, and throws all of its own element that is in it at everything round. Then it is still, until that has welled up again.
 */
class Crystal extends Fixture {
  struck(jn) { if (jn > F.crystal.knock) this.shaken = true; }
  onReact(rx, d) { super.onReact(rx, d); if (d.amount >= EVENT) this.shaken = true; }
  ring() {
    const g = this.game, { x, y, z, el } = this, e = EL[el], units = this.vessel.draw(el, 99); this.pulse = 1;
    g.fx.kick(x, y, z, F.crystal.r, 0xd8d0e0, 16); g.fx.m({ pos: [x, y + 1.2, z], count: 22, frame: g.fx.bit(el), blend: el === 'fire' || el === 'volt' ? 'add' : 'alpha', life: [0.4, 0.7], speed: [5.5 * 2.2, 5.5 * 3.2], ringOut: 0.15, drag: 3.2, size: [0.2, 0.38], color: e.hi, colorEnd: e.color, spin: 5 }); g.fx.spray(x, y + 2.4, z, 8, S.shard, e.hi, { speed: [2, 5], size: [0.14, 0.3] }); g.fx.hit(el, x, y + 1.5, z, 2.2); g.soundAt(this.pos, 'shatter', 0.6); g.soundAt(this.pos, 'shot_' + el, 0.7);
    g.area(x, y + 0.5, z, F.crystal.r, el, g.reactBase * F.crystal.dmg, { src: this, dry: true, air: true, lent: { el, units } });
  }
  tick(dt) {
    const g = this.game, m = this.mesh, full = this.vessel.full; if (this.shaken) { this.shaken = false; if (this.vessel.inside(this.el) >= 1) this.ring(); }
    this.pulse = Math.max(0, (this.pulse || 0) - dt * 2.5); const s = 1 + this.pulse * 0.25; m.scale.set(s, 1 + this.pulse * 0.12, s);
    if (full && g.fx.rng.chance(dt * 3)) g.fx.p.emit({ pos: [this.x, this.y + 1.5, this.z], count: 1, frame: S.star, blend: 'alpha', radius: 1.1, life: [0.6, 1.1], speed: [0.2, 0.7], dir: [0, 1, 0], spread: 0.6, size: [0.12, 0.24], color: EL[this.el].hi, spin: 2, fadeIn: 0.3 });   // (one that is ready to ring sheds motes of its element; one that has just rung is still)
  }
}
export function resonators(game, list) {
  const stg = game.stage;
  for (const c of list) {
    const y = stg.yAt(c.x, c.z), mesh = M.resonatorMesh(game, c.el, c.seed ?? (c.x * 7 + c.z) | 0); mesh.position.set(c.x, y - 0.15, c.z); mesh.rotation.y = c.x; stg.root.add(mesh);
    const f = new Crystal(game, { env: 'crystal', mat: SCENERY.crystal[c.el], x: c.x, z: c.z, y, h: 1, reach: 1.4, mark: 1.4, el: c.el, kind: 'reso', mesh });
    stg.physics.add(new N.Body({ shape: 'box', half: [0.7, 1.5, 0.7], mass: 0, pos: [c.x, y + 1.4, c.z], user: f })); stg.blockers.push({ x: c.x, z: c.z, r: 1.1, s: null });
  }
  stg.nav.rebuildBase();
}

/** 11 · the warden: a colossus whose elemental ward keeps changing; it stomps your stonework and calls kin */
export function warden(game, { cycle = ['fire', 'ice', 'volt', 'water', 'flora'], wardEvery = F.warden.wardEvery, stompEvery = F.warden.stompEvery } = {}) {
  const st = { i: 0, ward: 4, stomp: 5 }, src = game.source('warden', cycle);   // the wards it raises it makes: it is a source of those elements, and said to be one
  game.tickers.push((dt) => {
    const boss = game.enemies.find((e) => e.T.boss && !e.dead); if (!boss) return;
    st.ward -= dt; st.stomp -= dt;
    if (st.ward <= 0 && boss.shield <= 0) {
      st.ward = wardEvery; const el = cycle[st.i++ % cycle.length]; boss.raiseWard(el, F.warden.ward, src); boss.innate = null; const P = boss.pos, e = EL[el];
      game.fx.gather(P.x, P.y + 0.4, P.z, 5, 26, game.fx.bit(el), e.color, { lit: el === 'fire' || el === 'volt', lift: 2.4, h: 3, life: 0.55, size: [0.24, 0.44] }); game.fx.kick(P.x, P.y, P.z, 4, 0xd0c8d8, 12); game.soundAt(P, 'ward'); boss.anim.fire('cast');
      for (let k = 0; k < F.warden.kin; k++) { const a = (k / F.warden.kin) * TAU + st.i; const m = new Enemy(game, k === 0 ? 'dash' : 'nib', { x: P.x + Math.cos(a) * 2.6, z: P.z + Math.sin(a) * 2.6, surf: boss.surf }, { el, hpMul: F.warden.kinHp }); game.enemies.push(m); }
    }
    if (st.stomp <= 0 && !boss.frozen && boss.stunT <= 0 && !boss.airborne) {
      st.stomp = stompEvery; const P = boss.pos; boss.anim.fire('attack', { at: { u: 0.5, fn: () => { if (boss.dead) return; game.fx.kick(P.x, P.y, P.z, 7, 0xd8c8a8, 30); game.fx.spray(P.x, P.y + 0.3, P.z, 14, S.chunk, 0x8a7a68, { speed: [3, 8], gravity: 18, size: [0.16, 0.4], spin: 9 }); game.fx.decal(S.crack, P.x, P.y, P.z, 6, 0x2a2018, 4, { alpha: 0.6 }); game.fx.dust(P.x, P.y, P.z, 16, 0xd8c8a8, 1.4); game.shake(1); game.soundAt(P, 'boom', 0.6); game.blast(P.x, P.y, P.z, F.warden.stompR, F.warden.stompOut, F.warden.stompUp, { but: boss }); for (const p of game.pieces) if (p.alive && !p.temp && Math.hypot(p.pos.x - P.x, p.pos.z - P.z) < F.warden.stompDmgR) p.damage(F.warden.stompDmg, boss); } } });
    }
  });
  return st;
}
