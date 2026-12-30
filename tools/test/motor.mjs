// How whoever walks gets on with ground that steps: the same for everybody, however heavy and whatever state it is in. (plain node)
import assert from 'node:assert/strict';
import { Body, Ground, PhysicsWorld, Surface, THREE } from 'ningine';
import { GRAVITY, LEDGE, Site, bump, fall, leap, stride } from '@ningine/gameplay';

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
test('who is set down where there is no room for it stands right beside whatever is in the way, be that a rock, a brook or somebody else — and does not jump about while the hand hovers', () => {
  const rock = (x, z, r) => Math.hypot(x, z) > 1.2 + r, brook = (x, z, r) => Math.abs(x) > 0.8 + r * 0.6, open = () => true, stands = [{ x: 0.2, z: 0, r: 0.9 }], zone = { x0: -5, x1: 5, z0: -5, z1: 5 };
  for (const [what, bears, others] of [['a rock', rock, []], ['a brook', brook, []], ['somebody', open, stands]]) for (const r of [0.4, 1.1]) {
    const S = new Site(bears), at = (x, z, last = null) => S.near(x, z, r, { others, zone, last }); assert.deepEqual(at(3.4, -2.2), { x: 3.4, z: -2.2 }, `${what}: where there is room it is exactly there`); let last = null;
    for (let x = -2.4; x <= 2.4; x += 0.05) { const p = at(x, 0.3, last); assert.ok(p && S.free(p.x, p.z, r, others), `${what}, ${r} wide: there is always a place, and it is a place`); const d = Math.hypot(p.x - x, p.z - 0.3), e = 0.12, q = d > 0.01 && S.free(p.x + ((x - p.x) / d) * e, p.z + ((0.3 - p.z) / d) * e, r, others); assert.ok(!q, `${what}, ${r} wide: it is as near as it can be (${x.toFixed(2)})`); if (last && Math.hypot(p.x - last.x, p.z - last.z) > 0.9) last.jumps = (last.jumps || 0) + 1; p.jumps = (last && last.jumps) || 0; last = p; }
    assert.ok(last.jumps <= 1, `${what}, ${r} wide: from one side of it to the other once, and no more (${last.jumps})`); assert.equal(new Site(() => false).near(0, 0, r, { zone }), null, 'where there is none there is none'); const far = at(40, 40); assert.ok(far.x <= 5 && far.z <= 5, 'and nobody is set down outside');
  }
});
test('what stands is in the way of whoever is thrown at it, light or heavy, and of whoever flies no higher than it stands — and of nobody who goes over it', () => {
  const W = steps(0), P = new PhysicsWorld({ ground: W.G }); P.add(new Body({ shape: 'box', half: [0.4, 1.0, 3], mass: 0, pos: [3, 1.0, 0] })); const hit = [], o = { skip: () => false, struck: (b, v) => hit.push(v) };
  for (const [name, mass] of [['light', 0.5], ['heavy', 12]]) { const a = agent(W, 0, mass); a.airborne = true; a.pos.y = 0.4; a.vel.set(9, 3.2, 0); hit.length = 0; for (let i = 0; i < 90 && a.airborne; i++) { if (!fall(a, W.G, 1 / 60, -20, out)) bump(a, P, a.pos.y + 0.5, o); } assert.ok(a.pos.x < 2.6, `${name}: thrown at it, it comes down this side of it (${a.pos.x.toFixed(2)})`); assert.ok(hit.length && hit[0] > 5, `${name}: and has felt it`); }
  const low = agent(W, 0, 1), high = agent(W, 0, 1); for (const [a, y] of [[low, 1.0], [high, 3.2]]) { a.pos.y = y; for (let i = 0; i < 120; i++) { a.pos.x += 5 / 60; a.vel.x = 5; bump(a, P, a.pos.y + 0.5, o); } } assert.ok(low.pos.x < 2.6, `flying low, it is stopped (${low.pos.x.toFixed(2)})`); assert.ok(high.pos.x > 9, `flying over it, it is not (${high.pos.x.toFixed(2)})`);
});
console.log(`motor: all ${n} tests passed`);
