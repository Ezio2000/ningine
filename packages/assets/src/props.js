// @ningine/assets/props — everything modelled in Blender that is not alive (packages/assets/blender/props): what grows on a creature when its nature turns, things that lie about in the wild,
// and what stands round a land. All of a kind share one geometry and one material; the ones with leaves are drawn from both sides and move in the wind
import * as N from 'ningine';
import { modelURL, TONES } from './characters/creatures.js';
const { THREE } = N;

const leafy = (amp = 0.012, start = 1.5) => ({ sway: { amp: amp * 1.7, freq: 1.1, start: start * 0.8 } });   // (what has leaves is never still: it is soft all the way down)
/** name → how it is drawn, where that is not plain: line: it has an outline (what takes part in play has one, what only stands there has none), el: its element's parts wear these tones, sway, rooted: what comes over the ground comes over it (render/toon) */
export const PROPS = {
  growth_fire: { line: 0.008, sway: { amp: 0.22, freq: 5, start: 0.05 } }, growth_water: { line: 0.008, sway: { amp: 0.10, freq: 2.4, start: 0.1 } }, growth_volt: { line: 0.009 }, growth_ice: { line: 0.008 }, growth_wind: { line: 0.008, sway: { amp: 0.14, freq: 2, start: 0.1 } }, growth_stone: { line: 0.009 }, growth_flora: { line: 0.008, sway: { amp: 0.06, freq: 1.8, start: 0.1 } },
  seed: { line: 0.011 }, gem: { line: 0.012 }, bamboo: { line: 0.010, ...leafy(0.02, 0.6) }, pillar: { line: 0.014 }, snowball: { line: 0.010 }, quill: { line: 0.008 }, firebloom: { line: 0.011 }, spring: { line: 0.012 }, frostbloom: { line: 0.012 }, voltbloom: { line: 0.012 }, windseed: { line: 0.010, sway: { amp: 0.04, freq: 1.6, start: 0.2 } }, boulder: { line: 0.013 }, bouncer: { line: 0.013 }, berrybush: leafy(0.02, 0.2),
  oak: leafy(0.008, 3), birch: leafy(0.014), windmill: {}, windmill_sails: {}, arch: leafy(0.004, 2), rock: {}, dandelion: { ...leafy(0.09, 0.1), rooted: true },
  ginkgo: leafy(0.010, 2), maplebush: { ...leafy(0.03, 0.3), rooted: true }, karst: leafy(0.001, 9), pavilion: {}, amber: {},
  sakura: leafy(0.011, 2), reef: {}, jetty: {}, stack: {},
  shroom_teal: leafy(0.003, 2), shroom_ember: leafy(0.004, 1.5), shroom_small: { rooted: true }, rootarch: leafy(0.003, 2), fern: { ...leafy(0.05, 0.15), rooted: true }, lotus: {}, shrine: leafy(0.003, 2),
  snowpine: leafy(0.004, 2), brazier: {}, icespire: {}, winterberry: { ...leafy(0.02, 0.4), rooted: true }, snowdrift: {},
  basalt: {}, ruby: {}, bones: {}, fireplant: { rooted: true, sway: { amp: 0.10, freq: 2.6, start: 0.2 } },
  skyarch: leafy(0.002, 3), skycolumn: {}, islet: {},
  // what the ground is made of where it breaks (blender/props/terrain.py): the faces of its steps, three of each kind, and what lies at the foot of them
  ledge_a: {}, ledge_b: {}, ledge_c: {}, tier_a: {}, tier_b: {}, tier_c: {}, slab_a: {}, slab_b: {}, slab_c: {}, earthbank_a: {}, earthbank_b: {}, rootbank_a: {}, rootbank_b: {}, rootbank_c: {}, snowledge_a: {}, snowledge_b: {}, snowledge_c: {}, crust_a: {}, crust_b: {}, crust_c: {}, skyledge_a: {}, skyledge_b: {}, skyledge_c: {},
  boulders: {}, boulder_low: {}, bank: {}, slab: {}, pebbles: {}, log: {}, bush: { ...leafy(0.03, 0.3), rooted: true }, tallgrass: { ...leafy(0.16, 0.12), rooted: true }, clover: { ...leafy(0.05, 0.05), rooted: true }, stairs: {},
  driftwood: {}, shells: {}, coral: { sway: { amp: 0.03, freq: 1.2, start: 0.1 } }, seagate: leafy(0.004, 2.4), bigroot: {}, carved: {}, bigleaf: { ...leafy(0.04, 0.3), rooted: true }, greattrunk: leafy(0.001, 6), snowrock: {}, pressure: {}, icefall: {}, plates: {}, hotspring: {}, obsidian: {}, colwall: {}, ropes: {},
  plaza: {}, pave: {}, balustrade: {}, dais: {}, basin: {}, drum: {}, shard: {},
  // what somebody built out there who is not much taller than a creature is (blender/props/hamlet.py)
  nest: {},
  vanepole: {}, vanes_red: {}, vanes_blue: {}, streamer: { sway: { amp: 0.10, freq: 3.4, start: 2.2 } }, fence: {}, wheat: { ...leafy(0.13, 0.12), rooted: true }, sluice: {}, waterwheel: {}, lantern: {}, lantern_snow: {}, spout: {},
  moth_wing: {}, moth_body: {}, bird_body: {}, bird_wing: {}, minnow: {},   // small things that live there (blender/props/fauna.py; nature/fauna.js moves them)
  menhir: {}, boat: {}, hut: {}, hut_snow: {}, sledge: {}, skull: {}, tent: {}, cart: {}, banner: { sway: { amp: 0.05, freq: 2.2, start: 1.6 } }, gazebo: {},
};
export const loadProps = (names) => Promise.all([...new Set(names)].map((n) => N.loadModel(modelURL(n))));
export const propModel = (name) => N.modelAt(modelURL(name));

const mats = new WeakMap();
/** the material all of a kind share under one sky (opts.el: in the colours of that element; own: true: one of its own, to fade or to flash by itself) */
export function propMaterial(atm, name, opts = {}) {
  let m = mats.get(atm); if (!m) mats.set(atm, (m = new Map())); const key = name + '|' + (opts.el || ''); if (!opts.own && m.has(key)) return m.get(key);
  const p = PROPS[name] || {}, q = propModel(name); if (!q) throw new Error(`prop ${name}: not loaded`); const both = !!q.extras.leafy;
  const mat = N.toon(atm, { map: q.map, mask: q.mask, surface: true, tones: TONES[opts.el || 'none'], outline: (p.line || 0) * 0.8, ink: 0.94, outlineColor: 0x2a1c30, sway: p.sway, rooted: p.rooted, rim: 0.3, rimColor: 0xfff0dc, ...(opts.own || p.line ? { dissolve: true, body: q.geo.boundingSphere } : {}), ...(both ? { side: THREE.DoubleSide, soft: true } : {}) });
  if (!opts.own) m.set(key, mat); return mat;
}
/** of everything that was modelled — creatures, things, scenery — only these (names) are needed from now on: the rest is let go of. Nothing that is on stage may be among it */
export function keepModels(atm, names) {
  const keep = new Set(names), m = mats.get(atm); if (m) for (const [k, mat] of m) if (!keep.has(k.split('|')[0])) { mat.dispose(); if (mat.outlineMaterial) mat.outlineMaterial.dispose(); m.delete(k); }
  for (const url of N.modelsThere()) if (!keep.has(url.slice(url.lastIndexOf('/') + 1, -4))) N.dropModel(url);
}
/** one of them, by itself: {mesh, mat, model}. opts: scale, el, own (propMaterial), lod: () → which density (mesh/geom: useLod) */
export function makeProp(atm, name, opts = {}) {
  const q = propModel(name), mat = propMaterial(atm, name, opts), mesh = new THREE.Mesh(q.geo, mat); mesh.name = name; mesh.castShadow = true; mesh.receiveShadow = !PROPS[name]?.line; mesh.scale.setScalar(opts.scale ?? 1); N.addOutline(mesh); N.useLod(mesh, opts.lod || (() => 0), 2); return { mesh, mat, model: q };
}
