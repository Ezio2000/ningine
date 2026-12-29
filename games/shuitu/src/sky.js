// Sky — the weather of a land. All of it is sources of the exchange, declared by name: rain falls on whoever stands in it, the cold on whoever is not near something warm, a bolt on whatever
// stands highest. It belongs to nobody. After a while it turns (`wild`: 0, then rising to 1 and past it), and then it is worse for everyone: that is what ends a fight nobody can end.
import { BALANCE as B } from './balance.js';
const S = B.sky, mix = ([a, b], k) => a + (b - a) * Math.min(1, k), TAU = Math.PI * 2;

export class Sky {
  /** has: {rain, bolt, cold, ember, gust: true — it is so from the start — or 'wild': only once the weather has turned; seasons: true} */
  constructor(w, has = {}) {
    this.w = w; this.has = has; this.wild = 0; this.t = {}; this.wind = { x: 0, z: 0, k: 0, t: 0 }; this.level = 0; this.to = 0; this.season = null; const src = (this.src = w.exchange.source('sky', ['water', 'volt', 'ice', 'fire']));
    if (has.rain) src.supply({ el: 'water', units: 1, every: S.rain.every, reach: (n) => (this.is('rain') && !n.everywhere ? mix(S.rain.units, this.wild) : 0) });
    if (has.cold || has.seasons) src.supply({ el: 'ice', units: 1, every: S.cold.every, reach: (n) => (this.is('cold') && !n.everywhere && !this.warm(n) ? mix(S.cold.units, this.wild) : 0) });
  }
  is(k) { const h = this.has[k]; if (this.season) { if (k === 'cold') return this.season === 'ice'; if (k === 'ember') return this.season === 'fire'; } return h === true || (h === 'wild' && this.wild > 0); }
  /** is there something burning by it (or in it)? */
  warm(n) { const R = S.cold.warm, P = n.pos; if (hot(n)) return true; for (const o of this.w.exchange.nodes) { if (o === n || o._out || o.everywhere || !hot(o)) continue; const q = o.pos, dx = q.x - P.x, dz = q.z - P.z; if (dx * dx + dz * dz < R * R) return true; } return false; }
  /** every so many seconds (sooner, the wilder it is): is it time for `k`? */
  due(k, every, dt) { if (!this.is(k)) return false; this.t[k] = (this.t[k] ?? mix(every, this.wild) * (0.5 + 0.5 * this.w.rng.next())) - dt; if (this.t[k] > 0) return false; this.t[k] = mix(every, this.wild) * (0.8 + 0.4 * this.w.rng.next()); return true; }
  spot() { const w = this.w, R = B.field.size / 2 - 1; return [(w.rng.next() * 2 - 1) * R, (w.rng.next() * 2 - 1) * R]; }
  step(dt) {
    const w = this.w, over = w.time - B.field.wild; this.wild = over > 0 ? Math.max(0.05, over / B.field.wilder) : 0; const say = (what, x, z, fn) => w.chain.in(w.chain.note(what, { pos: { x, y: 0, z }, sky: true }), fn);
    if (this.is('rain')) { this.drip = (this.drip ?? 0) - dt; if (this.drip <= 0) { this.drip = mix(S.rain.drop, this.wild); const [x, z] = this.spot(); say('rain', x, z, () => w.soil.land(x, null, z, 0.8, 'water', this.src.make('water', 1.1), { src: this.src })); } }
    if (this.due('bolt', S.bolt.every, dt)) { const t = this.highest(); if (t) { const P = t.pos; say('bolt', P.x, P.z, () => { const y = t.foot ?? P.y; w.show.bolt(P.x, P.y + (t.height || 1) * 0.6, P.z, y); w.release(this.src, P.x, P.y, P.z, S.bolt.r, 'volt', S.bolt.units); w.blow(P.x, P.y, P.z, 1.2, S.bolt.force * (1 + this.wild)); }); } }
    if (this.due('ember', S.ember.every, dt)) { const [x, z] = this.spot(), y = w.stage.yAt(x, z); if (y > -1e8) w.lob(null, { el: 'fire', units: S.ember.units * (1 + this.wild * 0.5), from: this.src }, { pos: { x, y, z }, radius: 0, went: 0, yaw: 0 }, { r: S.ember.r, high: 9 }, { x: x + (w.rng.next() - 0.5) * 8, y: y + 9, z: z + (w.rng.next() - 0.5) * 8 }); }
    const g = this.wind; if (this.due('gust', S.gust.every, dt)) { const a = w.land.blows ?? w.rng.next() * TAU, b = a + (w.rng.next() - 0.5) * 0.7; g.x = Math.sin(b); g.z = Math.cos(b); g.t = mix(S.gust.lasts, this.wild); w.show.gust(g); }
    if (g.t > 0) { g.t -= dt; g.k = Math.min(1, g.k + dt * 2.5); this.push = (this.push ?? 0) - dt; if (this.push <= 0) { this.push = 0.25; const out = mix(S.gust.out, this.wild) * g.k; w.loose(0, 0, 0, 99, (t) => w.shove(t, g.x * out * 0.45, t.fly > 0 ? 0 : 0.2, g.z * out * 0.45)); } } else g.k = Math.max(0, g.k - dt * 1.5);
    w.exchange.wind.x = g.x * g.k; w.exchange.wind.z = g.z * g.k;
    if (this.level !== this.to) { const d = this.to - this.level, s = Math.min(Math.abs(d), 0.35 * dt); this.level += Math.sign(d) * s; w.stage.setLiquidOffset(0, this.level); this.shift = (this.shift || 0) + s; if (this.shift > 0.08 || this.level === this.to) { this.shift = 0; w.footing++; } }
  }
  /** whatever stands highest: a bolt looks for that, and is not very particular about it */
  highest() { const w = this.w; let best = null, by = -1e9; const see = (t, top) => { const y = top + w.rng.next() * 1.6; if (y > by) { by = y; best = t; } }; for (const o of w.beings) if (o.alive) see(o, o.pos.y + o.height); for (const f of w.things) if (!f.gone) see(f, (f.foot ?? f.pos.y) + (f.tall || 1)); return best; }
  /** the water stands `d` higher (as far as `most` over where it began) */
  rise(d, most) { if (this.w.stage.waters.length) this.to = Math.min(most, this.to + d); }
  /** the season turns → the element of the new one */
  turn() { this.season = this.season === 'fire' ? 'ice' : 'fire'; this.t.ember = 0.4; this.w.show.season(this.season); return this.season; }
}
const hot = (n) => { const v = n.vessel; return !!v && ((v.out.fire || 0) > 0.3 || (v.in.fire || 0) > 0.3); };
