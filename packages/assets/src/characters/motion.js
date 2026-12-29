// @ningine/assets/characters/motion — how creatures move. Clips are functions of time or of phase that pose bones (engine: Animator, Pose); a bone a body has not got is passed over, so one
// movement serves every body that can make it. There are two halves to it: how a body stands, walks, hangs in the air and lies down goes with its build (`BUILDS`: on four, on two, on the wing …),
// and what it does goes with the deed (`ACTS`: a sweep of the tail, a charge, a breath …), whoever does it. Every deed is the same length of three parts — it gathers itself, it strikes at the
// middle (u = 0.5), it comes to rest — so that whoever looks on sees it coming.
import * as N from 'ningine';
const TAU = Math.PI * 2, { sin, cos, PI, max, min, abs } = Math, sat = N.sat, ease = (a, b, u) => { const t = sat((u - a) / (b - a)); return t * t * (3 - 2 * t); };
/** gathering: 0 … 1 just before the middle, and gone as it strikes. blow: 0 … 1 as it strikes, held a little, and gone at the end */
const gather = (u) => ease(0, 0.40, u) * (1 - ease(0.43, 0.52, u)), blow = (u) => ease(0.43, 0.53, u) * (1 - ease(0.66, 1, u));
const pair = (P, n, x, y = 0, z = 0) => { P.set(n + 'L', x, y, z); P.set(n + 'R', x, -y, -z); };
const fold = (P, k) => { for (const s of 'LR') { P.set('legF' + s, -0.5 * k); P.set('footF' + s, 0.9 * k); P.set('legB' + s, 0.4 * k); P.set('footB' + s, -0.8 * k); P.set('leg' + s, -0.6 * k); P.set('foot' + s, 1.1 * k); } };
const tail = (P, x, y, lag = 0) => { for (let i = 1; i <= 5; i++) P.set('tail' + i, x, y * (1 + lag * i)); for (const q of 'AB') for (let i = 1; i <= 3; i++) P.set('tail' + q + i, x, y * (1 + lag * i)); };
const wag = (P, t, a, lag = 0.7, up = 0.35) => { for (let i = 1; i <= 5; i++) P.set('tail' + i, sin(t * 1.1 - i * lag) * a * up, sin(t * 1.5 - i * lag) * a); for (const [q, o] of [['A', 0], ['B', 1.7]]) for (let i = 1; i <= 3; i++) P.set('tail' + q + i, sin(t * 1.3 - i * 0.8 + o) * a * 0.8, sin(t - i * 0.8 + o) * a); };
const ears = (P, t, k = 1) => pair(P, 'ear', sin(t * 0.8) * 0.05 * k, 0, max(0, sin(t * 0.63) - 0.86) * 2.4 * k);
const breathe = (P, t, k = 0.014) => { const b = sin(t * 2); P.squash(b * k); P.set('spine', b * 0.02); return b; };
const glance = (P, t) => { const x = sin(t * 0.37) + sin(t * 0.61) * 0.6, y = sin(t * 0.43 + 1); P.face(0, sat(abs(x) - 0.7) * Math.sign(x) * 1.6, y * 0.25); return x; };

/** what every body does, whatever its build */
const COMMON = {
  hurt: { dur: 0.36, fn(P, u) { const k = sin(min(1, u * 1.5) * PI); P.squash(-0.10 * k); P.set('head', -0.34 * k, 0, sin(u * 30) * 0.10 * k); P.set('spine', -0.12 * k); pair(P, 'ear', 0.4 * k); P.root(0, 0, -0.05 * k); P.face(0.55 * k, 0, 0, -0.8 * k); } },
  land: { dur: 0.42, fn(P, u) { const k = sin(min(1, u * 1.25) * PI) * (1 - u); P.squash(-0.34 * k); fold(P, 0.7 * k); P.set('head', 0.2 * k); } },
  grow: { dur: 0.9, fn(P, u) { const k = sin(u * PI); P.squash(0.16 * sin(u * TAU * 1.5) * (1 - u)); P.set('head', -0.35 * k); pair(P, 'arm', -1.2 * k, 0, 0.6 * k); P.face(0.3 * k, 0, 0.3, k); } },
  cheer: { base: true, fn(P, t) { const h = abs(sin(t * 5)), k = sin(t * 2.5); P.root(0, h * 0.16, 0); P.squash((h - 0.5) * 0.10); P.set('head', -0.22 + h * 0.14, k * 0.2); P.set('spine', -0.05); pair(P, 'arm', -1.6 - h * 0.5, 0, 0.5); pair(P, 'wing', 0, 0, 0.5 + sin(t * 10) * 0.5); fold(P, h * 0.35); wag(P, t * 3, 0.32); P.face(0.72 * ease(0.55, 0.9, sin(t * 1.3) * 0.5 + 0.5), 0, 0.2, 1); } },
  held: { base: true, fn(P, t) { const s = sin(t * 7); P.set('root', 0.10 + sin(t * 2.2) * 0.06, 0, sin(t * 2.7) * 0.12); P.set('head', 0.15, sin(t * 1.9) * 0.3, 0); for (const [n, o] of [['legFL', 0], ['legFR', PI], ['legBL', PI], ['legBR', 0], ['legL', 0], ['legR', PI]]) P.set(n, sin(t * 7 + o) * 0.42 - 0.12); for (const n of ['footFL', 'footFR', 'footBL', 'footBR', 'footL', 'footR']) P.set(n, 0.35 + s * 0.12); pair(P, 'arm', -0.5 + s * 0.3, 0, 0.5); pair(P, 'ear', 0.35); tail(P, -0.12, sin(t * 3) * 0.10, 0.1); P.squash(0.05); P.face(0, 0, -0.3, -0.35); } },
  air: { base: true, fn(P, t) { for (const [n, o] of [['legFL', 0], ['legFR', PI], ['legBL', PI], ['legBR', 0], ['legL', 0], ['legR', PI], ['armL', PI], ['armR', 0]]) P.set(n, sin(t * 17 + o) * 0.8 - 0.2, 0, n.startsWith('arm') ? (n.endsWith('L') ? 0.8 : -0.8) : 0); P.set('root', 0.25 + sin(t * 6) * 0.14, 0, sin(t * 7.7) * 0.16); P.set('head', -0.25, sin(t * 9) * 0.2); pair(P, 'ear', 0.6); wag(P, t * 5, 0.35); pair(P, 'wing', 0, 0, 0.6 + sin(t * 24) * 0.7); P.face(0, 0, 0, -0.5); } },
  sleep: { base: true, fn(P, t) { const b = sin(t * 1.3); P.root(0, -0.10, 0); fold(P, 0.75); P.squash(b * 0.022 - 0.05); P.set('head', 0.42 + b * 0.02, 0.12); P.set('spine', 0.08); pair(P, 'ear', 0.25); tail(P, -0.05, 0.22); P.face(1, 0, 0, 0.4); } },
};
/** it is over for this one: it keels over and lies there. y: how high its root is, r: how thick it is */
const down = (y = 0.6, r = 0.3) => ({ base: true, fn(P, t) { P.set('root', 0, 0, 1.35); P.root(0, r - y, 0); P.set('head', 0.12, 0, 0.25); for (const [n, a] of [['legFL', -0.4], ['legFR', -0.1], ['legBL', 0.4], ['legBR', 0.1], ['legL', 0.3], ['legR', -0.2]]) P.set(n, a); pair(P, 'arm', -0.4, 0, 0.3); pair(P, 'ear', 0.4); tail(P, -0.08, 0.1); P.squash(-0.05 + sin(t * 1.6) * 0.008); P.face(1, 0, 0, -0.3); } });

// ── builds ──
const four = ({ swing = 0.6, lift = 0.02, bob = 0.05, high = 0.6, thick = 0.3, look = 1 } = {}) => ({
  idle: { base: true, fn(P, t) { breathe(P, t); const g = glance(P, t); P.set('head', 0.04 + sin(t * 0.7) * 0.05, g * 0.18 * look, sin(t * 0.9) * 0.05); P.set('neck', 0, g * 0.10 * look); ears(P, t); wag(P, t, 0.16); P.set('crest', sin(t * 1.7) * 0.05); } },
  walk: { base: true, cycle: true, fn(P, ph, c) { const a = ph * TAU, run = sat((c.speed - 2.2) / 2.5); for (const [n, o] of [['FL', 0], ['BR', 0.4 * run], ['FR', PI * (1 - run * 0.7)], ['BL', PI * (1 - run * 0.3)]]) { const s = sin(a + o), k = cos(a + o); P.set('leg' + n, -s * swing * (1 + run * 0.35)); P.set('foot' + n, max(0, k) * (0.8 + run * 0.4)); } P.root(0, cos(a * 2) * lift + run * abs(sin(a)) * 0.10, 0); P.set('root', sin(a) * 0.10 * run, sin(a) * 0.05, sin(a) * 0.045); P.set('spine', -sin(a) * 0.12 * run, -sin(a) * 0.08, 0); P.set('head', cos(a * 2) * bob - 0.08 * run, 0); wag(P, a * 0.7, 0.2); pair(P, 'ear', 0.25 * run); } },
  down: down(high, thick),
});
const two = ({ swing = 0.7, waddle = 0.12, high = 0.4, thick = 0.25, arms = 0.5 } = {}) => ({
  idle: { base: true, fn(P, t) { breathe(P, t, 0.018); const g = glance(P, t); P.set('head', sin(t * 0.7) * 0.05, g * 0.2, sin(t * 0.9) * 0.05); pair(P, 'arm', sin(t * 2) * 0.05, 0, 0.05 + sin(t * 2) * 0.03); ears(P, t); wag(P, t, 0.14); P.set('puff', sin(t * 1.1) * 0.04, 0, sin(t * 0.8) * 0.05); P.set('cap', sin(t * 1.2) * 0.02, 0, sin(t * 0.9) * 0.02); } },
  walk: { base: true, cycle: true, fn(P, ph) { const a = ph * TAU, s = sin(a); P.set('legL', -s * swing); P.set('legR', s * swing); P.set('footL', max(0, cos(a)) * 0.6); P.set('footR', max(0, -cos(a)) * 0.6); P.root(0, abs(cos(a)) * 0.04, 0); P.set('root', 0.06, s * 0.10, s * waddle); P.set('head', 0, -s * 0.10, -s * waddle * 0.7); P.set('armL', s * arms, 0, 0.12); P.set('armR', -s * arms, 0, -0.12); wag(P, a * 0.7, 0.2); P.set('puff', -0.08, 0, -s * 0.12); P.set('cap', 0, 0, -s * 0.06); } },
  down: down(high, thick),
});
/** it hangs in the air and gets about by wanting to */
const afloat = ({ bob = 0.07, arms = 0, high = 0.6, thick = 0.4 } = {}) => { const drift = (P, t, k) => { P.root(0, sin(t * 1.6) * bob, 0); P.set('leaf', sin(t * 1.6 + 0.8) * 0.05, 0, sin(t * 1.1) * 0.05); P.set('stem', sin(t * 1.9) * 0.12); for (let i = 0; i < arms; i++) for (const [n, q] of [['arm', 0], ['mid', 1], ['tip', 2]]) P.set(n + i, sin(t * 2.2 - q * 0.9 + i) * 0.13 + 0.10 * k * (q + 1), 0, cos(t * 1.7 - q * 0.9 + i * 1.3) * 0.10); pair(P, 'fin', 0, sin(t * 6) * 0.35, sin(t * 6 + 1) * 0.12); P.set('dorsal', 0, sin(t * 2.4) * 0.12); P.set('tail1', 0, sin(t * (4 + k * 5)) * (0.3 + 0.2 * k)); P.squash(sin(t * 1.6 + 1.2) * 0.02); };
  return { idle: { base: true, fn(P, t) { drift(P, t, 0); const g = glance(P, t); P.set('head', 0, g * 0.16, 0); P.set('root', 0, g * 0.10, sin(t * 0.8) * 0.04); } }, walk: { base: true, fn(P, t) { drift(P, t, 1); P.set('root', 0.16, 0, sin(t * 2) * 0.05); } }, down: { base: true, fn(P, t) { P.set('root', 0.3, 0, 1.9); P.root(0, thick - high - 0.1, 0); drift(P, t * 0.3, 0); P.squash(-0.14); P.face(1, 0, 0, -0.3); } } }; };
/** a long-legged bird */
const wader = () => ({
  idle: { base: true, fn(P, t) { const g = glance(P, t), up = ease(0.2, 0.5, sin(t * 0.4) * 0.5 + 0.5); P.set('neck', sin(t * 0.9) * 0.05 + 0.04, g * 0.10); P.set('neck2', -sin(t * 0.9) * 0.05, g * 0.12); P.set('head', sin(t * 1.3) * 0.05, g * 0.14); P.set('legL', -1.15 * up); P.set('footL', 1.9 * up); pair(P, 'wing', 0, 0, -0.42 + sin(t * 1.4) * 0.05); pair(P, 'tip', 0, 0, -0.30); wag(P, t, 0.10); P.squash(sin(t * 2) * 0.006); } },
  walk: { base: true, cycle: true, fn(P, ph) { const a = ph * TAU, s = sin(a); P.set('legL', -s * 0.5 - max(0, cos(a)) * 0.3); P.set('legR', s * 0.5 - max(0, -cos(a)) * 0.3); P.set('footL', max(0, cos(a)) * 1.0); P.set('footR', max(0, -cos(a)) * 1.0); P.root(0, abs(cos(a)) * 0.03, 0); P.set('neck', cos(a * 2) * 0.10 + 0.05); P.set('neck2', -cos(a * 2) * 0.12); P.set('head', cos(a * 2) * 0.04); pair(P, 'wing', 0, 0, -0.35 + s * 0.05); pair(P, 'tip', 0, 0, -0.25); wag(P, a * 0.7, 0.14); } },
  down: { base: true, fn(P, t) { P.root(0, -0.72, 0); pair(P, 'leg', -1.3); pair(P, 'foot', 2.5); P.set('root', 0.12, 0, 0.18); P.set('neck', 0.75, 0.5); P.set('neck2', 0.5, 0.5); P.set('head', 0.2); pair(P, 'wing', 0, 0, -0.55); pair(P, 'tip', 0, 0, -0.4); tail(P, 0.12, 0.05); P.squash(sin(t * 1.5) * 0.006); P.face(1); } },
});
/** a bird that stays on the wing */
const flier = () => { const flap = (P, t, f, a) => { const w = sin(t * f), l = sin(t * f - 0.9); pair(P, 'wing', 0, 0, 0.10 + w * a); pair(P, 'tip', 0, 0, l * a * 0.8); P.root(0, -w * 0.05, 0); pair(P, 'leg', 0.7); pair(P, 'foot', 0.5); for (let i = 1; i <= 3; i++) P.set('tail' + i, sin(t * f * 0.5 - i * 0.8) * 0.10, sin(t * 1.7 - i * 0.7) * 0.10); };
  return { idle: { base: true, fn(P, t) { flap(P, t, 9, 0.6); const g = glance(P, t); P.set('root', 0.12, 0, 0); P.set('head', -0.05, g * 0.3, sin(t * 0.8) * 0.22); } }, walk: { base: true, fn(P, t) { flap(P, t, 12, 0.7); P.set('root', 0.45, 0, 0); P.set('head', -0.4); } }, down: { base: true, fn(P, t) { P.set('root', 1.35, 0, 0.3); P.root(0, -0.30, 0); pair(P, 'wing', 0, 0, -0.1); pair(P, 'leg', 0.6); P.set('head', -0.4, 0.5); P.face(1); } } }; };
/** many legs: n pairs, stepping in turns. out: they stand out to the sides (else they are stubs) */
const crawler = (n, { out = 0.5, thick = 0.25 } = {}) => ({
  idle: { base: true, fn(P, t) { P.root(0, sin(t * 2) * 0.012, 0); const g = glance(P, t); for (let i = 1; i <= n; i++) pair(P, 'leg' + i, 0, 0, sin(t * 2 + i) * 0.03); pair(P, 'eye', sin(t * 1.1) * 0.12, g * 0.2, sin(t * 0.8) * 0.12); pair(P, 'arm', sin(t * 1.5) * 0.06, sin(t * 0.9) * 0.08, 0); pair(P, 'claw', 0, sin(t * 1.3) * 0.12); P.set('head', sin(t * 0.8) * 0.05, g * 0.16); P.set('lock', sin(t * 2.3) * 0.10, 0, sin(t * 1.7) * 0.10); P.set('yarn', sin(t * 1.2) * 0.03); } },
  walk: { base: true, cycle: true, fn(P, ph) { const a = ph * TAU; for (let i = 1; i <= n; i++) for (const [s, o] of [['L', 0], ['R', PI]]) { const q = a + o + i * PI, sg = s === 'L' ? 1 : -1; P.set('leg' + i + s, 0, sin(q) * 0.42 * sg, max(0, cos(q)) * out * sg); P.set('tip' + i + s, 0, 0, -max(0, cos(q)) * out * 0.7 * sg); } P.root(0, abs(sin(a)) * 0.03, 0); P.set('root', 0, 0, sin(a) * 0.05); P.set('head', cos(a * 2) * 0.05); P.set('yarn', cos(a * 2) * 0.05, sin(a) * 0.08); P.set('lock', cos(a * 2) * 0.16); pair(P, 'claw', 0, sin(a) * 0.12); } },
  down: { base: true, fn(P, t) { P.set('root', 0, 0, PI); P.root(0, thick * 0.45, 0); for (let i = 1; i <= n; i++) { pair(P, 'leg' + i, 0, 0, 0.7 + sin(t * 2 + i) * 0.05); pair(P, 'tip' + i, 0, 0, 0.7); } pair(P, 'claw', 0, -0.6); P.face(1); } },
});
/** it gets about in hops */
const hopper = ({ leg = 1, hop = 0.30, high = 0.36, thick = 0.3 } = {}) => ({
  idle: { base: true, fn(P, t) { breathe(P, t, 0.02); const g = glance(P, t); P.set('head', sin(t * 0.8) * 0.04, g * 0.10, 0); P.set('jaw', max(0, sin(t * 2.4)) * 0.05); P.set('hat', sin(t * 1.2) * 0.04, 0, sin(t * 0.9) * 0.05); pair(P, 'ear', sin(t * 1.1) * 0.08, 0, sin(t * 0.7) * 0.06); P.set('tail1', 0, sin(t * 6) * 0.05); } },
  walk: { base: true, cycle: true, fn(P, ph) { const u = ph - Math.floor(ph), up = sin(sat((u - 0.15) / 0.7) * PI), push = ease(0.02, 0.2, u) * (1 - ease(0.3, 0.75, u)), sink = (1 - ease(0, 0.14, u)) + ease(0.86, 1, u); P.root(0, up * hop - sink * 0.05, 0); P.squash(up * 0.10 - sink * 0.16); P.set('root', -0.28 * push + 0.30 * ease(0.55, 0.85, u) * (1 - ease(0.88, 1, u))); pair(P, 'legB', (1.3 * push - 0.35 * up) * leg); pair(P, 'shin', -1.7 * push * leg); pair(P, 'footB', 0.8 * push * leg); pair(P, 'legF', (-0.9 * up + 0.3 * sink) * leg); P.set('hat', -up * 0.22); pair(P, 'ear', up * 0.4); P.set('head', -0.1 * up); } },
  down: { base: true, fn(P, t) { P.set('root', PI * 0.92, 0, 0.2); P.root(0, thick * 1.3 - high * 0.3, 0); pair(P, 'legB', 0.8, 0, 0.3); pair(P, 'legF', -0.7, 0, 0.4); P.squash(-0.06 + sin(t * 1.6) * 0.01); P.face(1); } },
});
/** it goes on its knuckles */
const ape = () => { const T = two({ high: 0.52, thick: 0.22 }); return { ...T,
  idle: { base: true, fn(P, t) { breathe(P, t, 0.018); const g = glance(P, t); P.set('head', sin(t * 0.7) * 0.05, g * 0.26, sin(t * 1.1) * 0.08); ears(P, t, 1.4); wag(P, t, 0.14); pair(P, 'arm', sin(t * 2) * 0.03); } },
  walk: { base: true, cycle: true, fn(P, ph) { const a = ph * TAU, s = sin(a); P.set('armL', -s * 0.6); P.set('armR', s * 0.6); P.set('handL', max(0, cos(a)) * 0.35); P.set('handR', max(0, -cos(a)) * 0.35); P.set('legL', s * 0.55); P.set('legR', -s * 0.55); P.set('footL', max(0, -cos(a)) * 0.7); P.set('footR', max(0, cos(a)) * 0.7); P.root(0, abs(sin(a)) * 0.05, 0); P.set('root', cos(a * 2) * 0.05, s * 0.08, 0); P.set('head', -cos(a * 2) * 0.05); wag(P, a * 0.6, 0.16); } } }; };
/** a hill that walks */
const giant = () => ({
  idle: { base: true, fn(P, t) { const b = sin(t * 0.9); P.squash(b * 0.010); P.set('spine', b * 0.02); P.set('head', b * 0.05, sin(t * 0.33) * 0.35); P.set('tree', sin(t * 0.8) * 0.02, 0, sin(t * 0.6) * 0.03); pair(P, 'arm', b * 0.02); } },
  walk: { base: true, cycle: true, fn(P, ph) { const a = ph * TAU, s = sin(a); P.set('armL', -s * 0.42); P.set('armR', s * 0.42); P.set('fistL', -max(0, cos(a)) * 0.35); P.set('fistR', -max(0, -cos(a)) * 0.35); P.set('legL', s * 0.42); P.set('legR', -s * 0.42); P.set('footL', max(0, -cos(a)) * 0.6); P.set('footR', max(0, cos(a)) * 0.6); P.root(0, -abs(s) * 0.05, 0); P.set('root', 0, s * 0.06, -s * 0.05); P.set('head', 0, -s * 0.12); P.set('tree', cos(a * 2) * 0.05, 0, s * 0.06); } },
  down: { base: true, fn(P, t) { P.root(0, -0.62, 0.1); P.set('root', 0.22, 0, 0.06); pair(P, 'leg', -0.9); pair(P, 'foot', 1.5); pair(P, 'arm', -0.7, 0, 0.5); pair(P, 'fist', -0.6); P.set('head', 0.6); P.set('tree', 0.2, 0, 0.15); P.squash(-0.06); } },
});
/** a dragon: its body follows a wave that runs down it. gather: how tightly it is wound */
const serpent = () => { const B = ['b3', 'b4', 'b5', 'b6', 'b7', 'b8', 'b9', 'b10', 'b11', 'b12', 'b13'], swim = (P, t, k, f) => {
    B.forEach((n, i) => P.set(n, sin(t * f - i * 0.62) * 0.24 * k, sin(t * f * 0.7 - i * 0.55 + 1) * 0.56 * k + 0.12 * k, 0)); P.set('neck2', -0.30 + sin(t * f + 0.9) * 0.10, sin(t * f * 0.7 + 1.5) * 0.22); P.set('neck1', -0.22 + sin(t * f + 1.5) * 0.08, sin(t * f * 0.7 + 2.1) * 0.20); P.set('head', 0.55 - sin(t * f + 1.7) * 0.10, sin(t * 0.5) * 0.2);
    for (const [n, o] of [['F', 0], ['B', 1.4]]) { pair(P, 'leg' + n, 0.5 + sin(t * f + o) * 0.25); pair(P, 'foot' + n, -0.3 + sin(t * f + o + 0.7) * 0.2); pair(P, 'claw' + n, 0.4 + sin(t * f + o + 1.2) * 0.25); } for (let i = 1; i <= 3; i++) pair(P, 'beard' + i, sin(t * 1.7 - i * 0.8) * 0.2, sin(t * 1.3 - i * 0.8) * 0.2, 0); pair(P, 'ear', sin(t * 1.4) * 0.10, 0, sin(t * 1.1) * 0.08); P.set('mane1', sin(t * 1.9) * 0.12); P.set('mane2', sin(t * 1.9 - 0.8) * 0.18); P.root(0, sin(t * f * 0.8) * 0.12, 0); };
  return { idle: { base: true, fn(P, t) { swim(P, t, 1, 1.1); glance(P, t); } }, walk: { base: true, fn(P, t) { swim(P, t, 0.72, 1.9); } }, down: { base: true, fn(P, t) { B.forEach((n, i) => P.set(n, 0.02, 0.36 + i * 0.01, 0)); P.set('head', 0.2, 0.3); P.root(0, 0, 0); P.face(1); } } }; };

export const BUILDS = { four, two, afloat, wader, flier, crawler, hopper, ape, giant, serpent };

// ── deeds ──
const act = (fn, dur = 1) => ({ dur, fn }), shake = (u, f = 46) => sin(u * f);
export const ACTS = {
  /** round it comes, tail first */
  sweep: act((P, u) => { const g = gather(u), r = ease(0.42, 0.72, u), k = blow(u); P.set('root', 0.05 * g, -0.7 * g + (r < 1 ? r * TAU - 0.7 * (1 - r) * (r > 0 ? 1 : 0) : 0), 0); P.root(0, -0.04 * g, 0); fold(P, 0.35 * g); tail(P, 0.05 + 0.22 * g, -0.22 * g - 0.42 * k, 0.05); P.set('head', 0, 0.4 * g - 0.3 * k); P.face(0, 0, 0, -0.6 * (g + k)); }),
  /** it paws the ground with its head down, and is off */
  charge: act((P, u) => { const g = gather(u), k = blow(u), paw = sin(u * 40) * g; P.set('head', 0.55 * g + 0.40 * k); P.set('neck', 0.25 * g + 0.2 * k); P.set('spine', 0.14 * g); P.set('legFL', -0.5 * max(0, paw)); P.set('footFL', 0.7 * max(0, paw)); P.root(0, -0.05 * g, -0.12 * g + 0.10 * k); pair(P, 'ear', 0.5 * (g + k)); tail(P, 0.2 * g, 0); P.face(0, 0, 0, -1 * (g + k)); }),
  /** in, and out: a bubble, a cold breath, a gust, a mouthful given back */
  breath: act((P, u) => { const g = gather(u), k = blow(u); P.size('spine', 0.13 * g - 0.04 * k); P.set('head', -0.50 * g + 0.16 * k); P.set('neck', -0.20 * g + 0.12 * k); P.set('jaw', 0.15 * g + 0.45 * k); P.size('mouth', -0.3 * g + 0.6 * k); P.root(0, 0.02 * g, -0.10 * g + 0.05 * k); P.squash(0.07 * g - 0.05 * k); pair(P, 'arm', 0.5 * g - 0.5 * k, 0, 0.5 * g); pair(P, 'fin', 0, -0.6 * k); tail(P, 0.12 * g - 0.08 * k, 0); P.set('puff', -0.2 * g + 0.25 * k); P.face(0.5 * g, 0, 0, 0.2 * g - 0.3 * k); }),
  /** it draws itself together, trembling, and lets go of everything at once */
  pulse: act((P, u) => { const g = gather(u), k = blow(u); P.squash(-0.16 * g + 0.20 * k); fold(P, 0.5 * g); P.root(shake(u, 90) * 0.02 * g, -0.06 * g + 0.10 * k, 0); P.set('head', 0.35 * g - 0.35 * k); P.size('spine', 0.05 * g + 0.10 * k); tail(P, 0.15 * k, 0); P.face(0.9 * g, 0, 0, -0.4 * g + 0.6 * k); }),
  /** a rain it lets fall of itself: it spreads, and shakes it out */
  shower: act((P, u) => { const g = gather(u), k = blow(u); P.set('leaf', -0.12 * g + 0.08 * k + shake(u, 50) * 0.05 * k, u * 0, shake(u, 60) * 0.05 * k); P.size('leaf', -0.10 * g + 0.16 * k); P.root(0, -0.06 * g + 0.12 * k, 0); P.set('stem', 0.4 * g - 0.3 * k); for (let i = 0; i < 6; i++) { P.set('arm' + i, 0.2 * g, 0, 0); P.set('tip' + i, 0.4 * k); } P.squash(-0.06 * g + 0.08 * k); P.face(0.8 * g, 0, 0.2, 0.7 * k); }),
  /** low, and then it is somewhere else */
  dart: act((P, u) => { const g = gather(u), k = blow(u); P.root(0, -0.12 * g, -0.12 * g); fold(P, 0.8 * g); P.set('root', 0.10 * g - 0.10 * k); P.set('head', -0.12 * g - 0.10 * k); P.set('spine', -0.05 * g); pair(P, 'legF', -1.0 * k); pair(P, 'legB', 1.0 * k); pair(P, 'ear', 0.7 * (g + k)); tail(P, 0.10 * g, 0.12 * shake(u) * g); P.face(0, 0, 0, -0.9); }),
  /** onto its belly, and away */
  slide: act((P, u) => { const g = ease(0, 0.40, u) * (1 - ease(0.40, 0.48, u)), k = ease(0.40, 0.52, u) * (1 - ease(0.84, 1, u)); P.set('root', -0.25 * g + 1.38 * k); P.root(0, 0.06 * g - 0.10 * k, 0); P.set('head', 0.2 * g - 1.05 * k); pair(P, 'arm', -1.6 * g + 0.4 * k, 0, 0.3 * g + 0.9 * k); pair(P, 'leg', 0.4 * k); pair(P, 'foot', 0.7 * k); P.face(0.5 * k, 0, 0, 1 * k); }),
  /** wings out, and round and round */
  whirl: act((P, u) => { const g = gather(u), r = ease(0.30, 0.86, u), k = ease(0.30, 0.45, u) * (1 - ease(0.8, 1, u)); P.set('root', -0.12 * g, (r < 1 ? r : 0) * TAU * 3, 0); pair(P, 'wing', 0, 0, -0.3 * g + 0.75 * k); pair(P, 'tip', 0, 0, 0.35 * k); P.set('legL', -1.2 * k); P.set('footL', 1.9 * k); P.set('neck', -0.25 * k); P.set('head', 0.3 * k); tail(P, 0.35 * k, 0.25 * k); P.root(0, 0.08 * k, 0); P.face(0.8 * k); }),
  /** up on its hind legs, and down with all its weight */
  stomp: act((P, u) => { const g = gather(u), k = blow(u); P.set('root', -0.55 * g + 0.10 * k); P.root(0, 0.12 * g - 0.07 * k, -0.06 * g); pair(P, 'legF', -0.9 * g + 0.15 * k); pair(P, 'footF', 0.7 * g); pair(P, 'legB', 0.5 * g); P.set('head', 0.25 * g + 0.25 * k); P.squash(0.06 * g - 0.16 * k); tail(P, -0.3 * g + 0.2 * k, 0); P.set('jaw', 0.35 * k); P.face(0, 0, 0, -0.8 * (g + k)); }),
  /** something is taken up, swung back, and thrown */
  toss: act((P, u) => { const g = gather(u), k = blow(u); P.set('spine', -0.38 * g + 0.40 * k, 0.35 * g - 0.3 * k); P.set('armR', -2.7 * g - 0.9 * k, 0, -0.35 * g); P.set('handR', -0.7 * g + 0.1 * k); P.set('armL', -0.3 * g + 0.4 * k); P.set('root', -0.22 * g + 0.18 * k); pair(P, 'legF', -0.6 * g + 0.2 * k); P.set('head', -0.25 * g + 0.25 * k); P.root(0, 0.05 * g, -0.08 * g + 0.10 * k); tail(P, -0.15 * g + 0.15 * k, 0); P.squash(0.08 * g - 0.08 * k); P.face(0, 0, 0, -0.5 * g + 0.6 * k); }),
  /** it ducks under its cap, and pops */
  spray: act((P, u) => { const g = gather(u), k = blow(u); P.squash(-0.26 * g + 0.26 * k); P.set('cap', 0.10 * g - 0.14 * k); P.size('cap', -0.06 * g + 0.16 * k); P.set('head', 0.15 * g - 0.1 * k); pair(P, 'arm', -0.4 * g + 0.5 * k, 0, 0.6 * k); P.root(shake(u, 80) * 0.015 * g, 0, 0); P.face(1 * g, 0, 0, -0.5 * g + 0.4 * k); }),
  /** it drinks in whatever is about it until it is twice the fish, and gives it back */
  gulp: act((P, u) => { const g = ease(0, 0.44, u) * (1 - ease(0.47, 0.60, u)), k = blow(u); P.size('spine', 0.34 * g - 0.10 * k); P.size('mouth', 0.5 * g + 0.7 * k); P.set('root', -0.18 * g + 0.14 * k); P.root(0, 0.05 * g, 0.05 * g - 0.12 * k); pair(P, 'fin', 0, 0.7 * g - 0.5 * k); P.set('tail1', 0, shake(u, 60) * 0.4 * k); P.face(0, 0, 0.1 * g, -0.4 * k); }),
  /** a tongue goes out */
  lash: act((P, u) => { const g = gather(u), k = blow(u); P.root(0, -0.05 * g, -0.14 * g + 0.12 * k); fold(P, 0.4 * g); P.set('head', -0.10 * g + 0.06 * k); P.set('neck', 0.10 * g - 0.12 * k); P.set('jaw', 0.55 * k); P.set('crest', 0.35 * g - 0.4 * k); P.size('crest', -0.15 * g + 0.18 * k); tail(P, 0.10 * g, 0.12 * k); P.face(0, 0, 0, -0.3 * g + 0.4 * k); }),
  /** into a ball, and over and over */
  roll: act((P, u) => { const g = ease(0, 0.30, u) * (1 - ease(0.86, 1, u)), r = ease(0.32, 0.92, u) * 0.6 + sat((u - 0.36) / 0.52) * 0.4; P.set('head', 1.15 * g); P.set('neck', 0.75 * g); P.set('spine', 0.45 * g); for (const s of 'LR') { P.set('legF' + s, 0.7 * g); P.set('legB' + s, -0.9 * g); P.set('footF' + s, 0.8 * g); P.set('footB' + s, 1.1 * g); } P.set('tail1', -1.0 * g); P.set('tail2', -0.9 * g); P.set('root', (r < 1 ? r : 0) * TAU * 4); P.root(0, 0.02 * g, 0); P.face(1 * g); }),
  /** down on its haunches — and gone */
  leap: act((P, u) => { const g = gather(u), k = blow(u); P.squash(-0.30 * g + 0.22 * k); P.root(0, -0.06 * g, 0); P.set('root', -0.10 * g - 0.20 * k); pair(P, 'legB', -0.2 * g + 1.2 * k); pair(P, 'shin', -1.5 * k); pair(P, 'footB', 0.9 * k); pair(P, 'legF', 0.3 * g - 0.9 * k); P.set('head', 0.12 * g - 0.1 * k); P.set('hat', 0.1 * g - 0.35 * k); P.set('jaw', 0.35 * k); P.face(0.2 * g, 0, 0.3 * g, 0.8 * k); }),
  /** all in, nothing out but points */
  curl: act((P, u) => { const g = ease(0, 0.38, u) * (1 - ease(0.72, 1, u)), k = blow(u); P.set('head', 0.95 * g); P.set('neck', 0.4 * g); fold(P, 0.9 * g); P.root(shake(u, 90) * 0.015 * g * (1 - k), -0.10 * g, 0); P.size('husk', -0.06 * gather(u) + 0.24 * k); P.squash(-0.06 * g + 0.10 * k); P.face(1 * g, 0, 0, -0.8 * g); }),
  /** both claws wide, and drawn in */
  pinch: act((P, u) => { const g = gather(u), k = blow(u); pair(P, 'arm', -0.3 * g - 0.5 * k, 0.7 * g - 0.35 * k, 0.4 * g); pair(P, 'claw', 0, 0.6 * g - 0.7 * k); P.root(0, 0.08 * g - 0.02 * k, -0.06 * g); P.set('root', -0.16 * g + 0.1 * k); pair(P, 'eye', -0.4 * g + 0.3 * k); for (let i = 1; i <= 4; i++) pair(P, 'leg' + i, 0, 0, -0.12 * g); P.face(0, 0, 0, -0.5 * g); }),
  /** tail up and over, and a thread goes out of it */
  spin: act((P, u) => { const g = gather(u), k = blow(u); P.set('root', 0.30 * g + 0.12 * k); P.set('yarn', -0.35 * g - 0.25 * k + shake(u, 60) * 0.05 * k, 0, 0); P.root(0, 0.05 * g + 0.03 * k, 0); P.set('head', -0.2 * g); P.set('lock', 0.3 * g - 0.4 * k); for (let i = 1; i <= 4; i++) pair(P, 'leg' + i, 0, 0, (i < 3 ? 0.12 : -0.12) * g); P.face(0.2 * k, 0, 0, 0.5 * k); }),
  /** it cocks its head, spreads its wings, and says it */
  mimic: act((P, u) => { const g = gather(u), k = blow(u); P.set('head', -0.15 * g, 0.2 * g, 0.55 * g - 0.3 * k); pair(P, 'wing', 0, 0, 0.7 * g - 0.4 * k); pair(P, 'tip', 0, 0, 0.5 * g); P.set('jaw', 0.55 * k); P.set('root', -0.25 * g + 0.2 * k); tail(P, 0.2 * g - 0.1 * k, 0); P.face(0, 0, 0, 0.9 * k); }),
  /** it takes a handful of itself and throws that */
  scoop: act((P, u) => { const g = gather(u), k = blow(u); P.set('root', -0.30 * g + 0.34 * k); P.set('head', -0.2 * g + 0.2 * k); P.size('head', -0.10 * g - 0.04 * k); P.root(0, 0.03 * g + 0.05 * k, -0.08 * g + 0.08 * k); pair(P, 'ear', -0.3 * g + 0.6 * k); P.squash(0.10 * g - 0.12 * k); }),
  /** both fists over its head */
  pound: act((P, u) => { const g = gather(u), k = blow(u); pair(P, 'arm', -2.5 * g + 0.15 * k, 0, 0.2 * g); pair(P, 'fist', -0.5 * g); P.set('root', -0.34 * g + 0.30 * k); P.set('spine', -0.16 * g + 0.18 * k); P.root(0, 0.10 * g - 0.16 * k, 0); P.set('head', -0.3 * g + 0.35 * k); P.set('tree', 0.25 * g - 0.5 * k + shake(u, 40) * 0.08 * k); P.squash(0.04 * g - 0.08 * k); }),
  /** it shakes itself, like anything wet */
  shudder: act((P, u) => { const k = sin(u * PI); P.set('root', 0.06 * k, shake(u, 52) * 0.14 * k, shake(u, 52) * 0.12 * k); P.set('spine', 0, -shake(u, 52) * 0.14 * k, 0); P.set('tree', 0, 0, shake(u, 52) * 0.2 * k); P.set('head', 0.2 * k, shake(u, 52) * 0.2 * k); pair(P, 'ear', 0.4 * k); P.face(1 * k); }),
  /** the whole length of it rears, and it breathes */
  roar: act((P, u) => { const g = gather(u), k = blow(u); P.set('neck2', -0.45 * g + 0.25 * k); P.set('neck1', -0.35 * g + 0.25 * k); P.set('head', 0.45 * g - 0.10 * k); P.set('jaw', 0.12 * g + 0.62 * k); for (const [n, a] of [['b3', 0.2], ['b4', 0.2], ['b5', 0.1]]) P.set(n, a * g); P.root(0, 0.5 * g, -0.3 * g + 0.3 * k); pair(P, 'ear', 0.5 * g - 0.3 * k); P.set('mane1', 0.3 * g - 0.4 * k); P.face(0.3 * g, 0, 0, -0.9 * k); }),
};

/** the clips of a body of one build (a set out of BUILDS) that does one deed or several (names out of ACTS; the first is also `act`): for an Animator */
export function motions(build, ...acts) { const out = { ...COMMON, ...build }; for (const a of acts) out[a] = ACTS[a]; if (acts.length) out.act = ACTS[acts[0]]; return out; }
/** spring bones for what hangs loose on it: [name, how much, how soft] */
export const springs = (...list) => list.map(([bone, k = 1, freq = 3]) => ({ bone, freq, damp: 0.28, gain: [0.03 * k, 0.03 * k, 0.10 * k], kick: k }));
