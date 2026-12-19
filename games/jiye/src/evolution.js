// Elemental evolution — 霁野's matter. The rules are the framework's `evolve`; this file is the content: what everything in the world is made of,
// and so what the elements can do to it.
//
// Nothing is put together by hand. A player has simple pieces and element orbs; an orb is thrown at the ground, lets go of a set amount there
// and is gone. From then on the element is the world's, and the world has four laws for it — the same four for a seat, a river and a boulder:
//   相遇   where two elements meet they use each other up, one becomes the other, wind throws the other wider, stone binds it into a crystal.
//          What a meeting leaves is an element again (steam, meltwater, ice), so one meeting sets off the next
//   传递   what clings to a thing passes to what it touches; fire and steam go with the wind; lightning runs through whatever is wet
//   蔓延   an element spreads over matter that feeds it: fire over turf, frost over open water
//   质变   whatever takes in enough of one element becomes something else — and what else it keeps inside, it gives along with its own (淬)
// What the pieces make of that:
//   灵座 drinks anything      3 of an element inside → that element's core. More of it: the core grows (9, 17). Driven out of it: an empty seat again.
//                             A second element that does not fight the first stays in it as its temper: every shot carries both
//   石垒 lets things in slowly  kept wet (or hot, or charged…) long enough → that element's device; stone into stone is 岩嶂
//   灵芽 drinks like a seat     2 inside → the plant of that element
//   滚石 takes nothing in       but carries what it rolled through, and leaves it on what it touches next
//   晶石                        what stone made of an element lying about: a small boulder full of it, to roll or sling; empty, it crumbles
//   木梁 and wooden bridges     fire feeds on them until they give way; water puts it out
//   the ground                 turf burns on, anything holds a puddle or a sheet of ice or a cloud of steam, open water freezes over and carries current
// The same holds for what the level itself brings (rain, a river, lava, cold) and for every shot fired: all of it goes through one exchange (game.js).
import { material } from '@ningine/gameplay';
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

// ── what pieces are made of ──
// Steam clings to nothing that is built: what a meeting leaves of it on a piece goes back into the air around it.
// Wind and stone never lie on anything hard (hold 0): they do their work as they arrive — unless the thing drinks them (a seat, a block, a bud).
const PASS = { wind: 0, stone: 0 };
const turned = (el, spent) => material(spent + ':' + el, { own: el, shuns: ['steam'], hold: 1, fade: 0.1, pour: 0.5, store: 20, leak: { _: 0.05, [el]: 0 }, steps: [9, 17], spent, proof: 1 });
const MATS = {
  // 灵座: made to be filled. What its surface cannot hold pours in, and the rest follows; a little that is not added to drains away again
  seat: material('seat', { shuns: ['steam'], hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: 20, leak: 0.1, turns: ELS.map((el) => ({ el, at: 3, to: el })) }),
  // 灵芽: drinks as a seat does, but only what a plant can come of
  bud: material('bud', { only: Object.keys(PLANTS), hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: 6, leak: 0.08, turns: Object.keys(PLANTS).map((el) => ({ el, at: 2, to: PLANTS[el].name })) }),
  // 石垒: stone. Nothing pours into it; what stays on it sinks in slowly, so it has to be kept wet (or hot, or charged) for a while
  stone: material('stone', { shuns: ['steam'], hold: 2, fade: 0.12, seep: 0.3, store: 6, leak: 0.03, turns: ELS.map((el) => ({ el, at: 3, to: DEVICES[el].name })) }),
  // 滚石: a carrier. Nothing gets in, but what it has rolled through stays on it a long time
  rock: material('rock', { shuns: ['steam'], hold: { ...PASS, _: 2.5 }, fade: 0.06 }),
  // 晶石: an element bound in stone. It holds more than a boulder picks up, and keeps it longer
  gem: material('gem', { shuns: ['steam'], hold: { ...PASS, _: 4 }, fade: 0.03 }),
  // 木梁 / wooden bridges: a flame on dry timber grows and eats into it; four seconds of that and it gives way. Water (or frost) on it meets the fire first
  wood: material('wood', { only: ['fire', 'water', 'ice', 'wind', 'stone'], hold: { ...PASS, _: 1 }, fade: { fire: -0.5, _: 0.25 }, feeds: { fire: 1 }, store: 9, turns: [{ el: 'fire', at: 4, to: 'ash' }] }),
  // a grown plant: it has become what it is for good, but its leaves still carry what lands on them
  plant: material('plant', { shuns: ['steam'], hold: { ...PASS, _: 1 }, fade: 0.25 }),
  // 岩嶂: stone through and through. Nothing drives that out
  wall: material('wall', { own: 'stone', shuns: ['steam'], hold: 1, fade: 0.2, store: 20, proof: 1 }),
};
// a core, a device: it lives on its own element — more of it and it grows, the element that undoes it drains it, with none left it is a seat (a block) again.
// A splash smaller than 1 does nothing to it either way: it takes an orb, rain, a river or standing in a fire.
// An element that does nothing to its own lies inside beside it and drains only slowly: that is its temper (vessel.temper), and it goes out with every shot
const CORE = {}, DEVICE = {};
for (const el of ELS) { CORE[el] = turned(el, 'seat'); DEVICE[el] = el === 'stone' ? MATS.wall : turned(el, 'block'); }
/** the material of a kind of piece */
export const matOf = (D) => (D.mat === 'core' ? CORE[D.el] : D.mat === 'device' ? DEVICE[D.el] : MATS[D.mat]);

// ── what the ground is made of ──
// Nothing gets into the ground: it only carries — water, ice, fire, lightning, undergrowth, steam. Wind and stone do not lie on it, they act on what does.
// Turf is the one fire spreads over; open water takes no water and nothing green, frost spreads over it, and whatever current reaches it runs through it
const GROUND = { hold: { ...PASS, _: 6 } };
export const TERRAIN = {
  turf: material('turf', { ...GROUND, fade: { water: 0.3, ice: 0.3, fire: 0.5, volt: 0.9, flora: 0.2, steam: 0.45 }, creep: { fire: 0.5 } }),
  soil: material('soil', { ...GROUND, fade: { water: 0.3, ice: 0.3, fire: 0.8, volt: 0.9, flora: 0.25, steam: 0.45 } }),
  pond: material('pond', { ...GROUND, shuns: ['water', 'flora'], fade: { fire: 6, volt: 0.9, steam: 0.45, _: 0.3 }, creep: { ice: 0.5 } }),
};
/** the elements open water keeps lying on it by itself (anything else is only passing through) */
export const POND_KEEPS = { ice: 1, volt: 1, steam: 1 };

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
