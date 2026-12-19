// Elemental auras and reactions — a gauge model: an applied element leaves an aura of "units" that decays; a second element consumes it by a
// reaction-specific ratio and something happens. Seven elements (fire, water, volt, ice, wind, stone, flora); wind and stone never linger, they only react.
//
// An Aura belongs to a host. The host is whatever can carry elements (an enemy, a hero, a barrel) and answers to this contract:
//   onReaction(type, data)   a reaction fired on it. type: vaporize | melt | overload | superconduct | charged | chargedTick | frozen | thaw | shatter |
//                            swirl | crystal | burning | burnTick | bloom | quicken | aggravate | spread. data: {src, el?, thaw?}
//   creditNow()              who is acting right now (kept per element in `aura.by`, so a lingering aura remembers who laid it on)
//   freezeBlocked()          true while it may not be frozen (just thawed)
//   freezeResist?            multiplier on how long a freeze holds (default 1)
export const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];
const TAX = 0.8;
const decayRate = (u) => (TAX * u) / (2.5 * u + 7);

export class Aura {
  constructor(host) {
    this.host = host; this.g = { fire: 0, water: 0, volt: 0, ice: 0, flora: 0, frozen: 0, quicken: 0 }; this.rate = { fire: 0, water: 0, volt: 0, ice: 0, flora: 0, frozen: 0, quicken: 0 };
    this.by = {};   // who laid each element on, for the battle log
    this.burning = false; this.burnT = 0; this.ecT = 0; this.superT = 0; this.innate = null; this.innateCd = 0; this.icd = {};
  }
  has(el) { return this.g[el] > 0; }
  get frozen() { return this.g.frozen > 0; }
  /** strongest visible aura elements, for markers */
  list(out) { out.length = 0; const g = this.g; if (this.superT > 0) out.push('superconduct'); if (g.frozen > 0) out.push('ice'); for (const e of ['fire', 'water', 'volt', 'ice', 'flora']) if (g[e] > 0 && !(e === 'ice' && g.frozen > 0)) out.push(e); if (g.quicken > 0) out.push('quicken'); return out; }
  _add(el, u) { const g = this.g, v = TAX * u; if (g[el] <= 0) this.rate[el] = decayRate(u); if (v > g[el]) { g[el] = v; this.by[el] = this.host.creditNow(); } }
  /** `amt` of what it carries of `el` has gone elsewhere (it was passed on to something it touched) */
  shed(el, amt) { if (amt > 0 && this.g[el] > 0) this._use(el, amt); }
  _use(el, amt) { const g = this.g; g[el] -= amt; if (g[el] <= 0.001) { g[el] = 0; if (el === this.innate) this.innateCd = 2.5; if (el === 'frozen') this.host.onReaction('thaw', {}); } }
  /**
   * Apply element `el` with gauge `u`. Returns damage multiplier (amplifying reactions) and fires host.onReaction(type, data).
   */
  apply(el, u = 1, src = null) {
    const g = this.g, h = this.host; let mult = 1;
    const fr = g.frozen > 0;
    switch (el) {
      case 'fire':
        // melt: the ice does not vanish, it runs — what is left of the target is wet
        if (fr) { mult = 2; this._use('frozen', 2 * u); g.ice = Math.max(0, g.ice - u); h.onReaction('melt', { src, thaw: true }); if (g.frozen <= 0 && g.ice <= 0) this._add('water', 0.8); }
        else if (g.ice > 0) { mult = 2; this._use('ice', 2 * u); h.onReaction('melt', { src }); if (g.ice <= 0) this._add('water', 0.6); }
        else if (g.water > 0) { mult = 1.5; this._use('water', 0.5 * u); h.onReaction('vaporize', { src }); }
        else if (g.volt > 0) { this._use('volt', u); h.onReaction('overload', { src }); }
        else if (g.flora > 0 || g.quicken > 0) { this._add('fire', u); if (!this.burning) { this.burning = true; this.burnT = 0; h.onReaction('burning', { src }); } }
        else this._add('fire', u);
        break;
      case 'water':
        if (g.fire > 0) { mult = 2; this._use('fire', 2 * u); this.burning = false; h.onReaction('vaporize', { src }); }
        else if (g.ice > 0) { this._freeze(Math.min(g.ice, TAX * u)); this._use('ice', TAX * u); h.onReaction('frozen', { src }); }
        else if (g.flora > 0 || g.quicken > 0) { this._use(g.flora > 0 ? 'flora' : 'quicken', 0.5 * u); h.onReaction('bloom', { src }); }
        else { this._add('water', u); if (g.volt > 0 && !this.ec) { this.ec = true; h.onReaction('charged', { src }); } }
        break;
      case 'volt':
        if (g.fire > 0) { this._use('fire', u); this.burning = false; h.onReaction('overload', { src }); }
        else if (fr || g.ice > 0) { if (g.ice > 0) this._use('ice', u); this.superT = 12; h.onReaction('superconduct', { src }); }
        else if (g.quicken > 0) { h.onReaction('aggravate', { src }); }
        else if (g.flora > 0) { const q = Math.min(g.flora, TAX * u); g.quicken = Math.max(g.quicken, q + 0.4); this.rate.quicken = g.quicken / (5 * q + 6); this._use('flora', q); h.onReaction('quicken', { src }); }
        else { this._add('volt', u); if (g.water > 0 && !this.ec) { this.ec = true; h.onReaction('charged', { src }); } }
        break;
      case 'ice':
        if (g.fire > 0) { mult = 1.5; this._use('fire', 0.5 * u); h.onReaction('melt', { src }); }
        else if (g.water > 0) { this._freeze(Math.min(g.water, TAX * u)); this._use('water', TAX * u); h.onReaction('frozen', { src }); }
        else if (g.volt > 0) { this._use('volt', u); this.superT = 12; h.onReaction('superconduct', { src }); }
        else this._add('ice', u);
        break;
      case 'wind':
        for (const e of ['fire', 'water', 'volt', 'ice']) { const have = e === 'ice' ? g.ice > 0 || fr : g[e] > 0; if (have) { if (g[e] > 0) this._use(e, 0.5 * u); h.onReaction('swirl', { el: e, src }); break; } }
        break;
      case 'stone':
        if (fr) { this._use('frozen', 99); h.onReaction('shatter', { src }); }
        else for (const e of ['fire', 'water', 'volt', 'ice']) if (g[e] > 0) { this._use(e, 0.5 * u); h.onReaction('crystal', { el: e, src }); break; }
        break;
      case 'flora':
        if (g.fire > 0) { this._add('flora', u); if (!this.burning) { this.burning = true; this.burnT = 0; h.onReaction('burning', { src }); } }
        else if (g.water > 0) { this._use('water', 2 * u); h.onReaction('bloom', { src }); }
        else if (g.quicken > 0) { h.onReaction('spread', { src }); }
        else if (g.volt > 0) { const q = Math.min(g.volt, TAX * u); g.quicken = Math.max(g.quicken, q + 0.4); this.rate.quicken = g.quicken / (5 * q + 6); this._use('volt', q); h.onReaction('quicken', { src }); }
        else this._add('flora', u);
        break;
    }
    return mult;
  }
  _freeze(amt) { const g = this.g, f = 2 * amt, hh = this.host; if (hh.freezeBlocked()) return;   // just thawed: it cannot be frozen again straight away
    if (f > g.frozen) { g.frozen = f; this.by.frozen = hh.creditNow(); const dur = Math.max(1.2, 2 * Math.sqrt(5 * f + 4) - 4) * (this.host.freezeResist ?? 1); this.rate.frozen = f / dur; } }
  /** kinetic hit on a frozen target */
  shatter() { if (this.g.frozen > 0) { this._use('frozen', 99); this.host.onReaction('shatter', {}); return true; } return false; }
  update(dt) {
    const g = this.g, r = this.rate, h = this.host;
    for (const e in g) if (g[e] > 0) { if (e === this.innate) continue; g[e] -= r[e] * dt; if (g[e] <= 0) { g[e] = 0; if (e === 'frozen') h.onReaction('thaw', {}); } }
    if (this.innate) { if (this.innateCd > 0) this.innateCd -= dt; else if (g[this.innate] < 1) { g[this.innate] = Math.min(1, g[this.innate] + dt * 0.8); this.rate[this.innate] = 0; } }
    if (this.superT > 0) this.superT -= dt;
    if (!(g.water > 0 && g.volt > 0)) this.ec = false;
    if (g.water > 0 && g.volt > 0) { this.ecT -= dt; if (this.ecT <= 0) { this.ecT = 1; this._use('water', 0.4); this._use('volt', 0.4); h.onReaction('chargedTick', {}); } } else this.ecT = Math.min(this.ecT, 0.35);
    if (this.burning) { if (g.fire > 0 && (g.flora > 0 || g.quicken > 0)) { this.burnT -= dt; if (this.burnT <= 0) { this.burnT = 0.5; this._use(g.flora > 0 ? 'flora' : 'quicken', 0.1); if (g.fire < 0.5) g.fire = 0.5; h.onReaction('burnTick', {}); } } else this.burning = false; }
  }
  clear() { for (const e in this.g) this.g[e] = 0; this.burning = false; }
}
