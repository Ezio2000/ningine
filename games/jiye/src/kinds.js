// Kinds — the numbers behind every piece. Plain data: behaviour is in pieces.js; what each kind is made of, and what the elements make of it, is in evolution.js.
//
// A hand holds five simple pieces — 元构件 — and nothing else. Everything further is what one of them has become once enough of an element got into it:
//   灵座 seat    → a core that shoots                                   (CORES)
//   石垒 block   → a device that reshapes the ground; with stone, the wall 岩嶂   (DEVICES)
//   灵芽 bud     → a plant                                              (PLANTS)
//   滚石 boulder and 木梁 plank become nothing else: a boulder carries whatever it rolled through, a timber burns
//   晶石 shard is never bought: it is what stone makes of an element it finds lying about (GEM)
// A simple piece brings the body; the tables say what each element makes of it. A kind that came of another remembers which (`from`):
// that is what it falls back to when its element is driven out of it again.
export const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];
/** every kind of piece, in the order it is shown: the simple ones, then the cores, devices and plants they turn into */
export const ROSTER = ['seat', 'block', 'bud', 'boulder', 'plank', 'shard', 'fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora', 'jet', 'fountain', 'pylon', 'lantern', 'bellows', 'bastion', 'pod', 'ember', 'honey', 'rime', 'puff', 'thorn'];
export const K = 1.15; // world scale of every piece (bodies and meshes together)
/** a body at world scale */
export const body = (mass, half, footR, radius) => ({ mass, ...(half ? { half: half.map((v) => v * K) } : {}), ...(radius ? { radius: radius * K } : {}), footR: footR * K });

/** 元构件: the simple pieces — all a player can buy. `mat`: what it is made of (evolution.js) */
export const PIECES = {
  block: { cost: 14, hp: 440, ...body(5, [0.78, 0.78, 0.78], 0.95), icon: 'block', struct: true, mat: 'stone' },
  plank: { cost: 5, hp: 220, ...body(2.2, [2.3, 0.17, 0.55], 0.75), icon: 'plank', struct: true, buoyancy: 1.25, mat: 'wood' },
  boulder: { cost: 18, hp: 9999, ...body(7, null, 0.8, 0.8), icon: 'boulder', fling: true, mat: 'rock' },
  seat: { cost: 25, hp: 260, ...body(3.2, [0.56, 0.62, 0.56], 0.85), icon: 'seat', seat: true, mat: 'seat' },
  bud: { cost: 10, hp: 80, ...body(1.6, [0.36, 0.5, 0.36], 0.55), icon: 'seed', plant: 'bud', mat: 'bud' },
};

/** 晶石: an element bound in stone — a small boulder that is full of it. Not for sale: stone makes one of whatever element it lands on */
export const GEM = { cost: 0, hp: 9999, ...body(3, null, 0.5, 0.5), icon: 'boulder', fling: true, gem: true, mat: 'gem' };

/** what each element makes of a seat: a core */
export const CORES = {
  fire: { hp: 260, range: 9, cd: 1.7, dmg: 30 },
  water: { hp: 260, range: 8.5, cd: 0.55, dmg: 8 },
  volt: { hp: 260, range: 8, cd: 1.25, dmg: 18 },
  ice: { hp: 260, range: 5.2, cd: 1.6, dmg: 10 },
  wind: { hp: 260, range: 9, cd: 4.2, dmg: 9 },
  stone: { hp: 320, range: 11, cd: 3.0, dmg: 20 },
  flora: { hp: 260, range: 8.5, cd: 1.5, dmg: 12 },
};
/** what each element makes of a block. Six are devices: they don't shoot at a target, they change the ground enemies have to cross. Stone in stone is a wall */
export const DEVICES = {
  water: { name: 'fountain', hp: 260, range: 4.4, cd: 0.9, dmg: 3 },
  fire: { name: 'jet', hp: 260, range: 5.6, cd: 0.28, dmg: 7 },
  volt: { name: 'pylon', hp: 230, range: 7.5, cd: 0.45, dmg: 10 },
  ice: { name: 'lantern', hp: 260, range: 4.6, cd: 1.0, dmg: 4 },
  wind: { name: 'bellows', hp: 260, range: 6.5, cd: 3.4, dmg: 8 },
  flora: { name: 'pod', hp: 260, range: 6.5, cd: 4.2, dmg: 0 },
  stone: { name: 'bastion', hp: 720, ...body(7, [0.7, 1.05, 0.7], 1.0), wall: true },
};
/** what each element makes of a bud: rooted helpers that are not towers — an economy bloom, contact blooms, a bramble mat, a one-shot puffball. (Lightning and stone make nothing of it) */
export const PLANTS = {
  water: { name: 'honey', hp: 120, every: 10, give: 8, plain: true },   // dew: it deals no element of its own
  flora: { name: 'thorn', hp: 200, reach: 1.5, every: 0.6, dmg: 5, flat: true, wear: 5, ...body(1.6, [0.6, 0.16, 0.6], 0.2) },
  wind: { name: 'puff', hp: 80, reach: 2.1, dmg: 18 },
  fire: { name: 'ember', hp: 140, reach: 2.0, every: 0.6, dmg: 10 },
  ice: { name: 'rime', hp: 140, reach: 2.0, every: 0.9, dmg: 6 },
};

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
