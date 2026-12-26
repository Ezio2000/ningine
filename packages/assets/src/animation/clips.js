// Clips — procedural animation clips and spring bones for the library's creature rigs (biped, quadruped, ray). A clip is a function of phase that poses bones.
import * as N from 'ningine';
const TAU = Math.PI * 2, sin = Math.sin, cos = Math.cos, PI = Math.PI;
const E = N.Ease;

export const bipedClips = (k = 1) => ({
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
export const bipedSprings = [
  { bone: 'spine', freq: 2.4, damp: 0.4, gain: [0.012, 0.012, 0.03], kick: 0.5 }, { bone: 'head', freq: 2.8, damp: 0.35, gain: [0.016, 0.016, 0.06], kick: 0.6 },
  { bone: 'earL', freq: 3.2, damp: 0.22, gain: [0.04, 0.04, 0.1], kick: 1 }, { bone: 'earR', freq: 3.2, damp: 0.22, gain: [0.04, 0.04, 0.1], kick: 1 },
  { bone: 'tail1', freq: 1.8, damp: 0.3, gain: [0.03, 0.03, 0.25], kick: 0.6 }, { bone: 'tail2', freq: 1.6, damp: 0.22, gain: [0.05, 0.05, 0.4], kick: 1 },
];

export const quadClips = (gallop) => ({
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
export const quadSprings = [
  { bone: 'head', freq: 2.6, damp: 0.35, gain: [0.014, 0.014, 0.08], kick: 0.6 }, { bone: 'earL', freq: 3.4, damp: 0.2, gain: [0.05, 0.05, 0.1] }, { bone: 'earR', freq: 3.4, damp: 0.2, gain: [0.05, 0.05, 0.1] },
  { bone: 'tail1', freq: 1.7, damp: 0.28, gain: [0.03, 0.04, 0.3], kick: 0.6 }, { bone: 'tail2', freq: 1.5, damp: 0.2, gain: [0.05, 0.06, 0.5] }, { bone: 'spine', freq: 2.4, damp: 0.4, gain: [0.008, 0.01, 0.06], kick: 0.4 },
];
export const rayClips = {
  walk: { base: true, fn(P, t) { const a = t * 4.2, s = sin(a); P.root(0, s * 0.1, 0); P.set('root', -0.05 + cos(a) * 0.06, 0, sin(t * 0.8) * 0.08); P.set('wingL1', 0, 0, s * 0.55); P.set('wingL2', 0, 0, sin(a - 0.9) * 0.7); P.set('wingR1', 0, 0, -s * 0.55); P.set('wingR2', 0, 0, -sin(a - 0.9) * 0.7); P.set('tail1', cos(a) * 0.12, sin(t * 2) * 0.2); P.set('tail2', cos(a - 0.8) * 0.2, sin(t * 2 - 0.8) * 0.3); P.set('head', -cos(a) * 0.05); } },
  idle: { base: true, fn(P, t) { rayClips.walk.fn(P, t * 0.7); } },
  flail: { base: true, fn(P, t) { const a = t * 16; P.set('root', sin(a * 0.4) * 0.9, a * 0.5, cos(a * 0.3) * 0.9); P.set('wingL1', 0, 0, 0.9 + sin(a) * 0.3); P.set('wingR1', 0, 0, -0.9 - sin(a) * 0.3); P.set('wingL2', 0, 0, 0.6); P.set('wingR2', 0, 0, -0.6); } },
  attack: { dur: 0.6, fn(P, u) { const w = sin(PI * u); P.set('root', 0.7 * w); P.set('wingL1', 0, 0, 0.8 * w); P.set('wingR1', 0, 0, -0.8 * w); P.root(0, -0.2 * w, 0.2 * w); } },
  hit: { dur: 0.4, fn(P, u, c) { const w = sin(PI * Math.pow(u, 0.6)); P.set('root', -0.5 * w, 0, (c.hx ?? 0.5) * w); P.set('wingL1', 0, 0, -0.5 * w); P.set('wingR1', 0, 0, 0.5 * w); P.squash(-0.1 * w); } },
  die: { dur: 0.7, fn(P, u) { const g = E.cubicOut(N.sat(u * 1.6)), f = sin(PI * N.sat(u * 1.6)); P.set('wingL1', 0, 0, -0.18 * g + 0.5 * f); P.set('wingL2', 0, 0, -0.3 * g + 0.4 * f); P.set('wingR1', 0, 0, 0.18 * g - 0.5 * f); P.set('wingR2', 0, 0, 0.3 * g - 0.4 * f); P.set('root', 0.1 * g, 0, 0.12 * g); P.set('tail1', -0.15 * g, 0.4 * g); P.set('tail2', -0.1 * g, 0.5 * g); P.set('head', 0.2 * g); P.squash(-0.12 * g); } },
};
export const raySprings = [{ bone: 'tail1', freq: 1.8, damp: 0.3, gain: [0.03, 0.04, 0.3] }, { bone: 'tail2', freq: 1.5, damp: 0.2, gain: [0.05, 0.06, 0.5] }, { bone: 'head', freq: 3, damp: 0.4, gain: [0.01, 0.01, 0.05] }];

/** a bell that swims: it draws itself together and lets go, and what hangs off it follows a moment later */
const strings = (P, a, spread, sway) => { for (let i = 0; i < 6; i++) { const at = (i / 6) * TAU + TAU / 12, w = spread + sin(a - 0.8) * sway, v = spread * 0.6 + sin(a - 1.9) * sway * 1.4; P.set('arm' + i, -cos(at) * w, 0, sin(at) * w); P.set('tip' + i, -cos(at) * v, 0, sin(at) * v); } };
export const bellClips = {
  walk: { base: true, fn(P, t) { const a = t * 3, s = sin(a); P.root(0, s * 0.07, 0); P.squash(s * 0.07); P.set('root', 0.1, 0, sin(t * 0.9) * 0.07); strings(P, a, 0.08, 0.16); } },
  idle: { base: true, fn(P, t) { bellClips.walk.fn(P, t * 0.7); } },
  flail: { base: true, fn(P, t) { const a = t * 13; P.set('root', sin(a * 0.4) * 0.6, a * 0.2, cos(a * 0.3) * 0.6); strings(P, a, 0.5, 0.4); } },
  attack: { dur: 0.6, fn(P, u) { P.set('root', 0.5 * sin(PI * u)); P.squash(-0.15 * sin(PI * u)); } },
  cast: { dur: 0.7, fn(P, u) { const w = sin(PI * N.sat(u)); P.squash(-0.2 * w); P.root(0, 0.1 * w, 0); strings(P, 0, 0.35 * w, 0); } },
  hit: { dur: 0.4, fn(P, u, c) { const w = sin(PI * Math.pow(u, 0.6)); P.set('root', -0.4 * w, 0, (c.hx ?? 0.5) * 0.6 * w); P.squash(-0.16 * w); } },
  die: { dur: 0.7, fn(P, u) { const g = E.cubicOut(N.sat(u * 1.4)); P.squash(-0.45 * g); P.root(0, -0.36 * g, 0); P.set('root', 0.15 * g, 0, 0.2 * g); strings(P, 0, 1.1 * g, 0); } },
};
