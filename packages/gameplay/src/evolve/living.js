// Living — what the elements mean to something alive. Under the elements a creature is a vessel like everything else: what reaches it clings to it, sinks in, meets what is there by the
// one table, and is handed on to what it touches. What is said here is only what that is *to it*: a burn, a jolt, a scald, a freeze that takes hold, a nature taken on — and, if it is of
// that element itself, a meal.
//
// There are two ways to be hurt and no third: by matter that reaches it (so much for each unit of an element that arrives, or meets on it, or wears on it — `pain`), and by a blow (what
// strikes it, what it runs into, how hard it lands). So nothing that throws an element about says how much it hurts: it says how much of it there is. And there is one way to be mended:
// by its own element (`pain.mend` for each unit). Who threw it is not asked here, nor anywhere below: a creature has no side.
//
// A game extends this with a body and a will. Its words, all optional: hurting(amount, how) — it has just lost that much · mended(amount) · fell(how) — it is no more · turned(el, was) —
// it has taken on a nature, or lost it (null) · froze(on) · becomes(turn, vessel) — a turn of its matter that is no nature
import { Vessel, carries } from './vessel.js';
import { natured } from './nature.js';
import { stun, hinder } from '../status/control.js';

const TRACE = 0.05;

export class Living {
  /**
   * world: {exchange, aftermath, chain?, time}
   * o: {matter: what it is made of, nature: the element it is of by birth, or by what it has been through (null: none), hp, kept: {el: units} inside it from before,
   *   pain: {reach: {el: hit points a unit costs as it arrives}, meet: {rx: … a unit that meets on it costs}, wear: {rx: … a unit that wears on it costs}, mend: hit points a unit of its own
   *     element gives it back, full: how many times over it can be mended before that does it no more good (left out: for ever), brittle: how much harder a blow lands on something superconducting, freeze: {least, wane, floor, mend, grace}: its least length; how much shorter each one is
   *     than the last, down to what; what of that comes back a second; how long after a thaw it cannot be frozen},
   *   natures: {store, wells} (natured)}
   */
  constructor(world, { matter, nature = null, hp, pain, natures = {}, kept = null }) {
    Object.assign(this, { world, matter, natures, pain, hp, maxHp: hp, fed: 0, laid: {}, alive: true, frozenT: 0, thawT: -1, resist: 1, brittleT: 0, stunT: 0, dsT: 0, dsK: 1 });
    const m = nature ? natured(matter, nature, natures) : matter; this.vessel = new Vessel(this, m); if (nature) this.vessel.fill(nature, m.store(nature)); if (kept) for (const el in kept) this.vessel.fill(el, kept[el]);
  }
  /** the element it is of, by birth or by what it has lived through (null: none) */
  get nature() { const m = this.vessel.m; return m.source ? m.own : null; }
  /** the source it is of that element, and of nothing else */
  get source() { const m = this.vessel.m; return m.source ? this.world.exchange.sourceOf(m) : null; }
  /** what it is made of, or has become, and lives on (null: nothing in particular). A creature of snow lives on cold though it is no source of it */
  get own() { return this.vessel.m.own; }
  on(el) { return this.vessel.out[el] || 0; }
  get wet() { return this.vessel.conducts('volt') > 0; }
  /** fire and something green lie on it, or in it, together */
  get alight() { const o = this.vessel.out, i = this.vessel.in; return (o.fire > TRACE || i.fire > TRACE) && (o.flora > TRACE || i.flora > TRACE || o.quicken > TRACE); }
  get held() { return this.frozenT > 0 || this.stunT > 0; }
  // ── matter ──
  /** an element reaches it, whatever the way: a source let go of it, the world keeps giving it, something nearby spilt it, it stands in it or brushed past it → what it took */
  take(el, units, src) {
    if (!this.alive || !(units > 0)) return 0; const C = this.world.chain, by = C ? C.of(src, el) : null, go = () => {
      let got = this.vessel.take(el, units); if (el === this.own) { if (!got && this.hp < this.maxHp) got = units; if (got) { this.mend(this.pain.mend * got); if (by) this.laid[el] = by; } return got; }   // (its own: it is fed, whether there is room for it or not)
      if (!got || !this.alive) return got; if (by) this.laid[el] = by;
      if (el === 'frozen') this.freeze(got); const cost = this.pain.reach[el]; if (cost > 0) this.hurt(cost * got, { el });
      if (el === 'volt') stun(this, Math.min(0.3, 0.14 * got)); else if (el === 'steam') hinder(this, 0.65, 0.7); else if (el === 'flora') hinder(this, 0.8, 0.6); return got;
    };
    return by ? C.in(by, go) : go();
  }
  /** two elements met on it, or a pair wears on it. The table has done its work already; what that does to the world round it is the same as anywhere (aftermath) */
  onReact(rx, d) {
    let event = true; if (!d.beat && !d.inside) { if (rx === 'frozen') event = this.freeze(d.amount); else if (rx === 'shatter') this.thaw(); }
    this.world.aftermath.react(this, rx, d, event);
  }
  /** what a reaction that happened on it costs it itself */
  feel(rx, d) {
    const T = d.beat ? this.pain.wear : this.pain.meet, cost = T && T[rx]; if (cost > 0) this.hurt(cost * Math.min(2, d.amount || 1), { rx });
    if (rx === 'charged') stun(this, 0.22); else if (rx === 'shatter') stun(this, 0.4);
  }
  /** frost and water on it have left `amount` of freeze: it is stiff, for longer the more there is → false if it cannot be (it has only just thawed, or it is ice itself) */
  freeze(amount) {
    const F = this.pain.freeze; if (this.own === 'ice' || this.world.time < this.thawT) return false; const dur = Math.max(F.least, 2 * Math.sqrt(5 * amount + 4) - 4) * this.resist;
    if (dur > this.frozenT) { const was = this.frozenT > 0; this.frozenT = dur; if (!was && this.froze) this.froze(true); } this.resist = Math.max(F.floor, this.resist * F.wane); return true;
  }
  thaw() { if (!(this.frozenT > 0)) return; this.frozenT = 0; this.thawT = this.world.time + this.pain.freeze.grace; this.vessel.lift('frozen', 99); if (this.froze) this.froze(false); }
  // ── nature ──
  onTurn(t, v) {
    if (t.to !== 'nature') { if (this.becomes) this.becomes(t, v); return; }
    const was = this.nature, left = v.become(natured(this.matter, t.el, this.natures)); if (left.length) this.world.aftermath.shed(this, left); if (this.turned) this.turned(t.el, was);
  }
  onSpent(v) { const was = this.nature; if (was === null) { if (this.hollow) this.hollow(v); return; } v.become(this.matter); if (this.turned) this.turned(null, was); }
  // ── blows ──
  /** something strikes it, `force` hard (hit points, for something that is not brittle). A blow breaks whatever freeze it stands in, as stone does */
  strike(force, how = {}) {
    if (!this.alive || !(force > 0)) return 0; const k = (this.brittleT > 0 ? this.pain.brittle : 1) * (this.matter.def.hard ?? 1);
    if (this.frozenT > 0) this.onReact('shatter', { el: 'stone', with: 'frozen', amount: Math.max(0.4, this.vessel.lift('frozen', 99)), product: 'ice', inside: false, vessel: this.vessel });
    return this.hurt(force * k, how);
  }
  /** it loses `amount` of what keeps it going: the only place where that is done */
  hurt(amount, how = {}) { if (!this.alive || !(amount > 0)) return 0; const n = Math.min(amount, this.hp); this.hp -= n; if (this.hurting) this.hurting(n, how); if (!(this.hp > 1e-6)) this.end(how); return n; }
  /** a meal does the less good the more it has had already: after `pain.full` times what it could hold at first, it does none */
  mend(amount) { const n = Math.min(amount * Math.max(0, 1 - this.fed / (this.maxHp * (this.pain.full ?? Infinity))), this.maxHp - this.hp); if (!this.alive || !(n > 0)) return 0; this.hp += n; this.fed += n; if (this.mended) this.mended(n); return n; }
  end(how = {}) { if (!this.alive) return; this.alive = false; this.hp = 0; if (this.fell) this.fell(how); }
  /** time passes for what clings to it and what is in it, and for the states it is in */
  wear(dt) {
    this.vessel.update(dt); if (!this.alive) return;
    if (this.frozenT > 0) { this.frozenT -= dt; if (!(this.on('frozen') > TRACE) || !(this.frozenT > 0)) { this.frozenT = Math.max(this.frozenT, 1e-6); this.thaw(); } }
    if (this.brittleT > 0) this.brittleT -= dt; if (this.stunT > 0) this.stunT -= dt; if (this.dsT > 0 && (this.dsT -= dt) <= 0) this.dsK = 1;
    if (this.resist < 1) this.resist = Math.min(1, this.resist + dt * this.pain.freeze.mend);
  }
  /** what is worth keeping of what it has been through, once this is over: its nature and what lies inside it → {nature, kept: {el: units}} */
  get keeps() { const kept = {}, i = this.vessel.in, made = this.vessel.m.made; for (const el in i) if (i[el] > TRACE && !(made[el] > 0)) kept[el] = i[el]; return { nature: this.nature, kept }; }
}
carries(Living);
