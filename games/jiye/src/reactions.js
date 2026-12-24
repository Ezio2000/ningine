// Reactions → the world. What a reaction does to the world round the place it happened is said here, once: one row a reaction (WORLD), and the
// same row wherever the two elements met — on a creature, in the heart of a core, on a beam, on a ward, in the mire, on a patch of ground.
// Nothing here asks what kind of thing it happened on. A blast is a blast: it throws what is loose, knocks down whoever stands in it and breaks
// pieces off wards, whether fire found lightning on a creature's hide, in a puddle, or inside a 雷核.
//
// A meeting comes here from whatever it happened on (every vessel's host: `onReact(rx, d) → game.react(this, rx, d)`), and two things follow:
//   1. what it left that cannot stay there goes back into the world — always, whatever its size, and never more than there was of it (`leave`):
//      an element the thing cannot carry is spilt round it · what the wind lifted comes down wider · what stone bound is a crystal · green that
//      drank is a seed — and where that comes to nothing (too little of it, too many about) the two lie where they lay, as if they had not met.
//      Nothing is gone but what nobody was there to take.
//      (The same goes for a thing itself: when it is no more, all it held is spilt where it stood — `burst`)
//   2. if it was big enough to be an event (EVENT — however the element came: a shot, rain, a river, the patch next door), it is logged, shown and heard, the thing it
//      happened on is told what that means to itself (`host.feel`, optional: the living are hurt, held, jolted), and the reaction's row is run
//      (`happen`). A row acts on the world through what is already there — blows, shoves, the exchange — so what it throws about is elements
//      again, and may meet and react in its turn.
// Two reactions are no single meeting but a pair that lies together and wears (a charge in something wet, fire eating what is green): the vessel
// tells its host each beat of that (d.beat), wherever the two lie, and the beat comes here like a meeting — so a live puddle arcs as a drenched
// creature does, and a burning beam throws sparks as a burning hide does. A few more are what a carrier makes of what reached it (a seed set off,
// moving air taking something up): whoever notices says so with `game.event(host, rx, d)`, and from there it is the same road — the same log, the same row.
//
// What it asks of a host is where it is, and nothing about what it is: `pos` {x,y,z}, and optionally `reach` (how far it extends), `baseY` (its
// foot, if pos is its middle), `height` / `halfH` (how tall), `lift(el, units)` (so a row can take from it what it throws), `feel(rx, d)`.
import * as N from 'ningine';
import { expose } from '@ningine/gameplay';
import { Bolt } from './pieces.js';
import { BALANCE as B } from './balance.js';
const R = B.reactions;
const S = N.SPR, TAU = Math.PI * 2, _v = new N.THREE.Vector3();

/** a meeting that uses up less than this is no event: what it left still goes back into the world, but nothing is logged, shown, or done to what stands round */
export const EVENT = B.reactions.event;
/** what an element looks like, and strikes as, where it has no look of its own (something quickened is green with a charge in it; a freeze is ice) */
export const seen = (el) => (el === 'quicken' ? 'flora' : el === 'frozen' ? 'ice' : el);
const NOT_GROUND = { skip: (n) => n.terrain || n.ground }, ONLY_GROUND = { skip: (n) => !n.terrain };
/** what each reaction sounds like: [sound, pitch, volume] */
const SOUND = { vaporize: ['hiss'], melt: ['hiss', 1.4], condense: ['plip', 0.7, 0.6], frozen: ['freeze', 1.2], overload: ['boom'], superconduct: ['shatter', 1.3], charged: ['zap', 1.2], shatter: ['shatter'], swirl: ['gust'], crystal: ['coin', 0.8, 0.6], burning: ['ignite'], bloom: ['puff', 1.3], quicken: ['zap', 1.6], aggravate: ['zap', 1.4], spread: ['puff', 0.85], burgeon: ['boom', 0.8], hyperbloom: ['zap', 1.4] };

/** where something happened, read off whatever it happened on: its foot (x, y, z), how far it extends (r), its middle and its top */
function placeOf(h) { const P = h.pos, y = h.baseY ?? P.y, tall = h.height ?? (h.halfH ? h.halfH * 2 : 0.5); return { x: P.x, y, z: P.z, r: h.reach || 1, mid: y + tall * 0.6, top: y + tall, host: h }; }
/** everything alive within r of a place — but for the thing it happened on, unless `self` → fn(creature, dx, dz, distance) */
function around(g, at, r, fn, self = false) {
  for (const o of g.enemies) { if (o.dead || (o === at.host && !self)) continue; const dx = o.pos.x - at.x, dz = o.pos.z - at.z, dd = Math.hypot(dx, dz); if (dd < r && Math.abs(o.pos.y - at.y) < r + 2.2) fn(o, dx, dz, dd); }
}

/**
 * The one table. What each reaction does to what stands round the place it happened: (game, place, d) with d = {el, with, amount} of the meeting.
 * A reaction with no row does nothing more than what it left (steam, meltwater, a freeze, a seed, a crystal): that is in the world already.
 */
const WORLD = {
  // fire and lightning: a blast. It throws what is loose, knocks down whoever stands in it, and breaks pieces off wards, whatever they are made of
  overload(g, at) {
    const T = R.overload; g.blast(at.x, at.y, at.z, T.r, T.out, T.up);
    around(g, at, T.r, (o) => { o.stun(T.stun); o.crackWard(T.crack); }, true);
    g.area(at.x, at.y, at.z, T.r, 'fire', g.reactBase * T.dmg, { air: true, dry: true });
  },
  // lightning through frost: everything round is brittle for a while — whatever strikes rather than burns hits it far harder — and wards crack
  superconduct(g, at) {
    const T = R.superconduct; around(g, at, T.r, (o) => { o.superT = T.hold; o.crackWard(T.crack); }, true);
    g.area(at.x, at.y, at.z, T.dmgR, 'ice', g.reactBase * T.dmg, { air: true, dry: true });
  },
  // wind on anything that carries an element: what is loose round it is drawn in, those alive are struck with that element, and for a while take more of it.
  // (What the wind lifted comes down on them besides: leave)
  swirl(g, at, d) {
    const el = seen(d.with), T = R.swirl; if (!el) return; g.blast(at.x, at.mid, at.z, T.r, -T.pull, 0);
    around(g, at, T.r, (o, dx, dz) => { expose(o, el, g.time + T.hold); if (o !== at.host) o.damage(g.reactBase * T.dmg, el, { gauge: 0, dx, dz }); }, true);
  },
  // lightning into something quickened: the charge in it answers — a second bolt forks off to the nearest, and takes some of that charge with it
  aggravate(g, at, d) {
    const T = R.aggravate; let best = null, bd = T.r; around(g, at, T.r, (o, dx, dz, dd) => { if (dd < bd) { bd = dd; best = o; } }); if (!best) return;
    const lent = { el: 'volt', units: d.vessel.lift('volt', T.units) }; best.center(_v);
    g.ribbons.bolt([at.x, at.mid, at.z], [_v.x, _v.y, _v.z], { width: 0.24, color: 0xd8ff9a, life: 0.2, jag: 0.5, forks: 1 }); g.fx.hit('volt', _v.x, _v.y, _v.z, 0.8);
    best.damage(g.reactBase * T.dmg, 'volt', { gauge: 0, lent });
  },
  // green into something quickened: thorns burst out of it — some of the green that was there is on those beside it now
  spread(g, at, d) {
    const h = at.host, T = R.spread; around(g, at, T.r, (o) => { o.damage(g.reactBase * T.dmg, 'flora', { gauge: 0 }); o.hinder(T.slow[0], T.slow[1]); });
    g.exchange.spill(at.x, at.y + 0.5, at.z, T.r, 'flora', d.vessel.lift('flora', T.units), h, NOT_GROUND);
  },
  // a charge in something wet — a drenched creature, a live puddle, a soaked seat, the heart of a 雷核 the river got into: each beat of their wearing
  // (d.beat), it jumps to the wet round it. (No further where there is standing water: there the charge itself runs on, by conduction, and whoever it reaches beats too)
  charged(g, at) {
    const T = R.charged; let n = 0; around(g, at, T.r, (o) => { if (n >= T.most || !o.wet) return; n++; o.center(_v); g.ribbons.bolt([at.x, at.mid, at.z], [_v.x, _v.y, _v.z], { width: 0.16, color: 0xc8b0ff, life: 0.18, jag: 0.4, forks: 0 }); o.damage(g.reactBase * T.dmg, 'volt', { gauge: 0 }); });
  },
  // fire eating what is green — on a hide, in turf, in a beam, in a ward of leaves: each beat, the fire it has just made of the green (d.amount) flies
  // off it as sparks, and whatever they land on catches
  burning(g, at, d) { g.exchange.spill(at.x, at.y + 0.4, at.z, R.burning.r, 'fire', d.vessel.lift('fire', d.amount), at.host); },
  // a freeze is broken — by stone, or by a blow as heavy: the splinters cut everyone round it. (They are ice, and land on whatever stands there: leave)
  shatter(g, at) {
    g.fx.spikes(at.x, at.y, at.z, 1.6, 7, 0xeaffff, { h: 1.1, colorEnd: 0x8fe6ff, life: 0.6 });
    g.fx.p.emit({ pos: [at.x, at.y + 0.8, at.z], count: 14, frame: S.crystal, blend: 'alpha', life: [0.4, 0.7], speed: [5, 9], ringOut: 0.4, drag: 1.5, gravity: 6, size: [0.2, 0.4], color: 0xd8f6ff, spin: 9 });
    around(g, at, R.shatter.r, (o, dx, dz) => o.damage(g.reactBase * R.shatter.dmg, 'ice', { gauge: 0, dx, dz }));
  },
  // fire reaches a knot of green: it goes up — the fire stays where it burst, with what is left of the green to eat (what else it held is let go of as it is no more: burst)
  burgeon(g, at) {
    const h = at.host, T = R.burgeon; g.area(at.x, at.y, at.z, T.r, 'flora', g.reactBase * T.dmg, { src: h, air: true, dry: true }); g.blast(at.x, at.y, at.z, T.r, T.out, T.up);
    if (h.lift) g.exchange.spill(at.x, at.y, at.z, T.r, 'fire', h.lift('fire', 99), h, ONLY_GROUND);
  },
  // lightning quickens a knot of green: it flies at whoever is nearest the lamp, and carries most of what it is there
  hyperbloom(g, at) {
    const h = at.host, T = R.hyperbloom, t = g.pickTarget(at.x, at.z, T.reach, 'flora'); if (!t) return; const el = h.vessel ? h.vessel.wears : null;
    g.projectiles.push(new Bolt(g, new N.THREE.Vector3(at.x, at.y, at.z), t, { el: 'flora', dmg: g.reactBase * T.dmg, src: h, lent: el ? { el, units: h.lift(el, 99) } : null, color: 0xb8f060, hi: 0xe8ffb0, speed: T.speed, rx: 'hyperbloom' }));
  },
};

/**
 * Wind has lifted `amount` of an element off something: it comes down wider, and it is the same amount that comes down — half of it on whatever
 * stands round, the rest (and what of that half nobody took) on the ground beyond, downwind if there is a wind, to all sides if not.
 * (This is the whole of what wind does to an element: it fans a fire by moving it on, blows a cloud apart, sprays a puddle over a crowd, tears
 * the flame off a beam, strips half a ward and throws it at the next one.)
 */
function scatter(g, at, el, amount) {
  const st = g.stage, w = g.exchange.wind, wl = Math.hypot(w.x, w.z), a0 = wl > 0.15 ? Math.atan2(w.z, w.x) : g.rng.next() * TAU, step = at.r + 1.5, spots = [];
  const rest = amount * 0.5 + g.exchange.spill(at.x, at.y + 0.4, at.z, at.r + 2.6, el, amount * 0.5, at.host, NOT_GROUND);
  for (const da of wl > 0.15 ? [0, 0.7, -0.7] : [0, 2.09, -2.09]) { const px = at.x + Math.cos(a0 + da) * step, pz = at.z + Math.sin(a0 + da) * step, py = st.yAt(px, pz); if (py > -1e8 && Math.abs(py - at.y) <= 2.2) spots.push(px, py, pz); }
  const each = rest / (spots.length / 3); if (!spots.length || each < 0.15) return;
  for (let i = 0; i < spots.length; i += 3) g.ground.land(spots[i], spots[i + 1], spots[i + 2], Math.max(0.9, at.r * 0.8), el, each, { sure: true, one: true });
}
/** what a meeting left that does not stay where the two met: back into the world — that amount, and no more, and none of it lost on the way → false: nothing came of the meeting after all */
function leave(g, at, d) {
  const p = d.product; if (!p || p === 'blast' || !(d.amount > 0)) return true;               // (a blast is no matter: it is the reaction's row)
  if (p === 'scatter') { scatter(g, at, d.with, d.amount); return true; }                     // wind: it comes down wider
  if (p === 'seed' || p === 'crystal') {                                                      // green that drank: a seed, of that measure. Stone: a crystal, with that much in it
    if (p === 'seed' ? g.sprout(at.x, at.y, at.z, d.amount) : g.crystal(at.x, at.top, at.z, d.with, d.amount)) return true;
    for (const el in d.used) if (d.vessel.m.carries(el, d.inside)) d.vessel.back(el, d.used[el], d.inside); return false;   // it did not hold together: what went into it lies where it lay
  }
  g.exchange.spill(at.x, at.y + 0.5, at.z, at.r + 1.4, p, d.amount, at.host); return true;    // an element this thing cannot carry: for whatever stands round
}
/** a thing lets go of [el, units, …] where it stands, r wide: it falls to whatever is there */
export function shed(g, host, all, r = 0) { if (!all.length) return; const at = placeOf(host); for (let i = 0; i < all.length; i += 2) g.exchange.spill(at.x, at.y + 0.5, at.z, r || at.r + 1.4, all[i], all[i + 1], host); }
/** a thing is no more — broken, burnt, slain, taken back, worn out: everything it held, on it and in it, is let go of. (Whatever wears a coat over its hide lets go of both) */
export function burst(g, host, r = 0) { for (const v of [host.ward, host.vessel]) if (v) shed(g, host, v.drain(), r); }

/**
 * Two elements have met on `host` (its vessel says so). → what they left goes back into the world; and if that was an event, it happens.
 * event: false — the host says it was nothing to see (something that has only just thawed is not frozen again)
 */
export function react(g, host, rx, d, event = true) {
  if (leave(g, placeOf(host), d) && event && d.amount >= EVENT) happen(g, host, rx, d);
}
/** a reaction happens at `host`: it is logged, shown and heard, the host feels it, and the world round it gets that reaction's row */
export function happen(g, host, rx, d = {}) {
  const at = placeOf(host);
  g.log.as(undefined, g.log.reaction(rx, at.x, at.z), () => {
    g.fx.reaction(rx, at.x, at.y, at.z, seen(d.with)); const s = SOUND[rx]; if (s) g.soundAt(at, s[0], s[1], s[2]);
    if (host.feel) host.feel(rx, d);
    const row = WORLD[rx]; if (row) row(g, at, d);
    if (g.hooks.reaction) g.hooks.reaction(rx);
  });
}
