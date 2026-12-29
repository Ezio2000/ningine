// The creatures. Each is modelled in Blender (packages/assets/blender/beasts, after its reference sheet) and comes as a GLB (src/models); what is said of it here is how it moves
// (characters/motion.js), and how the engine is to draw it. Loading is asynchronous: `loadCreatures(kinds)` before the first `makeCreature(…)` of a kind.
import * as N from 'ningine';
import { quad } from './motion.js';
const { THREE } = N;

/** where the models lie, seen from the page (the build puts them there) */
export const MODELS = { base: 'models/' };
export const modelURL = (name) => MODELS.base + name + '.glb';

/** what those parts of a body that are an element's look like: deep, middle, light. (none: it is of no element, and they are plain gold) */
export const TONES = {
  none: [0xb58a3c, 0xecc878, 0xfff3d2], fire: [0xd63a18, 0xff8a26, 0xffe768], water: [0x1c5fc4, 0x3fb2f4, 0xbaf3ff], volt: [0x6430c4, 0xa86af8, 0xf3deff], ice: [0x3a88d6, 0x8edcfb, 0xf2feff],
  wind: [0x168c7c, 0x5cd8b2, 0xdcfbee], stone: [0xa5660c, 0xf2b232, 0xffeb9c], flora: [0x2c7a44, 0x86c83a, 0xe6f894],
};

/** kind → {el: the element it is of by birth, clips, springs, stride: metres a cycle of its walk takes it, outline} */
export const CREATURES = {
  liaowei: { el: 'fire', ...quad({ swing: 0.62, tail: 5 }), stride: 1.3 }, rongxi: { el: 'fire', ...quad({ swing: 0.42, tail: 2 }), stride: 1.2 },
  paoni: { el: 'water', ...quad({ swing: 0.5, tail: 3 }), stride: 0.9 }, yupeng: { el: 'water', ...quad({}), stride: 1 },
  leimian: { el: 'volt', ...quad({ swing: 0.5, tail: 1 }), stride: 0.9 }, tingyou: { el: 'volt', ...quad({ swing: 0.7, tail: 3 }), stride: 1.7 },
  shuanghu: { el: 'ice', ...quad({ swing: 0.66, tail: 3 }), stride: 1.6 }, liue: { el: 'ice', ...quad({}), stride: 0.7 },
  purong: { el: 'wind', ...quad({}), stride: 0.7 }, wuhe: { el: 'wind', ...quad({}), stride: 1.2 },
  pugui: { el: 'stone', ...quad({ swing: 0.36, tail: 2 }), stride: 1.1 }, shishi: { el: 'stone', ...quad({ swing: 0.5, tail: 3 }), stride: 1.1 },
  sunxiong: { el: 'flora', ...quad({ swing: 0.5, tail: 1 }), stride: 1.1 }, xunling: { el: 'flora', ...quad({}), stride: 0.6 },
  gutun: { el: null, ...quad({}), stride: 1 }, huanxi: { el: null, ...quad({ swing: 0.5, tail: 3 }), stride: 1 }, zhiyuan: { el: null, ...quad({}), stride: 1.1 }, tuanjia: { el: null, ...quad({ swing: 0.5, tail: 2 }), stride: 0.9 },
  hewa: { el: null, ...quad({}), stride: 1 }, liwei: { el: null, ...quad({ swing: 0.5, tail: 0 }), stride: 0.7 }, cixie: { el: null, ...quad({}), stride: 0.9 }, zhizhu: { el: null, ...quad({}), stride: 0.8 },
  xueshe: { el: null, ...quad({}), stride: 1 }, xuetu: { el: null, ...quad({}), stride: 1 }, fushan: { el: null, ...quad({}), stride: 2 }, shenlong: { el: null, ...quad({}), stride: 2 },
};

export const loadCreatures = (kinds) => Promise.all([...new Set(kinds)].map((k) => N.loadModel(modelURL(k))));
/** which density creatures draw at; the game sets it from the camera's distance */
export const creatureLod = { level: 0 };
const eyes = new Map(), eyesOf = (m) => { let e = eyes.get(m); if (e === undefined) eyes.set(m, (e = m.extras.eyes && m.extras.eyes.length ? N.compileEyes(m.extras.eyes) : null)); return e; };

/**
 * One more of a kind (it has to be loaded) → {group, mesh, anim, mat, spec, model, girth: [half its length, half its breadth], bones, tall}. o: {scale, element: what it is of now (default: by birth)}
 */
export function makeCreature(atm, kind, o = {}) {
  const model = N.modelAt(modelURL(kind)), spec = CREATURES[kind]; if (!model) throw new Error(`creature ${kind} is not loaded`); const sk = model.makeSkeleton(), geo = model.geo, el = o.element === undefined ? spec.el : o.element;
  const mat = N.toon(atm, { map: model.map, mask: model.mask, surface: true, eyes: eyesOf(model), tones: TONES[el || 'none'], outline: spec.outline ?? 0.0095, ink: 0.85, outlineColor: 0x2a1c30, dissolve: true, rim: 0.55, rimColor: 0xfff0dc, dissolveColor: 0xfff0c0 });
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.add(sk.root); mesh.bind(sk.skeleton); mesh.castShadow = true; mesh.receiveShadow = false; if (!geo.userData.reach) geo.userData.reach = new THREE.Sphere(geo.boundingSphere.center.clone(), geo.boundingSphere.radius * 1.5); mesh.boundingSphere = geo.userData.reach;   // (one for all of a kind, wide enough for whatever pose it takes)
  N.addOutline(mesh); N.useLod(mesh, () => creatureLod.level, 2); const group = new THREE.Group(), scale = o.scale ?? 1; group.add(mesh); mesh.scale.setScalar(scale);
  const anim = new N.Animator(sk, spec.clips, spec.springs); anim.play(spec.baseClip || 'idle', 0.01); const g = girthOf(geo).map((v) => v * scale);
  return { group, mesh, anim, mat, spec, model, scale, girth: g, bones: sk.byName, tall: geo.boundingBox.max.y * scale };
}
/** how far a body reaches from its middle: along the way it faces, and to its sides — but for the last twentieth of it (the tip of a tail, of an ear: what a neighbour may brush) */
function girthOf(geo) {
  if (geo.userData.girth) return geo.userData.girth; const P = geo.attributes.position, L = geo.userData.lods.at(-1), at = new Set(geo.index.array.subarray(L.start, L.start + L.count)), x = new Float32Array(at.size), z = new Float32Array(at.size); let n = 0; for (const v of at) { x[n] = Math.abs(P.getX(v)); z[n++] = Math.abs(P.getZ(v)); }
  const k = Math.floor(n * 0.95); return (geo.userData.girth = [z.sort()[k], x.sort()[k]]);
}
/** it is of another element from now on (null: of none): the colours of those parts of it run over into the new ones */
export function wearElement(c, el, tweens = null, seconds = 0.7) { const to = TONES[el || 'none'].map((v) => new THREE.Color(v)), at = c.mat.uniforms.uTone.value; if (!tweens) { at.forEach((q, i) => q.copy(to[i])); return; } const from = at.map((q) => q.clone()); tweens.run(seconds, (k) => at.forEach((q, i) => q.copy(from[i]).lerp(to[i], k))); }
