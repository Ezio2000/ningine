// Elemental evolution — 霁野's matter. The rules are the framework's `evolve`; this file is the content: what everything in the world is made of,
// and so what the elements can do to it.
//
// Nothing is put together by hand. A player has simple pieces and element orbs; an orb is thrown at the ground, lets go of a set amount there
// and is gone. From then on the element is the world's, and the world has four laws for it — the same four for a seat, a river, a boulder and
// whatever comes up out of the black water:
//   相遇   where two elements meet they use each other up, one becomes the other, wind throws the other wider, stone binds it into a crystal.
//          What a meeting leaves is an element again (steam, meltwater, ice), so one meeting sets off the next
//   传递   what clings to a thing passes to what it touches, and is gone from it; fire and steam go with the wind; lightning runs through whatever is wet
//   蔓延   an element moves on over matter that feeds it: fire over turf, frost over open water
//   质变   whatever takes in enough of one element becomes something else, and from then on holds that element and no other
//
// Nothing here is told apart by what kind of thing it is. Two things differ under the elements in two ways only, and both are written in this file:
//   - the numbers of what they are made of (a boulder hands on all it carries because rock passes 1; a beam burns because it is made of
//     what fire turns into fire; a finished core shrugs off a splash because its matter is proof against 1)
//   - being a source. A source brings an element forth out of nothing, and that is the one privilege there is: everything else only carries
//     elements or turns one into another. Who is a source is said here (`source: true` on a material, and SOURCES below) and nowhere else:
//       an element orb · the land (river, lava) and its weather (rain, cold, lightning) · a core, a device, a grown plant: of its own element ·
//       an elemental creature: of its own element · some of what a level sets down (a brazier, a vent, a charged bough, a singing crystal …: SCENERY)
//
// What the pieces make of that:
//   灵座 drinks anything      3 of an element inside → that element's core. More of it: the core grows (9, 17). Driven out of it: an empty seat again.
//                             Any other element meets that one, or clings to the outside of it a while and does nothing
//   石垒 lets things in slowly  kept wet (or hot, or charged…) long enough → that element's device; stone into stone is 岩嶂
//   灵芽 drinks like a seat     2 inside → the plant of that element
//   滚石 takes nothing in       but carries what it rolled through, and leaves it on what it touches next
//   晶石                        what stone made of an element lying about: a small boulder full of it, to roll or sling; empty, it crumbles
//   木梁 and wooden bridges     are made of what fire turns into fire: alight, the wood goes to flame unit for unit until none is left
//   the ground                 turf has a little to burn in it, anything holds a puddle or a sheet of ice or a cloud of steam; a river is a puddle that never runs dry,
//                             lava a fire that never burns out, a frozen lake a sheet of ice — and each meets what falls on it like any other
//   a level's scenery          a keg is packed with fire, a mushroom is green, a bough gathers a charge: what the elements do to them is the same table (SCENERY)
//   the living                 only a surface: what clings to a creature meets what reaches it next, by the same table as everything else
import { material as matter, DERIVED } from '@ningine/gameplay';
import { KINDS, PIECES, DEVICES, PLANTS, ELS } from './kinds.js';
import { BALANCE as B } from './balance.js';
import { PIECE_INFO } from './codex.js';

export { ELS };
export const EL_NAME = { fire: '炎', water: '水', volt: '雷', ice: '冰', wind: '风', stone: '岩', flora: '草', steam: '汽' };
/** an element orb — a source: what it costs, how much it lets go of, and how far that reaches from where it lands */
export const ORB = B.orb;
/** an orb as something held in the hand, beside the cards (which are kinds of piece): '@fire' */
export const orb = (el) => '@' + el;
/** the element of an orb held in the hand (null for a card) */
export const orbOf = (k) => (typeof k === 'string' && k.charCodeAt(0) === 64 ? k.slice(1) : null);
/** the hand: the five simple pieces. With the seven orbs, everything else comes about in the field */
export const BASE_HAND = ['seat', 'block', 'bud', 'boulder', 'plank'];

/**
 * Lightning runs through whatever is wet (the framework's RUNS: water, and cloud). How far a wet thing carries it across a gap to the next wet thing
 * is a number of its matter like any other: a metre and a half for whatever stands or walks, further over the ground (GROUND). There is no other
 * way to conduct: a soaked beam, a drenched creature, a ward of water, a pool of the mire and a puddle all do it because they are wet
 */
const CONDUCT = { volt: B.matter.conduct };
const material = (name, d) => matter(name, { conduct: CONDUCT, ...d });

// ── what pieces are made of ──
// What only comes of other elements (steam, something quickened, a freeze: DERIVED) clings to nothing hard: what a meeting leaves of these on a piece goes back into the world around it.
// Wind and stone never lie on anything hard (hold 0): they do their work as they arrive — unless the thing drinks them (a seat, a block, a bud).
const PASS = { wind: 0, stone: 0 };
/** what fire eats: there is this much of it in a beam (fire eats two tenths a second, wherever it finds it: five seconds), and in a patch of turf */
const WOOD = B.matter.wood, GRASS = B.matter.grass;
/** how a flame lies on what is green all through (timber, a mushroom): it eats in, and holds — lighting whatever touches it — for as long as there is some of that left */
const BURNS = { fade: { fire: 0.1, _: 0.25 }, pass: 0.25 };
// a core, a device: it has become its element. It lives on its store of it — more and it grows, the element that undoes it drains it, with none left it is a seat
// (a block) again — and it is a source of it: what it shoots it makes. A splash smaller than 1 does nothing to it either way: it takes an orb, rain, a river or
// standing in a fire. There is room in it for its own element and for no other: what else gets at it meets that one, or lies on it — frost slows it, wet it is live —
// and is gone after a while
const turned = (el, spent) => material(spent + ':' + el, { own: el, source: true, shuns: DERIVED, hold: 1, fade: 0.1, pour: 0.5, store: { [el]: B.growth.store, _: 0 }, steps: B.growth.steps, spent, proof: B.growth.proof });
const MATS = {
  // 灵座: made to be filled. What its surface cannot hold pours in, and the rest follows; a little that is not added to drains away again
  seat: material('seat', { shuns: DERIVED, hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: B.growth.store, leak: 0.1, turns: ELS.map((el) => ({ el, at: B.growth.turnAt.seat, to: el })) }),
  // 灵芽: drinks as a seat does, but only what a plant can come of
  bud: material('bud', { only: Object.keys(PLANTS), hold: 1, fade: 0.1, pour: 1, seep: 0.5, store: 6, leak: 0.08, turns: Object.keys(PLANTS).map((el) => ({ el, at: B.growth.turnAt.bud, to: PLANTS[el].name })) }),
  // 石垒: stone. Nothing pours into it; what stays on it sinks in slowly, so it has to be kept wet (or hot, or charged) for a while
  stone: material('stone', { shuns: DERIVED, hold: 2, fade: 0.12, seep: 0.3, store: 6, leak: 0.03, turns: ELS.map((el) => ({ el, at: B.growth.turnAt.block, to: DEVICES[el].name })) }),
  // 滚石: a carrier. Nothing gets in, but what it has rolled through stays on it a long time — and it hands on all of it at a touch
  rock: material('rock', { shuns: DERIVED, hold: { ...PASS, _: 2.5 }, fade: 0.06, pass: 1 }),
  // 晶石: an element bound in stone — any element, steam and a freeze too. It holds more than a boulder picks up, and keeps it longer
  gem: material('gem', { hold: { ...PASS, _: 4 }, fade: 0.03, pass: 1 }),
  // 木梁 / wooden bridges: made of what fire turns into fire. A flame on it eats in, two tenths a second as it does anywhere, and what it has turned comes out as
  // more flame (there is no room for fire in solid wood) — so the flame holds, and lights what the beam touches, for as long as there is wood. Then it is ash.
  // Water (or frost) on it meets the fire first
  wood: material('wood', { ...BURNS, only: ['fire', 'water', 'ice', 'wind', 'stone'], own: 'flora', made: { flora: WOOD }, store: { flora: WOOD, _: 0 }, hold: { ...PASS, _: 1 }, spent: 'ash' }),
  // a plant that makes no element of its own (蜜露花): its leaves still carry what lands on them
  plant: material('plant', { shuns: DERIVED, hold: { ...PASS, _: 1 }, fade: 0.25 }),
  // 岩嶂: stone through and through, and a source of it (it bites back with stone). Nothing drives that out
  wall: material('wall', { own: 'stone', source: true, shuns: DERIVED, hold: 1, fade: 0.2, store: { stone: B.growth.store, _: 0 }, proof: B.growth.proof }),
};
const CORE = {}, DEVICE = {}, PLANT = {};
for (const el of ELS) { CORE[el] = turned(el, 'seat'); DEVICE[el] = el === 'stone' ? MATS.wall : turned(el, 'block'); }
// a grown plant has become its element for good, and is a source of it (the flame of 焰蕊花, the rime of 雾凇花, the gust in a 絮球草)
for (const el in PLANTS) if (!PLANTS[el].plain) PLANT[el] = material('plant:' + el, { own: el, source: true, shuns: DERIVED, hold: { ...PASS, _: 1 }, fade: 0.25 });
/** the material of a kind of piece */
export const matOf = (D) => (D.mat === 'core' ? CORE[D.el] : D.mat === 'device' ? DEVICE[D.el] : D.mat === 'plant' ? PLANT[D.el] || MATS.plant : MATS[D.mat]);

// ── what the ground is made of ──
// Nothing gets into the ground to stay: it only carries — water, ice, fire, lightning, undergrowth, steam. Wind and stone do not lie on it, they act on what does.
// Turf has grass in it: fire that gets at it turns it to more fire, which is why a fire holds on grass, and moves on over it — until the grass there is burnt.
// A liquid has nothing hidden: what it is made of lies open, and whatever falls on it meets that at once. Fire on the river is steam, lightning on it is live water, green
// in it sprouts seeds, frost on it is a floe (and the freeze moves on over open water); water on lava is steam, lightning on lava goes off. And it is a source: what was
// used up of it wells back. A lake that is frozen over is the other way about — a sheet of ice lies there, and where that is melted through is open water, for as long
// as the meltwater lies in the hole.
// What lies on it, it hands to whatever stands in it half a unit a round — lightning nearly a whole one: it does not seep, it runs — but no freeze: that is
// frozen fast to where it is
const GROUND = { hold: { ...PASS, _: 6 }, pass: { volt: 0.9, frozen: 0, _: 0.5 }, conduct: { volt: B.matter.groundConduct } };
/** how fast a freeze thaws where it lies on the ground */
const THAW = B.matter.thaw;
/** how much of itself a liquid has to meet what falls on it at any one place (as much as an orb of anything could use up), and how thick a lake's ice is */
const POOL = B.matter.pool, SHEET = B.matter.sheet;
const WANES = { ice: 0.3, volt: 0.9, steam: 0.45, frozen: THAW, _: 0.3 };
/** by what is there: 'turf' | 'soil', or the kind of liquid that lies there ('water' | 'lava'), or — a liquid that is frozen over — 'ice' */
export const TERRAIN = {
  turf: material('turf', { ...GROUND, fade: { ...WANES, fire: 0.5, flora: 0.2 }, creep: { fire: 0.5 }, made: { flora: GRASS }, store: { flora: GRASS, _: 0 } }),
  soil: material('soil', { ...GROUND, fade: { ...WANES, fire: 0.8, flora: 0.25 } }),
  water: material('river', { ...GROUND, own: 'water', source: true, wells: 1, made: { water: POOL }, hold: { ...GROUND.hold, water: POOL }, fade: { ...WANES, water: 0 }, creep: { ice: 0.5, frozen: 0.5 } }),
  lava: material('lava', { ...GROUND, own: 'fire', source: true, wells: 1, made: { fire: POOL }, hold: { ...GROUND.hold, fire: POOL }, fade: { ...WANES, fire: 0 } }),
  ice: material('tarn', { ...GROUND, own: 'ice', made: { ice: SHEET }, fade: { ...WANES, ice: 0, fire: 0.8 } }),
};

// ── what the living are made of ──
// (Some are made of something else, and that is all there is to them: FLESHES, below)
// Flesh has no inside: elements only cling to it, a couple of units at most, and wear off in ten seconds or so. Wind, stone and steam do not stay on it at all:
// they do what they do as they arrive. A freeze is not rubbed off on anyone, and goes the fastest (how stiff it holds something alive, and for how long, is the creature's
// own: enemies.js). A creature that is an element by nature wears a coat of it, and is a source of it: what it hands on or loses of that wells up again
const FLESH = material('flesh', { hold: { ...PASS, steam: 0, _: 2 }, fade: { fire: 0.12, volt: 0.15, frozen: 0.5, _: 0.1 }, pass: { frozen: 0, _: 0.5 } }), ELEMENTAL = {};
for (const el of ELS) ELEMENTAL[el] = material('flesh:' + el, { ...FLESH.def, own: el, source: true, wells: 0.4, made: { [el]: 1 }, hold: { ...FLESH.def.hold, [el]: 1 }, fade: { ...FLESH.def.fade, [el]: 0 } });

// ── what a ward is made of ──
// A ward is no rule of its own: it is a thick coat of one element worn outside the flesh — matter, like everything else — and while any of it is left,
// what reaches the wearer reaches the coat instead. So what wears a ward down is the one table: water puts out twice its measure of a ward of fire
// (and the steam is the world's), fire melts a ward of ice, lightning in a ward of water wears both away, fire eats a ward of green, wind tears
// half its measure off any of them and throws it at whoever stands near, stone binds as much into a crystal. More of its own element only mends it.
// Nothing on that table touches stone: a ward of stone is rock, and goes the way rock goes — by being struck (BRITTLE, below).
// It hands nothing on (pass 0) — but lightning runs through it while it is wet, as through anything wet — and does not wear off by itself; what else lands on it lies there a little while, as on any hard thing
const WARDS = {};
/** the matter of a ward of `el`, `units` thick */
export const wardOf = (el, units) => WARDS[el + units] || (WARDS[el + units] = material('ward:' + el, { shuns: DERIVED, hold: { _: 2, [el]: units, ...PASS }, fade: { _: 0.2, [el]: 0 }, pass: 0 }));
/** how much of a ward a heavy blow knocks off (a number of the matter, as hardness is: ice and rock are brittle, the rest gives). What is knocked off is not gone: it lands round the wearer */
const BRITTLE = B.creature.brittleWard;
export const brittle = (el) => BRITTLE[el] ?? BRITTLE.other;

// ── what a level sets down is made of ──
// Each of these is matter like the rest: a vessel in the exchange (fixture.js), whose state — is it lit, is it charged, is it awake, is it spent — is nothing but what it
// holds. None of them has a rule of its own for an element that reaches it; what they are for is what they do with what they hold (levels/region.js, mech.js).
/** a level's scenery that drinks: what its bark, shell or skin cannot hold goes in, and meets what is there */
const DRINKS = { shuns: DERIVED, hold: { ...PASS, _: 1 }, fade: 0.25, pour: 1 };
export const SCENERY = {
  // 火药桶: packed with fire. A little more of it and it goes off; water puts that fire out from within, and then it is a dud
  powder: material('powder', { ...DRINKS, own: 'fire', made: { fire: 5 }, store: { fire: 8, _: 0 }, turns: [{ el: 'fire', at: 5.2, to: 'blast' }] }),
  // 火盆: a bowl of fire that keeps itself alight. Water and frost put it down, and it takes a while to flare up again
  coals: material('coals', { shuns: DERIVED, own: 'fire', source: true, wells: 0.5, made: { fire: 4 }, hold: { ...PASS, fire: 4, _: 1 }, fade: { fire: 0, _: 0.25 } }),
  // 燃素喷口: the mountain's fire, while the tide presses it up
  vent: material('vent', { shuns: DERIVED, own: 'fire', source: true, wells: 2, hold: { ...PASS, fire: 3, _: 1 }, fade: { fire: 0.5, _: 0.25 }, pass: 0 }),
  // 雷樱: gathers a charge. Water on its bark lets that run out (as out of anything wet), lightning fills it up
  bough: material('bough', { ...DRINKS, own: 'volt', source: true, wells: 0.5, made: { volt: 3 }, store: { volt: 6, _: 0 } }),
  // 弹伞菇: green through and through, so lightning quickens it, fire eats it down to nothing, water makes seeds of it — and it grows again
  cap: material('cap', { ...DRINKS, ...BURNS, own: 'flora', source: true, wells: 0.15, made: { flora: 2 }, shuns: ['steam', 'frozen'], hold: { ...PASS, volt: 0, _: 1 }, store: { flora: 2, quicken: 3, _: 0 }, leak: { quicken: 0.3, _: 0 } }),
  // 风场: a standing current of air. Wind let go in it feeds it; it takes up fire, water, frost and lightning as any moving air does, and hands them to whatever it throws
  draft: material('draft', { only: ['wind', 'fire', 'water', 'ice', 'volt'], own: 'wind', source: true, wells: 1, made: { wind: 2 }, store: { wind: 6, _: 0 }, leak: { wind: 0.5, _: 0 }, hold: 3, fade: 0.1, pass: 1 }),
  // 棱镜: keeps what reaches it, whole, until its light carries it off
  lens: material('lens', { hold: { ...PASS, _: 4 }, fade: 0, pass: 0 }),
  // 共鸣水晶: solid with its element. What else gets in meets that
  crystal: Object.fromEntries(ELS.map((el) => [el, material('crystal:' + el, { ...DRINKS, own: el, source: true, wells: 1, made: { [el]: 3 }, store: { [el]: 3, _: 0 } })])),
  // 黑泥: the deep's ooze, black water standing on dead ground — a puddle that is a source: whatever is done to it is done to water, and the deep presses more up.
  // (It is thick: it parts with a quarter of a unit a round to the feet that wade it, where a puddle parts with half)
  mire: material('mire', { shuns: DERIVED, own: 'water', source: true, wells: 0.1, made: { water: 2 }, hold: { ...PASS, water: 2, _: 1 }, fade: { water: 0, _: 0.3 }, pass: 0.25 }),
  // standing stones: they carry what clings to them, as any rock does
  rock: MATS.rock,
};
/**
 * What walks and is not made of flesh. Nothing else is said about these anywhere: what they do is what their matter does.
 *   straw    green lies open all over it, and there is no more where that came from: fire on it burns as it does in grass or timber, and flies off as sparks; water on it sprouts seeds, lightning quickens it — and it sheds on what it brushes past
 *   powder   what is in a keg: a little more fire inside and it goes off, water puts it out from within
 *   sponge   takes up whatever it is given, keeps it, and hands all of it to the next thing it touches
 */
export const FLESHES = {
  straw: material('straw', { ...FLESH.def, made: { flora: B.matter.straw }, hold: { ...FLESH.def.hold, flora: B.matter.straw }, fade: { ...FLESH.def.fade, flora: 0, fire: BURNS.fade.fire }, pass: { ...FLESH.def.pass, flora: 0.2 } }),
  powder: material('powder:flesh', { ...SCENERY.powder.def }),
  sponge: material('sponge', { ...FLESH.def, hold: { ...PASS, steam: 0, _: 6 }, fade: { frozen: 0.5, _: 0 }, pass: { frozen: 0, _: 1 } }),
};
/** what a creature is made of (el: the element it is by nature, if any; flesh: what it is made of instead of flesh, if it is) */
export const fleshOf = (el, flesh) => (el ? ELEMENTAL[el] : flesh ? FLESHES[flesh] : FLESH);

// ── what a ley blossom gives ──
/** a ley blossom is a source of one element: while a wave is on and it stands, it gives `units` of it every `every` seconds to whatever touches it — what stands within `reach` of it, and whoever is trampling it */
export const LEY = B.ley;

// ── what else stands in the exchange ──
/** a whirlwind: moving air takes up fire, water, frost or lightning, holds it while it turns, and hands it to whatever it turns over */
export const AIR = material('air', { only: ['fire', 'water', 'ice', 'volt'], hold: 3, fade: 0.1, pass: 1 });
/** a bloom seed: a knot of green. It keeps what it is given, and fire or lightning reaching it meets that green like anywhere else (fire eats it, lightning quickens it) */
export const SEED = material('seed', { only: ['flora', 'fire', 'volt', 'quicken'], hold: 8, fade: 0, pass: 0 });

// ── what a release throws about ──
/**
 * Wind let go at a point is a gust: it throws what is loose away from there — bodies and whatever walks alike — by how much of it was let go.
 * {out, up}: the shove one unit gives something of unit mass, at the centre (an orb's four units: 7 out, 4.5 up). Whoever lets it go: game.release
 */
export const GUST = { wind: B.gust };

// ── sources ──
/**
 * Every source there is that is not a material: its name, and the elements it may make. (A material that is a source — a river, lava, a core, a device, a plant,
 * a wall, an elemental's flesh, some scenery — makes its own element, under its own name.) A level adds its weather with `game.source(name, els)`: nothing makes
 * an element that is not in the exchange's list of sources at the end of the day (tools/test/evolve.cjs reads that list, and the sums).
 */
export const SOURCES = { orb: null };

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
