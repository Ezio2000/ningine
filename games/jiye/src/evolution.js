// Elemental evolution — 霁野's matter. The rules are the framework's `evolve`; this file is the content: what everything in the world is made of,
// and so what the elements can do to it.
//
// Nothing is put together by hand. A player has simple pieces and element orbs; an orb is thrown at the ground, lets go of a set intensity there
// and is gone. From then on the element is the world's, and the world has four laws for it — the same four for a seat, a river and a boulder:
//   相遇   where two elements meet they use each other up, one becomes the other, wind throws the other wider, stone binds it into a crystal.
//          What a meeting leaves is an element again (steam, meltwater, ice), so one meeting sets off the next
//   传递   what clings to a thing passes to what it touches; fire and steam go with the wind; lightning runs through whatever is wet
//   蔓延   an element spreads over matter that feeds it: fire over turf, frost over open water
//   质变   whatever takes in enough of one element becomes something else — and what else it keeps inside, it gives along with its own (淬)
// What the pieces make of that:
//   灵座 drinks anything      3 of an element inside → that element's core. More of it: the core grows (9, 17). Driven out of it: an empty seat again.
//                             A second element that does not fight the first stays in it as its temper: each shot spends half a unit of it
//   石垒 lets things in slowly  kept wet (or hot, or charged…) long enough → that element's device; stone into stone is 岩嶂
//   灵芽 drinks like a seat     2 inside → the plant of that element
//   滚石 takes nothing in       but carries what it rolled through, and leaves it on what it touches next
//   晶石                        what stone made of an element lying about: a small boulder carrying it, to roll or sling; empty, it crumbles
//   木梁 and wooden bridges     fire feeds on them until they give way; water puts it out
//   the ground                 turf burns on, anything holds a puddle or a sheet of ice or a cloud of steam, open water freezes over and carries current
// The same holds for what the level itself brings (rain, a river, lava, cold) and for every shot fired: all of it goes through one exchange (game.js).
import { material, Source } from '@ningine/gameplay';
import { KINDS, PIECES, DEVICES, PLANTS, ELS } from './kinds.js';
import { PIECE_INFO } from './codex.js';

export { ELS };
export const EL_NAME = { fire: '炎', water: '水', volt: '雷', ice: '冰', wind: '风', stone: '岩', flora: '草', steam: '汽' };
/** an element orb: what it costs, how much it lets go of, and how far that reaches from where it lands */
export const ORB = { cost: 30, units: 4, r: 2.4 };
/** an orb as something held in the hand, beside the cards (which are kinds of piece): '@fire' */
export const orb = (el) => '@' + el;
/** the element of an orb held in the hand (null for a card) */
export const orbOf = (k) => (typeof k === 'string' && k.charCodeAt(0) === 64 ? k.slice(1) : null);
/** the hand: the five simple pieces. With the seven orbs, everything else comes about in the field */
export const BASE_HAND = ['seat', 'block', 'bud', 'boulder', 'plank'];

// All new elements enter here. A name in the battle log, an attack's damage type
// and the colour of a moving object confer no right to produce an element.
const series = (name, amounts) => Object.fromEntries(Object.entries(amounts).map(([el, u]) => [el, new Source(name + ':' + el, el, u)]));
const each = (name, units) => series(name, Object.fromEntries(ELS.map((el) => [el, units])));
export const SOURCES = {
  orb: each('orb', ORB.units), initial: each('initial', 4), innate: each('spawn', 1),
  river: new Source('river', 'water', 1), lava: new Source('lava', 'fire', 1),
  rain: new Source('rain', 'water', 1), cold: new Source('cold', 'ice', 1),
  timber: new Source('timber', 'fire', 2), coal: new Source('coal', 'fire', 4),
  lightning: new Source('lightning', 'volt', 6), bough: new Source('bough', 'volt', 5),
  keg: new Source('keg', 'fire', 6), vent: new Source('vent', 'fire', 2),
  meteor: new Source('meteor', 'fire', 2.5), resonance: each('resonance', 5),
  core: series('core', { fire: 4, water: 3, ice: 3, volt: 4, wind: 4, stone: 2, flora: 3 }),
  device: series('device', { fire: 1.5, water: 4, ice: 3, volt: 2, wind: 2, stone: 1, flora: 2 }),
  plant: series('plant', { fire: 1, ice: 1, wind: 3, flora: 0.5 }),
};

const only = (elements) => ({ _: 0, ...Object.fromEntries(elements.map((el) => [el, 1])) });
const PASS = { wind: 0, stone: 0 };
const SOLID = { give: 0.5, reserve: 0.2, conduct: { volt: 1.5 }, intake: { steam: 0 } };
const turned = (el, spent, shot) => material(spent + ':' + el, {
  ...SOLID, own: el, hold: { [el]: 0, _: 1 }, fade: 0.1, pour: { [el]: 1, _: 0.5 }, store: 20, leak: { _: 0.05, [el]: 0 },
  steps: [9, 17], spent, proof: 1, shot, warmth: 3.6, attraction: { volt: 2.4 },
});
const MATS = {
  seat: material('seat', { ...SOLID, give: 0.1, hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: 20, leak: 0.1, turns: ELS.map((el) => ({ el, at: 3, to: el })) }),
  bud: material('bud', { ...SOLID, intake: only(Object.keys(PLANTS)), hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: 6, leak: 0.08, turns: Object.keys(PLANTS).map((el) => ({ el, at: 2, to: PLANTS[el].name })) }),
  stone: material('stone', { ...SOLID, give: 0.1, hold: 2, fade: 0.12, seep: 0.3, store: 6, leak: 0.03, turns: ELS.map((el) => ({ el, at: 3, to: DEVICES[el].name })) }),
  rock: material('rock', { ...SOLID, give: 1, hold: { ...PASS, _: 2.5 }, fade: 0.06 }),
  gem: material('gem', { ...SOLID, give: 1, hold: { ...PASS, _: 4 }, fade: 0.03 }),
  wood: material('wood', { ...SOLID, intake: only(['fire', 'water', 'ice', 'wind', 'stone']), hold: { ...PASS, _: 1 }, fade: { fire: 0, _: 0.25 }, seep: { fire: 1 }, fuel: SOURCES.timber, store: 9, turns: [{ el: 'fire', at: 4, to: 'ash' }] }),
  plant: material('plant', { ...SOLID, hold: { ...PASS, _: 1 }, fade: 0.25, warmth: 3.6 }),
  wall: material('wall', { ...SOLID, own: 'stone', hold: { stone: 0, _: 1 }, pour: { stone: 1 }, fade: 0.2, store: 20, proof: 1, shot: SOURCES.device.stone }),
};
const CORE = {}, DEVICE = {}, PLANT = {};
for (const el of ELS) {
  CORE[el] = turned(el, 'seat', SOURCES.core[el]);
  DEVICE[el] = el === 'stone' ? MATS.wall : turned(el, 'block', SOURCES.device[el]);
  PLANT[el] = MATS.plant.with('plant:' + el, { shot: SOURCES.plant[el] });
}
DEVICE.volt = DEVICE.volt.with('block:volt', { attraction: { volt: 5 } });
export const matOf = (D) => D.mat === 'core' ? CORE[D.el] : D.mat === 'device' ? DEVICE[D.el] : D.mat === 'plant' ? PLANT[D.grown] : MATS[D.mat];

// A fuse, a seed and a sheet of thin ice are thresholds like any other.
const trigger = (name, reactions) => material(name, {
  intake: only(Object.keys(reactions)), hold: 0, pour: 1, store: 1,
  turns: Object.entries(reactions).map(([el, to]) => ({ el, to, at: 0.01 })),
});
const flesh = material('flesh', {
  give: 0.5, reserve: 0.15, hold: { ...PASS, _: 4 }, fade: 0.12, conduct: { volt: 1.5 },
  exposure: { fire: 0.44, volt: 0.4, steam: 0.22 },
});
export const MATTER = {
  flesh, hide: flesh.with('hide', { freezeScale: 0.6 }), shell: flesh.with('shell', { freezeScale: 0.3 }),
  masonry: MATS.rock, vortex: material('vortex', { ...SOLID, hold: { ...PASS, _: 3 }, fade: 0.1 }),
  seed: trigger('seed', { fire: 'burgeon', volt: 'hyperbloom' }),
  keg: trigger('keg', { fire: 'lit' }), sheet: trigger('sheet', { fire: 'hole' }),
  current: material('current', { intake: { wind: 1, _: 0 }, hold: 1, fade: 0.2 }),
  cap: material('cap', { ...SOLID, hold: { ...PASS, _: 1 }, fade: 0.11 }),
  prism: material('prism', { ...SOLID, hold: 4, fade: 0.05 }),
  crystal: (el) => material('crystal:' + el, { ...SOLID, intake: { steam: 0, [el]: 0 }, hold: 1, fade: 0.25, shot: SOURCES.resonance[el] }),
  brazier: material('brazier', { ...SOLID, hold: { ...PASS, _: 4 }, fade: 0.15, warmth: 5 }),
};

const GROUND = { hold: { ...PASS, _: 6 }, start: 0.6, give: 0.5, reserve: 0.15, conduct: { volt: 2.6 } };
export const TERRAIN = {
  turf: material('turf', { ...GROUND, fade: { water: 0.24, ice: 0.3, fire: 0.5, volt: 0.9, flora: 0.2, steam: 0.45 }, creep: { fire: 0.5 } }),
  soil: material('soil', { ...GROUND, fade: { water: 0.24, ice: 0.3, fire: 0.8, volt: 0.9, flora: 0.25, steam: 0.45 } }),
  pond: material('pond', { ...GROUND, wet: 1, hold: { ...PASS, fire: 0, _: 6 }, intake: { water: 0, flora: 0 }, fade: { volt: 0.9, steam: 0.45, _: 0.3 }, creep: { ice: 0.5 } }),
};

// ── kinds ──
/** the definition of any kind of piece */
export const pieceDef = (kind) => KINDS[kind];
/** {name, desc} of a kind */
export const pieceInfo = (kind) => PIECE_INFO[kind] || { name: String(kind), desc: '' };
/** what `el` makes of a kind once enough is inside (null: nothing) */
export const turnOf = (kind, el) => { const D = KINDS[kind], t = D && matOf(D).turn(el); return t && KINDS[t.to] ? t.to : null; };
/** the table every tower comes from, as the codex shows it: a row for each simple piece that turns, a column for each element */
export const GRID = { rows: ['seat', 'block', 'bud'], cell: turnOf };
export { PIECES };
