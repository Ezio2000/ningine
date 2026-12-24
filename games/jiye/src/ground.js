// Ground — the terrain as an elemental body. Elements cling to the ground as they cling to everything else; where some has landed there is a patch,
// and a patch is a vessel like any other (evolution.js: TERRAIN): what lies on it fades, meets the next element that arrives, and is
// passed on to whoever stands in it — and to the patch beside it. A patch has no kind of its own: what it looks like and does is only a reading of
// what it carries, layer by layer, and it may carry several things at once:
//   water → a puddle (wets)            ice → a sheet (slippery, chills)        fire → flames (burn)          flora → undergrowth
//   lightning → it crackles there, and runs on through anything wet            steam → a cloud that scalds, and drifts with the wind
// The meetings come out of the one table every vessel uses: fire on water leaves steam lying there, fire on ice leaves meltwater, frost freezes a
// puddle over and wrings the water back out of steam, anything green feeds a fire, flora in water sprouts a seed, fire in lightning goes off.
// A river and a pool of lava are ground too: what they are made of lies open there, and wells back — so a patch on one is where something has fallen on it.
// What a meeting on a patch does to the world round it is not said here: a patch hands it to the game like every other host (reactions.js) —
// so a blast in a puddle is the blast it would be on a creature, and wind throws what lies on the ground as wide as what clings to a beam.
// None of this makes anything but the river and the lava do: a patch has what landed on it and what it lies on, hands on what it hands on, and is then without.
// What only the ground does, being the one thing that is everywhere:
//   - an element moves on over ground that feeds it (the material's `creep`): fire over turf, further downwind — part of it goes, and finds new grass
//     to burn there — leaving scorched earth that will not catch again for a while; a freeze over open water
//   - ice is footing. Where a patch on a liquid carries ice it is solid enough to walk and build on (a floe), until it melts and drops what stood there. A lake that is
//     frozen over is all ice to begin with; where that has melted through is a hole, until what the ice left there has gone. And ice is slick, wherever it lies
// The ground is one node of the exchange that is everywhere (it takes what is released over it and what rolling, burning things leave on it);
// every patch is a node that gives, takes from the patches it touches, and is rained on.
import * as N from 'ningine';
import { Vessel, carries } from '@ningine/gameplay';
import { TERRAIN } from './evolution.js';
import { BALANCE } from './balance.js';
const S = N.SPR, TAU = Math.PI * 2;
const COL = { water: [0.1, 0.32, 0.58], sheen: [0.4, 0.66, 0.9], waterHi: [0.82, 0.93, 1], ice: [0.66, 0.86, 0.96], iceHi: [1, 1, 1], iceDeep: [0.4, 0.66, 0.84], soot: [0.09, 0.06, 0.05], fire: [1, 0.44, 0.1], fireHi: [1, 0.84, 0.4], volt: [0.76, 0.6, 1], growth: [0.24, 0.46, 0.14], leaf: [0.56, 0.84, 0.3], steam: [0.93, 0.96, 0.98], live: [0.2, 0.22, 0.56] };
/** what a patch of each sort does counts as that reaction's work */
const PATCH_RX = { shock: 'charged', steam: 'vaporize' };
/** how fast a cloud goes with a full wind */
const DRIFT = 2.2;
const CAP = 26, MAX_R = 2.7, SCORCH = 22;
/** how well ice holds what stands on it or moves over it, of 1 — a frozen puddle, a floe, a lake's */
const SLICK = BALANCE.matter.slick;
const NOWHERE = -1e9;
let NEXT = 1;

/** somewhere an element lies on the ground: a vessel, and a node of the exchange */
class Patch {
  /** T: what is there (Ground.top) */
  constructor(G, x, z, r, T) {
    this.G = G; this.id = 'gnd' + NEXT++; this.x = x; this.y = T.y; this.z = z; this.r = r; this.surf = T.surf; this.over = T.over; this.pos = { x, y: T.y, z }; this.ground = true;
    this.afloat = T.afloat; this.solid = this.sheet;   // (it lies on a liquid: level, and with nothing to stand on under it but ice — see Ground.bear)
    this.v = this.vessel = new Vessel(this, TERRAIN[T.over]); this.t = 0; this.kin = null; this.burnt = false; this.pts = []; this.by = G.g.log.who; this.gape = 0; this.rot = (x * 1.7 + z * 2.3) % TAU;
  }
  /** is it part of a sheet of ice that lies there anyway? */
  get sheet() { return this.over === 'ice'; }
  get reach() { return this.r * 0.85; }
  get icy() { const o = this.v.out; return o.ice > 0.05 || o.frozen > 0.05; }
  /** the one word for what it mostly is, besides what the ground there is made of (null: nothing any more) — for whoever asks "is there fire here", not for how it is drawn */
  get type() {
    const o = this.v.out, own = this.v.m.own, has = (el) => el !== own && o[el] > 0.05, wet = o.water > 0.05;
    return has('fire') ? 'fire' : has('ice') || has('frozen') ? 'ice' : has('volt') ? (wet ? 'shock' : 'spark') : has('water') ? 'puddle' : has('flora') || has('quicken') ? 'growth' : has('steam') ? 'steam' : null;
  }
  get rx() { return PATCH_RX[this.type]; }
  covers(x, z) { return Math.hypot(x - this.x, z - this.z) < this.r; }
  onReact(rx, d) { this.G.g.react(this, rx, d); }   // (what a meeting here does to the world is the same as anywhere: reactions.js)
  /** a river does not well up through the ice that lies on it */
  wells() { return !this.solid; }
  // what it passes on, each round, to whatever stands in it is its matter's to say (half a unit: too little at a time to touch a finished core, enough to
  // fill a seat, light a beam or soak a stone) — and whoever takes it, it is gone from the patch: a crowd tramples a fire out, and drinks a puddle dry.
  // So is what it conducts: a puddle, a cloud and open water carry lightning on because they are wet, like anything else that is (carries)
  gives(b) { return !b.terrain; }   // (the ground it lies on is not something it touches)
  /**
   * A patch takes from the patch it touches what that passes on: puddles even out, a fire eats into the wet beside it, a charge runs through connected
   * water and thins as it goes. And it takes what the world keeps giving: rain, the cold, what wells up. (What is let go of over the ground, or left on it,
   * reaches a patch through the ground: Ground.take)
   */
  take(el, units, src, how) { return how === 'supply' || (how === 'contact' && src.ground) ? this.v.take(el, units) : 0; }
}
carries(Patch);

export class Ground {
  constructor(game) {
    this.g = game; this.list = []; this.scorched = []; this.pos = { x: 0, y: 0, z: 0 }; this.terrain = true; this.everywhere = true; this.took = 0; this.crustT = 0; this.crustDirty = false;
    // ice is ground to everything that stands, rolls or is aimed there (the engine's: Ground.crusts), and slick to all of it
    const st = game.stage, on = (x, z) => { for (const f of this.list) if (f.afloat && f.covers(x, z)) return f; return null; };
    st.ground.crusts.push((x, z) => { const f = on(x, z); return f && f.solid ? f.y : NOWHERE; }); for (const w of st.waters) if (w.frozen) w.holed = (x, z) => { const f = on(x, z); return !!f && !f.solid; };
    st.ground.slick = (x, y, z) => { if (Math.abs(st.ground.crustAt(x, z) - y) < 0.5) return SLICK; const f = this.at(x, z, y); return f && f.icy ? SLICK : 1; };
  }
  // ── as a node of the exchange: the ground is wherever there is ground ──
  distTo(x, y, z) { const h = this.g.stage.yAt(x, z); if (h < -1e8) return 1e9; const lq = this.g.stage.liquidAt(x, z, h); return y - (lq ? lq.level : h); }
  /**
   * → what the ground took in all. What a source lets go of over it (release) every patch within reach takes, and a new one is laid where none lies;
   * what is handed to it — spilt on it, or left by something that touches it — is one amount, and lands once. Weather is not for the ground as a
   * whole: it falls on what lies there, each patch for itself, and starts none of its own.
   */
  take(el, units, src, how, at) {
    this.took = 0; if (how === 'supply') return 0;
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
  /** the top of the ground at a point, or just under it: {surf, y, over: what it is made of (TERRAIN), afloat: a liquid lies there, frozen over or not}, or null where there is none */
  top(x, y, z) {
    const st = this.g.stage, surf = st.ground.below(x, y + 0.6, z, 1.2); if (!surf) return null; const lq = surf === st.groundSurf ? st.liquidAt(x, z) : null;
    return lq ? { surf, y: lq.level, over: lq.frozen ? 'ice' : lq.kind, afloat: true } : { surf, y: st.ground.y, over: this.turfAt(x, z) ? 'turf' : 'soil', afloat: false };
  }
  /**
   * `units` of an element reach the ground at (x,y,z). Every patch within reach takes it; where none lies yet, a new one of radius r is laid —
   * if the ground there has any use for it, and there is enough of it to stay (a splash under 1 dries off bare ground;
   * o.sure: it stays anyway). o.fresh: it is only for ground that carries nothing yet (an element creeping on). o.one: it is one amount, handed over:
   * only the patch it lands on takes it (or the new one), not every patch within reach. What was taken in all is added to `took`.
   * → the patch it ended up on, or null
   */
  land(x, y, z, r, el, units, o = null) {
    const g = this.g; if (y === undefined || y === null) y = g.stage.yAt(x, z); if (y < -1e8 || !(units > 0)) return null;
    const reach = (o && o.reach) || r, T = this.top(x, y, z); if (!T) return null; y = T.y; let on = null;
    for (let i = 0, L = this.list, n = L.length; i < n; i++) { const f = L[i]; if (Math.abs(f.y - y) > reach + 2.2) continue; const d = Math.hypot(f.x - x, f.z - z); if (d > f.r + reach * 0.75) continue; if (!(o && (o.fresh || o.one))) this.took += f.v.take(el, units); if (!on && d < Math.max(f.r, r) * 0.8 && Math.abs(f.y - y) < 1.6) on = f; }   // (only those that lay here before: what this throws up is not struck again)
    if (on) { if (o && o.fresh) return null; if (o && o.one) { const got = on.v.take(el, units); if (!got) return null; this.took += got; } if (on.v.on(el) > 0.05 && on.r < MAX_R) { on.r = Math.min((o && o.max) || MAX_R, Math.max(on.r, r) + 0.12); this.shape(on); if (on.afloat) this.crustDirty = true; } return on; }
    if (units < 1 && !(o && o.sure)) return null;
    const M = TERRAIN[T.over]; if (!M.takes(el) || !(M.hold(el) > 0 || T.afloat)) return null;   // nothing of this would lie here (but a liquid, or the ice on one, is there to be met)
    { let live = 0, old = null; for (const f of this.list) { if (f.v.bare) continue; live++; if (!f.solid && (!old || f.v.sum < old.v.sum)) old = f; } if (live >= CAP) { if (!old || (o && o.fresh)) return null; old.v.clear(); } }   // the ground holds so much and no more: what creeps stops there, what lands takes the place of the faintest
    const f = new Patch(this, x, z, Math.min(r, (o && o.max) || MAX_R), T), got = f.v.take(el, units); if (!got) return null; this.took += got; if (!f.type) return null;   // (it has met what was there, and nothing of it is left to lie)
    this.shape(f); this.list.push(f); g.exchange.add(f); this.bear(f); return f;
  }
  /** seven marks that follow the ground, so that a patch reads on a slope */
  shape(f) { const st = this.g.stage; f.pts.length = 0; f.pts.push([f.x, f.y, f.z, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.047 + f.rot, px = f.x + Math.cos(a) * f.r * 0.55, pz = f.z + Math.sin(a) * f.r * 0.55; let h = f.afloat ? f.y : f.surf.heightAt(px, pz); if (!(h > -1e8) || Math.abs(h - f.y) > 1.2) h = f.y; f.pts.push([px, h, pz, 0.62]); } }

  /**
   * An element on ground that feeds it moves on to the same ground beside it: downwind if the wind carries it, anywhere if not. A share `k` of what
   * lies here goes, split between the places it reaches — and is gone from here
   */
  creep(f, el, amount, k) {
    const g = this.g, st = g.stage, ex = g.exchange, w = ex.wind, wl = (ex.carried[el] || 0) * Math.hypot(w.x, w.z), a0 = wl > 0.15 ? Math.atan2(w.z, w.x) : g.rng.next() * TAU, step = f.r * (1.5 + Math.min(1, wl) * 0.5), each = amount * k * 0.5; let made = 0;
    for (const da of wl > 0.15 ? [0, 0.8, -0.8] : [0, 2.1, -2.1]) {
      if (made >= 2) break; const px = f.x + Math.cos(a0 + da) * step, pz = f.z + Math.sin(a0 + da) * step, T = this.top(px, f.afloat ? f.y : st.yAt(px, pz), pz);
      if (!T || T.over !== f.over || Math.abs(T.y - f.y) > 1.6 || this.at(px, pz, T.y)) continue;
      if (this.land(px, T.y, pz, Math.max(0.9, f.r * 0.92), el, each, { sure: true, fresh: true })) { f.v.lift(el, each); made++; }
    }
  }
  /** on a liquid, a patch carries what stands on it for as long as there is ice on it: has it frozen over, or melted through? (What water is left there is under the ice then: nothing gets at it, and it wets nobody) */
  bear(f) {
    if (!f.afloat || f.icy === f.solid) return; const g = this.g; f.solid = f.icy; this.crustDirty = true; if (!f.solid) { this.breaks(f); return; } f.v.lift('water', 99);
    g.fx.spikes(f.x, f.y, f.z, f.r * 0.7, 7, 0xeaffff, { h: 0.5, colorEnd: 0x8fe6ff, life: 0.6 }); g.fx.puff(f.x, f.y + 0.2, f.z, 4, 1, 0xdff4fa, 0.3, 0.3); g.soundAt(f, 'freeze', 1.2);
  }
  /** the ice there is gone: what stood on it has nothing under it now */
  breaks(f) {
    const g = this.g, R = f.r + 2.5; for (const b of g.stage.physics.bodies) if (b.invMass > 0 && b.sleeping && Math.hypot(b.pos.x - f.x, b.pos.z - f.z) < R) b.wake();
    g.fx.splash(f.x, f.y, f.z, 1.2); g.fx.spray(f.x, f.y + 0.1, f.z, 8, S.shard, 0xdaf6ff, { speed: [1, 3.5], size: [0.16, 0.36], spin: 8 }); g.soundAt(f, 'shatter', 0.8, 0.5);
  }
  drop(f) {
    const g = this.g; g.exchange.remove(f);
    if (f.burnt) { this.scorched.push({ x: f.x, z: f.z, r: f.r * 1.15, until: g.time + SCORCH }); if (this.scorched.length > 48) this.scorched.shift(); g.fx.decal(S.scorch, f.x, f.y, f.z, f.r * 2.1, 0x201410, 9, { alpha: 0.55 }); }
    if (f.solid !== f.sheet) { this.crustDirty = true; if (f.solid) this.breaks(f); }   // (it is as it was there before: open water, or a sheet of ice)
  }

  update(dt, realDt) {
    const g = this.g, L = this.list, ps = g.particles, fx = g.fx, rng = g.rng, t = g.eng.realTime, w = g.exchange.wind;
    if (dt > 0 && this.crustDirty && (this.crustT -= dt) <= 0) { this.crustDirty = false; this.crustT = 0.4; g.stage.nav.rebuildBase(); g.navDirty = true; g.navT = 0; }
    for (let i = L.length - 1; i >= 0; i--) {
      const f = L[i], o = f.v.out;
      if (dt > 0) {
        g.log.as(f, undefined, () => f.v.update(dt)); /* (what wears on it beats, and whoever laid the patch answers for that) */ f.t += dt; const ty = f.type; if (!ty) { this.drop(f); L.splice(i, 1); continue; }
        const M = f.v.m, own = M.own, icy = f.icy && !f.sheet; this.bear(f);
        if (o.fire > 0.05 && f.over === 'turf') f.burnt = true;
        // 蔓延: what this ground feeds moves on, once for each thing it carries
        if (f.t > 0.9) for (const el in o) { const k = M.creep(el); if (k > 0 && o[el] >= 1.2 && !(f.kin && f.kin[el])) { (f.kin = f.kin || {})[el] = 1; g.log.as(f, undefined, () => this.creep(f, el, o[el], k)); } }
        // a cloud goes with the wind (over open water it stays where it rises, and thins there)
        if (ty === 'steam' && !f.afloat && (w.x || w.z)) { f.x += w.x * DRIFT * dt; f.z += w.z * DRIFT * dt; f.pos.x = f.x; f.pos.z = f.z; const h = g.stage.yAt(f.x, f.z); if (h > -1e8 && Math.abs(h - f.y) < 1.5) f.y = f.pos.y = N.damp(f.y, h, 3, dt); for (const p of f.pts) { p[0] += w.x * DRIFT * dt; p[2] += w.z * DRIFT * dt; } }
        // what it sheds while it lasts: each layer its own matter
        if (o.fire > 0.05 && own !== 'fire' && rng.chance(dt * 22 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()) * 0.9; fx.flame({ pos: [f.x + Math.cos(a) * r, f.y + 0.15, f.z + Math.sin(a) * r], count: 1, life: [0.35, 0.7], speed: [0.6, 1.8], dir: [0, 1, 0], spread: 0.25, size: [0.35, 0.7], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); if (rng.chance(0.12)) fx.smoke(f.x + Math.cos(a) * r, f.y + 0.8, f.z + Math.sin(a) * r, 1, 0.7, 0x2a2428); }
        if (icy && rng.chance(dt * 3)) { const a = rng.next() * TAU, r = f.r * rng.next(); fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.2, f.z + Math.sin(a) * r], count: 1, frame: S.star, blend: 'alpha', life: [0.4, 0.7], size: [0.1, 0.2], color: 0xffffff, spin: 3, fadeIn: 0.3 }); }
        if (o.volt > 0.05 && rng.chance(dt * 10)) { const x = f.x + rng.range(-f.r, f.r) * 0.6, z = f.z + rng.range(-f.r, f.r) * 0.6; if (f.v.conducts('volt') > 0) fx.crawl(x, f.y + 0.1, z, f.r * 0.7, 1, 0xb088ff, 0.07); else fx.forks(x, f.y + 0.3, z, 1, 0xb088ff, 0.8, 0.3); }
        if (o.steam > 0.05 && rng.chance(dt * 9 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()); fx.puff(f.x + Math.cos(a) * r, f.y + 0.5, f.z + Math.sin(a) * r, 1, 0.9, 0xffffff, 0.34, 0.7); }
      }
      // the patch itself, layer by layer (drawn clear of the grass, like every other ground mark)
      const own = f.v.m.own, lies = (el) => (el === own ? 0 : o[el] || 0), fade = Math.min(1, f.t * 4), lift = f.solid || f.sheet ? 0.08 : 0.46, P = f.pts, kw = Math.min(1, lies('water') * 1.5), ki = Math.min(1, (lies('ice') + lies('frozen')) * 1.5), kf = Math.min(1, lies('fire') * 1.2), kv = Math.min(1, (o.volt || 0) * 2), kg = Math.min(1, ((o.flora || 0) + (o.quicken || 0)) * 1.5), ks = Math.min(1, (o.steam || 0) * 1.2);
      for (let k = 0; k < P.length; k++) { const p = P[k], mid = k === 0, sz = f.r * 2 * p[3] * (mid ? 1.05 : 1.3), x = p[0], y = p[1] + lift, z = p[2], rot = f.rot + k * 1.3;
        if (kf > 0) ps.sprite('alpha', x, y - 0.2, z, sz, S.scorch, COL.soot, 0.55 * kf * fade, rot, 1);
        if (kw > 0) { ps.sprite('alpha', x, y, z, sz, S.splat, kv > 0 ? COL.live : COL.water, 0.55 * kw * fade, rot, 1); ps.sprite('alpha', x, y + 0.01, z, sz * 0.62, S.splat, COL.sheen, 0.3 * kw * fade, rot + 2.1, 1); const u = (t * 0.35 + k * 0.37 + f.x) % 1; ps.sprite('alpha', x + Math.cos(rot) * sz * 0.16, y + 0.03, z + Math.sin(rot) * sz * 0.16, sz * (0.2 + u * 0.25), S.arc, COL.waterHi, 0.5 * kw * fade * Math.sin(u * Math.PI), rot + u, 1); }
        if (ki > 0) { ps.sprite('alpha', x, y + 0.01, z, sz * 0.92, S.splat, COL.ice, (f.solid ? 0.78 : 0.5) * ki * fade, rot + 0.7, 1); ps.sprite('alpha', x, y + 0.03, z, sz * (mid ? 1.0 : 0.7), S.frost, COL.iceHi, (mid ? 0.85 : 0.6) * ki * fade, rot * 1.7, 1); if (mid) ps.sprite('alpha', x, y + 0.04, z, sz * 0.8, S.crack, COL.iceDeep, 0.5 * ki * fade, f.rot + 2, 1); }
        if (kg > 0) { ps.sprite('alpha', x, y, z, sz * 0.9, S.splat, COL.growth, 0.45 * kg * fade, rot, 1); ps.sprite('alpha', x, y + 0.3, z, sz * 0.42, mid ? S.sprout : k & 1 ? S.vine : S.sprout, COL.leaf, 0.95 * kg * fade, Math.sin(t * 1.6 + k) * 0.12); }
        if (kf > 0) for (let j = 0; j < 2; j++) { const q = k * 2 + j, fl = 0.7 + 0.3 * Math.sin(t * (9 + q) + q * 2.1 + f.x), s2 = Math.min(1.15, 0.45 + sz * 0.2) * fl * (0.6 + 0.4 * kf), fx2 = x + Math.cos(q * 2.4 + f.rot) * sz * 0.22 * j, fz2 = z + Math.sin(q * 2.4 + f.rot) * sz * 0.22 * j, sway = Math.sin(t * 6 + q) * 0.12;
          ps.sprite('alpha', fx2, y + s2 * 0.42, fz2, s2, S.flame, COL.fire, 0.92 * fade, sway); ps.sprite('add', fx2, y + s2 * 0.3, fz2, s2 * 0.5, S.flame, COL.fireHi, 0.9 * fade, sway); }
        if (kv > 0 && ((Math.floor(t * 10 + k * 1.7 + f.x * 3) & 3) === 0)) ps.sprite('add', x, y + 0.06, z, sz * 0.7, S.fork, COL.volt, 0.85 * kv * fade, Math.floor(t * 12 + k) * 1.9, 1);
        if (ks > 0) { const b = Math.sin(t * 0.9 + k * 1.9 + f.z) * 0.18; ps.sprite('alpha', x, y + 0.8 + (mid ? 0.6 : (k & 1) * 0.3) + b, z, Math.min(2.6, sz * 0.75) * (0.75 + 0.25 * ks), S.puff, COL.steam, 0.62 * ks * fade, f.rot + k + t * 0.12 * (k & 1 ? 1 : -1)); }
      }
    }
    this.showHoles(dt);
  }
  clear() { for (const f of this.list) this.drop(f); this.list.length = 0; this.scorched.length = 0; }
  /** the holes in a frozen lake, as the water there is told to show them: each opens over a moment */
  showHoles(dt) {
    for (const w of this.g.stage.waters) { if (!w.frozen) continue; const U = w.mesh.material.uniforms.uHoles.value; let n = 0; for (const f of this.list) if (f.sheet && !f.solid && n < U.length) { f.gape = N.damp(f.gape, f.r, 4, dt); U[n++].set(f.x, f.z, f.gape, 0); } for (; n < U.length; n++) U[n].set(0, 0, 0, 0); }
  }
}
const _lean = { x: 0, z: 0 };
