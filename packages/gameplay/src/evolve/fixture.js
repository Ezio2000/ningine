// Fixture — something a world sets down: a keg, a brazier, a charged bough, a standing current, a singing crystal, a pool, a gate. It is a thing of matter like
// everything else: it stands in the exchange and it is a vessel, so an element that reaches it — from a source, the ground beside it, something burning that brushed
// past — goes onto it and into it, and meets what is there, by the one table; what that leaves, and what it does to everything round it, is as it is anywhere.
// What a fixture is made of is a material, and its state is never anything but what it holds: charged when there is a charge in it, lit while there is fire in it,
// a dud once that has been put out. So no fixture says what an element does to it, and none keeps a clock for it.
// All that is left to a kind of fixture is what it does with what it holds, and how it looks — and that is the game's to write.
import { Vessel, carries } from './vessel.js';

export class Fixture {
  /**
   * world: where it stands — {exchange, fixtures: the list it joins, groundAt(x, z): the height there, react(host, rx, d): what a meeting on it does to the world,
   * creatures: who walks there ({dead, spawnT, pos})}.
   * o: {env: its name; mat: what it is made of; x, z; y?: its foot; h?: its middle above that; reach?: how far it extends; mark?, touch?: where a finger finds it
   * above its foot, and from how many pixels off} — and whatever else it keeps.
   * A kind of fixture may add: tick(dt) · act(): it is tapped · struck(jn): it is knocked hard · rest(): the fight is over · wells(): does it just now bring forth its element?
   */
  constructor(world, o) {
    this.reach = 1; this.mark = 1; this.touch = 46; this.gone = false; Object.assign(this, o); this.world = world; this.y = o.y ?? world.groundAt(o.x, o.z); this.pos = { x: o.x, y: this.y + (o.h ?? 0), z: o.z };
    this.id = o.env + world.fixtures.length; this.vessel = new Vessel(this, o.mat); world.fixtures.push(this); world.exchange.add(this);
  }
  get baseY() { return this.y; }
  /** the source it is, if its matter is one: of its own element, and of nothing else */
  get source() { const m = this.vessel.m; return m.source ? this.world.exchange.sourceOf(m) : null; }
  take(el, units) { return this.gone ? 0 : this.vessel.take(el, units); }
  onReact(rx, d) { this.world.react(this, rx, d); }
  update(dt) { this.vessel.update(dt); if (this.tick) this.tick(dt); }
  /** (a source) it keeps giving of its element to whatever stands at it, as a river does to whatever stands in it: a unit every so many seconds, for as long as it has any to speak of */
  pours(every) {
    const el = this.vessel.m.own, ex = this.world.exchange;
    this.source.supply({ el, units: 1, every, by: this, reach: (n) => (n !== this && !n.everywhere && this.vessel.on(el) > 0.3 && (!this.gives || this.gives(n)) && ex.gap(n, this) <= 0 ? 1 : 0) }); return this;
  }
  /** how many creatures stand within r of it */
  crowd(r) { let n = 0; for (const e of this.world.creatures) if (!e.dead && e.spawnT > 0.5 && Math.hypot(e.pos.x - this.x, e.pos.z - this.z) < r) n++; return n; }
  /** asked each frame it is ready, with how many are in its way: does it let go by itself? At once on a crowd, after a moment on a straggler — a tap only hurries it */
  tempted(n, dt) { this.wait = n ? (this.wait || 0) + dt : 0; if (n < 3 && !(this.wait > 1.5)) return false; this.wait = 0; return true; }
}
carries(Fixture);
