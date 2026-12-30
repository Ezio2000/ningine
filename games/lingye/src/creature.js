// A creature: something alive (framework: evolve/living), with a body that has weight and a will of its own. The will is short: every so often it does the one thing it does (habits.js) to the nearest of the
// others; and all the rest of the time it goes to where it would rather be — as near to them as what it does wants it, on ground that feeds it, off ground that hurts it, out of the crowd, and once it is hurt it
// thinks of little but what feeds it (`rather`). So a frog holds the brook and a fox of embers the burning grass, whoever is hurt makes for its spring with the others after it, and a battle is all over the country.
// It gathers itself first, in plain sight; then it does what it does, and whatever comes of that comes to whoever is there.
import * as N from 'ningine';
import { LEDGE, Living, leap, move, settle, shove } from '@ningine/gameplay';
import { BALANCE as B, DEEDS } from './balance.js';
import { BEASTS } from './bestiary.js';
import { HIDE, NATURES } from './matter.js';
import { HABITS } from './habits.js';
const { THREE } = N;
let NEXT = 1;

export class Beast extends Living {
  /** unit: {kind, tier, x, z, nature?, kept?, might?}; side: whose it is (battle.js) */
  constructor(W, unit, side) {
    const S = BEASTS[unit.kind], T = B.tiers[(unit.tier || 1) - 1]; super(W, { matter: HIDE[S.hide], nature: unit.nature !== undefined ? unit.nature : S.el, hp: S.hp * T.hp * (unit.might || 1), pain: B.pain, natures: NATURES, kept: unit.kept });
    const size = (S.size || B.size) * T.size; Object.assign(this, { id: NEXT++, unit, kind: unit.kind, side, spec: S, tier: unit.tier || 1, more: T.more, base: size, scale: size, mass: S.mass * T.mass, radius: S.r * (S.giant ? 1 : size), height: (S.giant ? 2.6 : 1.25 * size), fly: S.fly || 0, pace: S.pace * B.pace, swims: S.hide === 'slime' || S.hide === 'wetskin' });
    this.reach = this.radius * 1.05; this.pos = new THREE.Vector3(unit.x, 0, unit.z); this.vel = new THREE.Vector3(); this.yaw = side ? 0 : Math.PI; this.airborne = false; this.link = null; this.surf = null; this.speed = 0; this.act = null; this.drive = null; this.bubble = this.grip = null; this.deed = S.deed; this.stuck = 0; this.dodge = 0; this.cause = this.since = this.eyes = null; this.downT = this.astrayT = this.deepT = 0; this.want = this.quarry = null; this.wantT = 0; this.thirst = S.el ? null : LIKES[S.hide] || null;   // (eyes: on whom; downT: how long until it is on its feet again; since: what made it what it is now, if that was in this battle)
   
    this.cool = B.fight.lead + W.rng.range(...B.fight.rest); const st = W.stage; st.yAt(unit.x, unit.z); this.surf = st._surf; const y = st.yAt(unit.x, unit.z), lq = st.liquidAt(unit.x, unit.z); if (y < -1e8) { this.surf = st.walkSurfaces[0]; this.pos.y = this.fly; this.foot = 0; this.airborne = !this.fly; } else { this.pos.y = (lq ? Math.max(y, lq.level) : y) + this.fly; this.foot = y; } W.exchange.add(this);   // (set down over nothing, it falls)
  }
  get dead() { return !this.alive; }
  get mid() { return this.pos.y + this.height * 0.5; }
  /** it can do nothing just now: it is frozen or jolted (Living), or it is on its back */
  get held() { return super.held || this.downT > 0; }
  get stiff() { return super.held; }
  // ── what it is told (framework: Living) ──
  /** the worse the weather, the more a wound hurts and the less it heals: no battle stands still for ever */
  hurt(n, how) { return super.hurt(n * (1 + B.fight.sore * this.world.weather.fierce), how); }
  mend(n) { return super.mend(n * (1 - this.world.weather.fierce)); }
  hurting(n, how) { this.world.tell('hurt', { a: this, n, how }); }
  mended(n) { this.world.tell('mend', { a: this, n }); }
  froze(on) { this.world.tell('stiff', { a: this, on }); }
  turned(el, was) { const e = this.world.chain.note('turn', this, { el, was }, this.laid[el]); this.since = el ? e : null; this.world.tell('turned', { a: this, el, was }); }
  /** what it was made of is used up: snow has melted; a husk has burnt through and bursts, and there is somebody under it */
  hollow(v) {
    const next = v.m.spent; if (next === 'nut') { this.matter = HIDE.nut; v.become(HIDE.nut); const W = this.world, e = W.chain.note('pop', this, null, this.laid.fire); this.bald = true; W.chain.in(e, () => { W.tell('pop', { a: this }); HABITS.curl.burst(W, this, DEEDS.curl, 2); W.push(this.pos.x, this.pos.y, this.pos.z, 3, 6, 4, { but: this }); W.strike(this.pos.x, this.mid, this.pos.z, 3, 16, { but: this, by: this }); }); }
    else if (this.own === 'ice') this.end({ how: 'melted' });
  }
  fell(how) { const W = this.world, by = how.by && how.by.isEvent ? how.by : null; W.chain.note('down', this, how, how.el ? this.laid[how.el] : null, by); this.act = this.drive = null; W.aftermath.burst(this); W.exchange.remove(this); W.tell('down', { a: this, how }); }
  /** it is out of its depth: the heavier it is the sooner it goes under. Until then it looks for somewhere to get out, and jumps for it */
  founder(lq) {
    if (lq.kind === 'lava') { this.lost('burnt'); return; } const W = this.world, dt = 1 / 60, P = this.pos, S = B.blow.sink; if (!(this.deepT > 0)) { this.deepT = 0; W.tell('dunk', { a: this }); } this.deepT += dt; this.act = this.drive = null; this.vel.x *= 0.94; this.vel.z *= 0.94; P.x += this.vel.x * dt; P.z += this.vel.z * dt; P.y += (lq.level - this.height * 0.5 - P.y) * Math.min(1, dt * 7);
    if (this.deepT > 0.35 && !super.held) { const q = W.ways[this.side].refuge(P.x, P.z, B.leap.far * 0.5); if (q) { this.deepT = 0; this.yaw = Math.atan2(q.x - P.x, q.z - P.z); leap(this, q.x, W.stage.ground.heightOf(q.surf, q.x, q.z), q.z, B.leap.over); this.tossed = false; this.onLand = NOTHING; W.tell('hop', { a: this }); return; } }
    if (this.deepT > Math.max(S[1], S[0] / Math.sqrt(this.mass))) this.lost('sank');
  }
  /** it is out of the world: over an edge, under the ice */
  lost(how) { if (!this.alive) return; this.gone = how !== 'burnt'; this.end({ how }); this.world.tell('lost', { a: this, how }); }
  landed(vy) { const [v0, k] = B.blow.land, [f0, more, least, most] = B.blow.fall, own = this.onLand && !this.tossed; this.tossed = false; this.world.tell('landed', { a: this, vy, own }); if (!own && !this.fly && vy > f0) { this.downT = Math.min(most, least + (vy - f0) * more); this.act = this.drive = null; } if (this.onLand) { const f = this.onLand; this.onLand = null; f(); } else if (vy > v0) { this.strike((vy - v0) * k); for (const q of [this.surf]) if (q) this.world.round(this.pos.x, this.pos.y, this.pos.z, 0.2, (b) => { if (b !== this) b.strike((vy - v0) * k * Math.sqrt(this.mass) * 0.5, { by: this }); }); } }
  shoved() { if (this.airborne) { this.tossed = true; this.world.tell('thrown', { a: this }); if (this.act && !this.act.done) { this.act = null; this.cool = 0.6; } } }
  // ── will ──
  /** whom it means: what its habit says, or else one of the others — as a rule somebody near, and not the same one all the time: once it has done what it does, it looks round anew */
  choose() {
    const h = HABITS[this.deed], W = this.world; if (h.aim) return h.aim(W, this); const q = this.quarry; if (q && q.alive && q !== this) return q; const K = B.will.stray; let best = null, bd = 1e9; for (const b of W.foes(this)) { const d = Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z) * (1 + W.rng.next() * K); if (d < bd) { bd = d; best = b; } } return (this.quarry = best);
  }
  begin(aim) { this.act = { name: this.deed, d: DEEDS[this.deed], h: HABITS[this.deed], t: 0, aim, done: false, n: 0 }; this.world.tell('deed', { a: this, name: this.deed }); }
  doing(dt) {
    const A = this.act, W = this.world, was = A.t / A.d.takes; A.t += dt; const u = A.t / A.d.takes; if (!A.done && A.aim && A.aim.pos) { const p = A.aim.pos; this.yaw = N.dampAngle(this.yaw, Math.atan2(p.x - this.pos.x, p.z - this.pos.z), 10, dt); }
    if (!A.done && u >= 0.5) { A.done = true; const e = (this.cause = W.chain.note('deed', this, { name: A.name, el: this.nature }, this.since, A.because)); if (this.nature) this.laid[this.nature] = e; W.last = { name: A.name, by: this, e }; W.chain.in(e, () => A.h.do && A.h.do(W, this, A.aim, A.d, this.more)); }
    if (A.done && A.h.during) W.chain.in(this.cause, () => A.h.during(W, this, A, was, u)); else if (!A.done && A.h.before) A.h.before(W, this, A, was, u);
    if (u >= 1) { this.act = this.quarry = null; this.cool = A.d.every * W.rng.range(0.85, 1.15); }
  }
  /** one step of its life */
  step(dt) {
    const W = this.world, st = W.stage; if (!this.alive) { if (!this.gone && !settle(this, st, dt, W.moves.floor)) this.gone = true; return; }
    this.wear(dt); if (!this.alive) return; if (this.own === 'ice' && this.spec.hide === 'snow' && !this.nature) this.scale = this.base * (0.55 + 0.45 * Math.min(1.2, this.vessel.inside('ice') / 4));
    if (this.bubble) { this.bubble.carry(this, dt); return; } if (this.grip) { const G = this.grip; if (G.alive && G.act && G.act.got === this) { this.act = this.drive = null; this.pos.set(G.pos.x, G.pos.y + G.height * 0.9, G.pos.z); this.vel.set(0, 0, 0); return; } this.grip = null; this.airborne = true; }   // (somebody has got hold of it)
    if (this.drive && !this.drive(dt)) this.drive = null;
    this.cool -= dt; const w = _want; w.x = w.z = 0; w.pace = 0; w.stiff = this.stiff; if (this.downT > 0 && !this.airborne && !this.stiff) this.downT -= dt;   // (frozen or jolted, it cannot brace itself, nor keep in the air)
   
    if (!this.held && !this.airborne) {
      if (this.act) this.doing(dt); else if (this.drive || this.astray(dt)) { /* it is on its way already */ } else { const aim = (this.eyes = this.choose()); if (aim) { const d = Math.hypot(aim.pos.x - this.pos.x, aim.pos.z - this.pos.z) - this.radius - (aim.radius || aim.reach || 0), near = DEEDS[this.deed].near; if (this.cool <= 0 && d <= near) this.begin(aim); else this.approach(aim, d, near, w, dt); } }
      if (this.drive) { w.x = this.run.x; w.z = this.run.z; w.pace = this.run.pace; w.stiff = !!this.run.loose; }
    }
    w.pace *= this.dsK; const x0 = this.pos.x, z0 = this.pos.z; W.nav = W.ways[this.side]; const deep = this.deepT; this.speed = move(this, st, W.nav, dt, w, W.moves); if (!this.alive) return; if (this.deepT === deep) this.deepT = 0;   // (it is out again)
    W.fence(this.pos, this.vel);
    if (w.pace > 0.5 && !this.drive) { this.stuck = Math.hypot(this.pos.x - x0, this.pos.z - z0) < w.pace * dt * 0.25 ? this.stuck + dt : 0; if (this.stuck > 0.45) { this.stuck = 0; this.dodge = W.rng.next() < 0.5 ? -0.8 : 0.8; } }
  }
  /** where would it rather be than here? It looks at a few places round about, and round whom it means, and takes the one that is worth most to it (balance.js: will) → {x, z}, or null: here is as good as any */
  rather(aim, near) {
    const W = this.world, K = B.will, P = this.pos, r = W.rng, L = W.land, own = this.own || this.thirst, hurt = 1 - this.hp / this.maxHp, wide = this.radius + (aim.radius || aim.reach || 0), hi = near * 0.9, lo = near > 4 ? near * K.roam : 0, need = K.feed + K.need * Math.max(0, hurt - 0.35);
    const worth = (x, z) => {
      const d = Math.hypot(aim.pos.x - x, aim.pos.z - z) - wide; let s = r.next() * K.whim - Math.max(0, d - hi) - Math.max(0, lo - d) - Math.hypot(x - P.x, z - P.z) * K.far; const q = L.at(x, z); if (!q) return -1e9;
      const M = L.matter[q.over], on = L.lies(x, z); if (own) s += need * Math.min(1, (M.made[own] > 0 ? 0.8 : 0) + (on[own] || 0)); for (const el in on) if (el !== own && on[el] > 0.2) s -= (B.pain.reach[el] || 0) * Math.min(1, on[el]) * K.harm; if (q.afloat && !q.solid && !this.fly) s -= q.over === 'lava' && own !== 'fire' ? 99 : own === 'water' ? 0 : 0.8;
      if (!this.fly) for (const [a, b] of PACES) if (L.at(x + a, z + b) === null) { s -= K.brink; break; } for (const b of W.beasts) if (b !== this && b.alive) { const c = Math.hypot(b.pos.x - x, b.pos.z - z); if (c < K.crowd) s -= K.crowd - c; } return s;
    };
    let best = null, bs = worth(P.x, P.z) + 0.8; for (let k = 0; k < 14; k++) { const a = r.next() * Math.PI * 2, o = k < 5 ? aim.pos : P, l = k < 5 ? wide + lo + (hi - lo) * r.next() : (hurt > 0.5 ? K.look[1] : K.look[0]) * Math.sqrt(r.next()), x = o.x + Math.cos(a) * l, z = o.z + Math.sin(a) * l, dx = x - P.x, dz = z - P.z, m = Math.hypot(dx, dz); if (m < 0.5 || Math.abs(x) > B.field.w / 2 - 0.6 || Math.abs(z) > B.field.d / 2 - 0.6) continue; if (!this.fly && !this.clear(dx / m, dz / m, m)) continue; const s = worth(x, z); if (s > bs) { bs = s; best = { x, z }; } } return best;
  }
  /** nearer to whom it means — straight, if the way is open; round, if it is not; and once it is about near enough, to wherever it would rather be */
  approach(aim, d, near, w, dt) {
    const W = this.world, dx = aim.pos.x - this.pos.x, dz = aim.pos.z - this.pos.z, l = Math.hypot(dx, dz) || 1, K = B.will; let ux = dx / l, uz = dz / l; w.pace = this.pace; if (d < near + 3 || this.hp < this.maxHp * 0.5) { if ((this.wantT -= dt) <= 0) { this.wantT = W.rng.range(...K.every); this.want = this.rather(aim, near); } if (this.want) { const gx = this.want.x - this.pos.x, gz = this.want.z - this.pos.z, g = Math.hypot(gx, gz); if (g > 0.35) { ux = gx / g; uz = gz / g; w.pace = this.pace * (this.hp < this.maxHp * 0.5 ? 1 : K.slow); if (this.dodge) this.dodge = 0; w.x = ux; w.z = uz; return; } this.want = null; } if (d < near * 0.9) { this.yaw = N.dampAngle(this.yaw, Math.atan2(dx, dz), 5, dt); w.pace = 0; return; } }
   
    if (!this.fly && w.pace === this.pace && !this.clear(ux, uz, Math.min(l, 4))) { const f = W.ways[this.side].flow(this.surf, this.pos.x, this.pos.z, _flow); if (f.x || f.z) { ux = f.x; uz = f.z; } }
    if (this.dodge) { const s = Math.sign(this.dodge), a = ux; ux = ux * 0.3 - uz * s; uz = uz * 0.3 + a * s; this.dodge -= s * dt; if (Math.sign(this.dodge) !== s) this.dodge = 0; } w.x = ux; w.z = uz;
  }
  clear(ux, uz, far) { const n = this.world.ways[this.side]; for (let k = 0.8; k < far; k += 0.8) if (!n.walkable(this.surf, this.pos.x + ux * k, this.pos.z + uz * k)) return false; return true; }
  /** it sets off that way by itself, for as long as `tick(dt)` says so: a charge, a dash, a slide. loose: nothing holds it but what is under it */
  go(x, z, pace, tick, o = {}) { this.run = { x, z, pace, loose: o.loose }; this.yaw = Math.atan2(x, z); this.drive = tick; }
  /** it leaves the ground for a point, as high as it takes; then(): it comes down */
  jump(x, z, then, high = 1) { const P = this.pos, y = this.world.stage.yAt(x, z); leap(this, x, y < -1e8 ? P.y : y, z, Math.max(0.6, Math.hypot(x - P.x, z - P.z) * 0.22 * high)); this.tossed = false; this.onLand = then; }
  /** no way leads on from where it is — a cut it has fallen into, a rock it was thrown on: it gathers itself, and jumps to where one does */
  astray(dt) { if (this.fly) return false; const W = this.world, w = W.ways[this.side], P = this.pos, G = W.stage.ground; if (w.refuge(P.x, P.z, 1.5, (s, x, z) => Math.abs(G.heightOf(s, x, z) - P.y) < LEDGE)) { this.astrayT = 0; return false; } if ((this.astrayT += dt) < B.leap.after) return false; const q = w.refuge(P.x, P.z, B.leap.far); this.astrayT = 0; if (!q) return false; this.yaw = Math.atan2(q.x - P.x, q.z - P.z); leap(this, q.x, G.heightOf(q.surf, q.x, q.z), q.z, B.leap.over); this.tossed = false; this.onLand = NOTHING; W.tell('hop', { a: this }); return true; }
  heave(vx, vy, vz) { shove(this, vx, vy, vz); this.shoved(); }
}
const NOTHING = () => {}, PACES = [[1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]];
/** what a hide wants, if whoever is in it is of no element */
const LIKES = { slime: 'water', wetskin: 'water', snow: 'ice', husk: 'flora', fungus: 'flora', hill: 'flora' };
const _want = { x: 0, z: 0, pace: 0, stiff: false }, _flow = {};
