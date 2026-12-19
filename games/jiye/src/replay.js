// Replay of the battle just fought — the framework records and replays; this is what 霁野 asks it to hold a re-run against.
import { StateHash, Recorder, Playback } from '@ningine/gameplay';
import { ELS } from './kinds.js';

/** a hash over the exact bits of the state a battle hangs on: random numbers, purse, lamp, and where everyone stands */
export function fingerprint(g) {
  const h = new StateHash();
  // Equal totals can have opposite futures. Preserve both layers and the contents of every moving carrier.
  const vessel = (v) => {
    for (const el of ELS) h.add(v.on(el), v.inside(el));
  };
  const w = g.exchange.wind;
  h.add(g.rng.s, g.time, g.mana, g.lamp, g.wave, g.nextId, g.projectiles.length, g.ground.list.length, g.ground.clouds.length, g.exchange.t, w.x, w.z);
  for (const e of g.enemies) {
    h.add(e.id, e.pos.x, e.pos.y, e.pos.z, e.hp, e.stunT, e.dead ? 1 : 0, e.aura.g.frozen, e.aura.g.quicken);
    for (const el of ELS) h.add(e.aura.g[el] || 0);
  }
  for (const p of g.pieces) {
    h.add(p.id, p.pos.x, p.pos.y, p.pos.z, p.body.quat.w, p.hp, p.cd, p.level, ELS.indexOf(p.el), p.shield || 0, p.shieldUnits || 0);
    if (p.shield > 0) h.add(p.shieldT, ELS.indexOf(p.shieldEl));
    vessel(p.vessel);
  }
  for (const b of g.bridges) if (b.alive && b.vessel) vessel(b.vessel);
  for (const f of g.ground.list) { h.add(f.x, f.y, f.z, f.r, f.t, f.seedCd, +f.burnt, +f.kin); vessel(f.v); }
  for (const c of g.ground.clouds) { h.add(c.x, c.y, c.z, c.vx, c.vz, c.r, c.life, c.tick, +(c.type === 'steam')); vessel(c.v); }
  for (const q of g.projectiles) {
    const dose = q.o?.primer;
    h.add(ELS.indexOf(q.el || q.o?.el), ELS.indexOf(dose?.el), dose?.units || 0);
  }
  for (const s of g.seeds) h.add(s.id, s.body.pos.x, s.body.pos.y, s.body.pos.z);
  return h.value;
}
/** a recorder for battle `g`. finish(stars) → the recording: the level, what the battle came to, frames, deeds, checks */
export const record = (g) => { const r = new Recorder(g, fingerprint); r.done = (stars) => r.finish({ def: g.def, stars, ...g.log.final }); return r; };
/** plays a recording made by record() */
export const playback = (rec, hooks) => new Playback(rec, { ...hooks, fingerprint });
