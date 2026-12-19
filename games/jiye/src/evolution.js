// Elemental evolution — 霁野's matter. The rules (an element clings, reacts, sinks in, and at a threshold the thing is something else) are the
// framework's `evolve`; this file is the content: what everything in the world is made of, and so what the elements can do to it.
//
// Nothing is put together by hand. A player has simple pieces and element orbs; an orb is thrown at the ground, lets go of a set amount there
// and is gone. From then on the element is the world's: it clings to whatever it reached, passes from one thing to the next where they touch,
// travels downwind, meets other elements — and whatever takes in enough of it becomes something else:
//   灵座 drinks anything      3 of an element inside → that element's core. More of it: the core grows (9, 17). Driven out of it: an empty seat again
//   石垒 lets things in slowly  kept wet (or hot, or charged…) long enough → that element's device; stone into stone is 岩嶂
//   灵芽 drinks like a seat     2 inside → the plant of that element
//   滚石 takes nothing in       but carries what it rolled through, and leaves it on what it touches next
//   木梁 and wooden bridges     fire feeds on them until they give way; water puts it out
//   the ground                 turf catches fire and passes it on, anything holds a puddle or a sheet of ice, open water freezes over
// The same holds for what the level itself brings (rain, a river, lava, cold) and for every shot fired: all of it goes through one exchange (game.js).
import { material } from '@ningine/gameplay';
import { KINDS, PIECES, DEVICES, PLANTS, ELS } from './kinds.js';
import { PIECE_INFO } from './codex.js';

export { ELS };
export const EL_NAME = { fire: '炎', water: '水', volt: '雷', ice: '冰', wind: '风', stone: '岩', flora: '草' };
/** an element orb: what it costs, how much it lets go of, and how far that reaches from where it lands */
export const ORB = { cost: 30, units: 4, r: 2.4 };
/** an orb as something held in the hand, beside the cards (which are kinds of piece): '@fire' */
export const orb = (el) => '@' + el;
/** the element of an orb held in the hand (null for a card) */
export const orbOf = (k) => (typeof k === 'string' && k.charCodeAt(0) === 64 ? k.slice(1) : null);
/** the hand: the five simple pieces. With the seven orbs, everything else comes about in the field */
export const BASE_HAND = ['seat', 'block', 'bud', 'boulder', 'plank'];

// ── what pieces are made of ──
const turned = (el, spent) => material(spent + ':' + el, { own: el, hold: 1, fade: 0.1, pour: 0.5, store: 20, leak: { _: 0.2, [el]: 0 }, steps: [9, 17], spent, proof: 1 });
const MATS = {
  // 灵座: made to be filled. What its surface cannot hold pours in, and the rest follows; a little that is not added to drains away again
  seat: material('seat', { hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: 20, leak: 0.1, turns: ELS.map((el) => ({ el, at: 3, to: el })) }),
  // 灵芽: drinks as a seat does, but only what a plant can come of
  bud: material('bud', { only: Object.keys(PLANTS), hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: 6, leak: 0.08, turns: Object.keys(PLANTS).map((el) => ({ el, at: 2, to: PLANTS[el].name })) }),
  // 石垒: stone. Nothing pours into it; what stays on it sinks in slowly, so it has to be kept wet (or hot, or charged) for a while
  stone: material('stone', { hold: 2, fade: 0.12, seep: 0.3, store: 6, leak: 0.03, turns: ELS.map((el) => ({ el, at: 3, to: DEVICES[el].name })) }),
  // 滚石: a carrier. Nothing gets in, but what it has rolled through stays on it a long time
  rock: material('rock', { shuns: ['wind', 'stone'], hold: 2.5, fade: 0.06 }),
  // 木梁 / wooden bridges: a flame on dry timber grows and eats into it; four seconds of that and it gives way. Water (or frost) on it meets the fire first
  wood: material('wood', { only: ['fire', 'water', 'ice', 'volt'], hold: { _: 1, volt: 6 }, fade: { fire: -0.5, _: 0.25 }, feeds: { fire: 1 }, store: 9, turns: [{ el: 'fire', at: 4, to: 'ash' }] }),
  // a grown plant: it has become what it is for good, but its leaves still carry what lands on them
  plant: material('plant', { shuns: ['wind', 'stone'], hold: 1, fade: 0.25 }),
  // 岩嶂: stone through and through. Nothing drives that out
  wall: material('wall', { own: 'stone', hold: 1, fade: 0.2, store: 20, proof: 1 }),
};
// a core, a device: it lives on its own element — more of it and it grows, the element that undoes it drains it, with none left it is a seat (a block) again.
// A splash smaller than 1 does nothing to it either way: it takes an orb, rain, a river or standing in a fire
const CORE = {}, DEVICE = {};
for (const el of ELS) { CORE[el] = turned(el, 'seat'); DEVICE[el] = el === 'stone' ? MATS.wall : turned(el, 'block'); }
/** the material of a kind of piece */
export const matOf = (D) => (D.mat === 'core' ? CORE[D.el] : D.mat === 'device' ? DEVICE[D.el] : MATS[D.mat]);

// ── what the ground is made of ──
// Nothing gets into the ground: it only carries. Turf is the one that burns (ground.js spreads the fire); open water takes frost and nothing else
const GROUND = { shuns: ['wind', 'stone'], hold: 6 };
export const TERRAIN = {
  turf: material('turf', { ...GROUND, fade: { water: 0.3, ice: 0.3, fire: 0.5, volt: 0.9, flora: 0.2 } }),
  soil: material('soil', { ...GROUND, fade: { water: 0.3, ice: 0.3, fire: 0.8, volt: 0.9, flora: 0.25 } }),
  pond: material('pond', { only: ['ice', 'fire'], hold: 6, fade: { fire: 6, _: 0.3 } }),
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

// The same selection for a live core and a dry-run of an orb. Ties follow the order on the player's hand.
export function primerOf(D, layers) {
  if (!D.turret || D.dev) return null;
  let el = null, most = 0;
  for (const e of ELS) {
    if (e === D.el) continue;
    const n = (layers.out[e] || 0) + (layers.in[e] || 0);
    if (n >= 0.5 && n > most) { el = e; most = n; }
  }
  return el;
}

// A wet surface is a wire. Keep some charge at a junction so it can feed a fork, and at least enough
// to stay live until the next round. The front cannot immediately run backwards into its own wake.
export const conductive = (v) => !v.on('ice') && (v.on('water') > 0.15 || v.on('flora') > 0.15);
export function current(v, next) {
  if (!conductive(v) || !conductive(next) || next.on('volt') >= 0.05) return 0;
  const u = v.on('volt'), reserve = Math.max(u / 4, v.m.fade('volt') * 0.5 + 0.1);
  return Math.max(0, u - reserve);
}

// Only the advancing side of a boundary pays. Each new contact goes through the usual vessel, so a front can
// change its own path (freeze a conductor, thaw a new one, burn up the roots, run out of fuel at a fork).
export function crossing(el, v, next) {
  if (el === 'volt') return current(v, next);
  if (el === 'ice' && next.on('water') > 0.15) return 0.5;
  if (el === 'water' && next.on('flora') > 0.15) return 0.5;
  if (el === 'fire' && (next.on('flora') || next.on('water') || next.on('ice') || next.on('volt'))) return 0.5;
  return 0;
}
