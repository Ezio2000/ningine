// Habits — the one thing each creature does every so often. Every one of them is something the world does anyway: matter let go of at a point, a shove, a thing thrown. So what comes of it
// is the world's: it falls on whoever is there, whoever sent it and whoever they stand with — the one who does it included. Not one of these asks what somebody is made of, or whose
// side they are on; they ask where things are, how heavy, and what is in them.
//
// A habit: `when(c, h, w)` → what it is aimed at, or nothing: not now · `does(c, h, w, aim)`: it happens · wind: seconds of making ready that everybody can see (held or struck down in that
// time, nothing comes of it) · rest: seconds before it moves on. h: the creature's own row (balance.js: kinds), c: who, w: the world
import * as N from 'ningine';
import { GRAVITY, share } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';

const LEAST = 0.35;
/**
 * What one has to let go of. One that is an element is a source of it, and makes it; anybody else gives what there is most of in it, or on it, and has that much less. Nobody gives away
 * the last of what it lives on → {el, units, from: the source, if it is one}, or null. look: only asked, nothing is taken yet
 */
export function stuff(c, units, look = false) {
  const S = c.source; if (S) return { el: c.nature, units: units * c.much, from: S }; const v = c.vessel, m = v.m, inn = v.keeps, el = inn || (v.wears === 'frozen' ? null : v.wears); if (!el) return null;
  const has = inn ? v.inside(el) : v.on(el), n = Math.min(units * c.much, has - (inn && el === m.own && m.spent !== null ? units * 0.8 : 0)); if (n < LEAST) return null;
  if (!look) { if (inn) v.draw(el, n); else v.lift(el, n); } return { el, units: n, from: null };
}
/** it is let go of at a point: a source lets go of that much to each in reach; what was only carried is that much in all */
export function letGo(w, s, x, y, z, r, o = {}) { if (s.from) w.release(s.from, x, y, z, r, s.el, s.units, null, o); else w.exchange.spill(x, y, z, r, s.el, s.units, null); }
const ahead = (c, d, w) => { const x = c.pos.x + Math.sin(c.yaw) * d, z = c.pos.z + Math.cos(c.yaw) * d, y = w.stage.yAt(x, z); return { x, z, y: y > -1e8 ? w.surfaceAt(x, z, y) : c.foot }; };

export const HABITS = {
  /** 抛: a lump of what it has, thrown to where somebody will be */
  lob: { wind: 0.5, rest: 0.35, when: (c, h, w) => (c.mark && c.gap(c.mark) < h.range && stuff(c, h.units, true) ? c.mark : null), does(c, h, w, t) { const s = stuff(c, h.units); if (s) w.lob(c, s, t, h); } },
  /** 放: it lets go of what it has where it stands, or a little ahead. along: all one way — and it is pushed back by as much (wind) */
  give: {
    wind: 0.45, rest: 0.3, when: (c, h, w) => (stuff(c, h.units, true) && (h.ahead === 0 && c.fly > 1 ? true : c.mark && c.gap(c.mark) < h.ahead + h.r * 0.75) ? c.mark || c : null),
    does(c, h, w, t) { if (t !== c) c.face(t.pos.x, t.pos.z); const s = stuff(c, h.units), at = ahead(c, h.ahead * c.k, w); if (!s) return; w.show.give(c, s, at, h.r * c.k, h.along); letGo(w, s, at.x, at.y + 0.2, at.z, h.r * c.k, h.along ? { dir: [Math.sin(c.yaw), Math.cos(c.yaw)], but: c } : { but: s.el === 'wind' ? c : null });
      if (h.along && s.el === 'wind') w.shove(c, -Math.sin(c.yaw) * s.units * B.gust.out * 0.5, 0, -Math.cos(c.yaw) * s.units * B.gust.out * 0.5); },
  },
  /** 顿: it brings its weight down: whoever stands round is struck and thrown outward — and what it has, if it has any to give, goes with it */
  stamp: { wind: 0.55, rest: 0.4, when: (c, h) => (c.mark && c.gap(c.mark) < h.r * c.k * 0.85 ? c.mark : null), does(c, h, w) { const P = c.pos, r = h.r * c.k; w.show.stamp(c, r); w.blow(P.x, c.foot, P.z, r, h.force * c.much, c); w.blast(P.x, c.foot, P.z, r, h.out * c.much, h.up, { but: c }); const s = h.units > 0 ? stuff(c, h.units) : null; if (s) letGo(w, s, P.x, c.foot + 0.2, P.z, r, { but: c }); } },
  /** 跃: it throws itself at somebody — over a stream, a fire, a row of others. In the air it is as anything in the air; what it does as it comes down is `land` */
  leap: {
    wind: 0.35, rest: 0.1, when(c, h, w) { const t = c.mark; if (!t || c.airborne) return null; const d = Math.hypot(t.pos.x - c.pos.x, t.pos.z - c.pos.z); return d > h.range[0] && d < h.range[1] * c.k && w.stage.yAt(t.pos.x, t.pos.z) > -1e8 ? t : null; },
    does(c, h, w, t) { const T = (2 * h.up) / GRAVITY, dx = t.pos.x - c.pos.x, dz = t.pos.z - c.pos.z; c.face(t.pos.x, t.pos.z); c.vel.set(dx / T, h.up, dz / T); c.airborne = true; c.leaping = h; w.show.leap(c); },
    land(c, h, w) { const P = c.pos, r = h.r * c.k; c.leaping = null; w.show.land(c, r); w.blow(P.x, P.y, P.z, r, h.force * c.much, c); w.blast(P.x, P.y, P.z, r, h.out * c.much, h.out * 0.5, { but: c }); w.touchAll(c, r); },
  },
  /** 冲: head down, straight on, through whoever is in the way (creature.js: charge) */
  ram: { wind: 0.5, rest: 0, when: (c, h) => (c.mark && c.gap(c.mark) < h.range ? c.mark : null), does(c, h, w, t) { const dx = t.pos.x - c.pos.x, dz = t.pos.z - c.pos.z, d = Math.hypot(dx, dz) || 1; c.charge = { x: dx / d, z: dz / d, t: h.time, h, hit: new Set() }; w.show.charge(c); } },
  /** 吸: whatever is loose about it comes to it */
  draw: { wind: 0.5, rest: 0.3, when: (c, h) => (c.mark && c.gap(c.mark) < h.r * c.k ? c.mark : null), does(c, h, w) { const P = c.pos; w.show.draw(c, h.r * c.k); w.blast(P.x, c.foot + 0.5, P.z, h.r * c.k, -h.pull * c.much, h.up, { but: c }); } },
  /** 汲: it drinks up whatever element lies nearest — off the ground, out of a river, off somebody's hide — until it is full; then all of it goes at somebody */
  siphon: {
    wind: 0.3, rest: 0.2,
    when(c, h, w) { const full = c.vessel.keeps && c.vessel.inside(c.vessel.keeps) >= h.full * c.much; if (full) return c.mark && c.gap(c.mark) < h.range ? { at: c.mark } : null; const s = nearestMatter(c, h.r * c.k, w); return s ? { sip: s } : c.mark && c.gap(c.mark) < h.range * 0.7 && c.vessel.keeps && c.vessel.inside(c.vessel.keeps) > 1.5 ? { at: c.mark } : null; },
    does(c, h, w, a) {
      if (a.at) { const s = stuff(c, 99); if (s) w.lob(c, s, a.at, { ...h, r: h.wide }); return; } const { from, el } = a.sip; if (from._out) return;
      const n = from.source ? from.source.give(c, el, h.sip * c.much) : (() => { const u = from.lift(el, h.sip * c.much), got = c.take(el, u, from); if (u > got) from.back(el, u - got); return got; })(); if (n > 0) w.show.sip(c, from.at || from.pos, el);
    },
  },
  /** 掷: it takes the nearest loose thing there is — a stone, a keg, somebody small, never mind who — and throws it at whoever is furthest off */
  hurl: {
    wind: 0.5, rest: 0.3, when(c, h, w) { const t = w.furthest(c, h.range); if (!t || c.gap(t) < 1.5) return null; const g = nearestLoose(c, h, w); return g ? { g, t } : null; },
    does(c, h, w, { g, t }) {
      const P = c.pos, dx = t.pos.x - P.x, dz = t.pos.z - P.z, d = Math.hypot(dx, dz) || 1, T = 0.55 + d * 0.045, vx = dx / T, vz = dz / T, up = GRAVITY * T * 0.5; if (Math.hypot(g.pos.x - P.x, g.pos.z - P.z) > h.reach * c.k + g.radius + 1.5) return; c.face(t.pos.x, t.pos.z); w.show.hurl(c, g);
      if (g.applyImpulse) { g.wake(); g.pos.y += 0.7; g.vel.set(vx, up, vz); g.ang.set(vz * 0.6, 0, -vx * 0.6); if (g.user && g.user.thrown) g.user.thrown(c); } else { g.pos.y += 0.6; g.vel.set(vx, up, vz); g.airborne = true; g.link = null; g.thrown = { by: c, h }; w.chain.note('thrown', g); }
    },
  },
  /** 涨: water round it, and the whole of the water about it stands higher for it */
  tide: { wind: 0.8, rest: 0.5, when: (c) => c.mark || null, does(c, h, w) { const s = stuff(c, h.units), P = c.pos; w.show.give(c, { el: 'water', units: h.units }, { x: P.x, y: c.foot, z: P.z }, h.r); if (s) letGo(w, s, P.x, c.foot + 0.2, P.z, h.r); w.blast(P.x, c.foot, P.z, h.r, 5, 3, { but: c }); if (s && s.el === 'water') w.sky.rise(h.rise, h.most); } },
  /** 季: its eyes open, and it is summer; they shut, and it is winter — over all of the land (lands: sky.turn), and closest about itself */
  season: { wind: 0.9, rest: 0.5, when: (c) => c.mark || null, does(c, h, w) { const el = w.sky.turn(c), P = c.pos; if (!el) return; w.show.give(c, { el, units: h.units }, { x: P.x, y: c.foot, z: P.z }, h.r); w.release(w.exchange.source('season', ['fire', 'ice']), P.x, c.foot + 0.3, P.z, h.r, el, h.units, null); w.blast(P.x, c.foot, P.z, h.r, 4, 2.4, { but: c }); } },
};

/** the nearest element there is to be had within r of c: on a patch of ground, in open water or melt, on anybody or anything → {from, el} */
function nearestMatter(c, r, w) {
  const P = c.pos; let best = null, bd = Infinity; const see = (from, el, n, d) => { if (n > 0.5 && el !== 'frozen' && el !== 'steam' && c.vessel.m.store(el) > 0 && d < bd) { bd = d; best = { from, el }; } }, mine = c.vessel.keeps;
  for (const f of w.exchange.nodes) { if (f === c || f._out || f.everywhere || !f.vessel || !f.lift) continue; const d = w.exchange.dist(f, P.x, P.y, P.z); if (d > r) continue; const o = f.vessel.out; for (const el in o) see(f, el, o[el], d + (mine && el !== mine ? 2 : 0) + (f.vessel.m.own === el && !f.ground ? 1 : 0)); }   // (rather more of what it has already)
  const near = w.liquidNear(P.x, P.z, r); if (near && !w.soil.at(near.x, near.z)) see(near, near.el, 9, near.d + (mine && near.el !== mine ? 2 : 0)); return best;
}
/** the nearest thing c can lift: anybody or anything that is loose, near enough, and not too heavy for it */
function nearestLoose(c, h, w) {
  const P = c.pos, R = h.reach * c.k, most = h.most * c.much; let best = null, bd = R; const see = (t, r) => { const d = Math.hypot(t.pos.x - P.x, t.pos.z - P.z) - r - c.radius; if (d < bd && Math.abs(t.pos.y - P.y) < 2.4) { bd = d; best = t; } };
  for (const o of w.beings) if (o !== c && o.alive && !o.airborne && o.mass <= most) see(o, o.radius); for (const b of w.stage.physics.bodies) if (b.invMass > 0 && b.mass <= most && !b.sensor) see(b, b.radius); return best;
}
export { N, share };
