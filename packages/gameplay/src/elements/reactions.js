// Elements and what they do to each other. There is one table (MEET, below), and everything in a world answers to it — ground, stone, timber,
// the heart of a core, and whatever is alive. What a meeting *means* to the thing it happens on (a burn, a freeze, a blast) is that thing's affair.

// Meetings — what two elements do to each other, on anything: a creature, a core, a patch of ground. A vessel asks this table whenever an element
// arrives where another already lies (evolve/vessel.js). A meeting never makes more than went into it: it uses elements up, or turns one into another.
// The measures are the same wherever the two meet (they are the ones the living were always held to):
//   water puts out twice its measure of fire · fire melts twice its measure of ice · fire and lightning, lightning and ice go one for one ·
//   green drinks twice its measure of water · wind lifts, and stone binds, half its measure ·
//   frost and water: whichever comes to the other is used up and takes eight tenths of its measure of the other with it. No ice comes of it: what
//   they leave is a freeze — twice what went of the other — that holds for a while and thaws; fire melts it at twice its measure, lightning in it sets off superconduct,
//   and stone breaks twice its measure of it into splinters: ice again, and it flies ·
//   lightning and green: the same eight tenths, and what they leave is something quickened — which lightning and green then set off without wearing it ·
//   lightning and water wear each other down, four tenths a second · fire eats what is green (or quickened), two tenths a second, and is the more for it
// There are three ways two elements can meet, and what a meeting leaves is an element again — so one meeting can set off the next:
//   {rx, a, b, per}     they use each other up: one unit of `a` does away with `per` units of `b`
//   {rx, a, b, each}    whichever of the two arrives is used up, and takes `each` units of the other with it for each of its own (none, with 0: it only
//                       sets off what is there)
//   {rx, a, b, slow}    nothing happens as they meet: they lie side by side — and for as long as they do, each wears the other away, `slow` units a second
//                       of both (lightning in water: the water is live, and both are going). With `turns`, `b` goes that fast and `a` is the more for it
//                       (fire in what is green: it burns). A vessel tells its host each beat of that wearing, as it tells it a meeting
// What they leave:
//   leaves    an element — as much as was used of `b` (or of `a`, with `of: 'a'`); after `each`, `gain` × what went of the other, and `plus`, but never more
//             than went in. It stays where the two met if the matter there can carry it (and does not meet again the one it came of); if not, it is the world's
//   product   what does not stay where they met, whatever the matter there: the host puts it into the world. Something that is no element (a seed, a blast),
//             an element that flies off (splinters of ice), or some of `b` itself: thrown wider (a scatter), or bound into something solid (a crystal)
// And who does it to whom:
//   on: 'a'   only `a` does this, as it arrives; `b` coming to where `a` lies does nothing
//   open      it gets only at what lies open on a thing, not at what is inside
// Wind and stone are a pair with everything (no `b`): neither ever stays, and both do the one thing they do as they arrive.
// Pairs that are not listed lie side by side and do nothing to each other — which is how a cloud comes to be a thundercloud.
const MEET = {}, MOVER = {};
for (const m of [
  { rx: 'vaporize', a: 'water', b: 'fire', per: 2, leaves: 'steam', of: 'a' },
  { rx: 'melt', a: 'fire', b: 'ice', per: 2, leaves: 'water' },
  { rx: 'frozen', a: 'ice', b: 'water', each: 0.8, leaves: 'frozen', gain: 2 },
  { rx: 'melt', a: 'fire', b: 'frozen', per: 2, leaves: 'water' },
  { rx: 'superconduct', a: 'volt', b: 'frozen', each: 0, on: 'a' },
  { rx: 'shatter', a: 'stone', b: 'frozen', per: 2, on: 'a', product: 'ice' },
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
  { rx: 'swirl', a: 'wind', per: 0.5, on: 'a', open: true, product: 'scatter' },
  { rx: 'crystal', a: 'stone', per: 0.5, on: 'a', open: true, product: 'crystal' },
]) MOVER[m.a] = Object.freeze(m);
/** every pair that wears itself away while it lies together: [{rx, a, b, slow}] */
export const SLOW = Object.values(MEET).filter((m, i, all) => m.slow && all.indexOf(m) === i);
/** the meeting of two elements (null: they do nothing to each other) */
export const meeting = (x, y) => MEET[x + '+' + y] || (x === y || (MOVER[x] && MOVER[y]) ? null : MOVER[x] || MOVER[y] || null);
/** everything a meeting can leave lying: the elements that come of other elements and of nothing else */
export const DERIVED = ['steam', 'quicken', 'frozen'];

/**
 * What an element runs through: lightning crosses the gap between two things that both carry water, or cloud (evolve/exchange: conduction). Whether a
 * thing is such a carrier is read off what lies on it and what it is made of (vessel.conducts), and how far it carries is a number of its matter
 */
export const RUNS = { volt: ['water', 'steam'] };

/** what two elements will do to whatever comes between them (for hints and planning) */
export function pairReaction(a, b) { if (!a || !b || a === b) return null; const m = meeting(a, b); return m ? m.rx : null; }
