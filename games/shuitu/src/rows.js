// What each reaction does to the world round the place it happened: one row a reaction, and the same row wherever the two elements met — on a hide, in the heart of a keg, in a puddle.
// `around` is everybody and everything there that can be hurt or thrown: nobody is left out for whose they are, nor for having started it. A reaction with no row does no more than what it
// left (steam, meltwater, a freeze, a seed, a crystal): that is in the world already. The road here is the framework's (evolve/aftermath.js).
import { hinder, stun } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';
const R = B.reactions;
/** what an element is seen as, where it has no look of its own */
export const seen = (el) => (el === 'quicken' ? 'flora' : el === 'frozen' ? 'ice' : el);

export const rows = (w) => ({
  // fire and lightning: a blast. It throws whatever is loose, and whoever stands in it is hurt
  overload(at, d) { const T = R.overload, k = d.powder ? 1.35 : 1; w.blast(at.x, at.y, at.z, T.r * k, T.out * k, T.up * k); w.around(at, T.r * k, (o, q) => { stun(o, T.stun); o.strike(T.dmg * k * (1 - 0.5 * q), { rx: 'overload' }); }); },
  // lightning through frost: everybody round is brittle for a while, and a blow lands the harder
  superconduct(at) { const T = R.superconduct; w.around(at, T.r, (o) => { o.brittleT = T.hold; }); },
  // wind on anything that carries an element: what is loose is drawn in — to where it comes down
  swirl(at) { const T = R.swirl; w.blast(at.x, at.mid, at.z, T.r, -T.pull, 0.4); },
  // lightning into something quickened: a second bolt forks off to the nearest, with some of that charge
  aggravate(at, d) { const T = R.aggravate; let best = null, bd = 2; w.around(at, T.r, (o, q) => { if (o !== at.host && q < bd) { bd = q; best = o; } }); if (!best) return; w.show.arc(at, best); best.hurt(T.dmg, { rx: 'aggravate' }); const n = d.vessel ? d.vessel.lift('volt', T.units) : 0; if (n > 0 && best.take) best.take('volt', n, at.host); },
  // green into something quickened: thorns
  spread(at) { const T = R.spread; w.around(at, T.r, (o) => { if (o === at.host) return; o.strike(T.dmg, { rx: 'spread' }); hinder(o, T.slow[0], T.slow[1]); }); },
  // a charge in something wet: with each beat it jumps to the wet round it
  charged(at) { const T = R.charged; let n = 0; w.around(at, T.r, (o) => { if (n >= T.most || o === at.host || !o.conducts || !(o.conducts('volt') > 0)) return; n++; w.show.arc(at, o); o.hurt(T.dmg, { rx: 'charged' }); }); },
  // fire eating what is green: with each beat what it has made of the green flies off as sparks
  burning(at, d) { if (d.vessel) w.exchange.spill(at.x, at.y + 0.4, at.z, at.r + R.burning.r - 1, 'fire', d.vessel.lift('fire', d.amount) || d.vessel.draw('fire', d.amount * 0.5), at.host); },
  // a freeze is broken: the splinters cut everybody round it. (They are ice, and land there: leave)
  shatter(at) { const T = R.shatter; w.around(at, T.r, (o) => { if (o !== at.host) o.strike(T.dmg, { rx: 'shatter' }); }); },
  // fire reaches a knot of green: it goes up
  burgeon(at) { const T = R.burgeon; w.blast(at.x, at.y, at.z, T.r, T.out, T.up); w.around(at, T.r, (o, q) => o.strike(T.dmg * (1 - 0.4 * q), { rx: 'burgeon' })); },
  // lightning quickens a knot of green: it flies at whoever is nearest
  hyperbloom(at) { w.fling(at, R.hyperbloom); },
});
