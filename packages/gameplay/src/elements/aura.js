// Combat status and attribution only. Auras read the host vessel's surface.
// They have no second gauge, application path, reaction table or regeneration.
export class Aura {
  constructor(host) {
    this.host = host; this.by = {};
    this.freezeT = this.superT = this.burnT = this.ecT = 0;
    this.wasFrozen = false; this.thawT = 0; this.freezeScale = host.vessel.m.freezeScale;
  }
  get g() { return this.host.vessel.out; }
  get frozen() { return this.freezeT > 0 && this.g.ice > 0; }
  get burning() { return this.burnT > 0 && this.g.fire > 0; }
  get quickened() { return this.g.volt > 0 && this.g.flora > 0; }
  get charged() { return this.g.volt > 0 && this.g.water > 0; }
  list(out) {
    out.length = 0;
    if (this.superT > 0) out.push('superconduct');
    for (const el in this.g) if (this.g[el] > 0) out.push(el);
    if (this.quickened) out.push('quicken');
    return out;
  }
  react(rx, d) {
    const h = this.host;
    if (rx === 'frozen' && this.thawT <= 0) {
      this.freezeT = Math.max(this.freezeT, Math.max(1.2, 2 * Math.sqrt(5 * d.amount + 4) - 4) * this.freezeScale);
      this.wasFrozen = true; this.by.frozen = h.creditNow();
    }
    if (rx === 'burning') { this.burnT = 3; this.tick = 0; }
    if (rx === 'superconduct') this.superT = 12;
    if (rx === 'quicken' && this.quickened && this.quickenT > 0) rx = d.el === 'volt' ? 'aggravate' : 'spread';
    if (rx === 'quicken') this.quickenT = 6;
    if (rx === 'frozen') this.freezeScale = Math.max(0.2, this.freezeScale * 0.62);
    h.onReaction(rx, d);
  }
  shatter() {
    if (!this.frozen) return;
    this.freezeT = 0;
    this.host.onReaction('shatter', { cargo: this.host.vessel.withdraw('ice', Infinity) });
  }
  update(dt) {
    const h = this.host;
    this.freezeT -= dt; this.thawT -= dt;
    this.freezeScale = Math.min(h.vessel.m.freezeScale, this.freezeScale + dt * 0.04);
    if (this.wasFrozen && !this.frozen) { this.wasFrozen = false; this.freezeT = 0; this.thawT = 3; }
    if (this.superT > 0) this.superT -= dt;
    if (this.quickenT > 0) this.quickenT -= dt;
    if (!this.quickened) this.quickenT = 0;
    if (this.charged && (this.ecT -= dt) <= 0) { this.ecT = 1; h.onReaction('chargedTick', {}); }
    if (!this.burning) this.burnT = 0;
    else {
      this.burnT -= dt;
      if ((this.tick -= dt) <= 0) { this.tick = 0.5; h.onReaction('burnTick', {}); }
    }
  }
}
