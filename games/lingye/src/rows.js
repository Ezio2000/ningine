// What each reaction does to whatever stands round the place it happened: one table, one row a reaction. It does not ask what it happened on, nor who stands there, nor whose they are. A row strikes,
// throws, and leaves things frail; it makes no element. What flies is what the two left when they met, and that is put back into the world by the framework (evolve/aftermath) before this is asked.
import { BALANCE as B } from './balance.js';

export const rowsOf = (W) => {
  const R = B.rows, hit = (at, r, force, o = {}) => W.strike(at.x, at.mid, at.z, r + at.r * 0.5, force, { by: at.host, ...o }), throw_ = (at, r, out, up) => W.push(at.x, at.y, at.z, r + at.r * 0.5, out, up), amount = (d) => 0.7 + 0.3 * Math.min(3, d.amount || 1);
  return {
    overload(at, d) { const o = R.overload, k = amount(d); hit(at, o.r, o.force * k); throw_(at, o.r, o.out * k, o.up * k); },
    // the charge jumps on to whoever is wet, and is gone from here
    charged(at) { const o = R.charged, h = at.host; let n = 0; W.round(at.x, at.mid, at.z, o.r, (b) => { if (b === h || n >= o.most || !(b.conducts('volt') > 0)) return; const u = h.lift ? h.lift('volt', o.volt) : 0; if (u > 0) { const got = b.take('volt', u, h, 'contact', h); if (got < u && h.back) h.back('volt', u - got); } n++; W.tell('arc', { from: [at.x, at.mid, at.z], to: [b.pos.x, b.mid, b.pos.z] }); }); },
    superconduct(at) { const o = R.superconduct; W.round(at.x, at.mid, at.z, o.r, (b) => { b.brittleT = Math.max(b.brittleT, o.frail); W.tell('frail', { a: b }); }); },
    swirl(at) { const o = R.swirl; throw_(at, o.r, o.draw, o.up); },
    shatter(at) { const o = R.shatter; hit(at, o.r, o.force, { but: at.host }); },
    aggravate(at, d) { const o = R.aggravate; hit(at, o.r, o.force * amount(d)); W.tell('bolt', { to: [at.x, at.y, at.z], small: true }); },
    spread(at, d) { const o = R.spread; hit(at, o.r, o.force * amount(d)); },
    burgeon(at, d) { const o = R.burgeon; hit(at, o.r, o.force * amount(d)); throw_(at, o.r, o.out, o.up); },
    burst(at, d) { const o = R.bloom; hit(at, o.r, o.force * amount(d)); },
  };
};
