// Reactions between two elements standing side by side — what a pair will do to whatever passes between them. A lookup for hints and planning; the reactions themselves happen in Aura.apply.
/** what two elements side by side will do to whatever walks between them (for the hint drawn on a link between two cores) */
const PAIRS = { 'fire+water': 'vaporize', 'fire+ice': 'melt', 'fire+volt': 'overload', 'fire+flora': 'burning', 'volt+water': 'charged', 'ice+water': 'frozen', 'flora+water': 'bloom', 'ice+volt': 'superconduct', 'flora+volt': 'quicken', 'ice+stone': 'shatter' };
export function pairReaction(a, b) { if (!a || !b || a === b) return null; if (a === 'wind' || b === 'wind') { const o = a === 'wind' ? b : a; return o === 'stone' || o === 'flora' ? null : 'swirl'; } if (a === 'stone' || b === 'stone') { const o = a === 'stone' ? b : a; return o === 'ice' ? 'shatter' : o === 'flora' ? null : 'crystal'; } return PAIRS[[a, b].sort().join('+')] || null; }

/** reactions that keep ticking are one reaction with the one that set them off */
export const TICK_OF = { chargedTick: 'charged', burnTick: 'burning' };

// Meetings — what two elements do to each other on anything that is not alive: ground, stone, timber, the heart of a core.
// (Living things carry the finer rules of Aura.) A vessel asks this table whenever an element arrives where another already lies (evolve/vessel.js).
//   {rx, a, b, per, product?, leaves?}   they use each other up: one unit of `a` does away with `per` units of `b`.
//                                        `product`: what the two leave behind, for the host to hand back to the world (steam, a seed, a blast).
//                                        `leaves`: what `b` turns into as it goes (ice into meltwater) — it stays where the two met
//   {rx, a, b, turns: true, both?}       `b` wholly becomes `a` when `a` arrives on it (water freezes under frost); with `both`, also when `b` arrives on `a` (anything green fed to a fire)
// Pairs that are not listed lie side by side and do nothing.
const MEET = {};
for (const m of [
  { rx: 'vaporize', a: 'fire', b: 'water', per: 1, product: 'steam' },
  { rx: 'melt', a: 'fire', b: 'ice', per: 2, leaves: 'water' },
  { rx: 'frozen', a: 'ice', b: 'water', turns: true },
  { rx: 'burning', a: 'fire', b: 'flora', turns: true, both: true },
  { rx: 'bloom', a: 'flora', b: 'water', per: 1, product: 'seed' },
  { rx: 'overload', a: 'fire', b: 'volt', per: 1, product: 'blast' },
]) MEET[m.a + '+' + m.b] = MEET[m.b + '+' + m.a] = Object.freeze(m);
/** the meeting of two elements on dead matter (null: they do nothing to each other) */
export const meeting = (x, y) => MEET[x + '+' + y] || null;
