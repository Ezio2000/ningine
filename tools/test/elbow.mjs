// Elbow room test — where the framework shows the members of a crowd (gameplay control/elbow.js). Plain node, no browser:
//   node tools/test/elbow.mjs
import assert from 'node:assert/strict';
import { ElbowRoom } from '../../packages/gameplay/src/control/elbow.js';
import { Body, PhysicsWorld, THREE } from '../../packages/engine/src/index.js';

let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok    ' + name); };
/** a flat world with a wall to the east (x > 4) and a drop to the west (x < −6) */
const heightAt = (x) => (x > 4 ? 3 : x < -6 ? -5 : 0), surf = { heightAt }, ground = { heightOf: (s, x) => heightAt(x) };
const world = (posts = []) => { const physics = new PhysicsWorld({ ground: { below: () => null, y: 0 }, gravity: 0 }); return { ground, physics, posts, yAt: heightAt }; };
let id = 0; const body = (x, z, o = {}) => ({ id: id++, pos: new THREE.Vector3(x, o.y ?? 0, z), yaw: o.yaw ?? 0, mass: o.mass ?? 1, height: o.height ?? 2, girth: o.girth ?? [0.45, 0.7], shift: new THREE.Vector3(), surf, link: null, airborne: false, dead: false, fly: 0, ...o });
const wolf = (x, z, o) => body(x, z, { girth: [1.2, 0.3], height: 1.2, mass: 0.8, ...o }), giant = (x, z, o) => body(x, z, { girth: [0.8, 2], height: 2.7, mass: 7, ...o }), ray = (x, z, o) => body(x, z, { girth: [1.3, 1.9], fly: 3.4, y: 3.4, mass: 0.7, ...o });
const at = (a) => [a.pos.x + a.shift.x, a.pos.y + a.shift.y, a.pos.z + a.shift.z];
const run = (room, list, sec = 2, each) => { for (let i = 0; i < sec * 60; i++) { room.settle(list, 1 / 60); if (each) each(i); } };
/** the outline of a body, as points round it */
const rim = (a) => { const [l, w] = a.girth, h = Math.abs(l - w), r = Math.min(l, w), s = Math.sin(a.yaw), c = Math.cos(a.yaw), ux = l >= w ? s : c, uz = l >= w ? c : -s, [x, , z] = at(a), out = []; for (const k of [-1, -0.5, 0, 0.5, 1]) for (let i = 0; i < 16; i++) out.push([x + ux * h * k + Math.cos(i * 0.3927) * r, z + uz * h * k + Math.sin(i * 0.3927) * r]); return out; };
const spine = (a) => { const [l, w] = a.girth, h = Math.abs(l - w), s = Math.sin(a.yaw), c = Math.cos(a.yaw), ux = l >= w ? s : c, uz = l >= w ? c : -s, [x, , z] = at(a); return [x - ux * h, z - uz * h, x + ux * h, z + uz * h, Math.min(l, w)]; };
/** how far one body reaches into another (m; ≤ 0: not at all) */
const into = (a, b) => { const S = spine(b), dx = S[2] - S[0], dz = S[3] - S[1], L = dx * dx + dz * dz; let m = -9; for (const [x, z] of rim(a)) { const t = L > 1e-9 ? Math.max(0, Math.min(1, ((x - S[0]) * dx + (z - S[1]) * dz) / L)) : 0; m = Math.max(m, S[4] - Math.hypot(x - S[0] - dx * t, z - S[1] - dz * t)); } return m; };
const apart = (list, most = 0.12) => { for (const a of list) for (const b of list) if (a !== b) assert.ok(into(a, b) < most, `#${a.id} reaches ${into(a, b).toFixed(2)} m into #${b.id}`); };

test('two in one place are shown side by side, and are still in one place', () => { const a = body(0, 0), b = body(0, 0); run(new ElbowRoom(world()), [a, b]); apart([a, b]); assert.deepEqual([a.pos.x, a.pos.z, b.pos.x, b.pos.z], [0, 0, 0, 0]); });
test('a file of long bodies closer than they are long runs in lanes, none through another', () => { const L = [0, 1.2, 2.4, 3.6, 4.8].map((z) => wolf(0, z)); run(new ElbowRoom(world()), L, 3); apart(L, 0.2); for (const a of L) assert.ok(Math.abs(a.shift.z) < 1, 'nobody is pushed far along the way it goes'); });
test('the light make way for the heavy', () => { const g = giant(0, 0), a = body(1.2, 0.2); run(new ElbowRoom(world()), [g, a]); assert.ok(Math.hypot(a.shift.x, a.shift.z) > 4 * Math.hypot(g.shift.x, g.shift.z)); });
test('left alone, each goes back to where it is', () => { const a = body(0, 0), b = body(0.1, 0), room = new ElbowRoom(world()); run(room, [a, b]); b.pos.x = 30; run(room, [a, b], 4); assert.ok(Math.hypot(a.shift.x, a.shift.z) < 0.02); });
test('nobody is shown further off than a step or two, however many there are', () => { const L = Array.from({ length: 24 }, (_, i) => body(Math.sin(i) * 0.6, Math.cos(i * 2) * 0.6)); run(new ElbowRoom(world()), L); for (const a of L) assert.ok(Math.hypot(a.shift.x, a.shift.z) < 2.01); });
test('nor does anybody jump: where they are shown never slides faster than a quick step', () => { const L = [wolf(0, -3), wolf(0.1, -1), body(0, 0), body(0.2, 1), giant(0.5, 3)], was = new Map(); run(new ElbowRoom(world()), L, 3, (i) => { L[0].pos.z += 3.3 / 60; L[1].pos.z += 3.3 / 60; for (const a of L) { const p = was.get(a); if (p) assert.ok(Math.hypot(a.shift.x - p[0], a.shift.z - p[1]) * 60 < 3.5); was.set(a, [a.shift.x, a.shift.z]); } }); });
test('what is solid is not stood in: a block, and a thing drawn wider than its body', () => {
  const w = world([{ x: 0, z: 6, y: 0, wide: [0.4, 0.4, 1.1, 1.1] }]), b = w.physics.add(new Body({ shape: 'box', half: [0.9, 0.9, 0.9], mass: 0, pos: [0, 0.9, 0] })), a = wolf(0, 1.5), c = body(0.6, 6), room = new ElbowRoom(w); run(room, [a, c]);
  for (const [x, z] of rim(a)) assert.ok(Math.max(Math.abs(x), Math.abs(z)) > 0.78, 'its head is in the block'); assert.ok(Math.hypot(at(c)[0], at(c)[2] - 6) > 1.1 + 0.3, 'it is under the brim'); assert.ok(b);
});
test('a timber on the ground is trodden on, not waded through', () => { const w = world(); w.physics.add(new Body({ shape: 'box', half: [2, 0.2, 0.6], mass: 0, pos: [0, 0.2, 0] })); const a = body(0, 0), far = body(0, 5); run(new ElbowRoom(w), [a, far]); assert.ok(Math.abs(a.shift.y - 0.4) < 0.03); assert.ok(Math.abs(far.shift.y) < 1e-6); });
test('nobody is shown in a wall, or over a drop', () => { const L = [body(3.4, 0), body(3.4, 0.1), body(3.3, 0.2), body(-5.5, 9), body(-5.5, 9.1), body(-5.4, 9)]; run(new ElbowRoom(world()), L, 3); for (const a of L) { assert.ok(at(a)[0] < 4 && at(a)[0] > -6); assert.ok(Math.abs(at(a)[1]) < 0.1); } });
test('on a deck they keep to the deck, on its height — the fallen too', () => {
  const far = { heightAt: () => -20 }, link = { enabled: true, user: { width: 1.2, yAt: (t) => 2 + Math.sin(t * Math.PI) } }, on = (t, o) => { const a = body(0, t * 10, { ...o, link, linkFrom: { surf: far, x: 0, z: 0 }, linkTo: { surf: far, x: 0, z: 10 }, linkT: t }); a.pos.y = link.user.yAt(t); return a; };
  const L = [0.4, 0.44, 0.48, 0.52, 0.56].map((t) => on(t)); L[2].dead = true; run(new ElbowRoom(world()), L, 2, () => { L[2].pos.y = -20; });   // (its place is the ground it fell over; it lies on the deck all the same)
  for (const a of L) { assert.ok(Math.abs(at(a)[0]) < 1.2, 'off the deck'); assert.ok(Math.abs(at(a)[1] - link.user.yAt(at(a)[2] / 10)) < 0.1, 'not on it'); }
});
test('whoever flies goes over what stands in the way, and comes down again behind it', () => { const top = 6, room = new ElbowRoom(world(), { over: (x, z, r) => (Math.hypot(x, z) < 1 + r ? top : -1e9) }), a = ray(0, -14); let least = 9; run(room, [a], 12, () => { a.pos.z += 2.5 / 60; if (Math.abs(a.pos.z) < 1) least = Math.min(least, at(a)[1]); }); assert.ok(least > top + 0.4, `it passes at ${least.toFixed(1)} m`); assert.ok(a.pos.z > 14 && a.shift.y < 0.1); });
test('those that fly in one place are shown beside one another, not one on top of the other', () => { const L = [ray(-1, 0), ray(-0.2, 0.5), ray(-1.5, 1), ray(-0.8, 2.2)]; run(new ElbowRoom(world()), L, 5); apart(L, 0.3); for (const a of L) assert.ok(Math.abs(a.shift.y) < 0.4 && Math.hypot(a.shift.x, a.shift.z) < 3.61); });
test('a stream of them closer than they are long flies as a flock, and none darts about in it', () => {
  const L = Array.from({ length: 10 }, (_, i) => ray(Math.sin(i * 2.4) * 0.8, -i * 1.5)), was = new Map(); run(new ElbowRoom(world()), L, 6, (i) => { for (const a of L) { a.pos.z += 2.5 / 60; const p = was.get(a); if (p) assert.ok(Math.hypot(a.shift.x - p[0], a.shift.z - p[1]) * 60 < 2.7); was.set(a, [a.shift.x, a.shift.z]); } });
  let deep = 0; for (const a of L) for (const b of L) if (a.id < b.id && into(a, b) > 0.8) deep++; assert.ok(deep <= 1, `${deep} pairs still lie on each other`);
});
test('the nearer one is to what it strikes, the nearer to its place it is shown — and then they pass above each other', () => { const L = [ray(0, 0), ray(0.8, 0.5), ray(-0.5, 1)]; for (const a of L) a.aloft = 0.01; run(new ElbowRoom(world()), L, 3); const y = L.map((q) => at(q)[1]).sort((p, q) => p - q); assert.ok(y[1] - y[0] > 0.7 && y[2] - y[1] > 0.7); for (const a of L) assert.ok(Math.hypot(a.shift.x, a.shift.z) < 0.04); });
test('who falls out of the sky, dead or struck or thrown, comes down where it is, in a straight line, and does not slide about there', () => {
  for (const how of [{ dead: true }, { aloft: 0 }, { airborne: true }]) {
    const L = [ray(-1, 0), ray(-0.4, 0.3), ray(-1.2, 0.8)], room = new ElbowRoom(world()), [a] = L; run(room, L, 4); const off = Math.hypot(a.shift.x, a.shift.z), dir = Math.atan2(a.shift.x, a.shift.z); assert.ok(off > 0.5); Object.assign(a, how); let v = 0;
    while (a.pos.y > 0.25) { v -= 20 / 60; a.pos.y = Math.max(0.25, a.pos.y + v / 60); room.settle(L, 1 / 60); const d = Math.hypot(a.shift.x, a.shift.z); assert.ok(Math.abs(d - (off * a.pos.y) / 3.4) < 0.02 && (d < 0.02 || Math.abs(Math.atan2(a.shift.x, a.shift.z) - dir) < 0.02)); }
    const x = at(a); run(room, L, 1); const y = at(a); assert.ok(Math.hypot(x[0] - y[0], x[2] - y[2]) < 0.01); }
});
test('who falls out of the sky lies on what is there — the crown of a tree, a cliff its wing reaches over — and not in it', () => {
  for (const how of [{ dead: true }, { aloft: 0 }, { airborne: true }]) for (const [x, top, over] of [[0, 2, () => 2], [3.4, 3, undefined]]) {
    const a = ray(x, 0, { yaw: 0 }), room = new ElbowRoom(world(), over && { over }); run(room, [a], 3); Object.assign(a, how); let v = 0; const y0 = heightAt(x);
    while (a.pos.y > y0 + 0.25) { v -= 20 / 60; a.pos.y = Math.max(y0 + 0.25, a.pos.y + v / 60); room.settle([a], 1 / 60); } run(room, [a], 1); assert.ok(Math.abs(at(a)[1] - top - 0.1) < 0.15, `it lies at ${at(a)[1].toFixed(2)}, on what is ${top} high`);
  }
});
test('a flyer goes over the edge of a cliff and over a ravine with all of its body, though its place runs along the ground', () => {
  const a = ray(-12, 0, { yaw: Math.PI / 2, y: -1.6 }), room = new ElbowRoom(world()); let was = null;
  for (let i = 0; i < 60 * 9; i++) { a.pos.x += 2.5 / 60; a.pos.y += (heightAt(a.pos.x) + 3.4 - a.pos.y) * (1 - Math.exp(-3 / 60)); room.settle([a], 1 / 60); const [x, y] = at(a); for (const d of [-1.3, -0.6, 0, 0.6, 1.3]) assert.ok(y > heightAt(x + d) + 0.2, `at x ${x.toFixed(1)} it is drawn at ${y.toFixed(2)}, over ground at ${heightAt(x + d)}`); if (was !== null) assert.ok(Math.abs(y - was) * 60 < 14); was = y; }
});
test('struck down at the edge of a cliff, where its place leaps to the top, it is shown going there, and lies still', () => {
  const a = ray(3.9, 0, { yaw: Math.PI / 2, y: 1.2 }), b = ray(3.2, 0.4, { y: 1.2 }), room = new ElbowRoom(world()), L = [a, b]; run(room, L, 2); let was = at(a); Object.assign(a, { dead: true, fly: 0 }); a.pos.set(4.1, 3.25, 0); L.pop();
  run(room, L, 1.5, () => { const y = at(a); assert.ok(Math.abs(y[1] - was[1]) < 0.7, `a leap of ${(y[1] - was[1]).toFixed(2)} m`); was = y; }); assert.ok(Math.abs(at(a)[1] - 3.25) < 0.1); const x = at(a); run(room, L, 2); const y = at(a); assert.ok(Math.hypot(x[0] - y[0], x[2] - y[2]) < 0.02);
});
test('who is thrown into the air is shown where it is', () => { const a = body(0, 0), b = body(0, 0), room = new ElbowRoom(world()); run(room, [a, b]); a.airborne = true; const x = a.shift.x; a.shift.y = 0.5; run(room, [a, b], 1); assert.equal(a.shift.x, x); assert.ok(a.shift.y < 0.01); });
console.log(`elbow: all ${n} tests passed`);
