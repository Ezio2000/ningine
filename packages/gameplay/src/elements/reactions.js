// Elements and what they do to each other. There is one table (MEET, below), and everything in a world answers to it — ground, stone, timber,
// the heart of a core, and whatever is alive. What a meeting *means* to the thing it happens on (a burn, a freeze, a blast) is that thing's affair.
/** reactions that keep ticking are one reaction with the one that set them off */
export const TICK_OF = { chargedTick: 'charged', burnTick: 'burning' };

// Meetings — what two elements do to each other, on anything: a creature, a core, a patch of ground. A vessel asks this table whenever an element
// arrives where another already lies (evolve/vessel.js). A meeting never makes more than went into it: it uses elements up, or turns one into another.
// The measures are the same wherever the two meet (they are the ones the living were always held to):
//   water puts out twice its measure of fire · fire melts twice its measure of ice · fire and lightning, lightning and ice go one for one ·
//   green drinks twice its measure of water · wind lifts, and stone binds, half its measure ·
//   frost and water: whichever comes to the other is used up and takes eight tenths of its measure of the other with it. No ice comes of it: what
//   they leave is a freeze — twice what went of the other — that holds for a while and thaws; fire melts it at twice its measure, lightning in it sets off superconduct ·
//   lightning and green: the same eight tenths, and what they leave is something quickened — which lightning and green then set off without wearing it ·
//   lightning and water wear each other down, four tenths a second · fire eats what is green (or quickened), two tenths a second, and is the more for it
// There are six ways two elements can meet, and what a meeting leaves is an element again — so one meeting can set off the next:
//   {rx, a, b, per, leaves?, of?, product?}  they use each other up: one unit of `a` does away with `per` units of `b`.
//                                        `leaves`: the element that is left as they go (steam, meltwater) — as much as was used of `b`, or of `a`
//                                        with `of: 'a'`. It stays where the two met if the matter there can carry it (and does not meet again
//                                        the `b` it came of); if not, it is handed back to the world.
//                                        `product`: something that is no element (a seed, a blast) — the host puts it into the world
//   {rx, a, b, turns: true, both?, per?} `b` becomes `a` when `a` arrives on it (water freezes under frost); with `both`, also when `b` arrives
//                                        on `a` (anything green fed to a fire). All of it at once — or, with `per`, `per` units for each unit of
//                                        `a`: then what has turned goes on turning the rest for as long as it stays there (a fire in dry leaves
//                                        is all fire in a moment; where the flame cannot stay, the burning goes only as fast as flame gets in)
//   {rx, a, b, each, leaves?, gain?, plus?, on?}  whichever of the two arrives is used up, and takes `each` units of the other with it for each of its
//                                        own. `leaves`: what the two are then — `gain` × what went of the other, and `plus` (never more than went
//                                        in). With `on: 'a'` only `a` arriving does this (lightning sets off what is quickened; nothing is lost of it)
//   {rx, a, b, slow, turns?}             nothing happens as they meet: they lie side by side — and for as long as they do, each wears the other
//                                        away, `slow` units a second of both (lightning in water: the water is live, and both are going). With
//                                        `turns`, `b` goes that fast and `a` is the more for it (fire in what is green: it burns)
//   {rx, a, per, moves: true}            `a` never stays: arriving, it lifts `per` units of whatever lies on the surface and throws it wider
//                                        (wind). The host is handed a 'scatter' of that element
//   {rx, a, per, fixes: true}            `a` never stays: arriving, it binds `per` units of whatever lies on the surface into something solid
//                                        (stone). The host is handed a 'crystal' of that element
// Pairs that are not listed lie side by side and do nothing to each other — which is how a cloud comes to be a thundercloud.
const MEET = {}, MOVER = {};
for (const m of [
  { rx: 'vaporize', a: 'water', b: 'fire', per: 2, leaves: 'steam', of: 'a' },
  { rx: 'melt', a: 'fire', b: 'ice', per: 2, leaves: 'water' },
  { rx: 'frozen', a: 'ice', b: 'water', each: 0.8, leaves: 'frozen', gain: 2 },
  { rx: 'melt', a: 'fire', b: 'frozen', per: 2, leaves: 'water' },
  { rx: 'superconduct', a: 'volt', b: 'frozen', each: 0, on: 'a' },
  { rx: 'condense', a: 'ice', b: 'steam', per: 2, leaves: 'water' },
  { rx: 'burning', a: 'fire', b: 'flora', slow: 0.2, turns: true },
  { rx: 'burning', a: 'fire', b: 'quicken', slow: 0.2, turns: true },
  { rx: 'quicken', a: 'volt', b: 'flora', each: 0.8, leaves: 'quicken', gain: 1, plus: 0.4 },
  { rx: 'aggravate', a: 'volt', b: 'quicken', each: 0, on: 'a' },
  { rx: 'spread', a: 'flora', b: 'quicken', each: 0, on: 'a' },
  { rx: 'bloom', a: 'quicken', b: 'water', per: 2, product: 'seed' },
  { rx: 'bloom', a: 'flora', b: 'water', per: 2, product: 'seed' },
  { rx: 'overload', a: 'fire', b: 'volt', per: 1, product: 'blast' },
  { rx: 'superconduct', a: 'volt', b: 'ice', per: 1 },
  { rx: 'charged', a: 'volt', b: 'water', slow: 0.4 },
]) MEET[m.a + '+' + m.b] = MEET[m.b + '+' + m.a] = Object.freeze(m);
for (const m of [
  { rx: 'swirl', a: 'wind', per: 0.5, moves: true, product: 'scatter' },
  { rx: 'crystal', a: 'stone', per: 0.5, fixes: true, product: 'crystal' },
]) MOVER[m.a] = Object.freeze(m);
/** every pair that wears itself away while it lies together: [{rx, a, b, slow}] */
export const SLOW = Object.values(MEET).filter((m, i, all) => m.slow && all.indexOf(m) === i);
/** the meeting of two elements (null: they do nothing to each other) */
export const meeting = (x, y) => MEET[x + '+' + y] || (x === y || (MOVER[x] && MOVER[y]) ? null : MOVER[x] || MOVER[y] || null);
/** everything a meeting can leave lying: the elements that come of other elements and of nothing else */
export const DERIVED = ['steam', 'quicken', 'frozen'];

/** what two elements will do to whatever comes between them (for hints and planning) */
export function pairReaction(a, b) { if (!a || !b || a === b) return null; const m = meeting(a, b); return m ? m.rx : null; }
