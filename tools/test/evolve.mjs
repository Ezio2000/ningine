// Framework test — elemental evolution, with made-up materials that belong to no game. Plain node, no browser:
//   node tools/test/evolve.mjs
import assert from 'node:assert/strict';
import { meeting } from '../../packages/gameplay/src/elements/reactions.js';
import { material, Material } from '../../packages/gameplay/src/evolve/material.js';
import { Vessel } from '../../packages/gameplay/src/evolve/vessel.js';
import { Exchange } from '../../packages/gameplay/src/evolve/exchange.js';

let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok    ' + name); };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what || ''} ${a} ≠ ${b}`);

// a toy world: a cup that drinks anything and becomes what it drank, the lamp it becomes, slow stone, timber, plain ground
const ELS = ['fire', 'water', 'ice', 'flora', 'volt'];
const cup = material('cup', { hold: 1, fade: 0.1, pour: 1, store: 20, leak: 0.1, turns: ELS.map((el) => ({ el, at: 3, to: 'lamp:' + el })) });
const lamp = (el) => material('lamp:' + el, { own: el, hold: 1, fade: 0.1, pour: 0.5, store: 20, steps: [9, 17], spent: 'cup', proof: 1 });
const stone = material('stone', { hold: 2, fade: 0, seep: 0.5, store: 6, turns: [{ el: 'water', at: 3, to: 'spring' }] });
const wood = material('wood', { only: ['fire', 'water'], hold: 1, fade: { fire: -0.5, _: 0.25 }, feeds: { fire: 1 }, store: 9, turns: [{ el: 'fire', at: 4, to: 'ash' }] });
const soil = material('soil', { hold: 6, fade: 0.3 });
/** a host that does what a game would: swaps materials on a turn, writes everything down */
const thing = (mat) => { const h = { log: [], kind: mat.name }; h.v = new Vessel(h, mat);
  h.onTurn = (t, v) => { h.log.push('turn:' + t.to); h.kind = t.to; if (t.to.startsWith('lamp:')) v.become(lamp(t.el)); };
  h.onSpent = (v) => { h.log.push('spent'); h.kind = v.m.spent; v.become(cup); };
  h.onStep = (lv, was) => h.log.push(`step:${was}>${lv}`); h.onReact = (rx, d) => h.log.push(`${rx}${d.inside ? '*' : ''}${d.product ? '→' + d.product : ''}`); return h; };

test('a material: one number for all elements, or one each', () => {
  assert.ok(cup instanceof Material); assert.equal(cup.hold('fire'), 1); assert.equal(wood.fade('fire'), -0.5); assert.equal(wood.fade('water'), 0.25); assert.equal(wood.feeds('water'), 0);
  assert.ok(wood.takes('fire')); assert.ok(!wood.takes('volt')); assert.ok(material('rock', { shuns: ['wind'] }).takes('fire')); assert.ok(!material('rock', { shuns: ['wind'] }).takes('wind'));
  assert.ok(cup.lets('fire')); assert.ok(!soil.lets('fire'), 'nothing gets into plain ground'); assert.ok(stone.lets('water')); assert.ok(wood.lets('fire')); assert.ok(!wood.lets('water'));
  assert.equal(cup.turn('ice').to, 'lamp:ice'); assert.equal(stone.turn('fire'), undefined); assert.equal(cup.with('big', { hold: 5 }).hold('fire'), 5); assert.equal(cup.with('big', { hold: 5 }).store, 20);
});

test('meetings: who uses up whom, and what one becomes', () => {
  assert.equal(meeting('fire', 'water').rx, 'vaporize'); assert.equal(meeting('water', 'fire'), meeting('fire', 'water')); assert.equal(meeting('fire', 'ice').leaves, 'water');
  assert.ok(meeting('ice', 'water').turns); assert.ok(meeting('fire', 'flora').both); assert.equal(meeting('volt', 'water'), null); assert.equal(meeting('fire', 'fire'), null);
});

test('量变: the surface takes what it can hold, and it fades', () => {
  const h = thing(soil), v = h.v;
  assert.equal(v.take('water', 2), 2); assert.equal(v.on('water'), 2); assert.equal(v.wears, 'water'); v.take('water', 9); assert.equal(v.on('water'), 6, 'no more than it holds');
  assert.equal(v.inside('water'), 0); assert.equal(v.keeps, null); v.update(10); near(v.on('water'), 3); v.update(20); assert.ok(v.bare); assert.ok(v.empty);
  assert.equal(v.take('water', 0), 0); assert.equal(v.take('water', -1), 0);
});

test('反应: what meets on a surface uses each other up, or becomes one', () => {
  let h = thing(soil), v = h.v; v.take('water', 2); v.take('fire', 1.5);
  near(v.on('water'), 0.5); assert.equal(v.on('fire'), 0); assert.deepEqual(h.log, ['vaporize→steam']);
  v.take('fire', 2); near(v.on('fire'), 1.5, 'what is left of the fire stays'); assert.equal(v.on('water'), 0);
  h = thing(soil); v = h.v; v.take('water', 3); v.take('ice', 0.5); assert.equal(v.on('water'), 0); near(v.on('ice'), 3.5, 'the whole puddle freezes'); assert.deepEqual(h.log, ['frozen']);
  v.take('water', 1); near(v.on('ice'), 3.5); near(v.on('water'), 1, 'water on ice just lies there until frost comes again'); v.take('ice', 0.1); near(v.on('ice'), 4.6);
  h = thing(soil); v = h.v; v.take('ice', 3); v.take('fire', 1); near(v.on('ice'), 1); near(v.on('water'), 2, 'a small fire leaves meltwater'); assert.deepEqual(h.log, ['melt']);
  h = thing(soil); v = h.v; v.take('ice', 2); v.take('fire', 3); assert.equal(v.on('ice'), 0); assert.equal(v.on('water'), 0); near(v.on('fire'), 0); assert.deepEqual(h.log, ['melt', 'vaporize→steam'], 'a big one boils the meltwater off as well');
  h = thing(soil); v = h.v; v.take('flora', 2); v.take('fire', 1); near(v.on('fire'), 3, 'what is green feeds the fire'); assert.equal(v.on('flora'), 0);
  v.take('flora', 2); near(v.on('fire'), 5, 'either way round'); assert.deepEqual(h.log, ['burning', 'burning']);
  h = thing(soil); v = h.v; v.take('water', 1); v.take('volt', 1); near(v.on('water'), 1); near(v.on('volt'), 1, 'no meeting: side by side'); assert.deepEqual(h.log, []);
  v.take('flora', 0.4); near(v.on('water'), 0.6); assert.deepEqual(h.log, ['bloom→seed']);
});

test('渗透 and 质变: the surplus goes in, and enough of it makes the thing something else', () => {
  const h = thing(cup), v = h.v;
  v.take('fire', 1); assert.equal(v.inside('fire'), 0); assert.equal(v.brewing, null, 'the surface took all of it'); v.take('fire', 2); near(v.inside('fire'), 2); near(v.progress('fire'), 2 / 3); assert.equal(v.brewing.turn.to, 'lamp:fire'); assert.equal(h.kind, 'cup');
  assert.equal(v.foresee('fire', 1).turn.to, 'lamp:fire'); assert.equal(v.foresee('fire', 0.5).turn, null); near(v.inside('fire'), 2, 'foreseeing changes nothing'); assert.deepEqual(h.log, []);
  v.take('fire', 1); assert.equal(h.kind, 'lamp:fire'); assert.equal(v.m.own, 'fire'); near(v.inside('fire'), 4, 'what clung to it joined the store'); assert.equal(v.on('fire'), 0); assert.equal(v.level, 1);
  v.take('fire', 4); v.take('fire', 1); near(v.inside('fire'), 9); assert.equal(v.level, 2); v.take('fire', 40); assert.equal(v.level, 3); near(v.inside('fire'), 20); assert.deepEqual(h.log, ['turn:lamp:fire', 'step:1>2', 'step:2>3']);
  // a cup that dries before it is full stays a cup
  const c = thing(cup); c.v.take('ice', 3); near(c.v.inside('ice'), 2); c.v.update(30); assert.equal(c.v.inside('ice'), 0); assert.equal(c.kind, 'cup');
  // a host may refuse
  const no = thing(cup); no.canTurn = () => false; no.v.take('volt', 9); assert.equal(no.kind, 'cup'); assert.equal(no.v.foresee('volt', 1).turn, null);
});

test('a turned thing lives on its store: proof against splashes, drained by what opposes it, and falls back when spent', () => {
  const h = thing(cup), v = h.v; v.take('fire', 4); h.log.length = 0;
  assert.equal(v.take('water', 0.5), 0, 'a splash beads off'); assert.equal(v.take('fire', 0.5), 0); assert.equal(v.on('water'), 0); assert.equal(v.take('fire', 0.5, true), 0.5, 'unless it is sure to stick'); near(v.inside('fire'), 4.5); v.in.fire = 4;
  v.take('water', 1); near(v.on('water'), 1, 'what it can hold only wets it'); near(v.inside('fire'), 4); assert.deepEqual(h.log, []);
  v.take('water', 4); near(v.inside('fire'), 2, 'half of the surplus got in and met the fire'); assert.deepEqual(h.log, ['vaporize*→steam']);
  assert.ok(v.foresee('water', 4).spent); v.take('water', 4); v.take('water', 4);
  assert.equal(h.kind, 'lamp:water', 'rain on a fire lamp: empty cup, then a water lamp'); assert.deepEqual(h.log.filter((l) => !l.startsWith('vap')), ['spent', 'turn:lamp:water']);
  // frost turns the water it keeps to ice: a water lamp freezes straight into an ice lamp; and steps are lost the way they were gained
  const w = thing(cup); w.v.take('water', 12); assert.equal(w.kind, 'lamp:water'); assert.equal(w.v.level, 2); w.v.take('ice', 4);
  assert.equal(w.kind, 'lamp:ice'); assert.ok(w.v.inside('ice') > 9); assert.equal(w.v.level, 2); assert.deepEqual(w.log, ['turn:lamp:water', 'step:1>2', 'frozen*', 'spent', 'turn:lamp:ice', 'step:1>2']);
  w.v.take('fire', 9); assert.equal(w.v.level, 1); assert.equal(w.kind, 'lamp:ice');
});

test('seeping and feeding: stone drinks slowly, fire eats into timber', () => {
  const s = thing(stone); s.v.take('water', 5); near(s.v.on('water'), 2, 'the rest runs off'); assert.equal(s.v.inside('water'), 0);
  for (let i = 0; i < 20; i++) s.v.update(0.1); near(s.v.inside('water'), 1); near(s.v.on('water'), 1); assert.equal(s.kind, 'stone');
  for (let i = 0; i < 30; i++) s.v.update(0.1); near(s.v.inside('water'), 2); assert.equal(s.kind, 'stone', 'one wetting is not enough'); s.v.take('water', 2);
  for (let i = 0; i < 25; i++) s.v.update(0.1); assert.equal(s.kind, 'spring');
  const w = thing(wood); assert.equal(w.v.take('volt', 5), 0, 'timber takes no lightning'); w.v.take('fire', 0.4); w.v.update(1); near(w.v.on('fire'), 0.9, 'a flame on timber grows'); near(w.v.inside('fire'), 1);
  w.v.take('water', 1); assert.equal(w.v.on('fire'), 0, 'doused'); w.v.update(5); near(w.v.inside('fire'), 1, 'but the char stays');
  w.v.take('fire', 1); for (let i = 0; i < 31; i++) w.v.update(0.1); assert.equal(w.kind, 'ash'); assert.deepEqual(w.log, ['vaporize→steam', 'turn:ash']);
});

// ── the exchange ──
const node = (x, z, mat, more = {}) => { const h = thing(mat); return Object.assign(h, { pos: { x, y: 0, z }, reach: 0.5, take: (el, u, src, how) => { h.how = how; h.from = src; return h.v.take(el, u, how === 'supply'); } }, more); };

test('release: a set amount at a point, shared by distance', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, soil)), b = ex.add(node(3, 0, soil)), c = ex.add(node(9, 0, soil));
  assert.equal(ex.release(0, 0, 0, 3, 'water', 4, 'me'), 2); near(a.v.on('water'), 4); near(b.v.on('water'), 4 * (1 - 0.75 * (2.5 / 3 - 0.4) / 0.6)); assert.equal(c.v.on('water'), 0); assert.equal(a.how, 'release'); assert.equal(a.from, 'me');
  ex.release(0, 0, 0, 3, 'ice', 1, null, { even: true, skip: (n) => n === a }); near(b.v.on('ice'), b.v.sum); assert.equal(a.v.on('ice'), 0);
});

test('contact: what clings is passed on to what touches, and the wind carries fire further', () => {
  const ex = new Exchange({ period: 0.5, carried: { fire: 1 }, drift: 3 }), gave = [];
  const hot = ex.add(node(0, 0, soil, { offers: (O) => { if (hot.v.on('fire') > 0.2) O.push('fire', 1); if (hot.v.on('water') > 0.2) O.push('water', 0.5); }, gave: (el, got, to) => gave.push(el + '>' + to.kind) }));
  const touching = ex.add(node(0.8, 0, wood)), near2 = ex.add(node(2.5, 0, wood)), behind = ex.add(node(-2.5, 0, wood));
  hot.v.take('fire', 3); ex.step(0.4); assert.equal(touching.v.on('fire'), 0, 'not before the round is due'); ex.step(0.2);
  near(touching.v.on('fire'), 1); assert.equal(near2.v.on('fire'), 0); assert.deepEqual(gave, ['fire>wood']);
  ex.wind.x = 1; ex.step(0.5); assert.ok(near2.v.on('fire') > 0, 'downwind it jumps the gap'); assert.equal(behind.v.on('fire'), 0, 'upwind it does not');
  hot.gives = (b) => b !== touching; touching.v.clear(); ex.step(0.5); assert.equal(touching.v.on('fire'), 0);
  ex.remove(near2); near2.v.clear(); ex.step(0.5); assert.equal(near2.v.on('fire'), 0); assert.ok(!ex.nodes.includes(near2));
});

test('supply: the world keeps giving to whatever it reaches', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, cup)), b = ex.add(node(5, 0, cup, { roof: true }));
  const rain = ex.supply({ el: 'water', units: 1, every: 2, reach: (n) => (n.roof ? 0 : 1), by: 'rain' });
  for (let i = 0; i < 200; i++) { ex.step(0.1); a.v.update(0.1); b.v.update(0.1); }
  assert.equal(a.kind, 'lamp:water'); assert.equal(a.how, 'supply'); assert.equal(a.from, 'rain'); assert.equal(b.kind, 'cup'); assert.ok(b.v.empty);
  rain.off = true; const was = a.v.sum; for (let i = 0; i < 50; i++) ex.step(0.1); assert.equal(a.v.sum, was);
});

test('a thing that is not round, and the ground that is everywhere', () => {
  const ex = new Exchange(), ground = ex.add({ pos: { x: 0, y: 0, z: 0 }, distTo: (x, y) => y, got: [], take(el, u, src, how, at) { this.got.push([how, at.x ?? at.pos.x, +u.toFixed(2)]); return u; } });
  const beam = ex.add(Object.assign(node(0, 0, wood), { distTo: (x, y, z) => Math.hypot(Math.max(Math.abs(x) - 4, 0), y, z) }));
  ex.release(30, 0, 5, 2, 'fire', 2); assert.deepEqual(ground.got, [['release', 30, 2]]); assert.equal(beam.v.on('fire'), 0);
  ex.release(4.5, 0, 0, 1, 'fire', 2); assert.ok(beam.v.on('fire') > 0, 'the end of the beam is within reach');
  const ball = ex.add(node(-20, 0.4, soil, { reach: 0.5, offers: (O) => O.push('water', 0.5) })); ground.got.length = 0; ex.step(0.5);
  assert.deepEqual(ground.got, [['contact', -20, 0.5]], 'what rolls on the ground leaves its mark there');
});

test('drawing is finite and spending a core can lower its level or empty it; previews own their layers', () => {
  const h = thing(lamp('volt')), v = h.v;
  v.take('volt', 10); v.take('water', 4);
  const dry = v.foresee('water', 2);
  near(dry.out.water, 1); near(dry.in.water, 2.5); dry.out.water = 0;
  near(v.draw('water', 2), 1); near(v.draw('water', 3), 0); near(v.draw('water', 1, true), 1);
  near(v.inside('water'), 0.5); near(v.inside('volt'), 10);
  near(v.draw('volt', 3, true), 3); assert.equal(v.level, 1);
  near(v.draw('volt', Infinity, true), 7); assert.equal(h.kind, 'cup');
  near(v.draw('volt', -1, true), 0); assert.equal(h.log.filter((s) => s === 'spent').length, 1);
});

test('a contact front travels one edge per round in either insertion order; the parent alone takes releases and supplies', () => {
  for (const reversed of [false, true]) {
    const ex = new Exchange(), nodes = [0, 1, 2].map((x) => ({
      pos: { x, y: 0, z: 0 }, reach: 0.51, contactOnly: true, stock: x === 0 ? 2 : 0,
      offers(a) { if (this.stock) a.push('water', this.stock); },
      gives(b) { return b.pos.x > x; },
      take(el, u, src, how) { assert.equal(how, 'contact'); this.stock += u; return u; },
      gave(el, u) { this.stock -= u; },
    }));
    for (const a of reversed ? nodes.slice().reverse() : nodes) ex.add(a);
    ex.supply({ el: 'water', every: 0.5, units: 4 });
    assert.equal(ex.release(0, 0, 0, 4, 'water', 2), 0);
    ex.step(0.5); assert.deepEqual(nodes.map((n) => n.stock), [0, 2, 0]);
    ex.step(0.5); assert.deepEqual(nodes.map((n) => n.stock), [0, 0, 2]);
  }
});

test('an offer can be spent only once even when several neighbours touch the giver', () => {
  const ex = new Exchange(), pos = { x: 1, y: 1, z: 1 };
  let left = 1.25, total = 0;
  ex.add({ pos, offers(a) { a.push('fire', 1); }, portion() { return left; }, gave(el, got) { left -= got; } });
  for (let i = 0; i < 4; i++) ex.add({ pos, take(el, got) { total += got; return got; } });
  ex.step(0.5); near(total, 1.25); near(left, 0);
});

console.log(`evolve: all ${n} tests passed`);
