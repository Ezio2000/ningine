// Creature — somebody alive on the land. Under the elements it is what the framework's Living says everything alive is; how its body gets through the world is the framework's `move`. What
// is added here is a will: whom it is after (that, and nothing else, asks whose side anybody is on), how it gets there, and the one thing it does every so often (habits.js).
// It draws nothing: whoever shows it reads it off (show.js, figure.js), and nothing here may depend on that.
import * as N from 'ningine';
import { Living, move, settle } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';
import { KINDS } from './bestiary.js';
import { FLESH } from './matter.js';
import { HABITS } from './habits.js';
const { THREE } = N;

const F = B.blow, DANGER = { fire: 'fire', shock: 'volt', spark: 'volt', steam: 'steam' }, _want = { x: 0, z: 0, pace: 0, stiff: false }, _flow = { x: 0, z: 0, dist: 0, link: null, occ: null };

export class Creature extends Living {
  /** rec: {id, kind, size, nature, inside, form}: who it is, and what it has been through · side: 0 yours, 1 theirs */
  constructor(w, rec, side, x, z) {
    const K = KINDS[rec.kind], S = B.size[(rec.size || 1) - 1], matter = (rec.form ? FLESH[rec.form] : K.matter).times(S.much), nature = rec.nature === undefined ? K.born : rec.nature;
    super(w, { matter, nature, hp: K.hp * S.hp, pain: B.pain, natures: { store: B.nature.store * S.much, wells: B.nature.wells * S.much }, kept: rec.inside });
    this.rec = rec; this.K = K; this.id = w.nextId++; this.side = side; this.k = S.k; this.much = S.much; this.form = rec.form || null; this.radius = K.r * S.k; this.mass = K.mass * S.mass; this.height = K.tall * S.k; this.reach = this.radius; this.fly = (K.fly || 0) * (S.k * 0.5 + 0.5); this.aloft = 1;
    this.surf = w.stage.surfAt(x, z) || w.stage.groundSurf; const y = w.surfaceAt(x, z, w.stage.yAt(x, z)); this.foot = y; this.pos = new THREE.Vector3(x, y + this.fly, z); this.vel = new THREE.Vector3(); this.yaw = side ? 0 : Math.PI; this.airborne = false; this.link = null; this.wade = null;
    this.mark = null; this.lookT = w.rng.next() * 0.3; this.habitT = K.habit.every * (0.35 + 0.4 * w.rng.next()); this.biteT = 0.3; this.act = null; this.charge = null; this.leaping = null; this.thrown = null; this.gone = 0; this.went = 0; this.struck = new Map();
    this.nav = this.fly > 0 ? null : new N.NavField(w.stage.walkSurfaces, { cell: 1, walkFn: (s, px, pz) => w.stage.walkCost(s, px, pz, this.height * F.drown * 0.72) }); this.navOf = w.footing;
  }
  get dead() { return !this.alive; }
  soaksIn(kind) { return this.wade === kind; }
  /** how far it is from somebody, hide to hide */
  gap(t) { return Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) - this.radius - t.radius; }
  face(x, z) { this.yaw = Math.atan2(x - this.pos.x, z - this.pos.z); }

  // ── a will ──
  /** whom it is after: the nearest of those it is against, by the way it would have to go — round a fire, unless it is fire itself */
  look() {
    const w = this.world, foes = w.foes(this); this.mark = null; let bd = Infinity; if (!foes.length) return; const P = this.pos;
    if (this.nav) {
      if (this.navOf !== w.footing) { this.navOf = w.footing; this.nav.rebuildBase(); } const n = this.nav; n.clearDynamic(); for (const f of w.soil.list) { const el = DANGER[f.type]; if (el && el !== this.nature && f.surf) n.stamp(f.surf, f.x, f.z, f.r * 0.8, B.fear[f.type]); }
      n.setGoals(foes.map((o) => ({ surf: o.surf || this.surf, x: o.pos.x, z: o.pos.z }))); n.compute();
    }
    for (const o of foes) { const d = this.gap(o) + (o === this.prey ? -0.8 : 0); if (d < bd) { bd = d; this.mark = o; } } this.prey = this.mark;
  }
  /** what it wants to do about it, for one step → _want */
  will(dt) {
    const w = this.world, h = this.K.habit, W = _want; W.x = W.z = W.pace = 0; W.stiff = this.frozenT > 0; if (this.held) { if (this.act && !this.act.done) { this.act = null; this.habitT = h.every * 0.4; } this.charge = null; return W; }
    if ((this.lookT -= dt) <= 0 || (this.mark && !this.mark.alive)) { this.lookT = 0.34; this.look(); } const t = this.mark, V = HABITS[h.does]; this.habitT -= dt; this.biteT -= dt;
    if (this.charge) { const c = this.charge; if ((c.t -= dt) <= 0) this.charge = null; else { W.x = c.x; W.z = c.z; W.pace = c.h.pace * (1 - 0.35 * Math.max(0, 1 - c.t / 0.3)); return W; } }
    if (this.act) {   // it is about it: it stands, and turns to what it is aimed at
      const a = this.act; a.t += dt; const on = a.aim && (a.aim.pos || (a.aim.t && a.aim.t.pos) || (a.aim.at && a.aim.at.pos)); if (on && !a.done && on !== this.pos) this.yaw = N.dampAngle(this.yaw, Math.atan2(on.x - this.pos.x, on.z - this.pos.z), 10, dt);
      if (!a.done && a.t >= V.wind) { a.done = true; const e = w.chain.note(h.does, this, null, this.source ? null : this.laid[this.vessel.keeps || this.vessel.wears]); w.chain.in(e && e.who === this ? e : w.chain.note('again', this), () => V.does(this, h, w, a.aim)); } if (a.t >= V.wind + V.rest) this.act = null; if (this.act || this.airborne) return W;
    }
    if (this.habitT <= 0 && !this.airborne) { const aim = V.when(this, h, w); if (aim) { this.act = { t: 0, aim, done: false }; this.habitT = h.every; w.show.ready(this, h.does, V.wind); return W; } }
    if (!t) return W; const g = this.gap(t), b = this.K.bite, near = b ? 0.35 : (h.range ? (Array.isArray(h.range) ? 1 : h.range * 0.8) : Math.max(0.4, (h.ahead || 0) + (h.r || 1) * 0.45));
    if (b && g < 0.75 && Math.abs(t.pos.y - this.pos.y) < this.height + 1.6) { this.yaw = N.dampAngle(this.yaw, Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z), 9, dt); if (this.biteT <= 0) { this.biteT = b.every; w.chain.in(null, () => this.bite(t, b)); } if (g < near) return W; }
    if (g > near) { this.toward(t, g, W); W.pace = this.K.pace * (this.on('ice') > 0.05 && this.nature !== 'ice' ? F.chill : 1) * this.dsK; } return W;
  }
  /** which way: straight at it if that is the way, else by the field */
  toward(t, g, W) {
    const P = this.pos, dx = t.pos.x - P.x, dz = t.pos.z - P.z, d = Math.hypot(dx, dz) || 1; if (!this.nav || g < 1.2) { W.x = dx / d; W.z = dz / d; return; }
    this.nav.flow(this.surf, P.x, P.z, _flow); if (_flow.dist < 1e8 && (_flow.x || _flow.z)) { W.x = _flow.x; W.z = _flow.z; } else { W.x = dx / d; W.z = dz / d; }
  }
  /** it strikes whoever it stands against; one that is an element leaves some of it there, and what clings to either passes to the other */
  bite(t, b) {
    const w = this.world, P = this.pos, d = Math.hypot(t.pos.x - P.x, t.pos.z - P.z) || 1, dx = (t.pos.x - P.x) / d, dz = (t.pos.z - P.z) / d; w.show.bite(this, t);
    if (this.source) this.source.give(t, this.nature, 0.6 * this.much, this); w.exchange.touch(this, t); w.exchange.touch(t, this); if (t.alive) t.strike(b.force * this.much, { by: this, dx, dz }); w.shove(t, dx * b.shove * this.much, b.shove * 0.25, dz * b.shove * this.much);
  }
  /** head down: whoever it runs into is struck, thrown on, and gets what clings to it — a good many of them, if they stand in a row */
  butt() {
    const c = this.charge, w = this.world, h = c.h; for (const o of w.beings) {
      if (o === this || !o.alive || c.hit.has(o) || this.gap(o) > 0.25 || Math.abs(o.pos.y - this.pos.y) > this.height) continue; c.hit.add(o); const m = Math.sqrt(this.mass / Math.max(0.6, o.mass));
      w.chain.in(w.chain.note('ram', o, { by: this }, this.laid[this.vessel.wears]), () => { w.show.butt(this, o); if (this.source) this.source.give(o, this.nature, 1 * this.much, this); w.exchange.touch(this, o); w.exchange.touch(o, this); if (o.alive) o.strike(h.force * this.much, { by: this, dx: c.x, dz: c.z }); w.shove(o, c.x * h.shove * Math.min(1.6, m), h.shove * 0.45, c.z * h.shove * Math.min(1.6, m)); }); if (o.mass > this.mass * 1.5) { this.charge = null; w.shove(this, -c.x * 3, 1, -c.z * 3); return; }
    }
  }

  // ── a body ──
  update(dt) {
    const w = this.world; if (!this.alive) { this.gone += dt; if (!this.away) this.away = !settle(this, w.stage, dt, w.floor); return; } this.wear(dt); if (!this.alive) return;
    const want = this.will(dt); if (this.charge) this.butt(); this.went = move(this, w.stage, this.nav || w.nav, dt, want, BODY); this.moving = want.pace > 0 && this.went > 0.2;
  }
  // ── its words: what the world, and what it is made of, tell it ──
  hurting(n, how) { this.world.show.hurt(this, n, how); }
  turned(el, was) { this.world.chain.note('nature', this, { el, was }); this.world.show.turned(this, el, was); }
  froze(on) { if (on) this.charge = null; this.world.show.froze(this, on); }
  /** it has taken in enough to be something else that is no nature: clay in a fire, powder that has caught */
  becomes(t, v) { if (t.to === 'blast') { this.goOff(); return; } this.form = t.to; this.matter = FLESH[t.to].times(this.much); const left = v.become(this.matter); this.world.aftermath.shed(this, left); this.world.chain.note(t.to, this); this.world.show.became(this, t.to); }
  /** none of what it lived on is left: it is something plainer now — or ash, or a puddle */
  hollow(v) { const next = FLESH[v.m.spent]; if (!next) { this.end({ spent: v.m.spent }); return; } this.form = v.m.spent; this.matter = next.times(this.much); v.become(this.matter); this.world.show.became(this, this.form); }
  onReact(rx, d) { super.onReact(rx, d); if (d.product === 'blast' && d.inside && this.alive && this.vessel.m.turns.some((t) => t.to === 'blast')) this.goOff(); }
  /** all the powder in it goes at once, and all the fire that was in that is thrown as wide */
  goOff() { if (!this.alive) return; const w = this.world, n = this.vessel.inside('fire'); this.vessel.m = FLESH.dud; w.aftermath.happen(this, 'overload', { el: 'fire', with: 'fire', amount: n, product: 'blast', vessel: this.vessel, powder: true }); w.aftermath.burst(this, B.reactions.overload.r); this.end({ burst: true }); }
  fell(how) { const w = this.world; this.charge = this.act = null; w.chain.in(w.chain.note(how.lost ? 'lost' : how.sunk ? 'sunk' : 'down', this, how), () => { w.show.down(this, how); if (!how.lost) w.aftermath.burst(this); }); w.exchange.remove(this); }
}

/** what the framework's `move` asks of a body, and tells it */
const BODY = {
  others: null, floor: -14, drown: F.drown, drag: F.wade, climb: F.climb, turn: 7,
  landed(a, vy, y) {
    const w = a.world, over = vy - F.fall, h = a.leaping, t = a.thrown; a.thrown = null; w.show.fellTo(a, vy); if (h) HABITS.leap.land(a, h, w);
    else if (over > 0 || t) w.chain.in(w.chain.now, () => { if (t) { const P = a.pos; w.touchAll(a, a.radius + 0.7); w.blow(P.x, y, P.z, a.radius + 0.7, F.thrown * Math.sqrt(a.mass) * 2 + t.h.force, a); w.blast(P.x, y, P.z, a.radius + 1, 3.5, 2.4, { but: a }); } if (a.alive) a.strike(Math.max(0, over) * F.per + (t ? t.h.force : 0), { fall: true }); });
  },
  lost(a) { a.end({ lost: true }); }, sunk(a, liquid) { a.world.show.splash(a.pos.x, liquid.level, a.pos.z, 1.4); a.end({ sunk: true }); },
  struck(a, b, closing, nrm) { const key = b.id, w = a.world, last = a.struck.get(key); if (last !== undefined && w.time - last < 0.4) return; a.struck.set(key, w.time); const e = closing * Math.min(b.mass, 9), u = b.user; w.chain.in((u && u.event) || w.chain.now, () => { w.chain.note('knocked', a, { by: u }); a.strike(e * F.body * 0.5, { body: true, dx: nrm[0], dz: nrm[2] }); if (u && u.take) { w.exchange.touch(u, a); w.exchange.touch(a, u); } w.shove(a, nrm[0] * Math.min(7, e * 0.4), e > 8 ? 2.6 : 0, nrm[2] * Math.min(7, e * 0.4)); if (u && u.bumped) u.bumped(e); }); },
  skip: (a, b) => { const u = b.user; return !!(u && u.ghost); }, shoulder(b, vx, vy, vz) { b.applyImpulse(vx, vy, vz, b.pos.x, b.pos.y, b.pos.z); },
};
export const useBody = (w) => { BODY.others = w.beings; BODY.floor = w.floor; };
