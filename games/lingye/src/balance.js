// Every number of the game that may be turned. Nothing else in it writes one of its own; what a creature is made of is numbers too, and stands in matter.js.
export const BALANCE = {
  field: { w: 22.4, d: 14.4, cell: 0.8, edge: 1.1, margin: 2.4 },                   // metres; edge: how near the rim one may be set down; margin: how far beyond it the ground still takes elements
  size: 1.4,                                                                          // how large a small creature stands (its model is about a metre)
  run: {
    stops: 8, giants: [3, 7], leaves: 3, fruit: [7, 6, 7, 7, 8, 8, 9, 9], room: [3, 4, 5, 5, 6, 7, 7, 8], bench: 8,   // (stops are counted from 0)
    guests: 5, price: 2, again: 1, back: 1, choices: 3, gifts: 3, foes: [2, 3, 4, 2, 5, 6, 7, 3], bigger: [0, 0.05, 0.2, 0.2, 0.4, 0.55, 0.75, 0.6], might: [0.8, 0.9, 1.0, 1.0, 1.1, 1.2, 1.3, 1.3],
  },
  tiers: [{ hp: 1, size: 1, mass: 1, more: 1 }, { hp: 1.9, size: 1.28, mass: 1.8, more: 1.45 }, { hp: 3.5, size: 1.6, mass: 3.2, more: 2 }],   // more: how much more of everything it does
  fight: { calm: 30, fierce: 14, over: 80, lead: 0.9, rest: [0.2, 1.4] }, leap: { after: 0.45, far: 5, over: 0.55 },            // seconds: when the weather turns, how long until it is at its worst, when it is called off, before anybody moves; how long the first deed waits. leap: how long somebody stands where no way leads on before it jumps, how far, and how high over it
  pain: {
    reach: { fire: 7, volt: 6, ice: 4, water: 0.8, steam: 3, flora: 2, stone: 2 }, meet: { vaporize: 11, melt: 11, superconduct: 7 }, wear: { charged: 11, burning: 10 },
    mend: 7, full: 0.9, brittle: 1.6, freeze: { least: 0.6, wane: 0.72, floor: 0.2, mend: 0.06, grace: 1.4 },
  },
  nature: { at: 5, seep: 0.10, pour: 0.22, store: 8, wells: 0.35 },
  blow: { land: [7, 5.5], fall: [5.4, 0.12, 0.35, 1.2], drown: 0.75, bump: [3.5, 2.2], drag: 0.62, shoulder: 7 },              // land: from what speed down a landing hurts, and by how much for each metre a second more; fall: from what speed down it does not land on its feet, how much longer it lies there for each metre a second more, and how long at the least and at the most; bump: the same for whatever runs into it; shoulder: how quickly two that stand in one place are two places apart
  exchange: { period: 0.4, drift: 2.4, carried: { fire: 1, steam: 0.8, flora: 0.5, water: 0.25, ice: 0.3, volt: 0 }, sinks: { water: 1, fire: -0.8, steam: -1 } },
  least: 0.22,                                                                        // a meeting of less than this is no event
  // what each reaction does to whatever stands round it (rows.js). It strikes, it throws, it leaves things frail — it makes no element: what flies is what the two left
  rows: {
    overload: { r: 3.0, force: 20, out: 7.5, up: 5.5 }, charged: { r: 3.6, volt: 0.6, most: 2 }, superconduct: { r: 2.8, frail: 6 }, swirl: { r: 3.0, draw: -3.2, up: 1.2 }, shatter: { r: 2.4, force: 9 },
    aggravate: { r: 1.6, force: 18 }, spread: { r: 2.6, force: 13 }, bloom: { r: 2.4, force: 15 }, burgeon: { r: 3.4, force: 24, out: 6, up: 4 }, hyperbloom: { force: 26, reach: 12, pace: 13 },
  },
  crystal: { least: 0.35, most: 14, breaks: 7 }, seed: { least: 0.3, most: 18, fuse: 4.2 },
};
/** how much each deed does (habits.js): every: seconds from one to the next; takes: how long it is about it; near: how close it wants to be to whom it means */
export const DEEDS = {
  sweep: { every: 2.6, takes: 1.0, near: 1.5, r: 2.9, half: 1.9, force: 13, out: 4.6, up: 1.6, units: 1.3 },
  charge: { every: 4.2, takes: 1.3, near: 8, far: 9, pace: 11.5, force: 22, out: 8, up: 3, units: 0.9 },
  bubble: { every: 4.4, takes: 1.1, near: 8, pace: 4.2, r: 0.75, holds: 2.6, lift: 1.9, units: 2.2, lasts: 4 },
  shower: { every: 3.6, takes: 2.2, near: 2.4, r: 3.3, drops: 10, units: 0.75 },
  pulse: { every: 4.0, takes: 1.5, near: 2.6, r: 4.2, force: 6, out: 2.6, units: 1.7, store: 0.22 },
  dart: { every: 3.2, takes: 0.9, near: 7, pace: 22, force: 12, units: 1.5, legs: 3, reach: 7.5 },
  frost: { every: 3.4, takes: 1.5, near: 5.4, far: 6.6, puffs: 8, units: 0.75, force: 1.6 },
  slide: { every: 3.6, takes: 1.3, near: 7, pace: 12, force: 13, out: 8, units: 0.7, rub: 7.5 },
  gust: { every: 3.4, takes: 1.1, near: 5.2, far: 7, half: 0.62, force: 4, out: 9, up: 3.2, units: 1.4, kick: 5.5 },
  whirl: { every: 5.0, takes: 1.5, near: 5.5, pace: 2.6, lasts: 4.6, r: 2.5, draw: -3.4, up: 3.4, force: 4.5, units: 0.55 },
  stomp: { every: 4.4, takes: 1.5, near: 2.2, r: 3.7, force: 15, up: 5.6, out: 2, units: 1.6 },
  pillar: { every: 5.0, takes: 1.3, near: 7, force: 14, up: 10.5, units: 1.2, stands: 13, most: 5, hp: 90 },
  plant: { every: 4.8, takes: 1.4, near: 8.5, force: 8, r: 1.6, units: 1.8, most: 6 },
  spores: { every: 4.2, takes: 1.3, near: 6.5, r: 2.7, puffs: 7, units: 0.85 },
  gulp: { every: 3.8, takes: 1.8, near: 4.6, r: 3.4, most: 6, far: 6, force: 5, out: 6 },
  lash: { every: 2.8, takes: 0.9, near: 6.6, far: 7.6, force: 11, pull: 9.5 },
  throw: { every: 3.6, takes: 1.3, near: 9, grab: 3.2, pace: 14, force: 14 },
  roll: { every: 3.8, takes: 1.5, near: 7.5, pace: 10, lasts: 1.5, force: 12, out: 6, up: 2.5 },
  leap: { every: 3.4, takes: 1.0, near: 8, r: 2.6, force: 15, out: 4, fling: 3.4 },
  curl: { every: 3.8, takes: 1.9, near: 2.8, quills: 11, far: 6.5, pace: 15, force: 8 },
  magnet: { every: 4.2, takes: 1.4, near: 5, r: 7, pull: 8.5, up: 2.4, force: 5 },
  thread: { every: 4.6, takes: 1.1, near: 6.5, reach: 8, lasts: 7, slack: 2.4, pull: 9, force: 5 },
  echo: { every: 3.4, takes: 1.3, near: 5.5, r: 3, force: 5 },
  snowball: { every: 2.8, takes: 1.1, near: 8, pace: 13, force: 11, units: 1.3, r: 1.3 },
  pound: { every: 4.6, takes: 2.0, near: 3.6, r: 5.2, force: 30, up: 7.5, out: 3.5, units: 2.2, rocks: 3 },
  roar: { every: 4.4, takes: 2.2, near: 8, far: 12, puffs: 12, units: 1.5, force: 5, out: 4 },
};
/** what may be set down, and what some deeds leave standing (things.js) */
export const THINGS = {
  firebloom: { every: 1.0, reach: 1.0 }, spring: { every: 1.3, r: 2.3, units: 0.55, reach: 0.9 }, frostbloom: { every: 1.2, r: 2.7, units: 0.4, reach: 0.8 }, voltbloom: { every: 2.6, r: 4.6, units: 1.7, reach: 0.8 },
  windseed: { every: 3.2, r: 3.8, out: 5.5, up: 1.6, units: 1.1, reach: 0.6 }, bouncer: { r: 1.15, up: 9.5, out: 3.5 }, berrybush: { breaks: 6, r: 3.0, force: 20, out: 6.5, up: 4.5, reach: 0.75 },
  boulder: { r: 0.8, mass: 7 }, pebble: { r: 0.34, mass: 1.4 }, bamboo: { hp: 70, reach: 0.6 }, pillar: { reach: 0.6 },
};
/** the weather of each land (weather.js): two numbers are how it is in calm, and at its worst */
export const WEATHER = {
  gale: { wind: [0.35, 1.5], push: 5.5, every: [5, 1.6] }, rocks: { every: [9, 1.1], r: [0.45, 0.85] }, storm: { rain: [0.22, 0.5], drops: [2, 5], bolt: [6.5, 1.1], volt: 2.6, force: 12 }, damp: { mist: [0.16, 0.4], grow: [3.2, 0.5], units: 0.9 },
  cold: { every: 1.6, units: [0.24, 1.0], warm: 3.2 }, cinders: { every: [2.4, 0.28], units: 1.0, force: 5 }, heaven: { turn: 7 },
};
