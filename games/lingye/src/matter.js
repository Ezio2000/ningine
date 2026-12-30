// What everything is made of. This is the whole of what tells two things in this world apart under the elements (framework: evolve/material): numbers. Where grass burns and rock does not, where wool
// drinks a storm and a slick hide lets it run off, where iron carries lightning — it is said here, and nowhere else.
import { material, impressionable } from '@ningine/gameplay';
import { BALANCE } from './balance.js';

const LOOSE = { wind: 0, stone: 0 }, NIL = { steam: 0, frozen: 0, quicken: 0 };
/** elements that can become somebody's nature */
export const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];

// ── the ground ──
const earth = { fade: { fire: 0.42, water: 0.045, ice: 0.05, volt: 0.55, flora: 0.05, steam: 0.32, quicken: 0.12, frozen: 0.10, _: 0.3 }, pass: { fire: 0.45, water: 0.16, volt: 0.6, ice: 0.10, steam: 0.3, flora: 0.05, frozen: 0.05, quicken: 0.1, _: 0.2 }, conduct: { volt: 1.4 } };
export const GROUND = {
  // turf is made of what is green, and it grows again
  turf: material('turf', { ...earth, own: 'flora', source: true, wells: 0.012, made: { flora: 1.3 }, store: { flora: 1.3, _: 0 }, hold: { ...LOOSE, fire: 1.4, volt: 0.7, _: 1.4 }, fade: { ...earth.fade, fire: 0.30 }, pass: { ...earth.pass, fire: 0.85 }, brim: { fire: 0.62 }, wear: { burning: 2.6 } }),
  moss: material('moss', { ...earth, own: 'flora', source: true, wells: 0.03, made: { flora: 0.7, }, store: { flora: 0.7, _: 0 }, hold: { ...LOOSE, fire: 0.8, _: 1.8 }, fade: { ...earth.fade, fire: 0.55, water: 0.02 }, brim: { fire: 0.7 }, wear: { burning: 1.6 } }),
  tall: material('tall', { ...earth, own: 'flora', source: true, wells: 0.02, made: { flora: 3.6 }, store: { flora: 3.6, _: 0 }, hold: { ...LOOSE, fire: 2.6, volt: 0.7, _: 1.6 }, fade: { ...earth.fade, fire: 0.24 }, pass: { ...earth.pass, fire: 1.2 }, brim: { fire: 0.62 }, wear: { burning: 2.2 } }),   // high and dry: there is a great deal of it to burn
  soil: material('soil', { ...earth, hold: { ...LOOSE, fire: 0.7, volt: 0.5, _: 1.3 } }),
  sand: material('sand', { ...earth, hold: { ...LOOSE, fire: 0.6, volt: 0.5, _: 1.4 }, fade: { ...earth.fade, water: 0.012 } }),
  rock: material('rock', { ...earth, hold: { ...LOOSE, fire: 0.9, volt: 0.4, _: 0.9 }, fade: { ...earth.fade, fire: 0.34, water: 0.07 } }),
  snow: material('snow', { ...earth, own: 'ice', made: { ice: 1.2 }, store: { ice: 1.2, _: 0 }, hold: { ...LOOSE, fire: 0, water: 0.8, _: 1 }, pour: { fire: 1, _: 0 }, spent: 'soil' }),
  water: material('water', { own: 'water', source: true, wells: 1.2, made: { water: 2 }, hold: { ...LOOSE, fire: 0, volt: 2.6, _: 2 }, fade: { water: 0, frozen: 0.035, ice: 0.05, volt: 0.05, steam: 0.4, flora: 0.12, _: 0.3 }, pass: { water: 1.1, volt: 1.6, frozen: 0.12, steam: 0.3, _: 0.3 }, conduct: { volt: 3.2 }, bears: { frozen: 0.35, ice: 0.5 } }),
  ice: material('ice', { own: 'ice', made: { ice: 5 }, store: { ice: 5, _: 0 }, hold: { ...LOOSE, fire: 0, water: 0.6, _: 1 }, fade: { water: 0.06, volt: 0.4, steam: 0.4, _: 0.2 }, pour: { fire: 1, _: 0 }, pass: { water: 0.2, volt: 0.5, ice: 0.015, frozen: 0.015, _: 0.1 }, conduct: { volt: 1.6 }, spent: 'water' }),
  lava: material('lava', { own: 'fire', source: true, wells: 0.35, made: { fire: 3 }, hold: { ...LOOSE, water: 0, ice: 0, _: 3 }, fade: { fire: 0, steam: 0.4, _: 0.6 }, pass: { fire: 1.3, _: 0.2 }, bears: { fire: -0.5 } }),
};

// ── the living: what their hides are like ──
const hide = { fade: { fire: 0.16, water: 0.07, volt: 0.35, ice: 0.10, flora: 0.08, steam: 0.4, frozen: 0.18, quicken: 0.12, _: 0.2 }, pass: { fire: 0.35, water: 0.3, volt: 0.8, ice: 0.12, frozen: 0, steam: 0.2, flora: 0.08, _: 0.2 }, conduct: { volt: 1.7 } };
const HIDES = {
  fur: { hold: { ...LOOSE, steam: 0.5, _: 2.2 } },
  slime: { hold: { ...LOOSE, steam: 0.8, water: 3.2, _: 1.8 }, conduct: { volt: 2.4 } },
  rind: { hold: { ...LOOSE, steam: 0.3, _: 1.3 }, hard: 0.72 },                                                    // rock grown over a beast
  stone: { hold: { ...LOOSE, steam: 0.3, _: 1.1 }, conduct: 0, hard: 0.6, pour: { ...NIL, _: 0.12 } },
  fleece: { hold: { ...LOOSE, steam: 1.6, volt: 5, water: 5, _: 3 }, fade: { ...hide.fade, volt: 0.05, water: 0.03 }, pour: { ...NIL, _: 0.5 }, conduct: { volt: 2.8 } },   // it keeps what it is given
  plume: { hold: { ...LOOSE, steam: 0.4, water: 0.9, _: 1.7 } },
  down: { hold: { ...LOOSE, steam: 1, _: 2 }, wear: { burning: 1.6 }, hard: 1.15 },
  fungus: { hold: { ...LOOSE, steam: 1.6, water: 3, _: 2 }, wear: { burning: 1.3 }, hard: 1.1 },
  bag: { hold: { ...LOOSE, steam: 2, _: 5 }, fade: { ...hide.fade, _: 0.05 } },                                      // a skin with nothing much in it: room
  fickle: { hold: { ...LOOSE, steam: 0.5, _: 1.6 }, seep: { ...NIL, ...LOOSE, _: 0.8 }, pour: { ...NIL, _: 1 }, at: 1.4 },   // it is whatever it has just been touched by
  plate: { hold: { ...LOOSE, steam: 0.4, _: 3.4 }, fade: { ...hide.fade, fire: 0.05, _: 0.06 }, pass: { ...hide.pass, _: 0.9 }, hard: 0.68 },   // it carries things about
  wetskin: { hold: { ...LOOSE, steam: 0.6, water: 4.5, _: 2.6 }, fade: { ...hide.fade, water: 0.03 }, conduct: { volt: 2.6 } },
  husk: { made: { flora: 2.6 }, store: { flora: 2.6, steam: 0, frozen: 0, quicken: 0, _: 6 }, hold: { ...LOOSE, steam: 0.3, _: 1.8 }, pour: { ...NIL, _: 0.1 }, own: 'flora', wear: { burning: 1.9 }, spent: 'nut', hard: 0.7 },   // dry as tinder, and full of steam
  nut: { hold: { ...LOOSE, steam: 0.4, _: 1.6 }, hard: 0.85 },
  iron: { hold: { ...LOOSE, steam: 0.3, volt: 3.2, _: 1.4 }, wear: { burning: 0.4 }, conduct: { volt: 4 }, hard: 0.66 },
  wool: { hold: { ...LOOSE, steam: 1, _: 2.8 }, wear: { burning: 1.4 } },
  snow: { made: { ice: 4 }, store: { ice: 5, _: 0 }, own: 'ice', hold: { ...LOOSE, fire: 0, steam: 0.4, water: 2, _: 1 }, pour: { fire: 1, ice: 1, _: 0 }, spent: 'slush', hard: 0.95 },   // it is as large as there is of it
  slush: { hold: 1 },
  hill: { own: null, hold: { ...LOOSE, fire: 3, _: 4 }, made: { flora: 9 }, store: { flora: 9, _: 0 }, wear: { burning: 1.6 }, pass: { ...hide.pass, fire: 0.8 }, hard: 0.75 },   // turf, on something that walks: it burns like turf, and there is a great deal of it
  scale: { hold: { ...LOOSE, steam: 1, _: 4 }, seep: { ...NIL, ...LOOSE, _: 0.9 }, pour: { ...NIL, _: 1 }, at: 4, hard: 0.8 },
};
const N = BALANCE.nature, NEVER = new Set(['snow', 'slush', 'hill']);
export const HIDE = Object.fromEntries(Object.entries(HIDES).map(([k, d]) => { const { hard, at, ...rest } = d, m = material(k, { ...hide, ...rest, hard, at }); return [k, NEVER.has(k) ? m : impressionable(m, ELS, { at: N.at, seep: N.seep, pour: N.pour })]; }));
/** what a hide is glad of, if whoever is in it is of no element: where it goes to rest, and to mend */
export const WANTS = { slime: 'water', wetskin: 'water', snow: 'ice', husk: 'flora', fungus: 'flora', hill: 'flora' };
export const NATURES = { store: N.store, wells: N.wells };

// ── things ──
const still = { hold: { ...LOOSE, _: 1.5 }, fade: 0.12, pass: 0.3 }, burns = { wear: { burning: 1 }, pass: { fire: 0.6, _: 0.25 } };
export const THING = {
  firebloom: material('firebloom', { own: 'fire', source: true, wells: 0.8, made: { fire: 2 }, hold: { ...LOOSE, _: 2 }, fade: { fire: 0, _: 0.3 }, pass: { fire: 0.9, _: 0.2 } }),
  spring: material('spring', { own: 'water', source: true, wells: 1.6, made: { water: 3 }, hold: { ...LOOSE, volt: 3, _: 3 }, fade: { water: 0, _: 0.2 }, pass: { water: 1, volt: 1.2, _: 0.3 }, conduct: { volt: 3 } }),
  frostbloom: material('frostbloom', { own: 'ice', source: true, wells: 0.8, made: { ice: 2.5 }, hold: { ...LOOSE, _: 2.5 }, fade: { ice: 0, _: 0.3 }, pass: { ice: 0.8, _: 0.2 } }),
  voltbloom: material('voltbloom', { own: 'volt', source: true, wells: 0.8, made: { volt: 2 }, hold: { ...LOOSE, _: 2.5 }, fade: { volt: 0, _: 0.3 }, pass: { volt: 0.4, _: 0.2 }, conduct: { volt: 3 } }),
  windseed: material('windseed', { own: 'wind', source: true, wells: 0, made: { wind: 1 }, hold: { stone: 0, _: 1 }, fade: { wind: 0, _: 0.4 }, pass: { wind: 0, _: 0.3 } }),
  berrybush: material('berrybush', { ...still, ...burns, own: 'flora', made: { flora: 1.6 }, store: { flora: 1.6, _: 0 }, wear: { burning: 4 }, spent: 'bare' }),
  bamboo: material('bamboo', { ...still, ...burns, own: 'flora', made: { flora: 3.2 }, store: { flora: 3.2, _: 0 }, hold: { ...LOOSE, fire: 1.6, _: 1.5 }, wear: { burning: 1.8 }, brim: { fire: 0.5 }, spent: 'bare' }),
  rock: material('boulder', { ...still, hold: { ...LOOSE, _: 1.3 } }),
  shroom: material('shroom', { ...still, ...burns, hold: { ...LOOSE, _: 1.6 } }),
  bubble: (el) => material('bubble:' + el, { own: el, made: { [el]: 2 }, hold: { [el]: 2, wind: 0, stone: 0, _: 0 }, fade: 0, pass: 0 }),
  gem: (el) => material('gem:' + el, { own: el, store: { [el]: 9, _: 0 }, hold: { ...LOOSE, [el]: 0, _: 0.6 }, fade: 0.2, pass: 0.1 }),
  // a seed is what is green, and has drunk: fire in it is gone through it in a moment, a charge in it quickens it
  seed: material('seed', { own: 'flora', store: { flora: 6, quicken: 4, _: 0 }, hold: { ...LOOSE, fire: 1, _: 0 }, pour: { volt: 1, _: 0 }, fade: 0.1, pass: 0, wear: { burning: 14 }, spent: 'husk', turns: [{ el: 'quicken', at: 0.12, to: 'sprout' }] }),
  whirl: material('whirl', { hold: { stone: 0, wind: 0, _: 2.6 }, fade: 0.10, pass: { _: 0.9 } }),
};
