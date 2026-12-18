// Ground — the terrain as an elemental body. Elements cling to the ground as they cling to everything else; where some has landed there is a patch,
// and a patch is a vessel like any other (evolution.js: turf, soil, pond): what lies on it fades, meets the next element that arrives, and is
// passed on to whoever stands in it. What a patch looks like and does is only a reading of what it carries:
//   water → a puddle (wets)                 ice → a sheet (slippery, chills)          fire → flames (burn; on turf they travel)
//   water + lightning → a live puddle       flora → undergrowth                        lightning alone → sparks, gone in a moment
// and the meetings come out of the one table every vessel uses: fire on water leaves steam, fire on ice leaves meltwater, frost turns a puddle
// to ice, anything green feeds a fire, flora in water sprouts a seed.
// Two things only the ground does:
//   - turf burns on: a patch of fire on grass lights the grass next to it, further downwind, each time with less — and leaves scorched earth that will not catch again for a while
//   - open water freezes over: frost on a river makes a floe that carries walkers and whatever is set on it, until it melts and drops them
// A level may lay a sheet of its own over part of the ground (a lake frozen for good): what reaches the ground there is the sheet's to deal with (`sheets`).
// The ground is one node of the exchange that is everywhere (it takes what is released over it and what rolling, burning things leave on it);
// every patch is a node that gives.
import * as N from 'ningine';
import { Vessel } from '@ningine/gameplay';
import { Seed } from './pieces.js';
import { TERRAIN } from './evolution.js';
const S = N.SPR, TAU = Math.PI * 2;
const COL = { shockDeep: [0.36, 0.3, 0.95], iceDeep: [0.35, 0.7, 0.95], puddle: [0.16, 0.5, 1], puddleHi: [0.7, 0.9, 1], ice: [0.72, 0.94, 1], iceHi: [1, 1, 1], fire: [1, 0.5, 0.16], shock: [0.72, 0.5, 1], shockHi: [0.95, 0.88, 1], steam: [0.95, 0.97, 1], growth: [0.45, 0.8, 0.25], growthHi: [0.8, 1, 0.5] };
/** how much a patch passes on, each round, to what stands in it: too little at a time to touch a finished core, enough to fill a seat, light a beam or soak a stone */
const GIVE = 0.5;
/** what a patch of each sort does counts as that reaction's work */
const PATCH_RX = { shock: 'charged' };
const CAP = 28, MAX_R = 2.7, SCORCH = 22, STEAM_LIFE = 2.4;
let NEXT = 1;

/** somewhere an element lies on the ground: a vessel, and a node of the exchange that gives what it carries */
class Patch {
  constructor(G, x, y, z, r, surf, over) {
    this.G = G; this.id = 'gnd' + NEXT++; this.x = x; this.y = y; this.z = z; this.r = r; this.surf = surf; this.over = over; this.pos = { x, y, z }; this.ground = true;
    this.v = new Vessel(this, TERRAIN[over]); this.t = 0; this.seedCd = 0; this.kin = false; this.burnt = false; this.pts = []; this.by = G.g.log.who; this.floe = null; this.level = y;
  }
  get reach() { return this.r * 0.85; }
  /** what it is, by what it carries (null: nothing any more) */
  get type() { const o = this.v.out; return o.fire > 0.05 ? 'fire' : o.ice > 0.05 ? 'ice' : this.over === 'pond' ? null : o.water > 0.05 ? (o.volt > 0.05 ? 'shock' : 'puddle') : o.volt > 0.05 ? 'spark' : o.flora > 0.05 ? 'growth' : null; }
  get rx() { return PATCH_RX[this.type]; }
  onReact(rx, d) { this.G.react(this, rx, d); }
  offers(O) { const o = this.v.out; for (const el in o) if (o[el] > 0.15) O.push(el, GIVE); }
  gives(b) { return !b.terrain && !b.wades; }   // (not to the ground it lies on; and a boulder helps itself as it rolls through)
  /** what a thing takes from a patch is gone from the patch (what the living take is too little to count) */
  gave(el, got, b) { if (!b.creature) this.v.out[el] = Math.max(0, this.v.out[el] - got); }
}

export class Ground {
  constructor(game) { this.g = game; this.list = []; this.clouds = []; this.scorched = []; this.sheets = []; this.pos = { x: 0, y: 0, z: 0 }; this.terrain = true; this.crustT = 0; this.crustDirty = false; }
  /** a level's own cover over part of the ground: {covers(x, z) → bool, land(x, z, r, el, units)}. Nothing lies on it; the sheet answers for what lands there */
  sheet(s) { this.sheets.push(s); return s; }
  // ── as a node of the exchange: the ground is wherever there is ground ──
  distTo(x, y, z) { const h = this.g.stage.yAt(x, z); if (h < -1e8) return 1e9; const lq = this.g.stage.liquidAt(x, z, h); return y - (lq ? lq.level : h); }
  take(el, units, src, how, at) {
    if (how === 'supply') { for (const f of this.list) f.v.take(el, units, true); return units; }   // weather falls on what already lies there; it does not start patches of its own
    const rel = how === 'release'; let x = rel ? at.x : at.pos.x, z = rel ? at.z : at.pos.z; const y = rel ? at.y : at.pos.y - (at.reach || 0);
    if (rel) return this.land(x, y, z, N.clamp(at.r * 0.62, 0.8, 2.6), el, units, { reach: at.r }) ? units : 0;
    // by contact: what rolls or burns on the ground leaves its mark there. Sparks land a little downwind; burning timber is enough to set turf alight
    const ex = this.g.exchange, k = ex.carried[el] || 0; if (k) { x += ex.wind.x * ex.drift * k; z += ex.wind.z * ex.drift * k; }
    return this.land(x, y, z, Math.min(1.2, (at.reach || 1) * 1.1), el, units, { reach: at.reach || 1, sure: el === 'fire' && !!at.burns }) ? units : 0;
  }
  /** the patch under a point (optionally only of one type) */
  at(x, z, y, type) { for (const f of this.list) if ((!type || f.type === type) && Math.hypot(f.x - x, f.z - z) < f.r && (y === undefined || Math.abs(f.y - y) < 1.6)) return f; return null; }
  /** does grass grow here, and is it still there to burn? */
  turfAt(x, z) { const g = this.g; if (!g.stage.grassAt(x, z)) return false; for (const s of this.scorched) if (g.time < s.until && Math.hypot(s.x - x, s.z - z) < s.r) return false; return true; }
  /**
   * `units` of an element reach the ground at (x,y,z). Every patch within reach takes it; where none lies yet, a new one of radius r is laid —
   * if there is enough of it to stay (a splash under 1 dries off bare ground; o.sure: it stays anyway). o.fresh: it is only for ground that carries
   * nothing yet (a fire creeping on). → the patch it ended up on, or null
   */
  land(x, y, z, r, el, units, o = null) {
    const g = this.g, st = g.stage; if (y === undefined || y === null) y = st.yAt(x, z); if (y < -1e8 || !(units > 0) || el === 'stone') return null;
    const reach = (o && o.reach) || r; if (el === 'wind') { this.fan(x, y, z, reach); return null; }
    for (const sh of this.sheets) if (sh.covers(x, z)) { sh.land(x, z, reach, el, units); return null; }
    const s = st.ground.below(x, y + 0.6, z, 1.2); if (!s) return null; y = st.ground.y; let over = null;
    if (s === st.groundSurf) { const lq = st.liquidAt(x, z, y); if (lq) { if (lq.kind !== 'water') return null; over = 'pond'; y = lq.level; } }   // open water is its own thing (and lava takes nothing)
    let on = null;
    for (const f of this.list) { if (Math.abs(f.y - y) > reach + 2.2) continue; const d = Math.hypot(f.x - x, f.z - z); if (d > f.r + reach * 0.75) continue; if (!(o && o.fresh)) f.v.take(el, units); if (!on && d < Math.max(f.r, r) * 0.8 && Math.abs(f.y - y) < 1.6) on = f; }
    if (on) { if (o && o.fresh) return null; if (on.v.on(el) > 0.05 && on.r < MAX_R) { on.r = Math.min((o && o.max) || MAX_R, Math.max(on.r, r) + 0.12); this.shape(on); } return on; }
    if (units < 1 && !(o && o.sure)) return null;
    if (over === 'pond' && el !== 'ice') return null;   // only frost stays on open water
    if (!over) over = this.turfAt(x, z) ? 'turf' : 'soil';
    if (this.list.length >= CAP) { let old = null; for (const f of this.list) if (!f.floe && (!old || f.v.sum < old.v.sum)) old = f; if (old) old.v.clear(); }
    const f = new Patch(this, x, y, z, Math.min(r, (o && o.max) || MAX_R), s, over); if (!f.v.take(el, units, true) || !f.type) return null;
    this.shape(f); this.list.push(f); g.exchange.add(f); if (over === 'pond') this.freeze(f); return f;
  }
  /** seven marks that follow the ground, so that a patch reads on a slope */
  shape(f) { const st = this.g.stage; f.pts.length = 0; f.pts.push([f.x, f.y, f.z, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.047 + f.x, px = f.x + Math.cos(a) * f.r * 0.55, pz = f.z + Math.sin(a) * f.r * 0.55; let h = f.floe || f.over === 'pond' ? f.y : f.surf.heightAt(px, pz); if (!(h > -1e8) || Math.abs(h - f.y) > 1.2) h = f.y; f.pts.push([px, h, pz, 0.62]); } }
  inside(f, e) { return !e.dead && !e.fly && !e.airborne && e.spawnT > 0.3 && Math.abs(e.pos.y - f.y) < 1.5 && Math.hypot(e.pos.x - f.x, e.pos.z - f.z) < f.r + e.radius * 0.4; }

  // ── what the meetings on a patch leave behind ──
  react(f, rx, d) {
    const g = this.g, fx = g.fx, big = d.amount >= 0.5;
    if (big) g.log.reaction(rx, f.x, f.z);
    if (d.product === 'steam') { if (big) this.steam(f.x, f.y, f.z, f.r); else fx.p.emit({ pos: [f.x, f.y + 0.3, f.z], count: 3, frame: S.smoke, radius: f.r * 0.5, flatSpawn: true, life: [0.5, 0.9], speed: [0.5, 1.6], dir: [0, 1, 0], spread: 0.3, size: [0.6, 1], grow: 1.5, color: 0xffffff, alpha: 0.3 }); }
    else if (d.product === 'seed') { if (f.seedCd <= 0 && g.seeds.length < 14) { f.seedCd = 2.6; g.seeds.push(new Seed(g, f.x + g.rng.range(-0.5, 0.5), f.y + 0.2, f.z + g.rng.range(-0.5, 0.5))); fx.reaction('bloom', f.x, f.y, f.z); g.audio.play('puff', 1.3); } }
    else if (d.product === 'blast') { if (big) { g.audio.play('boom', 1.2); fx.explosion(f.x, f.y + 0.3, f.z, 1.6, 0xff8038, 0xfff0b0); g.stage.physics.explode(f.x, f.y - 0.3, f.z, 3.2, 4, 0.6); g.log.as(f, 'overload', () => g.area(f.x, f.y, f.z, 2.8, 'fire', g.reactBase * 1.2, { gauge: 0, air: true, dry: true })); } }
    else if (rx === 'frozen') { fx.shock(f.x, f.y, f.z, f.r * 1.2, 0xc8f2ff, 0.4); fx.spikes(f.x, f.y, f.z, f.r * 0.7, 6, 0xeaffff, { h: 0.6, colorEnd: 0x8fe6ff, life: 0.6 }); g.audio.play('shatter', 1.6, 0.4); }
    else if (rx === 'melt') { fx.p.emit({ pos: [f.x, f.y + 0.3, f.z], count: 6, frame: S.smoke, radius: f.r * 0.6, flatSpawn: true, life: [0.5, 0.9], speed: [0.5, 1.6], dir: [0, 1, 0], spread: 0.3, size: [0.7, 1.2], grow: 1.5, color: 0xffffff, alpha: 0.3 }); g.audio.play('hiss', 1.4, 0.5); }
  }
  /** water met fire: a scalding cloud hangs there for a moment */
  steam(x, y, z, r) {
    const g = this.g, fx = g.fx; let c = null; for (const q of this.clouds) if (Math.hypot(q.x - x, q.z - z) < Math.max(q.r, r) * 0.8) c = q;
    if (c) c.life = STEAM_LIFE; else { c = { id: 'gnd' + NEXT++, type: 'steam', x, y, z, r, life: STEAM_LIFE, t: 0, tk: 0, by: g.log.who, pos: { x, y, z } }; this.clouds.push(c); }
    g.audio.play('hiss', 0.9, 0.7); fx.shock(x, y, z, r * 1.3, 0xffffff, 0.35);
    fx.p.emit({ pos: [x, y + 0.3, z], count: 12, frame: S.smoke, radius: r * 0.7, flatSpawn: true, life: [0.7, 1.3], speed: [1, 3], dir: [0, 1, 0], spread: 0.5, size: [0.9, 1.6], grow: 1.6, color: 0xffffff, alpha: 0.4 });
    g.log.as(undefined, 'vaporize', () => { for (const e of g.enemies) if (this.inside(c, e)) e.damage(g.reactBase * 0.8, 'phys', { silent: true }); });
    return c;
  }
  /** wind over the ground: it fans every fire it reaches (which may then travel again) and blows the steam away */
  fan(x, y, z, r) {
    for (const f of this.list) { if (Math.abs(f.y - y) > r + 2.2 || Math.hypot(f.x - x, f.z - z) > f.r + r * 0.75) continue; const o = f.v.out; if (o.fire > 0.05) { o.fire = Math.min(6, o.fire + 1); f.r = Math.min(MAX_R, f.r + 0.3); f.kin = false; f.t = Math.min(f.t, 0.6); this.shape(f); } }
    for (const c of this.clouds) if (Math.hypot(c.x - x, c.z - z) < c.r + r) c.life = Math.min(c.life, 0.3);
  }
  /** fire on turf lights the turf beside it: downwind if there is a wind, anywhere if not; each child gets less than its parent had */
  spread(f, amount) {
    const g = this.g, st = g.stage, w = g.exchange.wind, wl = Math.hypot(w.x, w.z), a0 = wl > 0.15 ? Math.atan2(w.z, w.x) : g.rng.next() * TAU, step = f.r * (1.5 + Math.min(1, wl) * 0.5); let made = 0;
    for (const da of wl > 0.15 ? [0, 0.8, -0.8] : [0, 2.1, -2.1]) {
      if (made >= 2) break; const px = f.x + Math.cos(a0 + da) * step, pz = f.z + Math.sin(a0 + da) * step, py = st.yAt(px, pz);
      if (py < -1e8 || Math.abs(py - f.y) > 1.6 || !this.turfAt(px, pz) || this.at(px, pz, py)) continue;
      if (this.land(px, py, pz, Math.max(0.9, f.r * 0.92), 'fire', amount * 0.5, { sure: true, fresh: true })) made++;
    }
  }
  /** a sheet of ice on open water: solid enough to stand and to build on, and a way across */
  freeze(f) {
    const g = this.g, st = g.stage; f.floe = st.physics.add(new N.Body({ shape: 'box', half: [f.r * 0.8, 0.14, f.r * 0.8], mass: 0, friction: 0.2, pos: [f.x, f.y - 0.14, f.z], user: { floe: f, stand: f.y } }));
    st.crusts.push(f); this.crustDirty = true; g.fx.shock(f.x, f.y, f.z, f.r * 1.3, 0xc8f2ff, 0.5); g.fx.spikes(f.x, f.y, f.z, f.r * 0.7, 7, 0xeaffff, { h: 0.5, colorEnd: 0x8fe6ff, life: 0.6 }); g.audio.play('freeze', 1.2);
  }
  drop(f) {
    const g = this.g, st = g.stage, ph = st.physics; g.exchange.remove(f);
    if (f.burnt) { this.scorched.push({ x: f.x, z: f.z, r: f.r * 1.15, until: g.time + SCORCH }); if (this.scorched.length > 48) this.scorched.shift(); g.fx.decal(S.scorch, f.x, f.y, f.z, f.r * 2.1, 0x201410, 9, { alpha: 0.55 }); }
    if (f.floe) { ph.remove(f.floe); const i = st.crusts.indexOf(f); if (i >= 0) st.crusts.splice(i, 1); this.crustDirty = true; const R = f.r + 2.5; for (const b of ph.bodies) if (b.invMass > 0 && b.sleeping && Math.hypot(b.pos.x - f.x, b.pos.z - f.z) < R) b.wake(); g.fx.splash(f.x, f.y, f.z, 1.2); g.audio.play('shatter', 0.8, 0.5); f.floe = null; }
  }

  update(dt, realDt) {
    const g = this.g, L = this.list, ps = g.particles, fx = g.fx, rng = g.rng, t = g.eng.realTime;
    if (dt > 0 && this.crustDirty && (this.crustT -= dt) <= 0) { this.crustDirty = false; this.crustT = 0.4; g.stage.nav.rebuildBase(); g.navDirty = true; g.navT = 0; }
    for (let i = L.length - 1; i >= 0; i--) {
      const f = L[i]; let ty = f.type;
      if (dt > 0) {
        f.v.update(dt); f.t += dt; f.seedCd -= dt; ty = f.type; if (!ty) { this.drop(f); L.splice(i, 1); continue; }
        const o = f.v.out;
        if (ty === 'fire') {
          if (f.over === 'turf') { f.burnt = true; if (!f.kin && f.t > 0.9 && o.fire >= 1.2) { f.kin = true; g.log.as(f, undefined, () => this.spread(f, o.fire)); } }
          if (rng.chance(dt * 26 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()) * 0.9; fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.15, f.z + Math.sin(a) * r], count: 1, frame: S.flame, life: [0.35, 0.7], speed: [0.6, 1.8], dir: [0, 1, 0], spread: 0.25, size: [0.35, 0.7], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); }
        } else if (ty === 'ice') { if (rng.chance(dt * 4)) { const a = rng.next() * TAU, r = f.r * rng.next(); fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.2, f.z + Math.sin(a) * r], count: 1, frame: S.star, life: [0.4, 0.7], size: [0.12, 0.22], color: 0xffffff, spin: 3, fadeIn: 0.3 }); } }
        else if (ty === 'shock' || ty === 'spark') { if (rng.chance(dt * 12)) fx.forks(f.x + rng.range(-f.r, f.r) * 0.6, f.y + 0.3, f.z + rng.range(-f.r, f.r) * 0.6, 1, 0xb088ff, 0.8, 0.3); }
      }
      if (!ty) continue;
      // the patch itself (drawn clear of the grass, like every other ground mark)
      const o = f.v.out, most = Math.max(o.fire || 0, o.ice || 0, o.water || 0, o.volt || 0, o.flora || 0), a = Math.min(1, f.t * 4, most * 1.5);
      for (const p of f.pts) { const sz = f.r * 2 * p[3] * (p[3] === 1 ? 1 : 1.25), x = p[0], y = p[1] + (f.floe ? 0.08 : 0.46), z = p[2], mid = p[3] === 1;
        if (ty === 'puddle' || ty === 'shock') { ps.sprite('alpha', x, y, z, sz, S.dot, ty === 'shock' ? COL.shockDeep : COL.puddle, 0.5 * a, 0, 1); if (mid) { for (let k = 0; k < 2; k++) { const u = (t * 0.45 + f.x + k * 0.5) % 1; ps.sprite('alpha', x, y + 0.03, z, sz * (0.3 + u * 0.75), S.ripple, COL.puddleHi, 0.75 * a * (1 - u), 0, 1); } ps.sprite('alpha', x, y + 0.02, z, sz * 1.06, S.ring, COL.puddleHi, 0.7 * a, 0, 1); }
          if (ty === 'shock' && (mid || (Math.floor(t * 9 + p[0] * 3) & 3) === 0)) ps.sprite('add', x, y + 0.05, z, sz * (mid ? 0.9 : 0.7), S.fork, COL.shock, (0.3 + 0.3 * Math.abs(Math.sin(t * 23 + p[0] * 7))) * a, Math.floor(t * 12 + p[2]) * 1.9, 1); }
        else if (ty === 'ice') { ps.sprite('alpha', x, y, z, sz, S.dot, COL.ice, (f.floe ? 0.9 : 0.72) * a, 0, 1); if (mid) { ps.sprite('alpha', x, y + 0.02, z, sz * 1.1, S.flake, COL.iceHi, 0.75 * a, f.x, 1); ps.sprite('alpha', x, y + 0.03, z, sz * 1.06, S.ring, COL.iceHi, 0.9 * a, 0, 1); ps.sprite('alpha', x, y + 0.04, z, sz * 0.8, S.crack, COL.iceDeep, 0.5 * a, f.z, 1); } }
        else if (ty === 'fire') { ps.sprite('alpha', x, y - 0.2, z, sz, S.scorch, [0.1, 0.05, 0.04], 0.5 * a, f.z, 1); ps.sprite('add', x, y, z, sz * 1.15, S.glow, COL.fire, (0.4 + 0.12 * Math.sin(t * 9 + p[0])) * a, 0, 1); if (mid) ps.sprite('add', x, y + 0.02, z, sz * 1.05, S.ring, COL.fire, 0.55 * a, t * 0.8, 1); }
        else if (ty === 'growth') { ps.sprite('alpha', x, y, z, sz, S.dot, COL.growth, 0.4 * a, 0, 1); ps.sprite('alpha', x, y + 0.04, z, sz * 0.7, S.leaf, COL.growthHi, 0.85 * a, p[0] * 3 + p[2], 1); if (mid) ps.sprite('alpha', x, y + 0.02, z, sz * 1.06, S.ring, COL.growthHi, 0.6 * a, 0, 1); }
        else if (ty === 'spark' && (mid || (Math.floor(t * 9 + p[0] * 3) & 1) === 0)) ps.sprite('add', x, y + 0.05, z, sz * 0.8, S.fork, COL.shock, (0.4 + 0.4 * Math.abs(Math.sin(t * 23 + p[0] * 7))) * a, Math.floor(t * 12 + p[2]) * 1.9, 1);
      }
      if (ty === 'shock') ps.sprite('alpha', f.x, f.y + 0.52, f.z, f.r * 2.15, S.ring, COL.shockHi, 0.85 * a, t * 2, 1);
    }
    // steam: no element of its own any more, only what it does while it hangs there
    const C = this.clouds; for (let i = C.length - 1; i >= 0; i--) {
      const c = C[i];
      if (dt > 0) { c.life -= dt; c.t += dt; c.tk -= dt; if (c.life <= 0) { C.splice(i, 1); continue; }
        if (c.tk <= 0) { c.tk = 0.5; g.log.as(c, 'vaporize', () => { for (const e of g.enemies) if (this.inside(c, e)) { e.damage(g.reactBase * 0.22, 'phys', { silent: true }); e.hinder(0.6, 0.7); } }); }
        if (rng.chance(dt * 16 * c.r)) { const a = rng.next() * TAU, r = c.r * Math.sqrt(rng.next()); fx.p.emit({ pos: [c.x + Math.cos(a) * r, c.y + 0.3, c.z + Math.sin(a) * r], count: 1, frame: S.smoke, life: [0.8, 1.4], speed: [0.5, 1.4], dir: [0, 1, 0], spread: 0.3, size: [0.9, 1.5], grow: 1.5, color: 0xffffff, alpha: 0.32, fadeIn: 0.2 }); } }
      ps.sprite('alpha', c.x, c.y + 0.46, c.z, c.r * 2, S.dot, COL.steam, 0.22 * Math.min(1, c.t * 4, c.life * 1.5), 0, 1);
    }
  }
  clear() { for (const f of this.list) this.drop(f); this.list.length = 0; this.clouds.length = 0; this.scorched.length = 0; }
}
