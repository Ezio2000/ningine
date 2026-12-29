// Motion — how the creatures move: clips are functions of time or of phase that pose bones (engine: Animator, Pose).
import * as N from 'ningine';
const TAU = Math.PI * 2, { sin, cos, PI, max, min } = Math, E = N.Ease, sat = N.sat;

export function quad({ swing = 0.6, tail = 3 } = {}) {
  const wag = (P, t, a, lag = 0.7) => { for (let i = 1; i <= tail; i++) P.set('tail' + i, sin(t * 1.1 - i * lag) * a * 0.35, sin(t * 1.5 - i * lag) * a, 0); };
  return { clips: {
    idle: { base: true, fn(P, t) { const b = sin(t * 2); P.squash(b * 0.014); P.set('spine', b * 0.02); P.set('head', 0.04 + sin(t * 0.7) * 0.06, sin(t * 0.5) * 0.28, sin(t * 0.9) * 0.05); wag(P, t, 0.16); } },
    walk: { base: true, cycle: true, fn(P, ph, c) { const a = ph * TAU; for (const [n, o] of [['FL', 0], ['BR', 0], ['FR', PI], ['BL', PI]]) { const s = sin(a + o), k = cos(a + o); P.set('leg' + n, -s * swing); P.set('foot' + n, max(0, k) * 0.8); } P.root(0, cos(a * 2) * 0.02, 0); P.set('root', 0, sin(a) * 0.05, sin(a) * 0.04); P.set('spine', 0, -sin(a) * 0.08, 0); P.set('head', cos(a * 2) * 0.05); wag(P, a * 0.7, 0.2); } },
    rest: { base: true, fn() {} },
  }, springs: [] };
}
