// Regional mechanics — each land borrows the signature of a real-feeling biome: camp powder kegs on the plains,
// storm-charged boughs in the blossom gorge, standing wind currents on the mill hills, a killing cold and its braziers
// on the snow ridge, fuel vents on the volcano, spring-cap mushrooms in the great tree. All of them are scene objects
// that answer to elements and to rigid bodies, so they tie the two halves of the game together.
import * as N from 'ningine';
import { EL } from '../elements.js';
import * as M from '../models.js';
const { THREE } = N;
const S = N.SPR, TAU = Math.PI * 2;
const rgb = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
const shade = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
const _s = {};

/** nearest of `items` to a tap, in screen space (items need x, y, z) */
/** a circle of marks laid on the terrain, so that it reads on slopes and beside cliffs */
function groundRing(game, x, z, r, col, a, t = 0) { const st = game.stage, ps = game.particles, n = Math.round(r * 5.5), K = N.clamp(game.rig.dist / 40, 1, 2.4); for (let i = 0; i < n; i++) { const ang = (i / n) * Math.PI * 2 + t, px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r, h = st.yAt(px, pz); if (h < -1e8) continue; ps.sprite('alpha', px, h + 0.5, pz, 0.36 * K, S.dot, INK, 0.5 * a); ps.sprite('alpha', px, h + 0.5, pz, 0.24 * K, S.dot, col, a); } }
const INK = [0.1, 0.06, 0.16];
function tapPick(game, ptr, items, lift = 1, reach = 46) {
  let best = null, bd = reach;
  for (const it of items) { if (it.gone) continue; const s = game.project({ x: it.x, y: it.y + lift, z: it.z }, _s), d = Math.hypot(s.x - ptr.x, s.y - ptr.y); if (d < bd) { bd = d; best = it; } }
  return best;
}
/** throw walkers and loose bodies standing in a disc: `up` is the launch speed, `out` pushes radially or along `dir` */
function toss(game, x, y, z, r, up, out, dir = null) {
  let n = 0;
  for (const e of game.enemies) {
    if (e.dead || e.fly || e.airborne || e.T.boss || (e.tossT || 0) > game.time) continue; const dx = e.pos.x - x, dz = e.pos.z - z, d = Math.hypot(dx, dz);
    if (d > r + e.radius * 0.4 || Math.abs(e.pos.y - y) > 2.2) continue; e.tossT = game.time + 2.6; n++;
    e.knock((dir ? dir[0] : dx / (d || 1)) * out, up, (dir ? dir[1] : dz / (d || 1)) * out); e.stunT = Math.max(e.stunT, 0.5);
  }
  for (const b of game.stage.physics.bodies) {
    if (!(b.invMass > 0) || (b.tossT || 0) > game.time) continue; const dx = b.pos.x - x, dz = b.pos.z - z, d = Math.hypot(dx, dz); if (d > r || Math.abs(b.pos.y - y) > 2.6) continue;
    if (b.shape !== 'sphere') continue; b.tossT = game.time + 1.6; b.wake(); n++;
    b.vel.y = Math.max(b.vel.y, up * 0.75); b.vel.x += (dir ? dir[0] : dx / (d || 1)) * out * 0.8; b.vel.z += (dir ? dir[1] : dz / (d || 1)) * out * 0.8;
  }
  return n;
}

/** 01 · powder kegs: the camp stores of the plains. A tap lights the fuse; so does fire, an enemy fully ablaze brushing against it, or a hard knock — a blast that burns and throws. They are restocked between waves. */
export function kegs(game, list) {
  const stg = game.stage, out = [];
  const geo = (() => {
    const g = N.lathe(N.smoothPts([[0, 0], [0.4, 0], [0.5, 0.28], [0.53, 0.56], [0.5, 0.84], [0.4, 1.12], [0, 1.12]], 2), 12), c = new THREE.Color();
    N.paint(g, (x, y, z) => { const hoop = Math.abs(y - 0.2) < 0.05 || Math.abs(y - 0.92) < 0.05, band = Math.abs(y - 0.56) < 0.13, stave = Math.sin(Math.atan2(z, x) * 9) > 0.86; return c.set(hoop ? 0x3a3444 : band ? 0xd8503a : stave ? 0x6a4630 : y > 1.08 ? 0x8a6444 : 0xa87850).multiplyScalar(0.85 + y * 0.2); });
    N.glow(g, (x, y) => (Math.abs(y - 0.56) < 0.13 ? 0.35 : 0)); return g;
  })();
  const mat = N.toon(game.atm, { vertexColors: true, emissive: 0xff5a30, rim: 0.3, outline: 0.02, outlineColor: 0x2a1c18 });
  for (const k of list) {
    const y = stg.yAt(k.x, k.z), mesh = new THREE.Mesh(geo, mat); N.addOutline(mesh); mesh.position.set(k.x, y, k.z); mesh.rotation.y = k.x * 3; mesh.castShadow = true; stg.root.add(mesh);
    const kg = { x: k.x, y, z: k.z, mesh, gone: false, fuse: 0, id: 'keg' + out.length };
    kg.body = new N.Body({ shape: 'box', half: [0.45, 0.56, 0.45], mass: 0, pos: [k.x, y + 0.56, k.z], user: { kind: 'keg', keg: kg } }); stg.physics.add(kg.body); out.push(kg);
  }
  const blow = (kg) => {
    if (kg.gone) return; kg.gone = true; kg.fuse = 0; kg.mesh.visible = false; stg.physics.remove(kg.body); kg.body.removed = false;
    game.fx.explosion(kg.x, kg.y + 0.6, kg.z, 4.2, 0xff8038, 0xfff0b0); game.fx.shock(kg.x, kg.y, kg.z, 5, 0xffc880, 0.5); game.fx.embers(kg.x, kg.y + 0.8, kg.z, 18, 0xffc060, 7); game.fx.decal(S.scorch, kg.x, kg.y, kg.z, 4.4, 0x201410, 6); game.fields.add('fire', kg.x, kg.y, kg.z, 2.3, { life: 4 });
    game.audio.play('boom'); game.shake(0.6);
    game.area(kg.x, kg.y + 0.5, kg.z, 4.2, 'fire', game.reactBase * 1.8, { gauge: 2, src: kg, air: true }); stg.physics.explode(kg.x, kg.y - 0.2, kg.z, 4.6, 6.5, 0.8);
    for (const e of game.enemies) { if (e.dead || e.T.boss) continue; const dx = e.pos.x - kg.x, dz = e.pos.z - kg.z, d = Math.hypot(dx, dz); if (d < 4.2) e.knock((dx / (d || 1)) * 5, 6.5, (dz / (d || 1)) * 5); }
    for (const o of out) if (!o.gone && Math.hypot(o.x - kg.x, o.z - kg.z) < 4.4) o.fuse = 0.22;   // chain
  };
  game.elementHooks.push((g, x, y, z, r, el) => { if (el !== 'fire') return; for (const kg of out) if (!kg.gone && !kg.fuse && Math.hypot(x - kg.x, z - kg.z) < r + 0.7 && Math.abs(y - kg.y) < r + 2.5) kg.fuse = 0.3; });
  const prev = stg.physics.onImpact;
  stg.physics.onImpact = (a, b, jn, p, n, vn) => { if (prev) prev(a, b, jn, p, n, vn); const u = (a.user && a.user.keg) || (b && b.user && b.user.keg); if (u && jn > 5 && !u.fuse) u.fuse = 0.12; };
  // your own hand on the fuse: tap a keg during a wave
  game.tapHooks.push((ptr) => { const kg = tapPick(game, ptr, out.filter((k) => !k.gone), 0.7, 40); if (!kg) return false; if (kg.fuse > 0) return true; if (game.phase !== 'wave') { game.audio.play('tap', 0.7); game.eng.tweens.to(kg.mesh.scale, { x: 1.12, y: 0.9, z: 1.12 }, 0.08, { onDone: () => game.eng.tweens.to(kg.mesh.scale, { x: 1, y: 1, z: 1 }, 0.3, { ease: N.Ease.elasticOut }) }); return true; } kg.fuse = 0.75; game.audio.play('ignite'); return true; });
  let lastPhase = game.phase;
  game.tickers.push((dt) => {
    if (game.phase !== lastPhase) { lastPhase = game.phase; if (game.phase === 'build') out.forEach((kg, i) => { if (!kg.gone) return; kg.gone = false; kg.mesh.visible = true; stg.physics.add(kg.body); kg.mesh.scale.setScalar(0.01); game.eng.tweens.to(kg.mesh.scale, { x: 1, y: 1, z: 1 }, 0.45, { ease: N.Ease.backOut, delay: 0.3 + i * 0.12 }); }); }
    for (const kg of out) {
      if (kg.gone) continue; if (kg.fuse > 0) { kg.fuse -= dt; kg.mesh.scale.setScalar(1 + Math.sin(game.time * 60) * 0.06); game.particles.sprite('add', kg.x, kg.y + 1.2, kg.z, 1.6, S.flare, [1, 0.7, 0.3], 0.9); groundRing(game, kg.x, kg.z, 4.2, [1, 0.45, 0.2], 1, game.time * 2); if (kg.fuse <= 0) blow(kg); continue; }
      // who is standing in the blast? a burning one sets it off by itself; otherwise the keg beckons: the more there are, the harder it throbs
      let near = 0, lit = false; if (game.phase === 'wave') for (const e of game.enemies) { if (e.dead || e.spawnT < 0.5) continue; const d = Math.hypot(e.pos.x - kg.x, e.pos.z - kg.z); if (d < 3.9 && Math.abs(e.pos.y - kg.y) < 3) { near++; if (d < 2.4 && e.aura.burning) lit = true; } }
      if (lit) { kg.fuse = 0.45; game.audio.play('ignite'); continue; }
      kg.near = N.damp(kg.near || 0, Math.min(1, near / 3), 6, dt); if (kg.near > 0.02 || game.app.opt.tac) { const tt = game.eng.realTime, k = kg.near, u = (tt * (1.1 + k)) % 1, s = 1 + Math.sin(tt * (7 + k * 6)) * 0.05 * k; kg.mesh.scale.set(s, 2 - s, s);
        groundRing(game, kg.x, kg.z, 4.2, [1, 0.62, 0.25], 0.4 + 0.6 * k, tt * 0.25); if (k > 0.02) { game.particles.sprite('add', kg.x, kg.y + 0.52, kg.z, 2 + u * 6.4, S.shock, [1, 0.55, 0.2], 0.7 * k * (1 - u), 0, 1); game.particles.sprite('add', kg.x, kg.y + 1.9 + Math.sin(tt * 6) * 0.12, kg.z, 0.9 + 0.3 * k, S.flame, [1, 0.72, 0.3], 0.5 + 0.5 * k); game.particles.sprite('add', kg.x, kg.y + 1.9, kg.z, 2, S.glow, [1, 0.5, 0.2], 0.35 * k); } }
      if (game.rng.chance(dt * 1.6)) game.fx.p.emit({ pos: [kg.x, kg.y + 1.2, kg.z], count: 1, frame: S.spark, blend: 'add', life: [0.4, 0.7], speed: [0.5, 1.4], dir: [0, 1, 0], spread: 0.6, size: [0.08, 0.14], color: 0xffb060 });
      if (!(kg.near > 0.02 || game.app.opt.tac) && game.place && !game.place.cancel && (game.place.kind === 'fire' || game.place.kind === 'jet')) groundRing(game, kg.x, kg.z, 4.2, [1, 0.62, 0.25], 0.6, game.eng.realTime * 0.25);   // blast reach while a fire piece is in hand
    }
  });
  game.kegs = out; return out;
}

/** 02 · storm boughs: a blossom tree that holds a charge. Tap it and it throws lightning at everything nearby — the valley lends you an element you do not own yet. */
export function stormBoughs(game, list, { cd = 11, reach = 6.5 } = {}) {
  const stg = game.stage, out = [], V = rgb(EL.volt.color), HI = rgb(EL.volt.hi);
  const build = (seed) => {
    const rng = new N.RNG(seed), parts = [], lean = rng.range(-0.5, 0.5);
    const trunk = N.tube(N.smoothPts([[0, -0.2, 0], [lean * 0.4, 1.1, 0.1], [lean, 2.2, -0.1], [lean * 1.5, 3.1, 0]], 4), (t) => 0.26 * (1.25 - t * 0.8), 7); N.paint(trunk, shade(0x3a2444, 0x7a5a8a, 0, 3)); N.glow(trunk, 0); parts.push(trunk);
    for (let i = 0; i < 7; i++) { const a = rng.next() * TAU, r = rng.range(0.25, 0.95), y = 2.3 + rng.range(0, 1.15), b = N.blob(rng.range(0.34, 0.56), 1, null, 0, 1, [1, 0.72, 1]); N.xform(b, { t: [lean * 1.2 + Math.cos(a) * r, y, Math.sin(a) * r] }); N.paint(b, shade(0x7a34c8, 0xf08ae0, y - 0.4, y + 0.4)); N.glow(b, (x, yy) => 0.04 + 0.12 * N.sat((yy - y) * 2)); parts.push(b); }
    return N.merge(parts);
  };
  const mat = N.toon(game.atm, { vertexColors: true, emissive: 0xb070ff, rim: 0.45, rimColor: 0xffd0ff, outline: 0.02, outlineColor: 0x2a1840 });
  for (const b of list) {
    const y = stg.yAt(b.x, b.z), mesh = new THREE.Mesh(build(b.x * 13 + b.z), mat); N.addOutline(mesh); mesh.position.set(b.x, y, b.z); mesh.castShadow = true; stg.root.add(mesh);
    stg.blockers.push({ x: b.x, z: b.z, r: 0.6, s: null }); stg.staticBodies && stg.physics.add(new N.Body({ shape: 'box', half: [0.25, 1.4, 0.25], mass: 0, pos: [b.x, y + 1.4, b.z], user: { kind: 'tree' } }));
    out.push({ x: b.x, y, z: b.z, mesh, cd: 2, pulse: 0 });
  }
  stg.nav.rebuildBase();
  const fire = (b) => {
    b.cd = cd; b.pulse = 1; const top = [b.x, b.y + 3.4, b.z]; let n = 0;
    for (const e of game.enemies) { if (e.dead || Math.hypot(e.pos.x - b.x, e.pos.z - b.z) > reach + e.radius) continue; if (n++ < 7) game.ribbons.bolt(top, [e.pos.x, e.pos.y + e.height * 0.5, e.pos.z], { width: 0.42, color: 0xe8d0ff, life: 0.3, jag: 0.9, forks: 1 }); }
    game.fx.shock(b.x, b.y, b.z, reach, EL.volt.hi, 0.5); game.fx.flare(b.x, b.y + 3.2, b.z, 7, EL.volt.color, 0.35); game.fx.forks(b.x, b.y + 3.2, b.z, 6, EL.volt.hi, 1.4, 1.2); game.audio.play('thunder', 1.3); game.audio.play('shot_volt'); game.shake(0.35);
    game.eng.tweens.delay(0.06, () => game.area(b.x, b.y + 1, b.z, reach, 'volt', game.reactBase * 1.7, { gauge: 1.5, src: b, air: true }));
  };
  game.tapHooks.push((ptr) => { const b = tapPick(game, ptr, out, 2.6, 50); if (!b) return false; if (b.cd > cd * 0.4 || game.phase !== 'wave') { game.audio.play('tap', 0.7); return true; } fire(b); return true; });
  game.tickers.push((dt) => {
    const t = game.time;
    for (const b of out) {
      if (b.cd > 0) b.cd -= dt; b.pulse = Math.max(0, b.pulse - dt * 2);
      // a full bough lets go by itself: at once on a crowd, after a moment on a straggler. A tap only hurries it.
      if (b.cd <= 0 && game.phase === 'wave') { let n = 0; for (const e of game.enemies) if (!e.dead && e.spawnT > 0.5 && Math.hypot(e.pos.x - b.x, e.pos.z - b.z) < reach * 0.85) n++; b.wait = n ? (b.wait || 0) + dt : 0; if (n >= 3 || (n && b.wait > 1.4)) { b.wait = 0; fire(b); } }
      const k = 1 - N.sat(b.cd / cd), ready = b.cd <= 0, s = 1 + b.pulse * 0.12; b.mesh.scale.set(s, 1 + b.pulse * 0.06, s);
      game.particles.sprite('add', b.x, b.y + 4.1 + Math.sin(t * 2 + b.x) * 0.12, b.z, ready ? 1.5 + Math.sin(t * 6) * 0.15 : 0.5 + k * 0.6, S.glow, V, ready ? 0.95 : 0.35);
      game.particles.sprite('add', b.x, b.y + 4.1 + Math.sin(t * 2 + b.x) * 0.12, b.z, ready ? 0.7 : 0.3 + k * 0.3, S.star, HI, ready ? 1 : 0.5, t * 1.5);
      game.particles.sprite('add', b.x, b.y + 0.5, b.z, reach * 2, S.ring, V, ready ? 0.16 + Math.sin(t * 3) * 0.05 : 0.04, 0, 1);
      for (let i = 0; i < 8; i++) game.particles.sprite('alpha', b.x + Math.cos((i / 8) * TAU - Math.PI / 2) * 0.62, b.y + 4.1 + Math.sin((i / 8) * TAU - Math.PI / 2) * -0.62, b.z, 0.14, S.dot, i / 8 < k ? HI : [0.2, 0.14, 0.3], ready ? 0 : 0.85);
      if (ready && game.rng.chance(dt * 5)) game.fx.arcs(b.x, b.y + 3.2, b.z, 1.1, 1, EL.volt.hi, 0.1, 0.14);
    }
  });
  game.boughs = out; return out;
}

/** 03 · wind currents: standing updrafts on the terraces. Whatever walks or rolls into one is thrown skyward; a gust carries it downwind, and a wind core feeds the current. */
export function updrafts(game, list) {
  const stg = game.stage, out = list.map((v) => ({ x: v.x, z: v.z, y: stg.yAt(v.x, v.z), r: v.r ?? 1.7, surge: 0 })), W = rgb(EL.wind.color), WH = rgb(EL.wind.hi);
  game.elementHooks.push((g, x, y, z, r, el) => { if (el !== 'wind') return; for (const v of out) if (Math.hypot(x - v.x, z - v.z) < r + v.r) { if (v.surge <= 0) { g.fx.shock(v.x, v.y, v.z, v.r * 2.2, EL.wind.hi, 0.5); g.audio.play('whoosh', 1.2); } v.surge = 5; } });
  game.tickers.push((dt) => {
    const t = game.time, gk = game.gust ? game.gust.k : 0, gd = game.gust ? game.gust.dir : null;
    for (const v of out) {
      if (v.surge > 0) v.surge -= dt; const k = v.surge > 0 ? 1 : 0, r = v.r * (1 + k * 0.6);
      game.particles.sprite('add', v.x, v.y + 0.55, v.z, r * 2.3, S.spiral, W, 0.5 + k * 0.3, -t * (2.4 + k * 3), 1); game.particles.sprite('alpha', v.x, v.y + 0.5, v.z, r * 2, S.ring, WH, 0.5, 0, 1);
      if (game.rng.chance(dt * (16 + k * 22))) { const a = game.rng.next() * TAU, rr = game.rng.range(0.1, r); game.fx.p.emit({ pos: [v.x + Math.cos(a) * rr, v.y + 0.2, v.z + Math.sin(a) * rr], count: 1, frame: game.rng.chance(0.75) ? S.streak : S.leaf, blend: 'add', life: [0.6, 1], vel: [gd ? gd[0] * gk * 5 : 0, 7 + k * 5, gd ? gd[1] * gk * 5 : 0], size: [0.1, 0.2], stretch: 0.16, color: 0xdcfff0, alpha: 0.7, fadeIn: 0.15, fadeOut: 0.4 }); }
      const up = 10.5 + k * 4.5, n = toss(game, v.x, v.y, v.z, r, up, gk > 0.4 ? 6.5 : 1.6 + k * 2.5, gk > 0.4 ? gd : null);
      if (n) { game.fx.whirl(v.x, v.y, v.z, r, 8, EL.wind.color, { speed: 9, h: 3, rise: 6 }); game.audio.play('whoosh', 1.5); }
    }
  });
  game.updrafts = out; return out;
}

/** 05 · the killing cold: away from warmth, cores frost over and slow. Fire pieces and lit braziers keep them alive — tap a brazier to light it; it burns down and must be tended. */
export function sheerCold(game, { braziers = [], burn = 24, reach = 5 } = {}) {
  const stg = game.stage, out = [], ICE = rgb(EL.ice.hi), WARM = [1, 0.62, 0.25];
  const geo = (() => {
    const g = N.facet(N.lathe([[0, 0], [0.5, 0], [0.44, 0.12], [0.18, 0.2], [0.14, 0.72], [0.3, 0.84], [0.64, 1.06], [0.68, 1.14], [0.52, 1.12], [0.2, 1.0], [0, 1.0]], 8)); N.paint(g, shade(0x7c7a94, 0xd8d6e6, 0, 1.2)); N.glow(g, 0);
    const coal = N.blob(0.42, 1, null, 0, 1, [1, 0.32, 1]); N.xform(coal, { t: [0, 1.04, 0] }); N.paint(coal, () => 0x5a2a20); N.glow(coal, 0.5); return N.merge([g, coal]);
  })();
  const mat = N.toon(game.atm, { vertexColors: true, emissive: 0xff7a30, rim: 0.3, outline: 0.02, outlineColor: 0x2c2a3c });
  for (const b of braziers) {
    const y = stg.yAt(b.x, b.z), mesh = new THREE.Mesh(geo, mat); N.addOutline(mesh); mesh.position.set(b.x, y, b.z); mesh.scale.setScalar(1.25); mesh.castShadow = true; stg.root.add(mesh);
    stg.blockers.push({ x: b.x, z: b.z, r: 0.7, s: null }); stg.physics.add(new N.Body({ shape: 'box', half: [0.5, 0.7, 0.5], mass: 0, pos: [b.x, y + 0.7, b.z], user: { kind: 'prop' } }));
    out.push({ x: b.x, y, z: b.z, mesh, lit: 0, pulseT: 0 });
  }
  stg.nav.rebuildBase();
  const light = (b) => { b.lit = burn; b.out = 0; game.fx.explosion(b.x, b.y + 1.5, b.z, 1.2, 0xff8038, 0xfff0b0); game.fx.shock(b.x, b.y, b.z, reach, 0xffb060, 0.6); game.audio.play('ignite'); };
  game.tapHooks.push((ptr) => { const b = tapPick(game, ptr, out, 1.4, 48); if (!b) return false; if (b.lit < burn - 1) light(b); return true; });
  game.elementHooks.push((g, x, y, z, r, el) => { for (const b of out) if (Math.hypot(x - b.x, z - b.z) < r + 0.8) { if (el === 'fire' && b.lit < burn - 1) light(b); else if ((el === 'water' || el === 'ice') && b.lit > 0) { b.lit = Math.max(0, b.lit - 6); g.fx.steam(b.x, b.y + 1.6, b.z, 4); } } });
  const warmAt = (p) => { if (p.el === 'fire') return true; for (const b of out) if (b.lit > 0 && Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < reach) return true; for (const q of game.pieces) if (q !== p && q.alive && q.el === 'fire' && Math.hypot(p.pos.x - q.pos.x, p.pos.z - q.pos.z) < 3.6) return true; return false; };
  game.tickers.push((dt) => {
    const t = game.time, wave = game.phase === 'wave', K = N.clamp(game.rig.dist / 34, 1, 2.6);
    for (const b of out) {
      if (b.lit > 0) {
        if (wave) b.lit -= dt; if (b.lit <= 0) b.out = 9; const k = N.sat(b.lit / 5);
        if (game.rng.chance(dt * 26)) game.fx.p.emit({ pos: [b.x, b.y + 1.45, b.z], count: 1, frame: S.flame, life: [0.4, 0.8], speed: [0.8, 2.4 * (0.5 + k * 0.5)], dir: [0, 1, 0], spread: 0.25, radius: 0.3, size: [0.5, 1.0], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -3 });
        game.particles.sprite('add', b.x, b.y + 1.9, b.z, 4.5 + Math.sin(t * 9) * 0.3, S.glow, WARM, 0.35 * k + 0.1); game.particles.sprite('alpha', b.x, b.y + 0.5, b.z, reach * 2, S.ring, WARM, 0.5 * k, 0, 1); game.particles.sprite('add', b.x, b.y + 0.48, b.z, reach * 2, S.glow, WARM, 0.07, 0, 1);
        b.pulseT -= dt; if (b.pulseT <= 0) { b.pulseT = 1.3; for (const e of game.enemies) if (!e.dead && Math.hypot(e.pos.x - b.x, e.pos.z - b.z) < 2.4 + e.radius && Math.abs(e.pos.y - b.y) < 3) e.damage(4 * game.dmgScale, 'fire', { gauge: 1, src: b, silent: true }); }
        if (b.lit < 5 && Math.sin(t * 10) > 0) game.particles.sprite('alpha', b.x, b.y + 2.9, b.z, 0.55 * K, S.flame, [1, 0.5, 0.2], 0.9);
      } else { if (wave) { b.out = (b.out ?? 0) - dt; if (b.out <= 0) { light(b); continue; } } game.particles.sprite('alpha', b.x, b.y + 2.5 + Math.sin(t * 3) * 0.1, b.z, 0.62 * K, S.flame, [0.75, 0.88, 1], 0.85); game.particles.sprite('alpha', b.x, b.y + 2.5 + Math.sin(t * 3) * 0.1, b.z, 0.95 * K, S.ring, ICE, 0.6); }
    }
    for (const p of game.pieces) {
      if (!p.alive || !(p.D.turret || p.D.dev) || p.el === 'fire') continue; const warm = warmAt(p); p.cold = N.sat((p.cold || 0) + (warm ? -dt / 2.5 : wave ? dt / 13 : 0)); p.rateK = 1 - 0.6 * p.cold;
      if (p.cold > 0.05) { const c = p.cold, P = p.pos; game.particles.sprite('alpha', P.x, P.y + 0.3, P.z, 1.5 + c * 1.3, S.crystal, ICE, c * 0.8, P.x); game.particles.sprite('add', P.x, P.y - 0.4, P.z, 2.6, S.shock, ICE, c * 0.5, t * 0.3, 1); if (c > 0.6 && Math.sin(t * 6 + P.x) > 0) game.particles.sprite('alpha', P.x, P.y + 2.3, P.z, 0.5 * K, S.shard, ICE, 0.95); if (game.rng.chance(dt * c * 3)) game.fx.p.emit({ pos: [P.x, P.y + 0.8, P.z], count: 1, frame: S.shard, life: [0.6, 1], speed: [0.2, 0.6], dir: [0, -1, 0], spread: 1, radius: 0.5, size: [0.08, 0.16], color: 0xdaf6ff, spin: 3 }); }
    }
  });
  game.cold = { braziers: out, light }; return out;
}

/** 06 · fuel vents: the caldera exhales when the lava rises. A flaring vent overdrives every core beside it — and scorches whoever walks past. The best ground is the most dangerous. */
export function fuelVents(game, list, { reach = 3.8 } = {}) {
  const stg = game.stage, out = [], F = rgb(0xff8030), FH = rgb(0xffd880);
  const build = (seed) => { const rng = new N.RNG(seed), g = N.facet(N.blob(0.9, 2, stg.noise, 0.3, 1.4, [1.15, 0.5, 1.15], seed)), c = new THREE.Color(); N.paint(g, (x, y, z) => { const k = N.sat(1.4 - Math.hypot(x, z) * 1.5) * N.sat(y * 3); return c.set(0x2c2430).lerp(new THREE.Color(0xff7a28), k); }); N.glow(g, (x, y, z) => N.sat(1.3 - Math.hypot(x, z) * 1.5) * N.sat(y * 3)); rng.next(); return g; };
  const mat = N.toon(game.atm, { vertexColors: true, emissive: 0xff7020, rim: 0.3, outline: 0.02, outlineColor: 0x18121a });
  for (const v of list) { const y = stg.yAt(v.x, v.z), mesh = new THREE.Mesh(build((v.x * 5 + v.z) | 0), mat); N.addOutline(mesh); mesh.position.set(v.x, y - 0.05, v.z); mesh.rotation.y = v.x; stg.root.add(mesh); out.push({ x: v.x, y, z: v.z, mesh, k: 0, t: 0 }); }
  game.tickers.push((dt) => {
    const t = game.time, ph = game.tide ? game.tide.phase : 'low', on = ph === 'high' || ph === 'rise';
    for (const v of out) {
      v.k = N.damp(v.k, on ? 1 : 0, 2.5, dt); const k = v.k;
      game.particles.sprite('add', v.x, v.y + 0.5, v.z, reach * 2, S.ring, F, 0.1 + k * 0.4, 0, 1); game.particles.sprite('add', v.x, v.y + 0.48, v.z, 2.4 + k * 1.6, S.rune, FH, 0.25 + k * 0.5, t * 0.5, 1);
      if (game.rng.chance(dt * (3 + k * 40))) game.fx.p.emit({ pos: [v.x, v.y + 0.4, v.z], count: 1, frame: k > 0.5 ? S.flame : S.spark, blend: k > 0.5 ? undefined : 'add', life: [0.4, 0.9], speed: [1 + k * 5, 2 + k * 8], dir: [0, 1, 0], spread: 0.16, radius: 0.2, size: [0.3 + k * 0.5, 0.5 + k * 0.8], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -2 });
      if (k < 0.5) continue; game.particles.sprite('add', v.x, v.y + 2, v.z, 5, S.glow, F, 0.25 + Math.sin(t * 8) * 0.05);
      for (const p of game.pieces) if (p.alive && p.D.turret && Math.hypot(p.pos.x - v.x, p.pos.z - v.z) < reach) { p.boost = Math.max(p.boost || 0, 0.4); if (game.rng.chance(dt * 4)) game.ribbons.bolt([v.x, v.y + 0.6, v.z], [p.pos.x, p.pos.y + 0.6, p.pos.z], { width: 0.12, color: 0xffb050, life: 0.18, jag: 0.25, forks: 0 }); }
      v.t -= dt; if (v.t <= 0) { v.t = 1.1; game.area(v.x, v.y + 0.5, v.z, 2.3, 'fire', 7 * game.dmgScale, { gauge: 1, src: v, silent: true }); }
    }
  });
  game.vents = out; return out;
}

/** 11 · spring caps: the great tree's mushrooms throw whatever lands on them. Lightning wakes one (a far higher throw, off the bough if it is near the edge); fire scorches it flat for a while. */
export function springCaps(game, list) {
  const stg = game.stage, out = [], V = rgb(EL.volt.hi), G = rgb(EL.flora.hi);
  const mat = N.toon(game.atm, { vertexColors: true, emissive: 0x40c890, rim: 0.6, rimColor: 0xffffff });
  for (const m of list) {
    const y = stg.yAt(m.x, m.z); if (y < -1e8) continue; const geo = M.mushroomGeo((m.x * 3 + m.z * 7) | 0, 0.9, 1.35, [0x35b888, 0x9aeac8]); N.glow(geo, (x, yy, z) => (yy > 0.8 ? 0.05 + 0.16 * N.sat(Math.sin(Math.atan2(z, x) * 5) * Math.hypot(x, z)) : 0.08)); const mesh = new THREE.Mesh(geo, mat); mesh.position.set(m.x, y, m.z); mesh.castShadow = true; stg.root.add(mesh);
    out.push({ x: m.x, y, z: m.z, mesh, r: 1.5, live: 0, burnt: 0, sq: 0, out: m.out || null });
  }
  game.elementHooks.push((g, x, y, z, r, el) => { for (const m of out) { if (Math.hypot(x - m.x, z - m.z) > r + m.r || Math.abs(y - m.y) > r + 3) continue; if (el === 'volt' && m.burnt <= 0) { if (m.live <= 0) { g.fx.reaction('quicken', m.x, m.y + 1, m.z); g.audio.play('shot_volt', 1.3); } m.live = 9; } else if (el === 'fire') { if (m.burnt <= 0) { g.fx.steam(m.x, m.y + 0.8, m.z, 6, 1, 0x403830); g.audio.play('ignite', 0.8); } m.burnt = 9; m.live = 0; } else if (el === 'water' && m.burnt > 0) m.burnt = Math.min(m.burnt, 1.5); } });
  game.tickers.push((dt) => {
    const t = game.time;
    for (const m of out) {
      if (m.live > 0) m.live -= dt; if (m.burnt > 0) m.burnt -= dt; m.sq = N.damp(m.sq, 0, 9, dt);
      const dead = m.burnt > 0, live = m.live > 0, sy = (dead ? 0.45 : 1) * (1 - m.sq * 0.5) + (live ? Math.sin(t * 9) * 0.05 : 0), sxz = (dead ? 0.85 : 1) * (1 + m.sq * 0.3); m.mesh.scale.set(N.damp(m.mesh.scale.x, sxz, 12, dt), N.damp(m.mesh.scale.y, sy, 12, dt), N.damp(m.mesh.scale.z, sxz, 12, dt));
      if (dead) { if (game.rng.chance(dt * 3)) game.fx.steam(m.x, m.y + 0.5, m.z, 1, 0.6, 0x504840); game.particles.sprite('alpha', m.x, m.y + 0.5, m.z, 3, S.scorch, [0.12, 0.1, 0.08], 0.6, m.x, 1); continue; }
      game.particles.sprite('add', m.x, m.y + 0.5, m.z, m.r * 2.3, S.ring, live ? V : G, live ? 0.8 : 0.35, 0, 1);
      if (live) { game.particles.sprite('add', m.x, m.y + 1.1, m.z, 3.4 + Math.sin(t * 12) * 0.3, S.glow, V, 0.4); if (game.rng.chance(dt * 7)) game.fx.arcs(m.x, m.y + 0.9, m.z, 1.2, 1, EL.volt.hi, 0.1, 0.14); }
      const n = toss(game, m.x, m.y, m.z, m.r, live ? 14 : 6.5, live ? 7.5 : 1.2, live ? m.out : null);
      if (n) { m.sq = 1; game.audio.play('thud', live ? 1.6 : 1.2); game.fx.shock(m.x, m.y, m.z, m.r * 1.6, live ? EL.volt.hi : EL.flora.hi, 0.35); game.fx.p.emit({ pos: [m.x, m.y + 0.8, m.z], count: 6, frame: S.leaf, life: [0.5, 0.9], speed: [2, 5], dir: [0, 1, 0], spread: 0.8, gravity: 8, size: [0.14, 0.26], color: live ? 0xe8d0ff : 0xa8ffd0, spin: 6 }); }
    }
  });
  game.caps = out; return out;
}

/** 04 · ward stones: old storm-wards standing in the marsh. Tap one and it calls the next bolt down on itself — a wider strike that spares your own works. */
export function wardStones(game, list, { cd = 13 } = {}) {
  const stg = game.stage, out = [], V = rgb(EL.volt.color), HI = rgb(EL.volt.hi);
  const build = (seed) => {
    const rng = new N.RNG(seed), parts = [], c = new THREE.Color();
    const body = N.facet(N.lathe([[0, -0.6], [0.62, -0.6], [0.56, 0.3], [0.44, 1.5], [0.36, 2.5], [0.2, 3.0], [0, 3.15]], 5)); N.xform(body, { r: [rng.range(-0.08, 0.08), rng.next() * 6, rng.range(-0.08, 0.08)] });
    N.paint(body, (x, y, z) => { const band = Math.abs(y - 1.7) < 0.09 || Math.abs(y - 2.1) < 0.05; return c.set(band ? 0xc8a0ff : 0x5c5878).lerp(new THREE.Color(0x9c98b8), N.sat(y / 3) * (band ? 0 : 1)); }); N.glow(body, (x, y) => (Math.abs(y - 1.7) < 0.09 || Math.abs(y - 2.1) < 0.05 ? 0.8 : 0)); parts.push(body);
    const rope = N.tube(N.smoothPts([0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [Math.cos((i / 8) * TAU) * 0.5, 1.15 + Math.sin(i * 1.7) * 0.05, Math.sin((i / 8) * TAU) * 0.5]), 2), 0.055, 5); N.paint(rope, () => 0xe8dcc0); N.glow(rope, 0); parts.push(rope);
    return N.merge(parts);
  };
  const mat = N.toon(game.atm, { vertexColors: true, emissive: 0xb080ff, rim: 0.35, outline: 0.02, outlineColor: 0x1c1830 });
  for (const w of list) {
    const bed = stg.yAt(w.x, w.z), lq = stg.liquidAt(w.x, w.z, bed), y = lq ? lq.level : bed, mesh = new THREE.Mesh(build((w.x * 9 + w.z) | 0), mat); N.addOutline(mesh); mesh.position.set(w.x, y, w.z); mesh.castShadow = true; stg.root.add(mesh);
    stg.blockers.push({ x: w.x, z: w.z, r: 0.8, s: null }); stg.physics.add(new N.Body({ shape: 'box', half: [0.5, 1.8, 0.5], mass: 0, pos: [w.x, y + 1.2, w.z], user: { kind: 'prop' } }));
    const ws = { x: w.x, y, z: w.z, top: y + 3.1, mesh, cd: 0, t: 0, pulse: 0, hit() { this.t = 0; this.cd = cd; this.pulse = 1; game.fx.shock(this.x, this.y, this.z, 7.5, EL.volt.hi, 0.6); } }; out.push(ws);
  }
  stg.nav.rebuildBase();
  const call = (w) => { const st = game.storm; w.t = 6; st.lure = w; st.pending = null; st.t = Math.min(st.t, 1.5); game.audio.play('shot_volt', 0.8); game.fx.rune(w.x, w.y, w.z, 7.5, EL.volt.color, 1.4); };
  game.tapHooks.push((ptr) => { const w = tapPick(game, ptr, out, 2, 48); if (!w) return false; const st = game.storm; if (w.cd > 0 || w.t > 0 || !st || game.phase !== 'wave') { game.audio.play('tap', 0.7); return true; } call(w); return true; });
  game.tickers.push((dt) => {
    const t = game.time, K = N.clamp(game.rig.dist / 34, 1, 2.6);
    for (const w of out) {
      if (w.cd > 0) w.cd -= dt; if (w.t > 0) w.t -= dt; w.pulse = Math.max(0, w.pulse - dt * 2);
      // a ready stone calls the storm down by itself once a group is under it
      if (w.cd <= 0 && w.t <= 0 && game.phase === 'wave' && game.storm && !(game.storm.lure && game.storm.lure.t > 0)) { let n = 0; for (const e of game.enemies) if (!e.dead && e.spawnT > 0.5 && Math.hypot(e.pos.x - w.x, e.pos.z - w.z) < 5.5) n++; w.wait = n ? (w.wait || 0) + dt : 0; if (n >= 3 || (n && w.wait > 2)) { w.wait = 0; call(w); } }
      const ready = w.cd <= 0 && w.t <= 0, k = 1 - N.sat(w.cd / cd);
      game.particles.sprite('add', w.x, w.y + 3.7, w.z, (ready ? 1.2 + Math.sin(t * 5 + w.x) * 0.12 : w.t > 0 ? 2.2 + Math.sin(t * 30) * 0.4 : 0.4 + k * 0.5) * (0.7 + K * 0.3), S.glow, V, ready ? 0.9 : w.t > 0 ? 1 : 0.35);
      game.particles.sprite('add', w.x, w.y + 3.7, w.z, (ready || w.t > 0 ? 0.6 : 0.3) * K, S.fork, HI, ready || w.t > 0 ? 1 : 0.45, 0);
      game.particles.sprite('add', w.x, w.y + 0.3, w.z, 15, S.ring, V, w.t > 0 ? 0.5 : ready && game.phase === 'wave' ? 0.12 : 0.03, 0, 1);
      if (w.t > 0 && game.rng.chance(dt * 12)) game.fx.arcs(w.x, w.y + 2.6, w.z, 1, 1, EL.volt.hi, 0.1, 0.14);
      if (!ready && w.t <= 0) for (let i = 0; i < 8; i++) game.particles.sprite('alpha', w.x + Math.cos((i / 8) * TAU - Math.PI / 2) * 0.55 * K, w.y + 3.7 - Math.sin((i / 8) * TAU - Math.PI / 2) * 0.55 * K, w.z, 0.13 * K, S.dot, i / 8 < k ? HI : [0.2, 0.14, 0.3], 0.85);
    }
  });
  game.wards = out; return out;
}

/** 09 · light prisms: the ruin's old beam-works. Tap one to pour a beam down the sunken road; the last element to strike a prism tints its light. */
export function prisms(game, list, { cd = 16, dur = 2.6 } = {}) {
  const stg = game.stage, out = [], WHITE = { color: 0xfff0c0, hi: 0xffffff };
  const geo = (() => {
    const base = N.facet(N.lathe([[0, 0], [0.55, 0], [0.5, 0.18], [0.3, 0.26], [0.24, 1.5], [0.36, 1.62], [0.4, 1.78], [0, 1.78]], 6)); N.paint(base, shade(0x8a6a58, 0xe8c8a0, 0, 1.8)); N.glow(base, 0);
    const gem = N.facet(N.lathe([[0, 1.9], [0.34, 2.35], [0.3, 2.5], [0, 3.0]], 4)); N.paint(gem, shade(0xffd890, 0xffffff, 1.9, 3)); N.glow(gem, 0.75);
    return N.merge([base, gem]);
  })();
  const mat = N.toon(game.atm, { vertexColors: true, emissive: 0xffd070, rim: 0.6, rimColor: 0xffffff, spec: 0.8, outline: 0.02, outlineColor: 0x3a2418 });
  for (const p of list) {
    const y = stg.yAt(p.a[0], p.a[1]), mesh = new THREE.Mesh(geo, mat); N.addOutline(mesh); mesh.position.set(p.a[0], y, p.a[1]); mesh.castShadow = true; stg.root.add(mesh);
    stg.blockers.push({ x: p.a[0], z: p.a[1], r: 0.6, s: null }); stg.physics.add(new N.Body({ shape: 'box', half: [0.4, 1.4, 0.4], mass: 0, pos: [p.a[0], y + 1.4, p.a[1]], user: { kind: 'prop' } }));
    const by = stg.yAt(p.b[0], p.b[1]), L = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]);
    out.push({ x: p.a[0], y, z: p.a[1], bx: p.b[0], by, bz: p.b[1], ux: (p.b[0] - p.a[0]) / L, uz: (p.b[1] - p.a[1]) / L, L, mesh, cd: 3, on: 0, tick: 0, el: null });
  }
  stg.nav.rebuildBase();
  const beam = (p) => { p.on = dur; p.tick = 0.35; p.cd = cd; game.audio.play('whoosh', 1.6); game.audio.play('shot_' + (p.el || 'fire'), 0.8); };
  game.elementHooks.push((g, x, y, z, r, el) => { if (!EL[el] || el === 'phys') return; for (const p of out) if (p.on <= 0 && Math.hypot(x - p.x, z - p.z) < r + 0.8 && Math.abs(y - p.y - 1) < r + 3 && p.el !== el) { p.el = el; g.fx.hit(el, p.x, p.y + 2.5, p.z, 1.2); } });
  game.tapHooks.push((ptr) => { const p = tapPick(game, ptr, out, 2.2, 48); if (!p) return false; if (p.cd > cd * 0.4 || p.on > 0) { game.audio.play('tap', 0.7); return true; } beam(p); return true; });
  const onLine = (p) => { let n = 0; for (const e of game.enemies) { if (e.dead || e.spawnT < 0.5) continue; const rx = e.pos.x - p.x, rz = e.pos.z - p.z, u = (rx * p.ux + rz * p.uz) / p.L; if (u < 0.05 || u > 1) continue; if (Math.hypot(p.x + p.ux * p.L * u - e.pos.x, p.z + p.uz * p.L * u - e.pos.z) < 1.6 + e.radius && Math.abs(e.pos.y - N.lerp(p.y, p.by, u)) < 3) n++; } return n; };
  game.tickers.push((dt) => {
    const t = game.time, K = N.clamp(game.rig.dist / 34, 1, 2.6);
    for (const p of out) {
      const E = p.el ? EL[p.el] : WHITE, col = rgb(E.color), hi = rgb(E.hi); if (p.cd > 0 && p.on <= 0) p.cd -= dt;
      if (p.cd <= 0 && p.on <= 0 && game.phase === 'wave') { const n = onLine(p); p.wait = n ? (p.wait || 0) + dt : 0; if (n >= 3 || (n && p.wait > 1.6)) { p.wait = 0; beam(p); } }
      const ready = p.cd <= 0 && p.on <= 0, k = 1 - N.sat(p.cd / cd);
      game.particles.sprite('add', p.x, p.y + 2.45, p.z, ready ? 2.4 + Math.sin(t * 4 + p.x) * 0.2 : 1.2, S.glow, col, ready ? 0.7 : 0.3); game.particles.sprite('add', p.x, p.y + 2.45, p.z, (ready ? 0.7 : 0.35) * K, S.star, hi, ready ? 1 : 0.5, t);
      for (let i = 1; i < 7; i++) { const u = (i / 7 + (ready ? t * 0.12 : 0)) % 1; game.particles.sprite('add', p.x + p.ux * p.L * u, N.lerp(p.y, p.by, u) + 0.6, p.z + p.uz * p.L * u, 0.5, S.dot, col, ready ? 0.3 * Math.sin(u * Math.PI) : 0.06, 0, 1); }
      if (!ready && p.on <= 0) for (let i = 0; i < 8; i++) game.particles.sprite('alpha', p.x + Math.cos((i / 8) * TAU - Math.PI / 2) * 0.55 * K, p.y + 3.6 - Math.sin((i / 8) * TAU - Math.PI / 2) * 0.55 * K, p.z, 0.13 * K, S.dot, i / 8 < k ? hi : [0.25, 0.2, 0.15], 0.85);
      if (p.on <= 0) continue; p.on -= dt; const a = [p.x, p.y + 2.45, p.z], b = [p.bx, p.by + 0.7, p.bz], w = 1 + Math.sin(t * 40) * 0.15;
      p.rb = (p.rb || 0) - dt; if (p.rb <= 0) { p.rb = 0.07; game.ribbons.bolt(a, b, { width: 0.75 * w, color: E.color, life: 0.12, jag: 0.05, forks: 0 }); game.ribbons.bolt(a, b, { width: 0.28, color: 0xffffff, life: 0.12, jag: 0.03, forks: 0 }); }
      game.particles.sprite('add', p.bx, p.by + 0.5, p.bz, 3.4 * w, S.flare, col, 0.8); if (game.rng.chance(dt * 30)) { const u = game.rng.next(); game.fx.p.emit({ pos: [p.x + p.ux * p.L * u, N.lerp(p.y + 2.4, p.by + 0.7, u), p.z + p.uz * p.L * u], count: 1, frame: S.spark, blend: 'add', life: [0.3, 0.6], speed: [1, 3], dir: [0, 1, 0], spread: 1, size: [0.1, 0.2], color: E.hi }); }
      p.tick -= dt; if (p.tick > 0) continue; p.tick = 0.3;
      for (const e of game.enemies) { if (e.dead) continue; const rx = e.pos.x - p.x, rz = e.pos.z - p.z, u = N.sat((rx * p.ux + rz * p.uz) / p.L), d = Math.hypot(p.x + p.ux * p.L * u - e.pos.x, p.z + p.uz * p.L * u - e.pos.z); if (d > 1.5 + e.radius || Math.abs(e.pos.y - N.lerp(p.y, p.by, u)) > 3) continue; e.damage(game.reactBase * 0.8, p.el || 'phys', { gauge: 1, src: p }); if (!p.el) game.fx.sparks(e.pos.x, e.pos.y + 1, e.pos.z, 4, 0xfff0c0, 5); }
    }
  });
  game.prisms = out; return out;
}

/** 10 · dark mire: pools of the deep's black ooze smother every core that stands near them. A crystal's pulse burns the mire away for a while — so wake the crystals. */
export function darkMire(game, list, { clear = 24, reach = 7 } = {}) {
  const stg = game.stage, out = list.map((m) => ({ x: m.x, z: m.z, y: stg.yAt(m.x, m.z), r: m.r ?? 3, off: 0, k: 1 })), INK = [0.34, 0.08, 0.55], VIO = [0.85, 0.35, 1], GOLD = [1, 0.85, 0.5];
  game.tickers.push((dt) => {
    const t = game.time;
    for (const c of game.resonators || []) if (c.pulse > 0.9) for (const m of out) if (Math.hypot(c.x - m.x, c.z - m.z) < reach && m.off < clear - 1) { if (m.off <= 0) { game.fx.shock(m.x, m.y, m.z, m.r * 1.4, 0xffe8a0, 0.6); game.fx.steam(m.x, m.y + 0.4, m.z, 8, 1.4, 0x6a4a9a); game.audio.play('shatter', 1.4); } m.off = clear; }
    for (const m of out) {
      if (m.off > 0 && game.phase === 'wave') m.off -= dt; m.k = N.damp(m.k, m.off > 0 ? 0 : 1, 3, dt); const k = m.k;
      if (k > 0.02) {
        for (let i = 0; i < 5; i++) { const a = i * 2.4 + m.x, rr = i ? m.r * 0.45 : 0; game.particles.sprite('alpha', m.x + Math.cos(a) * rr, m.y + 0.45, m.z + Math.sin(a) * rr, m.r * (i ? 1.25 : 2) * (1 + Math.sin(t * 0.8 + i) * 0.05), S.scorch, INK, 0.8 * k, a + t * 0.05, 1); }
        game.particles.sprite('add', m.x, m.y + 0.5, m.z, m.r * 2.5, S.ring, VIO, 0.75 * k, 0, 1); game.particles.sprite('add', m.x, m.y + 0.52, m.z, m.r * 2.2, S.spiral, VIO, (0.22 + Math.sin(t * 2 + m.x) * 0.06) * k, t * 0.25, 1);
        if (game.rng.chance(dt * 6 * k)) { const a = game.rng.next() * TAU, rr = game.rng.range(0, m.r * 0.8); game.fx.p.emit({ pos: [m.x + Math.cos(a) * rr, m.y + 0.4, m.z + Math.sin(a) * rr], count: 1, frame: game.rng.chance(0.5) ? S.bubble : S.wisp, blend: 'alpha', life: [0.8, 1.5], speed: [0.3, 1], dir: [0, 1, 0], spread: 0.3, size: [0.2, 0.5], grow: 1.5, color: 0x5a2a9a, alpha: 0.7, fadeIn: 0.2, fadeOut: 0.5 }); }
      } else if (m.off > 0 && m.off < 5 && Math.sin(t * 8) > 0) game.particles.sprite('add', m.x, m.y + 0.5, m.z, m.r * 2.5, S.ring, VIO, 0.3, 0, 1);
      if (m.off > 0) game.particles.sprite('add', m.x, m.y + 0.5, m.z, m.r * 1.6, S.rune, GOLD, 0.25 * (1 - k), t * 0.3, 1);
    }
    for (const p of game.pieces) {
      if (!p.alive || !(p.D.turret || p.D.dev)) continue; let s = 0; for (const m of out) if (m.k > 0.5 && Math.hypot(p.pos.x - m.x, p.pos.z - m.z) < m.r + 1.6) s = 1;
      p.mire = N.damp(p.mire || 0, s, 4, dt); p.rateK = 1 - 0.55 * p.mire;
      if (p.mire > 0.1) { const P = p.pos; game.particles.sprite('alpha', P.x, P.y + 0.5, P.z, 2.4, S.smoke, INK, 0.55 * p.mire, t * 0.4 + P.x); if (game.rng.chance(dt * 4 * p.mire)) game.fx.p.emit({ pos: [P.x, P.y + 0.2, P.z], count: 1, frame: S.wisp, blend: 'alpha', life: [0.7, 1.2], speed: [0.6, 1.4], dir: [0, 1, 0], spread: 0.4, radius: 0.5, size: [0.3, 0.6], grow: 1.4, color: 0x4a2080, alpha: 0.7, fadeOut: 0.5 }); }
    }
  });
  game.mire = out; return out;
}
