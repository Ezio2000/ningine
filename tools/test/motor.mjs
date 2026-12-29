// How whoever walks gets on with ground that steps: the same for everybody, however heavy and whatever state it is in. (plain node)
import assert from 'node:assert/strict';
import { Ground, Surface, THREE } from 'ningine';
import { GRAVITY, LEDGE, fall, leap, stride } from '@ningine/gameplay';

let n = 0; const test = (what, fn) => { fn(); n++; console.log('ok    ' + what); };
/** ground that is h higher left of x = 0 than right of it, and sheer there */
const steps = (h) => { const s = new Surface({ x0: -24, z0: -3, w: 48, d: 6, res: 0.3, heightFn: (x) => (x < -0.15 ? h : x > 0.15 ? 0 : (h * (0.15 - x)) / 0.3) }); return { s, G: new Ground([s]) }; };
const nav = { walkable: () => true }, out = {}, WHO = [['light', 0.5, false], ['heavy', 12, false], ['frozen', 2, true]];
const agent = ({ s, G }, x, mass) => ({ pos: new THREE.Vector3(x, G.heightOf(s, x, 0), 0), vel: new THREE.Vector3(), mass, radius: 0.5, height: 1.2, surf: s, airborne: false, link: null });
/** shoved off at that pace, for t seconds → was it ever off its feet? */
const run = (W, a, vx, stiff, t = 1.6) => { a.vel.x = vx; let flew = false; for (let i = 0; i < t * 60; i++) { if (a.airborne) { flew = true; fall(a, W.G, 1 / 60, -20, out); } else stride(a, W.G, nav, 1 / 60, 0, 0, 0, stiff, out); } return flew; };

test('over the edge of a step one falls, against the foot of it one is stopped — light or heavy, frozen or not, fast or slow', () => {
  for (const [name, mass, stiff] of WHO) for (const v of [4, 11]) {
    const W = steps(1.05), a = agent(W, -0.6, mass); assert.ok(run(W, a, v, stiff), `${name} at ${v}: it is off its feet`); assert.ok(a.pos.x > 0.2 && Math.abs(a.pos.y) < 0.05, `${name} at ${v}: and lies below (${a.pos.x.toFixed(2)}, ${a.pos.y.toFixed(2)})`);
    const b = agent(W, 0.9, mass); assert.ok(!run(W, b, -v, stiff), `${name} at ${v}: nothing lifts it`); assert.ok(b.pos.x > -0.05 && b.pos.y < 0.6, `${name} at ${v}: it is not carried up the wall (${b.pos.x.toFixed(2)}, ${b.pos.y.toFixed(2)})`);
  }
});
test('what is lower than that is no step: one goes over it either way without leaving the ground', () => {
  for (const [name, mass, stiff] of WHO) for (const [x, v] of [[-0.6, 6], [0.9, -6]]) { const W = steps(LEDGE - 0.15), a = agent(W, x, mass); assert.ok(!run(W, a, v, stiff), name); assert.ok(Math.sign(a.pos.x) === Math.sign(v), `${name}: it is on the other side (${a.pos.x.toFixed(2)})`); }
});
test('a jump comes down where it was meant to, up a step or down one, and never through it', () => {
  for (const [x, to] of [[1.2, -1.2], [-1.2, 1.4], [2, 4]]) for (const mass of [0.5, 12]) { const W = steps(1.05), a = agent(W, x, mass), y = W.G.heightOf(W.s, to, 0), t = leap(a, to, y, 0); let k = 0; for (; a.airborne && k < 300; k++) fall(a, W.G, 1 / 60, -20, out); assert.ok(Math.abs(a.pos.x - to) < 0.2 && Math.abs(a.pos.y - y) < 0.05, `${x} → ${to}: ${a.pos.x.toFixed(2)}, ${a.pos.y.toFixed(2)}`); assert.ok(Math.abs(k / 60 - t) < 0.06, 'and it takes as long as it said'); assert.ok(GRAVITY > 0); }
});
console.log(`motor: all ${n} tests passed`);
