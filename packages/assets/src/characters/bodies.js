// Bodies — what each creature is made of. Every one has a shape of its own, told apart from above and from afar before any colour is: that is where the game looks from.
// What has grown is limbs and balls, what is hewn, folded or worn is blocks. Two rigs carry them all (and the ray's own), so one set of clips moves them (animation/clips.js).
import * as N from 'ningine';
const { THREE } = N;
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;

/** the edges of a thing set onto another: crisp in shape and in colour */
const hew = { k: 0.022, ck: 0.015, cw: 4 };
/** a coal: an eye, a crack, a charm — small, bright, and it does not bleed into what it sits in */
const lit = (color, glow = 1) => ({ color, glow, k: 0.01, ck: 0.01, cw: 8 });
/** the turn that lays a block's flat side along a slope with normal n */
const lying = (n) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...n).normalize())); return [e.x, e.y, e.z]; };

/** bones of what goes on two legs: hip, shoulder and elbow as given, knee half way. ear (or whatever flops up there) and tail (or whatever trails) only for those that have one */
function bipedBones({ hipY, hx, shY, sx, ex, ey, neck, ear, tail }) {
  const m = new N.SDFModel(); m.bone('root', null, [0, hipY, 0]).bone('spine', 'root', [0, hipY + (shY - hipY) * 0.4, 0]).bone('head', 'spine', neck);
  if (ear) m.bone('earL', 'head', ear).bone('earR', 'head', [-ear[0], ear[1], ear[2]]);
  m.bone('armL', 'spine', [sx, shY, 0]).bone('handL', 'armL', [ex, ey, 0.03]).bone('armR', 'spine', [-sx, shY, 0]).bone('handR', 'armR', [-ex, ey, 0.03]);
  m.bone('legL', 'root', [hx, hipY, 0]).bone('footL', 'legL', [hx, hipY * 0.5, 0.02]).bone('legR', 'root', [-hx, hipY, 0]).bone('footR', 'legR', [-hx, hipY * 0.5, 0.02]);
  if (tail) m.bone('tail1', 'root', tail[0]).bone('tail2', 'tail1', tail[1]);
  return m;
}
/** bones of what goes on four: the back at height y, the legs at ±wid under fz (fore) and bz (hind), knees at half height */
function quadBones({ y, wid, fz, bz, neck, ear, tail }) {
  const m = new N.SDFModel(); m.bone('root', null, [0, y, bz]).bone('spine', 'root', [0, y, fz * 0.7]).bone('head', 'spine', neck).bone('earL', 'head', ear).bone('earR', 'head', [-ear[0], ear[1], ear[2]]);
  for (const [n, z, on] of [['F', fz, 'spine'], ['B', bz, 'root']]) for (const [s, x] of [['L', wid], ['R', -wid]]) m.bone('leg' + n + s, on, [x, y - 0.05, z]).bone('foot' + n + s, 'leg' + n + s, [x, y * 0.48, z + (n === 'F' ? 0.03 : -0.06)]);
  return m.bone('tail1', 'root', tail[0]).bone('tail2', 'tail1', tail[1]);
}

/** 影仔 — a scrap of shadow in a hood: two uneven points, a face with nothing in it but eyes, a ragged cape, and a red scarf that runs after it */
export function nibModel([cloth, face, dark, glowC]) {
  const red = 0xe2523f, m = bipedBones({ hipY: 0.32, hx: 0.1, shY: 0.62, sx: 0.17, ex: 0.3, ey: 0.44, neck: [0, 0.7, 0], ear: [0.17, 1.08, -0.02], tail: [[0, 0.64, -0.17], [0.03, 0.52, -0.34]] });
  // the cape: a bell, hollowed from below, its hem in rags
  m.limb([0, 0.62, 0], [0, 0.4, -0.02], 0.13, 0.25, { bone: 'spine', bone2: 'root', color: cloth, k: 0.04 }).ball([0, 0.12, 0.0], [0.3, 0.2, 0.3], { sub: true, k: 0.02 });
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.45, r = 0.2; m.limb([sin(a) * r, 0.33, cos(a) * r - 0.02], [sin(a) * (r + 0.07), 0.17 + (i % 3) * 0.035, cos(a) * (r + 0.07) - 0.03], 0.06, 0.018, { bone: 'root', color: cloth, k: 0.03 }); }
  // legs and arms, thin as sticks, and mitts with claws
  m.limb([0.1, 0.36, 0], [0.1, 0.1, 0.01], 0.055, 0.05, { bone: 'legL', color: dark, k: 0.02, mirror: true }).ball([0.105, 0.05, 0.05], [0.07, 0.05, 0.115], { bone: 'footL', color: dark, k: 0.03, mirror: true });
  m.limb([0.15, 0.6, 0], [0.3, 0.44, 0.03], 0.06, 0.045, { bone: 'armL', color: dark, k: 0.03, mirror: true }).limb([0.3, 0.44, 0.03], [0.34, 0.29, 0.1], 0.045, 0.06, { bone: 'handL', color: dark, k: 0.03, mirror: true });
  for (const x of [0.3, 0.38]) m.limb([x, 0.26, 0.12], [x + 0.01, 0.17, 0.19], 0.034, 0.014, { bone: 'handL', color: 0xd8d0f0, k: 0.012, ck: 0.015, cw: 4, mirror: true });
  // the hood, and what looks out of it
  m.ball([0, 0.92, -0.01], [0.28, 0.265, 0.28], { bone: 'head', color: cloth, k: 0.03 }).ball([0, 0.88, 0.27], [0.205, 0.17, 0.15], { bone: 'head', sub: true, k: 0.02 });
  m.ball([0, 0.88, 0.09], [0.2, 0.175, 0.13], { bone: 'head', color: face, k: 0.012, ck: 0.012, cw: 6 });
  m.ball([0.082, 0.895, 0.2], [0.052, 0.068, 0.036], { ...lit(glowC), bone: 'head', rot: [0, 0.3, 0.42], mirror: true });
  m.limb([0.15, 1.06, -0.02], [0.27, 1.3, -0.06], 0.115, 0.06, { bone: 'earL', color: cloth, k: 0.05 }).limb([0.27, 1.3, -0.06], [0.3, 1.5, -0.14], 0.06, 0.018, { bone: 'earL', color: dark, k: 0.03 });
  m.limb([-0.15, 1.06, -0.02], [-0.31, 1.24, -0.05], 0.115, 0.06, { bone: 'earR', color: cloth, k: 0.05 }).limb([-0.31, 1.24, -0.05], [-0.46, 1.15, -0.08], 0.055, 0.02, { bone: 'earR', color: dark, k: 0.03 });
  // the scarf
  m.ball([0, 0.665, 0.01], [0.2, 0.065, 0.19], { ...hew, bone: 'spine', color: red }).block([0.1, 0.62, 0.17], [0.05, 0.05, 0.04], { ...hew, bone: 'spine', color: red, rot: [0, 0.4, 0.5] });
  m.block([0.015, 0.59, -0.27], [0.075, 0.03, 0.13], { ...hew, bone: 'tail1', color: red, rot: [-0.55, 0.1, 0] }).block([0.05, 0.47, -0.46], [0.065, 0.03, 0.12], { ...hew, bone: 'tail2', color: red, rot: [-0.5, -0.25, 0.1] });
  return m;
}

/** 巫灵 — a hat with a healer under it: a brim wider than its shoulders and a tip that has given way, a robe with nobody's feet beneath, a hooked staff with a light hung from it */
export function hexModel([cloth, pale, dark, glowC]) {
  const straw = 0x9c7a4c, m = bipedBones({ hipY: 0.5, hx: 0.08, shY: 0.86, sx: 0.16, ex: 0.33, ey: 0.68, neck: [0, 0.92, 0], ear: [0.02, 1.42, -0.04], tail: [[0, 0.42, -0.04], [0, 0.2, -0.1]] });
  // the robe: a bell drawn in at the belt, open below, trailing off in tongues
  m.limb([0, 0.86, 0], [0, 0.58, 0], 0.14, 0.13, { bone: 'spine', color: cloth, k: 0.04 }).limb([0, 0.56, 0], [0, 0.32, -0.03], 0.13, 0.235, { bone: 'root', bone2: 'tail1', color: cloth, k: 0.05 }).ball([0, 0.04, -0.03], [0.29, 0.2, 0.29], { sub: true, k: 0.02 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; m.limb([sin(a) * 0.19, 0.27, cos(a) * 0.19 - 0.03], [sin(a) * 0.24, 0.06 + (i % 2) * 0.06, cos(a) * 0.24 - 0.09], 0.075, 0.02, { bone: 'tail1', bone2: 'tail2', color: i % 2 ? cloth : dark, k: 0.03 }); }
  m.ball([0, 0.57, 0], [0.165, 0.045, 0.16], { ...hew, bone: 'root', color: straw });
  m.block([0, 0.42, 0.21], [0.055, 0.14, 0.028], { ...hew, bone: 'root', color: pale, rot: [-0.3, 0, 0] }).block([0, 0.43, 0.236], [0.022, 0.05, 0.02], { ...lit(glowC, 0.8), bone: 'root', round: 0.008, rot: [-0.3, 0, 0] });
  // a collar of leaves
  for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.39; m.block([sin(a) * 0.19, 0.84, cos(a) * 0.18], [0.075, 0.03, 0.1], { ...hew, bone: 'spine', color: i % 2 ? 0x7fa66a : 0x5f8a5c, rot: [0.6 * cos(a), a, -0.6 * sin(a)] }); }
  // sleeves that swallow the hands
  m.limb([0.15, 0.84, 0], [0.33, 0.68, 0.03], 0.07, 0.075, { bone: 'armL', color: cloth, k: 0.03, mirror: true }).limb([0.33, 0.68, 0.03], [0.4, 0.54, 0.12], 0.075, 0.115, { bone: 'handL', color: cloth, k: 0.03, mirror: true });
  m.ball([0.415, 0.47, 0.15], [0.105, 0.045, 0.105], { ...hew, bone: 'handL', color: pale, mirror: true }).ball([0.42, 0.43, 0.16], 0.055, { ...hew, bone: 'handL', color: dark, mirror: true });
  // under the hat: dark, and two lights
  m.ball([0, 1.03, 0.02], [0.17, 0.16, 0.16], { bone: 'head', color: 0x1c1026, k: 0.02 }).ball([0.066, 1.03, 0.165], [0.036, 0.046, 0.028], { ...lit(glowC), bone: 'head', rot: [0, 0.35, -0.2], mirror: true });
  // the hat
  m.ball([0, 1.15, 0], [0.43, 0.045, 0.41], { ...hew, bone: 'head', color: dark, rot: [0.1, 0, 0.07] }).limb([0, 1.18, 0], [0.02, 1.42, -0.04], 0.2, 0.115, { bone: 'head', color: dark, k: 0.03 });
  m.ball([0, 1.215, 0], [0.225, 0.045, 0.22], { ...hew, bone: 'head', color: straw, rot: [0.1, 0, 0.07] });
  m.limb([0.02, 1.42, -0.04], [0.16, 1.58, -0.12], 0.115, 0.06, { bone: 'earL', color: dark, k: 0.03 }).limb([0.16, 1.58, -0.12], [0.33, 1.5, -0.16], 0.06, 0.022, { bone: 'earL', color: dark, k: 0.03 }).ball([0.35, 1.46, -0.165], 0.045, { ...lit(glowC, 0.8), bone: 'earL' });
  // the staff stands by itself, where the hand comes to rest once the arms are lifted (the `float` clip)
  const wood = { bone: 'spine', color: 0x6a4a34, k: 0.015, ck: 0.015, cw: 4 }, P = [[-0.35, 0.1], [-0.37, 1.1], [-0.31, 1.27], [-0.4, 1.42], [-0.54, 1.36]]; for (let i = 0; i < 4; i++) m.limb([...P[i], 0.4], [...P[i + 1], 0.4], 0.034, 0.032, wood);
  m.block([-0.535, 1.3, 0.4], [0.065, 0.024, 0.065], { ...hew, bone: 'spine', color: straw }).block([-0.535, 1.22, 0.4], [0.05, 0.07, 0.05], { ...lit(glowC), bone: 'spine', round: 0.02 });
  return m;
}

/** 疾兽 — a hound built like an arrow: deep in the chest and nothing at the waist, a wedge of a head carried low, blades swept back off it, a tail like a bolt */
export function dashModel([body, pale, dark, glowC]) {
  const y = 0.5, fz = 0.26, bz = -0.3, wid = 0.105, m = quadBones({ y, wid, fz, bz, neck: [0, 0.58, 0.36], ear: [0.07, 0.74, 0.5], tail: [[0, 0.52, -0.42], [0, 0.6, -0.66]] });
  m.ball([0, 0.48, 0.2], [0.145, 0.185, 0.24], { bone: 'spine', color: body, k: 0.08 }).limb([0, 0.51, 0.1], [0, 0.55, -0.22], 0.09, 0.06, { bone: 'spine', bone2: 'root', color: body, k: 0.08 }).ball([0, 0.5, -0.3], [0.125, 0.12, 0.15], { bone: 'root', color: body, k: 0.06 });
  m.ball([0, 0.4, 0.25], [0.1, 0.12, 0.17], { bone: 'spine', color: pale, k: 0.05, ck: 0.02, cw: 3 });
  // neck and head
  m.limb([0, 0.54, 0.32], [0, 0.66, 0.5], 0.11, 0.085, { bone: 'spine', bone2: 'head', color: body, k: 0.06 }).limb([0, 0.67, 0.5], [0, 0.585, 0.82], 0.105, 0.038, { bone: 'head', color: body, k: 0.03 });
  m.limb([0, 0.6, 0.56], [0, 0.55, 0.77], 0.066, 0.03, { bone: 'head', color: pale, k: 0.02, ck: 0.015, cw: 3 }).ball([0, 0.592, 0.85], [0.03, 0.026, 0.028], { ...hew, bone: 'head', color: dark });
  m.ball([0.074, 0.68, 0.61], [0.018, 0.018, 0.045], { ...lit(glowC), ck: 0.006, bone: 'head', rot: [0.35, 0.3, 0], mirror: true });
  m.block([0.085, 0.79, 0.37], [0.028, 0.06, 0.2], { ...hew, bone: 'earL', color: dark, round: 0.02, rot: [0.4, -0.3, -0.3], mirror: true }).limb([0.13, 0.86, 0.22], [0.2, 0.97, 0.0], 0.045, 0.012, { ...hew, bone: 'earL', color: glowC, mirror: true });
  // blades down the back, smaller and smaller
  for (let i = 0; i < 4; i++) { const t = i / 3; m.block([0, 0.7 - t * 0.05, 0.19 - t * 0.43], [0.028, 0.14 - t * 0.05, 0.075 - t * 0.015], { ...hew, bone: i < 2 ? 'spine' : 'root', color: i % 2 ? glowC : dark, round: 0.018, rot: [-0.85, 0, 0] }); }
  // legs: all sinew, the hind ones cocked
  m.limb([wid, 0.47, fz], [wid + 0.01, 0.25, fz + 0.02], 0.072, 0.04, { bone: 'legFL', color: body, k: 0.05, mirror: true }).limb([wid + 0.01, 0.25, fz + 0.02], [wid, 0.05, fz + 0.01], 0.038, 0.036, { bone: 'footFL', color: dark, k: 0.02, mirror: true });
  m.limb([wid, 0.48, bz], [wid + 0.02, 0.29, bz + 0.07], 0.1, 0.05, { bone: 'legBL', color: body, k: 0.05, mirror: true }).limb([wid + 0.02, 0.29, bz + 0.07], [wid + 0.01, 0.2, bz - 0.09], 0.046, 0.036, { bone: 'footBL', color: body, k: 0.02, mirror: true }).limb([wid + 0.01, 0.2, bz - 0.09], [wid, 0.05, bz - 0.02], 0.036, 0.034, { bone: 'footBL', color: dark, k: 0.02, mirror: true });
  for (const [n, z] of [['footFL', fz + 0.05], ['footBL', bz + 0.02]]) m.ball([wid, 0.036, z], [0.05, 0.036, 0.085], { bone: n, color: dark, k: 0.02, mirror: true });
  // the bolt
  const T = [[0, 0.53, -0.38], [0, 0.6, -0.66], [0, 0.46, -0.7], [0, 0.56, -1.12]]; m.limb(T[0], T[1], 0.05, 0.055, { bone: 'tail1', color: body, k: 0.03 }).limb(T[1], T[2], 0.055, 0.06, { bone: 'tail2', color: body, k: 0.012 }).limb(T[2], T[3], 0.062, 0.012, { bone: 'tail2', color: glowC, glow: 0.5, k: 0.012, ck: 0.015, cw: 4 });
  return m;
}

/** 灵狐 — more tail than fox: slight, white, stockinged, great ears and a plume it could hide behind */
export function foxModel([body, pale, blue, glowC]) {
  const ink = 0x4a6a9c, y = 0.4, fz = 0.2, bz = -0.2, wid = 0.085, m = quadBones({ y, wid, fz, bz, neck: [0, 0.5, 0.24], ear: [0.1, 0.8, 0.32], tail: [[0, 0.44, -0.28], [0, 0.6, -0.56]] });
  m.limb([0, 0.41, -0.2], [0, 0.42, 0.18], 0.115, 0.12, { bone: 'root', bone2: 'spine', color: body, k: 0.06 });
  // the ruff
  m.ball([0, 0.47, 0.25], [0.15, 0.15, 0.12], { bone: 'spine', color: pale, k: 0.05 }); for (const [x, yy, z] of [[0, 0.29, 0.33], [0.085, 0.33, 0.3], [-0.085, 0.33, 0.3]]) m.limb([x, 0.44, 0.29], [x * 1.3, yy, z], 0.075, 0.018, { bone: 'spine', color: pale, k: 0.03 });
  // head: broad at the cheeks, fine at the nose
  m.limb([0, 0.48, 0.24], [0, 0.6, 0.31], 0.1, 0.09, { bone: 'spine', bone2: 'head', color: body, k: 0.05 }).ball([0, 0.665, 0.34], [0.155, 0.13, 0.14], { bone: 'head', color: body, k: 0.04 });
  m.limb([0, 0.63, 0.42], [0, 0.605, 0.6], 0.07, 0.026, { bone: 'head', color: pale, k: 0.04 }).ball([0, 0.615, 0.625], [0.024, 0.021, 0.021], { ...hew, bone: 'head', color: 0x2a3450 });
  m.limb([0.11, 0.63, 0.35], [0.21, 0.58, 0.28], 0.06, 0.016, { bone: 'head', color: pale, k: 0.03, mirror: true });
  m.ball([0.082, 0.685, 0.452], [0.02, 0.028, 0.018], { ...hew, bone: 'head', color: 0x1e2c4c, cw: 10, rot: [0, 0.4, -0.5], mirror: true }).ball([0, 0.765, 0.43], [0.02, 0.045, 0.02], { ...hew, bone: 'head', color: glowC, glow: 0.25, ck: 0.006, cw: 8, rot: [-0.7, 0, 0] });
  m.limb([0.085, 0.76, 0.32], [0.15, 0.96, 0.29], 0.078, 0.036, { bone: 'earL', color: body, k: 0.03, mirror: true }).limb([0.15, 0.96, 0.29], [0.175, 1.06, 0.275], 0.036, 0.012, { bone: 'earL', color: ink, k: 0.02, ck: 0.02, cw: 3, mirror: true }).ball([0.112, 0.85, 0.365], [0.03, 0.075, 0.02], { ...hew, bone: 'earL', color: blue, rot: [-0.15, 0, -0.3], mirror: true });
  // legs in stockings
  for (const [n, z, r] of [['F', fz, 0.05], ['B', bz, 0.075]]) { const k = z + (n === 'F' ? 0.02 : -0.05); m.limb([wid, 0.38, z], [wid, 0.2, k], r, 0.036, { bone: `leg${n}L`, color: body, k: 0.04, mirror: true }).limb([wid, 0.19, k], [wid, 0.045, z + 0.005], 0.034, 0.032, { bone: `foot${n}L`, color: ink, k: 0.02, mirror: true }).ball([wid, 0.03, z + 0.035], [0.04, 0.03, 0.062], { bone: `foot${n}L`, color: ink, k: 0.02, mirror: true }); }
  // the plume
  m.limb([0, 0.44, -0.26], [0, 0.53, -0.42], 0.05, 0.1, { bone: 'tail1', color: body, k: 0.04 }).limb([0, 0.53, -0.42], [0, 0.74, -0.62], 0.1, 0.165, { bone: 'tail1', bone2: 'tail2', color: body, k: 0.04 }).limb([0, 0.74, -0.62], [0, 1.02, -0.6], 0.165, 0.085, { bone: 'tail2', color: pale, k: 0.04 }).limb([0, 1.02, -0.6], [0, 1.2, -0.47], 0.085, 0.014, { bone: 'tail2', color: blue, k: 0.04 });
  for (const s of [1, -1]) m.limb([s * 0.09, 0.72, -0.63], [s * 0.2, 0.93, -0.68], 0.085, 0.016, { bone: 'tail2', color: blue, k: 0.03 });
  return m;
}

/** 甲龟 — a boulder that carries itself: a dome of plates with dark between them, a skirt of slabs, a beak, four pillars */
export function shellModel([skin, pale, dark, glowC]) {
  const slate = [0x7391a0, 0x86a5b0, 0x647f90], R = [0.4, 0.34, 0.5], Y = 0.38, m = quadBones({ y: 0.36, wid: 0.3, fz: 0.3, bz: -0.3, neck: [0, 0.36, 0.5], ear: [0.1, 0.5, 0.66], tail: [[0, 0.3, -0.5], [0, 0.26, -0.66]] });
  m.ball([0, Y - 0.04, 0], [0.38, 0.17, 0.48], { bone: 'root', color: pale, k: 0.04 }).ball([0, Y, 0], [R[0] - 0.02, R[1] - 0.02, R[2] - 0.02], { bone: 'root', color: dark, k: 0.02 });
  // plates: one along the top, then a ring, each lying on the dome where it is
  const plate = (a, up, w, l, i) => { const s = cos(up), n = [sin(a) * s, sin(up), cos(a) * s], p = [n[0] * R[0], Y + n[1] * R[1], n[2] * R[2]], g = [n[0] / R[0], n[1] / R[1], n[2] / R[2]]; m.block(p, [w, 0.045, l], { ...hew, bone: 'root', color: slate[i % 3], round: 0.03, rot: lying(g) }); };
  for (const [z, i] of [[0.21, 0], [0, 1], [-0.21, 2]]) m.block([0, Y + R[1] * Math.sqrt(1 - (z / R[2]) ** 2) + 0.012, z], [0.125, 0.05, 0.095], { ...hew, bone: 'root', color: slate[i], round: 0.03, rot: [z * 0.9, 0, 0] });
  for (let i = 0; i < 8; i++) plate((i / 8) * TAU + TAU / 16, 0.62, 0.12, 0.115, i);
  // the skirt
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, x = sin(a) * 0.42, z = cos(a) * 0.52; m.block([x, 0.33, z], [0.1, 0.05, 0.085], { ...hew, bone: 'root', color: i % 2 ? 0x54707c : 0x93b4b0, rot: [0.35 * cos(a), Math.atan2(x, z), -0.35 * sin(a)] }); }
  // a few crystals have grown on the ridge
  for (const [x, z, h, t] of [[0.02, 0.1, 0.13, 0.1], [-0.05, -0.1, 0.17, -0.15], [0.05, -0.28, 0.1, 0.25]]) m.limb([x, Y + 0.34, z], [x + t * 0.5, Y + 0.38 + h, z - 0.05], 0.05, 0.012, { ...lit(glowC, 0.7), bone: 'root' });
  // head: a snapping beak under a brow of bone
  m.limb([0, 0.34, 0.4], [0, 0.38, 0.62], 0.14, 0.13, { bone: 'spine', bone2: 'head', color: skin, k: 0.04 }).ball([0, 0.41, 0.7], [0.17, 0.14, 0.17], { bone: 'head', color: skin, k: 0.04 });
  m.limb([0, 0.42, 0.82], [0, 0.32, 0.94], 0.085, 0.025, { ...hew, bone: 'head', color: 0xf0e2bc }).block([0, 0.3, 0.78], [0.1, 0.035, 0.1], { ...hew, bone: 'head', color: pale });
  m.block([0, 0.54, 0.69], [0.15, 0.035, 0.13], { ...hew, bone: 'head', color: slate[0], rot: [0.2, 0, 0] }).ball([0.14, 0.44, 0.79], [0.024, 0.03, 0.03], { ...lit(glowC), ck: 0.006, bone: 'head', mirror: true });
  // pillars, and a stub behind
  for (const [n, z] of [['F', 0.3], ['B', -0.3]]) { m.limb([0.28, 0.3, z], [0.33, 0.14, z * 1.08], 0.12, 0.1, { bone: `leg${n}L`, color: skin, k: 0.04, mirror: true }).block([0.335, 0.075, z * 1.1 + 0.01], [0.105, 0.075, 0.11], { bone: `foot${n}L`, color: skin, k: 0.03, round: 0.04, mirror: true }); for (const x of [0.28, 0.39]) m.ball([x, 0.04, z * 1.1 + 0.12], [0.035, 0.038, 0.045], { ...hew, bone: `foot${n}L`, color: 0xf0e2bc, mirror: true }); }
  m.limb([0, 0.28, -0.46], [0, 0.25, -0.62], 0.08, 0.055, { bone: 'tail1', color: skin, k: 0.03 }).limb([0, 0.25, -0.62], [0, 0.3, -0.78], 0.055, 0.016, { bone: 'tail2', color: skin, k: 0.03 });
  return m;
}

/** 飞鳐 — a crescent on the wind: wings swept to a point, two horns before the mouth, lamps along the leading edge, a whip with a barb */
export function rayModel([body, pale, dark, glowC]) {
  const m = new N.SDFModel(); m.bone('root', null, [0, 0, 0]).bone('head', 'root', [0, 0.02, 0.3]).bone('wingL1', 'root', [0.2, 0, 0]).bone('wingL2', 'wingL1', [0.72, 0, -0.06]).bone('wingR1', 'root', [-0.2, 0, 0]).bone('wingR2', 'wingR1', [-0.72, 0, -0.06]).bone('tail1', 'root', [0, 0, -0.45]).bone('tail2', 'tail1', [0, 0, -0.95]);
  const L = { mirror: true };
  m.ball([0, 0.01, 0.02], [0.27, 0.13, 0.52], { bone: 'root', color: body, k: 0.08 }).ball([0, -0.07, 0.06], [0.22, 0.09, 0.42], { bone: 'root', color: pale, k: 0.06, ck: 0.02, cw: 3 });
  // the wing: a broad root, a bite out of the trailing edge, a blade beyond it
  m.ball([0.42, 0, 0.0], [0.44, 0.055, 0.4], { ...L, bone: 'wingL1', color: body, k: 0.08 }).ball([0.62, 0, -0.52], [0.36, 0.2, 0.25], { ...L, sub: true, k: 0.04 });
  m.ball([0.94, 0, -0.13], [0.44, 0.045, 0.17], { ...L, bone: 'wingL2', color: body, k: 0.06, rot: [0, 0.42, 0] }).limb([1.18, 0, -0.26], [1.46, 0.03, -0.55], 0.055, 0.014, { ...L, bone: 'wingL2', color: dark, k: 0.05 });
  // its leading edge, and the lamps along it
  const E = [[0.2, 0.02, 0.4], [0.55, 0.02, 0.26], [0.92, 0.02, 0.02], [1.24, 0.02, -0.3]]; for (let i = 0; i < 3; i++) m.limb(E[i], E[i + 1], 0.05 - i * 0.006, 0.044 - i * 0.006, { ...L, bone: i < 2 ? 'wingL1' : 'wingL2', color: dark, k: 0.03, ck: 0.015, cw: 3 });
  for (const [x, z, s, b] of [[0.36, 0.2, 1, 'wingL1'], [0.55, 0.1, 0.85, 'wingL1'], [0.74, -0.03, 0.7, 'wingL1'], [0.92, -0.14, 0.58, 'wingL2']]) m.ball([x, 0.045, z], [0.06 * s, 0.028, 0.042 * s], { ...L, ...lit(glowC, 0.9), bone: b, rot: [0, 0.6, 0] });
  // head: horns curling in before a wide mouth, eyes on the corners
  m.ball([0, 0.02, 0.44], [0.24, 0.11, 0.16], { bone: 'head', color: body, k: 0.06 }).ball([0, -0.035, 0.54], [0.15, 0.05, 0.08], { bone: 'head', color: pale, k: 0.03, ck: 0.015, cw: 4 });
  m.limb([0.19, 0, 0.5], [0.22, -0.01, 0.7], 0.06, 0.042, { ...L, bone: 'head', color: dark, k: 0.04 }).limb([0.22, -0.01, 0.7], [0.14, -0.02, 0.82], 0.042, 0.016, { ...L, bone: 'head', color: dark, k: 0.03 });
  m.ball([0.215, 0.075, 0.47], [0.04, 0.042, 0.055], { ...L, ...lit(glowC), bone: 'head' });
  // a ridge down the back, then the whip
  for (let i = 0; i < 3; i++) m.block([0, 0.15 - i * 0.012, 0.14 - i * 0.2], [0.028, 0.06 - i * 0.008, 0.085], { ...hew, bone: 'root', color: dark, round: 0.02, rot: [0.6, 0, 0] });
  m.limb([0, 0, -0.42], [0, 0, -0.95], 0.085, 0.045, { bone: 'tail1', color: body, k: 0.06 }).limb([0, 0, -0.95], [0, 0.03, -1.5], 0.045, 0.026, { bone: 'tail2', color: dark, k: 0.04 });
  m.ball([0.075, 0.02, -0.52], [0.1, 0.028, 0.09], { ...L, bone: 'tail1', color: dark, k: 0.03, rot: [0, 0.7, 0] }).block([0, 0.04, -1.53], [0.05, 0.03, 0.05], { ...lit(glowC, 0.9), bone: 'tail2', round: 0.012, rot: [0, Math.PI / 4, 0] });
  return m;
}

/** 岩躯 — an outcrop that got up: wider than it is tall, the head sunk before the chest, slabs piled on its back, knuckles on the ground, one fist a boulder. Nothing on it is even */
export function bruteModel([body, pale, dark, glowC]) {
  const m = bipedBones({ hipY: 0.36, hx: 0.2, shY: 0.9, sx: 0.5, ex: 0.72, ey: 0.56, neck: [0, 0.82, 0.24] });
  m.block([0, 0.42, -0.02], [0.25, 0.14, 0.19], { bone: 'root', color: dark, k: 0.06, round: 0.06 });
  m.block([0, 0.76, 0], [0.43, 0.25, 0.27], { bone: 'spine', color: body, k: 0.06, round: 0.09, rot: [0.28, 0, 0] });
  // the pile on its back
  m.block([0.06, 1.07, -0.13], [0.36, 0.13, 0.28], { ...hew, bone: 'spine', color: pale, rot: [0.2, 0.25, 0.1] });
  m.block([-0.17, 1.25, -0.2], [0.2, 0.12, 0.18], { ...hew, bone: 'spine', color: body, rot: [0.1, -0.45, -0.22] });
  m.block([0.2, 1.25, -0.24], [0.1, 0.17, 0.1], { ...hew, bone: 'spine', color: pale, rot: [-0.35, 0.3, -0.3] });
  m.block([0, 0.8, -0.3], [0.24, 0.2, 0.12], { ...hew, bone: 'spine', color: dark, rot: [0.25, 0, 0.12] });
  // where it is cracked it is still hot inside
  for (const [x, y, w, a] of [[-0.12, 0.66, 0.13, 0.5], [0.05, 0.59, 0.1, -0.6], [0.2, 0.64, 0.1, 0.45]]) m.block([x, y, 0.25], [w, 0.026, 0.05], { bone: 'spine', color: glowC, glow: 1, k: 0.01, ck: 0.01, cw: 6, round: 0.015, rot: [0.28, 0, a] });
  for (const [x, y, z, w, a] of [[0.1, 1.205, 0.02, 0.13, 0.7], [0.27, 1.2, -0.02, 0.1, -0.5]]) m.block([x, y, z], [w, 0.03, 0.022], { bone: 'spine', color: glowC, glow: 1, k: 0.01, ck: 0.01, cw: 6, round: 0.015, rot: [0.2, a, 0.1] });   // (and from above: that is where the game looks from)
  // head: a brow over two coals, a jaw that juts
  m.block([0, 0.86, 0.38], [0.16, 0.13, 0.15], { bone: 'head', color: body, k: 0.03, round: 0.04 });
  m.block([0, 0.965, 0.42], [0.2, 0.045, 0.16], { ...hew, bone: 'head', color: dark, rot: [0.16, 0, 0.05] });
  m.block([0, 0.76, 0.45], [0.17, 0.06, 0.13], { ...hew, bone: 'head', color: pale });
  m.ball([0.075, 0.875, 0.53], [0.045, 0.032, 0.03], { bone: 'head', color: glowC, glow: 1, k: 0.01, ck: 0.01, cw: 8, mirror: true });
  // arms: thin where the stones meet, all the weight in the fists
  m.limb([0.46, 0.9, 0], [0.72, 0.56, 0.03], 0.15, 0.12, { bone: 'armL', color: dark, k: 0.05, mirror: true });
  m.limb([0.72, 0.56, 0.03], [0.77, 0.3, 0.1], 0.12, 0.13, { bone: 'handL', color: dark, k: 0.05, mirror: true });
  m.block([0.58, 1.0, 0], [0.24, 0.15, 0.24], { ...hew, bone: 'armL', color: body, rot: [0.1, 0.2, -0.35] });
  m.block([-0.58, 0.98, 0], [0.19, 0.13, 0.2], { ...hew, bone: 'armR', color: pale, rot: [-0.1, -0.3, 0.45] });
  m.block([0.8, 0.26, 0.12], [0.25, 0.25, 0.26], { ...hew, bone: 'handL', color: pale, round: 0.05, rot: [0.1, 0.35, 0.12] });
  m.block([-0.78, 0.23, 0.12], [0.18, 0.2, 0.2], { ...hew, bone: 'handR', color: body, round: 0.05, rot: [-0.1, -0.2, -0.1] });
  m.block([-0.76, 0.5, 0.06], [0.15, 0.1, 0.15], { ...hew, bone: 'handR', color: pale, rot: [0, 0.4, -0.15] });
  // stumps
  m.block([0.2, 0.26, 0], [0.12, 0.13, 0.13], { bone: 'legL', color: body, k: 0.04, round: 0.05, mirror: true });
  m.block([0.21, 0.09, 0.04], [0.15, 0.09, 0.19], { ...hew, bone: 'footL', color: dark, round: 0.04, mirror: true });
  return m;
}

/** 守卫 — a carved colossus: upright and even, narrow at the waist, broad at the shoulders, hung with stone tablets, a pale mask, and over it the branches of the tree it keeps */
export function wardenModel([body, pale, dark, glowC]) {
  const m = bipedBones({ hipY: 0.58, hx: 0.14, shY: 1.12, sx: 0.36, ex: 0.52, ey: 0.8, neck: [0, 1.22, 0] }), gold = 0xe0b050, wood = 0x8a6a48;
  // body: a wedge standing on its point
  m.limb([0, 0.56, 0], [0, 0.82, 0], 0.15, 0.15, { bone: 'root', bone2: 'spine', color: dark, k: 0.05 });
  m.block([0, 0.62, 0], [0.22, 0.045, 0.18], { ...hew, bone: 'root', color: gold });
  m.block([0, 0.86, 0], [0.2, 0.08, 0.15], { bone: 'spine', color: body, k: 0.04 });
  m.block([0, 1.03, 0], [0.32, 0.13, 0.2], { bone: 'spine', color: body, k: 0.04, round: 0.04 });
  m.block([0, 1.0, 0.2], [0.075, 0.075, 0.05], { ...hew, bone: 'spine', color: glowC, glow: 1, cw: 8, round: 0.01, rot: [0, 0, Math.PI / 4] });
  // tablets hung from the belt: one before, one behind, one on each thigh
  m.block([0, 0.38, 0.2], [0.11, 0.25, 0.03], { ...hew, bone: 'root', color: pale, rot: [-0.06, 0, 0] }).block([0, 0.36, 0.232], [0.03, 0.12, 0.02], { ...hew, bone: 'root', color: gold, cw: 8, round: 0.01, rot: [-0.06, 0, 0] });
  m.block([0, 0.37, -0.2], [0.17, 0.27, 0.035], { ...hew, bone: 'root', color: body, rot: [0.1, 0, 0] });
  m.block([0.25, 0.42, 0], [0.035, 0.19, 0.14], { ...hew, bone: 'legL', color: body, rot: [0, 0, 0.16], mirror: true });
  // legs
  m.limb([0.14, 0.56, 0], [0.14, 0.29, 0.02], 0.1, 0.085, { bone: 'legL', color: dark, k: 0.04, mirror: true }).limb([0.14, 0.29, 0.02], [0.14, 0.1, 0], 0.085, 0.08, { bone: 'footL', color: dark, k: 0.04, mirror: true });
  m.block([0.145, 0.08, 0.05], [0.1, 0.08, 0.17], { ...hew, bone: 'footL', color: body, mirror: true });
  // shoulders: two eaves, the upper one wider, both turned up at the ends
  m.block([0.44, 1.1, 0], [0.16, 0.05, 0.18], { ...hew, bone: 'armL', color: body, rot: [0, 0, 0.12], mirror: true });
  m.block([0.5, 1.21, 0], [0.24, 0.045, 0.24], { ...hew, bone: 'armL', color: pale, rot: [0, 0, 0.24], mirror: true });
  m.block([0.725, 1.275, 0], [0.03, 0.055, 0.25], { ...hew, bone: 'armL', color: gold, cw: 6, round: 0.015, rot: [0, 0, 0.24], mirror: true });
  // arms: long, sleeved in slabs from the elbow
  m.limb([0.4, 1.08, 0], [0.52, 0.8, 0.03], 0.085, 0.07, { bone: 'armL', color: dark, k: 0.04, mirror: true });
  m.block([0.55, 0.61, 0.06], [0.085, 0.2, 0.11], { ...hew, bone: 'handL', color: body, rot: [-0.12, 0, 0.1], mirror: true });
  m.block([0.565, 0.46, 0.08], [0.1, 0.03, 0.125], { ...hew, bone: 'handL', color: gold, rot: [-0.12, 0, 0.1], mirror: true });
  m.block([0.575, 0.35, 0.1], [0.075, 0.1, 0.085], { bone: 'handL', color: dark, k: 0.03, mirror: true });
  // head: a mask
  m.limb([0, 1.12, 0], [0, 1.3, 0.02], 0.08, 0.08, { bone: 'head', color: dark, k: 0.03 });
  m.block([0, 1.38, 0.02], [0.12, 0.14, 0.11], { bone: 'head', color: body, k: 0.02, round: 0.04 });
  m.block([0, 1.36, 0.125], [0.095, 0.16, 0.03], { ...hew, bone: 'head', color: pale, cw: 5 });
  m.block([0.045, 1.39, 0.155], [0.036, 0.014, 0.02], { ...hew, k: 0.008, bone: 'head', color: glowC, glow: 1, ck: 0.008, cw: 10, round: 0.01, rot: [0, 0, 0.3], mirror: true });
  // branches: a stem to each side, three tines off it, a bud at the tips
  const stem = [[0.07, 1.48, 0], [0.24, 1.6, -0.04], [0.42, 1.66, -0.05], [0.54, 1.84, 0]]; for (let i = 0; i < 3; i++) m.limb(stem[i], stem[i + 1], 0.05 - i * 0.008, 0.042 - i * 0.008, { bone: 'head', color: wood, k: 0.02, mirror: true });
  for (const [a, b] of [[stem[1], [0.2, 1.84, 0]], [stem[2], [0.36, 1.92, -0.12]], [stem[2], [0.62, 1.64, 0.1]]]) { m.limb(a, b, 0.036, 0.022, { bone: 'head', color: wood, k: 0.02, mirror: true }); }
  for (const c of [stem[3], [0.2, 1.84, 0], [0.36, 1.92, -0.12], [0.62, 1.64, 0.1]]) m.ball(c, [0.036, 0.05, 0.036], { bone: 'head', color: glowC, glow: 0.8, k: 0.015, ck: 0.015, cw: 5, mirror: true });
  return m;
}
