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
const lamp = (el) => material('lamp:' + el, { own: el, shuns: ['steam'], hold: 1, fade: 0.1, pour: 0.5, store: 20, steps: [9, 17], spent: 'cup', proof: 1 });
const stone = material('stone', { hold: 2, fade: 0, seep: 0.5, store: 6, turns: [{ el: 'water', at: 3, to: 'spring' }] });
const wood = material('wood', { only: ['fire', 'water'], hold: 1, fade: { fire: -0.5, _: 0.25 }, feeds: { fire: 1 }, store: 9, turns: [{ el: 'fire', at: 4, to: 'ash' }] });
const soil = material('soil', { hold: { wind: 0, stone: 0, _: 6 }, fade: 0.3, creep: { fire: 0.5 } });
/** a host that does what a game would: swaps materials on a turn, writes everything down */
const thing = (mat) => { const h = { log: [], kind: mat.name }; h.v = new Vessel(h, mat);
  h.onTurn = (t, v) => { h.log.push('turn:' + t.to); h.kind = t.to; if (t.to.startsWith('lamp:')) v.become(lamp(t.el)); };
  h.onSpent = (v) => { h.log.push('spent'); h.kind = v.m.spent; v.become(cup); };
  h.onStep = (lv, was) => h.log.push(`step:${was}>${lv}`); h.onReact = (rx, d) => { h.log.push(`${rx}${d.inside ? '*' : ''}${d.product ? '→' + d.product : ''}`); h.last = d; }; return h; };

test('a material: one number for all elements, or one each', () => {
  assert.ok(cup instanceof Material); assert.equal(cup.hold('fire'), 1); assert.equal(wood.fade('fire'), -0.5); assert.equal(wood.fade('water'), 0.25); assert.equal(wood.feeds('water'), 0);
  assert.ok(wood.takes('fire')); assert.ok(!wood.takes('volt')); assert.ok(material('rock', { shuns: ['wind'] }).takes('fire')); assert.ok(!material('rock', { shuns: ['wind'] }).takes('wind'));
  assert.ok(cup.lets('fire')); assert.ok(!soil.lets('fire'), 'nothing gets into plain ground'); assert.ok(stone.lets('water')); assert.ok(wood.lets('fire')); assert.ok(!wood.lets('water'));
  assert.equal(soil.creep('fire'), 0.5); assert.equal(soil.creep('water'), 0); assert.equal(soil.hold('wind'), 0); assert.equal(soil.hold('ice'), 6);
  assert.equal(cup.turn('ice').to, 'lamp:ice'); assert.equal(stone.turn('fire'), undefined); assert.equal(cup.with('big', { hold: 5 }).hold('fire'), 5); assert.equal(cup.with('big', { hold: 5 }).store, 20);
});

test('meetings: who uses up whom, what one becomes, what wind and stone do to anything', () => {
  assert.equal(meeting('fire', 'water').rx, 'vaporize'); assert.equal(meeting('water', 'fire'), meeting('fire', 'water')); assert.equal(meeting('fire', 'ice').leaves, 'water');
  assert.equal(meeting('fire', 'water').leaves, 'steam', 'what a meeting leaves is an element again'); assert.equal(meeting('ice', 'steam').leaves, 'water'); assert.equal(meeting('steam', 'fire'), null);
  assert.ok(meeting('wind', 'fire').moves); assert.equal(meeting('ice', 'wind'), meeting('wind', 'fire'), 'wind does the same to everything'); assert.ok(meeting('stone', 'volt').fixes); assert.equal(meeting('wind', 'stone'), null); assert.equal(meeting('wind', 'wind'), null);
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
  near(v.on('water'), 0.5); assert.equal(v.on('fire'), 0); near(v.on('steam'), 1.5, 'the steam lies where they met'); assert.deepEqual(h.log, ['vaporize']);
  v.take('fire', 2); near(v.on('fire'), 1.5, 'what is left of the fire stays'); assert.equal(v.on('water'), 0); near(v.on('steam'), 2);
  h = thing(soil); v = h.v; v.take('water', 3); v.take('ice', 0.5); assert.equal(v.on('water'), 0); near(v.on('ice'), 3.5, 'the whole puddle freezes'); assert.deepEqual(h.log, ['frozen']);
  v.take('water', 1); near(v.on('ice'), 3.5); near(v.on('water'), 1, 'water on ice just lies there until frost comes again'); v.take('ice', 0.1); near(v.on('ice'), 4.6);
  h = thing(soil); v = h.v; v.take('ice', 3); v.take('fire', 1); near(v.on('ice'), 1); near(v.on('water'), 2, 'a small fire leaves meltwater'); assert.deepEqual(h.log, ['melt']);
  h = thing(soil); v = h.v; v.take('ice', 2); v.take('fire', 3); assert.equal(v.on('ice'), 0); assert.equal(v.on('water'), 0); near(v.on('fire'), 0); near(v.on('steam'), 2); assert.deepEqual(h.log, ['melt', 'vaporize'], 'a big one boils the meltwater off as well: one meeting sets off the next');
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

test('what a meeting leaves is an element again: it stays if the matter can carry it, else it is handed back', () => {
  let h = thing(soil), v = h.v; v.take('water', 2); v.take('fire', 2); near(v.on('steam'), 2); assert.equal(v.wears, 'steam');
  v.take('ice', 0.5); near(v.on('steam'), 1, 'frost wrings the water back out of steam'); near(v.on('water'), 1); assert.equal(v.on('ice'), 0); assert.deepEqual(h.log, ['vaporize', 'condense']);
  v.take('ice', 2); assert.equal(v.on('steam'), 0); near(v.on('ice'), 2.5, 'more frost freezes what had rained already, and wrings out the rest of the cloud'); near(v.on('water'), 1); v.take('ice', 0.1); assert.equal(v.on('water'), 0, 'steam → water → ice, each step from the same table');
  h = thing(lamp('fire')); h.v.fill('fire', 6); h.v.take('water', 5); assert.deepEqual(h.log, ['vaporize*→steam'], 'a lamp cannot keep steam: it is the world\'s'); assert.equal(h.last.product, 'steam'); near(h.last.amount, 2); assert.equal(h.v.inside('steam'), 0);
});

test('wind moves, stone fixes: they act on what lies open as they arrive, and do not stay', () => {
  let h = thing(soil), v = h.v; v.take('fire', 3); v.take('wind', 1); near(v.on('fire'), 1, 'one of wind lifts two'); assert.equal(v.on('wind'), 0); assert.deepEqual(h.log, ['swirl→scatter']); assert.equal(h.last.with, 'fire'); near(h.last.amount, 2);
  v.take('wind', 5); assert.equal(v.on('fire'), 0); assert.equal(v.on('wind'), 0, 'and the rest of it blows over'); near(h.last.amount, 1);
  h = thing(soil); v = h.v; v.take('water', 4); v.take('volt', 1); v.take('stone', 1); near(v.on('water'), 2); near(v.on('volt'), 1, 'it had nothing left for the lightning'); assert.deepEqual(h.log, ['crystal→crystal']); assert.equal(h.last.with, 'water'); near(h.last.amount, 2);
  v.take('stone', 9); assert.equal(v.on('water'), 0); assert.equal(v.on('volt'), 0); assert.equal(h.log.length, 3, 'one crystal for each thing that lay there');
  // a cup drinks wind like anything else — and wind that already lies somewhere does nothing to what comes after it
  h = thing(cup); v = h.v; v.take('wind', 1); near(v.on('wind'), 1); v.take('fire', 1); near(v.on('fire'), 1); near(v.on('wind'), 1); assert.deepEqual(h.log, []);
  v.take('wind', 4); assert.deepEqual(h.log, ['swirl→scatter'], 'more of it arriving does'); assert.equal(v.on('fire'), 0); near(v.inside('wind'), 3.5, 'and the rest of it is drunk');
  // neither gets at what is inside
  h = thing(lamp('water')); h.v.fill('water', 6); h.v.take('stone', 6); near(h.v.inside('water'), 6); assert.deepEqual(h.log, []);
});

test('temper: what a turned thing keeps besides its own element', () => {
  const h = thing(cup), v = h.v; assert.equal(v.temper, null); v.take('water', 4); assert.equal(h.kind, 'lamp:water'); assert.equal(v.temper, null);
  v.take('volt', 1.6); near(v.inside('volt'), 0.3); assert.equal(v.temper, null, 'too little to tell'); v.take('volt', 4); assert.equal(v.temper, 'volt', 'no meeting between them: it lies beside the water'); near(v.inside('water'), 4);
  v.take('fire', 9); assert.ok(h.log.includes('overload→blast'), 'what fights its temper meets it like anything else: on the surface the fire found the lightning'); assert.ok(h.log.includes('vaporize*→steam'), 'and inside, the water');
  const t = thing(cup); t.v.take('ice', 4); t.v.take('flora', 4); assert.equal(t.v.temper, 'flora'); t.v.become(lamp('ice').with('leaky', { leak: { _: 0.1, ice: 0 } })); t.v.update(60); assert.equal(t.v.temper, null, 'where the material lets it leak, a temper that is not kept up drains away'); near(t.v.inside('ice'), 4);
  // a chain nobody wrote down: fire on a frost lamp tempered with green — the leaves on it feed the fire, the fire melts into its heart, and the meltwater sprouts the green kept there
  const c = thing(cup); c.v.take('ice', 4); c.v.take('flora', 4); c.log.length = 0; c.v.take('fire', 2); assert.deepEqual(c.log, ['burning', 'melt*', 'bloom*→seed']); near(c.v.inside('ice'), 2); assert.equal(c.v.inside('flora'), 0); near(c.v.inside('water'), 0.5, 'what is left of the meltwater stays in it — until frost comes and it is ice again');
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
  const hot = ex.add(node(0, 0, soil, { offers: (O) => { if (hot.v.on('fire') > 0.2) O.push('fire', 1); if (hot.v.on('water') > 0.2) O.push('water', 0.5); }, gave: (el, got, to) => { gave.push(el + '>' + to.kind); return 0; } }));   // (a hearth: lighting something costs it nothing)
  const touching = ex.add(node(0.8, 0, wood)), near2 = ex.add(node(2.5, 0, wood)), behind = ex.add(node(-2.5, 0, wood));
  hot.v.take('fire', 3); ex.step(0.4); assert.equal(touching.v.on('fire'), 0, 'not before the round is due'); ex.step(0.2);
  near(touching.v.on('fire'), 1); assert.equal(near2.v.on('fire'), 0); assert.deepEqual(gave, ['fire>wood']);
  ex.wind.x = 1; ex.step(0.5); assert.ok(near2.v.on('fire') > 0, 'downwind it jumps the gap'); assert.equal(behind.v.on('fire'), 0, 'upwind it does not');
  hot.gives = (b) => b !== touching; touching.v.clear(); ex.step(0.5); assert.equal(touching.v.on('fire'), 0);
  ex.remove(near2); near2.v.clear(); ex.step(0.5); assert.equal(near2.v.on('fire'), 0); assert.ok(!ex.nodes.includes(near2));
});

test('contact keeps count: what is passed on is shared, never doubled, and never more than there was', () => {
  const total = (...ns) => ns.reduce((s, n) => s + n.v.sum, 0);
  // a carrier that offers no more than clings to it, and is out what was taken
  const carrier = (ex, x, z, give) => { const c = ex.add(node(x, z, soil, { offers: (O) => { const v = c.v.on('water'); if (v > 0.05) O.push('water', Math.min(give, v)); }, gave: (el, got) => { c.v.out[el] -= got; } })); return c; };
  let ex = new Exchange({ period: 0.5 }), wet = carrier(ex, 0, 0, 0.5), a = ex.add(node(0.8, 0, soil)), b = ex.add(node(-0.8, 0, soil)), c = ex.add(node(0, 0.8, soil));
  wet.v.take('water', 3); ex.step(0.5); near(total(wet, a, b, c), 3, 'three neighbours do not make three times the water'); near(wet.v.on('water'), 2.5); near(a.v.on('water') + b.v.on('water') + c.v.on('water'), 0.5);
  for (let i = 0; i < 20; i++) ex.step(0.5); near(total(wet, a, b, c), 3, 'and it never becomes more, however long they touch'); assert.ok(wet.v.on('water') <= 0.05 + 1e-9, 'until it is all handed on');
  // the last of it: less is left than a round would give
  ex = new Exchange({ period: 0.5 }); wet = carrier(ex, 0, 0, 0.5); a = ex.add(node(0.8, 0, soil)); b = ex.add(node(-0.8, 0, soil)); wet.v.take('water', 0.3); ex.step(0.5);
  near(total(wet, a, b), 0.3, 'what is left is all there is to give'); near(wet.v.on('water'), 0);
  // a giver that keeps no account of its own is still held to its offer; one that says it lost nothing is a source, and gives each its fill
  ex = new Exchange({ period: 0.5 }); const tap = ex.add(node(0, 0, soil, { offers: (O) => O.push('water', 0.5) })); a = ex.add(node(0.8, 0, soil)); b = ex.add(node(-0.8, 0, soil)); ex.step(0.5);
  near(a.v.on('water') + b.v.on('water'), 0.5); tap.gave = () => 0; ex.step(0.5); near(a.v.on('water') + b.v.on('water'), 1.5);
  // one that takes only part leaves the rest for the next
  ex = new Exchange({ period: 0.5 }); wet = carrier(ex, 0, 0, 1); const sip = ex.add(node(0.8, 0, soil)); sip.take = (el, u) => sip.v.take(el, u * 0.25); b = ex.add(node(-0.8, 0, soil)); wet.v.take('water', 2); ex.step(0.5);
  near(sip.v.on('water'), 0.25); near(b.v.on('water'), 0.75); near(total(wet, sip, b), 2);
});

test('conduction: what a thing conducts crosses to the next thing that conducts it', () => {
  const ex = new Exchange({ period: 0.5 }), wet = (x, c) => ex.add(node(x, 0, soil, { conducts: (el) => (el === 'volt' ? c : 0) }));
  const live = wet(0, 2); live.offers = (O) => { if (live.v.on('volt') > 0.2) O.push('volt', 0.5); if (live.v.on('water') > 0.2) O.push('water', 0.5); }; live.v.take('volt', 3); live.v.take('water', 3);
  const near1 = wet(2.5, 2), far = wet(4, 2), short = wet(-2.8, 1), dry = ex.add(node(0, 2.5, soil));
  ex.step(0.5); near(near1.v.on('volt'), 0.5, 'a gap of 1.5 is within what both carry'); assert.equal(far.v.on('volt'), 0, 'three metres is not'); assert.equal(short.v.on('volt'), 0, 'the lesser of the two decides'); assert.equal(dry.v.on('volt'), 0, 'and what does not conduct is not reached');
  assert.equal(near1.v.on('water'), 0, 'only what is conducted crosses: the water stays where it is');
  near(ex.lean('fire').x, 0); ex.wind.x = 1; const ex2 = new Exchange({ carried: { fire: 1 }, drift: 3 }); ex2.wind.z = -0.5; near(ex2.lean('fire').z, -1.5); near(ex2.lean('water').z, 0, 'the wind shifts only what it carries');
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

console.log(`evolve: all ${n} tests passed`);
