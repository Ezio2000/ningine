// Level mechanics — world systems that make each land play differently: gusts, storms, thin ice, lava tides, resonant crystals, a boss.
// Whatever here gives an element or answers to one does it through the game's exchange (a supply, a release, a node, a sheet over the ground) —
// never by reaching into a piece or a creature itself. And whatever here *makes* an element says so: it is a source, declared by name
// (`game.source`) with the elements it may make. Nothing else in a level makes any.
import * as N from 'ningine';
import { EL } from '@ningine/assets';
import { Enemy } from '../enemies.js';
import * as M from '@ningine/assets';
const { THREE } = N;
const S = N.SPR, TAU = Math.PI * 2;
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const e2 = (el) => EL[el].hi;
const _v = new THREE.Vector3();

/** build a bridge along a→b, trimmed to the walkable rims of the two surfaces it joins */
export function spanBridge(game, a, b, o = {}) {
  const st = game.stage, nav = game.nav, sa = o.sa !== undefined ? st.walkSurfaces[o.sa] : game.surfAt(a[0], a[1]), sb = o.sb !== undefined ? st.walkSurfaces[o.sb] : game.surfAt(b[0], b[1]);
  let ta = 0, tb = 1; const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 0.25);
  for (let i = 0; i <= n; i++) { const t = i / n; if (nav.walkable(sa, N.lerp(a[0], b[0], t), N.lerp(a[1], b[1], t)) && sa.heightAt(N.lerp(a[0], b[0], t), N.lerp(a[1], b[1], t)) > -1e8) ta = t; else break; }
  for (let i = n; i >= 0; i--) { const t = i / n; if (nav.walkable(sb, N.lerp(a[0], b[0], t), N.lerp(a[1], b[1], t)) && sb.heightAt(N.lerp(a[0], b[0], t), N.lerp(a[1], b[1], t)) > -1e8) tb = t; else break; }
  const back = 0.15 / L; ta = Math.max(0, ta - back); tb = Math.min(1, tb + back);
  return game.addBridge({ ...o, a: [N.lerp(a[0], b[0], ta), N.lerp(a[1], b[1], ta)], b: [N.lerp(a[0], b[0], tb), N.lerp(a[1], b[1], tb)], sa: st.walkSurfaces.indexOf(sa), sb: st.walkSurfaces.indexOf(sb) });
}

/** 03 · periodic gusts: shove rigid bodies, flyers and light walkers; the whole meadow leans */
export function gusts(game, { period = 16, dur = 5, strength = 10, dirs = [[1, 0.15], [-1, 0.1]], first = 9 } = {}) {
  const st = { t: first, on: 0, k: 0, dir: dirs[0], i: 0, warn: 0 }, wind = game.atm.uniforms.uWind.value, base = wind.clone(), ph = game.stage.physics;
  ph.windFn = (b, h) => { if (st.k < 0.05) return; const a = (st.k * strength * (b.shape === 'sphere' ? 1 : 0.3)) / Math.max(1, b.mass * 0.22); b.vel.x += st.dir[0] * a * h; b.vel.z += st.dir[1] * a * h; };
  game.gust = st;
  game.tickers.push((dt) => {
    if (game.phase !== 'wave' && st.on <= 0) { st.k = N.damp(st.k, 0, 3, dt); return; }
    st.t -= dt;
    if (st.on > 0) {
      st.on -= dt; st.k = N.damp(st.k, st.on > 0.6 ? 1 : 0, 3, dt); const f = game.rig.target, d = st.dir;
      for (let i = 0; i < 3; i++) if (game.rng.chance(dt * 30)) { const x = f.x - d[0] * 16 + game.rng.range(-4, 4), z = f.z + game.rng.range(-26, 22), y = game.stage.yAt(x, z); game.fx.p.emit({ pos: [x, (y > -1e8 ? y : f.y) + game.rng.range(0.5, 5), z], count: 1, frame: game.rng.chance(0.7) ? S.streak : S.leaf, blend: 'add', life: [0.7, 1.2], vel: [d[0] * 26, 0.5, d[1] * 26], size: [0.1, 0.2], stretch: 0.14, color: 0xe8fff4, alpha: 0.55, fadeIn: 0.2, fadeOut: 0.4 }); }
      for (const e of game.enemies) { if (e.dead || e.T.boss) continue; const a = (strength * st.k * (e.fly ? 0.9 : e.airborne ? 0.8 : 0.42)) / Math.max(0.7, e.mass); e.vel.x += d[0] * a * dt; e.vel.z += d[1] * a * dt; }
    } else st.k = N.damp(st.k, 0, 3, dt);
    wind.x = N.damp(wind.x, st.k > 0.3 ? st.dir[0] : base.x, 2, dt); wind.y = N.damp(wind.y, st.k > 0.3 ? st.dir[1] : base.y, 2, dt); wind.z = base.z * (1 + st.k * 1.6); wind.w = base.w * (1 + st.k);
    if (st.t <= 1.4 && !st.warn && st.on <= 0) { st.warn = 1; st.dir = dirs[st.i++ % dirs.length]; game.audio.play('gust'); }
    if (st.t <= 0) { st.t = period; st.on = dur; st.warn = 0; game.audio.play('whoosh', 0.6); for (const b of ph.bodies) if (b.invMass > 0 && b.shape === 'sphere') b.wake(); }
  });
  return st;
}

/** 04 · storm: rain keeps everything wet — creatures, ground and pieces alike, and by the same amount; lightning seeks the tallest thing you built and supercharges it */
export function storm(game, { period = 10, wetEvery = 2.2, first = 7 } = {}) {
  const st = { t: first, pending: null }, post = game.app.post;
  // the rain is a supply of the exchange: it falls on the living (a little), on the ground, and on everything built — a fire core left out in it is an empty seat before long, and then a water core
  st.source = game.source('storm', ['water', 'volt']);   // the sky: a source of rain and of lightning
  st.source.supply({ el: 'water', units: 1, every: wetEvery, first: 0.1, by: st });   // (on everything under it alike)
  const strikeAt = () => {
    if (st.lure && st.lure.t > 0) return { x: st.lure.x, z: st.lure.z, y: st.lure.top, ward: st.lure };
    let best = null, bh = 2.6;
    for (const p of game.pieces) { if (!p.alive || p.temp) continue; const h = p.elevation() + (p.D.dev === 'pylon' ? 5 : p.D.turret ? 2.4 : p.halfH * 2); if (h > bh) { bh = h; best = p; } }
    if (best && game.rng.chance(0.8)) return { x: best.pos.x, z: best.pos.z, y: best.body.topY() + (best.D.turret ? 1.6 : 0), rod: best };
    const live = game.enemies.filter((e) => !e.dead); if (live.length && game.rng.chance(0.6)) { const e = game.rng.pick(live); return { x: e.pos.x + game.rng.range(-2, 2), z: e.pos.z + game.rng.range(-2, 2) }; }
    return { x: game.rng.range(-game.stage.W / 2 + 3, game.stage.W / 2 - 3), z: game.rng.range(-game.stage.D / 2 + 6, game.stage.D / 2 - 8) };
  };
  game.tickers.push((dt) => {
    if (game.phase !== 'wave') return; st.t -= dt;
    if (!st.pending && st.t <= 1.3) { const p = strikeAt(); if (p.y === undefined) { const y = game.stage.yAt(p.x, p.z), lq = game.stage.liquidAt(p.x, p.z, y); p.y = lq ? lq.level : y; } st.pending = p; }
    if (st.pending) { const p = st.pending, R = game.fx.rng; if (R.chance(dt * 26)) game.fx.crawl(p.x, p.y, p.z, 2.6, 1, 0xc8b0ff, 0.06); if (R.chance(dt * 14)) game.ribbons.bolt([p.x, p.y + 0.3, p.z], [p.x + R.range(-0.5, 0.5), p.y + R.range(1.2, 2.6), p.z + R.range(-0.5, 0.5)], { width: 0.06, color: 0xe8dcff, life: 0.1, jag: 0.3, forks: 0 }); }   // the air there is already charged: leaders feel their way up from the ground
    if (st.t <= 0 && st.pending) {
      const p = st.pending; st.pending = null; st.t = period * game.rng.range(0.8, 1.2);
      const top = [p.x + game.rng.range(-5, 5), p.y + 46, p.z - 10]; game.ribbons.bolt(top, [p.x, p.y, p.z], { width: 0.9, color: 0xe8dcff, life: 0.34, jag: 2.2, forks: 3 }); game.ribbons.bolt(top, [p.x, p.y, p.z], { width: 0.4, color: 0xffffff, life: 0.3, jag: 1.4, forks: 0 });
      game.fx.kick(p.x, p.y, p.z, 5, 0xd8d0e8, 18); game.fx.crawl(p.x, p.y, p.z, 5, 7, 0xd8c8ff, 0.12); game.fx.stain('volt', p.x, p.y, p.z, 2.4, 5); game.fx.smoke(p.x, p.y + 0.5, p.z, 4, 1.2, 0x4a4458); game.fx.sparks(p.x, p.y + 0.5, p.z, 26, 0xf0e8ff, 12, 10); game.audio.play('thunder'); game.shake(0.7);
      post.tint.setRGB(1.12, 1.1, 1.22); game.eng.uiTweens.to(post.tint, { r: 1, g: 1, b: 1 }, 0.6);
      game.area(p.x, p.y - (p.rod ? p.rod.elevation() + 1.5 : p.ward ? 2.2 : 0), p.z, p.ward ? 7.5 : 5, 'volt', game.reactBase * (p.ward ? 2.2 : 1.8), { gauge: 2, air: true, src: st });
      if (p.ward) { p.ward.hit(); return; }
      if (p.rod) { for (const q of game.pieces) if (q.alive && q.D.turret && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < 3.2) { q.boost = 8; game.fx.arcs(q.pos.x, q.pos.y + 1.4, q.pos.z, 1.2, 3, 0xe8dcff, 0.08, 0.2); } }
      else for (const q of game.pieces) if (q.alive && !q.temp && Math.hypot(q.pos.x - p.x, q.pos.z - p.z) < 2.4) q.damage(70, st);
      game.blast(p.x, p.y, p.z, 3.5, p.rod ? 0.6 : 3.5);   // where it strikes it is a blast like any other: what is loose there is thrown, whatever it is
    }
  });
  st.id = st.env = 'storm'; game.storm = st; return st;
}

/** 05 · thin ice: a frozen lake that is slick to walk on; fire melts holes that swallow whatever slides in. The lake is a sheet over the ground: nothing lies on it, and fire that reaches the ground there goes to the ice */
export function thinIce(game, { onIce, level, holeLife = 7 }) {
  const stg = game.stage, wo = stg.waters[0], holes = [], U = wo.mesh.material.uniforms.uHoles.value; wo.solid = true; stg.physics.fluid = null;
  stg.groundSurf.frictionAt = (x, z) => (onIce(x, z) && stg.slopeAt(x, z) < 0.12 && !holes.some((h) => Math.hypot(x - h.x, z - h.z) < h.r) ? 0.1 : 1);
  game.navStampers.push((g, nav) => { for (const h of holes) nav.stamp(stg.groundSurf, h.x, h.z, h.r + 0.4, 40, null); });
  game.ground.sheet({ covers: onIce, land: (x, z, r, el) => { if (el === 'fire') game.meltAt(x, z, Math.min(2.6, r * 0.85)); } });
  game.meltAt = (x, z, r) => {
    if (!onIce(x, z)) return; for (const h of holes) if (Math.hypot(h.x - x, h.z - z) < h.r * 0.7) { h.t = holeLife; h.R = Math.max(h.R, r); return; }
    if (holes.length >= 6) return; holes.push({ x, z, r: 0.2, R: r, t: holeLife }); game.navDirty = true; game.audio.play('shatter', 0.7); game.fx.splash(x, level, z, 1.6);
    game.fx.p.emit({ pos: [x, level + 0.2, z], count: 16, frame: S.shard, life: [0.5, 1], speed: [2, 6], dir: [0, 1, 0], spread: 0.9, gravity: 16, size: [0.2, 0.5], color: 0xdaf6ff, spin: 9 });
  };
  game.tickers.push((dt) => {
    for (let i = holes.length - 1; i >= 0; i--) {
      const h = holes[i]; h.t -= dt; h.r = N.damp(h.r, h.t < 1.2 ? 0 : h.R, 3, dt); if (h.t <= 0) { holes.splice(i, 1); game.navDirty = true; continue; }
      if (game.rng.chance(dt * 4)) game.fx.p.emit({ pos: [h.x, level + 0.1, h.z], count: 1, frame: S.bubble, life: [0.6, 1], speed: [0.2, 0.8], dir: [0, 1, 0], radius: h.r * 0.7, flatSpawn: true, size: [0.15, 0.3], color: 0xd0f4ff });
      for (const e of game.enemies) { if (e.dead || e.fly || e.airborne || e.T.boss) continue; if (Math.hypot(e.pos.x - h.x, e.pos.z - h.z) < h.r - e.radius * 0.5) { game.fx.splash(e.pos.x, level, e.pos.z, 1.5); game.audio.play('splash'); e.hp = 0; e.die({ swept: true }); e.sunk = level - 0.2; } }
      for (const p of game.pieces) if (p.alive && p.body.pos.y < level + 1.2 && Math.hypot(p.pos.x - h.x, p.pos.z - h.z) < h.r * 0.8) { game.fx.splash(p.pos.x, level, p.pos.z, 1.4); p.destroy(false); }
    }
    for (let i = 0; i < 6; i++) { const h = holes[i]; if (h) U[i].set(h.x, h.z, h.r, 0); else U[i].set(0, 0, 0, 0); }
  });
  return holes;
}

/** 06 · lava tide: the molten level breathes — low roads flood and reopen, re-routing the whole battle. (What the lava does to whatever stands in it is the exchange's affair: lava is a supply of fire) */
export function tide(game, { low = 0, high = 1.6, lowT = 24, highT = 15, moveT = 5, first = 14 } = {}) {
  const stg = game.stage, wo = stg.waters[0], U = wo.mesh.material.uniforms.uLevelOffset, st = { phase: 'low', t: first, off: low, warn: false, navT: 0 };
  const apply = () => { wo.offset = st.off; U.value = st.off; };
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

/** 10 · resonant crystals: struck by a body or a foreign element, they answer with a pulse of their own — each is a source of its element */
export function resonators(game, list) {
  const stg = game.stage, out = [];
  for (const c of list) {
    const e = EL[c.el], y = stg.yAt(c.x, c.z), g = M.crystalGeometry(c.seed ?? (c.x * 7 + c.z) | 0, { n: 6, h: 3.4, colors: [e.dark, e.hi] });
    N.glow(g, (x, yy) => 0.25 + 0.5 * N.sat(yy / 3));
    const mesh = new THREE.Mesh(g, N.toon(game.atm, { vertexColors: true, emissive: e.color, rim: 0.9, rimColor: 0xffffff, spec: 0.9, outline: 0.02, outlineColor: e.dark })); N.addOutline(mesh); mesh.position.set(c.x, y - 0.15, c.z); mesh.rotation.y = c.x; mesh.castShadow = true; stg.root.add(mesh);
    const r = { ...c, y, mesh, cd: 0, id: 'reso' + out.length, env: 'crystal', source: game.source('resonator:' + c.el, [c.el]), pulse: 0, col: rgb(e.color), pos: { x: c.x, y: y + 1, z: c.z }, reach: 1.4, take(el2, units) { if (el2 === this.el || el2 === 'phys') return 0; fire(this, el2); return units; } };
    game.exchange.add(r);   // any element but its own that reaches it sets it ringing
    r.body = stg.physics.add(new N.Body({ shape: 'box', half: [0.7, 1.5, 0.7], mass: 0, pos: [c.x, y + 1.4, c.z], user: { kind: 'reso', crystal: r } })); stg.blockers.push({ x: c.x, z: c.z, r: 1.1, s: null }); out.push(r);
  }
  stg.nav.rebuildBase();
  const fire = (r, why) => {
    if (r.cd > 0) return; r.cd = 3.2; r.pulse = 1; const e = EL[r.el];
    game.fx.kick(r.x, r.y, r.z, 5.5, 0xd8d0e0, 16); game.fx.m({ pos: [r.x, r.y + 1.2, r.z], count: 22, frame: game.fx.bit(r.el), blend: r.el === 'fire' || r.el === 'volt' ? 'add' : 'alpha', life: [0.4, 0.7], speed: [5.5 * 2.2, 5.5 * 3.2], ringOut: 0.15, drag: 3.2, size: [0.2, 0.38], color: e.hi, colorEnd: e.color, spin: 5 }); game.fx.spray(r.x, r.y + 2.4, r.z, 8, S.shard, e.hi, { speed: [2, 5], size: [0.14, 0.3] }); game.fx.hit(r.el, r.x, r.y + 1.5, r.z, 2.2); game.audio.play('shatter', 0.6); game.audio.play('shot_' + r.el, 0.7);
    game.eng.tweens.delay(0.08, () => game.area(r.x, r.y, r.z, 5.5, r.el, game.reactBase * 1.5, { gauge: 1.5, src: r, air: true }));
  };
  const prevImp = stg.physics.onImpact;
  stg.physics.onImpact = (a, b, jn, p, n, vn) => { if (prevImp) prevImp(a, b, jn, p, n, vn); const u = (a.user && a.user.crystal) || (b && b.user && b.user.crystal); if (u && jn > 6) fire(u, 'hit'); };
  game.tickers.push((dt) => { const t = game.time; for (const r of out) { if (r.cd > 0) r.cd -= dt; r.pulse = Math.max(0, r.pulse - dt * 2.5); const s = 1 + r.pulse * 0.25; r.mesh.scale.set(s, 1 + r.pulse * 0.12, s); if (r.cd <= 0 && game.fx.rng.chance(dt * 3)) game.fx.p.emit({ pos: [r.x, r.y + 1.5, r.z], count: 1, frame: S.star, blend: 'alpha', radius: 1.1, life: [0.6, 1.1], speed: [0.2, 0.7], dir: [0, 1, 0], spread: 0.6, size: [0.12, 0.24], color: e2(r.el), spin: 2, fadeIn: 0.3 }); } });   // a crystal that is ready to ring sheds motes of its element; one that has just rung is still
  game.resonators = out; return out;
}

/** 11 · the warden: a colossus whose elemental ward keeps changing; it stomps your stonework and calls kin */
export function warden(game, { cycle = ['fire', 'ice', 'volt', 'water', 'flora'], wardEvery = 11, stompEvery = 8 } = {}) {
  const st = { i: 0, ward: 4, stomp: 5 }, src = game.source('warden', cycle);   // the wards it raises it makes: it is a source of those elements, and said to be one
  game.tickers.push((dt) => {
    const boss = game.enemies.find((e) => e.T.boss && !e.dead); if (!boss) return;
    st.ward -= dt; st.stomp -= dt;
    if (st.ward <= 0 && boss.shield <= 0) {
      st.ward = wardEvery; const el = cycle[st.i++ % cycle.length]; boss.raiseWard(el, 7, src); boss.innate = null; const P = boss.pos, e = EL[el];
      game.fx.gather(P.x, P.y + 0.4, P.z, 5, 26, game.fx.bit(el), e.color, { lit: el === 'fire' || el === 'volt', lift: 2.4, h: 3, life: 0.55, size: [0.24, 0.44] }); game.fx.kick(P.x, P.y, P.z, 4, 0xd0c8d8, 12); game.audio.play('freeze', 0.5); boss.anim.fire('cast');
      for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + st.i; const m = new Enemy(game, k === 0 ? 'dash' : 'nib', { x: P.x + Math.cos(a) * 2.6, z: P.z + Math.sin(a) * 2.6, surf: boss.surf }, { el, hpMul: 1.3 }); game.enemies.push(m); }
    }
    if (st.stomp <= 0 && !boss.frozen && boss.stunT <= 0 && !boss.airborne) {
      st.stomp = stompEvery; const P = boss.pos; boss.anim.fire('attack', { at: { u: 0.5, fn: () => { if (boss.dead) return; game.fx.kick(P.x, P.y, P.z, 7, 0xd8c8a8, 30); game.fx.spray(P.x, P.y + 0.3, P.z, 14, S.chunk, 0x8a7a68, { speed: [3, 8], gravity: 18, size: [0.16, 0.4], spin: 9 }); game.fx.decal(S.crack, P.x, P.y, P.z, 6, 0x2a2018, 4, { alpha: 0.6 }); game.fx.dust(P.x, P.y, P.z, 16, 0xd8c8a8, 1.4); game.shake(1); game.audio.play('boom', 0.6); game.stage.physics.explode(P.x, P.y - 0.5, P.z, 7, 7, 0.9); for (const p of game.pieces) if (p.alive && !p.temp && Math.hypot(p.pos.x - P.x, p.pos.z - P.z) < 5) p.damage(45, boss); } } });
    }
  });
  return st;
}

/** 08 · gates: tap a doorway's portcullis to drop or raise it. At most `max` may be shut at once; enemies will batter a gate that bars the only way.
 *  `alive` = shut: an open gate is no target, and a broken one leaves the list. */
export function gates(game, list, { max = 3, hp = 520 } = {}) {
  const stg = game.stage, out = [], order = [];
  for (const d of list) {
    const y = stg.yAt(d.x, d.z), mesh = M.gateMesh(game, d.w ?? 3.3, 2.9); mesh.position.set(d.x, y + 2.75, d.z); mesh.rotation.y = d.rot || 0; stg.root.add(mesh);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), d.rot || 0);
    const gt = { x: d.x, z: d.z, y, mesh, alive: false, hp, maxHp: hp, footR: 1.5, id: 'gate' + out.length, cd: 0, D: {}, body: new N.Body({ shape: 'box', half: [(d.w ?? 3.3) / 2, 1.45, 0.3], mass: 0, pos: [d.x, y + 1.45, d.z], quat: q, user: { kind: 'gate' } }),
      damage(n) { if (!this.alive) return; this.hp -= n; game.fx.sparks(this.x, this.y + 1.2, this.z, 6, 0xffe0a0, 5); if (this.hp <= 0) { out.splice(out.indexOf(this), 1); set(this, false, true); game.audio.play('break'); game.shake(0.4); game.fx.dust(this.x, this.y, this.z, 10, 0xc8c0b0, 1); game.eng.tweens.to(this.mesh.scale, { x: 0.01, y: 0.01, z: 0.01 }, 0.3, { ease: N.Ease.backIn, onDone: () => this.mesh.removeFromParent() }); } } };
    out.push(gt);
  }
  const set = (gt, closed, silent) => {
    if (gt.alive === closed) return; gt.alive = closed; gt.cd = 0.5; const i = order.indexOf(gt); if (i >= 0) order.splice(i, 1);
    if (closed) { order.push(gt); stg.physics.add(gt.body); game.eng.tweens.to(gt.mesh.position, { y: gt.y }, 0.42, { ease: N.Ease.bounceOut }); if (!silent) { game.audio.play('thud', 0.7); game.eng.tweens.delay(0.2, () => game.fx.dust(gt.x, gt.y, gt.z, 6, 0xd8d0c0, 0.7)); } for (const e of game.enemies) if (!e.dead && !e.fly && Math.hypot(e.pos.x - gt.x, e.pos.z - gt.z) < 1.3) e.knock(0, 2, e.pos.z < gt.z ? -4 : 4); }
    else { stg.physics.remove(gt.body); gt.body.removed = false; if (gt.hp > 0) game.eng.tweens.to(gt.mesh.position, { y: gt.y + 2.75 }, 0.5, { ease: N.Ease.cubicOut }); if (!silent) game.audio.play('whoosh', 1.3); }
    game.navDirty = true;
  };
  game.navStampers.push((g, nav) => { for (const gt of out) if (gt.alive) nav.stamp(stg.groundSurf, gt.x, gt.z, 1.5, 55, gt); });
  game.touchables.push({ list: out, lift: 1.6, reach: 44, act: (gt) => { if (gt.cd > 0) return; if (!gt.alive && order.length >= max) set(order[0], false, true); set(gt, !gt.alive); game.audio.play('tap'); } });
  game.tickers.push((dt) => { const t = game.time; for (const gt of out) { if (gt.cd > 0) gt.cd -= dt; const col = gt.alive ? [1, 0.55, 0.3] : [0.5, 1, 0.75]; game.particles.sprite('alpha', gt.x, gt.y + 3.9, gt.z, 0.66 + Math.sin(t * 3 + gt.x) * 0.05, S.dot, [0.08, 0.06, 0.2], 0.7); game.particles.sprite('alpha', gt.x, gt.y + 3.9, gt.z, 0.42, gt.alive ? S.dot : S.star, col, 0.95, t); if (gt.alive && gt.hp < gt.maxHp) { const k = gt.hp / gt.maxHp; for (let i = 0; i < 5; i++) game.particles.sprite('alpha', gt.x + (i - 2) * 0.24, gt.y + 3.3, gt.z, 0.18, S.dot, i < Math.ceil(k * 5) ? [1, 0.8, 0.3] : [0.15, 0.12, 0.2], 0.9); } } });
  game.gates = out; return out;
}
