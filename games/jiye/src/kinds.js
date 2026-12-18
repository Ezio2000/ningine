// Kinds — the numbers behind every piece. Plain data: behaviour is in pieces.js; how the tables below become pieces is in recipes.js.
//
// Nothing a hand can hold is a thing of its own. There are five simple pieces — 元构件 — and seven elements, and every tower in the game is one
// of the simple pieces with an element put to it:
//   灵座 seat    + element → a core that shoots          (CORES)
//   石垒 block   + element → a device that reshapes the ground; with stone, the wall 岩嶂   (DEVICES)
//   灵芽 bud     + element → a plant                      (PLANTS)
//   滚石 boulder + element → a boulder that carries it    (recipes.js: no table, the element is all there is to say)
// A simple piece brings the body; the tables say what each element makes of it. The names the towers go by (fire, fountain, thorn…) are names
// the recipe book gives those combinations, so levels, hands and saved decks go on calling them what they always did.

/** every piece that has a name of its own, in the order it is shown: the simple ones, then the cores, devices and plants they make. Nothing is locked: all of it is there from the first level */
export const ROSTER = ['seat', 'block', 'bud', 'boulder', 'plank', 'fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora', 'jet', 'fountain', 'pylon', 'lantern', 'bellows', 'bastion', 'pod', 'ember', 'honey', 'rime', 'puff', 'thorn'];
export const K = 1.15; // world scale of every piece (bodies and meshes together)
/** a body at world scale */
export const body = (mass, half, footR, radius) => ({ mass, ...(half ? { half: half.map((v) => v * K) } : {}), ...(radius ? { radius: radius * K } : {}), footR: footR * K });

/** 元构件: the simple pieces. Each is its own form — the shape and handling whatever is made of it starts from */
export const PIECES = {
  block: { cost: 14, hp: 440, ...body(5, [0.78, 0.78, 0.78], 0.95), icon: 'block', struct: true },
  plank: { cost: 5, hp: 220, ...body(2.2, [2.3, 0.17, 0.55], 0.75), icon: 'plank', struct: true, flammable: true, buoyancy: 1.25 },
  boulder: { cost: 18, hp: 9999, ...body(7, null, 0.8, 0.8), icon: 'boulder', fling: true },
  seat: { cost: 25, hp: 260, ...body(3.2, [0.56, 0.62, 0.56], 0.85), icon: 'seat', seat: true },
  bud: { cost: 10, hp: 80, ...body(1.6, [0.36, 0.5, 0.36], 0.55), icon: 'seed', plant: 'bud' },
};
for (const k in PIECES) { PIECES[k].kind = k; PIECES[k].form = k; }

/** what each element makes of a seat: a core */
export const CORES = {
  fire: { cost: 55, hp: 260, range: 9, cd: 1.7, dmg: 30 },
  water: { cost: 45, hp: 260, range: 8.5, cd: 0.55, dmg: 8 },
  volt: { cost: 65, hp: 260, range: 8, cd: 1.25, dmg: 18 },
  ice: { cost: 60, hp: 260, range: 5.2, cd: 1.6, dmg: 10 },
  wind: { cost: 70, hp: 260, range: 9, cd: 4.2, dmg: 9 },
  stone: { cost: 75, hp: 320, range: 11, cd: 3.0, dmg: 20 },
  flora: { cost: 50, hp: 260, range: 8.5, cd: 1.5, dmg: 12 },
};
/** what each element makes of a block. Six are devices: they don't shoot at a target, they change the ground enemies have to cross. Stone on stone is a wall */
export const DEVICES = {
  water: { name: 'fountain', cost: 40, hp: 260, range: 4.4, cd: 0.9, dmg: 3 },
  fire: { name: 'jet', cost: 60, hp: 260, range: 5.6, cd: 0.28, dmg: 7 },
  volt: { name: 'pylon', cost: 45, hp: 230, range: 7.5, cd: 0.45, dmg: 10 },
  ice: { name: 'lantern', cost: 55, hp: 260, range: 4.6, cd: 1.0, dmg: 4 },
  wind: { name: 'bellows', cost: 50, hp: 260, range: 6.5, cd: 3.4, dmg: 8 },
  flora: { name: 'pod', cost: 55, hp: 260, range: 6.5, cd: 4.2, dmg: 0 },
  stone: { name: 'bastion', cost: 30, hp: 720, ...body(7, [0.7, 1.05, 0.7], 1.0), wall: true },
};
/** what each element makes of a bud: rooted helpers that are not towers — an economy bloom, contact blooms, a bramble mat, a one-shot puffball. (Lightning and stone make nothing of it) */
export const PLANTS = {
  water: { name: 'honey', cost: 50, hp: 120, every: 10, give: 8, plain: true },   // dew: it deals no element of its own
  flora: { name: 'thorn', cost: 20, hp: 200, reach: 1.5, every: 0.6, dmg: 5, flat: true, wear: 5, ...body(1.6, [0.6, 0.16, 0.6], 0.2) },
  wind: { name: 'puff', cost: 20, hp: 80, reach: 2.1, dmg: 18 },
  fire: { name: 'ember', cost: 25, hp: 140, reach: 2.0, every: 0.6, dmg: 10 },
  ice: { name: 'rime', cost: 20, hp: 140, reach: 2.0, every: 0.9, dmg: 6 },
};
