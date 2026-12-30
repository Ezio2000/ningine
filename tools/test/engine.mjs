// Engine test — the parts of the engine that skip work, or do it later, and must come to the same thing. Plain node, no browser:
//   node tools/test/engine.mjs
import assert from 'node:assert/strict';
import { Noise, RNG, smoothstep, polyDist, polyFar } from '../../packages/engine/src/core/math.js';
import { Jobs } from '../../packages/engine/src/core/jobs.js';
import { mesa, channel, vista } from '../../packages/engine/src/world/shape.js';
import { GroundMap, Surface } from '../../packages/engine/src/world/terrain.js';
import { Cover } from '../../packages/engine/src/world/cover.js';
import * as THREE from 'three';
import { blob, lathe, occlude } from '../../packages/engine/src/mesh/geom.js';
import { SDFModel } from '../../packages/engine/src/mesh/sdf.js';

let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok    ' + name); };
const rng = new RNG(4), noise = new Noise(43), W = 34, D = 64, c = { noise, W, D, border: (x, z) => Math.hypot(Math.max(Math.abs(x) - W / 2, 0), Math.max(Math.abs(z) - D / 2, 0)) };
const anywhere = (count, fn) => { for (let i = 0; i < count; i++) fn(rng.range(-160, 160) * (i % 3 ? 0.25 : 1), rng.range(-160, 160) * (i % 3 ? 0.35 : 1)); };
const line = () => [[-20, -6], [-8, -7.5], [3, -4], [9, 2], [24, 3]];

// ── the ground: battles stand on it to the last bit, so what is skipped must be exactly nothing ──
test('a plateau is asked for its edge only where it can be, and is the same plateau', () => {
  const plain = (x, z, cx, cz, r, edge, wob, f) => smoothstep(r + edge, r, Math.hypot(x - cx, z - cz) + noise.n2(x * f + cx, z * f - cz) * wob);
  for (const a of [[-6, 4, 7, 2.5, 2.5, 0.09], [3, -9, 1.9, 0.8, 0.4, 0.3], [0, 0, 5, 4, -1.5, 0.2]]) anywhere(30000, (x, z) => assert.equal(mesa(c, x, z, ...a), plain(x, z, ...a)));
});
test('a channel is nothing far from its line, and the same channel near it', () => {
  const L = line(); anywhere(60000, (x, z) => assert.equal(channel(L, x, z, 2.4, 1.7), 1 - smoothstep(2.4, 2.4 + 1.7, polyDist(line(), x, z).d)));
});
test('the foothills have no peaks yet: far hills are the plain formula', () => {
  for (const o of [{}, { peak: 26, rise: 2.5, ridge: 0, start: 6 }, { start: 12, base: 3 }]) { const { start = 3, rise = 8, peak = 46, f = 0.011, base = 0, ridge = 1 } = o;
    anywhere(30000, (x, z) => { const b = c.border(x, z), k = smoothstep(start, start + 55, b), want = b <= start ? 0 : k * (rise + (ridge ? noise.ridge2(x * f, z * f, 4) : noise.fbm2(x * f, z * f, 4) * 0.5 + 0.5) * peak * smoothstep(10, 120, b)) + base * k; assert.equal(vista(c, x, z, o), want); }); }
});
test('what is called far from a line is far from it', () => { const L = line(); anywhere(40000, (x, z) => { for (const r of [1, 6, 20]) if (polyFar(L, x, z, r)) assert.ok(polyDist(L, x, z).d > r); }); });
test('a line measured once answers as it did the first time', () => { const L = line(); anywhere(4000, (x, z) => assert.deepEqual({ ...polyDist(L, x, z, {}) }, { ...polyDist(line(), x, z, {}) })); });
test('a ground map takes over the heights that are already known, and no others', () => {
  const h = (x, z) => 2 * mesa(c, x, z, 2, 3, 5) + noise.fbm2(x * 0.1, z * 0.1), grid = new Surface({ x0: -W / 2 - 6, z0: -D / 2 - 6, w: W + 12, d: D + 12, res: 0.6, heightFn: h }), o = { x0: -W / 2 - 10.2, z0: -D / 2 - 10.2, w: W + 20.4, d: D + 20.4, res: 0.3, splatFn: () => {} }; let asked = 0;
  const alone = new GroundMap({ ...o, heightFn: h }), with_ = new GroundMap({ ...o, heightFn: (x, z) => { asked++; return h(x, z); }, grid }); assert.ok(asked < alone.h.length * 0.85, `${asked} of ${alone.h.length} were worked out again`);
  for (let i = 0; i < alone.h.length; i++) assert.ok(Math.abs(alone.h[i] - with_.h[i]) < 1e-4); anywhere(4000, (x, z) => { if (alone.has(x, z)) assert.ok(Math.abs(alone.heightAt(x, z) - h(x, z)) < 0.9); });
});

// ── models ──
const volume = (g) => { const p = g.attributes.position, ix = g.index; let v = 0; const q = (i, k) => [p.getX, p.getY, p.getZ][k].call(p, i); for (let i = 0; i < ix.count; i += 3) { const [a, b, d] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; v += q(a, 0) * (q(b, 1) * q(d, 2) - q(b, 2) * q(d, 1)) + q(a, 1) * (q(b, 2) * q(d, 0) - q(b, 0) * q(d, 2)) + q(a, 2) * (q(b, 0) * q(d, 1) - q(b, 1) * q(d, 0)); } return v / 6; };
test('a turned shape faces outward whichever end its profile was drawn from', () => { const P = [[0, 0], [1, 0.1], [1.4, 1], [0.6, 1.8], [0, 2]]; const a = volume(lathe(P, 14)), b = volume(lathe([...P].reverse(), 14)); assert.ok(a > 1 && b > 1, `${a} ${b}`); assert.ok(Math.abs(a - b) < 1e-3); });
test('shade baked into the corners darkens, never lightens, and leaves an open ball almost alone', () => {
  const g = blob(1, 3), col = () => [...g.attributes.color.array]; g.setAttribute('color', g.attributes.position.clone()); g.attributes.color.array.fill(1); const was = col(); occlude(g, { ground: false }); const is = col(); assert.ok(is.every((v, i) => v <= was[i] + 1e-6)); assert.ok(is.reduce((s, v) => s + v, 0) / is.length > 0.9);
});
test('a creature made in small steps is the creature made at once', () => {
  const make = () => { const m = new SDFModel(); m.bone('root', null, [0, 0.6, 0]); m.bone('head', 'root', [0, 1.3, 0]); m.ball([0, 0.6, 0], [0.5, 0.6, 0.4], { bone: 'root', color: 0x8060c0 }).ball([0, 1.4, 0.1], 0.36, { bone: 'head', color: 0xc0a0ff }).limb([0.3, 0.8, 0], [0.8, 0.4, 0.1], 0.14, 0.08, { bone: 'root', mirror: true }); return m; };
  const at = { cell: 0.09 }, whole = make().build(at), it = make().steps(at); let r = it.next(), k = 0; while (!r.done) { k++; r = it.next(); } assert.ok(k > 3, `${k} steps`); for (const name in whole.attributes) assert.deepEqual([...r.value.attributes[name].array], [...whole.attributes[name].array]); assert.deepEqual([...r.value.index.array], [...whole.index.array]);
});
test('a hewn block is as far away as it looks, turned or not, and so is the one across the mirror', () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ${b}`), m = new SDFModel().block([0, 0, 0], [0.5, 0.3, 0.2], { round: 0.05 }); near(m.dist(1.5, 0, 0), 1); near(m.dist(0, 0.8, 0), 0.5); near(m.dist(0, 0, 0), -0.2); assert.ok(m.dist(0.5, 0.3, 0.2) > 0.03);   // (its corner is gone)
  const t = new SDFModel().block([0, 0, 0], [0.5, 0.3, 0.2], { rot: [0, 0, Math.PI / 2] }); near(t.dist(0, 1, 0), 0.5); near(t.dist(1, 0, 0), 0.7);
  const p = new SDFModel().block([1, 0, 0], [0.4, 0.1, 0.2], { rot: [0.3, 0.5, 0.4], mirror: true }); for (let i = 0; i < 200; i++) { const x = Math.sin(i) * 2, y = Math.sin(i * 7.1), z = Math.cos(i * 3.3); near(p.dist(x, y, z), p.dist(-x, y, z)); }
});

// ── work that can wait ──
test('jobs are done in turn, those somebody waits for first, and any of them at once when it is needed', () => {
  const J = new Jobs(), log = [], job = (name, k) => function* () { for (let i = 0; i < k; i++) { log.push(name); yield; } return name; };
  J.add(job('a', 2), (v) => log.push(v + '!')); const b = J.add(job('b', 2)); J.add(job('c', 1), null, true); J.add(job('d', 1), null, true); J.run(1e9); assert.equal(log.join(' '), 'c d a a a! b b'); assert.equal(b.value, 'b'); assert.equal(J.list.length, 0);
  const slow = J.add(job('e', 3)), last = J.add(() => 7); assert.equal(J.finish(last), 7); assert.equal(J.list.length, 1); assert.equal(J.finish(slow), 'e'); assert.equal(J.list.length, 0);
});

test('what stands at the height of a body is in the way, whatever it is — and a slab one steps over, a bough overhead and what sways in the wind are not', () => {
  const C = new Cover({ x0: -8, z0: -8, w: 16, d: 16, groundAt: () => 0, body: [0.55, 1.5] }), box = (x, y0, y1, o = {}) => { const g = new THREE.BoxGeometry(0.8, y1 - y0, 0.8); g.translate(x, (y0 + y1) / 2, 0); return { geometry: g, material: { defines: o.sway !== undefined ? { SWAY: 1 } : {}, uniforms: { uSway: { value: { z: o.sway ?? 0 } } } } }; }, I = new THREE.Matrix4().elements;
  C.add(box(-4, 0, 2), I); C.add(box(-2, 0, 0.4), I); C.add(box(0, 2.2, 3), I); C.add(box(2, 0, 2, { sway: 0.1 }), I); C.add(box(4, 0, 4, { sway: 3 }), I); C.add(box(6, 0, 2), I, 0, null, false); C.close();
  assert.deepEqual([-4, -2, 0, 2, 4, 6].map((x) => C.inWay(x, 0, 0.1)), [true, false, false, false, true, false], 'a post, a slab, a bough, a bush, a tree, something that came later'); assert.ok(!C.inWay(-4, 1.2, 0.3) && C.inWay(-4, 0.7, 0.3), 'and it is as wide as it is');
  const B = C.boxes(); assert.ok(B.length >= 2 && B.length <= 6 && B.every((b) => b.hx < 0.61 && b.hz < 0.61 && b.y0 === 0 && (Math.abs(b.x + 4) < 0.6 || Math.abs(b.x - 4) < 0.6)), 'and boxes stand where they stand, and nowhere else');
});
console.log(`engine: all ${n} tests passed`);
