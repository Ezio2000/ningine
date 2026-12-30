// Every number of the game that may be turned. Nothing else in it writes one of its own; what a creature is made of is numbers too, and stands in matter.js.
export const BALANCE = {
  // metres. All of a land that is in the picture is there to be walked on. mine, theirs: between which two z's either side is set down; edge: how near the ends of the field; margin: how far beyond it the ground still takes elements; nests: where those lie who sit it out, and how far apart
  field: { w: 28, d: 19, cell: 0.8, edge: 1.0, margin: 2.4, mine: [1.3, 6.5], theirs: [-8.4, -1.3], nests: { z: 7.9, every: 2.05 } },
  size: 1.16, pace: 1.35,                                                             // how large a small creature stands (its model is about a metre) — small against the land: a land is some twenty-four of them across; how much quicker they are than bestiary.js says, now that they have this much country to cross
  run: {
    stops: 8, giants: [3, 7], leaves: 3, fruit: [7, 6, 7, 7, 8, 8, 9, 9], room: [3, 4, 5, 5, 6, 7, 7, 8], nests: 8,   // (stops are counted from 0)
    guests: 5, price: 2, again: 1, back: 1, choices: 3, gifts: 3, foes: [2, 3, 4, 2, 5, 6, 7, 3], bigger: [0, 0.05, 0.15, 0.2, 0.3, 0.4, 0.55, 0.4], might: [0.7, 0.85, 0.95, 0.9, 1.0, 1.0, 1.05, 0.9],
  },
  tiers: [{ hp: 1, size: 1, mass: 1, more: 1 }, { hp: 1.9, size: 1.22, mass: 1.8, more: 1.45 }, { hp: 3.5, size: 1.46, mass: 3.2, more: 2 }],   // more: how much more of everything it does
  fight: { calm: 25, fierce: 13, over: 72, sore: 0.9, lead: 0.9, rest: [0.2, 1.4] }, leap: { after: 0.45, far: 5, over: 0.55 },            // seconds: when the weather turns, how long until it is at its worst, when it is called off; sore: how much more everything hurts at its worst, and by then nothing heals any more; lead: before anybody moves; how long the first deed waits. leap: how long somebody stands where no way leads on before it jumps, how far, and how high over it
  pain: {
    reach: { fire: 7, volt: 6, ice: 4, water: 0.8, steam: 3, flora: 2, stone: 2 }, meet: { vaporize: 11, melt: 11, superconduct: 7 }, wear: { charged: 11, burning: 10 },
    mend: 7, full: 0.9, brittle: 1.6, freeze: { least: 0.6, wane: 0.72, floor: 0.2, mend: 0.06, grace: 1.4 },
  },
  nature: { at: 5, seep: 0.10, pour: 0.22, store: 8, wells: 0.35 },
  blow: { land: [7, 5.5], fall: [5.4, 0.12, 0.35, 1.2], drown: 1.05, sink: [1.5, 0.3], bump: [3.5, 2.2], drag: 0.62, shoulder: 7 },              // land: from what speed down a landing hurts, and by how much for each metre a second more; fall: from what speed down it does not land on its feet, how much longer it lies there for each metre a second more, and how long at the least and at the most; sink: how long somebody of unit weight keeps above deep water, and how long at the least; bump: the same for whatever runs into it; shoulder: how quickly two that stand in one place are two places apart
  exchange: { period: 0.4, drift: 2.4, carried: { fire: 1, steam: 0.8, flora: 0.5, water: 0.25, ice: 0.3, volt: 0 }, sinks: { water: 1, fire: -0.8, steam: -1 } },
  // where somebody goes when it is not at what it does (creature.js): every: how often it thinks again, stray: how much further off than the nearest somebody may be whom it goes for next, all the same; the rest is how much each of these is worth to it, in metres it would go for it: feed: ground that feeds it, need: how much more that is once it is hurt,
  // harm: a hit point it would cost it to stand there, brink: a drop a pace away, crowd: somebody else as near as that, whim: anything at all; look: how far round it looks for a place, and how far once it is hurt, far: what a metre of the way there costs, roam: how much of its reach it keeps between itself and them, slow: how fast it goes there
  will: { every: [0.8, 1.7], stray: 0.9, feed: 2.2, need: 12, harm: 0.7, brink: 2.6, crowd: 3.2, whim: 4.5, look: [10, 18], far: 0.12, roam: 0.58, slow: 0.85 },
  // what they do when nothing is asked of them (show/life.js): every: how long one thing is from the next; roam: how far from its place one of one's own goes, and one that is at home here; well: how much further for a drink; walk, trot: metres a second for something a metre large; mates: how near somebody has to be to be played with; does: how often each of these comes up
  life: { every: [1.5, 6], roam: [1.1, 2.8], well: 3, walk: 0.62, trot: 1.9, mates: 4.4, does: { stroll: 2.4, graze: 2.6, sit: 1.8, nap: 1.1, visit: 2.0, play: 1.9, call: 1.0, yawn: 0.8, wallow: 0.9, gaze: 1.6 } },
  least: 0.22,                                                                        // a meeting of less than this is no event
  // what each reaction does to whatever stands round it (rows.js). It strikes, it throws, it leaves things frail — it makes no element: what flies is what the two left
  rows: {
    overload: { r: 3.36, force: 20, out: 8.25, up: 5.5 }, charged: { r: 4.03, volt: 0.6, most: 2 }, superconduct: { r: 3.14, frail: 6 }, swirl: { r: 3.36, draw: -3.2, up: 1.2 }, shatter: { r: 2.69, force: 9 },
    aggravate: { r: 1.79, force: 18 }, spread: { r: 2.91, force: 13 }, bloom: { r: 2.69, force: 15 }, burgeon: { r: 3.81, force: 24, out: 6.6, up: 4 }, hyperbloom: { force: 26, reach: 13.2, pace: 13 },
  },
  crystal: { least: 0.35, most: 8, breaks: 7 }, seed: { least: 0.3, most: 12, fuse: 4.2 },
};
/** how much each deed does (habits.js): every: seconds from one to the next; takes: how long it is about it; near: how close it wants to be to whom it means */
export const DEEDS = {
  sweep: { every: 2.6, takes: 1.0, near: 1.72, r: 3.25, half: 1.9, force: 13, out: 5.06, up: 1.6, units: 1.3 },
  charge: { every: 4.2, takes: 1.3, near: 9.2, far: 10.35, pace: 12.42, force: 22, out: 8.8, up: 3, units: 0.9 },
  bubble: { every: 4.4, takes: 1.1, near: 9.2, pace: 4.54, r: 0.84, holds: 2.6, lift: 1.9, units: 2.2, lasts: 4 },
  shower: { every: 3.6, takes: 2.2, near: 2.76, r: 3.7, drops: 10, units: 0.75 },
  pulse: { every: 4.0, takes: 1.5, near: 2.99, r: 4.7, force: 6, out: 2.86, units: 1.7, store: 0.22 },
  dart: { every: 3.2, takes: 0.9, near: 8.05, pace: 23.76, force: 12, units: 1.5, legs: 3, reach: 8.62 },
  frost: { every: 3.4, takes: 1.5, near: 6.21, far: 7.59, puffs: 8, units: 0.75, force: 1.6 },
  slide: { every: 3.6, takes: 1.3, near: 8.05, pace: 12.96, force: 13, out: 8.8, units: 0.7, rub: 7.5 },
  gust: { every: 3.4, takes: 1.1, near: 5.98, far: 8.05, half: 0.62, force: 4, out: 9.9, up: 3.2, units: 1.4, kick: 5.5 },
  whirl: { every: 5.0, takes: 1.5, near: 6.32, pace: 2.81, lasts: 4.6, r: 2.8, draw: -3.4, up: 3.4, force: 4.5, units: 0.55 },
  stomp: { every: 4.4, takes: 1.5, near: 2.53, r: 4.14, force: 15, up: 5.6, out: 2.2, units: 1.6 },
  pillar: { every: 5.0, takes: 1.3, near: 8.05, force: 14, up: 10.5, units: 1.2, stands: 9, most: 3, hp: 90 },
  plant: { every: 4.8, takes: 1.4, near: 9.77, force: 8, r: 1.79, units: 1.8, most: 6 },
  spores: { every: 4.2, takes: 1.3, near: 7.47, r: 3.02, puffs: 7, units: 0.85 },
  gulp: { every: 3.8, takes: 1.8, near: 5.29, r: 3.81, most: 6, far: 6.9, force: 5, out: 6.6 },
  lash: { every: 2.8, takes: 0.9, near: 7.59, far: 8.74, force: 11, pull: 10.45 },
  throw: { every: 3.6, takes: 1.3, near: 10.35, grab: 3.52, pace: 15.12, force: 14 },
  roll: { every: 3.8, takes: 1.5, near: 8.62, pace: 10.8, lasts: 1.5, force: 12, out: 6.6, up: 2.5 },
  leap: { every: 3.4, takes: 1.0, near: 9.2, r: 2.91, force: 15, out: 4.4, fling: 3.74 },
  curl: { every: 3.8, takes: 1.9, near: 3.22, quills: 11, far: 7.47, pace: 16.2, force: 8 },
  magnet: { every: 4.2, takes: 1.4, near: 5.75, r: 7.84, pull: 9.35, up: 2.4, force: 5 },
  thread: { every: 4.6, takes: 1.1, near: 7.47, reach: 9.2, lasts: 7, slack: 2.64, pull: 9.9, force: 5 },
  echo: { every: 3.4, takes: 1.3, near: 6.32, r: 3.36, force: 5 },
  snowball: { every: 2.8, takes: 1.1, near: 9.2, pace: 14.04, force: 11, units: 1.3, r: 1.46 },
  pound: { every: 4.6, takes: 2.0, near: 4.14, r: 5.82, force: 30, up: 7.5, out: 3.85, units: 2.2, rocks: 2, lasts: 9 },                              // rocks: how many it knocks loose each time, lasts: how long one of them lies there before it falls to pieces
  roar: { every: 4.4, takes: 2.2, near: 9.2, far: 13.8, puffs: 12, units: 1.5, force: 5, out: 1.6, up: 0.5 },
};
/** what may be set down, and what some deeds leave standing (things.js) */
export const THINGS = {
  firebloom: { every: 1.0, reach: 1.0 }, brazier: { every: 1.0, reach: 1.5 }, spring: { every: 1.3, r: 2.48, units: 0.55, reach: 0.9 }, frostbloom: { every: 1.2, r: 2.92, units: 0.4, reach: 0.8 }, voltbloom: { every: 2.6, r: 4.97, units: 1.7, reach: 0.8 },
  windseed: { every: 3.2, r: 4.1, out: 6.05, up: 1.6, units: 1.1, reach: 0.6 }, bouncer: { r: 1.24, up: 9.5, out: 3.85 }, berrybush: { breaks: 6, r: 3.24, force: 20, out: 7.15, up: 4.5, reach: 0.75 },
  boulder: { r: 0.47, mass: 5 }, pebble: { r: 0.27, mass: 1.4 }, bamboo: { hp: 70, reach: 0.6 }, pillar: { reach: 0.6 },
};
/**
 * what each land does of itself (weather.js). Two numbers: how it is in calm, and at its worst. first: how soon it happens the first time, every: how long from one to the next, warn: how long one sees it coming.
 * push / out / up: how hard it throws something of unit weight; units: how much of its element it gives to whatever it comes to, leaves: how much is left where it has been
 */
export const WEATHER = {
  gale: { wind: [0.35, 0.7], first: 3.4, every: [7, 3], warn: 1.2, pace: 12, push: [9.5, 13], up: [3.0, 4.4], blows: 1.8, units: 0.9, deep: 2.2 },
  breeze: { wind: [0.3, 0.6], first: 8, every: [10, 5.5], warn: 1.2, pace: 12, push: [5, 7], up: [1.6, 2.4], blows: 1.2, units: 0.7, deep: 2.2 },
  sluice: { first: 3.2, every: [6.5, 2.4], warn: 1.2, rise: 0.7, holds: [2.8, 3.8], fall: 1.4, units: 1.6, leaves: 1.2, runs: 26 },
  surf: { first: 3.6, every: [6, 2.6], warn: 1.4, rise: 1.5, holds: [5, 7], fall: 1.8, units: 1.4, leaves: 1.3, runs: 5 },
  melt: { first: 4.2, every: [7, 3], warn: 1.6, rise: 1.2, holds: [3.6, 5.4], fall: 1.6, units: 1.6, leaves: 0.9, runs: 0 },
  storm: { rain: [0.16, 0.4], first: 5.0, every: [4.2, 1.2], warn: 0.9, r: 1.9, volt: 2.8, force: 12 },
  sprout: { mist: [0.12, 0.3], first: 2.4, every: [2.4, 1.0], warn: 1.0, r: 1.15, out: 4, up: 11.5, units: 1.0, lasts: 16, most: 9 },
  crack: { cold: [0.22, 0.8], first: 4.0, every: [6.5, 2.6], warn: 1.3, wide: 0.8, heals: 0.05 },
  crumble: { first: 4.5, every: [4.2, 1.9], warn: 1.5, many: 2 },
  lift: { deep: 2.6, bears: 6.5, home: 0.66, far: 9, over: 3.4 },                        // deep: how far under the edge it blows; bears: what is heavier than that it does not carry; home: how much nearer to the middle it sets down what it carries; over: how high over the isle that goes
};
