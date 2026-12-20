// Ground — the terrain as an elemental body. Elements cling to the ground as they cling to everything else; where some has landed there is a patch,
// and a patch is a vessel like any other (evolution.js: turf, soil, pond): what lies on it fades, meets the next element that arrives, and is
// passed on to whoever stands in it — and to the patch beside it. A patch has no kind of its own: what it looks like and does is only a reading of
// what it carries, layer by layer, and it may carry several things at once:
//   water → a puddle (wets)            ice → a sheet (slippery, chills)        fire → flames (burn)          flora → undergrowth
//   lightning → it crackles there, and runs on through anything wet            steam → a cloud that scalds, and drifts with the wind
// The meetings come out of the one table every vessel uses: fire on water leaves steam lying there, fire on ice leaves meltwater, frost turns a
// puddle to ice and wrings the water back out of steam, anything green feeds a fire, flora in water sprouts a seed, fire in lightning goes off.
// Wind does not lie on the ground: it throws what lies there wider (strew). Stone does not either: it binds what lies there into a crystal.
// None of this makes anything: a patch has what landed on it and the grass it lies on, hands on what it hands on, and is then without.
// What only the ground does, being the one thing that is everywhere:
//   - an element moves on over ground that feeds it (the material's `creep`): fire over turf, further downwind — part of it goes, and finds new grass
//     to burn there — leaving scorched earth that will not catch again for a while; frost over open water
//   - ice on open water is a floe: solid enough to walk and build on, until it melts and drops what stood there
// A level may lay a sheet of its own over part of the ground (a lake frozen for good): what reaches the ground there is the sheet's to deal with (`sheets`).
// The ground is one node of the exchange that is everywhere (it takes what is released over it and what rolling, burning things leave on it);
// every patch is a node that gives, and takes from the patches it touches.
import * as N from 'ningine';
import { Vessel } from '@ningine/gameplay';
import { Seed } from './pieces.js';
import { TERRAIN, POND_KEEPS } from './evolution.js';
const S = N.SPR, TAU = Math.PI * 2;
const COL = { water: [0.1, 0.32, 0.58], sheen: [0.4, 0.66, 0.9], waterHi: [0.82, 0.93, 1], ice: [0.66, 0.86, 0.96], iceHi: [1, 1, 1], iceDeep: [0.4, 0.66, 0.84], soot: [0.09, 0.06, 0.05], fire: [1, 0.44, 0.1], fireHi: [1, 0.84, 0.4], volt: [0.76, 0.6, 1], growth: [0.24, 0.46, 0.14], leaf: [0.56, 0.84, 0.3], steam: [0.93, 0.96, 0.98], live: [0.2, 0.22, 0.56] };
/** what a patch of each sort does counts as that reaction's work */
const PATCH_RX = { shock: 'charged', steam: 'vaporize' };
/** how far a wet patch carries lightning to the next wet thing; how fast a cloud goes with a full wind */
const CONDUCT = 2.6, DRIFT = 2.2;
const CAP = 26, MAX_R = 2.7, SCORCH = 22, SEEDS = 14;
/** a meeting that uses up more than this is an event (it is logged, and shown in full); a splash of a shot is not */
const LOUD = 0.6;
let NEXT = 1;

/** somewhere an element lies on the ground: a vessel, and a node of the exchange */
class Patch {
  constructor(G, x, y, z, r, surf, over) {
    this.G = G; this.id = 'gnd' + NEXT++; this.x = x; this.y = y; this.z = z; this.r = r; this.surf = surf; this.over = over; this.pos = { x, y, z }; this.ground = true;
    this.v = new Vessel(this, TERRAIN[over]); this.t = 0; this.seedCd = 0; this.kin = null; this.burnt = false; this.pts = []; this.by = G.g.log.who; this.floe = null; this.level = y; this.rot = (x * 1.7 + z * 2.3) % TAU;
  }
  get reach() { return this.r * 0.85; }
  /** the one word for what it mostly is (null: nothing any more) — for whoever asks "is there fire here", not for how it is drawn */
  get type() { const o = this.v.out; return o.fire > 0.05 ? 'fire' : o.ice > 0.05 || o.frozen > 0.05 ? 'ice' : o.water > 0.05 ? (o.volt > 0.05 ? 'shock' : 'puddle') : o.volt > 0.05 ? (this.over === 'pond' ? 'shock' : 'spark') : o.flora > 0.05 || o.quicken > 0.05 ? 'growth' : o.steam > 0.05 ? 'steam' : null; }
  get rx() { return PATCH_RX[this.type]; }
  /** does current run through it? open water, a puddle, a cloud — unless it is frozen over */
  get wet() { const o = this.v.out; return o.ice > 0.05 || o.frozen > 0.05 ? false : this.over === 'pond' || o.water > 0.15 || o.steam > 0.15; }
  conducts(el) { return el === 'volt' && this.wet ? CONDUCT : 0; }
  onReact(rx, d) { this.G.react(this, rx, d); }
  // what it passes on, each round, to whatever stands in it is its matter's to say (half a unit: too little at a time to touch a finished core, enough to
  // fill a seat, light a beam or soak a stone) — and whoever takes it, it is gone from the patch: a crowd tramples a fire out, and drinks a puddle dry
  offers(O, had) { this.v.offers(O, had); }
  lift(el, units) { return this.v.lift(el, units); }
  back(el, units) { this.v.back(el, units); }
  gives(b) { return !b.terrain; }   // (the ground it lies on is not something it touches)
  /**
   * A patch takes from the patch it touches what that passes on: puddles even out, a fire eats into the wet beside it, a charge runs through connected
   * water and thins as it goes. (What anything else leaves on the ground reaches a patch through the ground: Ground.take)
   */
  take(el, units, src, how) { if (how !== 'contact' || !src.ground) return 0; const G = this.G; G.hush++; const got = this.v.take(el, units); G.hush--; return got; }
}

export class Ground {
  constructor(game) { this.g = game; this.list = []; this.scorched = []; this.sheets = []; this.pos = { x: 0, y: 0, z: 0 }; this.terrain = true; this.everywhere = true; this.took = 0; this.crustT = 0; this.crustDirty = false; this.hush = 0; }   // hush: what is happening now is the slow work of weather and of patches on each other, not an event
  /** a level's own cover over part of the ground: {covers(x, z) → bool, land(x, z, r, el, units)}. Nothing lies on it; the sheet answers for what lands there */
  sheet(s) { this.sheets.push(s); return s; }
  // ── as a node of the exchange: the ground is wherever there is ground ──
  distTo(x, y, z) { const h = this.g.stage.yAt(x, z); if (h < -1e8) return 1e9; const lq = this.g.stage.liquidAt(x, z, h); return y - (lq ? lq.level : h); }
  /**
   * → what the ground took in all. What a source lets go of over it (release) every patch within reach takes, and a new one is laid where none lies;
   * what is handed to it — spilt on it, or left by something that touches it — is one amount, and lands once.
   */
  take(el, units, src, how, at) {
    if (how === 'supply') { let sum = 0; this.hush++; for (let i = 0, L = this.list, n = L.length; i < n; i++) sum += L[i].v.take(el, units); this.hush--; return sum; }   // weather falls on what already lies there; it does not start patches of its own
    this.took = 0;
    if (how === 'release') { this.land(at.x, at.y, at.z, N.clamp(at.r * 0.62, 0.8, 2.6), el, units, { reach: at.r }); return this.took; }
    if (how === 'spill') { this.land(at.x, at.y, at.z, N.clamp(at.r * 0.5, 0.8, 1.9), el, units, { reach: at.r, one: true }); return this.took; }
    // by contact: what moves over the ground leaves its mark there. Sparks land a little downwind
    const w = this.g.exchange.lean(el, _lean), r = at.reach || 1;
    this.land(at.pos.x + w.x, at.pos.y - r, at.pos.z + w.z, Math.min(1.2, r * 1.1), el, units, { reach: r, one: true }); return this.took;
  }
  /** the patch under a point (optionally only of one type) */
  at(x, z, y, type) { for (const f of this.list) if ((!type || f.type === type) && Math.hypot(f.x - x, f.z - z) < f.r && (y === undefined || Math.abs(f.y - y) < 1.6)) return f; return null; }
  /** does grass grow here, and is it still there to burn? */
  turfAt(x, z) { const g = this.g; if (!g.stage.grassAt(x, z)) return false; for (const s of this.scorched) if (g.time < s.until && Math.hypot(s.x - x, s.z - z) < s.r) return false; return true; }
  /** what the ground is made of at a point: 'turf' | 'soil' | 'pond', or null where nothing can lie (no ground, lava, a level's own sheet) */
  matterAt(x, z, y) {
    const st = this.g.stage; for (const sh of this.sheets) if (sh.covers(x, z)) return null; if (y === undefined) y = st.yAt(x, z); if (y < -1e8) return null;
    const lq = st.liquidAt(x, z, y); if (lq) return lq.kind === 'water' ? 'pond' : null; return this.turfAt(x, z) ? 'turf' : 'soil';
  }
  /**
   * `units` of an element reach the ground at (x,y,z). Every patch within reach takes it; where none lies yet, a new one of radius r is laid —
   * if the ground there can carry it, and there is enough of it to stay (a splash under 1 dries off bare ground;
   * o.sure: it stays anyway). o.fresh: it is only for ground that carries nothing yet (an element creeping on). o.one: it is one amount, handed over:
   * only the patch it lands on takes it (or the new one), not every patch within reach. What was taken in all is added to `took`.
   * → the patch it ended up on, or null
   */
  land(x, y, z, r, el, units, o = null) {
    const g = this.g, st = g.stage; if (y === undefined || y === null) y = st.yAt(x, z); if (y < -1e8 || !(units > 0)) return null;
    const reach = (o && o.reach) || r;
    for (const sh of this.sheets) if (sh.covers(x, z)) { sh.land(x, z, reach, el, units); return null; }
    const s = st.ground.below(x, y + 0.6, z, 1.2); if (!s) return null; y = st.ground.y; let over = null;
    if (s === st.groundSurf) { const lq = st.liquidAt(x, z, y); if (lq) { if (lq.kind !== 'water') return null; over = 'pond'; y = lq.level; } }   // open water is its own thing (and lava takes nothing)
    let on = null;
    for (let i = 0, L = this.list, n = L.length; i < n; i++) { const f = L[i]; if (Math.abs(f.y - y) > reach + 2.2) continue; const d = Math.hypot(f.x - x, f.z - z); if (d > f.r + reach * 0.75) continue; if (!(o && (o.fresh || o.one))) this.took += f.v.take(el, units); if (!on && d < Math.max(f.r, r) * 0.8 && Math.abs(f.y - y) < 1.6) on = f; }   // (only those that lay here before: what this throws up is not struck again)
    if (on) { if (o && o.fresh) return null; if (o && o.one) { const got = on.v.take(el, units); if (!got) return null; this.took += got; } if (on.v.on(el) > 0.05 && on.r < MAX_R) { on.r = Math.min((o && o.max) || MAX_R, Math.max(on.r, r) + 0.12); this.shape(on); } return on; }
    if (units < 1 && !(o && o.sure)) return null;
    if (!over) over = this.turfAt(x, z) ? 'turf' : 'soil';
    const M = TERRAIN[over]; if (!M.takes(el) || !(M.hold(el) > 0) || (over === 'pond' && !POND_KEEPS[el])) return null;   // nothing of this would lie here
    { let live = 0, old = null; for (const f of this.list) { if (f.v.bare) continue; live++; if (!f.floe && (!old || f.v.sum < old.v.sum)) old = f; } if (live >= CAP) { if (!old || (o && o.fresh)) return null; old.v.clear(); } }   // the ground holds so much and no more: what creeps stops there, what lands takes the place of the faintest
    const f = new Patch(this, x, y, z, Math.min(r, (o && o.max) || MAX_R), s, over); if (!f.v.take(el, units) || !f.type) return null;
    this.took += units; this.shape(f); this.list.push(f); g.exchange.add(f); return f;
  }
  /** seven marks that follow the ground, so that a patch reads on a slope */
  shape(f) { const st = this.g.stage; f.pts.length = 0; f.pts.push([f.x, f.y, f.z, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.047 + f.rot, px = f.x + Math.cos(a) * f.r * 0.55, pz = f.z + Math.sin(a) * f.r * 0.55; let h = f.floe || f.over === 'pond' ? f.y : f.surf.heightAt(px, pz); if (!(h > -1e8) || Math.abs(h - f.y) > 1.2) h = f.y; f.pts.push([px, h, pz, 0.62]); } }

  // ── what the meetings on a patch leave behind: back into the world ──
  react(f, rx, d) {
    const g = this.g, fx = g.fx, big = d.amount > LOUD && !this.hush, p = d.product;   // (weather and seepage do the same things, quietly: no entry in the log, no flourish)
    if (big) g.log.reaction(rx, f.x, f.z);
    if (p === 'seed') { if (f.seedCd <= 0 && g.seeds.length < SEEDS) { f.seedCd = 2.6; g.seeds.push(new Seed(g, f.x + g.rng.range(-0.5, 0.5), f.y + 0.2, f.z + g.rng.range(-0.5, 0.5), d.amount)); fx.reaction('bloom', f.x, f.y, f.z); g.audio.play('puff', 1.3); } }
    else if (p === 'blast') { if (d.amount >= 0.5) { g.audio.play('boom', 1.2); fx.explosion(f.x, f.y + 0.3, f.z, 1.6, 0xff8038, 0xfff0b0); g.stage.physics.explode(f.x, f.y - 0.3, f.z, 3.2, 4, 0.6); g.log.as(f, 'overload', () => g.area(f.x, f.y, f.z, 2.8, 'fire', g.reactBase * 1.2, { air: true })); } }
    else if (p === 'scatter') this.strew(f, d.with, d.amount);
    else if (p === 'crystal') g.crystal(f.x, f.y + 0.3, f.z, d.with, d.amount);
    else if (rx === 'vaporize') { if (big) { fx.reaction('vaporize', f.x, f.y, f.z); g.audio.play('hiss', 0.9, 0.7); } else fx.steam(f.x, f.y + 0.3, f.z, 2, 0.8); }
    else if (rx === 'frozen') { if (big) { fx.spikes(f.x, f.y, f.z, f.r * 0.7, 6, 0xeaffff, { h: 0.6, colorEnd: 0x8fe6ff, life: 0.6 }); fx.stain('ice', f.x, f.y, f.z, f.r * 0.8, 1.2); g.audio.play('shatter', 1.6, 0.4); } }
    else if (rx === 'melt') { fx.steam(f.x, f.y + 0.3, f.z, big ? 5 : 2, 0.8); if (big) { fx.drops(f.x, f.y + 0.3, f.z, 6, 0.6); g.audio.play('hiss', 1.4, 0.5); } }
    else if (rx === 'condense') { if (big) { fx.reaction('condense', f.x, f.y, f.z); g.audio.play('plip', 0.7, 0.6); } }
    else if (rx === 'superconduct') { if (big) { fx.reaction('superconduct', f.x, f.y, f.z); g.audio.play('shatter', 1.3, 0.4); } }
    else if (rx === 'burning') { if (big) { fx.flames(f.x, f.y + 0.2, f.z, 8, 1, 0xffd060, 0xc02800, { radius: f.r * 0.5, flat: true }); g.audio.play('ignite', 1.2, 0.5); } }
  }
  /**
   * Wind has lifted `amount` of an element off a patch: it comes down wider, and it is the same amount that comes down — half of it on whatever
   * stands round, the rest (and what of that half nobody took) on the ground beyond the patch, downwind if there is a wind, to all sides if not.
   * (This is the whole of what wind does to the ground: it fans a fire by moving it on, blows a cloud apart, sprays a puddle over a crowd,
   * carries frost and seedlings further.)
   */
  strew(f, el, amount) {
    const g = this.g, st = g.stage, w = g.exchange.wind, wl = Math.hypot(w.x, w.z), a0 = wl > 0.15 ? Math.atan2(w.z, w.x) : g.rng.next() * TAU, step = f.r + 1.5;
    g.fx.reaction('swirl', f.x, f.y, f.z, el === 'quicken' ? 'flora' : el === 'frozen' ? 'ice' : el); g.audio.play('gust', 1.2, 0.6);
    const rest = amount * 0.5 + g.exchange.spill(f.x, f.y + 0.4, f.z, f.r + 2.6, el, amount * 0.5, f, NOT_GROUND), spots = [];
    for (const da of wl > 0.15 ? [0, 0.7, -0.7] : [0, 2.09, -2.09]) { const px = f.x + Math.cos(a0 + da) * step, pz = f.z + Math.sin(a0 + da) * step, py = st.yAt(px, pz); if (py > -1e8 && Math.abs(py - f.y) <= 2.2) spots.push(px, py, pz); }
    const each = rest / (spots.length / 3); if (each < 0.15) return;
    for (let i = 0; i < spots.length; i += 3) this.land(spots[i], spots[i + 1], spots[i + 2], Math.max(0.9, f.r * 0.8), el, each, { sure: true, one: true });
  }
  /**
   * An element on ground that feeds it moves on to the same ground beside it: downwind if the wind carries it, anywhere if not. A share `k` of what
   * lies here goes, split between the places it reaches — and is gone from here
   */
  creep(f, el, amount, k) {
    const g = this.g, st = g.stage, ex = g.exchange, w = ex.wind, wl = (ex.carried[el] || 0) * Math.hypot(w.x, w.z), a0 = wl > 0.15 ? Math.atan2(w.z, w.x) : g.rng.next() * TAU, step = f.r * (1.5 + Math.min(1, wl) * 0.5), each = amount * k * 0.5; let made = 0;
    for (const da of wl > 0.15 ? [0, 0.8, -0.8] : [0, 2.1, -2.1]) {
      if (made >= 2) break; const px = f.x + Math.cos(a0 + da) * step, pz = f.z + Math.sin(a0 + da) * step, py = st.yAt(px, pz);
      if (py < -1e8 || this.matterAt(px, pz, py) !== f.over || this.at(px, pz, f.over === 'pond' ? undefined : py)) continue; if (f.over !== 'pond' && Math.abs(py - f.y) > 1.6) continue;
      if (this.land(px, py, pz, Math.max(0.9, f.r * 0.92), el, each, { sure: true, fresh: true })) { f.v.lift(el, each); made++; }
    }
  }
  /** a sheet of ice on open water: solid enough to stand and to build on, and a way across */
  freeze(f) {
    const g = this.g, st = g.stage; f.floe = st.physics.add(new N.Body({ shape: 'box', half: [f.r * 0.8, 0.14, f.r * 0.8], mass: 0, friction: 0.2, pos: [f.x, f.y - 0.14, f.z], user: { floe: f, stand: f.y } }));
    st.crusts.push(f); this.crustDirty = true; this.shape(f); g.fx.spikes(f.x, f.y, f.z, f.r * 0.7, 7, 0xeaffff, { h: 0.5, colorEnd: 0x8fe6ff, life: 0.6 }); g.fx.puff(f.x, f.y + 0.2, f.z, 4, 1, 0xdff4fa, 0.3, 0.3); g.audio.play('freeze', 1.2);
  }
  thaw(f) {
    const g = this.g, st = g.stage, ph = st.physics; ph.remove(f.floe); const i = st.crusts.indexOf(f); if (i >= 0) st.crusts.splice(i, 1); this.crustDirty = true; f.floe = null;
    const R = f.r + 2.5; for (const b of ph.bodies) if (b.invMass > 0 && b.sleeping && Math.hypot(b.pos.x - f.x, b.pos.z - f.z) < R) b.wake(); g.fx.splash(f.x, f.y, f.z, 1.2); g.fx.spray(f.x, f.y + 0.1, f.z, 8, S.shard, 0xdaf6ff, { speed: [1, 3.5], size: [0.16, 0.36], spin: 8 }); g.audio.play('shatter', 0.8, 0.5);
  }
  drop(f) {
    const g = this.g; g.exchange.remove(f);
    if (f.burnt) { this.scorched.push({ x: f.x, z: f.z, r: f.r * 1.15, until: g.time + SCORCH }); if (this.scorched.length > 48) this.scorched.shift(); g.fx.decal(S.scorch, f.x, f.y, f.z, f.r * 2.1, 0x201410, 9, { alpha: 0.55 }); }
    if (f.floe) this.thaw(f);
  }

  update(dt, realDt) {
    const g = this.g, L = this.list, ps = g.particles, fx = g.fx, rng = g.rng, t = g.eng.realTime, w = g.exchange.wind;
    if (dt > 0 && this.crustDirty && (this.crustT -= dt) <= 0) { this.crustDirty = false; this.crustT = 0.4; g.stage.nav.rebuildBase(); g.navDirty = true; g.navT = 0; }
    for (let i = L.length - 1; i >= 0; i--) {
      const f = L[i], o = f.v.out;
      if (dt > 0) {
        f.v.update(dt); f.t += dt; f.seedCd -= dt; const ty = f.type; if (!ty) { this.drop(f); L.splice(i, 1); continue; }
        const M = f.v.m, icy = o.ice > 0.05; if (f.over === 'pond' && icy !== !!f.floe) { if (icy) this.freeze(f); else this.thaw(f); }
        if (o.fire > 0.05 && f.over === 'turf') f.burnt = true;
        // 蔓延: what this ground feeds moves on, once for each thing it carries
        if (f.t > 0.9) for (const el in o) { const k = M.creep(el); if (k > 0 && o[el] >= 1.2 && !(f.kin && f.kin[el])) { (f.kin = f.kin || {})[el] = 1; g.log.as(f, undefined, () => this.creep(f, el, o[el], k)); } }
        // a cloud goes with the wind (and whatever it carries goes with it)
        if (ty === 'steam' && (w.x || w.z)) { f.x += w.x * DRIFT * dt; f.z += w.z * DRIFT * dt; f.pos.x = f.x; f.pos.z = f.z; const h = g.stage.yAt(f.x, f.z); if (h > -1e8 && Math.abs(h - f.y) < 1.5) f.y = f.pos.y = N.damp(f.y, h, 3, dt); for (const p of f.pts) { p[0] += w.x * DRIFT * dt; p[2] += w.z * DRIFT * dt; } }
        // what it sheds while it lasts: each layer its own matter
        if (o.fire > 0.05 && rng.chance(dt * 22 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()) * 0.9; fx.flame({ pos: [f.x + Math.cos(a) * r, f.y + 0.15, f.z + Math.sin(a) * r], count: 1, life: [0.35, 0.7], speed: [0.6, 1.8], dir: [0, 1, 0], spread: 0.25, size: [0.35, 0.7], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); if (rng.chance(0.12)) fx.smoke(f.x + Math.cos(a) * r, f.y + 0.8, f.z + Math.sin(a) * r, 1, 0.7, 0x2a2428); }
        if (icy && rng.chance(dt * 3)) { const a = rng.next() * TAU, r = f.r * rng.next(); fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.2, f.z + Math.sin(a) * r], count: 1, frame: S.star, blend: 'alpha', life: [0.4, 0.7], size: [0.1, 0.2], color: 0xffffff, spin: 3, fadeIn: 0.3 }); }
        if (o.volt > 0.05 && rng.chance(dt * 10)) { const x = f.x + rng.range(-f.r, f.r) * 0.6, z = f.z + rng.range(-f.r, f.r) * 0.6; if (f.wet) fx.crawl(x, f.y + 0.1, z, f.r * 0.7, 1, 0xb088ff, 0.07); else fx.forks(x, f.y + 0.3, z, 1, 0xb088ff, 0.8, 0.3); }
        if (o.steam > 0.05 && rng.chance(dt * 9 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()); fx.puff(f.x + Math.cos(a) * r, f.y + 0.5, f.z + Math.sin(a) * r, 1, 0.9, 0xffffff, 0.34, 0.7); }
      }
      // the patch itself, layer by layer (drawn clear of the grass, like every other ground mark)
      const fade = Math.min(1, f.t * 4), lift = f.floe ? 0.08 : 0.46, P = f.pts, kw = Math.min(1, (o.water || 0) * 1.5), ki = Math.min(1, ((o.ice || 0) + (o.frozen || 0)) * 1.5), kf = Math.min(1, (o.fire || 0) * 1.2), kv = Math.min(1, (o.volt || 0) * 2), kg = Math.min(1, ((o.flora || 0) + (o.quicken || 0)) * 1.5), ks = Math.min(1, (o.steam || 0) * 1.2);
      for (let k = 0; k < P.length; k++) { const p = P[k], mid = k === 0, sz = f.r * 2 * p[3] * (mid ? 1.05 : 1.3), x = p[0], y = p[1] + lift, z = p[2], rot = f.rot + k * 1.3;
        if (kf > 0) ps.sprite('alpha', x, y - 0.2, z, sz, S.scorch, COL.soot, 0.55 * kf * fade, rot, 1);
        if (kw > 0) { ps.sprite('alpha', x, y, z, sz, S.splat, kv > 0 ? COL.live : COL.water, 0.55 * kw * fade, rot, 1); ps.sprite('alpha', x, y + 0.01, z, sz * 0.62, S.splat, COL.sheen, 0.3 * kw * fade, rot + 2.1, 1); const u = (t * 0.35 + k * 0.37 + f.x) % 1; ps.sprite('alpha', x + Math.cos(rot) * sz * 0.16, y + 0.03, z + Math.sin(rot) * sz * 0.16, sz * (0.2 + u * 0.25), S.arc, COL.waterHi, 0.5 * kw * fade * Math.sin(u * Math.PI), rot + u, 1); }
        if (ki > 0) { ps.sprite('alpha', x, y + 0.01, z, sz * 0.92, S.splat, COL.ice, (f.floe ? 0.78 : 0.5) * ki * fade, rot + 0.7, 1); ps.sprite('alpha', x, y + 0.03, z, sz * (mid ? 1.0 : 0.7), S.frost, COL.iceHi, (mid ? 0.85 : 0.6) * ki * fade, rot * 1.7, 1); if (mid) ps.sprite('alpha', x, y + 0.04, z, sz * 0.8, S.crack, COL.iceDeep, 0.5 * ki * fade, f.rot + 2, 1); }
        if (kg > 0) { ps.sprite('alpha', x, y, z, sz * 0.9, S.splat, COL.growth, 0.45 * kg * fade, rot, 1); ps.sprite('alpha', x, y + 0.3, z, sz * 0.42, mid ? S.sprout : k & 1 ? S.vine : S.sprout, COL.leaf, 0.95 * kg * fade, Math.sin(t * 1.6 + k) * 0.12); }
        if (kf > 0) for (let j = 0; j < 2; j++) { const q = k * 2 + j, fl = 0.7 + 0.3 * Math.sin(t * (9 + q) + q * 2.1 + f.x), s2 = Math.min(1.15, 0.45 + sz * 0.2) * fl * (0.6 + 0.4 * kf), fx2 = x + Math.cos(q * 2.4 + f.rot) * sz * 0.22 * j, fz2 = z + Math.sin(q * 2.4 + f.rot) * sz * 0.22 * j, sway = Math.sin(t * 6 + q) * 0.12;
          ps.sprite('alpha', fx2, y + s2 * 0.42, fz2, s2, S.flame, COL.fire, 0.92 * fade, sway); ps.sprite('add', fx2, y + s2 * 0.3, fz2, s2 * 0.5, S.flame, COL.fireHi, 0.9 * fade, sway); }
        if (kv > 0 && ((Math.floor(t * 10 + k * 1.7 + f.x * 3) & 3) === 0)) ps.sprite('add', x, y + 0.06, z, sz * 0.7, S.fork, COL.volt, 0.85 * kv * fade, Math.floor(t * 12 + k) * 1.9, 1);
        if (ks > 0) { const b = Math.sin(t * 0.9 + k * 1.9 + f.z) * 0.18; ps.sprite('alpha', x, y + 0.8 + (mid ? 0.6 : (k & 1) * 0.3) + b, z, Math.min(2.6, sz * 0.75) * (0.75 + 0.25 * ks), S.puff, COL.steam, 0.62 * ks * fade, f.rot + k + t * 0.12 * (k & 1 ? 1 : -1)); }
      }
    }
  }
  clear() { for (const f of this.list) this.drop(f); this.list.length = 0; this.scorched.length = 0; }
}
const _lean = { x: 0, z: 0 }, NOT_GROUND = { skip: (n) => n.terrain || n.ground };
