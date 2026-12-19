// Framework test — elemental evolution, with made-up materials that belong to no game. Plain node, no browser:
//   node tools/test/evolve.mjs
import assert from 'node:assert/strict';
import { Aura } from '../../packages/gameplay/src/elements/aura.js';
import { meeting } from '../../packages/gameplay/src/elements/reactions.js';
import { material, Material } from '../../packages/gameplay/src/evolve/material.js';
import { Source, Vessel } from '../../packages/gameplay/src/evolve/vessel.js';
import { Exchange } from '../../packages/gameplay/src/evolve/exchange.js';

let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok    ' + name); };
const portion = (el, units) => new Source('fixture', el, 1).produce(units);
const feed = (v, el, units) => v.take(portion(el, units));
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what || ''} ${a} ≠ ${b}`);

// a toy world: a cup that drinks anything and becomes what it drank, the lamp it becomes, slow stone, timber, plain ground
const ELS = ['fire', 'water', 'ice', 'flora', 'volt'];
const cup = material('cup', { hold: 1, fade: 0.1, pour: 1, store: 20, leak: 0.1, turns: ELS.map((el) => ({ el, at: 3, to: 'lamp:' + el })) });
const lamp = (el) => material('lamp:' + el, { own: el, intake: { steam: 0 }, hold: { [el]: 0, _: 1 }, fade: 0.1, pour: { [el]: 1, _: 0.5 }, store: 20, steps: [9, 17], spent: 'cup', proof: 1 });
const stone = material('stone', { hold: 2, fade: 0, seep: 0.5, store: 6, turns: [{ el: 'water', at: 3, to: 'spring' }] });
const wood = material('wood', { intake: { fire: 1, water: 1, _: 0 }, hold: 1, fade: { fire: 0, _: 0.25 }, seep: { fire: 1 }, fuel: new Source('wood', 'fire', 1.5), store: 9, turns: [{ el: 'fire', at: 4, to: 'ash' }] });
const soil = material('soil', { hold: { wind: 0, stone: 0, _: 6 }, fade: 0.3, creep: { fire: 0.5 } });
/** a host that does what a game would: swaps materials on a turn, writes everything down */
const thing = (mat) => { const h = { log: [], kind: mat.name }; h.v = new Vessel(h, mat);
  h.onTurn = (t, v) => { h.log.push('turn:' + t.to); h.kind = t.to; if (t.to.startsWith('lamp:')) v.become(lamp(t.el)); };
  h.onSpent = (v) => { h.log.push('spent'); h.kind = v.m.spent; v.become(cup); };
  h.onStep = (lv, was) => h.log.push(`step:${was}>${lv}`); h.onReact = (rx, d) => { h.log.push(`${rx}${d.inside ? '*' : ''}${d.product ? '→' + d.product : ''}`); h.last = d; }; return h; };

test('a material: one number for all elements, or one each', () => {
  assert.ok(cup instanceof Material); assert.equal(cup.hold('fire'), 1); assert.equal(wood.fade('fire'), 0); assert.equal(wood.fade('water'), 0.25); assert.equal(wood.seep('water'), 0);
  assert.ok(wood.takes('fire')); assert.ok(!wood.takes('volt')); assert.ok(material('rock', { intake: { wind: 0 } }).takes('fire')); assert.ok(!material('rock', { intake: { wind: 0 } }).takes('wind'));
  assert.ok(cup.lets('fire')); assert.ok(!soil.lets('fire'), 'nothing gets into plain ground'); assert.ok(stone.lets('water')); assert.ok(wood.lets('fire')); assert.ok(!wood.lets('water'));
  assert.equal(soil.creep('fire'), 0.5); assert.equal(soil.creep('water'), 0); assert.equal(soil.hold('wind'), 0); assert.equal(soil.hold('ice'), 6);
  assert.equal(cup.turn('ice').to, 'lamp:ice'); assert.equal(stone.turn('fire'), undefined); assert.equal(cup.with('big', { hold: 5 }).hold('fire'), 5); assert.equal(cup.with('big', { hold: 5 }).store, 20);
});

test('meetings: who uses up whom, what one becomes, what wind and stone do to anything', () => {
  assert.equal(meeting('fire', 'water').rx, 'vaporize'); assert.equal(meeting('water', 'fire'), meeting('fire', 'water')); assert.equal(meeting('fire', 'ice').leaves, 'water');
  assert.equal(meeting('fire', 'water').leaves, 'steam', 'what a meeting leaves is an element again'); assert.equal(meeting('ice', 'steam').leaves, 'water'); assert.equal(meeting('steam', 'fire'), null);
  assert.ok(meeting('wind', 'fire').moves); assert.equal(meeting('ice', 'wind'), meeting('wind', 'fire'), 'wind does the same to everything'); assert.ok(meeting('stone', 'volt').fixes); assert.equal(meeting('wind', 'stone'), null); assert.equal(meeting('wind', 'wind'), null);
  assert.ok(meeting('ice', 'water').turns); assert.ok(meeting('fire', 'flora').both); assert.equal(meeting('volt', 'water').rx, 'charged'); assert.equal(meeting('fire', 'fire'), null);
});

test('量变: the surface takes what it can hold, and it fades', () => {
  const h = thing(soil), v = h.v;
  assert.equal(feed(v, 'water', 2), 2); assert.equal(v.on('water'), 2); assert.equal(v.wears, 'water'); feed(v, 'water', 9); assert.equal(v.on('water'), 6, 'no more than it holds');
  assert.equal(v.inside('water'), 0); assert.equal(v.keeps, null); v.update(10); near(v.on('water'), 3); v.update(20); assert.ok(v.bare); assert.ok(v.empty);
  assert.equal(feed(v, 'water', 0), 0); assert.throws(() => feed(v, 'water', -1));
});

test('反应: what meets on a surface uses each other up, or becomes one', () => {
  let h = thing(soil), v = h.v; feed(v, 'water', 2); feed(v, 'fire', 1.5);
  near(v.on('water'), 0.5); assert.equal(v.on('fire'), 0); near(v.on('steam'), 1.5, 'the steam lies where they met'); assert.deepEqual(h.log, ['vaporize']);
  feed(v, 'fire', 2); near(v.on('fire'), 1.5, 'what is left of the fire stays'); assert.equal(v.on('water'), 0); near(v.on('steam'), 2);
  h = thing(soil); v = h.v; feed(v, 'water', 3); feed(v, 'ice', 0.5); assert.equal(v.on('water'), 0); near(v.on('ice'), 3.5, 'the whole puddle freezes'); assert.deepEqual(h.log, ['frozen']);
  feed(v, 'water', 1); near(v.on('ice'), 3.5); near(v.on('water'), 1, 'water on ice just lies there until frost comes again'); feed(v, 'ice', 0.1); near(v.on('ice'), 4.6);
  h = thing(soil); v = h.v; feed(v, 'ice', 3); feed(v, 'fire', 1); near(v.on('ice'), 1); near(v.on('water'), 2, 'a small fire leaves meltwater'); assert.deepEqual(h.log, ['melt']);
  h = thing(soil); v = h.v; feed(v, 'ice', 2); feed(v, 'fire', 3); assert.equal(v.on('ice'), 0); assert.equal(v.on('water'), 0); near(v.on('fire'), 0); near(v.on('steam'), 2); assert.deepEqual(h.log, ['melt', 'vaporize'], 'a big one boils the meltwater off as well: one meeting sets off the next');
  h = thing(soil); v = h.v; feed(v, 'flora', 2); feed(v, 'fire', 1); near(v.on('fire'), 3, 'what is green feeds the fire'); assert.equal(v.on('flora'), 0);
  feed(v, 'flora', 2); near(v.on('fire'), 5, 'either way round'); assert.deepEqual(h.log, ['burning', 'burning']);
  h = thing(soil); v = h.v; feed(v, 'water', 1); feed(v, 'volt', 1); near(v.on('water'), 1); near(v.on('volt'), 1, 'coexistence preserves both'); assert.deepEqual(h.log, ['charged']);
  feed(v, 'flora', 0.4); near(v.on('water'), 0.6); assert.deepEqual(h.log, ['charged', 'bloom→seed']);
});

test('渗透 and 质变: the surplus goes in, and enough of it makes the thing something else', () => {
  const h = thing(cup), v = h.v;
  feed(v, 'fire', 1); assert.equal(v.inside('fire'), 0); assert.equal(v.brewing, null, 'the surface took all of it'); feed(v, 'fire', 2); near(v.inside('fire'), 2); near(v.progress('fire'), 2 / 3); assert.equal(v.brewing.turn.to, 'lamp:fire'); assert.equal(h.kind, 'cup');
  assert.equal(v.foresee('fire', 1).turn.to, 'lamp:fire'); assert.equal(v.foresee('fire', 0.5).turn, null); near(v.inside('fire'), 2, 'foreseeing changes nothing'); assert.deepEqual(h.log, []);
  feed(v, 'fire', 1); assert.equal(h.kind, 'lamp:fire'); assert.equal(v.m.own, 'fire'); near(v.inside('fire'), 4, 'what clung to it joined the store'); assert.equal(v.on('fire'), 0); assert.equal(v.level, 1);
  feed(v, 'fire', 4); feed(v, 'fire', 1); near(v.inside('fire'), 9); assert.equal(v.level, 2); feed(v, 'fire', 40); assert.equal(v.level, 3); near(v.inside('fire'), 20); assert.deepEqual(h.log, ['turn:lamp:fire', 'step:1>2', 'step:2>3']);
  // a cup that dries before it is full stays a cup
  const c = thing(cup); feed(c.v, 'ice', 3); near(c.v.inside('ice'), 2); c.v.update(30); assert.equal(c.v.inside('ice'), 0); assert.equal(c.kind, 'cup');

});

test('a turned thing lives on its store: proof against splashes, drained by what opposes it, and falls back when spent', () => {
  const h = thing(cup), v = h.v; feed(v, 'fire', 4); h.log.length = 0;
  assert.equal(feed(v, 'water', 0.5), 0, 'a splash beads off'); assert.equal(feed(v, 'fire', 0.5), 0); assert.equal(v.on('water'), 0); assert.equal(v.take(portion('fire', 0.5), { how: 'supply' }), 0, 'the source cannot bypass proof'); near(v.inside('fire'), 4);
  feed(v, 'water', 1); near(v.on('water'), 1, 'what it can hold only wets it'); near(v.inside('fire'), 4); assert.deepEqual(h.log, []);
  feed(v, 'water', 4); near(v.inside('fire'), 2, 'half of the surplus got in and met the fire'); assert.deepEqual(h.log, ['vaporize*→steam']);
  assert.ok(v.foresee('water', 4).spent); feed(v, 'water', 4); feed(v, 'water', 4);
  assert.equal(h.kind, 'lamp:water', 'rain on a fire lamp: empty cup, then a water lamp'); assert.deepEqual(h.log.filter((l) => !l.startsWith('vap')), ['spent', 'turn:lamp:water']);
  // frost turns the water it keeps to ice: a water lamp freezes straight into an ice lamp; and steps are lost the way they were gained
  const w = thing(cup); feed(w.v, 'water', 12); assert.equal(w.kind, 'lamp:water'); assert.equal(w.v.level, 2); feed(w.v, 'ice', 4);
  assert.equal(w.kind, 'lamp:ice'); assert.ok(w.v.inside('ice') > 9); assert.equal(w.v.level, 2); assert.deepEqual(w.log, ['turn:lamp:water', 'step:1>2', 'frozen*', 'spent', 'turn:lamp:ice', 'step:1>2']);
  feed(w.v, 'fire', 9); assert.equal(w.v.level, 1); assert.equal(w.kind, 'lamp:ice');
});

test('seeping and feeding: stone drinks slowly, fire eats into timber', () => {
  const s = thing(stone); feed(s.v, 'water', 5); near(s.v.on('water'), 2, 'the rest runs off'); assert.equal(s.v.inside('water'), 0);
  for (let i = 0; i < 20; i++) s.v.update(0.1); near(s.v.inside('water'), 1); near(s.v.on('water'), 1); assert.equal(s.kind, 'stone');
  for (let i = 0; i < 30; i++) s.v.update(0.1); near(s.v.inside('water'), 2); assert.equal(s.kind, 'stone', 'one wetting is not enough'); feed(s.v, 'water', 2);
  for (let i = 0; i < 25; i++) s.v.update(0.1); assert.equal(s.kind, 'spring');
  const w = thing(wood); assert.equal(feed(w.v, 'volt', 5), 0, 'timber takes no lightning'); feed(w.v, 'fire', 0.4); for (let i = 0; i < 100; i++) w.v.update(0.01); near(w.v.on('fire'), 0.9, 'a flame on timber grows'); near(w.v.inside('fire'), 1);
  feed(w.v, 'water', 1); assert.equal(w.v.on('fire'), 0, 'doused'); w.v.update(5); near(w.v.inside('fire'), 1, 'but the char stays');
  feed(w.v, 'fire', 1); for (let i = 0; i < 31; i++) w.v.update(0.1); assert.equal(w.kind, 'ash'); assert.deepEqual(w.log, ['vaporize→steam', 'turn:ash']);
});

test('what a meeting leaves is an element again: it stays if the matter can carry it, else it is handed back', () => {
  let h = thing(soil), v = h.v; feed(v, 'water', 2); feed(v, 'fire', 2); near(v.on('steam'), 2); assert.equal(v.wears, 'steam');
  feed(v, 'ice', 0.5); near(v.on('steam'), 1, 'frost wrings the water back out of steam'); near(v.on('water'), 1); assert.equal(v.on('ice'), 0); assert.deepEqual(h.log, ['vaporize', 'condense']);
  feed(v, 'ice', 2); assert.equal(v.on('steam'), 0); near(v.on('ice'), 2.5, 'more frost freezes what had rained already, and wrings out the rest of the cloud'); near(v.on('water'), 1); feed(v, 'ice', 0.1); assert.equal(v.on('water'), 0, 'steam → water → ice, each step from the same table');
  h = thing(lamp('fire')); feed(h.v, 'fire', 6); feed(h.v, 'water', 5); assert.deepEqual(h.log, ['vaporize*→steam'], 'a lamp cannot keep steam: it is the world\'s'); assert.equal(h.last.product, 'steam'); near(h.last.amount, 2); assert.equal(h.v.inside('steam'), 0);
});

test('wind moves, stone fixes: they act on what lies open as they arrive, and do not stay', () => {
  let h = thing(soil), v = h.v; feed(v, 'fire', 3); feed(v, 'wind', 1); near(v.on('fire'), 1, 'one of wind lifts two'); assert.equal(v.on('wind'), 0); assert.deepEqual(h.log, ['swirl→scatter']); assert.equal(h.last.with, 'fire'); near(h.last.amount, 2);
  feed(v, 'wind', 5); assert.equal(v.on('fire'), 0); assert.equal(v.on('wind'), 0, 'and the rest of it blows over'); near(h.last.amount, 1);
  h = thing(soil); v = h.v; feed(v, 'water', 4); feed(v, 'volt', 1); feed(v, 'stone', 1); near(v.on('water'), 2); near(v.on('volt'), 1, 'it had nothing left for the lightning'); assert.deepEqual(h.log, ['charged', 'crystal→crystal']); assert.equal(h.last.with, 'water'); near(h.last.amount, 2);
  feed(v, 'stone', 9); assert.equal(v.on('water'), 0); assert.equal(v.on('volt'), 0); assert.equal(h.log.length, 4, 'one crystal for each thing that lay there');
  // a cup drinks wind like anything else — and wind that already lies somewhere does nothing to what comes after it
  h = thing(cup); v = h.v; feed(v, 'wind', 1); near(v.on('wind'), 1); feed(v, 'fire', 1); near(v.on('fire'), 1); near(v.on('wind'), 1); assert.deepEqual(h.log, []);
  feed(v, 'wind', 4); assert.deepEqual(h.log, ['swirl→scatter'], 'more of it arriving does'); assert.equal(v.on('fire'), 0); near(v.inside('wind'), 3.5, 'and the rest of it is drunk');
  // neither gets at what is inside
  h = thing(lamp('water')); feed(h.v, 'water', 6); feed(h.v, 'stone', 6); near(h.v.inside('water'), 6); assert.deepEqual(h.log, []);
});

test('temper: what a turned thing keeps besides its own element', () => {
  const h = thing(cup), v = h.v; assert.equal(v.temper, null); feed(v, 'water', 4); assert.equal(h.kind, 'lamp:water'); assert.equal(v.temper, null);
  feed(v, 'volt', 1.6); near(v.inside('volt'), 0.3); assert.equal(v.temper, null, 'too little to tell'); feed(v, 'volt', 4); assert.equal(v.temper, 'volt', 'no meeting between them: it lies beside the water'); near(v.inside('water'), 4);
  feed(v, 'fire', 9); assert.ok(h.log.includes('overload→blast'), 'what fights its temper meets it like anything else: on the surface the fire found the lightning'); assert.ok(h.log.includes('vaporize*→steam'), 'and inside, the water');
  const t = thing(cup); feed(t.v, 'ice', 4); feed(t.v, 'flora', 4); assert.equal(t.v.temper, 'flora'); t.v.become(lamp('ice').with('leaky', { leak: { _: 0.1, ice: 0 } })); t.v.update(60); assert.equal(t.v.temper, null, 'where the material lets it leak, a temper that is not kept up drains away'); near(t.v.inside('ice'), 4);
  // a chain nobody wrote down: fire on a frost lamp tempered with green — the leaves on it feed the fire, the fire melts into its heart, and the meltwater sprouts the green kept there
  const c = thing(cup); feed(c.v, 'ice', 4); feed(c.v, 'flora', 4); c.log.length = 0; feed(c.v, 'fire', 2); assert.deepEqual(c.log, ['burning', 'melt*', 'bloom*→seed']); near(c.v.inside('ice'), 2); assert.equal(c.v.inside('flora'), 0); near(c.v.inside('water'), 0.5, 'what is left of the meltwater stays in it — until frost comes and it is ice again');
});

// ── the exchange ──
const node = (x, z, mat, more = {}) => {
  const h = thing(mat);
  return Object.assign(h, { pos: { x, y: 0, z }, reach: 0.5, vessel: h.v,
    onReceive(el, units, context) { this.how = context?.how; this.from = context?.src; } }, more);
};
const carrier = soil.with('carrier', { give: 0.5, fade: 0, conduct: { volt: 2 } });
const total = (ex) => ex.nodes.reduce((sum, n) => sum + n.vessel.sum, 0);

test('only named sources can produce. Invalid rates and raw amounts cannot create stock', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, carrier));
  assert.throws(() => a.v.take('water', 1));
  assert.throws(() => ex.release(0, 0, 0, 2, 'water', 1));
  assert.throws(() => ex.release(0, 0, 0, 2, { el: 'water', units: 4 }));
  assert.throws(() => { a.v.m.intake = () => 2; });
  assert.throws(() => { a.v.out.water = 5; });
  assert.throws(() => { a.v.in.water = 5; });
  assert.throws(() => Object.defineProperty(a.v.out, 'water', { value: 5 }));
  assert.throws(() => a.v.take({ el: 'water', units: 1 }));
  assert.throws(() => ex.supply({ el: 'water', units: 1, every: 1 }));
  assert.throws(() => new Source('', 'water', 1));
  for (const d of [{ fade: { fire: -0.2 } }, { leak: -1 }, { pour: 2 }, { creep: 2 }, { feeds: 1 }, { seep: -1 }, { intake: 1.01 }, { give: -1 }, { proof: -1 }, { store: NaN }])
    assert.throws(() => material('invalid', d));
  const p = portion('water', 2);
  assert.throws(() => p.split(-1)); assert.throws(() => { p.units = 4; });
  near(a.v.take(p), 2); near(p.units, 0); near(a.v.take(p), 0); near(a.v.sum, 2);
  const b = ex.add(node(1, 0, carrier.with('filter', { intake: 0.5 })));
  near(b.v.foresee('water', 2).took, 1);
  near(ex.deliver(b, a.v.withdraw('water', 2)), 1); near(b.v.sum, 1); near(a.v.sum, 0);
});

test('a field produces at each location. A finite release divides one budget, even on re-entry', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, carrier)), b = ex.add(node(3, 0, carrier)), c = ex.add(node(9, 0, carrier));
  const field = new Source('orb', 'water', 4);
  assert.equal(ex.release(0, 0, 0, 3, field, 'me'), 2);
  near(a.v.on('water'), 4); near(b.v.on('water'), 4 * (1 - 0.75 * (2.5 / 3 - 0.4) / 0.6));
  near(c.v.sum, 0); assert.equal(a.how, 'release'); assert.equal(a.from, 'me');
  b.v.clear();
  const p = a.v.withdraw('water', 9);
  a.onReceive = () => { ex.deliver(c, p); };
  ex.release(0, 0, 0, 3, p, 'orb');
  near(total(ex), 4); near(p.units, 0);
  ex.release(0, 0, 0, 3, p, 'orb'); near(total(ex), 4);
});

test('contact depends solely on material and distance. No free handoff or giver override', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, carrier, { gives: () => false, gave: () => 0 }));
  const b = ex.add(node(0.8, 0, carrier, { creature: true })), c = ex.add(node(-0.8, 0, carrier, { ground: true }));
  feed(a.v, 'water', 3); ex.step(0.5);
  near(a.v.sum, 2.5); near(b.v.sum + c.v.sum, 0.5);
  for (let i = 0; i < 50; i++) { ex.step(0.5); near(total(ex), 3); }
  for (const n of ex.nodes) assert.ok(Math.abs(n.v.sum - 1) < 0.0002);
  ex.remove(b); ex.step(0.5); assert.ok(!ex.nodes.includes(b));
});

test('a reaction spends the whole delivery even when none clings, and the product is finite', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, carrier)), b = ex.add(node(0.9, 0, carrier.with('b', { give: 0, intake: { steam: 0 } })));
  feed(a.v, 'fire', 1); feed(b.v, 'water', 1);
  ex.step(0.5); near(a.v.sum, 0.5); near(b.v.sum, 0.5);
  const steam = b.last.cargo;
  near(steam.units, 0.5); ex.release(0, 0, 0, 2, steam); near(steam.units, 0); near(total(ex), 1.5);
});

test('wind, conduction and geometry change reach, never the budget', () => {
  const ex = new Exchange({ carried: { fire: 1 }, drift: 3 });
  const hot = ex.add(node(0, 0, carrier)), near1 = ex.add(node(2.5, 0, carrier)), behind = ex.add(node(-2.5, 0, carrier));
  feed(hot.v, 'fire', 2); ex.step(0.5); near(near1.v.sum, 0);
  ex.wind.x = 1; ex.step(0.5); near(near1.v.sum, 0.5); near(behind.v.sum, 0); near(total(ex), 2);
  ex.wind.z = -0.5; near(ex.lean('fire').z, -1.5); near(ex.lean('water').z, 0);
  const wet = ex.add(node(10, 0, carrier)), far = ex.add(node(14, 0, carrier)), dry = ex.add(node(10, 2.5, carrier));
  const short = ex.add(node(7.2, 0, carrier.with('short', { conduct: { volt: 1 } }))), pool = ex.add(node(12.5, 0, carrier));
  for (const h of [wet, far, short, pool]) feed(h.v, 'water', 2);
  feed(wet.v, 'volt', 3); ex.step(0.5);
  near(pool.v.on('volt'), 0.5); near(short.v.on('volt'), 0); near(dry.v.sum, 0); near(far.v.on('volt'), 0);
  const beam = ex.add(node(30, 0, carrier, { distTo: (x, y, z) => Math.hypot(Math.max(Math.abs(x - 30) - 4, 0), y, z) }));
  ex.release(34.5, 0, 0, 1, portion('fire', 2)); assert.ok(beam.v.on('fire') > 0);
});

test('weather cannot bypass a material threshold; all receivers update once', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, cup)), b = ex.add(node(5, 0, cup, { roof: true }));
  const rain = ex.supply({ source: new Source('rain', 'water', 1), every: 2, reach: (n) => n.roof ? 0 : 1 });
  for (let i = 0; i < 200; i++) ex.step(0.1);
  assert.equal(a.kind, 'lamp:water'); assert.equal(a.how, 'supply'); assert.equal(a.from, 'rain'); assert.ok(b.v.empty);
  rain.off = true; const was = a.v.sum;
  ex.supply({ source: new Source('drizzle', 'water', 0.5), every: 0.5 });
  for (let i = 0; i < 50; i++) ex.step(0.1); near(a.v.sum, was);
});

test('a declared discharge makes only its own element. A temper is withdrawn at launch', () => {
  const v = thing(lamp('water').with('gun', { shot: new Source('gun', 'water', 2) })).v;
  feed(v, 'water', 4); feed(v, 'volt', 3);
  const a = v.discharge(), b = v.discharge();
  assert.equal(a[0].el, 'water'); near(a[0].units, 2); near(a[1].units + b[1].units, 1);
  near(v.inside('volt'), 0); assert.equal(v.discharge().length, 1);
  assert.equal(thing(soil).v.discharge().length, 0);
});

test('every ordered pair accounts for all retained and exported matter, on both layers', () => {
  const elements = [...ELS, 'wind', 'stone', 'steam'];
  for (const hold of [0, 10]) for (const intake of [1, { steam: 0 }, 0.5]) {
    const m = material('test', { hold, intake, store: 10, pour: 1, fade: 0 });
    for (const a of elements) for (const b of elements) for (const units of [0.25, 1, 3]) {
      const products = [];
      const v = new Vessel({ onReact(rx, d) { if (d.cargo) products.push(d.cargo); } }, m);
      feed(v, a, 2);
      const before = v.sum, added = feed(v, b, units);
      const after = products.reduce((n, p) => n + p.units, v.sum);
      assert.ok(after >= 0 && after <= before + added + 1e-8, `${a} + ${b} on ${hold} created stock`);
    }
  }
});

test('a status observer reads the same vessel, and its host cannot override a meeting', () => {
  const ex = new Exchange();
  const observed = ex.add(node(0, 0, carrier, { creditNow: () => 1, onReaction() {}, freezeBlocked: () => true }));
  const plain = ex.add(node(5, 0, carrier));
  const aura = new Aura(observed);
  observed.onReact = (rx, d) => aura.react(rx, d);
  for (const n of [plain, observed]) { feed(n.v, 'water', 2); feed(n.v, 'ice', 1); }
  assert.equal(observed.v.out, aura.g); assert.ok(aura.frozen);
  assert.deepEqual(observed.v.out, plain.v.out);
  ex.step(0.5); aura.update(0.5); near(observed.v.sum, plain.v.sum);
  aura.shatter(); near(observed.v.sum, 0);
});

test('an empty carrier cannot invent an offer, even when it claims to be a source', () => {
  const ex = new Exchange();
  ex.add(node(0, 0, carrier, { source: 'rain', offers: out => out.push('water', 4) }));
  ex.add(node(0.1, 0, carrier));
  ex.step(0.5); near(total(ex), 0);
});

console.log(`evolve: all ${n} tests passed`);
