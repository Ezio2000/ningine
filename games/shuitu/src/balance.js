// Balance — every number of 一方水土 that a designer tunes, in one place. Plain data: no behaviour, no imports; the rest of the game reads from here and nowhere else keeps a second copy.
// (What is NOT here: the rules — the one table of meetings is the framework's — and the looks.)
// Units: metres, seconds, hit points. An amount of an element is in units: what it costs somebody is `pain` × units, whoever let go of it.

export const BALANCE = {
  // ── a run ──
  run: {
    stages: 9, big: [5, 9],              // how many lands to cross; which of them somebody big lives on
    lamps: 4,                            // how many defeats it takes
    purse: 7, income: 6,                 // berries to begin with; berries before each land after the first
    ring: 1,                             // berries it costs to ring for other visitors
    cap: [3, 4, 4, 5, 5, 6, 6, 7, 8],    // how many may stand on the land, stage by stage
    visitors: 5, raft: 8, choices: 3, finds: 3, hug: 3,   // visitors at the jetty; places on the raft; lands to choose from; things to choose from; how many of a kind make a bigger one
    dear: [[9, 3, 0], [7, 5, 1], [5, 6, 2], [4, 6, 4]],    // how likely visitors of price 1, 2, 3 are, every two stages
    pack: [4, 6, 9, 12, 5, 19, 25, 31, 10],                // what the wild ones of each stage are worth, in berries (beside somebody big: his company)
  },
  // ── the land ──
  field: { size: 20, gap: 1.3, rim: 0.9, wild: 32, wilder: 26 },   // how large a slab is; the strip between the two sides; how near the edge one may be set down; when the weather turns; how long it takes to be at its worst
  // ── one body in three sizes ──
  size: [{ k: 1, hp: 1, mass: 1, much: 1 }, { k: 1.26, hp: 2.1, mass: 2, much: 1.4 }, { k: 1.58, hp: 4.2, mass: 4, much: 1.9 }],
  // ── what matter does to something alive ──
  pain: {
    reach: { fire: 5, volt: 4.5, steam: 3.5, ice: 2, stone: 2.5 },                    // what a unit costs as it reaches it
    meet: { vaporize: 4, melt: 4, superconduct: 5, shatter: 16, aggravate: 12, spread: 9 },   // what a unit that meets on it costs it
    wear: { charged: 12, burning: 9 },                                               // what a unit that wears on it costs it
    brittle: 1.7, freeze: { least: 1.1, wane: 0.62, floor: 0.2, mend: 0.04, grace: 2.5 },
  },
  nature: { at: 5, seep: 0.09, pour: 0.22, store: 8, wells: 0.35 },                   // 水土: how much of an element inside makes a nature of it, and how fast it gets there; how much of it is kept, and wells back
  blow: { fall: 9, per: 3.2, body: 2.2, chill: 0.76, wade: 0.7, drown: 0.62, climb: [0.6, 0.55, 1.2], thrown: 3.4 },   // a landing faster than `fall` costs `per` for each m/s over; a unit of a body's impact; pace with frost on, pace in water; how deep (of its height) carries it off; pace on a slope; what somebody thrown costs who he lands on, by his weight
  gust: { out: 1.9, up: 0.85 },                                                      // the shove one unit of wind let go gives something of unit weight
  fear: { fire: 7, shock: 4, spark: 3, steam: 3 },                                   // how far out of its way (path cost) anybody goes round a patch of this, unless it is its own nature
  // ── what each reaction does to the world round it ──
  reactions: {
    least: 0.3,
    overload: { r: 3, out: 5.5, up: 4.8, dmg: 15, stun: 0.4 }, superconduct: { r: 3.2, hold: 7 }, swirl: { r: 3.4, pull: 2.4 }, aggravate: { r: 5.5, units: 0.6, dmg: 9 }, spread: { r: 2.6, dmg: 9, slow: [0.6, 1] },
    charged: { r: 3.6, most: 2, dmg: 4 }, burning: { r: 2.1 }, shatter: { r: 2.6, dmg: 7 }, burgeon: { r: 3.2, dmg: 18, out: 5, up: 4.5 }, hyperbloom: { reach: 12, dmg: 18, speed: 15 },
    gem: { min: 0.5, join: 2.2, max: 9, radius: 0.42, mass: 2.4 }, seed: { max: 10, life: 6, join: 1.6, dmg: 6, r: 1.9 },
  },
  // ── matter: the amounts the materials are written with ──
  matter: { grass: 1, straw: 3, wood: 5, paper: 1.4, rattan: 3, snow: 7, powder: 5, pot: 6, pool: 8, sheet: 3, conduct: 1.5, wire: 2.6, ground: 3.2, slick: 0.22, thaw: 0.3 },
  /**
   * ── who there is ── hp · pace (m/s) · r: radius · mass · tall · fly: metres above ground · cost: berries · bite: what it does to whoever it stands against {force, shove, every} ·
   * habit: the one thing it does every so often {does, every, …} (habits.js): `r`, `range` metres, `units` of what it has to give, `ahead` metres, `out`/`up` a shove for unit weight, `force` a blow
   */
  kinds: {
    stove: { hp: 130, pace: 1.7, r: 0.85, mass: 2.2, tall: 1.9, cost: 2, habit: { does: 'lob', every: 2.9, range: 7, units: 2, r: 1.7 } },
    parasol: { hp: 95, pace: 1.6, r: 0.85, mass: 0.8, tall: 1.9, fly: 1.5, cost: 2, habit: { does: 'give', every: 1.7, r: 2.4, units: 1, ahead: 0 } },
    beads: { hp: 105, pace: 2.5, r: 0.75, mass: 1, tall: 1.2, fly: 0.7, cost: 2, habit: { does: 'give', every: 2.8, r: 2.5, units: 1.7, ahead: 0 } },
    porcelain: { hp: 90, pace: 2.3, r: 0.75, mass: 1.1, tall: 2.3, cost: 2, habit: { does: 'give', every: 2.9, r: 1.9, units: 2, ahead: 2.1 } },
    bellows: { hp: 115, pace: 2.0, r: 0.85, mass: 1.5, tall: 1.5, cost: 2, habit: { does: 'give', every: 3.6, r: 2.5, units: 3.4, ahead: 2.5, along: true } },
    bonsai: { hp: 270, pace: 0.95, r: 1.15, mass: 7, tall: 2.4, cost: 3, habit: { does: 'stamp', every: 4, r: 2.9, units: 2, out: 3.6, up: 2.6, force: 9 } },
    bamboo: { hp: 155, pace: 1.5, r: 0.95, mass: 2.4, tall: 2.1, cost: 2, habit: { does: 'lob', every: 3.2, range: 6.5, units: 2, r: 1.8, up: 3.4, force: 7 } },
    straw: { hp: 150, pace: 2.6, r: 0.95, mass: 1.2, tall: 2, cost: 1, bite: { force: 11, shove: 2, every: 1 }, habit: { does: 'leap', every: 3.6, range: [2.4, 5.5], up: 6, r: 1.5, out: 2.5, force: 12 } },
    cracker: { hp: 85, pace: 2.1, r: 0.78, mass: 1.2, tall: 1.5, cost: 1, bite: { force: 7, shove: 1, every: 1 }, habit: { does: 'ram', every: 4, range: 6.5, pace: 9, time: 0.9, force: 12, shove: 5 } },
    snow: { hp: 135, pace: 1.5, r: 0.85, mass: 1.8, tall: 2, cost: 1, bite: { force: 7, shove: 1.5, every: 1.1 }, habit: { does: 'lob', every: 2.6, range: 7, units: 1.4, r: 1.5, force: 5 } },
    clay: { hp: 210, pace: 1.4, r: 0.85, mass: 3, tall: 2.1, cost: 1, bite: { force: 13, shove: 3, every: 1.3 }, habit: { does: 'stamp', every: 4.4, r: 2, units: 0, out: 5, up: 2.8, force: 10 } },
    cloth: { hp: 180, pace: 2.5, r: 0.95, mass: 1.6, tall: 1.9, cost: 2, bite: { force: 13, shove: 2, every: 0.9 }, habit: { does: 'leap', every: 3.2, range: [2.4, 6], up: 6.2, r: 1.6, out: 3, force: 14 } },
    gourd: { hp: 195, pace: 1.5, r: 1.0, mass: 2.6, tall: 2.3, cost: 2, habit: { does: 'siphon', every: 1.5, r: 2.4, sip: 2, full: 4, range: 7, wide: 1.9 } },
    teapot: { hp: 230, pace: 0.9, r: 0.95, mass: 3.6, tall: 1.8, cost: 1, bite: { force: 7, shove: 1, every: 1.2 }, habit: { does: 'give', every: 3.2, r: 1.8, units: 1.6, ahead: 1.7 } },
    ox: { hp: 290, pace: 1.5, r: 1.15, mass: 6, tall: 2.2, cost: 3, bite: { force: 12, shove: 4, every: 1.3 }, habit: { does: 'ram', every: 4.8, range: 8.5, pace: 8.5, time: 1.35, force: 17, shove: 7 } },
    kite: { hp: 65, pace: 3.0, r: 0.9, mass: 0.4, tall: 0.9, fly: 1.9, cost: 1, habit: { does: 'ram', every: 2.4, range: 7.5, pace: 10, time: 0.85, force: 10, shove: 2 } },
    lotus: { hp: 125, pace: 1.7, r: 0.85, mass: 1.4, tall: 1.6, cost: 1, bite: { force: 8, shove: 1.5, every: 1 }, habit: { does: 'leap', every: 2.8, range: [2, 8], up: 7.4, r: 1.9, out: 4, force: 11 } },
    tile: { hp: 180, pace: 1.6, r: 0.88, mass: 3.2, tall: 1.6, cost: 2, bite: { force: 8, shove: 1.5, every: 1.1 }, habit: { does: 'ram', every: 4, range: 9.5, pace: 10, time: 1.5, force: 13, shove: 6 } },
    magnet: { hp: 210, pace: 1.3, r: 1.05, mass: 5, tall: 1.4, cost: 2, bite: { force: 13, shove: 1, every: 1.1 }, habit: { does: 'draw', every: 4.4, r: 6, pull: 7.5, up: 1.6 } },
    drum: { hp: 165, pace: 1.6, r: 0.92, mass: 2.6, tall: 2.1, cost: 2, habit: { does: 'stamp', every: 3.2, r: 3.4, units: 0, out: 6.5, up: 3, force: 7 } },
    rattan: { hp: 125, pace: 2.2, r: 0.82, mass: 1.4, tall: 2.1, cost: 2, bite: { force: 7, shove: 1, every: 1 }, habit: { does: 'hurl', every: 3, reach: 2.6, most: 3.4, range: 15, r: 1.7, force: 6 } },
    kun: { hp: 1500, pace: 1.0, r: 2.5, mass: 34, tall: 3.4, fly: 0.9, cost: 0, bite: { force: 24, shove: 8, every: 1.6 }, habit: { does: 'tide', every: 5, r: 4.6, units: 3, rise: 0.16, most: 0.95 } },
    candle: { hp: 2300, pace: 1.3, r: 1.9, mass: 26, tall: 3.2, fly: 0.8, cost: 0, bite: { force: 26, shove: 6, every: 1.4 }, habit: { does: 'season', every: 6.5, r: 5, units: 2.6 } },
  },
  // ── what may be found and set out ──
  things: {
    keg: { r: 0.62, tall: 1.2, fuse: 0.5, blast: 3.6, out: 6.5, up: 6, dmg: 22, knock: 9 }, brazier: { r: 0.7, tall: 1.3, every: 1.1 }, boulder: { r: 0.85, mass: 6 }, hay: { r: 0.95, tall: 1.4, mass: 1.6 }, vat: { r: 0.8, tall: 1.4, knock: 7, spill: 3 },
    icebox: { r: 0.8, tall: 1.2, every: 1.6, reach: 2.4, units: 0.8 }, bough: { r: 0.6, tall: 3.4, spread: 4.2 }, pinwheel: { r: 0.5, tall: 2.6, every: 4.2, ahead: 2.4, reach: 2.8, units: 3 }, cap: { r: 1.1, tall: 1, up: 9.5, again: 1.2 },
  },
  // ── weather: every so many seconds, how much; `wild`: at its worst ──
  sky: {
    bolt: { every: [7, 1.1], units: 3, r: 1.9, force: 12 }, rain: { every: 1.6, units: [0.55, 1.1], drop: [0.9, 0.3] }, cold: { every: 2, units: [0.32, 1], warm: 2.6 }, ember: { every: [4.2, 0.45], units: 2, r: 1.5 },
    gust: { every: [7.5, 3], lasts: [1.6, 2.6], out: [2.3, 4.6] }, tide: { rise: 1.1 },
  },
};
