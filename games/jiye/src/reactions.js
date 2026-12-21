// Reactions → the world. What a reaction does to the world round the place it happened is said here, once: one row a reaction (WORLD), and the
// same row wherever the two elements met — on a creature, in the heart of a core, on a beam, on a ward, in the mire, on a patch of ground.
// Nothing here asks what kind of thing it happened on. A blast is a blast: it throws what is loose, knocks down whoever stands in it and breaks
// pieces off wards, whether fire found lightning on a creature's hide, in a puddle, or inside a 雷核.
//
// A meeting comes here from whatever it happened on (every vessel's host: `onReact(rx, d) → game.react(this, rx, d)`), and two things follow:
//   1. what it left that cannot stay there goes back into the world — always, whatever its size, and never more than there was of it (`leave`):
//      an element the thing cannot carry is spilt round it · what the wind lifted comes down wider · what stone bound is a crystal · green that
//      drank is a seed
//   2. if it was big enough to be an event (EVENT, and not the quiet work of weather: game.hush), it is logged, shown and heard, the thing it
//      happened on is told what that means to itself (`host.feel`, optional: the living are hurt, held, jolted), and the reaction's row is run
//      (`happen`). A row acts on the world through what is already there — blows, shoves, the exchange — so what it throws about is elements
//      again, and may meet and react in its turn.
// A few reactions are not meetings but what a pair lying together comes to (a charge ticking in something wet, fire eating green on a hide), or
// what a carrier makes of what reached it (a seed set off, moving air taking something up): whoever notices says so with `game.event(host, rx, d)`,
// and from there it is the same road — the same log, the same row.
//
// What it asks of a host is where it is, and nothing about what it is: `pos` {x,y,z}, and optionally `reach` (how far it extends), `baseY` (its
// foot, if pos is its middle), `height` / `halfH` (how tall), `lift(el, units)` (so a row can take from it what it throws), `feel(rx, d)`.
import * as N from 'ningine';
import { expose } from '@ningine/gameplay';
import { Seed, Bolt } from './pieces.js';
const S = N.SPR, TAU = Math.PI * 2, _v = new N.THREE.Vector3();

/** a meeting that uses up less than this is no event: what it left still goes back into the world, but nothing is logged, shown, or done to what stands round */
export const EVENT = 0.3;
/** how many bloom seeds may lie about at once */
const SEEDS = 14;
/** what an element looks like, and strikes as, where it has no look of its own (something quickened is green with a charge in it; a freeze is ice) */
export const seen = (el) => (el === 'quicken' ? 'flora' : el === 'frozen' ? 'ice' : el);
const NOT_GROUND = { skip: (n) => n.terrain || n.ground }, ONLY_GROUND = { skip: (n) => !n.terrain };
/** what each reaction sounds like: [sound, pitch, volume] */
const SOUND = { vaporize: ['hiss'], melt: ['hiss', 1.4], condense: ['plip', 0.7, 0.6], frozen: ['freeze', 1.2], overload: ['boom'], superconduct: ['shatter', 1.3], charged: ['zap'], chargedTick: ['zap', 1.2], shatter: ['shatter'], swirl: ['gust'], crystal: ['coin', 0.8, 0.6], burning: ['ignite'], bloom: ['puff', 1.3], quicken: ['zap', 1.6], aggravate: ['zap', 1.4], burgeon: ['boom', 0.8], hyperbloom: ['zap', 1.4] };
/** reactions the 岩嶂 does not answer: the ones that only keep ticking, and the ones that leave nothing lying */
const UNANSWERED = { chargedTick: 1, burnTick: 1, crystal: 1, shatter: 1 };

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
    g.stage.physics.explode(at.x, at.y - 0.3, at.z, 4.2, 5.5, 0.7);
    around(g, at, 3.2, (o, dx, dz, dd) => { o.knock((dx / (dd || 1)) * 6 || g.rng.range(-3, 3), 5.5, (dz / (dd || 1)) * 6 || g.rng.range(-3, 3)); o.stun(0.5); o.crackWard(2.5); }, true);
    g.area(at.x, at.y, at.z, 3.2, 'fire', g.reactBase * 1.9, { air: true, dry: true });
  },
  // lightning through frost: everything round is brittle for a while — whatever strikes rather than burns hits it far harder — and wards crack
  superconduct(g, at) {
    around(g, at, 3.6, (o) => { o.superT = 12; o.crackWard(1); }, true);
    g.area(at.x, at.y, at.z, 3.4, 'ice', g.reactBase * 0.7, { air: true, dry: true });
  },
  // wind on anything that carries an element: those round are pulled in, struck with it, and for a while take more of it. (What the wind lifted comes down on them besides: leave)
  swirl(g, at, d) {
    const el = seen(d.with); if (!el) return;
    around(g, at, 3.8, (o, dx, dz, dd) => { expose(o, el, g.time + 6); if (o === at.host) return; o.damage(g.reactBase * 0.7, el, { gauge: 0, dx, dz }); o.knock((-dx / (dd || 1)) * 2.5, 0, (-dz / (dd || 1)) * 2.5); }, true);
  },
  // lightning into something quickened: the charge in it answers — a second bolt forks off to the nearest, and takes some of that charge with it
  aggravate(g, at) {
    let best = null, bd = 6; around(g, at, 6, (o, dx, dz, dd) => { if (dd < bd) { bd = dd; best = o; } }); if (!best) return;
    const h = at.host, lent = { el: 'volt', units: h.lift ? h.lift('volt', 0.5) : 0 }; best.center(_v);
    g.ribbons.bolt([at.x, at.mid, at.z], [_v.x, _v.y, _v.z], { width: 0.24, color: 0xd8ff9a, life: 0.2, jag: 0.5, forks: 1 }); g.fx.hit('volt', _v.x, _v.y, _v.z, 0.8);
    best.damage(g.reactBase * 0.9, 'volt', { gauge: 0, lent });
  },
  // green into something quickened: thorns burst out of it — some of the green that was there is on those beside it now
  spread(g, at) {
    const h = at.host; around(g, at, 2.6, (o) => { o.damage(g.reactBase * 0.7, 'flora', { gauge: 0 }); o.hinder(0.6, 1); });
    g.exchange.spill(at.x, at.y + 0.5, at.z, 2.6, 'flora', h.lift ? h.lift('flora', 0.5) : 0, h, NOT_GROUND);
  },
  // a charge in something wet: it jumps to the wet round it — to more of them, and further, where there is standing water to carry it
  chargedTick(g, at) {
    const wet = g.ground.at(at.x, at.z, at.y), pool = (wet && wet.v.on('water') > 0) || !!g.stage.liquidAt(at.x, at.z, at.y), cap = pool ? 5 : 2; let n = 0;
    around(g, at, pool ? 6.5 : 4.2, (o) => { if (n >= cap || !o.wet) return; n++; o.center(_v); g.ribbons.bolt([at.x, at.mid, at.z], [_v.x, _v.y, _v.z], { width: 0.16, color: 0xc8b0ff, life: 0.18, jag: 0.4, forks: 0 }); o.damage(g.reactBase * 0.3, 'volt', { gauge: 0 }); });
  },
  // fire eating what is green: the sparks that fly off are that fire (d.amount of it), and whatever they land on catches
  burnTick(g, at, d) { g.exchange.spill(at.x, at.y + 0.4, at.z, 2.4, 'fire', d.amount || 0, at.host); },
  // a freeze bursts under a blow: the splinters cut everyone round it
  shatter(g, at) {
    g.fx.spikes(at.x, at.y, at.z, 1.6, 7, 0xeaffff, { h: 1.1, colorEnd: 0x8fe6ff, life: 0.6 });
    g.fx.p.emit({ pos: [at.x, at.y + 0.8, at.z], count: 14, frame: S.crystal, blend: 'alpha', life: [0.4, 0.7], speed: [5, 9], ringOut: 0.4, drag: 1.5, gravity: 6, size: [0.2, 0.4], color: 0xd8f6ff, spin: 9 });
    around(g, at, 3, (o, dx, dz) => o.damage(g.reactBase * 0.8, 'ice', { gauge: 0, dx, dz }));
  },
  // fire reaches a knot of green: it goes up, and throws what it held — the fire stays where it burst, with what is left of the green to eat
  burgeon(g, at) {
    const h = at.host; g.area(at.x, at.y, at.z, 3.6, 'flora', g.reactBase * 3, { src: h, air: true, dry: true }); g.stage.physics.explode(at.x, at.y - 0.3, at.z, 4.5, 6, 0.8);
    around(g, at, 3.6, (o, dx, dz, dd) => o.knock((dx / (dd || 1)) * 6, 5, (dz / (dd || 1)) * 6), true);
    if (h.lift) { g.exchange.spill(at.x, at.y, at.z, 3.6, 'fire', h.lift('fire', 99), h, ONLY_GROUND); g.exchange.spill(at.x, at.y, at.z, 3.6, 'flora', h.lift('flora', 99), h); }
  },
  // lightning reaches a knot of green: it flies at whoever is nearest the lamp, and carries its green there
  hyperbloom(g, at) {
    const h = at.host, t = g.pickTarget(at.x, at.z, 14, 'flora'); if (!t) return;
    g.projectiles.push(new Bolt(g, new N.THREE.Vector3(at.x, at.y, at.z), t, { el: 'flora', dmg: g.reactBase * 3.4, src: h, lent: { el: 'flora', units: h.lift ? h.lift('flora', 99) : 0 }, color: 0xb8f060, hi: 0xe8ffb0, speed: 17, rx: 'hyperbloom' }));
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
/** what a meeting left that cannot stay where the two met: back into the world — that amount, and no more */
function leave(g, at, d) {
  const p = d.product; if (!p || !(d.amount > 0)) return;
  if (p === 'seed') { if (d.amount >= EVENT && g.seeds.length < SEEDS) g.seeds.push(new Seed(g, at.x + g.rng.range(-0.5, 0.5), at.y + 0.3, at.z + g.rng.range(-0.5, 0.5), d.amount)); }   // green that drank: a seed, of that measure
  else if (p === 'scatter') scatter(g, at, d.with, d.amount);                                 // wind: it comes down wider
  else if (p === 'crystal') g.crystal(at.x, at.top, at.z, d.with, d.amount);                  // stone: a crystal, with that much in it
  else if (p !== 'blast') g.exchange.spill(at.x, at.y + 0.5, at.z, at.r + 1.4, p, d.amount, at.host);   // an element this thing cannot carry: for whatever stands round. (A blast is no matter: it is the reaction's row)
}

/**
 * Two elements have met on `host` (its vessel says so). → what they left goes back into the world; and if that was an event, it happens.
 * event: false — the host says it was nothing to see (something that has only just thawed is not frozen again)
 */
export function react(g, host, rx, d, event = true) {
  leave(g, placeOf(host), d);
  if (event && d.amount >= EVENT && !g.hush) happen(g, host, rx, d);
}
/** a reaction happens at `host`: it is logged, shown and heard, the host feels it, the world round it gets that reaction's row — and the 岩嶂 answers */
export function happen(g, host, rx, d = {}) {
  const at = placeOf(host);
  g.log.as(undefined, g.log.reaction(rx, at.x, at.z), () => {
    g.fx.reaction(rx, at.x, at.y, at.z, seen(d.with)); const s = SOUND[rx]; if (s) g.audio.play(s[0], s[1], s[2]);
    if (host.feel) host.feel(rx, d);
    const row = WORLD[rx]; if (row) row(g, at, d);
    // 岩嶂 is a source of stone, and answers a reaction within its reach with a little of it, thrown where it happened: stone binds what the
    // reaction left lying there — the puddle, the embers, the meltwater — into a crystal. (Not what is on the living: that is for whoever strikes them)
    if (!UNANSWERED[rx]) {
      let w = null, wd = 5.5; for (const p of g.pieces) { if (!p.alive || !p.D.wall || p === host || g.time < (p.cryT || 0)) continue; const dd = Math.hypot(p.pos.x - at.x, p.pos.z - at.z); if (dd < wd) { wd = dd; w = p; } }
      if (w) { w.cryT = g.time + 1.2; w.recoil = 1; g.fly(w.pos.x, w.pos.y + w.D.half[1], w.pos.z, at.x, at.y + 0.3, at.z, 4, S.facet, 0xffc24a); g.emit(w, at.x, at.y + 0.3, at.z, 1.8, 'stone', 1, w); }
    }
    if (g.hooks.reaction) g.hooks.reaction(rx);
  });
}
