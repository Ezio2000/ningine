// @ningine/assets/characters/creatures — the creatures. Each is modelled in Blender (packages/assets/blender/beasts/<kind>.py → models/<kind>.glb): a skin fused from soft parts, hard parts set
// onto it, sheets painted on it where it stands at rest, and a skeleton. Here is what the engine makes of that: one material, whose element's parts wear the colours of whatever element it is
// of just now; eyes that blink and look about; and a body (engine: animation/physique) that moves as motion.js says: by its build, and by what it does.
import * as N from 'ningine';
import { BUILDS as B, motions, hanging } from './motion.js';
const { THREE } = N;

/** where the models lie, seen from the page (`base`), and the address of one of them */
export const MODELS = { base: 'models/' };
export const modelURL = (kind) => MODELS.base + kind + '.glb';

/** an element as the parts of a body wear it: deep, middle, light. none: gold, and nobody's */
export const TONES = {
  none: [0xb58a3c, 0xecc878, 0xfff3d2], fire: [0xd63a18, 0xff8a26, 0xffe768], water: [0x1c5fc4, 0x3fb2f4, 0xbaf3ff], volt: [0x6430c4, 0xa86af8, 0xf3deff], ice: [0x3a88d6, 0x8edcfb, 0xf2feff],
  wind: [0x168c7c, 0x5cd8b2, 0xdcfbee], stone: [0xa5660c, 0xf2b232, 0xffeb9c], flora: [0x2c7a44, 0x86c83a, 0xe6f894],
};

/** el: the element it is of by birth; build, deeds: how it moves (motion.js); hang: how something of it hangs, where that is not as usual; stride: how many metres one round of its legs takes it; fly: how high it keeps itself */
/** what a mouth does while a body does this: [how far open, how its corners go, (chewing: how fast)] — over and above what it feels */
const LIPS = { call: [0.85, 0.1], yawn: [1, 0], pant: [0.6, -0.1], huff: [0.25, -1], hurt: [0.75, -0.7], hurtB: [0.75, -0.7], start: [0.55, -0.1], wiggle: [0.55, 0.7], cower: [0.15, -0.8], sniffle: [0.3, -1], act: [0.55, -0.35], land: [0.3, 0], hop: [0.35, 0.3], shake: [0.2, 0], wallow: [0.5, 0.6], bow: [0.4, 0.5], cheer: [0.6, 0.7], graze: [0.32, 0, 9], sleep: [0.14, 0], down: [0.3, -0.5], held: [0.4, -0.4], air: [0.65, -0.3] }, LIPS_JAW = new Set(['graze']);
/** what is done where one stands, and ends when one goes */
const SPOT = new Set(['wallow', 'graze', 'call', 'bow', 'sit', 'pant', 'shiver', 'sniff', 'groom', 'stretch', 'huff', 'yawn', 'cower', 'sniffle']);
/** soft: how soft it is (1: flesh and fur; less: stone, shell; more: jelly, wool, down); big: which of its bones are larger than it was made, and by how much — heads, as a rule: they are young things */
const K = (el, build, deeds, o = {}) => ({ el, build, clips: motions(build, ...deeds), hang: o.hang, stride: o.stride ?? 1, fly: o.fly ?? 0, outline: o.outline, soft: o.soft ?? 1, big: o.big ?? { head: 0.13 }, mouth: o.mouth });
export const CREATURES = {
  liaowei: K('fire', B.four({ high: 0.5, thick: 0.30, long: 0.42, bob: 1.1 }), ['sweep'], { stride: 1.25, mouth: [0.895, 0.075, 0.05] }),
  rongxi: K('fire', B.four({ high: 0.53, thick: 0.40, long: 0.62, bob: 0.55, lift: 0.9 }), ['charge'], { stride: 1.2 , soft: 0.7, mouth: [0.585, 0.15, 0.07] }),
  paoni: K('water', B.four({ high: 0.30, thick: 0.24, long: 0.40, bob: 1.1, lift: 0.9 }), ['breath'], { stride: 0.78 , soft: 1.6, mouth: [0.615, 0.12, 0.075] }),
  yupeng: K('water', B.afloat({ high: 1.15, thick: 0.35, bell: true }), ['shower'], { fly: 0.5 , soft: 1.7, mouth: [1.02, 0.04, 0.035] }),
  leimian: K('volt', B.four({ high: 0.60, thick: 0.44, long: 0.46, bob: 1.0 }), ['pulse'], { stride: 1.0 , soft: 1.5, mouth: [0.66, 0.05, 0.045] }),
  tingyou: K('volt', B.four({ high: 0.52, thick: 0.18, long: 0.50, bob: 1.15 }), ['dart'], { stride: 1.5, mouth: [0.995, 0.055, 0.04] }),
  shuanghu: K('ice', B.four({ high: 0.60, thick: 0.20, long: 0.42, bob: 0.9 }), ['breath'], { stride: 1.5 }),
  liue: K('ice', B.two({ high: 0.40, thick: 0.36, waddle: 0.22 }), ['slide'], { stride: 0.55 , soft: 1.3, mouth: false }),
  purong: K('wind', B.two({ high: 0.20, thick: 0.30, waddle: 0.13 }), ['breath'], { stride: 0.42 , soft: 1.6 }),
  wuhe: K('wind', B.wader(), ['whirl'], { stride: 1.35, mouth: false }),
  pugui: K('stone', B.four({ high: 0.47, thick: 0.46, long: 0.66, bob: 0.4, lift: 0.9, fidgets: ['sniff', 'stretch', 'behind'] }), ['stomp'], { stride: 0.95 , soft: 0.45 }),
  shishi: K('stone', B.four({ high: 0.52, thick: 0.30, long: 0.50, bob: 0.8 }), ['stomp'], { stride: 1.15 , soft: 0.5, mouth: false }),
  sunxiong: K('flora', B.four({ high: 0.53, thick: 0.38, long: 0.48, bob: 0.8 }), ['toss'], { stride: 1.15 }),
  xunling: K('flora', B.two({ high: 0.24, thick: 0.24, waddle: 0.17, arms: 0.2 }), ['spray'], { stride: 0.46 , soft: 1.4 }),
  gutun: K(null, B.afloat({ high: 0.62, thick: 0.45 }), ['gulp'], { fly: 0.35 , soft: 1.7, mouth: false }),
  huanxi: K(null, B.four({ high: 0.40, thick: 0.20, long: 0.38, bob: 0.6, fidgets: ['behind', 'tilt', 'sniff'] }), ['lash'], { stride: 0.95, hang: { tail1: { freq: 3.4, most: 0.5 } }, mouth: false }),
  zhiyuan: K(null, B.ape(), ['toss'], { stride: 1.15, mouth: [0.935, 0.085, 0.05] }),
  tuanjia: K(null, B.four({ high: 0.38, thick: 0.34, long: 0.42, bob: 0.9 }), ['roll'], { stride: 0.85, hang: { tail1: { freq: 3.6, most: 0.5 } }, soft: 0.75, mouth: false }),
  hewa: K(null, B.hopper({ high: 0.36, thick: 0.40, hop: 0.36, fidgets: ['croak', 'hop', 'behind', 'tilt'] }), ['leap'], { stride: 1.35 , soft: 1.5, mouth: false }),
  liwei: K(null, B.four({ high: 0.30, thick: 0.34, long: 0.34, bob: 0.9 }), ['curl'], { stride: 0.62 , soft: 1.1, mouth: false }),
  cixie: K(null, B.crawler(3, { high: 0.34, thick: 0.28, long: 0.34 }), ['pinch'], { stride: 0.62 , soft: 0.55, mouth: false }),
  zhizhu: K(null, B.crawler(4, { high: 0.30, thick: 0.34, long: 0.34 }), ['spin'], { stride: 0.55 , soft: 1.3, mouth: [0.335, 0.04, 0.04] }),
  xueshe: K(null, B.flier(), ['mimic', 'sweep', 'charge', 'breath', 'pulse', 'dart', 'whirl', 'stomp', 'toss', 'spray', 'curl', 'shower', 'roll', 'leap', 'slide', 'lash', 'gulp', 'pinch', 'spin', 'scoop'], { fly: 0.9, mouth: false }),
  xuetu: K(null, B.hopper({ high: 0.28, thick: 0.34, hop: 0.26, free: true }), ['scoop'], { stride: 0.95, hang: { earL: { freq: 2.6, most: 1.1 }, earR: { freq: 2.6, most: 1.1 } }, soft: 1.4, mouth: false }),
  fushan: K(null, B.giant(), ['pound', 'shudder'], { stride: 1.9, outline: 0.014 , soft: 0.35, mouth: false }),
  shenlong: K(null, B.serpent(), ['roar', 'sweep'], { fly: 1.5, outline: 0.012, mouth: false }),
};

export const loadCreatures = (kinds) => Promise.all([...new Set(kinds)].map((k) => N.loadModel(modelURL(k))));
/** have their files at hand, for later: fetched, and not opened yet */
export const fetchCreatures = async (kinds) => { for (const k of kinds) if (!N.modelAt(modelURL(k))) await fetch(modelURL(k)).then((r) => r.blob()).catch(() => null); };
/** which density creatures draw at; the game sets it from the camera's distance */
export const creatureLod = { level: 0 };
/** where its mouth is painted, from where its eyes are: between them and below, as wide as half the way from one to the other — unless its entry says otherwise (mouth: [height, half its width, how far it opens]), or that it has none (false: a beak, a jaw that is modelled) */
const mouthOf = (E, spec) => { if (spec.mouth === false || !E || !E.length || !E[0].mirror) return null; const e = E[0], q = spec.mouth || [], x = Math.abs(e.at[0]), n = e.n || [0, 0, 1], l = Math.hypot(n[1], n[2]) || 1; return { at: [0, q[0] ?? e.at[1] - e.r[1] * 1.75, e.at[2] - 0.02], n: [0, n[1] / l * 0.5, n[2] / l], r: [q[1] ?? Math.max(0.03, x * 0.5), q[2] ?? e.r[1] * 0.5], depth: [-0.12, 0.55], line: e.lash ?? 0x4a2c34 }; };
const eyes = new WeakMap(), eyesOf = (m, spec) => { let e = eyes.get(m); if (e === undefined) eyes.set(m, (e = m.extras.eyes && m.extras.eyes.length ? N.compileEyes(m.extras.eyes, mouthOf(m.extras.eyes, spec)) : null)); return e; };

/** one creature to look at. (Its shape, its sheets and its shader are shared by all of its kind; its colours, its face and its bones are its own) */
export class Creature {
  /** o: {scale, element: what it is of now (left out: what it is by birth)} */
  constructor(atm, kind, o = {}) {
    const spec = (this.spec = CREATURES[kind]), model = (this.model = N.modelAt(modelURL(kind))); if (!model) throw new Error(`creature ${kind}: not loaded (loadCreatures)`);
    const sk = model.makeSkeleton(), geo = model.geo, el = 'element' in o ? o.element : spec.el; this.kind = kind; this.element = el;
    const mat = (this.mat = N.toon(atm, { map: model.map, mask: model.mask, surface: true, body: geo.boundingSphere, eyes: eyesOf(model, spec), tones: TONES[el || 'none'], outline: spec.outline ?? 0.0072, ink: 0.94, outlineColor: 0x2a1c30, dissolve: true, jelly: true, rim: 0.55, rimColor: 0xfff0dc, dissolveColor: 0xfff0c0 }));
    const mesh = (this.mesh = new THREE.SkinnedMesh(geo, mat)); mesh.add(sk.root); mesh.bind(sk.skeleton); mesh.castShadow = true; mesh.receiveShadow = false; if (!geo.userData.reach) geo.userData.reach = new THREE.Sphere(geo.boundingSphere.center.clone(), geo.boundingSphere.radius * 1.5); mesh.boundingSphere = geo.userData.reach;   // (one for all of a kind, wide enough for whatever pose it takes)
    N.addOutline(mesh); N.useLod(mesh, () => creatureLod.level, 2); this.group = new THREE.Group(); this.group.add(mesh); this.bones = sk.byName;
    const skin = skinOf(model), at = (n) => model.bones.find((b) => b.name === n)?.at; this.body = new N.Physique(sk, { ...spec.build, clips: spec.clips, legs: (spec.build.legs || []).map((l) => ({ end: skin.sole[l.flat || l.knee] && !l.flat ? skin.sole[l.knee] : l.flat ? [...at(l.flat)] : undefined, ...l })), loose: hanging(model.bones, spec.hang), stride: spec.stride, soft: spec.soft, big: spec.big, reach: (n) => skin.reach[n] || [0, 0.2, 0], mid: spec.build.legs?.length || spec.fly ? (at('root')[1] + (at('spine') || at('root'))[1]) / 2 || spec.build.mid : spec.build.mid }); this.anim = this.body.anim; this.at = { x: 0, y: 0, z: 0, yaw: 0, s: 1 }; this.body.play('idle', 0.01); this.half = girthOf(geo); this.high = geo.boundingBox.max.y; this.blinkT = 1 + Math.random() * 3; this.blink = 0; this.idleT = 2 + Math.random() * 7; this.glanceT = 0; this.glance = null; this.eye = [0, 0]; this.setScale(o.scale ?? 1);
    this.anchors = (model.extras.growth || []).map((g) => { const b = model.bones.find((q) => q.name === g.bone), q = new THREE.Quaternion().setFromUnitVectors(UP, _v.set(...g.n).normalize()); return { bone: this.bones[g.bone], m: new THREE.Matrix4().compose(new THREE.Vector3(g.at[0] - b.at[0], g.at[1] - b.at[1], g.at[2] - b.at[2]), q, new THREE.Vector3(g.s, g.s, g.s)) }; });
  }
  setScale(s) { this.scale = s; this.mesh.scale.setScalar(s); this.girth = this.half.map((v) => v * s); this.tall = this.high * s; }
  /**
   * time passes for it, and its body does what bodies do (engine: Physique.update, which says what `m` may hold), standing where its group stands. Besides that, m may say it is `calm`: nothing is going on,
   * and it finds itself something to do and to look at. look: [x, y] −1…1: where, seen by whoever looks at it from in front, there is something it might look at
   */
  update(dt, m = REST, look = null) {
    const B = this.body, g = this.group, at = this.at, u = this.mat.uniforms.uEye.value; at.x = g.position.x; at.y = g.position.y; at.z = g.position.z; at.yaw = g.rotation.y; at.s = this.scale; const calm = m.calm && !m.still && this.anim.base === 'idle'; let to = m.look || null;
    if (look) to = this._point(Math.atan2(look[0] * 1.5, 1.3) - 0, look[1] * 0.75, true); else if (!to && calm) { if ((this.glanceT -= dt) < 0) { this.glanceT = 0.9 + Math.random() * 3.2; this.glance = Math.random() < 0.3 ? null : [(Math.random() - 0.5) * 2.2, (Math.random() - 0.45) * 0.7]; } if (this.glance) to = this._point(this.glance[0], this.glance[1]); }
    if (calm && (this.idleT -= dt) < 0) { this.idleT = 3.5 + Math.random() * 8; const F = this.spec.build.fidgets; if (F && F.length && !this.anim.shots.length) this.body.fire(F[Math.floor(Math.random() * F.length)]); }
    if (m.speed > 0.5 || m.air || m.hang) for (const s of this.anim.shots) if (SPOT.has(s.name) && s.t < s.dur - 0.15) this.anim.stop(s, 0.12);   // (what is done on the spot — a roll in the grass, grazing, a call — is over the moment it is off somewhere: nobody travels on its back)
    B.update(dt, at, to === m.look ? m : { ...m, look: to }); { const k = this.tall * 0.62; this.mat.uniforms.uJelly.value.set(B.jelly[0] * k, B.jelly[1] * k, at.y, 1 / this.tall); } if (m.still) return; const f = this.anim.pose.f, e = this.eye;
    if ((this.blinkT -= dt) < 0) { this.blinkT = Math.random() < 0.18 ? 0.22 : 1.6 + Math.random() * 3.6; this.blink = 1; } this.blink = Math.max(0, this.blink - dt * 6.5); const shut = Math.sin(this.blink * Math.PI); for (const i of [0, 1]) e[i] = N.damp(e[i], B.eyes[i], 16, dt); u.set(N.clamp(Math.max(shut, f[0]), 0, 1), N.clamp(f[1] + e[0], -1, 1), N.clamp(f[2] + e[1], -1, 1), N.clamp(f[3], -1, 1));
    let open = f[4], curve = 0.45 + f[5]; { const A = this.anim, L = LIPS[A.base]; if (L) { open += L[0] * (L[2] ? 0.5 + 0.5 * Math.sin(A.time * L[2]) : 1); curve += L[1]; } for (const q of A.shots) { const l = LIPS[q.name]; if (l) { const k = Math.sin(Math.PI * Math.min(1, q.t / q.dur)) ** 0.6 * q.weight; open = Math.max(open, l[0] * k); curve += l[1] * k; } } }
    open = N.clamp(open, 0, 1); this.mat.uniforms.uMouth.value.set((this.lips = N.damp(this.lips || 0, open, 22, dt)), N.clamp(curve, -1, 1), N.clamp(f[6], 0, 1), 0); if (this.bones.jaw && !LIPS_JAW.has(this.anim.base)) this.bones.jaw.rotation.x += 0.45 * this.lips;   // (whoever has a jaw to open opens that)
  }
  /** a point two metres off, that far round and up from where it faces (or from where whoever looks at it stands: `front`) */
  _point(yaw, up, front = false) { const a = this.at, w = (front ? 0 : a.yaw) + yaw, h = (this.bones.head ? this.model.bones.find((b) => b.name === 'head').at[1] : 0.6) * a.s; return { x: a.x + Math.sin(w) * 2, y: a.y + h + up * 2, z: a.z + Math.cos(w) * 2 }; }
  play(clip, fade) { this.body.play(clip, fade); }
  fire(clip, o) { return this.body.fire(clip, o); }
  /** it is of another element from now on (null: of none): the colours of those parts of it run over into the new ones */
  wear(el, tweens = null, seconds = 0.7) { this.element = el; const to = TONES[el || 'none'].map((v) => new THREE.Color(v)), at = this.mat.uniforms.uTone.value; if (!tweens) { at.forEach((q, i) => q.copy(to[i])); return; } const from = at.map((q) => q.clone()); tweens.run(seconds, (k) => at.forEach((q, i) => q.copy(from[i]).lerp(to[i], k))); }
  dispose() { this.group.removeFromParent(); this.mesh.skeleton.dispose(); this.mat.dispose(); if (this.mat.outlineMaterial) this.mat.outlineMaterial.dispose(); }
}
const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), REST = Object.freeze({ speed: 0 });
export const makeCreature = (atm, kind, o) => new Creature(atm, kind, o);
/** how far a body reaches from its middle: along the way it faces, and to its sides — but for the last twentieth of it (the tip of a tail, of an ear: what a neighbour may brush) */
function girthOf(geo) {
  if (geo.userData.girth) return geo.userData.girth; const P = geo.attributes.position, L = geo.userData.lods.at(-1), at = new Set(geo.index.array.subarray(L.start, L.start + L.count)), x = new Float32Array(at.size), z = new Float32Array(at.size); let n = 0; for (const v of at) { x[n] = Math.abs(P.getX(v)); z[n++] = Math.abs(P.getZ(v)); }
  const k = Math.floor(n * 0.95); return (geo.userData.girth = [z.sort()[k], x.sort()[k]]);
}
/** what the skin says of the bones it is on: how far, and which way, what is on each of them reaches from it; and where the underside of that is */
function skinOf(model) {
  const g = model.geo; if (g.userData.skin) return g.userData.skin; const P = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, L = g.userData.lods[1] || g.userData.lods[0], on = new Set(g.index.array.subarray(L.start, L.start + L.count)), n = model.bones.length, S = Array.from({ length: n }, () => ({ v: [] })), reach = {}, sole = {};
  for (const v of on) { let b = 0, w = 0; for (let k = 0; k < 4; k++) if (W.getComponent(v, k) > w) { w = W.getComponent(v, k); b = J.getComponent(v, k); } S[b].v.push(v); }
  S.forEach(({ v }, i) => { if (!v.length) return; const { name, at } = model.bones[i], c = [0, 0, 0]; for (const q of v) { c[0] += P.getX(q); c[1] += P.getY(q); c[2] += P.getZ(q); } const r = c.map((x, k) => (x / v.length - at[k]) * 1.75); if (Math.hypot(...r) > 0.03) reach[name] = r; const low = Math.min(...v.map((q) => P.getY(q))), u = v.filter((q) => P.getY(q) < low + 0.035); sole[name] = [u.reduce((a, q) => a + P.getX(q), 0) / u.length, Math.max(0, low), u.reduce((a, q) => a + P.getZ(q), 0) / u.length]; });
  return (g.userData.skin = { reach, sole });
}
