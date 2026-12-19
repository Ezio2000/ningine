export const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];

/** reactions that keep ticking are one reaction with the one that set them off */
export const TICK_OF = { chargedTick: 'charged', burnTick: 'burning' };

// Meetings — what two elements do on any surface or inside any store.
// A vessel asks this table whenever an element arrives where another already lies (evolve/vessel.js).
// What a meeting leaves is an element again. One meeting can set off the next.
//   {rx, a, b, together: true}           both stay, their coexistence can affect combat
//   {rx, a, b, per, leaves?, product?}   they use each other up: one unit of `a` does away with `per` units of `b`.
//                                        `leaves`: the element `b` turns into as it goes (water into steam, ice into meltwater). It stays where the
//                                        two met if the matter there can carry it; if not, it is handed back to the world.
//                                        `product`: something that is no element (a seed, a blast) — the host puts it into the world
//   {rx, a, b, turns: true, both?}       `b` wholly becomes `a` when `a` arrives on it (water freezes under frost); with `both`, also when `b`
//                                        arrives on `a` (anything green fed to a fire)
//   {rx, a, per, moves: true}            `a` arrives and lifts `per` units of whatever lies on the surface and throws it wider
//                                        (wind). The host is handed a 'scatter' of that element
//   {rx, a, per, fixes: true}            `a` arrives and binds `per` units of whatever lies on the surface into something solid
//                                        (stone). The host is handed a 'crystal' of that element
// Pairs that are not listed lie side by side and do nothing to each other — which is how a puddle comes to be live, or a cloud a thundercloud.
const MEET = {}, MOVER = {};
for (const m of [
  // While together, both elements stay available to the same rules of transport.
  { rx: 'charged', a: 'water', b: 'volt', together: true },
  { rx: 'superconduct', a: 'ice', b: 'volt', together: true },
  { rx: 'quicken', a: 'flora', b: 'volt', together: true },
  { rx: 'vaporize', a: 'fire', b: 'water', per: 1, leaves: 'steam' },
  { rx: 'melt', a: 'fire', b: 'ice', per: 2, leaves: 'water' },
  { rx: 'frozen', a: 'ice', b: 'water', turns: true },
  { rx: 'condense', a: 'ice', b: 'steam', per: 2, leaves: 'water' },
  { rx: 'burning', a: 'fire', b: 'flora', turns: true, both: true },
  { rx: 'bloom', a: 'flora', b: 'water', per: 1, product: 'seed' },
  { rx: 'overload', a: 'fire', b: 'volt', per: 1, product: 'blast' },
]) MEET[m.a + '+' + m.b] = MEET[m.b + '+' + m.a] = Object.freeze(m);
for (const m of [
  { rx: 'swirl', a: 'wind', per: 2, moves: true, product: 'scatter' },
  { rx: 'crystal', a: 'stone', per: 2, fixes: true, product: 'crystal' },
]) MOVER[m.a] = Object.freeze(m);
/** the meeting of two elements on any material (null: they do nothing to each other) */
export const meeting = (x, y) => MEET[x + '+' + y] || (x === y || (MOVER[x] && MOVER[y]) ? null : MOVER[x] || MOVER[y] || null);
/** everything a meeting can leave lying: the elements that come of other elements and of nothing else */
export const DERIVED = ['steam'];

/** Hints read the simulation table as well. */
export const pairReaction = (a, b) => a && b ? meeting(a, b)?.rx ?? null : null;
