// Balance — every number of 霁野 that a designer tunes, in one place. Plain data: no behaviour, no imports. The rest of the game reads from here and nowhere else
// keeps a second copy, so changing a figure here changes it everywhere it matters — a cost, a pace, a reach, how hard a reaction lands, who comes in which wave.
// (What is NOT here: the rules themselves — the one table of meetings is the framework's — and the looks: particle counts, colours, timings of an animation.)
//
// To try a figure without editing this file, override it from outside (see `tune` at the bottom):
//   in the address bar      ?tune=orb.cost=20;enemies.nib.hp=80;levels.scree.mana=400
//   in the console          tune('cores.fire.dmg', 40)      tune()  → what is overridden      tune(null) → back to the file
// Paths are the keys of BALANCE below; a value is a number, true/false, or JSON (an array, an object).
//
// Units: metres, seconds, hit points, 灵力 (mana). "B" is the reaction blow of the level being played (difficulty.reactBase, raised a little level by level):
// most elemental damage that no core dealt is so many B.

export const BALANCE = {
  // ── the purse and the lamp ──
  economy: {
    mana: 200,                 // what a level starts with, if it does not say
    lamp: 20,                  // lamp-fire a level starts with, if it does not say
    buildTime: 16,             // the length of the breather shown between waves (the next wave still waits for the player)
    waveBonus: 18,             // mana for clearing a wave…
    waveBonusGrow: 5,          // …and this much more for each wave before it
    refund: 0.6,               // what taking back a piece that has stood through a fight returns, of what was spent on it (a fresh one: all of it)
    plankPerMetre: 2.2,        // a timber costs by the metre (never less than pieces.plank.cost)
    plankMax: 9.5,             // the longest timber that can be drawn
    stars: [0.85, 0.45],       // lamp left, of the whole lamp, for three stars and for two
  },
  // ── how tough everything that walks in is ──
  difficulty: {
    hard: 1.2,                 // every enemy's hit points, over all
    waveGrow: 0.15,            // each wave adds this much of the level's base to them
    tierHp: 0.22,              // each level after the first adds this much (a level may say `hp` outright instead)
    reactBase: 20,             // B: the reaction blow on the first level
    tierReact: 0.16,           // each level after the first adds this much to B
  },
  // ── element orbs, ley blossoms ──
  orb: { cost: 30, units: 4, r: 2.4 },                       // an orb: its price, how much it lets go of, how far that reaches
  ley: { every: 5, units: 1, reach: 1.2, hp: 26, lure: 12 },  // a blossom gives `units` every `every` s to what stands within `reach`; its hit points (× level); how far out of their way (path cost) they go to trample it
  gust: { out: 1.75, up: 1.125 },                            // the shove one unit of wind let go gives something of unit weight
  // ── 元构件: what the hand holds. Sizes are before the world scale (kinds.js: K) ──
  pieces: {
    block: { cost: 14, hp: 440, mass: 5, half: [0.78, 0.78, 0.78], footR: 0.95 },
    plank: { cost: 5, hp: 220, mass: 2.2, half: [2.3, 0.17, 0.55], footR: 0.75, buoyancy: 1.25 },
    boulder: { cost: 18, hp: 9999, mass: 7, radius: 0.8, footR: 0.8 },
    seat: { cost: 25, hp: 260, mass: 3.2, half: [0.56, 0.62, 0.56], footR: 0.85 },
    bud: { cost: 10, hp: 80, mass: 1.6, half: [0.36, 0.5, 0.36], footR: 0.55 },
  },
  gem: { hp: 9999, mass: 3, radius: 0.5, footR: 0.5, min: 0.4, join: 2.6, max: 10 },   // 晶石. min: the least stone has to bind for one to hold together; join: how near another has to lie for a new one to grow onto it; max: how many may lie about at once
  seed: { max: 14, life: 6, bloom: 1.2, bloomR: 2.2, popR: 3.6 },                        // bloom seeds. max about at once; seconds before one opens by itself; that puff, in B, and its reach; how far one set off throws what it holds
  // ── what each element makes of a seat: a core ──
  cores: {
    fire: { hp: 260, range: 9, cd: 1.7, dmg: 20 },
    water: { hp: 260, range: 8.5, cd: 0.55, dmg: 8 },
    volt: { hp: 260, range: 8, cd: 1.25, dmg: 18 },
    ice: { hp: 260, range: 5.2, cd: 1.6, dmg: 10 },
    wind: { hp: 260, range: 9, cd: 4.2, dmg: 9 },
    stone: { hp: 320, range: 11, cd: 3.0, dmg: 20 },
    flora: { hp: 260, range: 8.5, cd: 1.5, dmg: 12 },
  },
  // ── what each element makes of a block: a device (stone in stone is a wall) ──
  devices: {
    water: { name: 'fountain', hp: 260, range: 4.4, cd: 0.9, dmg: 3 },
    fire: { name: 'jet', hp: 260, range: 5.6, cd: 0.28, dmg: 7 },
    volt: { name: 'pylon', hp: 230, range: 7.5, cd: 0.45, dmg: 10 },
    ice: { name: 'lantern', hp: 260, range: 4.6, cd: 1.0, dmg: 4 },
    wind: { name: 'bellows', hp: 260, range: 6.5, cd: 3.4, dmg: 8 },
    flora: { name: 'pod', hp: 260, range: 6.5, cd: 4.2, dmg: 0 },
    stone: { name: 'bastion', hp: 720, mass: 7, half: [0.7, 1.05, 0.7], footR: 1.0, wall: true },
  },
  // ── what each element makes of a bud: a plant ──
  plants: {
    water: { name: 'honey', hp: 120, every: 10, give: 8, plain: true },
    flora: { name: 'thorn', hp: 200, reach: 1.5, every: 0.6, dmg: 5, flat: true, wear: 5, mass: 1.6, half: [0.6, 0.16, 0.6], footR: 0.2 },
    wind: { name: 'puff', hp: 80, reach: 2.1, dmg: 18 },
    fire: { name: 'ember', hp: 140, reach: 2.0, every: 0.6, dmg: 10 },
    ice: { name: 'rime', hp: 140, reach: 2.0, every: 0.9, dmg: 6 },
  },
  // ── how a core grows with what it holds, and how matter turns ──
  growth: {
    turnAt: { seat: 3, bud: 2, block: 3 },   // units of one element inside before it becomes something else
    steps: [9, 17],                          // a core's store at level 2 and level 3
    store: 20,                               // the most a core holds of its element
    born: 4,                                 // what one set down already turned starts with
    hp: 1.3,                                 // × per level
    dmg: 0.6,                                // + of base per level
    range: 1.1,                              // + metres per level
    rate: 0.12,                              // + of base firing rate per level
    device: 0.15,                            // + of a device's strength per level
    frost: 0.6,                              // how much frost on a core slows it, at most
    proof: 1,                                // a splash smaller than this does nothing to a finished core
  },
  // ── what the cores throw ──
  shots: {
    fire: { radius: 2.3, speed: 13, ground: 2, out: 0.8 },                       // a firebomb: its reach; how much fire it leaves on the ground; how hard it throws what is loose
    flora: { radius: 2.1, speed: 12 },
    water: { speed: 20, splash: 1.5, puddle: 2, puddleR: 2.4, puddleEvery: 2.8 },   // a bolt wets those beside its target, and every so often leaves a puddle
    volt: { jumps: 2, falloff: 0.82, reach: 3.8, wetReach: 6.5, spark: 1.8 },      // chain lightning: jumps (+1 a level), what each keeps of the last, how far it jumps dry and through the wet
    wind: { radius: 4.2, grow: 0.4, life: 2.4, beat: 0.75, pull: 13, out: 7, up: 4.5, carried: 0.7 },   // a whirlwind: reach (+grow a level), how long it turns, how often it strikes, how hard it draws in, how hard it bursts, what it deals of an element it has taken up
    stone: { life: 7, mass: 4, force: 1.1, forceGrow: 0.25 },                    // a hurled boulder: how long it lasts, its weight, how hard it hits (+ a level)
    device: {
      fountain: { slow: 0.85, hold: 1.3 }, lantern: { slow: 0.68, hold: 1.4 },   // pace of those inside, and for how long after
      jet: { at: 0.55, wide: 0.5, strong: 4 },                                   // where along its reach the flame falls, how wide, and every which lick sets turf alight
      bellows: { at: 0.55, wide: 0.5 },
      pylon: { wire: 0.95, alone: 2.8, aloneDmg: 0.5 },                          // how near the wire strikes; an unpaired rod's own reach and share of damage
      pod: { seeds: 1, most: 16 },                                               // seeds of its own at once (+1 a level); never more than `most` seeds in the field
    },
    plant: { puffR: 4.4, puffStun: 1.5, thornSlow: [0.7, 0.8], rimeSlow: [0.6, 1.1] },
    wallBite: 12,                // what 岩嶂 deals back to whoever strikes it (× the level's toughness)
    coreBurst: { r: 3.2, dmg: 20 },   // a core that shatters is a blow
    carrier: { r: 1.6, dmg: 10, most: 20, lets: 1 },   // a boulder that carries an element strikes: reach beyond its own size, damage (+ impact, up to `most`), and how much of what it carries is knocked loose
    kinetic: { core: 0.4, plant: 0.3, boulder: 1.25 },   // how hard each kind of piece hits when it rolls or falls into someone
  },
  // ── who walks in ──
  // hp, speed (m/s), radius, mass, reward (mana), atk (damage to what it strikes), dmg (lamp-fire it costs), height; fly: metres above ground; shield: units of ward
  // el: the element it is by nature (a wave may say another: then it is that, and gives that) · flesh: what it is made of, if not plain flesh (evolution.js: FLESHES) · bears: [kind, n], who is left when it is slain
  // habit: what it does once every so many seconds, whoever it is (enemies.js: HABITS) — {does: 'mend' | 'give' | 'draw' | 'leap', every, …}: mend {r, share, flat}: how far, how much of each one's hit points + how many ·
  //   give {r, units}: lets go of its own element under itself · draw {r, pull, up}: what is loose round it comes to it · leap {out, up}: throws itself on ahead, over whatever is there
  enemies: {
    nib: { rig: 'nib', hp: 60, speed: 1.75, radius: 0.5, mass: 1, reward: 6, scale: 1.6, atk: 9, dmg: 1, height: 1.7 },
    dash: { rig: 'dash', hp: 42, speed: 3.3, radius: 0.55, mass: 0.8, reward: 7, scale: 1.55, atk: 6, dmg: 1, height: 1.2 },
    brute: { rig: 'brute', hp: 460, speed: 1.05, radius: 1.0, mass: 7, reward: 26, scale: 1.9, atk: 60, dmg: 3, height: 2.7, smasher: true },
    ray: { rig: 'ray', hp: 64, speed: 2.5, radius: 0.75, mass: 0.7, reward: 9, scale: 1.5, atk: 0, dmg: 1, height: 0.9, fly: 3.4 },
    shell: { rig: 'shell', hp: 240, speed: 1.15, radius: 0.9, mass: 4, reward: 18, scale: 1.75, atk: 26, dmg: 2, height: 1.65, shield: 5 },
    hex: { rig: 'hex', hp: 130, speed: 1.35, radius: 0.55, mass: 1, reward: 16, scale: 1.65, atk: 0, dmg: 2, height: 2.2, habit: { does: 'mend', every: 4, r: 6, share: 0.2, flat: 30 } },
    straw: { rig: 'straw', hp: 110, speed: 1.6, radius: 0.5, mass: 0.8, reward: 9, scale: 1.6, atk: 9, dmg: 1, height: 2.1, flesh: 'straw' },
    burr: { rig: 'burr', hp: 75, speed: 2.0, radius: 0.55, mass: 1.4, reward: 9, scale: 1.5, atk: 12, dmg: 2, height: 1.5, flesh: 'powder' },
    sop: { rig: 'sop', hp: 230, speed: 1.15, radius: 0.85, mass: 3, reward: 15, scale: 1.7, atk: 18, dmg: 2, height: 1.5, flesh: 'sponge' },
    blow: { rig: 'blow', hp: 150, speed: 1.3, radius: 0.65, mass: 1.6, reward: 14, scale: 1.65, atk: 9, dmg: 2, height: 2.1, el: 'wind', habit: { does: 'give', every: 5, r: 4.2, units: 3 } },
    bell: { rig: 'bell', hp: 95, speed: 1.35, radius: 0.7, mass: 0.7, reward: 12, scale: 1.6, atk: 0, dmg: 1, height: 1.4, fly: 3.2, el: 'water', habit: { does: 'give', every: 2.5, r: 2.4, units: 1.5 } },
    hop: { rig: 'hop', hp: 80, speed: 1.5, radius: 0.6, mass: 1, reward: 10, scale: 1.5, atk: 8, dmg: 1, height: 1.2, habit: { does: 'leap', every: 3, out: 9, up: 7 } },
    coat: { rig: 'coat', hp: 170, speed: 1.3, radius: 0.6, mass: 2, reward: 8, scale: 1.6, atk: 14, dmg: 3, height: 2.9, bears: ['nib', 3] },
    lode: { rig: 'lode', hp: 260, speed: 1.05, radius: 0.95, mass: 5, reward: 18, scale: 1.6, atk: 20, dmg: 2, height: 1.4, habit: { does: 'draw', every: 4.5, r: 7, pull: 7, up: 1.6 } },
    boss: { rig: 'warden', hp: 4200, speed: 0.8, radius: 1.8, mass: 40, reward: 250, scale: 3.4, atk: 200, dmg: 20, height: 4.6, smasher: true, boss: true },
  },
  // ── what things do to something alive ──
  creature: {
    warded: 0.12,              // how much of a blow gets through a ward
    ownElement: 0.15,          // how much of its own element hurts one that is that element by nature
    brittle: 1.8,              // superconduct: how much harder anything that strikes rather than burns hits
    exposed: 1.35,             // swirl: how much more of that element it takes
    scald: 0.22, burn: 0.22, jolt: 0.2,   // what a unit of steam, fire, lightning reaching it costs it, in B
    shock: 1.25, alight: 4.2,  // what a unit of a charge wearing in the wet on it, and of green burning on it, costs it, in B
    feel: { shatter: 2.4, aggravate: 1.5, spread: 1.5 },   // its own hurt when these happen on it, in B
    amp: { vaporize: [1.5, 2], melt: [2, 1.5] },           // how much harder the blow lands that set these off: [fire arriving, the other arriving]
    freeze: { least: 1.2, resist: { boss: 0.3, smasher: 0.6 }, wane: 0.62, floor: 0.2, mend: 0.04, grace: 3 },   // a freeze: its least length; how much of it the big ones feel; each freeze shortens the next by this, down to the floor, mending per second; seconds after a thaw it cannot be frozen
    kinetic: 3.2,              // damage per unit of impact (closing speed × weight) of a body that runs into it
    fall: { safe: 7.5, per: 9, mass: 0.15 },   // landing faster than `safe` m/s: damage per m/s over (heavier ones a little more)
    drown: 1.15,               // water this deep carries it off (or 45% of its height, if that is more)
    wade: 0.72, chilled: 0.75, // pace in water; pace with frost on it
    climb: [0.6, 0.6, 1.22],   // pace lost per unit of grade, and the least and most a slope makes of it
    attack: { every: 1.0, smasherEvery: 1.5, shove: 0.45, smasherShove: 9, leyAtLeast: 8 },   // how often it strikes what bars its way, and how hard that knocks it
    wardDown: 2.2,             // seconds it reels when its ward is gone
    brittleWard: { ice: 1.6, stone: 1.6, other: 0.5 },   // how much of a ward a heavy blow knocks off, by what it is made of
  },
  // ── what each reaction does to the world round it (reactions.js: WORLD). Damage in B ──
  reactions: {
    event: 0.3,                // a meeting that uses up less than this is nothing to see
    overload: { r: 3.2, out: 6, up: 5.5, dmg: 1.9, stun: 0.5, crack: 2.5 },
    superconduct: { r: 3.6, hold: 12, crack: 1, dmgR: 3.4, dmg: 0.7 },
    swirl: { r: 3.8, pull: 2.5, dmg: 0.7, hold: 6 },
    aggravate: { r: 6, units: 0.5, dmg: 0.9 },
    spread: { r: 2.6, dmg: 0.7, slow: [0.6, 1], units: 0.5 },
    charged: { r: 4.2, most: 2, dmg: 0.3 },
    burning: { r: 2.4 },
    shatter: { r: 3, dmg: 0.8 },
    burgeon: { r: 3.6, dmg: 3, out: 6, up: 5 },
    hyperbloom: { reach: 14, dmg: 3.4, speed: 17 },
  },
  // ── matter: the handful of amounts the materials are written with (evolution.js) ──
  matter: {
    wood: 1, grass: 1,         // how much there is to burn in a beam, and in a patch of turf (fire eats two tenths a second)
    straw: 3,                  // how much green there is in a man of straw (fire eats two tenths a second)
    pool: 8, sheet: 3,         // how much of itself a river or lava has to meet what falls on it at one place; how thick a lake's ice is
    thaw: 0.3,                 // how fast a freeze thaws on the ground
    river: { units: 1, every: 0.9 }, lava: { units: 1, every: 0.5 },   // what the land gives whatever stands in it
    soak: 0.15,                // how deep a thing must stand in a liquid before it seeps in
    conduct: 1.5, groundConduct: 2.6,   // how far lightning jumps from one wet thing to the next; over wet ground
    slick: 0.2,                // how well ice holds what stands on it, of 1
    warded: { shell: 5, other: 4, warden: 7 },   // units in a ward
  },
  // ── what a level sets down (levels/region.js, levels/mech.js). Damage in B ──
  fixtures: {
    keg: { r: 4.2, dmg: 1.8, out: 5, up: 6.5, fuse: 0.3, tapFuse: 0.75, knock: 5 },
    bough: { spread: 6.5, dmg: 1.7 },
    draft: { r: 1.7, up: 10.5, upFed: 4.5, out: 1.6, outFed: 2.5, gustOut: 6.5, again: 2.6 },   // an updraft: its size, how hard it throws up (more while fed), out, and downwind in a gust; seconds before it throws the same thing again
    cold: { every: 4, units: 1, warmth: 2.6 },                                                   // the ridge's frost; how far from a thing with fire in it the cold does not reach
    vent: { reach: 2.6, every: 2 },
    cap: { r: 1.5, up: 6.5, out: 1.2, upAwake: 14, outAwake: 7.5 },
    ward: { wide: 7.5, wait: 13, call: 6, crowd: 5.5 },
    prism: { gather: 16, beam: 1.6, shine: 2.6, beat: 0.3, dmg: 0.8, units: 0.6 },
    mire: { r: 3, every: 2 },
    crystal: { r: 5.5, dmg: 1.5, knock: 6 },
    gusts: { period: 16, dur: 5, strength: 5, first: 9 },
    storm: { period: 10, wetEvery: 2.2, first: 7, r: 5, dmg: 1.8, units: 2, out: 3.5, outR: 3.5 },
    tide: { low: 0, high: 1.6, lowT: 24, highT: 15, moveT: 5, first: 14 },
    volcano: { bombs: 3, r: 3.4, dmg: 2.4, out: 5, force: 2.2 },   // what the far mountain throws at each rising tide
    warden: { wardEvery: 11, stompEvery: 8, ward: 7, kin: 3, kinHp: 1.3, stompR: 7, stompOut: 4, stompUp: 7, stompDmg: 45, stompDmgR: 5 },
  },
  // ── the levels: what each starts with, how tough it is, and who comes ──
  // mana, lamp (default economy.lamp), hp: toughness of everything that walks in (× difficulty.hard, growing wave by wave), bot: the elements the level is built round
  // (the test bot throws these; the ley blossoms open in this order), waves: a list of groups [kind, how many, gap (s), entrance, delay (s), {el, shield, hp, speed, …}]
  levels: {
    scree: { mana: 120, hp: 2.6, bot: ['fire', 'water'], waves: [
      [['nib', 8, 1.0, 0]],
      [['nib', 10, 0.8, 0], ['dash', 5, 1.0, 0, 6]],
      [['nib', 12, 0.45, 0], ['straw', 4, 0.6, 0, 3], ['dash', 4, 0.9, 0, 9]],                                    // a tight pack: made for the hillside
      [['brute', 1, 7, 0], ['nib', 12, 0.6, 0, 3], ['dash', 6, 0.8, 0, 12]],
      [['brute', 2, 8, 0], ['nib', 12, 0.5, 0, 2], ['burr', 4, 0.9, 0, 5], ['dash', 10, 0.6, 0, 10]],
    ] },
    gorge: { mana: 140, hp: 2.6, bot: ['fire', 'flora', 'wind'], waves: [
      [['nib', 9, 0.9, 0]],
      [['nib', 10, 0.7, 0], ['dash', 6, 0.8, 0, 6]],
      [['shell', 2, 4, 0], ['nib', 10, 0.5, 0, 3], ['straw', 4, 0.7, 0, 6]],
      [['dash', 12, 0.45, 0], ['hop', 4, 1, 0, 4], ['ray', 4, 1.6, 0, 8]],                                    // a race for the bridges, and the first wings: no ravine stops those
      [['brute', 2, 6, 0], ['hex', 2, 4, 0, 4], ['nib', 16, 0.5, 0, 5], ['ray', 5, 1.4, 0, 14]],
      [['brute', 3, 5, 0], ['shell', 3, 3, 0, 4], ['dash', 14, 0.45, 0, 8], ['nib', 12, 0.45, 0, 12], ['straw', 4, 0.6, 0, 10], ['ray', 6, 1.2, 0, 18], ['hex', 2, 4, 0, 20]],
    ] },
    gap: { mana: 150, hp: 2.8, bot: ['wind', 'stone', 'ice'], waves: [
      [['nib', 10, 0.9, 0]],
      [['dash', 8, 0.7, 0], ['nib', 8, 0.8, 0, 5]],
      [['shell', 2, 4, 0], ['nib', 12, 0.5, 0, 3], ['blow', 2, 4, 0, 5]],
      [['nib', 20, 0.4, 0]],                                                             // a long tight column: the whole trough full of them
      [['brute', 2, 6, 0], ['hex', 2, 4, 0, 4], ['dash', 10, 0.5, 0, 6], ['lode', 1, 1, 0, 8], ['ray', 5, 1.4, 0, 12]],
      [['brute', 3, 5, 0], ['shell', 3, 3, 0, 4, { shield: 'wind' }], ['nib', 14, 0.45, 0, 8], ['lode', 2, 5, 0, 6], ['dash', 12, 0.45, 0, 14], ['ray', 6, 1.2, 0, 18]],
    ] },
    // tide: the water's levels and its clock (see fixtures.tide)
    tide: { mana: 130, hp: 3.2, bot: ['volt', 'water', 'ice'], tide: { low: 0, high: 1.45, lowT: 20, highT: 9, moveT: 5, first: 24 }, waves: [
      [['nib', 12, 0.9, 0]],
      [['nib', 12, 0.7, 0], ['dash', 8, 0.7, 0, 8]],
      [['shell', 3, 3.5, 0, 0, { shield: 'water' }], ['nib', 14, 0.6, 0, 3], ['sop', 1, 1, 0, 6]],
      [['dash', 14, 0.5, 0], ['ray', 3, 1.5, 0, 6], ['bell', 3, 2.5, 0, 4]],
      [['brute', 2, 6, 0], ['hex', 2, 4, 0, 4], ['nib', 20, 0.5, 0, 5, { el: 'water' }], ['ray', 5, 1.4, 0, 14]],
      [['brute', 3, 5, 0], ['shell', 3, 3, 0, 4, { shield: 'volt' }], ['dash', 16, 0.45, 0, 8], ['nib', 16, 0.45, 0, 12], ['sop', 2, 4, 0, 10], ['ray', 7, 1.2, 0, 18], ['hex', 2, 4, 0, 22]],
    ] },
    tarn: { mana: 120, hp: 3.2, bot: ['fire', 'stone', 'ice', 'wind'], waves: [
      [['nib', 10, 0.9, 0], ['nib', 5, 1.2, 1, 4]],
      [['dash', 10, 0.6, 0], ['nib', 8, 0.9, 1, 3, { el: 'ice' }]],
      [['shell', 2, 4, 1, 0, { shield: 'ice' }], ['nib', 16, 0.5, 0, 2]],
      [['ray', 7, 1.2, 0], ['dash', 10, 0.5, 1, 3], ['hop', 5, 0.9, 0, 5]],                                      // the wings do not care about the ice; the runners take the shore
      [['brute', 2, 6, 0], ['hex', 2, 4, 1, 3], ['nib', 18, 0.5, 0, 5, { el: 'ice' }], ['ray', 4, 1.3, 1, 12], ['bell', 2, 3, 1, 10, { el: 'ice' }]],
      [['brute', 2, 5, 1], ['brute', 1, 5, 0, 2], ['shell', 3, 3, 0, 4, { shield: 'ice' }], ['dash', 14, 0.45, 1, 8], ['nib', 16, 0.45, 0, 12], ['coat', 2, 3, 0, 10], ['ray', 8, 1.1, 0, 18]],
    ] },
    caldera: { mana: 120, hp: 3.4, bot: ['stone', 'water', 'ice', 'wind'], tide: { low: 0, high: 1.8, lowT: 22, highT: 12, moveT: 5, first: 20 }, waves: [
      [['nib', 12, 0.9, 0]],
      [['nib', 10, 0.7, 0, 0, { el: 'fire' }], ['dash', 8, 0.7, 0, 6]],
      [['shell', 3, 3.5, 0, 0, { shield: 'fire' }], ['nib', 16, 0.6, 0, 3]],
      [['dash', 14, 0.5, 0], ['burr', 5, 0.8, 0, 5], ['ray', 6, 1.4, 0, 6, { el: 'fire' }]],
      [['brute', 2, 6, 0], ['hex', 2, 4, 0, 4], ['nib', 20, 0.5, 0, 5, { el: 'fire' }], ['ray', 4, 1.3, 0, 14], ['bell', 2, 3, 0, 12, { el: 'fire' }]],
      [['brute', 3, 5, 0], ['shell', 3, 3, 0, 4, { shield: 'fire' }], ['dash', 16, 0.45, 0, 8], ['nib', 14, 0.45, 0, 12, { el: 'fire' }], ['coat', 2, 3, 0, 10, { el: 'fire' }], ['ray', 8, 1.1, 0, 18], ['hex', 2, 4, 0, 22]],
    ] },
    isles: { mana: 250, hp: 3.0, bot: ['wind', 'volt', 'stone'], waves: [
      [['nib', 10, 0.8, 0], ['ray', 3, 1.6, 1, 4, { hp: 0.6 }]],
      [['dash', 10, 0.7, 0], ['ray', 5, 1.2, 1, 3, { hp: 0.7 }]],
      [['shell', 2, 3.5, 0], ['nib', 11, 0.6, 0, 3], ['blow', 2, 4, 0, 5], ['ray', 5, 1.1, 1, 8, { el: 'volt' }]],
      [['ray', 14, 0.6, 1]],                                                             // nothing but wings
      [['brute', 2, 5, 0], ['hex', 2, 4, 0, 3], ['nib', 12, 0.5, 0, 4], ['coat', 1, 1, 0, 6], ['hop', 3, 1, 0, 8], ['ray', 8, 0.9, 1, 8, { el: 'ice' }]],
      [['brute', 3, 4.5, 0], ['ray', 12, 0.6, 1, 2], ['dash', 14, 0.45, 0, 6], ['ray', 6, 0.8, 1, 10, { el: 'fire' }], ['bell', 2, 2.5, 1, 6, { el: 'volt' }], ['hex', 2, 3, 0, 12], ['shell', 3, 2.6, 0, 14]],
    ] },
    crown: { mana: 200, lamp: 24, hp: 3.4, bot: ['fire', 'water', 'stone', 'ice', 'volt'], waves: [
      [['nib', 12, 0.8, 0]],
      [['dash', 10, 0.6, 0], ['nib', 10, 0.8, 0, 5, { el: 'flora' }]],
      [['shell', 3, 3.5, 0, 0, { shield: 'ice' }], ['nib', 16, 0.5, 0, 3], ['ray', 5, 1.3, 0, 10, { hp: 0.7 }]],
      [['brute', 2, 6, 0], ['hex', 2, 4, 0, 4], ['dash', 12, 0.45, 0, 6], ['coat', 2, 3, 0, 8], ['straw', 4, 0.7, 0, 5]],
      [['brute', 3, 5, 0], ['shell', 3, 3, 0, 4, { shield: 'volt' }], ['nib', 14, 0.45, 0, 8, { el: 'water' }], ['sop', 2, 4, 0, 10], ['lode', 1, 1, 0, 14], ['ray', 7, 1.1, 0, 16, { hp: 0.8 }], ['hex', 2, 4, 0, 20]],
      [['boss', 1, 1, 0, 0, { hp: 0.5 }], ['nib', 16, 0.7, 0, 8], ['dash', 8, 0.6, 0, 22], ['burr', 4, 0.8, 0, 26], ['blow', 1, 1, 0, 14], ['shell', 2, 4, 0, 30, { shield: 'fire' }], ['ray', 6, 1.3, 0, 36, { hp: 0.8 }]],   // the Warden, and those who walk with him
    ] },
  },
};

// ── overrides: ?tune=a.b=1;c.d=2 in the address bar, and what tune() has stored on this device ──
const KEY = 'jiye.tune';
const parse = (v) => { try { return JSON.parse(v); } catch (e) { return v; } };
/** set BALANCE[path] (dotted) to value → true if there is such a path */
function put(path, value) { const ks = String(path).split('.'); let o = BALANCE; for (let i = 0; i < ks.length - 1; i++) { o = o[ks[i]]; if (o === null || typeof o !== 'object') return false; } const k = ks[ks.length - 1]; if (!(k in o)) return false; o[k] = value; return true; }
/** what is overridden on this device: {path: value} */
function stored() { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } }
/** the overrides in force for this page: stored ones, then the address bar's (which win) */
export const TUNED = {};
if (typeof location !== 'undefined') {
  const all = { ...stored() }; for (const part of (new URLSearchParams(location.search).get('tune') || '').split(';')) { const i = part.indexOf('='); if (i > 0) all[part.slice(0, i).trim()] = parse(part.slice(i + 1)); }
  for (const k in all) if (put(k, all[k])) TUNED[k] = all[k]; else console.warn('tune: no such figure', k);
}
/**
 * From the console: tune('orb.cost', 20) stores an override and reloads (the tables that hang on these figures are built as the page loads);
 * tune('orb.cost') reads a figure; tune() lists what is overridden; tune(null) forgets all of it and reloads.
 */
export function tune(path, value) {
  if (path === undefined) return { ...TUNED };
  if (path === null) { localStorage.removeItem(KEY); location.reload(); return; }
  if (value === undefined) { let o = BALANCE; for (const k of String(path).split('.')) o = o == null ? undefined : o[k]; return o; }
  const s = stored(); s[path] = value; localStorage.setItem(KEY, JSON.stringify(s)); location.reload();
}

/** what a level file takes from the table: {mana, lamp, hpScale, bot, waves} of `key`, the waves as the groups the game reads */
export function level(key) {
  const L = BALANCE.levels[key]; if (!L) throw new Error('balance: no level ' + key);
  return { ...L, hpScale: L.hp, waves: L.waves.map((w) => w.map(([t, n, gap = 1, sp = 0, delay = 0, extra = {}]) => ({ t, n, gap, sp, delay, ...extra }))) };
}
