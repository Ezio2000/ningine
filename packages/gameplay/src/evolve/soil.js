// Soil — the ground as an elemental body. Elements cling to the ground as they cling to everything else: where some has landed there is a patch, and a patch is a vessel like
// any other — what lies on it fades, meets the next element that arrives, and is passed on to whoever stands in it and to the patch beside it. A patch has no kind of its own:
// what it looks like and does is only a reading of what it carries, and it may carry several things at once. A river and a pool of lava are ground too: what they are made of
// lies open there and wells back, so a patch on one is where something has fallen on it.
// None of this makes anything but a liquid that is a source does: a patch has what landed on it and what it lies on, hands on what it hands on, and is then without.
// What only the ground does, being the one thing that is everywhere:
//   - an element moves on over ground that feeds it (the material's `creep`): fire over turf, further downwind, leaving scorched earth that will not catch again for a while;
//     a freeze over open water
//   - ice is footing. Where a patch on a liquid carries ice it is solid enough to walk on (a floe) until it melts and drops what stood there; a lake that is frozen over is all ice
//     to begin with, and where that has melted through is a hole. And ice is slick, wherever it lies
// The ground is one node of the exchange that is everywhere (it takes what is let go of over it and what things that move over it leave there); every patch is a node of its own.
// It draws nothing: what a patch looks like is read off it by whoever draws (x, y, z, r, pts, vessel, over, solid …).
import { Vessel, carries } from './vessel.js';

const TAU = Math.PI * 2, NOWHERE = -1e9, SEEN = 0.05;
let NEXT = 1;

/** somewhere an element lies on the ground: a vessel, and a node of the exchange */
export class Patch {
  /** T: what is there (Soil.top) */
  constructor(S, x, z, r, T) {
    this.S = S; this.id = 'soil' + NEXT++; this.x = x; this.y = T.y; this.z = z; this.r = r; this.surf = T.surf; this.over = T.over; this.pos = { x, y: T.y, z }; this.ground = true;
    this.afloat = T.afloat; this.solid = this.sheet;   // (it lies on a liquid: level, and with nothing to stand on under it but ice — see Soil.bear)
    this.vessel = new Vessel(this, S.matter[T.over]); this.laid = {}; this.t = 0; this.kin = null; this.burnt = false; this.pts = []; this.rot = (x * 1.7 + z * 2.3) % TAU;
  }
  /** is it part of a sheet of ice that lies there anyway? */
  get sheet() { return this.over === 'ice'; }
  get reach() { return this.r * 0.85; }
  get icy() { const o = this.vessel.out; return o.ice > SEEN || o.frozen > SEEN; }
  /** the one word for what it mostly is, besides what the ground there is made of (null: nothing any more) — for whoever asks "is there fire here", not for how it is drawn */
  get type() {
    const o = this.vessel.out, own = this.vessel.m.own, has = (el) => el !== own && o[el] > SEEN;
    return has('fire') ? 'fire' : has('ice') || has('frozen') ? 'ice' : has('volt') ? (o.water > SEEN ? 'shock' : 'spark') : has('water') ? 'puddle' : has('flora') || has('quicken') ? 'growth' : has('steam') ? 'steam' : null;
  }
  covers(x, z) { return Math.hypot(x - this.x, z - this.z) < this.r; }
  onReact(rx, d) { this.S.world.react(this, rx, d); }
  /** a river does not well up through the ice that lies on it */
  wells() { return !this.solid; }
  gives(b) { return !b.everywhere; }   // (the ground it lies on is not something it touches)
  /**
   * A patch takes from the patch it touches what that passes on: puddles even out, a fire eats into the wet beside it, a charge runs through connected water and thins as it goes.
   * And it takes what the world keeps giving: rain, the cold, what wells up. (What is let go of over the ground, or left on it, reaches a patch through the ground: Soil.take)
   */
  take(el, units, src, how) { return how === 'supply' || (how === 'contact' && src.ground) ? this.put(el, units, src) : 0; }
  put(el, units, src) { const got = this.vessel.take(el, units), by = this.S.cause(src, el); if (got && by) this.laid[el] = by; return got; }
}
carries(Patch);

export class Soil {
  /**
   * world: {stage: the engine's Stage, exchange, rng, react(host, rx, d), chain?: what led to what (combat/chain.js)}
   * matter: what each sort of ground is made of → {turf, soil, water, lava, ice}: turf is where the stage says grass grows, water and lava the liquids it has, ice a liquid frozen over
   * o.cap: how many patches may lie about · o.most: how wide one gets · o.scorch: seconds before burnt turf will catch again · o.slick: how well ice holds what is on it, of 1 ·
   * o.drift: metres a second a cloud goes with a full wind · o.tell: {froze(patch), broke(patch), burnt(patch), footing()}: a patch on a liquid bears now, or does so no longer; turf
   * has burnt there; where one can walk has changed. All optional
   */
  constructor(world, matter, { cap = 26, most = 2.7, scorch = 22, slick = 0.22, drift = 2.2, tell = {} } = {}) {
    Object.assign(this, { world, matter, cap, most, scorch, slick, drift, tell }); this.list = []; this.scorched = []; this.pos = { x: 0, y: 0, z: 0 }; this.everywhere = true; this.took = 0; this.t = 0; this.dirty = false; this.wait = 0;
    // ice is ground to everything that stands, rolls or is aimed there (the engine's Ground.crusts), and slick to all of it
    const st = world.stage, on = (x, z) => { for (const f of this.list) if (f.afloat && f.covers(x, z)) return f; return null; };
    st.ground.crusts.push((x, z) => { const f = on(x, z); return f && f.solid ? f.y : NOWHERE; }); for (const w of st.waters) if (w.frozen) w.holed = (x, z) => { const f = on(x, z); return !!f && !f.solid; };
    st.ground.slick = (x, y, z) => { if (Math.abs(st.ground.crustAt(x, z) - y) < 0.5) return slick; const f = this.at(x, z, y); return f && f.icy ? slick : 1; };
  }
  /** what an element that comes from `src` came of */
  cause(src, el) { const C = this.world.chain; return C ? C.of(src, el) : null; }
  within(e, fn) { const C = this.world.chain; return C ? C.in(e, fn) : fn(); }
  // ── as a node of the exchange: the ground is wherever there is ground ──
  distTo(x, y, z) { const st = this.world.stage, h = st.yAt(x, z); if (h < -1e8) return 1e9; const lq = st.liquidAt(x, z, h); return y - (lq ? lq.level : h); }
  /**
   * → what the ground took in all. What a source lets go of over it (release) every patch within reach takes, and a new one is laid where none lies; what is handed to it — spilt on it,
   * or left by something that touches it — is one amount, and lands once. Weather is not for the ground as a whole: it falls on what lies there, each patch for itself, and starts none of its own
   */
  take(el, units, src, how, at) {
    this.took = 0; if (how === 'supply') return 0; const cl = (v, a, b) => (v < a ? a : v > b ? b : v);
    if (how === 'release') { this.land(at.x, at.y, at.z, cl(at.r * 0.62, 0.8, 2.6), el, units, { reach: at.r, src }); return this.took; }
    if (how === 'spill') { this.land(at.x, at.y, at.z, cl(at.r * 0.5, 0.8, 1.9), el, units, { reach: at.r, one: true, src }); return this.took; }
    const w = this.world.exchange.lean(el, _lean), r = at.reach || 1;   // by contact: what moves over the ground leaves its mark there. Sparks land a little downwind
    this.land(at.pos.x + w.x, (at.foot ?? at.pos.y - r), at.pos.z + w.z, Math.min(1.2, r * 1.1), el, units, { reach: r, one: true, src }); return this.took;
  }
  /** the patch under a point (optionally only of one type) */
  at(x, z, y, type) { for (const f of this.list) if ((!type || f.type === type) && Math.hypot(f.x - x, f.z - z) < f.r && (y === undefined || Math.abs(f.y - y) < 1.6)) return f; return null; }
  /** does grass grow here, and is it still there to burn? */
  turfAt(x, z) { if (!this.world.stage.grassAt(x, z)) return false; for (const s of this.scorched) if (this.t < s.until && Math.hypot(s.x - x, s.z - z) < s.r) return false; return true; }
  /** the top of the ground at a point, or just under it: {surf, y, over: what it is made of (matter), afloat: a liquid lies there, frozen over or not}, or null where there is none */
  top(x, y, z) {
    const st = this.world.stage, surf = st.ground.below(x, y + 0.6, z, 1.2); if (!surf) return null; const lq = surf === st.groundSurf ? st.liquidAt(x, z) : null;
    return lq ? { surf, y: lq.level, over: lq.frozen ? 'ice' : lq.kind, afloat: true } : { surf, y: st.ground.y, over: this.turfAt(x, z) ? 'turf' : 'soil', afloat: false };
  }
  /**
   * `units` of an element reach the ground at (x,y,z). Every patch within reach takes it; where none lies yet, a new one of radius r is laid — if the ground there has any use for it, and
   * there is enough of it to stay (a splash under 1 dries off bare ground; o.sure: it stays anyway). o.fresh: it is only for ground that carries nothing yet (an element creeping on).
   * o.one: it is one amount, handed over: only the patch it lands on takes it (or the new one), not every patch within reach. What was taken in all is added to `took`.
   * → the patch it ended up on, or null
   */
  land(x, y, z, r, el, units, o = {}) {
    const st = this.world.stage; if (y === undefined || y === null) y = st.yAt(x, z); if (y < -1e8 || !(units > 0)) return null;
    const reach = o.reach || r, T = this.top(x, y, z); if (!T) return null; y = T.y; let on = null; const src = o.src;
    for (let i = 0, L = this.list, n = L.length; i < n; i++) { const f = L[i]; if (Math.abs(f.y - y) > reach + 2.2) continue; const d = Math.hypot(f.x - x, f.z - z); if (d > f.r + reach * 0.75) continue; if (!(o.fresh || o.one)) this.took += f.put(el, units, src); if (!on && d < Math.max(f.r, r) * 0.8 && Math.abs(f.y - y) < 1.6) on = f; }   // (only those that lay here before: what this throws up is not struck again)
    if (on) { if (o.fresh) return null; if (o.one) { const got = on.put(el, units, src); if (!got) return null; this.took += got; } if (on.vessel.on(el) > SEEN && on.r < this.most) { on.r = Math.min(o.max || this.most, Math.max(on.r, r) + 0.12); this.shape(on); if (on.afloat) this.dirty = true; } return on; }
    if (units < 1 && !o.sure) return null;
    const M = this.matter[T.over]; if (!M || !M.takes(el) || !(M.hold(el) > 0 || T.afloat)) return null;   // nothing of this would lie here (but a liquid, or the ice on one, is there to be met)
    { let live = 0, old = null; for (const f of this.list) { if (f.vessel.bare) continue; live++; if (!f.solid && (!old || f.vessel.sum < old.vessel.sum)) old = f; } if (live >= this.cap) { if (!old || o.fresh) return null; old.vessel.clear(); } }   // the ground holds so much and no more: what creeps stops there, what lands takes the place of the faintest
    const f = new Patch(this, x, z, Math.min(r, o.max || this.most), T), got = f.put(el, units, src); if (!got) return null; this.took += got; if (!f.type) return null;   // (it has met what was there, and nothing of it is left to lie)
    this.shape(f); this.list.push(f); this.world.exchange.add(f); this.bear(f); return f;
  }
  /** seven marks that follow the ground, so that a patch can be drawn on a slope: [x, y, z, how large] */
  shape(f) { f.pts.length = 0; f.pts.push([f.x, f.y, f.z, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.047 + f.rot, px = f.x + Math.cos(a) * f.r * 0.55, pz = f.z + Math.sin(a) * f.r * 0.55; let h = f.afloat ? f.y : f.surf.heightAt(px, pz); if (!(h > -1e8) || Math.abs(h - f.y) > 1.2) h = f.y; f.pts.push([px, h, pz, 0.62]); } }

  /** an element on ground that feeds it moves on to the same ground beside it: downwind if the wind carries it, anywhere if not. A share `k` of what lies here goes, split between the places it reaches — and is gone from here */
  creep(f, el, amount, k) {
    const st = this.world.stage, ex = this.world.exchange, w = ex.wind, wl = (ex.carried[el] || 0) * Math.hypot(w.x, w.z), a0 = wl > 0.15 ? Math.atan2(w.z, w.x) : this.world.rng.next() * TAU, step = f.r * (1.5 + Math.min(1, wl) * 0.5), each = amount * k * 0.5; let made = 0;
    for (const da of wl > 0.15 ? [0, 0.8, -0.8] : [0, 2.1, -2.1]) {
      if (made >= 2) break; const px = f.x + Math.cos(a0 + da) * step, pz = f.z + Math.sin(a0 + da) * step, T = this.top(px, f.afloat ? f.y : st.yAt(px, pz), pz);
      if (!T || T.over !== f.over || Math.abs(T.y - f.y) > 1.6 || this.at(px, pz, T.y)) continue;
      if (this.land(px, T.y, pz, Math.max(0.9, f.r * 0.92), el, each, { sure: true, fresh: true, src: f })) { f.vessel.lift(el, each); made++; }
    }
  }
  /** on a liquid, a patch carries what stands on it for as long as there is ice on it: has it frozen over, or melted through? (What water is left there is under the ice then: nothing gets at it, and it wets nobody) */
  bear(f) {
    if (!f.afloat || f.icy === f.solid) return; f.solid = f.icy; this.dirty = true; if (f.solid) { f.vessel.lift('water', 99); if (this.tell.froze) this.tell.froze(f); } else this.breaks(f);
  }
  /** the ice there is gone: what stood on it has nothing under it now */
  breaks(f) { const R = f.r + 2.5; for (const b of this.world.stage.physics.bodies) if (b.invMass > 0 && b.sleeping && Math.hypot(b.pos.x - f.x, b.pos.z - f.z) < R) b.wake(); if (this.tell.broke) this.tell.broke(f); }
  drop(f) {
    this.world.exchange.remove(f); if (f.burnt) { this.scorched.push({ x: f.x, z: f.z, r: f.r * 1.15, until: this.t + this.scorch }); if (this.scorched.length > 48) this.scorched.shift(); if (this.tell.burnt) this.tell.burnt(f); }
    if (f.solid !== f.sheet) { this.dirty = true; if (f.solid) this.breaks(f); }   // (it is as it was there before: open water, or a sheet of ice)
  }
  update(dt) {
    const L = this.list, st = this.world.stage, w = this.world.exchange.wind; this.t += dt;
    if (this.dirty && (this.wait -= dt) <= 0) { this.dirty = false; this.wait = 0.4; if (this.tell.footing) this.tell.footing(); }
    for (let i = L.length - 1; i >= 0; i--) {
      const f = L[i], v = f.vessel, o = v.out; v.update(dt); f.t += dt; const ty = f.type; if (!ty) { this.drop(f); L.splice(i, 1); continue; }
      this.bear(f); if (o.fire > SEEN && f.over === 'turf') f.burnt = true;
      if (f.t > 0.9) for (const el in o) { const k = v.m.creep(el); if (k > 0 && o[el] >= 1.2 && !(f.kin && f.kin[el])) { (f.kin = f.kin || {})[el] = 1; this.within(f.laid[el] || null, () => this.creep(f, el, o[el], k)); } }   // 蔓延: what this ground feeds moves on, once for each thing it carries
      if (ty === 'steam' && !f.afloat && (w.x || w.z)) { const dx = w.x * this.drift * dt, dz = w.z * this.drift * dt, h = st.yAt(f.x + dx, f.z + dz); f.x += dx; f.z += dz; f.pos.x = f.x; f.pos.z = f.z; if (h > -1e8 && Math.abs(h - f.y) < 1.5) f.y = f.pos.y = h; for (const p of f.pts) { p[0] += dx; p[2] += dz; } }   // a cloud goes with the wind (over open water it stays where it rises, and thins there)
    }
  }
  /** take away all that lies about: nothing has ever fallen here */
  clear() { for (const f of this.list) { f.burnt = false; this.drop(f); } this.list.length = 0; this.scorched.length = 0; }
}
const _lean = { x: 0, z: 0 };
