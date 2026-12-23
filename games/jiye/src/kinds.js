// Kinds — every kind of piece there is, put together from the figures in balance.js. Plain data: behaviour is in pieces.js; what each kind is made of, and what the elements make of it, is in evolution.js.
//
// A hand holds five simple pieces — 元构件 — and nothing else. Everything further is what one of them has become once enough of an element got into it:
//   灵座 seat    → a core that shoots                                   (CORES)
//   石垒 block   → a device that reshapes the ground; with stone, the wall 岩嶂   (DEVICES)
//   灵芽 bud     → a plant                                              (PLANTS)
//   滚石 boulder and 木梁 plank become nothing else: a boulder carries whatever it rolled through, a timber burns
//   晶石 shard is never bought: it is what stone makes of an element it finds lying about (GEM)
// A simple piece brings the body; the tables say what each element makes of it. A kind that came of another remembers which (`from`):
// that is what it falls back to when its element is driven out of it again.
import { BALANCE as BAL } from './balance.js';
export const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];
/** every kind of piece, in the order it is shown: the simple ones, then the cores, devices and plants they turn into */
export const ROSTER = ['seat', 'block', 'bud', 'boulder', 'plank', 'shard', 'fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora', 'jet', 'fountain', 'pylon', 'lantern', 'bellows', 'bastion', 'pod', 'ember', 'honey', 'rime', 'puff', 'thorn'];
export const K = 1.15; // world scale of every piece (bodies and meshes together)
/** a body at world scale */
export const body = (mass, half, footR, radius) => ({ mass, ...(half ? { half: half.map((v) => v * K) } : {}), ...(radius ? { radius: radius * K } : {}), footR: footR * K });

/** 元构件: the simple pieces — all a player can buy. `mat`: what it is made of (evolution.js). What they cost, weigh and withstand is BALANCE.pieces */
const simple = (k, more) => { const { mass, half, footR, radius, ...T } = BAL.pieces[k]; return { ...T, ...body(mass, half, footR, radius), ...more }; };
export const PIECES = {
  block: simple('block', { icon: 'block', struct: true, mat: 'stone' }),
  plank: simple('plank', { icon: 'plank', struct: true, mat: 'wood' }),
  boulder: simple('boulder', { icon: 'boulder', fling: true, mat: 'rock' }),
  seat: simple('seat', { icon: 'seat', seat: true, mat: 'seat' }),
  bud: simple('bud', { icon: 'seed', plant: 'bud', mat: 'bud' }),
};

/** 晶石: an element bound in stone — a small boulder that is full of it. Not for sale: stone makes one of whatever element it lands on */
export const GEM = { cost: 0, hp: BAL.gem.hp, ...body(BAL.gem.mass, null, BAL.gem.footR, BAL.gem.radius), icon: 'boulder', fling: true, gem: true, mat: 'gem' };

/** what each element makes of a seat: a core (BALANCE.cores) */
export const CORES = BAL.cores;
/** what each element makes of a block. Six are devices: they don't shoot at a target, they change the ground enemies have to cross. Stone in stone is a wall (BALANCE.devices) */
export const DEVICES = {}; for (const el in BAL.devices) { const { mass, half, footR, ...T } = BAL.devices[el]; DEVICES[el] = half ? { ...T, ...body(mass, half, footR) } : T; }
/** what each element makes of a bud: rooted helpers that are not towers — an economy bloom, contact blooms, a bramble mat, a one-shot puffball. (Lightning and stone make nothing of it) (BALANCE.plants) */
export const PLANTS = {}; for (const el in BAL.plants) { const { mass, half, footR, ...T } = BAL.plants[el]; PLANTS[el] = half ? { ...T, ...body(mass, half, footR) } : T; }

/** every kind there is: the simple pieces as they are, and what the tables make of them */
export const KINDS = { ...PIECES, shard: GEM };
const shape = (D) => ({ mass: D.mass, half: D.half, footR: D.footR });
for (const el of ELS) {
  const S = PIECES.seat, B = PIECES.block, U = PIECES.bud;
  KINDS[el] = { ...shape(S), ...CORES[el], cost: S.cost, el, icon: el, turret: true, from: 'seat', mat: 'core' };
  { const { name, ...T } = DEVICES[el]; KINDS[name] = T.wall ? { ...T, cost: B.cost, el, icon: el, struct: true, from: 'block', mat: 'device' } : { ...shape(S), ...T, cost: B.cost, el, dev: name, icon: el, turret: true, from: 'block', mat: 'device' }; }
  if (PLANTS[el]) { const { name, plain, ...T } = PLANTS[el]; KINDS[name] = { ...shape(U), ...T, cost: U.cost, plant: name, grown: el, ...(plain ? {} : { el }), icon: plain ? 'seed' : el, from: 'bud', mat: 'plant' }; }
}
for (const k in KINDS) KINDS[k].kind = k;
