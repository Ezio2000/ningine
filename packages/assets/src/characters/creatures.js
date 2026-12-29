// @ningine/assets/characters/creatures — the creatures. Each is modelled in Blender (packages/assets/blender/beasts/<kind>.py → models/<kind>.glb): a skin fused from soft parts, hard parts set
// onto it, sheets painted on it where it stands at rest, and a skeleton. Here is what the engine makes of that: one material, whose element's parts wear the colours of whatever element it is
// of just now; eyes that blink and look about; and how it moves (motion.js) — by its build, and by what it does.
import * as N from 'ningine';
import { BUILDS as B, motions, springs } from './motion.js';
const { THREE } = N;

/** where the models lie, seen from the page (`base`), and the address of one of them */
export const MODELS = { base: 'models/' };
export const modelURL = (kind) => MODELS.base + kind + '.glb';

/** an element as the parts of a body wear it: deep, middle, light. none: gold, and nobody's */
export const TONES = {
  none: [0xb58a3c, 0xecc878, 0xfff3d2], fire: [0xd63a18, 0xff8a26, 0xffe768], water: [0x1c5fc4, 0x3fb2f4, 0xbaf3ff], volt: [0x6430c4, 0xa86af8, 0xf3deff], ice: [0x3a88d6, 0x8edcfb, 0xf2feff],
  wind: [0x168c7c, 0x5cd8b2, 0xdcfbee], stone: [0xa5660c, 0xf2b232, 0xffeb9c], flora: [0x2c7a44, 0x86c83a, 0xe6f894],
};

/** el: the element it is of by birth; build, deeds: how it moves; loose: what hangs loose on it (motion.js: springs); stride: how many metres one cycle of its walk takes it; fly: how high it keeps itself */
const K = (el, build, deeds, loose = [], o = {}) => ({ el, clips: motions(build, ...deeds), springs: springs(...loose), stride: o.stride ?? 1, fly: o.fly ?? 0, outline: o.outline });
export const CREATURES = {
  liaowei: K('fire', B.four({ swing: 0.62, high: 0.5 }), ['sweep'], [['tail2', 0.5], ['tail3', 0.7], ['tail4', 0.9], ['earL', 0.5], ['earR', 0.5]], { stride: 1.3 }),
  rongxi: K('fire', B.four({ swing: 0.42, high: 0.55, thick: 0.38 }), ['charge'], [['earL', 0.8], ['earR', 0.8], ['tail1', 0.8]], { stride: 1.2 }),
  paoni: K('water', B.four({ swing: 0.5, high: 0.34, thick: 0.24 }), ['breath'], [['tail1', 0.4], ['tail2', 0.7], ['tail3', 0.9]], { stride: 0.9 }),
  yupeng: K('water', B.afloat({ arms: 6, high: 1.15, thick: 0.35 }), ['shower'], [['leaf', 0.5], ['arm0', 0.6], ['arm2', 0.6], ['arm4', 0.6]], { fly: 0.5 }),
  leimian: K('volt', B.four({ swing: 0.5, high: 0.72, thick: 0.42, bob: 0.07 }), ['pulse'], [['tail1', 0.6]], { stride: 0.9 }),
  tingyou: K('volt', B.four({ swing: 0.7, high: 0.6, thick: 0.18 }), ['dart'], [['tail1', 0.4], ['tail2', 0.6], ['earL', 0.5], ['earR', 0.5]], { stride: 1.7 }),
  shuanghu: K('ice', B.four({ swing: 0.66, high: 0.68, thick: 0.2 }), ['breath'], [['tail2', 0.5], ['tail3', 0.7], ['earL', 0.4], ['earR', 0.4]], { stride: 1.6 }),
  liue: K('ice', B.two({ waddle: 0.20, high: 0.4, thick: 0.36 }), ['slide'], [['armL', 0.6], ['armR', 0.6]], { stride: 0.6 }),
  purong: K('wind', B.two({ waddle: 0.10, high: 0.2, thick: 0.3 }), ['breath'], [['puff', 0.7], ['armL', 0.5], ['armR', 0.5]], { stride: 0.5 }),
  wuhe: K('wind', B.wader(), ['whirl'], [['tailA2', 0.7], ['tailB2', 0.7], ['tailA3', 0.9], ['tailB3', 0.9]], { stride: 1.2 }),
  pugui: K('stone', B.four({ swing: 0.36, high: 0.5, thick: 0.45, bob: 0.03 }), ['stomp'], [['tail1', 0.4]], { stride: 1.0 }),
  shishi: K('stone', B.four({ swing: 0.5, high: 0.58, thick: 0.3 }), ['stomp'], [['tail1', 0.5], ['tail2', 0.6]], { stride: 1.1 }),
  sunxiong: K('flora', B.four({ swing: 0.5, high: 0.6, thick: 0.38 }), ['toss'], [['earL', 0.5], ['earR', 0.5], ['tail1', 0.6]], { stride: 1.1 }),
  xunling: K('flora', B.two({ waddle: 0.14, high: 0.24, thick: 0.22, arms: 0.2 }), ['spray'], [['cap', 0.4], ['budL', 0.8], ['budR', 0.8]], { stride: 0.5 }),
  gutun: K(null, B.afloat({ high: 0.62, thick: 0.45 }), ['gulp'], [['tail1', 0.6], ['dorsal', 0.4]], { fly: 0.35 }),
  huanxi: K(null, B.four({ swing: 0.5, high: 0.44, thick: 0.2 }), ['lash'], [['crest', 0.6], ['tail2', 0.3], ['tail3', 0.4]], { stride: 1 }),
  zhiyuan: K(null, B.ape(), ['toss'], [['tail2', 0.4], ['tail3', 0.6], ['earL', 0.8], ['earR', 0.8]], { stride: 1.1 }),
  tuanjia: K(null, B.four({ swing: 0.5, high: 0.42, thick: 0.34, lift: 0.015 }), ['roll'], [['earL', 0.7], ['earR', 0.7], ['tail1', 0.4]], { stride: 0.8 }),
  hewa: K(null, B.hopper({ hop: 0.34, high: 0.36, thick: 0.42 }), ['leap'], [['hat', 0.7]], { stride: 1.5 }),
  liwei: K(null, B.four({ swing: 0.5, high: 0.34, thick: 0.35, bob: 0.03 }), ['curl'], [['earL', 0.6], ['earR', 0.6]], { stride: 0.6 }),
  cixie: K(null, B.crawler(3, { high: 0.34, thick: 0.3 }), ['pinch'], [['eyeL', 1], ['eyeR', 1]], { stride: 0.7 }),
  zhizhu: K(null, B.crawler(4, { out: 0.35, high: 0.3, thick: 0.35 }), ['spin'], [['lock', 1], ['yarn', 0.4]], { stride: 0.7 }),
  xueshe: K(null, B.flier(), ['mimic', 'sweep', 'charge', 'breath', 'pulse', 'dart', 'whirl', 'stomp', 'toss', 'spray', 'curl', 'shower', 'roll', 'leap', 'slide', 'lash', 'gulp', 'pinch', 'spin', 'scoop'], [['tail1', 0.4], ['tail2', 0.6]], { fly: 0.9 }),
  xuetu: K(null, B.hopper({ leg: 0, hop: 0.24, high: 0.28, thick: 0.34 }), ['scoop'], [['earL', 0.8, 2.4], ['earR', 0.8, 2.4]], { stride: 0.9 }),
  fushan: K(null, B.giant(), ['pound', 'shudder'], [['tree', 0.5, 1.6]], { stride: 1.5, outline: 0.014 }),
  shenlong: K(null, B.serpent(), ['roar', 'sweep'], [['mane1', 0.5], ['mane2', 0.7]], { fly: 1.5, outline: 0.012 }),
};

export const loadCreatures = (kinds) => Promise.all([...new Set(kinds)].map((k) => N.loadModel(modelURL(k))));
/** have their files at hand, for later: fetched, and not opened yet */
export const fetchCreatures = async (kinds) => { for (const k of kinds) if (!N.modelAt(modelURL(k))) await fetch(modelURL(k)).then((r) => r.blob()).catch(() => null); };
/** which density creatures draw at; the game sets it from the camera's distance */
export const creatureLod = { level: 0 };
const eyes = new WeakMap(), eyesOf = (m) => { let e = eyes.get(m); if (e === undefined) eyes.set(m, (e = m.extras.eyes && m.extras.eyes.length ? N.compileEyes(m.extras.eyes) : null)); return e; };

/** one creature to look at. (Its shape, its sheets and its shader are shared by all of its kind; its colours, its face and its bones are its own) */
export class Creature {
  /** o: {scale, element: what it is of now (left out: what it is by birth)} */
  constructor(atm, kind, o = {}) {
    const spec = (this.spec = CREATURES[kind]), model = (this.model = N.modelAt(modelURL(kind))); if (!model) throw new Error(`creature ${kind}: not loaded (loadCreatures)`);
    const sk = model.makeSkeleton(), geo = model.geo, el = 'element' in o ? o.element : spec.el; this.kind = kind; this.element = el;
    const mat = (this.mat = N.toon(atm, { map: model.map, mask: model.mask, surface: true, body: geo.boundingSphere, eyes: eyesOf(model), tones: TONES[el || 'none'], outline: spec.outline ?? 0.0095, ink: 0.85, outlineColor: 0x2a1c30, dissolve: true, rim: 0.55, rimColor: 0xfff0dc, dissolveColor: 0xfff0c0 }));
    const mesh = (this.mesh = new THREE.SkinnedMesh(geo, mat)); mesh.add(sk.root); mesh.bind(sk.skeleton); mesh.castShadow = true; mesh.receiveShadow = false; if (!geo.userData.reach) geo.userData.reach = new THREE.Sphere(geo.boundingSphere.center.clone(), geo.boundingSphere.radius * 1.5); mesh.boundingSphere = geo.userData.reach;   // (one for all of a kind, wide enough for whatever pose it takes)
    N.addOutline(mesh); N.useLod(mesh, () => creatureLod.level, 2); this.group = new THREE.Group(); this.group.add(mesh); this.bones = sk.byName;
    this.anim = new N.Animator(sk, spec.clips, spec.springs); this.anim.play('idle', 0.01); this.half = girthOf(geo); this.high = geo.boundingBox.max.y; this.blinkT = 1 + Math.random() * 3; this.blink = 0; this.gaze = null; this.setScale(o.scale ?? 1);
    this.anchors = (model.extras.growth || []).map((g) => { const b = model.bones.find((q) => q.name === g.bone), q = new THREE.Quaternion().setFromUnitVectors(UP, _v.set(...g.n).normalize()); return { bone: this.bones[g.bone], m: new THREE.Matrix4().compose(new THREE.Vector3(g.at[0] - b.at[0], g.at[1] - b.at[1], g.at[2] - b.at[2]), q, new THREE.Vector3(g.s, g.s, g.s)) }; });
  }
  setScale(s) { this.scale = s; this.mesh.scale.setScalar(s); this.girth = this.half.map((v) => v * s); this.tall = this.high * s; }
  /**
   * time passes for it. m: {speed (metres a second along its walk), turn, vx, vz (which way it is carried, in its own frame), still: it does not move so much as an eyelid};
   * look: [x, y] −1…1 where its eyes are drawn, if there is something to look at
   */
  update(dt, m = REST, look = null) {
    const A = this.anim, u = this.mat.uniforms.uEye.value; A.frozen = !!m.still; if (m.still) return; A.advance((m.speed * dt) / (this.spec.stride * this.scale)); A.update(dt, m);
    if ((this.blinkT -= dt) < 0) { this.blinkT = Math.random() < 0.18 ? 0.22 : 1.6 + Math.random() * 3.6; this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 6.5); const shut = Math.sin(this.blink * Math.PI), f = A.pose.f;
    this.gaze = this.gaze || [0, 0]; for (const i of [0, 1]) this.gaze[i] = N.damp(this.gaze[i], look ? look[i] : 0, 7, dt); u.set(N.clamp(Math.max(shut, f[0]), 0, 1), N.clamp(f[1] + this.gaze[0], -1, 1), N.clamp(f[2] + this.gaze[1], -1, 1), N.clamp(f[3], -1, 1));
  }
  play(clip, fade) { this.anim.play(clip, fade); }
  /** it is of another element from now on (null: of none): the colours of those parts of it run over into the new ones */
  wear(el, tweens = null, seconds = 0.7) { this.element = el; const to = TONES[el || 'none'].map((v) => new THREE.Color(v)), at = this.mat.uniforms.uTone.value; if (!tweens) { at.forEach((q, i) => q.copy(to[i])); return; } const from = at.map((q) => q.clone()); tweens.run(seconds, (k) => at.forEach((q, i) => q.copy(from[i]).lerp(to[i], k))); }
  dispose() { this.group.removeFromParent(); this.mesh.skeleton.dispose(); this.mat.dispose(); if (this.mat.outlineMaterial) this.mat.outlineMaterial.dispose(); }
}
const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), REST = Object.freeze({ speed: 0, turn: 0, vx: 0, vz: 0 });
export const makeCreature = (atm, kind, o) => new Creature(atm, kind, o);
/** how far a body reaches from its middle: along the way it faces, and to its sides — but for the last twentieth of it (the tip of a tail, of an ear: what a neighbour may brush) */
function girthOf(geo) {
  if (geo.userData.girth) return geo.userData.girth; const P = geo.attributes.position, L = geo.userData.lods.at(-1), at = new Set(geo.index.array.subarray(L.start, L.start + L.count)), x = new Float32Array(at.size), z = new Float32Array(at.size); let n = 0; for (const v of at) { x[n] = Math.abs(P.getX(v)); z[n++] = Math.abs(P.getZ(v)); }
  const k = Math.floor(n * 0.95); return (geo.userData.girth = [z.sort()[k], x.sort()[k]]);
}
