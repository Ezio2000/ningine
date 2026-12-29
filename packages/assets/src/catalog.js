// Catalog — every asset that can be looked at or listened to on its own, listed by category. Tools (tools/preview) read it; games never need to.
// An entry is {id, category, …} plus the one thing its category can do:
//   model    make(ctx) → {object, update?(dt, t)}     ctx: {atm}. load(): what has to be there first → a promise, for those that are fetched
//   texture  texture() → THREE.Texture (its .image is a canvas)
//   icon     draw(size) → canvas
//   fx       fire(fx, x, y, z)                         fx: an FX instance
//   sfx      name (play with audio.play(name) after defineSfx)
//   music    score (pass to audio.startMusic)
//   theme    theme
import * as N from 'ningine';
import { makeCreature, loadCreatures, CREATURES } from './characters/creatures.js';
import { PROPS, loadProps, makeProp } from './props.js';
import { blockMesh, plankMesh, bastionMesh, gateMesh, bridgeMesh, pillarMesh } from './buildings/structures.js';
import { coreMesh, seatMesh } from './buildings/cores.js';
import { shrineMesh, deadCourtMesh, windmill, lantern, arch } from './buildings/landmarks.js';
import { kegMesh, boughMesh, brazierMesh, ventMesh, wardStoneMesh, prismMesh, resonatorMesh, capMesh } from './buildings/fixtures.js';
import { makeTree, rootGeo } from './nature/trees.js';
import { rockGeometry, crystalGeometry, boulderMesh, spikeGeo, skyRockGeo } from './nature/rocks.js';
import { flowerGeometry, seedMesh, leyBlossom, mushroomGeo, plantMesh, lilyGeo } from './nature/plants.js';
import { plainMat, glowMat, rockMat, lobeMaterial, foliageMaterial } from './materials/materials.js';
import { groundTex, leafTex } from './textures/textures.js';
import { glyphCanvas, badgeCanvas, GLYPHS } from './icons/icons.js';
import { MUSIC, AMBIENCE } from './audio/music.js';
import { SFX } from './audio/sfx.js';
import { VOICES } from './audio/voices.js';
import { EL } from './themes/elements.js';
import { THEMES } from './themes/themes.js';
const { THREE } = N;

const ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'];
const obj = (o) => (o && o.isObject3D ? o : o.group);
const model = (category, id, make) => ({ id: category + '/' + id, category, kind: 'model', make: (ctx) => { const r = make(ctx); return r && r.object ? r : { object: obj(r) }; } });
const solid = (ctx, geo, mat) => { const m = new THREE.Mesh(geo, mat || plainMat(ctx, 'catalog', { rim: 0.3 })); N.addOutline(m); m.castShadow = true; return m; };
const noise = new N.Noise(5);

const creature = (kind) => ({ ...model('characters', kind, (ctx) => {   // it walks a round, stands about, and does what it does
  const c = makeCreature(ctx.atm, kind), g = c.group, o = new THREE.Group(); o.add(g); let t = 0, deed = -1, go = 0; g.position.set(0, c.spec.fly * 0.6, -0.6); g.rotation.y = Math.PI / 2;
  return { object: o, creature: c, wear: (el) => c.wear(el), update: (dt) => { t += dt; const walks = t % 9 > 5, v = c.spec.stride * 1.1; go = N.damp(go, walks ? 1 : 0, 6, dt); const s = go * v * dt; g.rotation.y += (s / 0.9) * -1; g.position.x += Math.sin(g.rotation.y) * s; g.position.z += Math.cos(g.rotation.y) * s; c.play(go > 0.1 ? 'walk' : 'idle', 0.3); if (!walks && t % 9 > 2.6 && deed !== Math.floor(t / 9)) { deed = Math.floor(t / 9); c.fire('act', { dur: 1.4 }); } c.update(dt, { speed: go * v, calm: !walks && t % 9 < 1.6 }); } };
}), load: () => loadCreatures([kind]) });
const prop = (name) => ({ ...model(name.startsWith('growth') ? 'characters' : 'nature', name, (ctx) => ({ object: makeProp(ctx.atm, name, { el: name === 'gem' ? 'ice' : undefined }).mesh })), load: () => loadProps([name]) });
const tree = (kind) => model('nature', 'tree-' + kind, (ctx) => {
  const t = makeTree(kind, 100), g = new THREE.Group();
  if (t.trunk) g.add(solid(ctx, t.trunk, plainMat(ctx, 'catalog-trunk', { rim: 0.2 })));
  if (t.lobes) { const m = new THREE.Mesh(t.lobes, lobeMaterial(ctx.atm)); m.castShadow = true; g.add(m); }
  if (t.leaves) g.add(new THREE.Mesh(t.leaves, foliageMaterial(ctx.atm, leafTex(kind === 'pine' ? 'pine' : kind === 'palm' ? 'frond' : 'round'))));
  return g;
});

export const CATALOG = [
  // ── characters ──
  ...Object.keys(CREATURES).map(creature), ...Object.keys(PROPS).filter((k) => k.startsWith('growth')).map(prop),
  // ── buildings ──
  model('buildings', 'block', (c) => blockMesh(c)), model('buildings', 'plank', (c) => plankMesh(c)), model('buildings', 'bastion', (c) => bastionMesh(c)),
  model('buildings', 'seat', (c) => seatMesh(c)),
  ...ELS.map((el) => model('buildings', 'core-' + el, (c) => coreMesh(c, el))),
  
  ...[['fountain', 'water'], ['jet', 'fire'], ['pylon', 'volt'], ['lantern', 'ice'], ['bellows', 'wind'], ['pod', 'flora']].map(([dev, el]) => model('buildings', 'device-' + dev, (c) => coreMesh(c, el, dev))),
  model('buildings', 'shrine', (c) => shrineMesh(c)), model('buildings', 'dead-court', (c) => deadCourtMesh(c)), model('buildings', 'gate', (c) => gateMesh(c)),
  model('buildings', 'bridge-wood', (c) => bridgeMesh(c, 8, 2.2, 'wood')), model('buildings', 'bridge-stone', (c) => bridgeMesh(c, 8, 2.2, 'stone')),
  model('buildings', 'pillar', (c) => pillarMesh(c)), model('buildings', 'windmill', (c) => { const w = windmill(c); return { object: w.group, update: (dt) => { w.rotor.rotation.z += dt * 0.9; } }; }),
  model('buildings', 'stone-lantern', (c) => lantern(c)), model('buildings', 'arch', (c) => arch(c)),
  model('buildings', 'keg', (c) => kegMesh(c)), model('buildings', 'storm-bough', (c) => boughMesh(c, 7)), model('buildings', 'brazier', (c) => brazierMesh(c)), model('buildings', 'vent', (c) => ventMesh(c, 3, noise)),
  model('buildings', 'ward-stone', (c) => wardStoneMesh(c, 5)), model('buildings', 'prism', (c) => prismMesh(c)), model('buildings', 'spring-cap', (c) => capMesh(c, 4)), ...['fire', 'ice', 'volt'].map((el) => model('buildings', 'resonator-' + el, (c) => resonatorMesh(c, el, 3))),
  // ── nature ──
  ...Object.keys(PROPS).filter((k) => !k.startsWith('growth')).map(prop),
  ...['broadleaf', 'pine', 'blossom', 'dead', 'palm', 'bush'].map(tree),
  model('nature', 'rock', (c) => solid(c, rockGeometry(noise, 10), rockMat(c))), model('nature', 'boulder', (c) => boulderMesh(c)), ...['fire', 'ice', 'volt'].map((el) => model('nature', 'boulder-' + el, (c) => boulderMesh(c, 0.8, 1, el))),
  model('nature', 'crystal', (c) => solid(c, crystalGeometry(3), glowMat(c, 0x8a6aff, 'catalog'))),
  model('nature', 'stalagmite', (c) => solid(c, spikeGeo(1))), model('nature', 'sky-rock', (c) => solid(c, skyRockGeo(1))),
  model('nature', 'root', (c) => solid(c, rootGeo([[-4, 0, 0], [-1, 2.2, 0.6], [2, 1.2, -0.4], [5, 0, 0]]))),
  model('nature', 'flower', (c) => { const m = new THREE.Mesh(flowerGeometry(0xff9ec4), plainMat(c, 'catalog-flower', { rim: 0, side: THREE.DoubleSide })); m.scale.setScalar(6); return m; }),
  model('nature', 'lily', (c) => solid(c, lilyGeo(1))), model('nature', 'mushroom', (c) => solid(c, mushroomGeo(1), glowMat(c, 0xff8ad8, 'catalog-shroom'))),
  model('nature', 'seed', (c) => seedMesh(c)), model('nature', 'ley-blossom', (c) => leyBlossom(c)),
  ...['bud', 'honey', 'thorn', 'puff', 'ember', 'rime'].map((k) => model('nature', 'plant-' + k, (c) => plantMesh(c, k))),
  // ── textures ──
  ...Object.entries({ grass: 'meadow', rock: 'meadow', dirt: 'meadow', sand: 'meadow' }).map(([kind], i) => ({ id: 'textures/' + kind, category: 'textures', kind: 'texture', texture: () => groundTex(kind, THEMES.meadow.tex[i][1], i + 1) })),
  ...['snow', 'lava', 'tile', 'wood'].map((kind) => ({ id: 'textures/' + kind, category: 'textures', kind: 'texture', texture: () => groundTex(kind, { snow: ['#b8c8e0', '#dce6f4', '#f4f8ff', '#ffffff'], lava: ['#2a1a1a', '#4a2a22', '#ff8030', '#ffd060'], tile: ['#77788e', '#9b9cb2', '#c4c4d6', '#f0e6d2'], wood: ['#7a5236', '#a67648', '#c99a62', '#e8c890'] }[kind], 7) })),
  ...['round', 'pine', 'petal', 'crystal', 'frond'].map((style) => ({ id: 'textures/leaf-' + style, category: 'textures', kind: 'texture', texture: () => leafTex(style) })),
  // ── icons ──
  ...Object.keys(GLYPHS).map((name) => ({ id: 'icons/' + name, category: 'icons', kind: 'icon', draw: (size = 96) => (EL[name] ? badgeCanvas(name, size) : glyphCanvas(name, size, '#f4f0ff')) })),
  // ── effects ──
  ...ELS.concat('phys').map((el) => ({ id: 'fx/hit-' + el, category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.hit(el, x, y + 1, z, 1.2) })),
  ...['vaporize', 'melt', 'overload', 'charged', 'superconduct', 'frozen', 'shatter', 'swirl', 'crystal', 'burning', 'bloom', 'burgeon', 'hyperbloom', 'quicken', 'aggravate', 'spread', 'condense'].map((rx) => ({ id: 'fx/reaction-' + rx, category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.reaction(rx, x, y, z, 'fire') })),
  { id: 'fx/explosion', category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.explosion(x, y + 0.5, z, 2.4) },
  { id: 'fx/kick', category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.kick(x, y, z, 4) },
  ...ELS.map((el) => ({ id: 'fx/turn-' + el, category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.turn(el, x, y + 1, z, 1.6, y) })),
  ...ELS.map((el) => ({ id: 'fx/orb-' + el, category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.orb(el, x, y, z, 2.4) })),
  { id: 'fx/level-up', category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.level('fire', x, y + 1, z, true, y) },
  { id: 'fx/steam', category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.steam(x, y + 0.3, z, 12, 1.2) },
  { id: 'fx/spikes', category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.spikes(x, y, z, 2.4, 9, 0x8fe6ff, { h: 1.4 }) },
  { id: 'fx/whirl', category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.whirl(x, y, z, 3, 16, 0x58e8b8, { speed: 12, h: 2.4, rise: 3 }) },
  { id: 'fx/splash', category: 'fx', kind: 'fx', fire: (fx, x, y, z) => fx.splash(x, y, z, 1.4) },
  // ── sound effects ──
  ...Object.entries({ ...SFX, ...VOICES }).map(([name, s]) => ({ id: 'sfx/' + name, category: 'sfx', kind: 'sfx', name, title: s.title })),
  // ── music and environmental loops ──
  ...Object.entries(MUSIC).map(([k, score]) => ({ id: 'music/' + k, category: 'music', kind: 'music', score, title: score.title })),
  ...Object.entries(AMBIENCE).map(([k, score]) => ({ id: 'ambience/' + k, category: 'ambience', kind: 'music', score, title: score.title })),
  // ── themes ──
  ...Object.entries(THEMES).map(([k, theme]) => ({ id: 'themes/' + k, category: 'themes', kind: 'theme', theme })),
];
export const CATEGORIES = ['characters', 'buildings', 'nature', 'textures', 'icons', 'fx', 'sfx', 'music', 'ambience', 'themes'];
