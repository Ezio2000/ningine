// Elements and what they do to each other. There is one table (MEET, below), and everything in a world answers to it — ground, stone, timber,
// the heart of a core, and whatever is alive. What a meeting *means* to the thing it happens on (a burn, a freeze, a blast) is that thing's affair.
/** reactions that keep ticking are one reaction with the one that set them off */
export const TICK_OF = { chargedTick: 'charged', burnTick: 'burning' };

// Meetings — what two elements do to each other, on anything. A vessel asks this table whenever an element arrives where another already lies
// (evolve/vessel.js). A meeting never makes more than went into it: it uses elements up, or turns one into another, unit for unit.
// There are four ways two elements can meet, and what a meeting leaves is an element again — so one meeting can set off the next:
//   {rx, a, b, per, leaves?, product?}   they use each other up: one unit of `a` does away with `per` units of `b`.
//                                        `leaves`: the element `b` turns into as it goes (water into steam, ice into meltwater). It stays where the
//                                        two met if the matter there can carry it; if not, it is handed back to the world.
//                                        `product`: something that is no element (a seed, a blast) — the host puts it into the world
//   {rx, a, b, turns: true, both?, per?} `b` becomes `a` when `a` arrives on it (water freezes under frost); with `both`, also when `b` arrives
//                                        on `a` (anything green fed to a fire). All of it at once — or, with `per`, `per` units for each unit of
//                                        `a`: then what has turned goes on turning the rest for as long as it stays there (a fire in dry leaves
//                                        is all fire in a moment; where the flame cannot stay, the burning goes only as fast as flame gets in)
//   {rx, a, per, moves: true}            `a` never stays: arriving, it lifts `per` units of whatever lies on the surface and throws it wider
//                                        (wind). The host is handed a 'scatter' of that element
//   {rx, a, per, fixes: true}            `a` never stays: arriving, it binds `per` units of whatever lies on the surface into something solid
//                                        (stone). The host is handed a 'crystal' of that element
// Pairs that are not listed lie side by side and do nothing to each other — which is how a puddle comes to be live, or a cloud a thundercloud.
// Two such pairs have a name of their own for what they are together (BESIDE): it is a word for a state, not another rule.
const MEET = {}, MOVER = {};
for (const m of [
  { rx: 'vaporize', a: 'fire', b: 'water', per: 1, leaves: 'steam' },
  { rx: 'melt', a: 'fire', b: 'ice', per: 2, leaves: 'water' },
  { rx: 'frozen', a: 'ice', b: 'water', turns: true },
  { rx: 'condense', a: 'ice', b: 'steam', per: 2, leaves: 'water' },
  { rx: 'burning', a: 'fire', b: 'flora', turns: true, both: true, per: 1 },
  { rx: 'bloom', a: 'flora', b: 'water', per: 1, product: 'seed' },
  { rx: 'overload', a: 'fire', b: 'volt', per: 1, product: 'blast' },
  { rx: 'superconduct', a: 'volt', b: 'ice', per: 1 },
]) MEET[m.a + '+' + m.b] = MEET[m.b + '+' + m.a] = Object.freeze(m);
for (const m of [
  { rx: 'swirl', a: 'wind', per: 2, moves: true, product: 'scatter' },
  { rx: 'crystal', a: 'stone', per: 2, fixes: true, product: 'crystal' },
]) MOVER[m.a] = Object.freeze(m);
/** the meeting of two elements (null: they do nothing to each other) */
export const meeting = (x, y) => MEET[x + '+' + y] || (x === y || (MOVER[x] && MOVER[y]) ? null : MOVER[x] || MOVER[y] || null);
/** everything a meeting can leave lying: the elements that come of other elements and of nothing else */
export const DERIVED = ['steam'];

/** what two elements that only lie side by side are together, where that has a name (null: nothing in particular) */
const BESIDE = { 'volt+water': 'charged', 'flora+volt': 'quicken' };
export const beside = (x, y) => BESIDE[x < y ? x + '+' + y : y + '+' + x] || null;
/** what two elements will do to whatever comes between them — the meeting, or the name of the two side by side (for hints and planning) */
export function pairReaction(a, b) { if (!a || !b || a === b) return null; const m = meeting(a, b); return m ? m.rx : beside(a, b); }
