// Original creature designs — modelled as blended implicit surfaces, auto-skinned, animated procedurally.
import * as N from 'ningine';
const { THREE } = N;
import { nibModel, hexModel, dashModel, foxModel, shellModel, rayModel, bruteModel, wardenModel, strawModel, burrModel, sopModel, blowModel, bellModel, hopModel, coatModel, lodeModel } from './bodies.js';
import { bipedClips, bipedSprings, quadClips, quadSprings, rayClips, raySprings, bellClips } from '../animation/clips.js';

// palettes, as each body takes them (bodies.js): [body, pale, dark, glow] — of the 影仔 the second is its face, of the fox the third is blue
const PAL = {
  nib: [0x5f4ea6, 0x140f26, 0x2f2758, 0x7ef6ff],
  dash: [0x3f5f8f, 0xcfe4f2, 0x1f2f55, 0xffe27a],
  brute: [0x6c6a74, 0xa09ea2, 0x3c3840, 0xff8a4a],
  ray: [0x3a6a9a, 0xe8f4ff, 0x1c2f5a, 0x9affd8],
  shell: [0x4f7a6a, 0xd8e8b8, 0x2a4038, 0xffd86a],
  hex: [0x6a3a7a, 0xe8c8f0, 0x2a1838, 0xff7ad8],
  fox: [0xd9def2, 0xf2f4ff, 0x8ab8e8, 0x8af0ff],
  warden: [0x4a4c78, 0xd9d2e4, 0x2a2848, 0xffc24a],
  straw: [0xd9b04e, 0xb89a72, 0x5a4230],
  burr: [0x7a4426, 0xc89868, 0x43261a, 0xffa030],
  sop: [0xd8b45c, 0xeed68e, 0x6e5a34, 0x5ad8ff],
  blow: [0x5a9a86, 0xe6dcc0, 0x2f5a54, 0x8affd8],
  bell: [0x4a94d8, 0xeaf6ff, 0x2f62a8, 0xa8f0ff],
  hop: [0x5a9a3e, 0xeef0b8, 0x2e5630, 0xffc83a],
  coat: [0x5f4ea6, 0x140f26, 0x2f2758, 0x7ef6ff],
  lode: [0x59606e, 0xc0c6d0, 0x343843, 0xffd24a],
};

// ───────────────────────── registry ─────────────────────────
const SPEC = {
  nib: { model: () => nibModel(PAL.nib), clips: bipedClips(1), springs: bipedSprings, cell: 0.034, stride: 1.1, hip: 0.32, outline: 0.016 },
  brute: { model: () => bruteModel(PAL.brute), clips: bipedClips(0.8), springs: bipedSprings.slice(0, 2), cell: 0.04, stride: 1.5, hip: 0.36, outline: 0.02 },
  hex: { model: () => hexModel(PAL.hex), clips: bipedClips(1), springs: bipedSprings, cell: 0.036, stride: 1, hip: 0.5, outline: 0.016, baseClip: 'float' },
  dash: { model: () => dashModel(PAL.dash), clips: quadClips(true), springs: quadSprings, cell: 0.03, stride: 1.9, hip: 0.5, outline: 0.015 },
  shell: { model: () => shellModel(PAL.shell), clips: quadClips(false), springs: quadSprings, cell: 0.038, stride: 1.2, hip: 0.36, outline: 0.02 },
  fox: { model: () => foxModel(PAL.fox), clips: quadClips(true), springs: quadSprings, cell: 0.028, stride: 1.6, hip: 0.4, outline: 0.014, baseClip: 'sit' },
  warden: { model: () => wardenModel(PAL.warden), clips: bipedClips(0.8), springs: bipedSprings.slice(0, 2), cell: 0.036, stride: 1.5, hip: 0.58, outline: 0.02 },
  straw: { model: () => strawModel(PAL.straw), clips: bipedClips(1), springs: bipedSprings.slice(0, 2), cell: 0.034, stride: 1.1, hip: 0.42, outline: 0.015 },
  burr: { model: () => burrModel(PAL.burr), clips: bipedClips(1.2), springs: bipedSprings.slice(0, 2), cell: 0.034, stride: 0.9, hip: 0.3, outline: 0.016 },
  sop: { model: () => sopModel(PAL.sop), clips: quadClips(false), springs: quadSprings, cell: 0.036, stride: 1, hip: 0.4, outline: 0.018 },
  blow: { model: () => blowModel(PAL.blow), clips: bipedClips(0.9), springs: bipedSprings, cell: 0.036, stride: 1, hip: 0.3, outline: 0.017 },
  bell: { model: () => bellModel(PAL.bell), clips: bellClips, springs: [], cell: 0.036, stride: 1, hip: 0, outline: 0.016 },
  hop: { model: () => hopModel(PAL.hop), clips: quadClips(false), springs: quadSprings, cell: 0.032, stride: 1, hip: 0.32, outline: 0.016 },
  coat: { model: () => coatModel(PAL.coat), clips: bipedClips(0.8), springs: bipedSprings, cell: 0.036, stride: 1, hip: 0.3, outline: 0.016 },
  lode: { model: () => lodeModel(PAL.lode), clips: quadClips(false), springs: quadSprings.slice(0, 1), cell: 0.036, stride: 1, hip: 0.4, outline: 0.018 },
  ray: { model: () => rayModel(PAL.ray), clips: rayClips, springs: raySprings, cell: 0.036, stride: 1, hip: 0, outline: 0.016 },
};
for (const k in SPEC) SPEC[k].clips.rest = { base: true, fn() {} };   // neutral base so a death pose is not fighting a walk / flail cycle
const cache = new Map(), making = new Map();
/** a kind's mesh, in small steps: three densities in one buffer — close-up, the usual far view, and a coarse one that only casts the shadow */
function* protoSteps(kind) {
  const s = SPEC[kind], model = s.model(), geos = []; for (const [i, k] of [1, 1.6, 2.6].entries()) geos.push(yield* model.steps({ cell: s.cell * k, skinFalloff: s.cell * 1.6, rough: i === 2 }));
  const geo = N.lodGeometry(geos), p = { model, geo, spec: s, girth: girthOf(geo) }; cache.set(kind, p); making.delete(kind); return p;
}
/** how far a body reaches from its middle: along the way it faces, and to its sides — but for the last twentieth of it (the tip of a tail, of an ear: what a neighbour may brush) */
function girthOf(geo) {
  const P = geo.attributes.position, L = geo.userData.lods.at(-1), at = new Set(geo.index.array.subarray(L.start, L.start + L.count)), x = new Float32Array(at.size), z = new Float32Array(at.size); let n = 0; for (const v of at) { x[n] = Math.abs(P.getX(v)); z[n++] = Math.abs(P.getZ(v)); }
  const k = Math.floor(n * 0.95); return [z.sort()[k], x.sort()[k]];
}
function getProto(kind) { const p = cache.get(kind); if (p) return p; let it = making.get(kind); if (!it) it = protoSteps(kind); let r = it.next(); while (!r.done) r = it.next(); return cache.get(kind); }
/** which density creatures draw at; the game sets it from the camera distance */
export const creatureLod = { level: 0 };
/** go on with a kind, one small step at a time, until it is there */
export function* creatureSteps(kind) { if (!cache.has(kind) && !making.has(kind)) making.set(kind, protoSteps(kind)); while (!cache.has(kind)) { making.get(kind).next(); yield; } }
/** have some kinds made between frames (jobs: the engine's); one that is wanted before it is ready is finished at once */
export function prepareCreatures(kinds, jobs) { for (const k of kinds) if (!cache.has(k) && !making.has(k)) { const it = protoSteps(k); making.set(k, it); jobs.add(it); } }

/**
 * Instantiate a creature. Returns {group, mesh, anim, mat, spec, girth}. opts: scale, tint (hex mixed into body), glow (emissive colour)
 */
export function makeCreature(atm, kind, opts = {}) {
  const { model, geo, spec, girth } = getProto(kind), sk = model.makeSkeleton();
  const mat = N.toon(atm, { vertexColors: true, outline: spec.outline, dissolve: true, emissive: new THREE.Color(opts.glow ?? PAL[kind]?.[3] ?? 0xffffff).multiplyScalar(0.55), rim: 0.45, rimColor: opts.rim ?? 0xcfe8ff, outlineColor: opts.outlineColor ?? 0x241c38, dissolveColor: opts.glow ?? 0x9af0ff });
  if (opts.tint !== undefined) { mat.uniforms.uTint.value.set(opts.tint); mat.uniforms.uTintAmt.value = opts.tintAmt ?? 0.45; }
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.add(sk.root); mesh.bind(sk.skeleton); mesh.castShadow = true; mesh.receiveShadow = false;
  if (!geo.userData.reach) { geo.computeBoundingSphere(); geo.userData.reach = new THREE.Sphere(geo.boundingSphere.center.clone(), geo.boundingSphere.radius * 1.5); } mesh.boundingSphere = geo.userData.reach;   // (one for all of a kind, wide enough for whatever pose it takes: left to itself, three would skin every vertex of every newcomer by hand to find it)
  N.addOutline(mesh); N.useLod(mesh, () => creatureLod.level, 2);
  const group = new THREE.Group(); group.add(mesh); const sc = opts.scale ?? 1; mesh.scale.setScalar(sc);
  const anim = new N.Animator(sk, spec.clips, spec.springs); anim.play(spec.baseClip || 'idle', 0.01);
  return { group, mesh, anim, mat, spec, scale: sc, girth: girth.map((v) => v * sc), bones: sk.byName };
}
