// Waves — who comes, and when. A battle is a list of waves; a wave is a list of groups {n: how many, gap: seconds between them, delay: before the first, sp: which entrance, …
// whatever else the game reads off a group}; a wave is over when everyone in it has come and none is left. The framework keeps the clock and the queue: who a group is,
// and what "left" means, are the game's.
export class Waves {
  /** waves: the list. lead: seconds before the first of a wave comes */
  constructor(waves, { lead = 0.6 } = {}) { this.waves = waves; this.lead = lead; this.i = -1; this.t = 0; this.queue = []; }
  get count() { return this.waves.length; }
  get last() { return this.i >= this.waves.length - 1; }
  /** everyone of the current wave has come */
  get spent() { return !this.queue.length; }
  /** the next wave begins: its groups are queued, each member at its own time → its index */
  begin() {
    this.i++; this.t = 0; this.queue.length = 0;
    for (const g of this.waves[this.i]) for (let k = 0; k < g.n; k++) this.queue.push({ t: (g.delay || 0) + k * g.gap + this.lead, g });
    this.queue.sort((a, b) => a.t - b.t); return this.i;
  }
  /** the clock moves on: spawn(group) is called for each member now due, in order */
  step(dt, spawn) { this.t += dt; while (this.queue.length && this.queue[0].t <= this.t) spawn(this.queue.shift().g); }
  /** does wave `i` use entrance `sp` (of `n` entrances: a group's `sp` wraps round)? */
  uses(i, sp, n) { const w = this.waves[i]; return !!w && w.some((g) => (g.sp || 0) % n === sp); }
}
