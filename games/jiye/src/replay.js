// Replay of the battle just fought — the framework records and replays; this is what 霁野 asks it to hold a re-run against.
import { StateHash, Recorder, Playback, ELS, DERIVED } from '@ningine/gameplay';

const elements = [...ELS, ...DERIVED];
function cargo(h, parts) {
  if (parts) for (const part of parts) h.add(elements.indexOf(part.el), part.units);
}

/** a hash over the exact bits of the state a battle hangs on: random numbers, purse, lamp, and where everyone stands */
export function fingerprint(g) {
  const h = new StateHash();
  h.add(g.rng.s, g.time, g.mana, g.lamp, g.wave, g.nextId, g.projectiles.length, g.ground.list.length);
  for (const e of g.enemies) h.add(e.id, e.pos.x, e.pos.y, e.pos.z, e.hp, e.stunT, e.dead ? 1 : 0);
  for (const p of g.pieces) h.add(p.id, p.pos.x, p.pos.y, p.pos.z, p.body.quat.w, p.hp, p.cd, p.level);
  for (const f of g.ground.list) h.add(f.x, f.z, f.r);
  for (const s of g.seeds) h.add(s.id, s.body.pos.x, s.body.pos.y, s.body.pos.z);
  // Equal totals can hide different reactions next frame. Include the two layers
  // of every active node and the portions still in flight.
  for (const n of g.exchange.nodes) if (!n._out) {
    for (const el of elements) h.add(n.vessel.on(el), n.vessel.inside(el));
    cargo(h, n.cargo);
  }
  for (const q of g.projectiles) cargo(h, q.o.cargo);
  return h.value;
}
/** a recorder for battle `g`. finish(stars) → the recording: the level, what the battle came to, frames, deeds, checks */
export const record = (g) => { const r = new Recorder(g, fingerprint); r.done = (stars) => r.finish({ def: g.def, stars, ...g.log.final }); return r; };
/** plays a recording made by record() */
export const playback = (rec, hooks) => new Playback(rec, { ...hooks, fingerprint });
