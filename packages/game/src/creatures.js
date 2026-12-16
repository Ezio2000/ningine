// Original creature designs — modelled as blended implicit surfaces, auto-skinned, animated procedurally.
import * as N from 'ningine';
const { THREE } = N;
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, PI = Math.PI;
const E = N.Ease;

// palettes: [body, belly, accent, glow]
const PAL = {
  nib: [0x4c5a66, 0xb9c8b4, 0x2a323c, 0xffa860],
  jelly: [0x9ab0c0, 0xffffff, 0x58687a, 0xffffff],
  fin: [0x2f86b0, 0xdcf4f2, 0x1a4a70, 0x8af6ff],
  ridge: [0x94704c, 0xe6cfa4, 0x4c3a2a, 0xffc24a],
  horn: [0x5c4c82, 0xd2c4e6, 0x2c2446, 0xcfa8ff],
  wing: [0xd0603c, 0xffe6b8, 0x7c2c1c, 0xffc860],
  brute: [0x6a5a72, 0xa89aa8, 0x3a3044, 0xff8a4a],
  hex: [0x6a3a7a, 0xe8c8f0, 0x2a1838, 0xff7ad8],
  fox: [0xd9def2, 0xf2f4ff, 0x8ab8e8, 0x8af0ff],
  warden: [0x4a4468, 0x9a90c0, 0x2a2440, 0xffc24a],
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
  if (p.plates) for (let i = 0; i < 3; i++) m.ball([0, hipY + p.torso * (0.25 + i * 0.36), -p.chestR * (0.75 + i * 0.08)], [p.chestR * (0.55 - i * 0.08), p.chestR * 0.3, p.chestR * 0.4], { bone: 'spine', color: 0x8a8296, k: 0.03, ck: 0.02, cw: 3, rot: [0.5, 0, 0] });
  if (p.core) m.ball([0, hipY + p.torso * 0.62, p.chestR * 0.86], p.chestR * 0.3, { bone: 'spine', color: glowC, glow: 1, k: 0.03, ck: 0.02, cw: 4 });
  // head
  m.ball([0, headY, 0.02], [p.headR, p.headR * 0.92, p.headR * 0.95], { bone: 'head', color: body, k: 0.06 });
  m.ball([0, headY - p.headR * 0.28, p.headR * 0.62], [p.headR * 0.62, p.headR * 0.42, p.headR * 0.5], { bone: 'head', color: belly, k: 0.1, ck: 0.03, cw: 2 });
  m.ball([p.headR * 0.4, headY + p.headR * 0.08, p.headR * 0.8], [p.headR * 0.2, p.headR * 0.27, p.headR * 0.12], { bone: 'head', color: glowC, glow: 1, k: 0.015, ck: 0.012, cw: 6, mirror: true, rot: [0, 0.35, -0.25] });
  if (p.horn === 'ear') m.limb([p.headR * 0.55, headY + p.headR * 0.55, 0], [p.headR * 1.25, headY + p.headR * 1.75, -0.08], p.headR * 0.3, p.headR * 0.06, { bone: 'earL', color: accent, k: 0.06, mirror: true });
  else if (p.horn === 'horn') { m.limb([p.headR * 0.6, headY + p.headR * 0.5, 0.05], [p.headR * 1.35, headY + p.headR * 1.0, 0.1], p.headR * 0.26, p.headR * 0.16, { bone: 'earL', color: 0xe8dcc8, k: 0.04, mirror: true }); m.limb([p.headR * 1.35, headY + p.headR * 1.0, 0.1], [p.headR * 1.2, headY + p.headR * 1.9, 0.3], p.headR * 0.16, p.headR * 0.03, { bone: 'earL', color: 0xfff4e0, k: 0.03, mirror: true }); }
  else if (p.horn === 'hat') { m.limb([0, headY + p.headR * 0.6, 0], [0, headY + p.headR * 2.3, -p.headR * 0.5], p.headR * 0.75, p.headR * 0.05, { bone: 'head', color: accent, k: 0.05 }); m.ball([0, headY + p.headR * 0.55, 0], [p.headR * 1.5, p.headR * 0.14, p.headR * 1.5], { bone: 'head', color: accent, k: 0.05 }); m.ball([0, headY + p.headR * 2.3, -p.headR * 0.5], p.headR * 0.2, { bone: 'head', color: glowC, glow: 1, k: 0.02 }); }
  const wx = sx + p.arm * 0.62, wy = shY - p.arm * 0.95;
  // ── character detail ──
  if (p.scarf) { // knotted scarf with a trailing end
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; m.ball([sin(a) * p.chestR * 0.95, shY + 0.01 + cos(a) * 0.012, cos(a) * p.chestR * 0.9 + 0.01], [p.chestR * 0.5, p.chestR * 0.34, p.chestR * 0.5], { bone: 'spine', color: p.scarf, k: 0.05, ck: 0.02, cw: 4 }); }
    m.limb([p.chestR * 0.5, shY - 0.02, -p.chestR * 0.7], [p.chestR * 0.9, shY - p.torso * 0.55, -p.chestR * 1.5], p.chestR * 0.3, p.chestR * 0.14, { bone: 'spine', color: p.scarf, k: 0.04 });
  }
  if (p.gem) { m.ball([0, hipY + p.torso * 0.5, p.bodyR * 1.02], [p.bodyR * 0.22, p.bodyR * 0.28, p.bodyR * 0.1], { bone: 'spine', color: glowC, glow: 0.8, k: 0.02, ck: 0.012, cw: 5 }); }
  if (p.cheeks) m.ball([p.headR * 0.78, headY - p.headR * 0.2, p.headR * 0.42], [p.headR * 0.3, p.headR * 0.22, p.headR * 0.3], { bone: 'head', color: belly, k: 0.06, mirror: true });
  if (p.brow) m.limb([p.headR * 0.12, headY + p.headR * 0.42, p.headR * 0.86], [p.headR * 0.72, headY + p.headR * 0.5, p.headR * 0.6], p.headR * 0.13, p.headR * 0.09, { bone: 'head', color: accent, k: 0.03, mirror: true });
  if (p.tusks) m.limb([p.headR * 0.42, headY - p.headR * 0.5, p.headR * 0.82], [p.headR * 0.5, headY - p.headR * 0.05, p.headR * 1.12], p.headR * 0.15, p.headR * 0.05, { bone: 'head', color: 0xfff4e0, k: 0.02, mirror: true });
  if (p.pauldron) { // boulders fused to the shoulders, a spine of shards down the back, glowing fissures
    m.ball([sx + p.armR * 0.2, shY + p.armR * 0.55, -0.02], [p.armR * 1.75, p.armR * 1.2, p.armR * 1.6], { bone: 'armL', color: 0x8c8498, k: 0.04, ck: 0.03, cw: 3, mirror: true, rot: [0, 0, -0.4] });
    m.limb([sx + p.armR * 0.5, shY + p.armR * 1.2, 0], [sx + p.armR * 1.2, shY + p.armR * 2.7, -0.04], p.armR * 0.5, p.armR * 0.12, { bone: 'armL', color: 0xb0a8bc, k: 0.03, mirror: true });
    for (let i = 0; i < 4; i++) { const t = i / 3, y0 = hipY + p.torso * (0.18 + t * 0.72), z0 = -p.chestR * (0.7 + t * 0.2); m.limb([0, y0, z0], [0, y0 + p.chestR * 0.5, z0 - p.chestR * (0.75 - t * 0.2)], p.chestR * 0.26, p.chestR * 0.06, { bone: 'spine', color: 0xb0a8bc, k: 0.03 }); }
    for (const [fx, fy, fr] of [[0.55, 0.3, 0.1], [-0.5, 0.42, 0.09], [0.3, 0.85, 0.08], [-0.62, 0.78, 0.07]]) m.ball([fx * p.chestR, hipY + p.torso * fy, p.chestR * (0.78 - Math.abs(fx) * 0.25)], [p.chestR * fr * 2.2, p.chestR * fr, p.chestR * 0.12], { bone: 'spine', color: glowC, glow: 0.9, k: 0.015, ck: 0.01, cw: 6, rot: [0, 0, fx * 1.4] });
    m.ball([wx, wy - p.handR * 0.2, 0.08 + p.handR * 0.7], [p.handR * 0.6, p.handR * 0.5, p.handR * 0.5], { bone: 'handL', color: 0xb0a8bc, k: 0.03, mirror: true });
  }
  if (p.crown) for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 2.2; m.limb([sin(a) * p.headR * 0.7, headY + p.headR * 0.6, -cos(a) * p.headR * 0.1 + 0.02], [sin(a) * p.headR * 1.25, headY + p.headR * (1.9 - Math.abs(a) * 0.35), -0.06], p.headR * 0.2, p.headR * 0.05, { bone: 'head', color: i % 2 ? glowC : 0xf2cc6a, glow: i % 2 ? 0.9 : 0, k: 0.03 }); }
  if (p.staff) { // a crooked staff carrying a wisp
    const hx2 = -(sx + p.arm * 0.62), hy2 = shY - p.arm * 0.95;
    m.limb([hx2 - 0.02, hy2 - p.arm * 0.55, 0.14], [hx2 - 0.04, hy2 + p.arm * 1.15, 0.1], 0.035, 0.03, { bone: 'handR', color: 0x5a4034, k: 0.02 });
    m.limb([hx2 - 0.04, hy2 + p.arm * 1.15, 0.1], [hx2 + 0.1, hy2 + p.arm * 1.42, 0.1], 0.03, 0.028, { bone: 'handR', color: 0x5a4034, k: 0.02 });
    m.ball([hx2 + 0.02, hy2 + p.arm * 1.22, 0.1], 0.085, { bone: 'handR', color: glowC, glow: 1, k: 0.02 });
    m.ball([0, shY + 0.01, 0.01], [p.chestR * 1.25, p.chestR * 0.42, p.chestR * 1.2], { bone: 'spine', color: belly, k: 0.05, ck: 0.02, cw: 4 });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; m.ball([sin(a) * p.bodyR * 0.7, 0.16, cos(a) * p.bodyR * 0.7 - 0.05], [p.bodyR * 0.34, p.bodyR * 0.3, p.bodyR * 0.34], { bone: 'tail1', color: belly, k: 0.05, ck: 0.02, cw: 4 }); }
  }
  if (p.ruff) { // a shaggy collar, and a crest of hair from the brow down the back
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; m.limb([sin(a) * p.chestR * 0.8, shY + 0.02, cos(a) * p.chestR * 0.75], [sin(a) * p.chestR * 1.55, shY - p.chestR * 0.55, cos(a) * p.chestR * 1.45 - 0.02], p.chestR * 0.36, p.chestR * 0.08, { bone: 'spine', color: p.ruff, k: 0.05 }); }
    for (let i = 0; i < 4; i++) { const t = i / 3; m.limb([0, headY + p.headR * (0.85 - t * 0.5), -p.headR * (0.2 + t * 0.6)], [0, headY + p.headR * (1.55 - t * 0.75), -p.headR * (0.75 + t * 0.9)], p.headR * 0.34, p.headR * 0.06, { bone: 'head', color: p.ruff, k: 0.04 }); }
  }
  if (p.kilt) for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.2; m.ball([sin(a) * p.bodyR * 0.95, hipY - p.bodyR * 0.15, cos(a) * p.bodyR * 0.9], [p.bodyR * 0.46, p.bodyR * 0.66, p.bodyR * 0.3], { bone: 'root', color: i % 2 ? p.kilt : accent, k: 0.04, ck: 0.02, cw: 4, rot: [0, a, 0] }); }
  if (p.paint) { m.ball([p.headR * 0.66, headY - p.headR * 0.16, p.headR * 0.64], [p.headR * 0.24, p.headR * 0.07, p.headR * 0.1], { bone: 'head', color: glowC, glow: 0.9, k: 0.012, ck: 0.01, cw: 6, mirror: true, rot: [0, 0.6, 0.45] }); m.ball([0, headY + p.headR * 0.62, p.headR * 0.74], [p.headR * 0.09, p.headR * 0.26, p.headR * 0.08], { bone: 'head', color: glowC, glow: 0.9, k: 0.012, ck: 0.01, cw: 6 }); }
  if (p.club) { // a knotted club with a shard of its element driven through the head
    const cx = -wx - 0.01, cy = wy - p.handR * 0.3, L2 = p.arm * p.club;
    m.limb([cx, cy - L2 * 0.18, 0.02], [cx - 0.02, cy + L2 * 0.6, 0.2], p.handR * 0.36, p.handR * 0.5, { bone: 'handR', color: 0x7a5a3c, k: 0.02 });
    m.limb([cx - 0.02, cy + L2 * 0.6, 0.2], [cx - 0.03, cy + L2, 0.3], p.handR * 0.9, p.handR * 1.1, { bone: 'handR', color: 0x8c6844, k: 0.03 });
    m.limb([cx - p.handR * 0.9, cy + L2 * 0.86, 0.26], [cx + p.handR * 1.6, cy + L2 * 0.9, 0.3], p.handR * 0.3, p.handR * 0.06, { bone: 'handR', color: glowC, glow: 1, k: 0.02 });
    m.ball([cx - 0.03, cy + L2 * 0.6, 0.2], [p.handR * 0.7, p.handR * 0.22, p.handR * 0.7], { bone: 'handR', color: 0xe8dcc8, k: 0.02, ck: 0.012, cw: 5, rot: [0.3, 0, 0] });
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
  if (p.sail) { // 涌鳍蜥: webbed rays down the back, gill frills, a paddle of a tail
    for (let i = 0; i < 6; i++) { const t = i / 5, z0 = L * (0.3 - t * 0.62), hgt = p.bodyR * (0.5 + 1.15 * sin(PI * (0.15 + t * 0.8))); m.limb([0, y + p.bodyR * 0.8, z0], [0, y + p.bodyR * 0.8 + hgt, z0 - p.bodyR * 0.4], p.bodyR * 0.13, p.bodyR * 0.04, { bone: t < 0.45 ? 'spine' : 'root', color: i % 2 ? glowC : accent, glow: i % 2 ? 0.7 : 0, k: 0.02 }); }
    m.ball([0, y + p.bodyR * 1.2, -L * 0.03], [p.bodyR * 0.07, p.bodyR * 0.6, L * 0.36], { bone: 'root', bone2: 'spine', color: belly, k: 0.05 });
    m.ball([p.headR * 0.9, hy + p.headR * 0.05, hz - p.headR * 0.25], [p.headR * 0.1, p.headR * 0.55, p.headR * 0.5], { bone: 'earL', color: glowC, glow: 0.6, k: 0.03, mirror: true, rot: [0, 0.5, 0.3] });
    m.ball([0, y + 0.52, -L * 0.5 - p.tail * 1.02], [p.bodyR * 0.08, p.bodyR * 0.95, p.bodyR * 0.75], { bone: 'tail2', color: glowC, glow: 0.45, k: 0.04 });
    for (const fz of [L * 0.3, -L * 0.32]) m.ball([p.wid, p.legR * 0.5, fz + p.legR * 1.3], [p.legR * 1.5, p.legR * 0.35, p.legR * 1.6], { bone: fz > 0 ? 'footFL' : 'footBL', color: belly, k: 0.03, mirror: true });
  }
  if (p.spikes) { // 钻脊蜥: a crystal ridge from brow to tail, a skull plate, a drill of a beak, digging claws
    for (let i = 0; i < 7; i++) { const t = i / 6, z0 = L * (0.46 - t * 0.9), sz = p.bodyR * (0.34 + 0.5 * sin(PI * t)); m.limb([0, y + p.bodyR * 0.75, z0], [0, y + p.bodyR * 0.75 + sz * 1.5, z0 - sz * 0.5], sz * 0.5, sz * 0.08, { bone: t < 0.45 ? 'spine' : 'root', color: i % 2 ? 0xf2cc6a : glowC, glow: i % 2 ? 0.25 : 0.85, k: 0.02 }); }
    m.ball([0, hy + p.headR * 0.5, hz + p.headR * 0.3], [p.headR * 0.95, p.headR * 0.32, p.headR * 1.0], { bone: 'head', color: accent, k: 0.04, ck: 0.02, cw: 3 });
    m.limb([0, hy - p.headR * 0.1, hz + p.headR * 1.1], [0, hy - p.headR * 0.02, hz + p.headR * 1.85], p.headR * 0.32, p.headR * 0.06, { bone: 'head', color: 0xf2e6c8, k: 0.03 });
    for (const dx of [-0.5, 0, 0.5]) m.limb([p.wid + dx * p.legR * 1.6, p.legR * 0.5, L * 0.3 + p.legR * 1.4], [p.wid + dx * p.legR * 2.2, p.legR * 0.2, L * 0.3 + p.legR * 3.1], p.legR * 0.42, p.legR * 0.08, { bone: 'footFL', color: 0xf2e6c8, k: 0.02, mirror: true });
    for (const [fx, fz] of [[0.95, 0.12], [0.98, -0.14]]) m.ball([p.bodyR * fx, y + p.bodyR * 0.2, L * fz], [p.bodyR * 0.14, p.bodyR * 0.42, p.bodyR * 0.3], { bone: fz > 0 ? 'spine' : 'root', color: 0xa89078, k: 0.03, ck: 0.02, cw: 3, mirror: true });
  }
  if (p.ram) { // 撞角蜥: a ram of a horn, a bony frill studded with light, brow spikes, storm stripes on the flanks
    m.limb([0, hy + p.headR * 0.05, hz + p.headR * 0.85], [0, hy + p.headR * 1.15, hz + p.headR * 2.35], p.headR * 0.44, p.headR * 0.05, { bone: 'head', color: 0xfff4e0, k: 0.04 });
    m.ball([0, hy + p.headR * 0.6, hz - p.headR * 0.8], [p.headR * 1.5, p.headR * 1.3, p.headR * 0.3], { bone: 'head', color: accent, k: 0.05, rot: [-0.5, 0, 0] });
    for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 2.4; m.ball([sin(a) * p.headR * 1.45, hy + p.headR * (0.65 + cos(a) * 1.2), hz - p.headR * (1.15 + cos(a) * 0.5)], p.headR * 0.2, { bone: 'head', color: glowC, glow: 0.9, k: 0.03 }); }
    m.limb([p.headR * 0.6, hy + p.headR * 0.6, hz + 0.02], [p.headR * 1.15, hy + p.headR * 1.55, hz + p.headR * 0.55], p.headR * 0.2, p.headR * 0.04, { bone: 'earL', color: 0xfff4e0, k: 0.03, mirror: true });
    for (let i = 0; i < 3; i++) m.ball([p.bodyR * 0.93, y + p.bodyR * 0.25, L * (0.2 - i * 0.2)], [p.bodyR * 0.1, p.bodyR * 0.5, p.bodyR * 0.09], { bone: i < 1 ? 'spine' : 'root', color: glowC, glow: 0.8, k: 0.015, ck: 0.01, cw: 6, mirror: true, rot: [0.4, 0, 0] });
    m.ball([0, y + p.bodyR * 0.75, L * 0.22], [p.bodyR * 0.85, p.bodyR * 0.5, p.bodyR * 0.8], { bone: 'spine', color: accent, k: 0.06, ck: 0.03, cw: 3 });
  }
  if (p.tail > 0) { const tz = -L * 0.5; m.limb([0, y + 0.08, tz + 0.1], [0, y + 0.22, tz - p.tail * 0.5], p.bodyR * 0.42, p.bodyR * 0.36, { bone: 'tail1', color: body, k: 0.07 }); m.limb([0, y + 0.22, tz - p.tail * 0.5], [0, y + 0.5, tz - p.tail], p.bodyR * 0.4 * p.fluff, p.bodyR * 0.12, { bone: 'tail2', color: p.fluff > 1 ? belly : accent, k: 0.06 }); if (p.fluff <= 1) m.ball([0, y + 0.52, tz - p.tail], p.bodyR * 0.2, { bone: 'tail2', color: glowC, glow: 1, k: 0.03 }); }
  return m;
}

/** 凝团: a heavy drop of element with a curl on top — it has no legs, it hops */
function jellyModel(p) {
  const m = new N.SDFModel(), [body, belly, accent, glowC] = p.pal, r = p.r;
  m.bone('root', null, [0, r * 0.12, 0]).bone('head', 'root', [0, r * 0.95, 0]).bone('tail1', 'head', [0, r * 1.6, -r * 0.04]).bone('tail2', 'tail1', [0, r * 2.0, -r * 0.2]);
  m.limb([0, r * 0.6, 0], [0, r * 1.0, 0], r * 0.98, r * 0.82, { bone: 'root', bone2: 'head', color: body, k: 0.12 });
  m.ball([0, r * 0.3, 0], [r * 1.1, r * 0.34, r * 1.1], { bone: 'root', color: body, k: 0.16 });
  m.ball([0, r * 0.72, r * 0.62], [r * 0.6, r * 0.48, r * 0.4], { bone: 'head', color: belly, k: 0.12, ck: 0.03, cw: 2.5 });
  m.ball([r * 0.36, r * 1.0, r * 0.72], [r * 0.2, r * 0.29, r * 0.17], { bone: 'head', color: 0x06080c, k: 0.01, ck: 0.006, cw: 9, mirror: true, rot: [0, 0.35, -0.12] });
  m.ball([r * 0.43, r * 1.12, r * 0.86], [r * 0.085, r * 0.1, r * 0.06], { bone: 'head', color: 0xffffff, glow: 1, k: 0.006, ck: 0.006, cw: 9, mirror: true });
  m.ball([r * 0.62, r * 0.74, r * 0.62], [r * 0.17, r * 0.1, r * 0.1], { bone: 'head', color: accent, k: 0.02, ck: 0.015, cw: 5, mirror: true });
  for (const [a, yy, rr] of [[2.2, 0.9, 0.13], [3.6, 0.6, 0.1], [4.6, 1.1, 0.09], [1.2, 0.45, 0.08]]) m.ball([sin(a) * r * 0.86, r * yy, cos(a) * r * 0.86], r * rr, { bone: 'root', bone2: 'head', color: glowC, glow: 0.7, k: 0.02, ck: 0.015, cw: 5 });
  m.limb([0, r * 1.5, 0], [0, r * 1.98, -r * 0.14], r * 0.22, r * 0.13, { bone: 'tail1', color: body, k: 0.08 });
  m.limb([0, r * 1.98, -r * 0.14], [0, r * 2.22, -r * 0.46], r * 0.13, r * 0.07, { bone: 'tail2', color: accent, k: 0.05 });
  m.ball([0, r * 2.25, -r * 0.52], r * 0.18, { bone: 'tail2', color: glowC, glow: 1, k: 0.03 });
  return m;
}

/** 绒翼蜥: a small feathered glider — long neck, crested head, wings of down with flight feathers trailing, a fan of a tail */
function wingModel(p) {
  const m = new N.SDFModel(), [body, belly, accent, glowC] = p.pal;
  m.bone('root', null, [0, 0, 0]).bone('head', 'root', [0, 0.12, 0.5]);
  m.bone('wingL1', 'root', [0.2, 0.06, 0.08]).bone('wingL2', 'wingL1', [0.78, 0.06, 0.02]).bone('wingR1', 'root', [-0.2, 0.06, 0.08]).bone('wingR2', 'wingR1', [-0.78, 0.06, 0.02]);
  m.bone('tail1', 'root', [0, 0, -0.42]).bone('tail2', 'tail1', [0, 0.02, -0.85]);
  m.ball([0, 0, 0], [0.27, 0.24, 0.5], { bone: 'root', color: body, k: 0.1 });
  m.ball([0, -0.1, 0.12], [0.25, 0.2, 0.34], { bone: 'root', color: belly, k: 0.1, ck: 0.03, cw: 2.5 });
  for (let i = 0; i < 5; i++) { const a = (i / 4 - 0.5) * 2.2; m.ball([sin(a) * 0.2, -0.06 - cos(a) * 0.06, 0.36], [0.12, 0.1, 0.14], { bone: 'root', color: belly, k: 0.05, ck: 0.02, cw: 4 }); }   // ruff of down
  m.limb([0, 0.04, 0.36], [0, 0.2, 0.66], 0.15, 0.1, { bone: 'root', bone2: 'head', color: body, k: 0.08 });
  m.ball([0, 0.24, 0.74], [0.17, 0.15, 0.19], { bone: 'head', color: body, k: 0.06 });
  m.limb([0, 0.2, 0.86], [0, 0.15, 1.08], 0.1, 0.04, { bone: 'head', color: belly, k: 0.05 });
  m.ball([0.13, 0.28, 0.82], [0.05, 0.065, 0.05], { bone: 'head', color: glowC, glow: 1, k: 0.015, ck: 0.012, cw: 6, mirror: true });
  for (const sx of [-0.09, 0, 0.09]) m.limb([sx, 0.36, 0.66], [sx * 1.6, 0.56 - Math.abs(sx) * 0.8, 0.36], 0.055, 0.012, { bone: 'head', color: sx ? accent : glowC, glow: sx ? 0 : 0.8, k: 0.03 });   // crest
  m.limb([0.2, 0.06, 0.1], [0.78, 0.08, 0.06], 0.08, 0.055, { bone: 'wingL1', color: body, k: 0.06, mirror: true });
  m.limb([0.78, 0.08, 0.06], [1.36, 0.05, -0.1], 0.055, 0.03, { bone: 'wingL2', color: body, k: 0.05, mirror: true });
  m.ball([0.52, 0.05, -0.12], [0.36, 0.045, 0.3], { bone: 'wingL1', color: belly, k: 0.1, mirror: true });
  m.ball([1.04, 0.04, -0.2], [0.34, 0.035, 0.24], { bone: 'wingL2', color: accent, k: 0.1, mirror: true, rot: [0, 0.3, 0] });
  for (let i = 0; i < 5; i++) { const t = i / 4, x0 = 0.34 + t * 1.0; m.limb([x0, 0.04, -0.2 - t * 0.04], [x0 + 0.1 + t * 0.14, 0.03, -0.62 + t * 0.14], 0.07, 0.015, { bone: t < 0.45 ? 'wingL1' : 'wingL2', color: i % 2 ? glowC : accent, glow: i % 2 ? 0.75 : 0, k: 0.03, mirror: true }); }   // flight feathers
  m.limb([0.13, -0.16, -0.05], [0.15, -0.3, -0.26], 0.07, 0.045, { bone: 'root', color: body, k: 0.05, mirror: true });
  m.ball([0.15, -0.33, -0.3], [0.06, 0.04, 0.09], { bone: 'root', color: 0xfff0d0, k: 0.03, mirror: true });
  m.limb([0, 0, -0.38], [0, 0.02, -0.85], 0.12, 0.06, { bone: 'tail1', color: body, k: 0.08 });
  for (const a of [-0.5, 0, 0.5]) m.limb([0, 0.02, -0.82], [sin(a) * 0.36, 0.05, -0.85 - cos(a) * 0.52], 0.07, 0.018, { bone: 'tail2', color: a ? accent : glowC, glow: a ? 0 : 0.8, k: 0.03 });
  return m;
}

// ───────────────────────── clips ─────────────────────────
const bipedClips = (k = 1) => ({
  idle: { base: true, fn(P, t) { const b = sin(t * 2.1); P.squash(b * 0.02); P.set('spine', b * 0.03 + 0.04); P.set('head', -0.03 + sin(t * 0.9) * 0.05, sin(t * 0.6) * 0.3, sin(t * 0.8) * 0.05); P.set('armL', 0.08 * b, 0, -0.1 - b * 0.03); P.set('armR', -0.08 * b, 0, 0.1 + b * 0.03); P.set('tail1', 0, sin(t * 1.4) * 0.35); P.set('tail2', 0.1, sin(t * 1.4 - 0.8) * 0.4); const tw = Math.max(0, sin(t * 0.9 + 1) - 0.92) * 8; P.set('earL', 0, 0, -tw * 0.3); P.set('earR', 0, 0, tw * 0.3); } },
  walk: { base: true, cycle: true, fn(P, ph, c) {
    const a = ph * TAU, s = sin(a), co = cos(a), sp = Math.min(1.4, 0.6 + c.speed * 0.25) * k;
    P.root(0, -0.03 + cos(a * 2) * 0.035, 0); P.squash(cos(a * 2 + 0.6) * 0.025); P.set('root', 0.08 * sp, s * 0.1, s * 0.05);
    P.set('spine', 0.1, -s * 0.22, -s * 0.04); P.set('head', -0.08 + cos(a * 2) * 0.04, s * 0.14, 0);
    P.set('legL', -s * 0.75 * sp); P.set('footL', Math.max(0, co) * 1.0 * sp + 0.08); P.set('legR', s * 0.75 * sp); P.set('footR', Math.max(0, -co) * 1.0 * sp + 0.08);
    P.set('armL', s * 0.7 * sp, 0, -0.18); P.set('handL', -0.3 - Math.max(0, s) * 0.4); P.set('armR', -s * 0.7 * sp, 0, 0.18); P.set('handR', -0.3 - Math.max(0, -s) * 0.4);
    P.set('tail1', 0.1, co * 0.3); P.set('tail2', 0.15 + cos(a * 2) * 0.1, cos(a - 0.9) * 0.4); P.set('earL', cos(a * 2) * 0.12); P.set('earR', cos(a * 2) * 0.12);
  } },
  float: { base: true, fn(P, t) { const b = sin(t * 1.8); P.root(0, 0.25 + b * 0.09, 0); P.set('root', 0.12 + b * 0.03, 0, sin(t * 0.9) * 0.05); P.set('spine', 0.05); P.set('head', -0.1, sin(t * 0.7) * 0.2); P.set('armL', -0.5 + b * 0.1, 0, -0.5); P.set('armR', -0.5 - b * 0.1, 0, 0.5); P.set('handL', -0.5); P.set('handR', -0.5); P.set('tail1', -0.35 + b * 0.1, sin(t * 1.3) * 0.2); } },
  attack: { dur: 0.75, fn(P, u) { const w = E.cubicOut(N.sat(u / 0.42)), st = E.cubicIn(N.sat((u - 0.42) / 0.16)), re = E.quadInOut(N.sat((u - 0.62) / 0.38)), a = w * 1 - st * 2.3 + re * 1.3; // + = raised back, − = slammed forward
    P.set('armL', -1.9 * w + 2.9 * st - re * 1.0, 0, -0.3 * w + 0.3 * re); P.set('armR', -1.9 * w + 2.9 * st - re * 1.0, 0, 0.3 * w - 0.3 * re); P.set('handL', -0.5 * w + 0.5 * st); P.set('handR', -0.5 * w + 0.5 * st);
    P.set('spine', -0.35 * w + 0.9 * st - 0.55 * re); P.set('head', -0.2 * w + 0.4 * st - 0.2 * re); P.root(0, 0.08 * w - 0.2 * st + 0.12 * re, 0.15 * st - 0.15 * re); P.squash(0.06 * w - 0.14 * st + 0.08 * re); void a; } },
  cast: { dur: 1.0, fn(P, u) { const w = sin(PI * N.sat(u)); P.set('armL', -2.4 * w, 0, -0.5 * w); P.set('armR', -2.4 * w, 0, 0.5 * w); P.set('spine', -0.2 * w); P.set('head', -0.3 * w); P.root(0, 0.15 * w, 0); } },
  hit: { dur: 0.42, fn(P, u, c) { const w = sin(PI * Math.pow(u, 0.6)), dx = c.hx ?? 0, dz = c.hz ?? -1; P.set('spine', -dz * 0.55 * w, 0, dx * 0.5 * w); P.set('head', -dz * 0.5 * w, 0, dx * 0.4 * w); P.set('armL', 0.8 * w, 0, -0.7 * w); P.set('armR', 0.8 * w, 0, 0.7 * w); P.squash(-0.12 * w); P.root(dx * 0.1 * w, -0.05 * w, dz * 0.1 * w); } },
  flail: { base: true, fn(P, t) { const a = t * 13; P.set('armL', -2.2 + sin(a) * 0.6, 0, -0.6); P.set('armR', -2.2 + cos(a) * 0.6, 0, 0.6); P.set('legL', sin(a * 0.9) * 0.8); P.set('legR', -sin(a * 0.9) * 0.8); P.set('footL', 0.6); P.set('footR', 0.6); P.set('root', sin(a * 0.3) * 0.3, 0, cos(a * 0.25) * 0.3); P.set('head', -0.3); } },
  die: { dur: 1.0, fn(P, u, c) { const f = E.bounceOut(N.sat(u * 1.15)), g = E.cubicOut(N.sat(u * 2)), dir = c.side ?? 1, hip = c.hip ?? 0.5;
    P.set('root', -1.45 * f, 0, 0.25 * dir * f); P.root(0, -hip * 0.72 * f, -0.3 * f); P.set('spine', 0.35 * g - 0.3 * f); P.set('head', -0.5 * g + 0.25 * f, 0.5 * dir * f);
    P.set('armL', -2.3 * g + 0.5 * f, 0, -0.9 * g); P.set('armR', -2.3 * g + 0.6 * f, 0, 0.9 * g); P.set('legL', -0.9 * g + 0.5 * f); P.set('legR', -0.5 * g + 0.2 * f); P.set('footL', 0.7 * g * (1 - f)); P.set('footR', 0.9 * g * (1 - f * 0.6)); P.set('tail1', 0.6 * f); P.squash(-0.1 * sin(PI * N.sat(u * 2.2))); } },
});
const bipedSprings = [
  { bone: 'spine', freq: 2.4, damp: 0.4, gain: [0.012, 0.012, 0.03], kick: 0.5 }, { bone: 'head', freq: 2.8, damp: 0.35, gain: [0.016, 0.016, 0.06], kick: 0.6 },
  { bone: 'earL', freq: 3.2, damp: 0.22, gain: [0.04, 0.04, 0.1], kick: 1 }, { bone: 'earR', freq: 3.2, damp: 0.22, gain: [0.04, 0.04, 0.1], kick: 1 },
  { bone: 'tail1', freq: 1.8, damp: 0.3, gain: [0.03, 0.03, 0.25], kick: 0.6 }, { bone: 'tail2', freq: 1.6, damp: 0.22, gain: [0.05, 0.05, 0.4], kick: 1 },
];

const quadClips = (gallop) => ({
  idle: { base: true, fn(P, t) { const b = sin(t * 2); P.squash(b * 0.015); P.set('spine', b * 0.02); P.set('head', 0.05 + sin(t * 0.7) * 0.08, sin(t * 0.5) * 0.35, 0); P.set('tail1', -0.2, sin(t * 1.6) * 0.4); P.set('tail2', -0.2, sin(t * 1.6 - 0.9) * 0.5); const tw = Math.max(0, sin(t * 1.1) - 0.9) * 8; P.set('earL', 0, 0, -tw * 0.3); P.set('earR', 0, 0, tw * 0.3); } },
  walk: { base: true, cycle: true, fn(P, ph, c) {
    const a = ph * TAU, g = gallop ? N.sat(c.speed / 3.2) : 0, sw = 0.6 + g * 0.35;
    const leg = (nm, off) => { const s = sin(a + off), co = cos(a + off); P.set('leg' + nm, -s * sw); P.set('foot' + nm, Math.max(0, co) * 0.9 + 0.05); };
    // trot (diagonal pairs) blending toward gallop (front pair / back pair)
    leg('FL', 0); leg('BR', 0 + g * 1.9); leg('FR', PI - g * 2.6); leg('BL', PI - g * 0.7);
    const bob = cos(a * 2) * 0.03 * (1 - g) + sin(a) * 0.09 * g; P.root(0, -0.02 + bob, 0); P.set('root', sin(a + 0.5) * 0.16 * g, sin(a) * 0.06 * (1 - g), sin(a) * 0.04);
    P.set('spine', -sin(a + 0.5) * 0.3 * g, -sin(a) * 0.1 * (1 - g)); P.set('head', 0.08 + cos(a * (gallop ? 1 : 2)) * 0.06, 0, 0);
    P.set('tail1', -0.25 + sin(a) * 0.1, cos(a) * 0.25); P.set('tail2', -0.15, cos(a - 0.9) * 0.35); P.set('earL', -0.2 * g); P.set('earR', -0.2 * g); P.squash(sin(a * (gallop ? 1 : 2)) * 0.025);
  } },
  swim: { base: true, fn(P, t) { const a = t * 6.5, s = sin(a); P.set('root', 0.04, s * 0.2, 0); P.set('spine', -0.06, -s * 0.24); P.set('head', -0.2, s * 0.1); P.set('tail1', -0.1, sin(a - 0.9) * 0.6); P.set('tail2', 0, sin(a - 1.8) * 0.75); for (const n of ['FL', 'FR']) { P.set('leg' + n, 1.05 + sin(a + (n === 'FL' ? 0 : PI)) * 0.25); P.set('foot' + n, 0.3); } for (const n of ['BL', 'BR']) { P.set('leg' + n, 1.0 + sin(a + (n === 'BL' ? PI : 0)) * 0.3); P.set('foot' + n, 0.2); } P.set('earL', 0, 0, -0.3 - s * 0.1); P.set('earR', 0, 0, 0.3 + s * 0.1); } },
  daze: { base: true, fn(P, t) { const a = t * 3.2; P.root(0, -0.05, 0); P.set('root', 0.06, 0, sin(a) * 0.08); P.set('spine', 0.1, sin(a * 0.5) * 0.1); P.set('head', 0.35 + sin(a * 2) * 0.05, sin(a) * 0.45, cos(a) * 0.3); P.set('legFL', -0.3); P.set('legFR', -0.2); P.set('tail1', 0.3, sin(a) * 0.2); P.set('earL', 0, 0, -0.4); P.set('earR', 0, 0, 0.4); } },
  rear: { dur: 0.75, fn(P, u) { const w = E.cubicOut(N.sat(u / 0.45)), st = E.cubicIn(N.sat((u - 0.6) / 0.4)), k = w - st; P.set('root', -0.62 * k); P.root(0, 0.16 * k, -0.12 * k); P.set('spine', -0.25 * k); P.set('head', 0.55 * k + 0.3 * st); P.set('legFL', -0.9 * k + sin(u * 26) * 0.3 * k); P.set('legFR', -0.7 * k - sin(u * 26) * 0.3 * k); P.set('footFL', 0.9 * k); P.set('footFR', 0.9 * k); P.set('tail1', 0.4 * k); P.squash(0.06 * k); } },
  dig: { dur: 0.5, fn(P, u, c) { const w = E.cubicIn(N.sat(u)), hip = c.hip ?? 0.5, s = sin(u * 40); P.set('root', 0.95 * w); P.root(0, -hip * 1.5 * w, 0.25 * w); P.set('head', 0.4 * w); P.set('legFL', -0.5 + s * 0.5); P.set('legFR', -0.5 - s * 0.5); P.set('tail1', -0.5 * w, s * 0.2); } },
  emerge: { dur: 0.55, fn(P, u, c) { const w = 1 - E.backOut(N.sat(u * 1.25)), hip = c.hip ?? 0.5; P.set('root', -0.8 * w); P.root(0, -hip * 1.6 * w, 0); P.set('head', -0.4 * w); P.set('legFL', -0.9 * w); P.set('legFR', -0.9 * w); P.squash(0.12 * sin(PI * N.sat(u))); } },
  sit: { base: true, fn(P, t) { const b = sin(t * 1.8); P.root(0, -0.16, 0); P.set('root', -0.55); P.set('spine', 0.45 + b * 0.02); P.set('head', 0.15 + sin(t * 0.6) * 0.06, sin(t * 0.45) * 0.5); P.set('legBL', 1.0); P.set('legBR', 1.0); P.set('footBL', -1.3); P.set('footBR', -1.3); P.set('legFL', 0.12); P.set('legFR', 0.12); P.set('tail1', 0.5, sin(t * 1.5) * 0.5); P.set('tail2', 0.2, sin(t * 1.5 - 1) * 0.6); P.squash(b * 0.015); const tw = Math.max(0, sin(t * 0.8) - 0.9) * 8; P.set('earL', 0, 0, -tw * 0.4); P.set('earR', 0, 0, tw * 0.4); } },
  attack: { dur: 0.7, fn(P, u) { const w = E.cubicOut(N.sat(u / 0.4)), st = E.cubicIn(N.sat((u - 0.4) / 0.15)), re = E.quadInOut(N.sat((u - 0.6) / 0.4)), k = w - st * 2 + re;
    P.set('root', -0.45 * w + 0.7 * st - 0.25 * re); P.root(0, 0.12 * w - 0.12 * st, -0.15 * w + 0.4 * st - 0.25 * re); P.set('spine', -0.2 * w + 0.5 * st - 0.3 * re); P.set('head', -0.3 * w + 0.8 * st - 0.5 * re);
    P.set('legFL', -1.0 * w + 1.3 * st - 0.3 * re); P.set('legFR', -0.8 * w + 1.1 * st - 0.3 * re); P.set('footFL', 0.8 * w - 0.8 * st); P.set('footFR', 0.8 * w - 0.8 * st); void k; } },
  hit: { dur: 0.4, fn(P, u, c) { const w = sin(PI * Math.pow(u, 0.6)), dx = c.hx ?? 0, dz = c.hz ?? -1; P.set('spine', -dz * 0.3 * w, dx * 0.5 * w, dx * 0.3 * w); P.set('head', -0.5 * w, dx * 0.5 * w, 0); P.root(dx * 0.1 * w, 0.06 * w, dz * 0.12 * w); P.squash(-0.12 * w); P.set('legFL', -0.5 * w); P.set('legFR', -0.5 * w); } },
  flail: { base: true, fn(P, t) { const a = t * 14; for (const [n, o] of [['FL', 0], ['FR', 2], ['BL', 3], ['BR', 5]]) { P.set('leg' + n, sin(a + o) * 0.9); P.set('foot' + n, 0.5); } P.set('root', sin(a * 0.3) * 0.4, 0, cos(a * 0.27) * 0.5); P.set('tail1', 0, sin(a) * 0.5); } },
  die: { dur: 0.95, fn(P, u, c) { const f = E.bounceOut(N.sat(u * 1.15)), g = E.cubicOut(N.sat(u * 2.2)), dir = c.side ?? 1, hip = c.hip ?? 0.5;
    P.set('root', 0, 0, 1.45 * dir * f); P.root(0.2 * dir * f, -hip * 0.55 * f, 0); P.set('spine', 0.2 * g, 0.3 * dir * f); P.set('head', 0.3 * f, 0, 0.3 * dir * f);
    for (const n of ['FL', 'FR', 'BL', 'BR']) { P.set('leg' + n, (n[0] === 'F' ? -0.9 : 0.7) * g * (1 - f * 0.5)); P.set('foot' + n, 0.7 * g); } P.set('tail1', -0.5 * f); P.squash(-0.1 * sin(PI * N.sat(u * 2.2))); } },
});
const quadSprings = [
  { bone: 'head', freq: 2.6, damp: 0.35, gain: [0.014, 0.014, 0.08], kick: 0.6 }, { bone: 'earL', freq: 3.4, damp: 0.2, gain: [0.05, 0.05, 0.1] }, { bone: 'earR', freq: 3.4, damp: 0.2, gain: [0.05, 0.05, 0.1] },
  { bone: 'tail1', freq: 1.7, damp: 0.28, gain: [0.03, 0.04, 0.3], kick: 0.6 }, { bone: 'tail2', freq: 1.5, damp: 0.2, gain: [0.05, 0.06, 0.5] }, { bone: 'spine', freq: 2.4, damp: 0.4, gain: [0.008, 0.01, 0.06], kick: 0.4 },
];
const jellyClips = {
  idle: { base: true, fn(P, t) { const b = sin(t * 2.6); P.squash(b * 0.05); P.set('head', b * 0.03, sin(t * 0.7) * 0.25); P.set('tail1', 0.1 + b * 0.08, 0, sin(t * 1.9) * 0.2); P.set('tail2', 0.3 + b * 0.1, 0, sin(t * 1.9 - 0.8) * 0.3); } },
  // the hop is timed by its owner (ctx.hop 0..1): gather, spring, hang, land
  walk: { base: true, fn(P, t, c) { const h = c.hop ?? (t * 1.4) % 1, H = c.hopH ?? 0.42;
    if (h < 0.25) { const u = h / 0.25; P.squash(-0.26 * sin(PI * u * 0.5)); P.set('head', 0.12 * u); P.set('tail1', 0.5 * u); P.set('tail2', 0.4 * u); }
    else if (h < 0.78) { const u = (h - 0.25) / 0.53, y = sin(PI * u); P.root(0, y * H, 0); P.squash(0.24 * cos(PI * u) + 0.06 * y - 0.02); P.set('root', -0.22 * cos(PI * u)); P.set('head', -0.1 * cos(PI * u)); P.set('tail1', -0.55 * cos(PI * u)); P.set('tail2', -0.6 * cos(PI * u)); }
    else { const u = (h - 0.78) / 0.22; P.squash(-0.3 * sin(PI * Math.sqrt(u))); P.set('head', 0.1 * (1 - u)); P.set('tail1', 0.6 * (1 - u)); P.set('tail2', 0.7 * (1 - u)); } } },
  attack: { dur: 0.6, fn(P, u) { const w = E.cubicOut(N.sat(u / 0.4)), st = E.cubicIn(N.sat((u - 0.4) / 0.15)), re = E.quadInOut(N.sat((u - 0.58) / 0.42)); P.squash(-0.3 * w + 0.5 * st - 0.2 * re); P.root(0, 0.3 * st - 0.3 * re, -0.12 * w + 0.5 * st - 0.38 * re); P.set('root', -0.2 * w + 0.6 * st - 0.4 * re); P.set('tail1', 0.5 * w - 1.0 * st + 0.5 * re); } },
  cast: { dur: 0.8, fn(P, u) { const w = sin(PI * N.sat(u)); P.squash(0.25 * w); P.root(0, 0.1 * w, 0); P.set('tail1', -0.4 * w); } },
  hit: { dur: 0.45, fn(P, u, c) { const w = sin(PI * Math.pow(u, 0.5)) * (1 - u * 0.4), dx = c.hx ?? 0, dz = c.hz ?? -1; P.squash(-0.22 * w * cos(u * 14)); P.set('root', -dz * 0.4 * w, 0, dx * 0.4 * w); P.root(dx * 0.08 * w, 0, dz * 0.08 * w); P.set('tail1', dz * 0.7 * w, 0, -dx * 0.7 * w); } },
  flail: { base: true, fn(P, t) { const a = t * 11; P.squash(sin(a) * 0.16); P.set('root', sin(a * 0.45) * 0.7, a * 0.3, cos(a * 0.4) * 0.7); P.set('tail1', sin(a) * 0.6, 0, cos(a) * 0.6); P.set('tail2', sin(a - 1) * 0.6, 0, cos(a - 1) * 0.6); } },
  die: { dur: 0.7, fn(P, u) { const pop = sin(PI * N.sat(u * 3.2)), f = E.cubicOut(N.sat((u - 0.22) / 0.6)); P.squash(0.3 * pop - 0.74 * f); P.set('tail1', 1.2 * f); P.set('tail2', 0.9 * f); P.set('head', 0.2 * f); } },
};
const jellySprings = [{ bone: 'head', freq: 2.2, damp: 0.25, gain: [0.03, 0.03, 0.05], kick: 0.8 }, { bone: 'tail1', freq: 2.6, damp: 0.18, gain: [0.06, 0.06, 0.1], kick: 1.2 }, { bone: 'tail2', freq: 2.2, damp: 0.14, gain: [0.09, 0.09, 0.15], kick: 1.4 }];
const wingClips = {
  // three beats, then a held glide: it rides the air instead of rowing through it
  walk: { base: true, fn(P, t) { const cyc = (t * 0.62) % 1, beat = cyc < 0.62 ? 1 : 0, env = beat ? 1 : 0.22, a = (beat ? cyc / 0.62 * 3 : 0.25 + (cyc - 0.62) * 0.6) * TAU, s = sin(a), dn = Math.max(0, -cos(a));
    P.root(0, s * 0.09 * env + (beat ? 0 : -0.04), 0); P.set('root', -0.08 + cos(a) * 0.07 * env, 0, sin(t * 0.7) * 0.1);
    P.set('wingL1', 0, 0.12 * dn, (s * 0.7 + 0.1) * env + (beat ? 0 : 0.16)); P.set('wingL2', 0, 0.2 * dn, (sin(a - 1.0) * 0.8) * env + (beat ? 0 : 0.1)); P.set('wingR1', 0, -0.12 * dn, -(s * 0.7 + 0.1) * env - (beat ? 0 : 0.16)); P.set('wingR2', 0, -0.2 * dn, -(sin(a - 1.0) * 0.8) * env - (beat ? 0 : 0.1));
    P.set('head', 0.12 - cos(a) * 0.05 * env, sin(t * 0.9) * 0.2); P.set('tail1', -0.1 + cos(a) * 0.1 * env, sin(t * 1.6) * 0.15); P.set('tail2', cos(a - 0.8) * 0.16 * env, sin(t * 1.6 - 0.8) * 0.2); } },
  idle: { base: true, fn(P, t) { wingClips.walk.fn(P, t * 0.8); } },
  flail: { base: true, fn(P, t) { const a = t * 16; P.set('root', sin(a * 0.4) * 0.9, a * 0.5, cos(a * 0.3) * 0.9); P.set('wingL1', 0, 0, 0.9 + sin(a) * 0.3); P.set('wingR1', 0, 0, -0.9 - sin(a) * 0.3); P.set('wingL2', 0, 0, 0.6); P.set('wingR2', 0, 0, -0.6); P.set('head', 0.4, sin(a * 0.5) * 0.4); } },
  attack: { dur: 0.7, fn(P, u) { const w = sin(PI * u); P.set('root', 0.75 * w); P.set('wingL1', 0, 0, 0.9 * w); P.set('wingR1', 0, 0, -0.9 * w); P.set('wingL2', 0, 0, 0.4 * w); P.set('wingR2', 0, 0, -0.4 * w); P.set('head', -0.5 * w); P.root(0, -0.35 * w, 0.1 * w); } },
  cast: { dur: 0.7, fn(P, u) { wingClips.attack.fn(P, u); } },
  hit: { dur: 0.4, fn(P, u, c) { const w = sin(PI * Math.pow(u, 0.6)); P.set('root', -0.5 * w, 0, (c.hx ?? 0.5) * w); P.set('wingL1', 0, 0, -0.5 * w); P.set('wingR1', 0, 0, 0.5 * w); P.set('head', -0.4 * w); P.squash(-0.1 * w); } },
  die: { dur: 0.7, fn(P, u) { const g = E.cubicOut(N.sat(u * 1.6)), f = sin(PI * N.sat(u * 1.6)); P.set('wingL1', 0, 0, -0.2 * g + 0.5 * f); P.set('wingL2', 0, 0, -0.34 * g + 0.4 * f); P.set('wingR1', 0, 0, 0.2 * g - 0.5 * f); P.set('wingR2', 0, 0, 0.34 * g - 0.4 * f); P.set('root', 0.1 * g, 0, 0.14 * g); P.set('tail1', -0.15 * g, 0.4 * g); P.set('tail2', -0.1 * g, 0.5 * g); P.set('head', 0.5 * g, 0.5 * g); P.squash(-0.12 * g); } },
};
const wingSprings = [{ bone: 'tail1', freq: 1.8, damp: 0.3, gain: [0.03, 0.04, 0.3] }, { bone: 'tail2', freq: 1.5, damp: 0.2, gain: [0.05, 0.06, 0.5] }, { bone: 'head', freq: 2.6, damp: 0.35, gain: [0.02, 0.02, 0.1] }];

// ───────────────────────── registry ─────────────────────────
const SPEC = {
  nib: { model: () => bipedModel({ pal: PAL.nib, leg: 0.3, torso: 0.38, neck: 0.02, headR: 0.29, bodyR: 0.2, chestR: 0.21, shoulder: 0.23, hip: 0.1, arm: 0.46, armR: 0.065, handR: 0.095, legR: 0.08, tail: 0, horn: 'horn', ruff: 0xdccba4, kilt: 0x9a4c3a, paint: true, tusks: true, brow: true, club: 0.95 }), clips: bipedClips(1), springs: bipedSprings.slice(0, 4), cell: 0.034, stride: 1.1, hip: 0.3, outline: 0.016 },
  jelly: { model: () => jellyModel({ pal: PAL.jelly, r: 0.4 }), clips: jellyClips, springs: jellySprings, cell: 0.03, stride: 1, hip: 0.3, outline: 0.016 },
  brute: { model: () => bipedModel({ pal: PAL.brute, leg: 0.42, torso: 0.62, neck: -0.06, headR: 0.24, bodyR: 0.3, chestR: 0.42, shoulder: 0.46, hip: 0.18, arm: 0.86, armR: 0.15, handR: 0.24, legR: 0.13, tail: 0, horn: 'horn', plates: true, core: true, pauldron: true, tusks: true, brow: true, ruff: 0xcdbb98, paint: true }), clips: bipedClips(0.8), springs: bipedSprings.slice(0, 4), cell: 0.044, stride: 1.5, hip: 0.42, outline: 0.02 },
  hex: { model: () => bipedModel({ pal: PAL.hex, leg: 0.5, torso: 0.34, neck: 0.03, headR: 0.25, bodyR: 0.22, chestR: 0.17, shoulder: 0.19, hip: 0.1, arm: 0.44, armR: 0.05, handR: 0.08, legR: 0.07, tail: 0, horn: 'hat', robe: true, staff: true }), clips: bipedClips(1), springs: bipedSprings, cell: 0.036, stride: 1, hip: 0.5, outline: 0.016, baseClip: 'float' },
  fin: { model: () => quadModel({ pal: PAL.fin, leg: 0.24, bodyR: 0.2, len: 1.0, wid: 0.17, neckUp: 0.12, headR: 0.19, snout: 0.5, ear: 0, legR: 0.06, tail: 0.62, fluff: 0.9, sail: true }), clips: quadClips(true), springs: quadSprings, cell: 0.036, stride: 1.7, hip: 0.3, outline: 0.016 },
  ridge: { model: () => quadModel({ pal: PAL.ridge, leg: 0.24, bodyR: 0.3, len: 0.98, wid: 0.28, neckUp: 0.06, headR: 0.22, snout: 0.25, ear: 0, legR: 0.1, tail: 0.4, fluff: 0.8, spikes: true }), clips: quadClips(false), springs: quadSprings, cell: 0.042, stride: 1.2, hip: 0.3, outline: 0.02 },
  horn: { model: () => quadModel({ pal: PAL.horn, leg: 0.34, bodyR: 0.33, len: 1.0, wid: 0.27, neckUp: 0.1, headR: 0.24, snout: 0.3, ear: 0, legR: 0.1, tail: 0.36, fluff: 0.8, ram: true }), clips: quadClips(true), springs: quadSprings, cell: 0.044, stride: 1.5, hip: 0.4, outline: 0.02 },
  fox: { model: () => quadModel({ pal: PAL.fox, leg: 0.3, bodyR: 0.17, len: 0.7, wid: 0.11, neckUp: 0.24, headR: 0.2, snout: 0.3, ear: 0.7, legR: 0.045, tail: 0.6, fluff: 2.0 }), clips: quadClips(true), springs: quadSprings, cell: 0.032, stride: 1.6, hip: 0.34, outline: 0.014, baseClip: 'sit' },
  warden: { model: () => bipedModel({ pal: [0x4a4468, 0x9a90c0, 0x2a2440, 0xffc24a], leg: 0.42, torso: 0.66, neck: -0.05, headR: 0.25, bodyR: 0.31, chestR: 0.45, shoulder: 0.5, hip: 0.19, arm: 0.9, armR: 0.16, handR: 0.26, legR: 0.14, tail: 0, horn: 'horn', plates: true, core: true, pauldron: true, tusks: true, brow: true, crown: true }), clips: bipedClips(0.8), springs: bipedSprings.slice(0, 4), cell: 0.044, stride: 1.5, hip: 0.42, outline: 0.02 },
  wing: { model: () => wingModel({ pal: PAL.wing }), clips: wingClips, springs: wingSprings, cell: 0.034, stride: 1, hip: 0, outline: 0.016 },
};
for (const k in SPEC) SPEC[k].clips.rest = { base: true, fn() {} };   // neutral base so a death pose is not fighting a walk / flail cycle
const cache = new Map();
function getProto(kind) {
  let p = cache.get(kind); if (p) return p; const s = SPEC[kind], model = s.model();
  // three densities in one buffer: close-up, the usual far view, and a coarse one that only casts the shadow
  const geo = N.lodGeometry([1, 1.6, 2.6].map((k) => model.build({ cell: s.cell * k, skinFalloff: s.cell * 1.6 }))); p = { model, geo, spec: s }; cache.set(kind, p); return p;
}
/** which density creatures draw at; the game sets it from the camera distance */
export const creatureLod = { level: 0 };
export function warmCreatures(kinds) { for (const k of kinds) getProto(k); }

/**
 * Instantiate a creature. Returns {group, mesh, anim, mat, spec}. opts: scale, tint (hex mixed into body), glow (emissive colour)
 */
export function makeCreature(atm, kind, opts = {}) {
  const { model, geo, spec } = getProto(kind), sk = model.makeSkeleton();
  const mat = N.toon(atm, { vertexColors: true, outline: spec.outline, dissolve: true, emissive: new THREE.Color(opts.glow ?? PAL[kind]?.[3] ?? 0xffffff).multiplyScalar(0.55), rim: 0.45, rimColor: opts.rim ?? 0xcfe8ff, outlineColor: opts.outlineColor ?? 0x241c38, dissolveColor: opts.glow ?? 0x9af0ff });
  if (opts.tint !== undefined) { mat.uniforms.uTint.value.set(opts.tint); mat.uniforms.uTintAmt.value = opts.tintAmt ?? 0.45; }
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.add(sk.root); mesh.bind(sk.skeleton); mesh.castShadow = true; mesh.receiveShadow = false; mesh.frustumCulled = false;
  N.addOutline(mesh); N.useLod(mesh, () => creatureLod.level, 2);
  const group = new THREE.Group(); group.add(mesh); const sc = opts.scale ?? 1; mesh.scale.setScalar(sc);
  const anim = new N.Animator(sk, spec.clips, spec.springs); anim.play(spec.baseClip || 'idle', 0.01);
  return { group, mesh, anim, mat, spec, scale: sc, bones: sk.byName };
}
