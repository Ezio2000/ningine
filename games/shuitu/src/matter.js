// Matter — what everything in this world is made of, and so what the elements can do to it. The rules are the framework's (evolve); this file is only numbers and who is a source.
// Every creature is a craft: straw, paper, cloth, iron, snow, a pot full of water. What it is made of is seen at a glance, and it is all there is to say about what fire or rain does to
// it — nobody is told apart by what kind of creature it is anywhere else.
import { material, impressionable, DERIVED } from '@ningine/gameplay';
import { BALANCE as B } from './balance.js';

export const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];
const M = B.matter, N = B.nature, PASS = { wind: 0, stone: 0 }, WET = { volt: M.conduct };

// ── the ground ── nothing gets into it to stay: it only carries. Turf has grass in it, that fire turns to more fire; a liquid lies open, and is a source of what it is
const GROUND = { hold: { ...PASS, _: 6 }, pass: { volt: 0.9, frozen: 0, _: 0.5 }, conduct: { volt: M.ground } }, WANES = { ice: 0.28, volt: 0.9, steam: 0.45, frozen: M.thaw, _: 0.24 };
export const LAND = {
  turf: material('turf', { ...GROUND, fade: { ...WANES, fire: 0.5, flora: 0.2 }, creep: { fire: 0.5 }, made: { flora: M.grass }, store: { flora: M.grass, _: 0 } }),
  soil: material('soil', { ...GROUND, fade: { ...WANES, fire: 0.75, flora: 0.25 } }),
  water: material('river', { ...GROUND, own: 'water', source: true, wells: 1, made: { water: M.pool }, hold: { ...GROUND.hold, water: M.pool }, fade: { ...WANES, water: 0 }, creep: { ice: 0.5, frozen: 0.5 } }),
  lava: material('lava', { ...GROUND, own: 'fire', source: true, wells: 1, made: { fire: M.pool }, hold: { ...GROUND.hold, fire: M.pool }, fade: { ...WANES, fire: 0 } }),
  ice: material('tarn', { ...GROUND, own: 'ice', made: { ice: M.sheet }, fade: { ...WANES, ice: 0, fire: 0.8 } }),
};

// ── the living ── what clings to a hide sinks in slowly, and enough of it is a nature (水土). hard: how much of a blow it feels
const HIDE = { hold: { ...PASS, steam: 0, _: 2 }, fade: { fire: 0.14, volt: 0.2, frozen: 0.5, _: 0.1 }, pass: { frozen: 0, _: 0.5 }, conduct: WET };
const able = (name, d = {}, o = {}, els = ELS) => impressionable(material(name, { ...HIDE, ...d, hold: { ...HIDE.hold, ...d.hold }, fade: { ...HIDE.fade, ...d.fade }, pass: typeof d.pass === 'number' ? d.pass : { ...HIDE.pass, ...d.pass } }), els, { at: N.at, seep: N.seep, pour: N.pour, store: N.at + 1, ...o });
/** made of something green all through: fire that gets at it eats it, two tenths a second, wherever it is — and when there is none of it left, it is ash */
const burns = (n) => ({ own: 'flora', made: { flora: n }, store: { flora: n, steam: 0, frozen: 0, quicken: 0, _: N.at + 1 }, spent: 'ash', fade: { fire: 0.05 } }), NOT_GREEN = ELS.filter((e) => e !== 'flora');
export const FLESH = {
  hide: able('hide'),
  straw: able('straw', { ...burns(M.straw), hold: { fire: 3 }, pass: { flora: 0 } }, {}, NOT_GREEN),            // 草扎的
  wood: able('wood', { ...burns(M.wood), hold: { fire: 3 }, hard: 0.8 }, {}, NOT_GREEN),                         // 榫卯的
  paper: able('paper', { ...burns(M.paper), hold: { _: 1.2, fire: 2.4 }, hard: 1.3 }, {}, NOT_GREEN),             // 纸糊的
  rattan: able('rattan', { ...burns(M.rattan), hold: { fire: 2.4 } }, {}, NOT_GREEN),                            // 藤编的
  cloth: able('cloth', { hold: { _: 5 }, fade: { fire: 0.1, volt: 0.05, _: 0.02 }, pass: 1 }),                  // 棉布: soaks up whatever it has been in, and gives all of it to whoever it touches
  tile: able('tile', { hold: { _: 3 }, fade: { _: 0.05 }, pass: 1, hard: 0.7 }, { seep: 0.05 }),                // 瓦: carries what it has rolled through
  glaze: able('glaze', { hold: { _: 1 }, fade: { _: 0.3 }, hard: 1.45 }),                                       // 瓷: little clings to it, and it breaks
  stone: able('stone', { hard: 0.6 }, { seep: 0.05 }),
  iron: able('iron', { hold: { volt: 4, _: 1.5 }, conduct: { volt: M.wire }, dry: true, pass: { volt: 1 }, hard: 0.65 }, { seep: 0.05 }),   // 铁: lightning runs through it, wet or dry
  // 葫芦: hollow. Whatever is put into it stays in it, and nothing ever comes of that but more room for the next
  gourd: material('gourd', { ...HIDE, hold: { ...PASS, _: 0.6 }, pour: 1, seep: 0.6, store: { steam: 0, frozen: 0, quicken: 4, _: 8 }, pass: 0.1 }),
  // 紫砂壶: full of water, and with room for little else. A fire that gets in boils it
  pot: material('pot', { ...HIDE, own: 'water', made: { water: M.pot }, hold: { ...PASS, steam: 0, _: 1 }, pour: 0.8, seep: 0.5, store: { water: 9, volt: 3, _: 0 }, pass: 0.2, hard: 0.75 }),
  // 雪: ice all through — it lives on that, throws it, and with none left has melted away
  snow: material('snow', { ...HIDE, own: 'ice', made: { ice: M.snow }, hold: { ...PASS, steam: 0, frozen: 0, _: 1 }, pour: 1, seep: 0.5, store: { ice: M.snow + 2, _: 0 }, pass: 0.2, spent: 'slush' }),
  // 火药: packed with fire. A little more of it and it goes off; water puts that fire out from within, and then it is a dud like any other creature
  powder: material('powder', { ...HIDE, own: 'fire', made: { fire: M.powder }, hold: { ...PASS, steam: 0, _: 1 }, pour: 1, seep: 0.4, store: { fire: M.powder + 3, _: 0 }, pass: 0, turns: [{ el: 'fire', at: M.powder + 0.4, to: 'blast' }], spent: 'dud' }),
  // 泥: in a fire it is pottery, in water it is mud
  clay: able('clay', { turns: [{ el: 'fire', at: 2.6, to: 'pottery' }, { el: 'water', at: 3.2, to: 'mud' }], pour: { steam: 0, frozen: 0, quicken: 0, _: 0.5 }, seep: { steam: 0, frozen: 0, quicken: 0, wind: 0, stone: 0, _: 0.3 } }),
  pottery: material('pottery', { ...HIDE, hold: { ...PASS, steam: 0, _: 1 }, hard: 0.4 }),
  mud: material('mud', { ...HIDE, hold: { ...PASS, steam: 0, water: 4, _: 2 }, fade: { water: 0, frozen: 0.4, _: 0.1 }, made: { water: 2 }, turns: [], pass: { frozen: 0, water: 0.4, _: 0.4 }, hard: 0.9 }),
};
FLESH.dud = able('dud');

// ── what is set down ── (things.js)
const DRINKS = { shuns: DERIVED, hold: { ...PASS, _: 1 }, fade: 0.25, pour: 1, conduct: WET };
export const THING = {
  keg: material('keg', { ...DRINKS, own: 'fire', made: { fire: 5 }, store: { fire: 8, _: 0 }, turns: [{ el: 'fire', at: 5.3, to: 'blast' }] }),
  brazier: material('coals', { shuns: DERIVED, own: 'fire', source: true, wells: 0.5, made: { fire: 4 }, hold: { ...PASS, fire: 4, _: 1 }, fade: { fire: 0, _: 0.25 }, conduct: WET }),
  boulder: material('boulder', { shuns: DERIVED, hold: { ...PASS, _: 3 }, fade: 0.05, pass: 1, conduct: WET }),
  gem: material('gem', { hold: { ...PASS, _: 4 }, fade: 0.03, pass: 1 }),
  hay: material('hay', { only: ['fire', 'water', 'ice', 'wind', 'stone', 'volt'], own: 'flora', made: { flora: 6 }, store: { flora: 6, _: 0 }, hold: { ...PASS, fire: 4, _: 2 }, fade: { fire: 0.05, _: 0.12 }, pass: 0.4, spent: 'ash', conduct: WET }),
  vat: material('vat', { shuns: DERIVED, own: 'water', made: { water: 8 }, store: { water: 8, volt: 4, _: 0 }, hold: { ...PASS, _: 1 }, pour: 1, seep: 0.5, fade: 0.2, pass: 0.2, conduct: WET }),
  icebox: material('icebox', { shuns: ['steam'], own: 'ice', source: true, wells: 0.4, made: { ice: 4 }, hold: { ...PASS, ice: 4, _: 1 }, fade: { ice: 0, _: 0.25 } }),
  bough: material('bough', { ...DRINKS, own: 'volt', source: true, wells: 0.45, made: { volt: 3 }, store: { volt: 6, _: 0 } }),
  pinwheel: material('pinwheel', { shuns: DERIVED, own: 'wind', source: true, hold: { stone: 0, _: 1 }, fade: 0.3 }),
  cap: material('cap', { ...DRINKS, own: 'flora', source: true, wells: 0.12, made: { flora: 2 }, shuns: ['steam', 'frozen'], hold: { ...PASS, volt: 0, fire: 2, _: 1 }, fade: { fire: 0.06, _: 0.2 }, store: { flora: 2, quicken: 3, _: 0 }, leak: { quicken: 0.3, _: 0 } }),
};
/** a knot of green: it keeps what it is given, and fire or lightning reaching it meets that green like anywhere else */
export const SEED = material('seed', { only: ['flora', 'fire', 'volt', 'quicken'], hold: 8, fade: 0, pass: 0 });
