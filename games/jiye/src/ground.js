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
// patches exchange finite doses at their boundaries. Wind and boiling move them through the air (drift.js).
import * as N from 'ningine';
import { Vessel } from '@ningine/gameplay';
import { TERRAIN, crossing, current } from './evolution.js';
import { lift, steam, trajectory, CAP as AIR_CAP } from './drift.js';
const S = N.SPR, TAU = Math.PI * 2;
const COL = { shockDeep: [0.36, 0.3, 0.95], iceDeep: [0.085, 0.29, 0.6], puddle: [0.038, 0.32, 0.65], puddleHi: [0.47, 0.86, 0.94], ice: [0.4, 0.73, 0.87], iceHi: [0.86, 0.97, 1], fire: [1, 0.5, 0.16], shockHi: [0.95, 0.88, 1], growth: [0.45, 0.8, 0.25], growthHi: [0.8, 1, 0.5] };
/** how much a patch passes on, each round, to what stands in it: too little at a time to touch a finished core, enough to fill a seat, light a beam or soak a stone */
const GIVE = 0.5;
/** what a patch of each sort does counts as that reaction's work */
const PATCH_RX = { shock: 'charged' };
const CAP = 28, MAX_R = 2.7, SCORCH = 22;

/** somewhere an element lies on the ground: a vessel, and a node of the exchange that gives what it carries */
class Patch {
  constructor(G, x, y, z, r, surf, over) {
    this.G = G; this.id = 'gnd' + G.nextId++; this.x = x; this.y = y; this.z = z; this.r = r; this.surf = surf; this.over = over; this.pos = { x, y, z }; this.ground = this.contactOnly = true;
    this.v = new Vessel(this, TERRAIN[over]); this.t = 0; this.seedCd = 0; this.kin = false; this.burnt = false; this.pts = []; this.by = G.g.log.who; this.floe = null; this.level = y;
  }
  get reach() { return this.r; }
  /** what it is, by what it carries (null: nothing any more) */
  get type() { const o = this.v.out; return o.ice > 0.05 ? 'ice' : this.over === 'pond' ? null : o.fire > 0.05 ? 'fire' : o.water > 0.05 ? (o.volt > 0.05 ? 'shock' : 'puddle') : o.volt > 0.05 ? (o.flora > 0.05 ? 'quicken' : 'spark') : o.flora > 0.05 ? 'growth' : null; }
  get rx() { return PATCH_RX[this.type]; }
  onReact(rx, d) { this.G.g.product(this, rx, d); }
  apply(el, units, src) {
    const g = this.G.g, was = this.type;
    return g.log.as(src, undefined, () => {
      const took = this.v.take(el, units);
      if (!took) return 0;
      const ty = this.type;
      if (ty !== was && (ty === 'shock' || ty === 'quicken')) {
        const rx = ty === 'shock' ? 'charged' : 'quicken';
        g.log.reaction(rx, this.x, this.z); g.fx.reaction(rx, this.x, this.y, this.z);
      }
      if (ty !== was || el === 'volt') this.by = g.log.who;
      return took;
    });
  }
  // Ground already handles releases, weather and footprints. Only a neighbour's advancing front arrives here.
  take(el, u, src) {
    if (src.ground) {
      if (this.surf !== src.surf || Math.abs(this.y - src.y) > 1.2) return 0;
      u = Math.min(u, crossing(el, src.v, this.v));
    } else if (el === 'volt' && src.vessel) u = Math.min(u, current(src.vessel, this.v));
    else return 0;
    return u > 0.05 ? this.apply(el, u, src) : 0;
  }
  offers(O) { const o = this.v.out; for (const el in o) if (o[el] > 0.15) O.push(el, o[el]); }
  gives(b) { return !b.terrain && !b.wades; }
  portion(el, u, b) {
    if (el === 'volt' && this.v.on('ice')) return 0;
    if (b.ground) return this.v.on(el);
    if (el === 'volt' && b.burns) return current(this.v, b.vessel);
    return Math.min(this.v.on(el), GIVE);
  }
  gave(el, got, b) {
    if (!b.creature) this.v.draw(el, got);
    if (b.ground || (b.burns && el === 'volt')) this.G.g.fx.transfer(el, this.pos, b.pos);
  }
}

export class Ground {
  constructor(game) { this.g = game; this.nextId = 1; this.list = []; this.clouds = []; this.scorched = []; this.sheets = []; this.pos = { x: 0, y: 0, z: 0 }; this.terrain = true; this.crustT = 0; this.crustDirty = false; }
  /** a level's own cover over part of the ground: {covers(x, z) → bool, land(x, z, r, el, units)}. Nothing lies on it; the sheet answers for what lands there */
  sheet(s) { this.sheets.push(s); return s; }
  // ── as a node of the exchange: the ground is wherever there is ground ──
  distTo(x, y, z) { const h = this.g.stage.yAt(x, z); if (h < -1e8) return 1e9; const lq = this.g.stage.liquidAt(x, z, h); return y - (lq ? lq.level : h); }
  take(el, units, src, how, at) {
    if (how === 'supply') { for (const f of this.list) f.apply(el, units, src); return units; }   // weather falls on what already lies there; it does not start patches of its own
    const rel = how === 'release'; let x = rel ? at.x : at.pos.x, z = rel ? at.z : at.pos.z; const y = rel ? at.y : at.pos.y - (at.reach || 0);
    if (rel) return this.land(x, y, z, N.clamp(at.r * 0.62, 0.8, 2.6), el, units, { reach: at.r, src }) ? units : 0;
    // by contact: what rolls or burns on the ground leaves its mark there. Sparks land a little downwind; burning timber is enough to set turf alight
    const ex = this.g.exchange, k = ex.carried[el] || 0; if (k) { x += ex.wind.x * ex.drift * k; z += ex.wind.z * ex.drift * k; }
    return this.land(x, y, z, Math.min(1.2, (at.reach || 1) * 1.1), el, units, { reach: at.reach || 1, src, sure: el === 'fire' && !!at.burns }) ? units : 0;
  }
  /** the patch under a point (optionally only of one type) */
  at(x, z, y, type) { for (const f of this.list) if (f.type && (!type || f.type === type) && Math.hypot(f.x - x, f.z - z) < f.r && (y === undefined || Math.abs(f.y - y) < 1.6)) return f; return null; }
  /** does grass grow here, and is it still there to burn? */
  turfAt(x, z) { const g = this.g; if (!g.stage.grassAt(x, z)) return false; for (const s of this.scorched) if (g.time < s.until && Math.hypot(s.x - x, s.z - z) < s.r) return false; return true; }
  /**
   * `units` of an element reach the ground at (x,y,z). Every patch within reach takes it; where none lies yet, a new one of radius r is laid —
   * if there is enough of it to stay (a splash under 1 dries off bare ground; o.sure: it stays anyway). o.fresh: it is only for ground that carries
   * nothing yet (a fire creeping on). → the patch it ended up on, or null
   */
  land(x, y, z, r, el, units, o = null) {
    const g = this.g, st = g.stage; if (y === undefined || y === null) y = st.yAt(x, z); if (y < -1e8 || !(units > 0)) return null;
    const reach = (o && o.reach) || r; if (el === 'wind') { this.fan(x, y, z, reach, units, o?.src); return null; }
    if (el === 'stone') { this.crystallize(x, y, z, reach, units); return null; }
    for (const sh of this.sheets) if (sh.covers(x, z)) { sh.land(x, z, reach, el, units); return null; }
    const s = st.ground.below(x, y + 0.6, z, 1.2); if (!s) return null; y = st.ground.y; let over = null;
    if (s === st.groundSurf) { const lq = st.liquidAt(x, z, y); if (lq) { if (lq.kind !== 'water') return null; over = 'pond'; y = lq.level; } }   // open water is its own thing (and lava takes nothing)
    let on = null;
    for (const f of this.list) { if (f.surf !== s || Math.abs(f.y - y) > 1.6) continue; const d = Math.hypot(f.x - x, f.z - z); if (d > f.r + reach * 0.75) continue; if (!(o && o.fresh)) f.apply(el, units, o?.src); if (!on && d < Math.max(f.r, r) * 0.8 && Math.abs(f.y - y) < 1.6) on = f; }
    if (on) { if (o && o.fresh) return null; if (on.v.on(el) > 0.05 && on.r < MAX_R) { on.r = Math.min((o && o.max) || MAX_R, Math.max(on.r, r) + 0.12); this.shape(on); } return on; }
    if (units < 1 && !(o && o.sure)) return null;
    if (over === 'pond' && el !== 'ice') return null;   // only frost stays on open water
    if (!over) over = this.turfAt(x, z) ? 'turf' : 'soil';
    if (this.list.length >= CAP) { let old = null; for (const f of this.list) if (!f.floe && (!old || f.v.sum < old.v.sum)) old = f; if (!old) return null; old.v.clear(); this.drop(old); this.list.splice(this.list.indexOf(old), 1); }
    const f = new Patch(this, x, y, z, Math.min(r, (o && o.max) || MAX_R), s, over); if (!f.apply(el, units, o?.src) || !f.type) return null;
    this.shape(f); this.list.push(f); g.exchange.add(f); if (over === 'pond') this.freeze(f); return f;
  }
  /** seven marks that follow the ground, so that a patch reads on a slope */
  shape(f) { f.pts.length = 0; f.pts.push([f.x, f.y, f.z, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.047 + f.x, px = f.x + Math.cos(a) * f.r * 0.55, pz = f.z + Math.sin(a) * f.r * 0.55; let h = f.floe || f.over === 'pond' ? f.y : f.surf.heightAt(px, pz); if (!(h > -1e8) || Math.abs(h - f.y) > 1.2) h = f.y; f.pts.push([px, h, pz, 0.62]); } }
  inside(f, e) { return !e.dead && !e.fly && !e.airborne && e.spawnT > 0.3 && Math.abs(e.pos.y - f.y) < 1.5 && Math.hypot(e.pos.x - f.x, e.pos.z - f.z) < f.r + e.radius * 0.4; }

  /** Any surface can boil. The cloud keeps the heat for a while, then rains some of its water back. */
  steam(x, y, z, r, amount, scald = true) {
    const g = this.g;
    steam(this, x, y, z, r, amount);
    if (!scald) return;
    g.log.as(undefined, 'vaporize', () => {
      for (const e of g.enemies) if (this.inside({ x, y, z, r }, e)) e.damage(g.reactBase * 0.8, 'phys', { silent: true });
    });
  }
  *within(x, y, z, r) {
    for (const f of this.list) if (f.type && Math.abs(f.y - y) <= 1.6 && Math.hypot(f.x - x, f.z - z) <= f.r + r * 0.75) yield f;
  }
  /** Aiming samples the same footprints, wind and reaction rules as throwing. No game state or RNG advances. */
  preview(res, r, units) {
    const { x, y, z, orb } = res;
    if (orb === 'wind') {
      res.paths = [];
      for (const c of this.clouds) {
        if (c.life <= 0 || !c.v.wears || this.g.exchange.dist(c, x, y, z) > r) continue;
        const { dx, dz } = trajectory(this.g.exchange.wind, c.x - x, c.z - z, null, c.life);
        res.paths.push({ f: c, dx, dz, el: c.v.wears });
      }
    }
    let room = AIR_CAP - this.clouds.length;
    for (const f of this.within(x, y, z, r)) {
      if (orb === 'wind') {
        if (f.floe) continue;
        if (room-- <= 0) break;
        const { dx, dz } = trajectory(this.g.exchange.wind, f.x - x, f.z - z);
        res.paths.push({ f, dx, dz, el: f.v.wears });
      } else if (orb === 'stone') {
        if (f.v.on('ice')) { res.rx = 'shatter'; break; }
        if (f.v.wears !== 'flora' && this.g.crystalTarget(f.pos, f.v.wears)) res.rx = 'crystal';
      } else {
        res.rx = f.v.foresee(orb, units).reacts[0];
        if (!res.rx && ((orb === 'volt' && f.v.on('water')) || (orb === 'water' && f.v.on('volt')))) res.rx = 'charged';
        if (res.rx) break;
      }
    }
  }
  fan(x, y, z, r, units, src) {
    for (const f of this.within(x, y, z, r)) lift(this, f, x, z, units, src);
  }
  crystallize(x, y, z, r, units) {
    const g = this.g;
    for (const f of this.within(x, y, z, r)) {
      const el = f.v.wears;
      if (f.v.on('ice')) {
        // Shards strike things above the sheet, not the same ground that just broke.
        const u = f.v.draw('ice', Infinity);
        g.log.reaction('shatter', f.x, f.z); g.fx.reaction('shatter', f.x, f.y, f.z); g.audio.play('shatter');
        g.log.as(undefined, 'shatter', () => g.exchange.release(f.x, f.y, f.z, f.r + 1, 'ice', Math.min(2, u), f, { skip: (n) => n.terrain }));
      } else if (el && el !== 'flora') {
        const u = g.crystal(f.pos, el, Math.min(units, f.v.on(el)));
        if (u) { f.v.draw(el, u); g.log.reaction('crystal', f.x, f.z); g.fx.reaction('crystal', f.x, f.y, f.z, el); }
      }
    }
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
    st.crusts.push(f); this.crustDirty = true; g.fx.spikes(f.x, f.y, f.z, f.r * 0.7, 7, 0xeaffff, { h: 0.5, colorEnd: 0x8fe6ff, life: 0.6 }); g.audio.play('freeze', 1.2);
  }
  drop(f) {
    const g = this.g, st = g.stage, ph = st.physics; g.exchange.remove(f);
    if (f.burnt) { this.scorched.push({ x: f.x, z: f.z, r: f.r * 1.15, until: g.time + SCORCH }); if (this.scorched.length > 48) this.scorched.shift(); g.fx.decal(S.scorch, f.x, f.y, f.z, f.r * 2.1, 0x201410, 9, { alpha: 0.55 }); }
    if (f.floe) { ph.remove(f.floe); const i = st.crusts.indexOf(f); if (i >= 0) st.crusts.splice(i, 1); this.crustDirty = true; const R = f.r + 2.5; for (const b of ph.bodies) if (b.invMass > 0 && b.sleeping && Math.hypot(b.pos.x - f.x, b.pos.z - f.z) < R) b.wake(); g.fx.splash(f.x, f.y, f.z, 1.2); g.audio.play('shatter', 0.8, 0.5); f.floe = null; }
  }

  update(dt, realDt) {
    const g = this.g, L = this.list, ps = g.particles, fx = g.fx, rng = fx.rng, t = g.eng.realTime;
    if (dt > 0 && this.crustDirty && (this.crustT -= dt) <= 0) { this.crustDirty = false; this.crustT = 0.4; g.stage.nav.rebuildBase(); g.navDirty = true; g.navT = 0; }
    for (let i = L.length - 1; i >= 0; i--) {
      const f = L[i]; let ty = f.type;
      if (dt > 0) {
        f.v.update(dt); f.t += dt; f.seedCd -= dt; ty = f.type; if (!ty) { this.drop(f); L.splice(i, 1); continue; }
        const o = f.v.out;
        if (ty === 'fire') {
          if (f.over === 'turf') { f.burnt = true; if (!f.kin && f.t > 0.9 && o.fire >= 1.2) { f.kin = true; g.log.as(f, undefined, () => this.spread(f, o.fire)); } }
          if (rng.chance(dt * 26 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()) * 0.9; fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.15, f.z + Math.sin(a) * r], count: 1, frame: S.flame, blend: 'alpha', rot: 0, life: [0.35, 0.7], speed: [0.6, 1.8], dir: [0, 1, 0], spread: 0.25, size: [0.35, 0.7], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); }
        } else if (ty === 'ice') { if (rng.chance(dt * 4)) { const a = rng.next() * TAU, r = f.r * rng.next(); fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.2, f.z + Math.sin(a) * r], count: 1, frame: S.flake, blend: 'alpha', life: [0.4, 0.7], size: [0.12, 0.22], color: 0xffffff, spin: 3, fadeIn: 0.3 }); } }
        else if (ty === 'shock' || ty === 'spark') { if (rng.chance(dt * 12)) fx.forks(f.x + rng.range(-f.r, f.r) * 0.6, f.y + 0.3, f.z + rng.range(-f.r, f.r) * 0.6, 1, 0xb088ff, 0.8, 0.3); }
      }
      if (!ty) continue;
      // the patch itself (drawn clear of the grass, like every other ground mark)
      const a = f.opacity = Math.min(1, f.t * 4, f.v.on(f.v.wears) * 1.5);
      for (const p of f.pts) { const sz = f.r * 2 * p[3] * (p[3] === 1 ? 1 : 1.25), x = p[0], y = p[1] + (f.floe ? 0.08 : 0.46), z = p[2];
        const rot = p[0] * 3 + p[2];
        if (ty === 'puddle' || ty === 'shock') {
          ps.sprite('alpha', x, y, z, sz, S.wash, ty === 'shock' ? COL.shockDeep : COL.puddle, 0.44 * a, rot, 1);
        } else if (ty === 'ice') {
          ps.sprite('alpha', x, y, z, sz, S.sheet, COL.ice, (f.floe ? 0.95 : 0.76) * a, rot, 1);
        } else if (ty === 'fire') {
          ps.sprite('alpha', x, y - 0.15, z, sz, S.scorch, [0.1, 0.05, 0.04], 0.64 * a, rot, 1);
          ps.sprite('alpha', x, y, z, 0.52 + 0.18 * Math.sin(t * 7 + rot), S.flame, COL.fire, 0.84 * a);
        } else if (ty === 'growth' || ty === 'quicken') {
          ps.sprite('alpha', x, y, z, sz, S.wash, COL.growth, 0.32 * a, rot, 1);
          ps.sprite('alpha', x, y + 0.12, z, Math.min(1.1, sz * 0.6), S.tuft, COL.growthHi, 0.9 * a, Math.sin(t + rot) * 0.15);
        }
      }
    }
    // Lay all footprints first. Edges from a neighbouring stamp must not bury this patch's surface detail.
    for (const f of L) {
      const k = f.opacity, ty = f.type;
      if (!ty || !k) continue;
      const x = f.x, z = f.z, y = f.y + (f.floe ? 0.13 : 0.54), size = 1.8 * f.r;
      if (ty === 'puddle' || ty === 'shock') {
        const s = Math.sin(2.3 * t + z);
        ps.sprite('alpha', x - 0.08 * s, y, z, size, S.rush, COL.iceDeep, k * 0.63, -0.05, 1);
        ps.sprite('alpha', x + 0.1 * s, y + 0.03, z, size, S.glints, COL.puddleHi, k * (0.76 + 0.2 * s), 0, 1);
      } else if (ty === 'ice') {
        ps.sprite('alpha', x, y, z, size, S.vein, COL.iceDeep, k * 0.94, x, 1);
        ps.sprite('alpha', x, y + 0.015, z + 0.052, size, S.vein, COL.iceHi, k * 0.87, x, 1);
        ps.sprite('alpha', x, y + 0.03, z, size, S.glints, COL.iceHi, k * 0.9, -0.63, 1);
      }
      if (f.v.on('volt') > 0.05 && ty !== 'ice') {
        const i = Math.floor(t * 5 + z);
        ps.sprite('alpha', x, y + 0.12, z, size, S.fork, COL.shockHi, k * 0.9, i * 1.9, 1);
      }
    }
    for (let i = this.clouds.length - 1; i >= 0; i--) {
      const c = this.clouds[i];
      if (dt > 0 && !g.log.as(c, c.type === 'steam' ? 'vaporize' : 'swirl', () => c.step(dt))) {
        if (!c._out) g.exchange.remove(c);
        this.clouds.splice(i, 1); continue;
      }
      c.draw(dt);
    }
  }
  clear() { for (const c of this.clouds) this.g.exchange.remove(c); for (const f of this.list) this.drop(f); this.list.length = 0; this.clouds.length = 0; this.scorched.length = 0; }
}
