// What pieces are made of — 霁野's recipe book. The rules of combining (matching a pair, naming and pricing the result, blueprints, soaking)
// are the framework's; this file is the content: which pairs, what the result is, what it is called.
//
// Every tower is a blueprint. Five simple pieces (kinds.js: 元构件) and seven elements are all there is to start from:
//   灵座 + element → core        石垒 + element → device (stone: 岩嶂)        灵芽 + element → plant        滚石 + element → that boulder
// and on top of those: core + core → 双核, anything that deals an element + a second element → 嵌纹, boulder + boulder → 巨岩.
// The towers keep the names they always had (BOOK.name): 'fire' is what the book calls 灵座 + 炎.
//
// One book answers every way a combination comes about:
//   an element orb or a card put onto a piece in the field   game.js   (the `fuse` deed) — how towers are normally built
//   an element of the world sinking into a piece             game.js   (soakPiece — only rules with `need`)
//   a blueprint drawn up in the workshop                     ui.js     (the framework's Bench) — a finished thing as one card
// An element has no price of its own: putting it to something costs what the result is worth more than what it was put to (each rule's `fee`),
// so a tower costs the same whichever way it comes about.
import { Recipes, blueprintOf, elem, elemOf, isElem, join, pairReaction } from '@ningine/gameplay';
import { PIECES, CORES, DEVICES, PLANTS, ROSTER } from './kinds.js';
import { PIECE_INFO, RX_NAMES } from './codex.js';

export const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];
export const EL_NAME = { fire: '炎', water: '水', volt: '雷', ice: '冰', wind: '风', stone: '岩', flora: '草' };
/** what setting a second element into a finished piece costs */
export const ESSENCE = 30;
/** a second element rides on a blow at this share of its damage, and on the same enemy no sooner than this many seconds apart */
export const RIDER = { share: 0.35, gap: 1.6 };

// an element has no price of its own: each rule says what its work costs
const ESS = Object.fromEntries(ELS.map((el) => [elem(el), { el, cost: 0 }]));
const shape = (D) => ({ mass: D.mass, half: D.half, footR: D.footR });
/** a compound that is the thing it was made from with something more to it: a copy under its own name, priced by what went in */
const from = (a, m, more) => ({ ...a, ...more, kind: m.out, cost: undefined });
/** a plant: the bud's body unless the table gives its own; `plain` ones (蜜露花) deal no element */
const plant = (bud, e, m) => { const { name, plain, cost, ...T } = PLANTS[e.el]; return { ...shape(bud), ...T, kind: m.out, form: m.out, plant: m.out, ...(plain ? {} : { el: e.el }), icon: plain ? 'seed' : e.el, tags: plain ? ['plant'] : ['plant', 'caster'] }; };

export const BOOK = new Recipes({ describe: (t) => (isElem(t) ? ESS[t] : PIECES[t]) })
  // ── the towers: a simple piece and an element ──
  // 核心: an element set in a seat. An empty seat left where an element keeps landing takes it up by itself
  .rule({ id: 'core', base: 'seat', add: '@', need: 5, fee: (s, e) => CORES[e.el].cost - s.cost, make: (s, e, m) => ({ ...shape(s), ...CORES[e.el], cost: undefined, kind: m.out, form: m.out, el: e.el, icon: e.el, turret: true, tags: ['core', 'caster'] }) })
  // 装置: an element worked into a block — it stops being a block and becomes a thing that reshapes the ground around it; stone in stone is the wall 岩嶂
  .rule({ id: 'device', base: 'block', add: '@', fee: (b, e) => DEVICES[e.el].cost - b.cost, make: (b, e, m) => { const { name, cost, ...T } = DEVICES[e.el]; return T.wall ? { ...T, kind: m.out, form: m.out, el: e.el, icon: e.el, struct: true, tags: [] } : { ...shape(PIECES.seat), ...T, kind: m.out, form: m.out, el: e.el, dev: m.out, icon: e.el, turret: true, tags: m.out === 'pod' ? ['device'] : ['device', 'caster'] }; } })
  // 植物: a bud grows into what it is watered with. Fire, frost, wind and flora it will take from the field; dew (蜜露花) has to be given
  .rule({ id: 'plant', base: 'bud', add: ['@fire', '@ice', '@wind', '@flora'], need: 3, fee: (b, e) => PLANTS[e.el].cost - b.cost, make: plant })
  .rule({ id: 'dew', base: 'bud', add: '@water', fee: (b, e) => PLANTS[e.el].cost - b.cost, make: plant })
  // 元素滚石: loose stone takes on the first element it meets — a splash, a patch on the ground, a river, lava
  .rule({ id: 'imbue', base: '#rock', add: '@', need: 1, fee: 15, make: (a, e, m) => from(a, m, { tags: [], el: e.el, imbue: e.el }) })
  // ── things made of made things ──
  // 空座: a second, empty seat put onto a core — then an element set in that seat makes the two a twin (written as the twin: 炎+空座 + 雷 → 炎+雷)
  .rule({ id: 'spare', base: '#core', add: 'seat', ordered: true, when: (a) => !a.rider, make: (a, s, m) => from(a, m, { tags: ['spare', 'caster'], spare: true, hp: Math.round((a.hp + s.hp) * 0.8) }) })
  .rule({ id: 'fill', base: '#spare', add: '@', when: (a, e) => e.el !== a.el, fee: (a, e) => CORES[e.el].cost - PIECES.seat.cost, out: (x, y, a, e) => join(a.base, e.el) })
  // 双核: two cores on one pedestal. Both go on shooting, each at its own pace; the one that stood there first keeps the look and the lead.
  // If either had an element set into it, the twin keeps it: (炎+冰纹) + 雷 and 炎 + (雷+冰纹) are both written 炎+雷+冰纹, the same thing as inlaying the twin afterwards
  .rule({ id: 'twin', base: '#core', add: '#core', when: (a, b) => { const r = a.rider || b.rider; return a.el !== b.el && !(a.rider && b.rider) && r !== a.el && r !== b.el; },
    out: (x, y, a, b) => { const r = a.rider || b.rider, two = join(a.rider ? a.base : x, b.rider ? b.base : y); return r ? join(two, elem(r)) : two; },
    make: (a, b, m) => from(a, m, { tags: ['twin', 'caster'], el2: b.el, twin: b.kind, hp: Math.round((a.hp + b.hp) * 0.8) }) })
  // 嵌纹: a second element set into anything that deals one of its own — every blow carries it too
  .rule({ id: 'inlay', base: '#caster', add: '@', fee: ESSENCE, when: (a, e) => !a.rider && e.el !== a.el && e.el !== a.el2,
    make: (a, e, m) => from(a, m, { tags: [...a.tags, 'inlaid'], rider: e.el }) })
  // 巨岩: two boulders made one
  .rule({ id: 'giant', base: 'boulder', add: 'boulder', make: (a, b, m) => from(a, m, { ...shape({ mass: 18, footR: a.footR * 1.5 }), radius: a.radius * 1.5, kinetic: 1.6 }) });
PIECES.boulder.tags = ['rock'];
// the names the towers go by
for (const el of ELS) { BOOK.name(join('seat', elem(el)), el); BOOK.name(join('block', elem(el)), DEVICES[el].name); if (PLANTS[el]) BOOK.name(join('bud', elem(el)), PLANTS[el].name); }
BOOK.name('boulder+boulder', 'giant');

/** the definition of any kind of piece: a simple piece, or what the book makes of a combination */
export const pieceDef = (kind) => BOOK.info(kind);
/** the second element a kind shows, if it has one (for a card's second badge) */
export const secondEl = (D) => D.el2 || D.rider || null;
/** something a player put together: neither a simple piece nor one of the towers every hand may hold */
const NAMED = new Set(ROSTER);
export const isCustom = (kind) => !NAMED.has(kind) && !!BOOK.info(kind);
/** how a kind is put together, in the order it was built up */
export const recipeOf = (kind) => blueprintOf(BOOK, kind);

// ── names ──
/** what the book makes under a name of its own that is in no hand */
const INFO = new Map([['giant', { name: '巨岩', desc: '两颗滚石并成的巨石：更大、更重，弹出去撞得狠得多，风和爆炸也更难推动它。和滚石一样，碰到哪种元素就带上哪种。' }]]);
const rxOf = (a, b) => { const rx = pairReaction(a, b); return rx ? RX_NAMES[rx] : null; };
/** {name, desc} of any kind: written by hand for what a hand can hold, put together for what a player makes */
export function pieceInfo(kind) {
  let I = PIECE_INFO[kind] || INFO.get(kind); if (I) return I; const D = BOOK.info(kind); if (!D || !D.rule) return { name: String(kind), desc: '' };
  const B = pieceInfo(D.base), n = EL_NAME;
  if (D.rule.id === 'twin') { const rx = rxOf(D.el, D.el2); I = { name: n[D.el] + n[D.el2] + '双核', desc: `${B.name}与${pieceInfo(D.add).name}合在一座基座上：两种攻击各自冷却、各自出手，共用一处落脚点和地脉，一次升级两边都涨。${rx ? `两发打在同一个敌人身上就是「${rx}」。` : ''}` }; }
  else if (D.rule.id === 'spare') I = { name: B.name + '·空座', desc: `${B.name}旁边多了一个空灵座：再给它一种别的元素，两座就并成双核。在那之前，它还是一座${B.name}。` };
  else if (D.rule.id === 'inlay') { const x = n[D.rider], rx = rxOf(D.el, D.rider), rx2 = D.el2 && rxOf(D.el2, D.rider); I = { name: x + '纹' + B.name, desc: `嵌了一枚${x}元素的${B.name}：它的每次命中都会再附上一层${x}（另加 ${Math.round(RIDER.share * 100)}% 伤害），同一个敌人 ${RIDER.gap} 秒一次。${rx ? `一出手就是「${rx}」${rx2 && rx2 !== rx ? `和「${rx2}」` : ''}。` : ''}` }; }
  else { const x = n[D.imbue], trail = { fire: '余火', water: '水洼', ice: '冰面' }[D.imbue]; I = { name: x + '纹' + B.name, desc: `沾了${x}元素的${B.name}：撞中敌人时炸开一圈${x}伤害${trail ? `，滚过的地方留下${trail}` : ''}。照样可以弹射。战场上的${B.name}碰到哪种元素，就带上哪种。` }; }
  INFO.set(kind, I); return I;
}
/** what a term is called on the workbench: a piece by its name, an element as itself */
export const termName = (t) => (isElem(t) ? EL_NAME[elemOf(t)] + '元素' : pieceInfo(t).name);
/** a kind's recipe in words: 灵座 + 炎元素 */
export const recipeText = (kind) => { const bp = recipeOf(kind); return [bp.base, ...bp.adds].map(termName).join(' + '); };

// ── what a player holds, and keeps ──
/** how many blueprints a player may keep */
export const BP_SLOTS = 6;
/** how many cards a hand holds (every element comes along besides) */
export const HAND_SLOTS = 7;
/** the hand a player starts from: the five simple pieces — with the seven elements, everything else can be put together in the field */
export const BASE_HAND = ['seat', 'block', 'bud', 'boulder', 'plank'];
/** what a workbench has to work with: every element, then every piece that goes into something (a timber goes into nothing) */
export const STOCK = [...ELS.map(elem), ...ROSTER.filter((k) => k !== 'plank')];
/** a stored blueprint is the kind it makes: is it (still) one a player may keep? */
export const keepable = (kind) => typeof kind === 'string' && isCustom(kind);

// ── the recipes as the codex tells them ──
/** the table every tower comes from: a row for each simple piece, a column for each element */
export const GRID = { rows: ['seat', 'block', 'bud', 'boulder'], cell: (base, el) => { const m = BOOK.combine(base, elem(el)); return m ? m.out : null; } };
/** the rest: [base, add] to draw, and what to say */
export const RECIPE_INFO = [
  { id: 'twin', ex: ['fire', 'volt'], name: '核心 + 灵座 + 元素 → 双核', desc: '往一座核心上再叠一个灵座，给空座一种别的元素：两座并成一座，两种攻击照常各打各的，只占一个位置——一朵地脉花、一块垫高的石垒，现在够两座核心用。原来站着的那座是主核。手里有现成的核心牌，直接拖到另一座核心上也一样。' },
  { id: 'inlay', ex: ['fire', '@volt'], name: '成品 + 元素 → 嵌纹', desc: '给会出元素伤害的核心、装置、植物再加一种别的元素，它每次命中都多附一层：炎核嵌雷，一发就是超载；泉眼嵌冰，范围里的敌人直接冻住。双核也能再嵌一枚。每枚 ' + ESSENCE + ' 灵力。' },
  { id: 'giant', ex: ['boulder', 'boulder'], name: '滚石 + 滚石 → 巨岩', desc: '把滚石拖到另一颗滚石上：并成一颗巨岩，更大更重，弹出去撞得更狠。巨岩同样会沾上元素。' },
];
