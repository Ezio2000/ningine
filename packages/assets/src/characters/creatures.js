// Original creature designs — modelled as blended implicit surfaces, auto-skinned, animated procedurally.
import * as N from 'ningine';
const { THREE } = N;
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos;
import { bipedClips, bipedSprings, quadClips, quadSprings, rayClips, raySprings } from '../animation/clips.js';

// palettes: [body, belly, accent, glow]
const PAL = {
  nib: [0x5a4a9a, 0xb9a8ee, 0x2f2758, 0x7ef6ff],
  dash: [0x3f5f8f, 0xcfe4f2, 0x1f2f55, 0xffe27a],
  brute: [0x6c6a74, 0xa09ea2, 0x3c3840, 0xff8a4a],
  ray: [0x3a6a9a, 0xe8f4ff, 0x1c2f5a, 0x9affd8],
  shell: [0x4f7a6a, 0xd8e8b8, 0x2a4038, 0xffd86a],
  hex: [0x6a3a7a, 0xe8c8f0, 0x2a1838, 0xff7ad8],
  fox: [0xd9def2, 0xf2f4ff, 0x8ab8e8, 0x8af0ff],
  warden: [0x4a4c78, 0xd9d2e4, 0x2a2848, 0xffc24a],
};

// ───────────────────────── models ─────────────────────────
function bipedModel(p) {
  const m = new N.SDFModel(), [body, belly, accent, glowC] = p.pal;
  const hipY = p.leg, shY = hipY + p.torso, headY = shY + p.headR * 0.85 + p.neck, sx = p.shoulder, hx = p.hip;
  m.bone('root', null, [0, hipY, 0]).bone('spine', 'root', [0, hipY + p.torso * 0.45, 0]).bone('head', 'spine', [0, shY + p.neck * 0.5, 0]);
  m.bone('earL', 'head', [p.headR * 0.6, headY + p.headR * 0.55, 0]).bone('earR', 'head', [-p.headR * 0.6, headY + p.headR * 0.55, 0]);
  m.bone('armL', 'spine', [sx, shY - 0.03, 0]).bone('handL', 'armL', [sx + p.arm * 0.42, shY - p.arm * 0.42, 0.02]);
  m.bone('armR', 'spine', [-sx, shY - 0.03, 0]).bone('handR', 'armR', [-sx - p.arm * 0.42, shY - p.arm * 0.42, 0.02]);
  m.bone('legL', 'root', [hx, hipY, 0]).bone('footL', 'legL', [hx, hipY * 0.48, 0.02]);
  m.bone('legR', 'root', [-hx, hipY, 0]).bone('footR', 'legR', [-hx, hipY * 0.48, 0.02]);
  m.bone('tail1', 'root', [0, hipY + 0.02, -p.bodyR * 0.8]).bone('tail2', 'tail1', [0, hipY + 0.12, -p.bodyR * 0.8 - p.tail * 0.5]);
  // torso
  m.limb([0, hipY, 0], [0, shY - 0.02, 0.01], p.bodyR, p.chestR, { bone: 'root', bone2: 'spine', color: body, k: 0.1 });
  m.ball([0, hipY + p.torso * 0.42, p.bodyR * 0.55], [p.bodyR * 0.7, p.torso * 0.5, p.bodyR * 0.5], { bone: 'spine', color: belly, k: 0.12, ck: 0.03, cw: 2.5 });
  // head
  m.ball([0, headY, 0.02], [p.headR, p.headR * 0.92, p.headR * 0.95], { bone: 'head', color: body, k: 0.06 });
  m.ball([0, headY - p.headR * 0.28, p.headR * 0.62], [p.headR * 0.62, p.headR * 0.42, p.headR * 0.5], { bone: 'head', color: belly, k: 0.1, ck: 0.03, cw: 2 });
  m.ball([p.headR * 0.4, headY + p.headR * 0.08, p.headR * 0.8], [p.headR * 0.2, p.headR * 0.27, p.headR * 0.12], { bone: 'head', color: glowC, glow: 1, k: 0.015, ck: 0.012, cw: 6, mirror: true, rot: [0, 0.35, -0.25] });
  if (p.horn === 'ear') m.limb([p.headR * 0.55, headY + p.headR * 0.55, 0], [p.headR * 1.25, headY + p.headR * 1.75, -0.08], p.headR * 0.3, p.headR * 0.06, { bone: 'earL', color: accent, k: 0.06, mirror: true });
  else if (p.horn === 'hat') { m.limb([0, headY + p.headR * 0.6, 0], [0, headY + p.headR * 2.3, -p.headR * 0.5], p.headR * 0.75, p.headR * 0.05, { bone: 'head', color: accent, k: 0.05 }); m.ball([0, headY + p.headR * 0.55, 0], [p.headR * 1.5, p.headR * 0.14, p.headR * 1.5], { bone: 'head', color: accent, k: 0.05 }); m.ball([0, headY + p.headR * 2.3, -p.headR * 0.5], p.headR * 0.2, { bone: 'head', color: glowC, glow: 1, k: 0.02 }); }
  const wx = sx + p.arm * 0.62, wy = shY - p.arm * 0.95;
  // ── character detail ──
  if (p.scarf) { // knotted scarf with a trailing end
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; m.ball([sin(a) * p.chestR * 0.95, shY + 0.01 + cos(a) * 0.012, cos(a) * p.chestR * 0.9 + 0.01], [p.chestR * 0.5, p.chestR * 0.34, p.chestR * 0.5], { bone: 'spine', color: p.scarf, k: 0.05, ck: 0.02, cw: 4 }); }
    m.limb([p.chestR * 0.5, shY - 0.02, -p.chestR * 0.7], [p.chestR * 0.9, shY - p.torso * 0.55, -p.chestR * 1.5], p.chestR * 0.3, p.chestR * 0.14, { bone: 'spine', color: p.scarf, k: 0.04 });
  }
  if (p.gem) { m.ball([0, hipY + p.torso * 0.5, p.bodyR * 1.02], [p.bodyR * 0.22, p.bodyR * 0.28, p.bodyR * 0.1], { bone: 'spine', color: glowC, glow: 0.8, k: 0.02, ck: 0.012, cw: 5 }); }
  if (p.cheeks) m.ball([p.headR * 0.78, headY - p.headR * 0.2, p.headR * 0.42], [p.headR * 0.3, p.headR * 0.22, p.headR * 0.3], { bone: 'head', color: belly, k: 0.06, mirror: true });
  if (p.staff) { // a crooked staff carrying a wisp
    const hx2 = -(sx + p.arm * 0.62), hy2 = shY - p.arm * 0.95;
    m.limb([hx2 - 0.02, hy2 - p.arm * 0.55, 0.14], [hx2 - 0.04, hy2 + p.arm * 1.15, 0.1], 0.035, 0.03, { bone: 'handR', color: 0x5a4034, k: 0.02 });
    m.limb([hx2 - 0.04, hy2 + p.arm * 1.15, 0.1], [hx2 + 0.1, hy2 + p.arm * 1.42, 0.1], 0.03, 0.028, { bone: 'handR', color: 0x5a4034, k: 0.02 });
    m.ball([hx2 + 0.02, hy2 + p.arm * 1.22, 0.1], 0.085, { bone: 'handR', color: glowC, glow: 1, k: 0.02 });
    m.ball([0, shY + 0.01, 0.01], [p.chestR * 1.25, p.chestR * 0.42, p.chestR * 1.2], { bone: 'spine', color: belly, k: 0.05, ck: 0.02, cw: 4 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.ball([sin(a) * p.bodyR * 0.7, 0.16, cos(a) * p.bodyR * 0.7 - 0.05], [p.bodyR * 0.34, p.bodyR * 0.3, p.bodyR * 0.34], { bone: 'tail1', color: belly, k: 0.05, ck: 0.02, cw: 4 }); }
  }
  // arms
  const ex = sx + p.arm * 0.42, ey = shY - p.arm * 0.42;
  m.limb([sx, shY - 0.03, 0], [ex, ey, 0.01], p.armR, p.armR * 0.9, { bone: 'armL', color: body, k: 0.06, mirror: true });
  m.limb([ex, ey, 0.01], [wx, wy, 0.06], p.armR * 0.9, p.handR * 0.8, { bone: 'handL', color: body, k: 0.05, mirror: true });
  m.ball([wx, wy - p.handR * 0.3, 0.08], p.handR, { bone: 'handL', color: accent, k: 0.05, mirror: true });
  // legs (or robe)
  if (p.robe) m.limb([0, hipY, 0], [0, 0.12, -0.05], p.bodyR * 0.95, p.bodyR * 0.35, { bone: 'root', bone2: 'tail1', color: accent, k: 0.08 });
  else {
    m.limb([hx, hipY, 0], [hx, hipY * 0.48, 0.03], p.legR, p.legR * 0.85, { bone: 'legL', color: body, k: 0.06, mirror: true });
    m.limb([hx, hipY * 0.48, 0.03], [hx, p.legR * 0.8, 0], p.legR * 0.85, p.legR * 0.8, { bone: 'footL', color: body, k: 0.05, mirror: true });
    m.ball([hx, p.legR * 0.55, p.legR * 0.9], [p.legR * 1.0, p.legR * 0.6, p.legR * 1.6], { bone: 'footL', color: accent, k: 0.05, mirror: true });
  }
  // tail
  if (p.tail > 0) { const tz = -p.bodyR * 0.8; m.limb([0, hipY + 0.02, tz + 0.1], [0, hipY + 0.12, tz - p.tail * 0.5], p.bodyR * 0.3, p.bodyR * 0.16, { bone: 'tail1', color: body, k: 0.06 }); m.limb([0, hipY + 0.12, tz - p.tail * 0.5], [0, hipY + 0.42, tz - p.tail], p.bodyR * 0.16, p.bodyR * 0.1, { bone: 'tail2', color: accent, k: 0.04 }); m.ball([0, hipY + 0.46, tz - p.tail - 0.03], p.bodyR * 0.26, { bone: 'tail2', color: glowC, glow: 1, k: 0.03, ck: 0.02, cw: 3 }); }
  return m;
}

/** the biped's bones where these two giants have their joints: hip, shoulder and neck as given; elbow and knee half way */
function giantBones(m, { hipY, hx, shY, sx, ex, ey, neck }) {
  m.bone('root', null, [0, hipY, 0]).bone('spine', 'root', [0, hipY + (shY - hipY) * 0.35, 0]).bone('head', 'spine', neck);
  m.bone('armL', 'spine', [sx, shY, 0]).bone('handL', 'armL', [ex, ey, 0.03]).bone('armR', 'spine', [-sx, shY, 0]).bone('handR', 'armR', [-ex, ey, 0.03]);
  return m.bone('legL', 'root', [hx, hipY, 0]).bone('footL', 'legL', [hx, hipY * 0.5, 0.02]).bone('legR', 'root', [-hx, hipY, 0]).bone('footR', 'legR', [-hx, hipY * 0.5, 0.02]);
}

/** 岩躯 — an outcrop that got up: wider than it is tall, the head sunk before the chest, slabs piled on its back, knuckles on the ground, one fist a boulder. Nothing on it is even */
function bruteModel([body, pale, dark, glowC]) {
  const m = giantBones(new N.SDFModel(), { hipY: 0.36, hx: 0.2, shY: 0.9, sx: 0.5, ex: 0.72, ey: 0.56, neck: [0, 0.82, 0.24] }), hew = { k: 0.025, ck: 0.02, cw: 3 };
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
function wardenModel([body, pale, dark, glowC]) {
  const m = giantBones(new N.SDFModel(), { hipY: 0.58, hx: 0.14, shY: 1.12, sx: 0.36, ex: 0.52, ey: 0.8, neck: [0, 1.22, 0] }), gold = 0xe0b050, wood = 0x8a6a48, hew = { k: 0.02, ck: 0.015, cw: 4 };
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

function quadModel(p) {
  const m = new N.SDFModel(), [body, belly, accent, glowC] = p.pal, y = p.leg + p.bodyR * 0.2, L = p.len;
  m.bone('root', null, [0, y, -L * 0.3]).bone('spine', 'root', [0, y + 0.03, L * 0.25]).bone('head', 'spine', [0, y + p.neckUp * 0.6, L * 0.5 + 0.08]);
  m.bone('earL', 'head', [p.headR * 0.5, y + p.neckUp + p.headR * 0.7, L * 0.5 + 0.12]).bone('earR', 'head', [-p.headR * 0.5, y + p.neckUp + p.headR * 0.7, L * 0.5 + 0.12]);
  m.bone('legFL', 'spine', [p.wid, y - 0.05, L * 0.3]).bone('footFL', 'legFL', [p.wid, p.leg * 0.5, L * 0.3 + 0.03]);
  m.bone('legFR', 'spine', [-p.wid, y - 0.05, L * 0.3]).bone('footFR', 'legFR', [-p.wid, p.leg * 0.5, L * 0.3 + 0.03]);
  m.bone('legBL', 'root', [p.wid, y - 0.05, -L * 0.32]).bone('footBL', 'legBL', [p.wid, p.leg * 0.5, -L * 0.38]);
  m.bone('legBR', 'root', [-p.wid, y - 0.05, -L * 0.32]).bone('footBR', 'legBR', [-p.wid, p.leg * 0.5, -L * 0.38]);
  m.bone('tail1', 'root', [0, y + 0.08, -L * 0.5]).bone('tail2', 'tail1', [0, y + 0.22, -L * 0.5 - p.tail * 0.5]);
  m.limb([0, y, -L * 0.36], [0, y + 0.04, L * 0.34], p.bodyR * 0.92, p.bodyR, { bone: 'root', bone2: 'spine', color: body, k: 0.1 });
  m.ball([0, y - p.bodyR * 0.45, 0], [p.bodyR * 0.7, p.bodyR * 0.55, L * 0.42], { bone: 'root', bone2: 'spine', color: belly, k: 0.1, ck: 0.03, cw: 2.5 });
  if (p.shell) { m.ball([0, y + p.bodyR * 0.45, -0.02], [p.bodyR * 1.25, p.bodyR * 0.95, L * 0.56], { bone: 'root', color: p.shell, k: 0.03, ck: 0.02, cw: 3 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; m.ball([sin(a) * p.bodyR * 0.75, y + p.bodyR * 1.15, cos(a) * L * 0.3], p.bodyR * 0.3, { bone: 'root', color: glowC, glow: 0.8, k: 0.05, ck: 0.02, cw: 3 }); } m.ball([0, y + p.bodyR * 1.3, 0], p.bodyR * 0.36, { bone: 'root', color: glowC, glow: 0.9, k: 0.05, ck: 0.02, cw: 3 }); }
  const hy = y + p.neckUp, hz = L * 0.5 + 0.14;
  m.limb([0, y + 0.05, L * 0.32], [0, hy, hz], p.bodyR * 0.72, p.headR * 0.8, { bone: 'spine', bone2: 'head', color: body, k: 0.08 });
  m.ball([0, hy, hz + 0.02], [p.headR, p.headR * 0.9, p.headR * 1.05], { bone: 'head', color: body, k: 0.06 });
  m.limb([0, hy - p.headR * 0.18, hz + p.headR * 0.6], [0, hy - p.headR * 0.3, hz + p.headR * (1.0 + p.snout)], p.headR * 0.55, p.headR * 0.32, { bone: 'head', color: belly, k: 0.07, ck: 0.03, cw: 2 });
  m.ball([0, hy - p.headR * 0.22, hz + p.headR * (1.3 + p.snout)], p.headR * 0.14, { bone: 'head', color: accent, k: 0.02, ck: 0.015, cw: 5 });
  m.ball([p.headR * 0.52, hy + p.headR * 0.2, hz + p.headR * 0.62], [p.headR * 0.14, p.headR * 0.22, p.headR * 0.14], { bone: 'head', color: glowC, glow: 1, k: 0.015, ck: 0.012, cw: 6, mirror: true, rot: [0, 0.6, -0.3] });
  if (p.ear) m.limb([p.headR * 0.5, hy + p.headR * 0.6, hz - 0.02], [p.headR * 0.95, hy + p.headR * (1.2 + p.ear), hz - 0.2], p.headR * 0.3, p.headR * 0.05, { bone: 'earL', color: accent, k: 0.05, mirror: true });
  for (const [nm, fz, par] of [['F', L * 0.3, 1], ['B', -L * 0.32, -1]]) {
    const kz = fz + (par > 0 ? 0.03 : -0.06);
    m.limb([p.wid, y - 0.05, fz], [p.wid, p.leg * 0.5, kz], p.legR * 1.2, p.legR * 0.9, { bone: 'leg' + nm + 'L', color: body, k: 0.07, mirror: true });
    m.limb([p.wid, p.leg * 0.5, kz], [p.wid, p.legR * 0.8, fz + 0.02], p.legR * 0.9, p.legR * 0.75, { bone: 'foot' + nm + 'L', color: body, k: 0.05, mirror: true });
    m.ball([p.wid, p.legR * 0.6, fz + p.legR * 0.8], [p.legR * 1.0, p.legR * 0.62, p.legR * 1.4], { bone: 'foot' + nm + 'L', color: accent, k: 0.05, mirror: true });
  }
  if (p.mane) { // a crest of tufts from brow to tail, a ruff at the chest
    for (let i = 0; i < 6; i++) { const t = i / 5, z0 = L * (0.42 - t * 0.78), y0 = y + p.bodyR * (0.82 + Math.sin(t * 3.1) * 0.12) + (i === 0 ? p.neckUp * 0.5 : 0); m.limb([0, y0, z0], [0, y0 + p.bodyR * (0.75 - t * 0.3), z0 - p.bodyR * 0.55], p.bodyR * 0.3, p.bodyR * 0.07, { bone: t < 0.45 ? 'spine' : 'root', color: i % 2 ? accent : glowC, glow: i % 2 ? 0 : 0.55, k: 0.03 }); }
    m.ball([0, y - p.bodyR * 0.15, L * 0.4], [p.bodyR * 0.75, p.bodyR * 0.7, p.bodyR * 0.55], { bone: 'spine', color: belly, k: 0.08, ck: 0.03, cw: 3 });
    m.limb([p.headR * 0.7, hy - p.headR * 0.1, hz + p.headR * 0.1], [p.headR * 1.25, hy - p.headR * 0.35, hz - p.headR * 0.3], p.headR * 0.24, p.headR * 0.06, { bone: 'head', color: belly, k: 0.04, mirror: true });
    for (const fz of [L * 0.3, -L * 0.32]) m.ball([p.wid, p.leg * 0.3, fz], [p.legR * 1.25, p.legR * 0.5, p.legR * 1.25], { bone: fz > 0 ? 'footFL' : 'footBL', color: glowC, glow: 0.7, k: 0.02, ck: 0.012, cw: 5, mirror: true });
  }
  if (p.shell) { // crystal spines, a rim of plates, a horned beak
    for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.6, r = p.bodyR * 0.55; m.limb([sin(a) * r, y + p.bodyR * 1.2, cos(a) * L * 0.22], [sin(a) * r * 1.9, y + p.bodyR * 2.0, cos(a) * L * 0.36], p.bodyR * 0.24, p.bodyR * 0.05, { bone: 'root', color: glowC, glow: 0.75, k: 0.02 }); }
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; m.ball([sin(a) * p.bodyR * 1.2, y + p.bodyR * 0.3, cos(a) * L * 0.54 - 0.02], [p.bodyR * 0.34, p.bodyR * 0.2, p.bodyR * 0.34], { bone: 'root', color: 0x93b4b0, k: 0.03, ck: 0.02, cw: 4 }); }
    m.limb([0, hy + p.headR * 0.55, hz + p.headR * 0.4], [0, hy + p.headR * 1.35, hz + p.headR * 0.75], p.headR * 0.26, p.headR * 0.06, { bone: 'head', color: 0xfff4e0, k: 0.03 });
    m.ball([p.headR * 0.8, hy - p.headR * 0.1, hz + p.headR * 0.1], [p.headR * 0.28, p.headR * 0.34, p.headR * 0.4], { bone: 'head', color: belly, k: 0.05, mirror: true });
  }
  if (p.tail > 0) { const tz = -L * 0.5; m.limb([0, y + 0.08, tz + 0.1], [0, y + 0.22, tz - p.tail * 0.5], p.bodyR * 0.42, p.bodyR * 0.36, { bone: 'tail1', color: body, k: 0.07 }); m.limb([0, y + 0.22, tz - p.tail * 0.5], [0, y + 0.5, tz - p.tail], p.bodyR * 0.4 * p.fluff, p.bodyR * 0.12, { bone: 'tail2', color: p.fluff > 1 ? belly : accent, k: 0.06 }); if (p.fluff <= 1) m.ball([0, y + 0.52, tz - p.tail], p.bodyR * 0.2, { bone: 'tail2', color: glowC, glow: 1, k: 0.03 }); }
  return m;
}

function rayModel(p) {
  const m = new N.SDFModel(), [body, belly, accent, glowC] = p.pal;
  m.bone('root', null, [0, 0, 0]).bone('head', 'root', [0, 0.02, 0.35]);
  m.bone('wingL1', 'root', [0.22, 0, 0]).bone('wingL2', 'wingL1', [0.75, 0, -0.05]).bone('wingR1', 'root', [-0.22, 0, 0]).bone('wingR2', 'wingR1', [-0.75, 0, -0.05]);
  m.bone('tail1', 'root', [0, 0, -0.45]).bone('tail2', 'tail1', [0, 0, -0.95]);
  m.ball([0, 0, 0], [0.34, 0.2, 0.55], { bone: 'root', color: body, k: 0.1 });
  m.ball([0, -0.1, 0.05], [0.26, 0.12, 0.45], { bone: 'root', color: belly, k: 0.1, ck: 0.03, cw: 2.5 });
  m.ball([0, 0.03, 0.45], [0.25, 0.17, 0.25], { bone: 'head', color: body, k: 0.1 });
  m.ball([0.17, 0.1, 0.56], [0.07, 0.08, 0.07], { bone: 'head', color: glowC, glow: 1, k: 0.02, ck: 0.012, cw: 6, mirror: true });
  m.limb([0.16, 0.12, 0.5], [0.3, 0.38, 0.38], 0.06, 0.015, { bone: 'head', color: accent, k: 0.04, mirror: true });
  m.ball([0.5, 0, -0.02], [0.42, 0.05, 0.4], { bone: 'wingL1', color: body, k: 0.12, mirror: true });
  m.ball([1.02, 0, -0.12], [0.36, 0.04, 0.27], { bone: 'wingL2', color: accent, k: 0.12, mirror: true, rot: [0, 0.35, 0] });
  m.ball([1.3, 0, -0.22], [0.1, 0.035, 0.1], { bone: 'wingL2', color: glowC, glow: 0.9, k: 0.06, ck: 0.03, cw: 2, mirror: true });
  for (let i = 0; i < 3; i++) m.limb([0, 0.14, 0.18 - i * 0.26], [0, 0.34 - i * 0.05, 0.02 - i * 0.26], 0.085, 0.02, { bone: 'root', color: accent, k: 0.03 });           // dorsal fins
  for (const z of [0.2, -0.02, -0.24]) m.ball([0.34, 0.05, z - 0.06], [0.16, 0.035, 0.05], { bone: 'wingL1', color: glowC, glow: 0.8, k: 0.02, ck: 0.012, cw: 5, mirror: true, rot: [0, 0.3, 0] });   // gill lights
  m.limb([1.28, 0, -0.3], [1.5, 0.02, -0.75], 0.06, 0.02, { bone: 'wingL2', color: accent, k: 0.04, mirror: true });                                    // wing-tip streamers
  m.ball([0, -0.02, 0.62], [0.2, 0.09, 0.12], { bone: 'head', color: belly, k: 0.05, ck: 0.02, cw: 4 });
  m.ball([0, 0.1, -1.2], [0.03, 0.16, 0.2], { bone: 'tail2', color: accent, k: 0.04 });
  m.limb([0, 0, -0.4], [0, 0, -0.95], 0.1, 0.05, { bone: 'tail1', color: body, k: 0.08 }); m.limb([0, 0, -0.95], [0, 0.03, -1.5], 0.05, 0.025, { bone: 'tail2', color: accent, k: 0.05 }); m.ball([0, 0.04, -1.52], [0.05, 0.1, 0.12], { bone: 'tail2', color: glowC, glow: 1, k: 0.04 });
  return m;
}

// ───────────────────────── registry ─────────────────────────
const SPEC = {
  nib: { model: () => bipedModel({ pal: PAL.nib, leg: 0.34, torso: 0.36, neck: 0.04, headR: 0.3, bodyR: 0.2, chestR: 0.19, shoulder: 0.2, hip: 0.1, arm: 0.42, armR: 0.06, handR: 0.09, legR: 0.075, tail: 0.42, horn: 'ear', scarf: 0xe86a5a, gem: true, cheeks: true }), clips: bipedClips(1), springs: bipedSprings, cell: 0.034, stride: 1.1, hip: 0.34, outline: 0.016 },
  brute: { model: () => bruteModel(PAL.brute), clips: bipedClips(0.8), springs: bipedSprings.slice(0, 2), cell: 0.04, stride: 1.5, hip: 0.36, outline: 0.02 },
  hex: { model: () => bipedModel({ pal: PAL.hex, leg: 0.5, torso: 0.34, neck: 0.03, headR: 0.25, bodyR: 0.22, chestR: 0.17, shoulder: 0.19, hip: 0.1, arm: 0.44, armR: 0.05, handR: 0.08, legR: 0.07, tail: 0, horn: 'hat', robe: true, staff: true }), clips: bipedClips(1), springs: bipedSprings, cell: 0.036, stride: 1, hip: 0.5, outline: 0.016, baseClip: 'float' },
  dash: { model: () => quadModel({ pal: PAL.dash, leg: 0.36, bodyR: 0.19, len: 0.78, wid: 0.13, neckUp: 0.22, headR: 0.2, snout: 0.25, ear: 0.5, legR: 0.055, tail: 0.5, fluff: 1.5, mane: true }), clips: quadClips(true), springs: quadSprings, cell: 0.034, stride: 1.9, hip: 0.4, outline: 0.015 },
  shell: { model: () => quadModel({ pal: PAL.shell, leg: 0.26, bodyR: 0.32, len: 0.95, wid: 0.3, neckUp: 0.1, headR: 0.2, snout: 0.1, ear: 0, legR: 0.1, tail: 0.3, fluff: 0.8, shell: 0x6a8a9a }), clips: quadClips(false), springs: quadSprings, cell: 0.045, stride: 1.2, hip: 0.3, outline: 0.02 },
  fox: { model: () => quadModel({ pal: PAL.fox, leg: 0.3, bodyR: 0.17, len: 0.7, wid: 0.11, neckUp: 0.24, headR: 0.2, snout: 0.3, ear: 0.7, legR: 0.045, tail: 0.6, fluff: 2.0 }), clips: quadClips(true), springs: quadSprings, cell: 0.032, stride: 1.6, hip: 0.34, outline: 0.014, baseClip: 'sit' },
  warden: { model: () => wardenModel(PAL.warden), clips: bipedClips(0.8), springs: bipedSprings.slice(0, 2), cell: 0.036, stride: 1.5, hip: 0.58, outline: 0.02 },
  ray: { model: rayModel.bind(null, { pal: PAL.ray }), clips: rayClips, springs: raySprings, cell: 0.036, stride: 1, hip: 0, outline: 0.016 },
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
