// Framework test — the combination rules, with a made-up catalogue that belongs to no game. Plain node, no browser:
//   node tools/test/combine.mjs
import assert from 'node:assert/strict';
import { Recipes, elem, isElem, elemOf, join, split, atoms, isCompound } from '../../packages/gameplay/src/combine/recipes.js';
import { Blueprint, assemble, Bench, blueprintOf } from '../../packages/gameplay/src/combine/blueprint.js';
import { soak, dry, thirsts, soakLevel } from '../../packages/gameplay/src/combine/soak.js';

let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok    ' + name); };

// a toy world: two towers, a wall, a ball, three elements
const CAT = { red: { tags: ['tower'], cost: 50, hue: 'red' }, blue: { tags: ['tower'], cost: 40, hue: 'blue' }, wall: { tags: ['solid'], cost: 10 }, ball: { tags: ['solid', 'loose'], cost: 8 }, keep: { tags: ['solid'], cost: 70 }, '@hot': { cost: 20 }, '@cold': { cost: 20 }, '@wet': { cost: 5 } };
const book = () => new Recipes({ describe: (t) => CAT[t] })
  .rule({ id: 'twin', base: '#tower', add: '#tower', when: (a, b, x, y) => x !== y, make: (a, b) => ({ tags: ['twin'], hues: [a.hue, b.hue] }) })
  .rule({ id: 'steep', base: '#solid', add: '@', need: 3, fee: -2, make: (a, b, m) => ({ tags: ['steeped'], carries: elemOf(m.add) }) })
  .rule({ id: 'quick', base: 'ball', add: '@', need: 1, make: (a, b, m) => ({ tags: ['steeped', 'loose'], carries: elemOf(m.add) }) })
  .rule({ id: 'keep', base: 'wall', add: 'wall', out: 'keep', fee: 50 })
  .rule({ id: 'gild', base: '#twin', add: '@hot', ordered: true, fee: 5 })
  .rule({ id: 'mount', base: 'wall', add: '#tower', ordered: true, out: (b, a) => a + '+' + b })   // a tower put on a wall is that tower with a wall, however it is written
  .rule({ id: 'tower-on-wall', base: '#tower', add: 'wall', ordered: true, make: (a) => ({ tags: ['raised'], hue: a.hue }) });

test('terms: elements, compounds, brackets', () => {
  assert.equal(elem('hot'), '@hot'); assert.ok(isElem('@hot')); assert.ok(!isElem('red')); assert.equal(elemOf('@hot'), 'hot'); assert.equal(elemOf('red'), null);
  assert.equal(join('red', 'blue'), 'red+blue'); assert.equal(join('red+blue', '@hot'), 'red+blue+@hot'); assert.equal(join('red', 'blue+@hot'), 'red+(blue+@hot)');
  assert.deepEqual(split('red+blue+@hot'), ['red+blue', '@hot']); assert.deepEqual(split('red+(blue+@hot)'), ['red', 'blue+@hot']); assert.equal(split('red'), null);
  assert.ok(isCompound('a+b')); assert.ok(!isCompound('a')); assert.deepEqual(atoms('a+(b+@c)+d'), ['a', 'b', '@c', 'd']);
});

test('a rule takes a pair by tag, and names the result as their compound', () => {
  const b = book(), m = b.combine('red', 'blue');
  assert.equal(m.out, 'red+blue'); assert.equal(m.rule.id, 'twin'); assert.equal(m.cost, 40); assert.equal(m.swapped, false);
  assert.equal(b.combine('blue', 'red').out, 'blue+red');
  assert.equal(b.combine('red', 'red'), null, 'the rule\'s own `when` has the last word');
  assert.equal(b.combine('red', 'ball'), null); assert.equal(b.combine('nothing', 'red'), null); assert.equal(b.combine('red', 'nothing'), null);
});

test('the more exact rule wins; among equals the first written', () => {
  const b = book();
  assert.equal(b.combine('wall', '@hot').rule.id, 'steep'); assert.equal(b.combine('ball', '@hot').rule.id, 'quick');
  const two = new Recipes({ describe: (t) => CAT[t] }).rule({ id: 'a', base: '#solid', add: '@' }).rule({ id: 'b', base: '#solid', add: '@' });
  assert.equal(two.combine('wall', '@hot').rule.id, 'a');
  const sel = new Recipes({ describe: (t) => CAT[t] }).rule({ id: 'any', base: '*', add: '*' }).rule({ id: 'list', base: ['red', 'blue'], add: (t, i) => i.cost < 10 });
  assert.equal(sel.combine('red', 'ball').rule.id, 'list'); assert.equal(sel.combine('red', 'wall').rule.id, 'any'); assert.equal(sel.combine('red', '@hot'), null, '* takes no element');
});

test('two pieces may meet either way unless the rule is ordered; an element is only ever added', () => {
  const b = book();
  const m = b.combine('blue', 'wall'); assert.equal(m.rule.id, 'tower-on-wall'); assert.equal(m.out, 'blue+wall');
  const w = b.combine('wall', 'blue'); assert.equal(w.rule.id, 'mount'); assert.equal(w.out, 'blue+wall', 'a rule may spell its result itself'); assert.equal(w.cost, 40);
  assert.equal(b.combine('@hot', 'wall').out, 'wall+@hot', 'element first: the piece is still the base'); assert.equal(b.combine('@hot', '@cold'), null);
  const sw = new Recipes({ describe: (t) => CAT[t] }).rule({ id: 'x', base: 'wall', add: '#tower' }).combine('red', 'wall');
  assert.ok(sw.swapped); assert.equal(sw.base, 'wall'); assert.equal(sw.add, 'red'); assert.equal(sw.out, 'wall+red'); assert.equal(sw.cost, 10, 'the cost is that of what was put down');
});

test('named results come from the catalogue; made-up ones are built by the rule', () => {
  const b = book();
  assert.equal(b.combine('wall', 'wall').out, 'keep'); assert.equal(b.cost('keep'), 70); assert.equal(b.combine('wall', 'wall').cost, 60);
  const t = b.info('red+blue'); assert.deepEqual(t.tags, ['twin']); assert.deepEqual(t.hues, ['red', 'blue']); assert.equal(t.cost, 90); assert.equal(t.base, 'red'); assert.equal(t.add, 'blue');
  assert.equal(b.info('wall+@hot').carries, 'hot'); assert.equal(b.cost('wall+@hot'), 28, 'base + element + fee');
  assert.equal(b.info('red+ball'), undefined); assert.equal(b.info('blue+red+@cold'), undefined, 'no rule puts cold to a twin');
  const ghost = new Recipes({ describe: (t) => CAT[t] }).rule({ base: 'wall', add: 'ball', out: 'nowhere' });
  assert.equal(ghost.combine('wall', 'ball'), null, 'a result nobody can describe is no result');
});

test('what was made can be added to again, by its own tags', () => {
  const b = book(), m = b.combine('red+blue', '@hot');
  assert.equal(m.rule.id, 'gild'); assert.equal(m.out, 'red+blue+@hot'); assert.equal(m.cost, 25); assert.equal(b.cost('red+blue+@hot'), 115);
  assert.equal(b.combine('red+blue', 'red'), null, 'a twin is no longer a tower');
  assert.equal(b.combine('wall+@hot', '@cold'), null, 'steeped once');
});

test('reach: everything the stock can make', () => {
  const b = book(), r = b.reach(['red', 'blue', 'wall', 'ball', '@hot', '@cold'], 2);
  for (const k of ['red+blue', 'blue+red', 'keep', 'wall+@hot', 'ball+@cold', 'red+blue+@hot', 'red+wall', 'keep+@hot']) assert.ok(r.has(k), k);
  assert.ok(!r.has('red')); assert.equal(r.get('red+blue+@hot').depth, 2); assert.deepEqual([r.get('keep').base, r.get('keep').add], ['wall', 'wall']);
  assert.ok(!b.reach(['red', 'blue', '@hot'], 1).has('red+blue+@hot'));
  assert.deepEqual(b.options('red', ['blue', 'wall', 'ball', '@hot']).map((m) => m.out), ['red+blue', 'red+wall']); assert.ok(b.takes('ball', ['@wet'])); assert.ok(!b.takes('red', ['ball']));
});

test('a blueprint is worked out by the same book, step by step', () => {
  const b = book(), bp = Blueprint.of('red+blue+@hot');
  assert.equal(bp.base, 'red'); assert.deepEqual(bp.adds, ['blue', '@hot']); assert.equal(String(bp), 'red+blue+@hot'); assert.deepEqual(bp.parts, ['red', 'blue', '@hot']);
  const w = assemble(b, bp); assert.ok(w.ok); assert.equal(w.out, 'red+blue+@hot'); assert.equal(w.steps.length, 2); assert.equal(w.cost, 115);
  // by hand in the field: the same answers, one addition at a time
  let cur = 'red', paid = b.cost('red'); for (const add of bp.adds) { const m = b.combine(cur, add); paid += m.cost; cur = m.out; } assert.equal(cur, w.out); assert.equal(paid, w.cost);
  const k = assemble(b, new Blueprint('wall', ['wall'])); assert.equal(k.out, 'keep'); assert.equal(k.cost, 70);
  const bad = assemble(b, new Blueprint('red', ['blue', '@cold'])); assert.ok(!bad.ok); assert.equal(bad.stuck, 2); assert.equal(bad.out, 'red+blue');
  assert.equal(assemble(b, new Blueprint('@hot', [])).stuck, 0); assert.ok(assemble(b, Blueprint.of('ball')).ok); assert.ok(new Blueprint().empty);
});

test('the bench: put, take, and what the stock can still add', () => {
  const b = book(), bench = new Bench(b, ['red', 'blue', 'wall', 'ball', '@hot', '@cold'], 2);
  assert.equal(bench.out, null); assert.equal(bench.can('@hot'), null, 'an element is no base'); assert.equal(bench.can('red'), 'base');
  assert.equal(bench.put('red'), 'base'); assert.equal(bench.out, 'red'); assert.ok(!bench.made);
  assert.deepEqual(bench.offers().filter((o) => o.can).map((o) => o.term), ['blue', 'wall']);
  assert.equal(bench.put('ball'), null); assert.equal(bench.put('blue').out, 'red+blue'); assert.ok(bench.made); assert.equal(bench.cost, 90);
  assert.equal(bench.put('@cold'), null); assert.equal(bench.put('@hot').out, 'red+blue+@hot'); assert.ok(bench.full); assert.equal(bench.can('@hot'), null);
  bench.take(2); assert.equal(bench.out, 'red+blue'); bench.take(1); assert.equal(bench.out, 'red'); bench.take(0); assert.equal(bench.out, null);
  bench.load(Blueprint.of('wall+@cold')); assert.equal(bench.out, 'wall+@cold'); assert.equal(String(bench.bp), 'wall+@cold');
  bench.load(Blueprint.of('keep+@hot')); assert.equal(bench.out, null, 'not in stock: nothing is laid');
});

test('soaking: enough of an element brings a rule about by itself', () => {
  const b = book(), wall = { kind: 'wall' };
  assert.deepEqual(thirsts(b, 'wall', ['hot', 'cold']).map((t) => [t.el, t.need]), [['hot', 3], ['cold', 3]]); assert.deepEqual(thirsts(b, 'red', ['hot']), []);
  assert.equal(soak(b, wall, 'hot'), null); assert.equal(soak(b, wall, 'cold'), null); assert.equal(soakLevel(b, wall).k, 1 / 3);
  assert.equal(soak(b, wall, 'hot'), null); assert.equal(soakLevel(b, wall).el, 'hot');
  const m = soak(b, wall, 'hot'); assert.equal(m.out, 'wall+@hot'); assert.equal(wall.soaked, null, 'the slate is clean for whatever it becomes');
  const ball = { kind: 'ball' }; assert.equal(soak(b, ball, 'wet').out, 'ball+@wet');
  const twin = { kind: 'red+blue' }; assert.equal(soak(b, twin, 'hot', 99), null, 'a rule without `need` only answers a deliberate act'); assert.equal(twin.soaked, undefined);
  const w2 = { kind: 'wall' }; soak(b, w2, 'hot', 2); dry(w2, 4, 0.25); assert.equal(w2.soaked.hot, 1); dry(w2, 4, 0.25); assert.equal(w2.soaked, null); assert.equal(soakLevel(b, w2).el, null);
});

test('a compound can be given a name: the ready-made thing is then a blueprint of simpler ones', () => {
  // a base and a head make a tower; the two towers of the toy world are what that rule makes of a head of each colour
  const C = { base: { cost: 10, body: 'post' }, wall: { tags: ['solid'], cost: 10 }, '@hot': { cost: 20, hue: 'red' }, '@cold': { cost: 20, hue: 'blue' }, '@wet': { cost: 5 } };
  const b = new Recipes({ describe: (t) => C[t] })
    .rule({ id: 'tower', base: 'base', add: ['@hot', '@cold'], need: 2, make: (a, e) => ({ tags: ['tower'], body: a.body, hue: e.hue, cost: e.hue === 'red' ? 50 : 40 }) })
    .rule({ id: 'twin', base: '#tower', add: '#tower', when: (a, c, x, y) => x !== y, make: (a, c) => ({ tags: ['twin'], hues: [a.hue, c.hue] }) })
    .rule({ id: 'gild', base: ['#tower', '#twin'], add: '@wet', fee: 5, make: (a) => ({ ...a, tags: ['gilt'], cost: undefined }) })
    .name('base+@hot', 'red').name('base+@cold', 'blue').name('red+blue', 'purple');
  assert.equal(b.combine('base', '@hot').out, 'red', 'the book calls the result by its name');
  assert.equal(b.info('red').hue, 'red'); assert.deepEqual(b.info('red').tags, ['tower']); assert.equal(b.cost('red'), 50); assert.equal(b.info('red').base, 'base'); assert.equal(b.info('red').add, '@hot');
  assert.equal(b.info('base+@hot'), b.info('red'), 'the spelling is the same thing');
  assert.equal(b.combine('red', 'blue').out, 'purple'); assert.equal(b.combine('blue', 'red').out, 'blue+red'); assert.equal(b.cost('purple'), 90);
  assert.equal(b.combine('base+@hot', 'base+@cold').out, 'purple', 'however it is spelt');
  assert.equal(b.combine('purple', '@wet').out, 'purple+@wet'); assert.equal(b.cost('purple+@wet'), 100);
  assert.equal(b.norm('base+@hot+(base+@cold)+@wet'), 'purple+@wet'); assert.equal(b.spell('purple+@wet'), 'base+@hot+(base+@cold)+@wet'); assert.equal(b.spell('wall'), 'wall');
  assert.deepEqual(b.atoms('purple'), ['base', '@hot', 'base', '@cold']); assert.deepEqual(b.parts('purple'), ['red', 'blue']); assert.equal(b.parts('base'), null);
  const bp = blueprintOf(b, 'purple+@wet'); assert.equal(bp.base, 'base'); assert.deepEqual(bp.adds, ['@hot', 'blue', '@wet']);
  const w = assemble(b, bp); assert.ok(w.ok); assert.equal(w.out, 'purple+@wet'); assert.equal(w.cost, 100);
  assert.equal(String(blueprintOf(b, 'wall')), 'wall');
  // soaking brings a named thing about like any other
  const post = { kind: 'base' }; assert.equal(soak(b, post, 'hot'), null); assert.equal(soak(b, post, 'hot').out, 'red');
  // the bench: names in stock are shortcuts, and a game may forbid a result
  const bench = new Bench(b, ['base', 'red', 'blue', '@hot', '@cold', '@wet'], 3, (t) => !b.atoms(t).includes('@cold'));
  bench.put('base'); assert.equal(bench.can('@cold'), null, 'not allowed'); assert.equal(bench.put('@hot').out, 'red'); assert.equal(bench.can('blue'), null); assert.equal(bench.put('@wet').out, 'red+@wet');
  const free = new Bench(b, ['base', 'red', 'blue', '@hot', '@cold', '@wet'], 3); free.load(blueprintOf(b, 'purple+@wet')); assert.equal(free.out, 'purple+@wet'); assert.equal(String(free.bp), 'base+@hot+blue+@wet');
  const r = b.reach(['base', '@hot', '@cold', '@wet'], 3); assert.ok(r.has('red') && r.has('blue') && r.has('red+@wet')); assert.ok(!r.has('purple'), 'only what the stock itself can be put to');
});

console.log(`combine: all ${n} tests passed`);
