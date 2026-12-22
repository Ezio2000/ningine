// Framework test — elemental evolution, with made-up materials that belong to no game. Plain node, no browser:
//   node tools/test/evolve.mjs
import assert from 'node:assert/strict';
import { meeting, pairReaction, RUNS } from '../../packages/gameplay/src/elements/reactions.js';
import { material, Material } from '../../packages/gameplay/src/evolve/material.js';
import { Vessel, carrier, carries } from '../../packages/gameplay/src/evolve/vessel.js';
import { Exchange, Source } from '../../packages/gameplay/src/evolve/exchange.js';

let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok    ' + name); };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what || ''} ${a} ≠ ${b}`);

// a toy world: a cup that drinks anything and becomes what it drank, the lamp it becomes, slow stone, timber, plain ground
const ELS = ['fire', 'water', 'ice', 'flora', 'volt'];
const cup = material('cup', { hold: 1, fade: 0.1, pour: 1, store: 20, leak: 0.1, turns: ELS.map((el) => ({ el, at: 3, to: 'lamp:' + el })) });
const lamp = (el) => material('lamp:' + el, { own: el, shuns: ['steam'], hold: 1, fade: 0.1, pour: 0.5, store: 20, steps: [9, 17], spent: 'cup', proof: 1 });
const stone = material('stone', { hold: 2, fade: 0, seep: 0.5, store: 6, turns: [{ el: 'water', at: 3, to: 'spring' }] });
// timber is made of something fire turns into more fire: that — and nothing else — is why it burns
const wood = material('wood', { only: ['fire', 'water'], own: 'flora', made: { flora: 4 }, store: { flora: 4, _: 0 }, hold: 1, fade: { fire: 0.1, _: 0.25 }, seep: { fire: 1 }, pass: 0.25, spent: 'ash' });
const soil = material('soil', { hold: { wind: 0, stone: 0, _: 6 }, fade: 0.3, creep: { fire: 0.5 } });
/** a host that does what a game would: swaps materials on a turn, writes everything down */
const thing = (mat) => { const h = { log: [], kind: mat.name }; h.v = new Vessel(h, mat);
  h.onTurn = (t, v) => { h.log.push('turn:' + t.to); h.kind = t.to; if (t.to.startsWith('lamp:')) v.become(lamp(t.el)); };
  h.onSpent = (v) => { h.log.push('spent'); h.kind = v.m.spent; if (h.kind === 'cup') v.become(cup); };
  h.onStep = (lv, was) => h.log.push(`step:${was}>${lv}`); h.onReact = (rx, d) => { h.log.push(`${rx}${d.inside ? '*' : ''}${d.beat ? '~' : ''}${d.product ? '→' + d.product : ''}`); h.last = d; if (d.beat) h.beaten = (h.beaten || 0) + d.amount; }; return h; };   // (~: no meeting but a beat of two that lie together and wear; beaten: how much those beats told of in all)

/** a thing with a place: a node of an exchange */
const node = (x, z, mat, more = {}) => { const h = thing(mat); return Object.assign(h, { pos: { x, y: 0, z }, reach: 0.5, take: (el, u, src, how) => { h.how = how; h.from = src; return h.v.take(el, u); } }, more); };

test('a material: one number for all elements, or one each', () => {
  assert.ok(cup instanceof Material); assert.equal(cup.hold('fire'), 1); assert.equal(wood.fade('fire'), 0.1); assert.equal(wood.fade('water'), 0.25); assert.equal(wood.seep('fire'), 1); assert.equal(wood.seep('water'), 0); assert.equal(cup.pass('fire'), 0.5, 'what a thing hands on by touch is a number of its material, too');
  assert.ok(wood.takes('fire')); assert.ok(!wood.takes('volt')); assert.ok(material('rock', { shuns: ['wind'] }).takes('fire')); assert.ok(!material('rock', { shuns: ['wind'] }).takes('wind'));
  assert.ok(cup.lets('fire')); assert.ok(!soil.lets('fire'), 'nothing gets into plain ground'); assert.ok(stone.lets('water')); assert.ok(!wood.lets('fire'), 'flame gets into timber but finds no room to stay'); assert.ok(!wood.lets('water'));
  assert.equal(wood.store('flora'), 4); assert.equal(wood.store('fire'), 0); assert.ok(wood.deep); assert.ok(!soil.deep); assert.equal(wood.made.flora, 4); assert.ok(soil.carries('water')); assert.ok(!soil.carries('wind')); assert.ok(!soil.carries('water', true)); assert.ok(cup.carries('water', true));
  assert.equal(soil.creep('fire'), 0.5); assert.equal(soil.creep('water'), 0); assert.equal(soil.hold('wind'), 0); assert.equal(soil.hold('ice'), 6);
  assert.equal(cup.turn('ice').to, 'lamp:ice'); assert.equal(stone.turn('fire'), undefined); assert.equal(cup.with('big', { hold: 5 }).hold('fire'), 5); assert.equal(cup.with('big', { hold: 5 }).store('ice'), 20);
});

test('no material makes an element: none grows on it by itself, and only what says so is a source', () => {
  assert.throws(() => material('magic', { fade: { fire: -0.5 } }), /nothing makes an element but a source/); assert.throws(() => material('magic', { fade: -1 }), /source/); assert.throws(() => material('magic', { feeds: { fire: 1 } }), /source/);
  assert.throws(() => material('spring', { source: true }), /own/); assert.ok(material('spring', { own: 'water', source: true }).source); assert.ok(!cup.source); assert.ok(!lamp('fire').source);
});

test('meetings: who uses up whom and by what measure, what one becomes, what wears away, what wind and stone do to anything', () => {
  assert.equal(meeting('fire', 'water').rx, 'vaporize'); assert.equal(meeting('water', 'fire'), meeting('fire', 'water')); assert.equal(meeting('fire', 'ice').leaves, 'water');
  assert.equal(meeting('fire', 'water').leaves, 'steam', 'what a meeting leaves is an element again'); assert.equal(meeting('ice', 'steam').leaves, 'water'); assert.equal(meeting('steam', 'fire'), null);
  // the measures: one table of them, for whatever the two meet on
  const m = (a, b) => { const r = meeting(a, b); return r.a + ':' + r.per; };
  assert.equal(m('fire', 'water'), 'water:2', 'water puts out twice its measure of fire'); assert.equal(m('fire', 'ice'), 'fire:2'); assert.equal(m('flora', 'water'), 'flora:2'); assert.equal(m('fire', 'volt'), 'fire:1'); assert.equal(m('ice', 'volt'), 'volt:1');
  assert.ok(meeting('wind', 'fire').moves); assert.equal(meeting('ice', 'wind'), meeting('wind', 'fire'), 'wind does the same to everything'); assert.equal(meeting('wind', 'fire').per, 0.5); assert.ok(meeting('stone', 'volt').fixes); assert.equal(meeting('wind', 'stone'), null); assert.equal(meeting('wind', 'wind'), null);
  { const f = meeting('ice', 'water'); assert.equal(f.each, 0.8, 'frost and water: whichever comes takes eight tenths of its measure of the other'); assert.equal(f.leaves, 'frozen', 'and what they leave is no ice: a freeze, that thaws'); assert.equal(f.gain, 2); assert.equal(meeting('fire', 'frozen').rx, 'melt'); assert.equal(meeting('volt', 'frozen').rx, 'superconduct'); const q = meeting('flora', 'volt'); assert.equal(q.each, 0.8); assert.equal(q.leaves, 'quicken'); assert.equal(q.plus, 0.4); }
  assert.equal(meeting('volt', 'quicken').rx, 'aggravate'); assert.equal(meeting('quicken', 'flora').rx, 'spread'); assert.equal(meeting('quicken', 'water').rx, 'bloom'); assert.equal(meeting('fire', 'flora').slow, 0.2, 'fire eats what is green, two tenths a second'); assert.ok(meeting('fire', 'flora').turns); assert.equal(meeting('fire', 'quicken').rx, 'burning'); assert.equal(meeting('fire', 'fire'), null);
  assert.equal(meeting('volt', 'water').slow, 0.4, 'lightning and water do nothing as they meet: they wear each other away'); assert.equal(meeting('ice', 'volt').rx, 'superconduct');
  assert.equal(pairReaction('volt', 'flora'), 'quicken');
  assert.equal(pairReaction('water', 'fire'), 'vaporize'); assert.equal(pairReaction('volt', 'water'), 'charged'); assert.equal(pairReaction('wind', 'ice'), 'swirl'); assert.equal(pairReaction('fire', 'fire'), null); assert.equal(pairReaction('wind', 'stone'), null);
});

test('the table has no way of meeting that nothing uses: what turns into another turns as it wears, never at a stroke', () => {
  const ALL = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora', 'steam', 'quicken', 'frozen']; let rows = 0;
  for (const x of ALL) for (const y of ALL) { const m = meeting(x, y); if (!m) continue; rows++; const ways = [m.per !== undefined && !m.moves && !m.fixes, m.each !== undefined, m.slow !== undefined, !!m.moves, !!m.fixes].filter(Boolean).length; assert.equal(ways, 1, `${x}+${y} meets in one of the five ways`); if (m.turns) assert.ok(m.slow > 0, `${x}+${y}: turning is a slow thing`); assert.equal(m.both, undefined); }
  assert.ok(rows > 30);
});

test('量变: the surface takes what it can hold, and it fades', () => {
  const h = thing(soil), v = h.v;
  assert.equal(v.take('water', 2), 2); assert.equal(v.on('water'), 2); assert.equal(v.wears, 'water'); v.take('water', 9); assert.equal(v.on('water'), 6, 'no more than it holds');
  assert.equal(v.inside('water'), 0); assert.equal(v.keeps, null); v.update(10); near(v.on('water'), 3); v.update(20); assert.ok(v.bare); assert.ok(v.empty);
  assert.equal(v.take('water', 0), 0); assert.equal(v.take('water', -1), 0);
});

test('反应: what meets on a surface uses each other up, or becomes one', () => {
  let h = thing(soil), v = h.v; v.take('water', 2); v.take('fire', 1.5);
  near(v.on('water'), 1.25, 'three quarters of water put out all of the fire'); assert.equal(v.on('fire'), 0); near(v.on('steam'), 0.75, 'and is steam now, lying where they met'); assert.deepEqual(h.log, ['vaporize']);
  v.take('fire', 4); near(v.on('fire'), 1.5, 'what is left of the fire stays'); assert.equal(v.on('water'), 0); near(v.on('steam'), 2);
  h = thing(soil); v = h.v; v.take('water', 3); v.take('ice', 0.5); near(v.on('water'), 2.6, 'half a unit of frost takes four tenths of the water'); assert.equal(v.on('ice'), 0, 'and is used up: no ice comes of it'); near(v.on('frozen'), 0.8, 'twice what went of the water is frozen, for a while'); assert.deepEqual(h.log, ['frozen']);
  h = thing(soil); v = h.v; v.take('ice', 2); v.take('water', 1); near(v.on('ice'), 1.2, 'water that comes to ice does the same, the other way round'); assert.equal(v.on('water'), 0); near(v.on('frozen'), 1.6); v.update(2); near(v.on('frozen'), 1, 'and the freeze thaws');
  v.take('volt', 1); assert.ok(h.log.includes('superconduct'), 'lightning in a freeze sets it off'); h = thing(soil); v = h.v; v.take('ice', 2); v.take('water', 1); v.out.ice = 0; v.take('fire', 0.5); near(v.on('frozen'), 0.6, 'fire melts twice its measure of it'); near(v.on('water'), 1);
  h = thing(soil); v = h.v; v.take('flora', 2); v.take('volt', 1); near(v.on('flora'), 1.2); assert.equal(v.on('volt'), 0); near(v.on('quicken'), 1.2, 'lightning in what is green: eight tenths of it, and four more, is quickened'); v.take('volt', 1); near(v.on('quicken'), 1.2, 'lightning sets that off, and wears nothing of it'); assert.equal(v.on('volt'), 0); v.take('flora', 1); near(v.on('flora'), 1.2, 'so does more green'); assert.deepEqual(h.log, ['quicken', 'aggravate', 'spread']);
  h = thing(soil); v = h.v; v.take('ice', 3); v.take('fire', 1); near(v.on('ice'), 1); near(v.on('water'), 2, 'a small fire leaves meltwater — which does not freeze straight back onto what is left of the ice'); assert.deepEqual(h.log, ['melt']);
  h = thing(soil); v = h.v; v.take('ice', 2); v.take('fire', 3); assert.equal(v.on('ice'), 0); near(v.on('fire'), 0); near(v.on('water'), 1); near(v.on('steam'), 1); assert.deepEqual(h.log, ['melt', 'vaporize'], 'a big one goes on to boil some of the meltwater off: one meeting sets off the next');
  h = thing(soil.with('still', { fade: 0 })); v = h.v; v.take('flora', 2); v.take('fire', 1); near(v.on('fire'), 1); near(v.on('flora'), 2, 'fire and green do nothing as they meet'); for (let i = 0; i < 50; i++) v.update(0.1); near(v.on('flora'), 1, 'the fire eats it, two tenths a second'); near(v.on('fire'), 2, 'and is the more for it, unit for unit'); assert.deepEqual(h.log, ['burning~', 'burning~'], 'each four tenths it has eaten is told as a beat of burning'); near(h.last.amount, 0.4);
  h = thing(soil); v = h.v; v.take('water', 1); v.take('flora', 0.4); near(v.on('water'), 0.2, 'green drinks twice its measure'); assert.deepEqual(h.log, ['bloom→seed']);
});

test('lightning and water: side by side they wear each other away, wherever that is', () => {
  // on a surface: a live puddle is live for as long as both last
  let h = thing(soil.with('still', { fade: 0 })), v = h.v; v.take('water', 3); v.take('volt', 1); near(v.on('water'), 3); near(v.on('volt'), 1, 'nothing happens as they meet'); assert.deepEqual(h.log, []);
  for (let i = 0; i < 10; i++) v.update(0.1); near(v.on('volt'), 0.6, 'four tenths a second of each'); near(v.on('water'), 2.6); for (let i = 0; i < 20; i++) v.update(0.1); assert.equal(v.on('volt'), 0); near(v.on('water'), 2, 'the lesser is gone, and the wearing stops'); assert.deepEqual(h.log, ['charged~', 'charged~'], 'and each four tenths of it was a beat of the charge'); assert.ok(h.last.beat && !h.last.inside); near(h.last.amount, 0.4);
  // inside: a lightning lamp kept in water is drained, falls back to a cup, and the water that keeps coming makes a water lamp of it
  h = thing(cup); v = h.v; v.take('volt', 4); assert.equal(h.kind, 'lamp:volt'); const seen = [h.kind];
  for (let t = 0; t < 400 && h.kind !== 'lamp:water'; t++) { if (t % 10 === 0) v.take('water', 1); v.update(0.1); if (seen[seen.length - 1] !== h.kind) seen.push(h.kind); }
  assert.deepEqual(seen, ['lamp:volt', 'cup', 'lamp:water'], 'no rule was written for a lamp in a river: it is the same wearing, in its heart'); assert.ok(h.log.includes('charged*~'), 'and the same beats, told from its heart');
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

test('a turned thing lives on its store: proof against splashes however they come, drained by what opposes it, and falls back when spent', () => {
  const h = thing(cup), v = h.v; v.take('fire', 4); h.log.length = 0;
  assert.equal(v.take('water', 0.5), 0, 'a splash beads off'); assert.equal(v.take('fire', 0.5), 0); assert.equal(v.on('water'), 0); assert.equal(v.take.length, 2, 'and there is no way to say "this one is sure to stick": rain is held to it like a shot');
  v.take('water', 1); near(v.on('water'), 1, 'what it can hold only wets it'); near(v.inside('fire'), 4); assert.deepEqual(h.log, []);
  v.take('water', 2); near(v.inside('fire'), 2, 'half of the surplus got in, and put out twice its measure'); assert.deepEqual(h.log, ['vaporize*→steam']);
  assert.ok(v.foresee('water', 2).spent); v.take('water', 2); assert.equal(h.kind, 'cup'); v.take('water', 4);
  assert.equal(h.kind, 'lamp:water', 'water on a fire lamp: empty cup, then a water lamp'); assert.deepEqual(h.log.filter((l) => !l.startsWith('vap')), ['spent', 'turn:lamp:water']);
  // frost and water wear each other out: a water lamp kept in the frost is drained and falls back — no ice lamp comes of it by that alone
  const w = thing(cup); w.v.take('water', 12); assert.equal(w.kind, 'lamp:water'); assert.equal(w.v.level, 2); w.v.take('ice', 4); assert.equal(w.kind, 'lamp:water', 'one frost does not do it'); near(w.v.inside('water'), 10.8); assert.equal(w.v.inside('ice'), 0);
  for (let i = 0; i < 12 && w.kind === 'lamp:water'; i++) w.v.take('ice', 4); assert.equal(w.kind, 'cup'); assert.ok(w.log.includes('step:2>1'), 'it lost its steps the way it gained them');
  // and the other way round: an ice lamp kept in water is worn away, and then the water makes a water lamp of the cup
  const ic = thing(cup); ic.v.take('ice', 4); assert.equal(ic.kind, 'lamp:ice'); const seen = [ic.kind]; for (let i = 0; i < 60 && ic.kind !== 'lamp:water'; i++) { ic.v.take('water', 1); ic.v.update(1); if (seen[seen.length - 1] !== ic.kind) seen.push(ic.kind); }
  assert.deepEqual(seen, ['lamp:ice', 'cup', 'lamp:water']);
});

test('seeping: stone drinks slowly', () => {
  const s = thing(stone); s.v.take('water', 5); near(s.v.on('water'), 2, 'the rest runs off'); assert.equal(s.v.inside('water'), 0);
  for (let i = 0; i < 20; i++) s.v.update(0.1); near(s.v.inside('water'), 1); near(s.v.on('water'), 1); assert.equal(s.kind, 'stone');
  for (let i = 0; i < 30; i++) s.v.update(0.1); near(s.v.inside('water'), 2); assert.equal(s.kind, 'stone', 'one wetting is not enough'); s.v.take('water', 2);
  for (let i = 0; i < 25; i++) s.v.update(0.1); assert.equal(s.kind, 'spring');
});

test('burning: timber is made of what fire eats — the flame is the wood, unit for unit, and when the wood is gone so is the beam', () => {
  const w = thing(wood), v = w.v, all = () => v.on('fire') + v.inside('flora'); near(v.inside('flora'), 4, 'what it is made of lies in it from the first'); assert.equal(v.take('volt', 5), 0, 'timber takes no lightning');
  v.take('fire', 0.4); let was = all(); for (let i = 0; i < 100; i++) { v.update(0.1); const now = all(); assert.ok(now <= was + 1e-9, 'flame and wood together never grow'); was = now; }
  near(v.on('fire'), 1, 'a flame on timber grows, as far as the beam holds'); near(v.inside('flora'), 2, 'by what it has eaten of the wood: two tenths a second, the same as it eats leaves anywhere'); assert.equal(v.inside('fire'), 0, 'there is no room for flame in solid wood');
  v.take('water', 1); assert.equal(v.on('fire'), 0, 'doused'); v.update(5); near(v.inside('flora'), 2, 'what has burnt does not come back'); assert.equal(w.kind, 'wood');
  v.take('fire', 1); for (let i = 0; i < 98; i++) v.update(0.1); assert.equal(w.kind, 'wood'); for (let i = 0; i < 8; i++) v.update(0.1); assert.equal(w.kind, 'ash', 'ten seconds more'); assert.deepEqual(w.log.filter((l) => !l.endsWith('~')), ['vaporize→steam', 'spent'], 'and it is told so once'); assert.ok(w.beaten > 3.6 - 1e-6 && w.beaten <= 4 + 1e-6, `four of wood went in beats of burning (${w.beaten}): the same beat a fire in leaves on bare ground gives`);
  // the same wood lights what touches it, and what it hands on it no longer has
  const ex = new Exchange({ period: 0.5 }), a = ex.add(node(0, 0, wood)), b = ex.add(node(0.8, 0, soil.with('still', { fade: 0 }))); a.offers = (O, had) => a.v.offers(O, had); a.lift = (el, u) => a.v.lift(el, u); a.back = (el, u) => a.v.back(el, u);
  a.v.take('fire', 1); for (let i = 0; i < 300; i++) { ex.step(0.1); a.v.update(0.1); } assert.ok(b.v.on('fire') > 0.5, 'the neighbour is alight');
  assert.ok(b.v.on('fire') + a.v.sum <= 4 + 1 + 1e-9, 'and all there ever was is the spark and the four of wood');
});

test('what a meeting leaves is an element again: it stays if the matter can carry it, else it is handed back', () => {
  let h = thing(soil), v = h.v; v.take('water', 2); v.take('fire', 4); near(v.on('steam'), 2); assert.equal(v.wears, 'steam');
  v.take('ice', 0.5); near(v.on('steam'), 1, 'frost wrings the water back out of steam'); near(v.on('water'), 1); assert.equal(v.on('ice'), 0); assert.deepEqual(h.log, ['vaporize', 'condense']);
  v.take('ice', 2); near(v.on('steam'), 1); assert.equal(v.on('water'), 0); assert.equal(v.on('ice'), 0); near(v.on('frozen'), 2, 'more frost freezes what had rained already, wrings out the rest of the cloud and freezes that too: steam → water → ice, each step from the same table');
  h = thing(lamp('fire')); h.v.fill('fire', 6); h.v.take('water', 5); assert.deepEqual(h.log, ['vaporize*→steam'], 'a lamp cannot keep steam: it is the world\'s'); assert.equal(h.last.product, 'steam'); near(h.last.amount, 2, 'as much steam as there was water'); near(h.v.inside('fire'), 2); assert.equal(h.v.inside('steam'), 0);
  // flesh takes steam but cannot hold it: what boils off it is the world's as well
  h = thing(material('flesh', { hold: { steam: 0, _: 2 } })); h.v.take('water', 1); h.v.take('fire', 2); assert.deepEqual(h.log, ['vaporize→steam']); assert.ok(h.v.empty); assert.equal(h.v.take('steam', 1), 1, 'steam reaches it all the same'); assert.ok(h.v.empty);
});

test('wind moves, stone fixes: they act on what lies open as they arrive, and do not stay', () => {
  let h = thing(soil), v = h.v; v.take('fire', 3); v.take('wind', 2); near(v.on('fire'), 2, 'two of wind lift one'); assert.equal(v.on('wind'), 0); assert.deepEqual(h.log, ['swirl→scatter']); assert.equal(h.last.with, 'fire'); near(h.last.amount, 1);
  v.take('wind', 9); assert.equal(v.on('fire'), 0); assert.equal(v.on('wind'), 0, 'and the rest of it blows over'); near(h.last.amount, 2);
  h = thing(soil); v = h.v; v.take('water', 4); v.take('volt', 1); v.take('stone', 1); near(v.on('water'), 3.5); near(v.on('volt'), 1, 'it had nothing left for the lightning'); assert.deepEqual(h.log, ['crystal→crystal']); assert.equal(h.last.with, 'water'); near(h.last.amount, 0.5);
  v.take('stone', 9); assert.equal(v.on('water'), 0); assert.equal(v.on('volt'), 0); assert.equal(h.log.length, 3, 'one crystal for each thing that lay there');
  // a cup drinks wind like anything else — and wind that already lies somewhere does nothing to what comes after it
  h = thing(cup); v = h.v; v.take('wind', 1); near(v.on('wind'), 1); v.take('fire', 1); near(v.on('fire'), 1); near(v.on('wind'), 1); assert.deepEqual(h.log, []);
  v.take('wind', 4); assert.deepEqual(h.log, ['swirl→scatter'], 'more of it arriving does'); assert.equal(v.on('fire'), 0); near(v.inside('wind'), 2, 'and the rest of it is drunk');
  // neither gets at what is inside
  h = thing(lamp('water')); h.v.fill('water', 6); h.v.take('stone', 6); near(h.v.inside('water'), 6); assert.deepEqual(h.log, []);
});

test('temper: what a turned thing keeps besides its own element', () => {
  const h = thing(cup), v = h.v; assert.equal(v.temper, null); v.take('water', 4); assert.equal(h.kind, 'lamp:water'); assert.equal(v.temper, null);
  v.take('volt', 1.6); near(v.inside('volt'), 0.3); assert.equal(v.temper, null, 'too little to tell'); v.take('volt', 4); assert.equal(v.temper, 'volt', 'no meeting between them: it lies beside the water'); near(v.inside('water'), 4);
  v.take('fire', 9); assert.ok(h.log.includes('overload→blast'), 'what fights its temper meets it like anything else: on the surface the fire found the lightning'); assert.ok(h.log.includes('vaporize*→steam'), 'and inside, the water');
  const t = thing(cup); t.v.take('ice', 4); t.v.take('flora', 4); assert.equal(t.v.temper, 'flora'); t.v.become(lamp('ice').with('leaky', { leak: { _: 0.1, ice: 0 } })); t.v.update(60); assert.equal(t.v.temper, null, 'where the material lets it leak, a temper that is not kept up drains away'); near(t.v.inside('ice'), 4);
  // a chain nobody wrote down: fire on a frost lamp tempered with green — the fire melts into its heart, the meltwater sprouts the green kept there, and what fire is left outside eats the leaves
  const c = thing(cup); c.v.take('ice', 4); c.v.take('flora', 4); c.log.length = 0; c.v.take('fire', 2); assert.deepEqual(c.log, ['melt*', 'bloom*→seed']); near(c.v.inside('ice'), 3); near(c.v.inside('flora'), 1, 'the green drank all the meltwater there was'); assert.equal(c.v.inside('water'), 0); for (let i = 0; i < 20; i++) c.v.update(0.1); assert.ok(c.v.on('flora') < 1 && c.v.on('fire') > 0, 'and the fire left on it is eating the leaves on it');
});

// ── the exchange ──

test('a coat: a thick layer of one element on a thing is worn down by the one table, and by nothing else — there is no table for shields', () => {
  // a ward of fire, five thick: matter that holds its own element on its surface, keeps it, hands none of it on; wind and stone never lie on it
  const ward = (el, n) => material('ward:' + el, { shuns: ['steam'], hold: { _: 2, [el]: n, wind: 0, stone: 0 }, fade: { _: 0.2, [el]: 0 }, pass: 0 });
  const born = Vessel.born, h = thing(ward('fire', 5)), v = h.v; v.coat('fire', 5); near(v.on('fire'), 5); near(Vessel.born - born, 5, 'what a thing came coated in is on the books');
  v.update(10); near(v.on('fire'), 5, 'it does not wear off by itself'); const O = []; v.offers(O); assert.equal(O.length, 0, 'and hands nothing on');
  v.take('water', 1); near(v.on('fire'), 3, 'water puts out twice its measure, here as anywhere'); assert.equal(h.log.pop(), 'vaporize→steam', 'and the steam is the world\'s');
  v.take('fire', 1); near(v.on('fire'), 4, 'more of its own mends it'); v.take('fire', 9); near(v.on('fire'), 5, 'up to what it was');
  v.take('wind', 2); near(v.on('fire'), 4); assert.equal(h.log.pop(), 'swirl→scatter'); assert.equal(h.last.with, 'fire'); near(h.last.amount, 1, 'wind tears half its measure off, to be thrown wider');
  v.take('stone', 2); near(v.on('fire'), 3); assert.equal(h.log.pop(), 'crystal→crystal'); near(h.last.amount, 1, 'stone binds half its measure: that is a crystal\'s worth');
  near(v.lift('fire', 1), 1); near(v.on('fire'), 2, 'a blow knocks a piece off: it is lifted, to land somewhere');
  v.take('ice', 2); near(v.on('fire'), 0, 'frost melts on it — and the meltwater puts out what is left: on a ward, too, one meeting sets off the next'); near(v.on('ice'), 0);
  // one of water: lightning does nothing as it lands, and wears it for as long as it lies there
  const w = thing(ward('water', 4)).v; w.coat('water', 4); w.take('volt', 1); near(w.on('water'), 4); w.update(1); near(w.on('water'), 3.6, 'lightning in a ward of water: four tenths a second of both');
  // one of stone: nothing on the table touches it, and stone does not lie on it to mend it
  const s = thing(ward('stone', 4)).v; s.coat('stone', 4); for (const el of ['fire', 'water', 'ice', 'volt', 'flora', 'wind', 'stone']) s.take(el, 3); near(s.on('stone'), 4, 'a ward of stone answers to no element');
});
test('a source: the one thing that makes an element — by name, of what it says, and all of it written down', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, soil)), b = ex.add(node(3, 0, soil)), c = ex.add(node(9, 0, soil)), orb = ex.source('orb');
  assert.ok(orb instanceof Source); assert.equal(ex.source('orb'), orb, 'asked for again, it is the same one'); assert.deepEqual([...ex.sources.keys()], ['orb']); assert.equal(typeof ex.release, 'undefined', 'the exchange itself lets go of nothing'); assert.equal(typeof ex.supply, 'undefined');
  assert.equal(orb.release(0, 0, 0, 3, 'water', 4, 'me'), 2); near(a.v.on('water'), 4); const far = 4 * (1 - 0.75 * (2.5 / 3 - 0.4) / 0.6); near(b.v.on('water'), far); assert.equal(c.v.on('water'), 0); assert.equal(a.how, 'release'); assert.equal(a.from, 'me');
  near(orb.made.water, 4 + far, 'what it made is what was taken of it'); near(ex.made.water, 4 + far); near(orb.total, 4 + far);
  const had = b.v.sum; orb.release(0, 0, 0, 3, 'flora', 1, null, { even: true, skip: (n) => n === a }); assert.ok(b.v.sum !== had && a.v.on('flora') === 0); assert.equal(b.from, orb, 'unless it says who, the source itself is named');
  near(orb.give(c, 'fire', 2), 2); near(c.v.on('fire'), 2, 'to one thing: a shot that strikes it'); near(orb.made.fire, 2);
  const spring = ex.source('spring', ['water']); assert.ok(spring.makes('water')); assert.ok(!spring.makes('fire')); spring.release(9, 0, 0, 1, 'water', 1);
  assert.throws(() => spring.release(0, 0, 0, 1, 'fire', 1), /no source of fire/, 'a source of water makes water'); assert.throws(() => spring.give(a, 'volt', 1), /no source of volt/); assert.throws(() => spring.supply({ el: 'ice', units: 1, every: 1 }), /no source of ice/);
});

test('spill: what something held and lets go of is shared by those in reach, and is never more than it was', () => {
  const ex = new Exchange(), a = ex.add(node(0.6, 0, soil)), b = ex.add(node(1.5, 0, soil)), c = ex.add(node(-2, 0, soil)), d = ex.add(node(9, 0, soil)), total = () => a.v.sum + b.v.sum + c.v.sum + d.v.sum;
  near(ex.spill(0, 0, 0, 3, 'water', 2, 'me'), 0); near(total(), 2, 'three in reach do not make three times the water'); near(a.v.on('water'), b.v.on('water'), 'two close in have a full part each'); near(c.v.on('water') / a.v.on('water'), 0.875, 'one further out a smaller one');
  assert.equal(d.v.on('water'), 0); assert.equal(a.how, 'spill'); assert.equal(a.from, 'me');
  a.take = () => 0; near(ex.spill(0, 0, 0, 3, 'volt', 2), 0); near(b.v.on('volt') + c.v.on('volt'), 2, 'what one will not have goes on to the rest'); near(c.v.on('volt') / b.v.on('volt'), 0.875);
  const was = b.v.sum; near(ex.spill(1.5, 0, 0, 1.5, 'flora', 1, b), 1); near(b.v.sum, was, 'whoever let go takes none of it back — and with nobody else to take it, it is lost');
  near(ex.spill(40, 0, 0, 3, 'water', 2), 2, 'what nobody takes is lost'); assert.deepEqual(ex.made, {}, 'and none of this made anything');
});

test('contact: what clings is passed on to what touches, and the wind carries fire further', () => {
  const ex = new Exchange({ period: 0.5, carried: { fire: 1 }, drift: 3 }), gave = [];
  const hot = ex.add(node(0, 0, soil.with('hearth', { pass: 1 }))); hot.offers = (O, had) => hot.v.offers(O, had); hot.lift = (el, u) => hot.v.lift(el, u); hot.back = (el, u) => hot.v.back(el, u); hot.gave = (el, got, to) => { gave.push(el + '>' + to.kind); };
  const touching = ex.add(node(0.8, 0, soil)), near2 = ex.add(node(2.5, 0, soil)), behind = ex.add(node(-2.5, 0, soil));
  hot.v.take('fire', 3); ex.step(0.4); assert.equal(touching.v.on('fire'), 0, 'not before the round is due'); ex.step(0.2);
  near(touching.v.on('fire'), 1); near(hot.v.on('fire'), 2, 'and the hearth is that much colder'); assert.equal(near2.v.on('fire'), 0); assert.deepEqual(gave, ['fire>soil']);
  hot.gives = (b) => b !== touching; ex.wind.x = 1; ex.step(0.5); near(near2.v.on('fire'), 1, 'downwind it jumps the gap'); assert.equal(behind.v.on('fire'), 0, 'upwind it does not'); near(touching.v.on('fire'), 1, 'and what it does not touch gets none');
  ex.remove(near2); near2.v.clear(); ex.step(0.5); assert.equal(near2.v.on('fire'), 0); assert.ok(!ex.nodes.includes(near2));
});

test('contact keeps count: what is passed on is shared, never doubled, and never more than there was — for everything alike', () => {
  const total = (...ns) => ns.reduce((s, n) => s + n.v.sum, 0);
  // every carrier hands on the same way: what its material passes of what clings to it, and it is out what was taken
  const carrier = (ex, x, z, mat = soil) => { const c = ex.add(node(x, z, mat)); c.offers = (O, had) => c.v.offers(O, had); c.lift = (el, u) => c.v.lift(el, u); c.back = (el, u) => c.v.back(el, u); return c; };
  let ex = new Exchange({ period: 0.5 }), wet = carrier(ex, 0, 0), a = ex.add(node(0.8, 0, soil)), b = ex.add(node(-0.8, 0, soil)), c = ex.add(node(0, 0.8, soil));
  wet.v.take('water', 3); ex.step(0.5); near(total(wet, a, b, c), 3, 'three neighbours do not make three times the water'); near(wet.v.on('water'), 2.5); near(a.v.on('water') + b.v.on('water') + c.v.on('water'), 0.5);
  for (let i = 0; i < 20; i++) ex.step(0.5); near(total(wet, a, b, c), 3, 'and it never becomes more, however long they touch'); assert.ok(wet.v.on('water') <= 0.15 + 1e-9, 'until all but a trace is handed on');
  // the last of it: less is left than a round would give
  ex = new Exchange({ period: 0.5 }); wet = carrier(ex, 0, 0); a = ex.add(node(0.8, 0, soil)); b = ex.add(node(-0.8, 0, soil)); wet.v.take('water', 0.3); ex.step(0.5);
  near(total(wet, a, b), 0.3, 'what is left is all there is to give'); near(wet.v.on('water'), 0);
  // nobody is let off: a giver that keeps no account of its own is still held to its offer, and saying it lost nothing changes nothing
  ex = new Exchange({ period: 0.5 }); const tap = ex.add(node(0, 0, soil, { offers: (O) => O.push('water', 0.5) })); a = ex.add(node(0.8, 0, soil)); b = ex.add(node(-0.8, 0, soil)); ex.step(0.5);
  near(a.v.on('water') + b.v.on('water'), 0.5); tap.gave = () => 0; ex.step(0.5); near(a.v.on('water') + b.v.on('water'), 1, 'there is no such thing as a flame fed from within');
  // one that takes only part leaves the rest for the next
  ex = new Exchange({ period: 0.5 }); wet = carrier(ex, 0, 0, soil.with('ball', { pass: 1 })); const sip = ex.add(node(0.8, 0, soil)); sip.take = (el, u) => sip.v.take(el, u * 0.25); b = ex.add(node(-0.8, 0, soil)); wet.v.take('water', 2); ex.step(0.5);
  near(sip.v.on('water'), 0.125, 'a quarter of its half'); near(b.v.on('water'), 0.875, 'and what it left goes on to the other'); near(total(wet, sip, b), 2);
  // and nothing is handed back in the round it was handed over: two that pass to each other do not just swap
  ex = new Exchange({ period: 0.5 }); const p = carrier(ex, 0, 0), q = carrier(ex, 0.8, 0); p.v.take('volt', 3); ex.step(0.5); near(q.v.on('volt'), 0.5, 'whichever of them the round came to first'); near(p.v.on('volt'), 2.5);
  ex = new Exchange({ period: 0.5 }); const q2 = carrier(ex, 0.8, 0), p2 = carrier(ex, 0, 0); p2.v.take('volt', 3); ex.step(0.5); near(q2.v.on('volt'), 0.5); near(p2.v.on('volt'), 2.5);
  // taken off the surface, or out of the inside, to be given elsewhere: no more than is there
  const l = thing(lamp('water')); l.v.fill('water', 6); l.v.fill('volt', 1); near(l.v.draw('volt', 0.25), 0.25); near(l.v.inside('volt'), 0.75); near(l.v.draw('volt', 5), 0.75); assert.equal(l.v.draw('volt', 1), 0); assert.equal(l.v.lift('fire', 1), 0);
  l.v.out.ice = 0.4; near(l.v.lift('ice', 1), 0.4); assert.equal(l.v.on('ice'), 0); near(l.v.draw('water', 9), 6); assert.deepEqual(l.log, ['spent'], 'drawn dry of what it lives on, it falls back');
});

test('conduction: what a thing conducts crosses to the next thing that conducts it', () => {
  const ex = new Exchange({ period: 0.5 }), wet = (x, c) => ex.add(node(x, 0, soil, { conducts: (el) => (el === 'volt' ? c : 0) }));
  const live = wet(0, 2); live.offers = (O) => { if (live.v.on('volt') > 0.2) O.push('volt', 0.5); if (live.v.on('water') > 0.2) O.push('water', 0.5); }; live.v.take('volt', 3); live.v.take('water', 3);
  const near1 = wet(2.5, 2), far = wet(4, 2), short = wet(-2.8, 1), dry = ex.add(node(0, 2.5, soil));
  ex.step(0.5); near(near1.v.on('volt'), 0.5, 'a gap of 1.5 is within what both carry'); assert.equal(far.v.on('volt'), 0, 'three metres is not'); assert.equal(short.v.on('volt'), 0, 'the lesser of the two decides'); assert.equal(dry.v.on('volt'), 0, 'and what does not conduct is not reached');
  assert.equal(near1.v.on('water'), 0, 'only what is conducted crosses: the water stays where it is');
  near(ex.lean('fire').x, 0); ex.wind.x = 1; const ex2 = new Exchange({ carried: { fire: 1 }, drift: 3 }); ex2.wind.z = -0.5; near(ex2.lean('fire').z, -1.5); near(ex2.lean('water').z, 0, 'the wind shifts only what it carries');
});

test('whatever is wet conducts, and for no other reason: a number of the matter, read off what lies on a thing and what it is made of', () => {
  const rock = material('rock', { hold: 2, fade: 0, conduct: { volt: 1.5 } }), hide = material('hide', { hold: { steam: 0, _: 2 }, fade: 0, pass: 0.5, conduct: { volt: 1.5 } }), dull = material('dull', { hold: 2, fade: 0 });
  const pond = material('pond', { hold: 6, fade: 0, shuns: ['water'], made: { water: 1 }, store: { water: 1, _: 0 }, conduct: { volt: 2.6 } });
  assert.deepEqual(RUNS.volt, ['water', 'steam'], 'lightning runs through water, and through cloud: said once, beside the table');
  for (const m of [rock, hide]) { const v = thing(m).v; assert.equal(v.conducts('volt'), 0, m.name + ': dry, it carries nothing across'); v.take('water', 1); assert.equal(v.conducts('volt'), 1.5, m.name + ': wet, it carries lightning as far as its matter says'); assert.equal(v.conducts('fire'), 0, 'and nothing else'); v.lift('water', 0.9); assert.equal(v.conducts('volt'), 0, 'damp is not wet'); }
  { const v = thing(rock).v; v.take('steam', 1); assert.equal(v.conducts('volt'), 1.5, 'a cloud on it does as well as water'); }
  assert.equal(thing(pond).v.conducts('volt'), 2.6, 'what is made of water is wet with nothing lying on it'); { const v = thing(dull).v; v.take('water', 2); assert.equal(v.conducts('volt'), 0, 'and matter that conducts nothing does not, however wet'); }
  // in an exchange, through the node every host shares (carrier): two wet things of different matter with a gap between them, and a dry one as near
  const ex = new Exchange({ period: 0.5 }), put = (x, m) => { const h = node(x, 0, m); h.vessel = h.v; return ex.add(Object.assign(h, carrier)); }, a = put(0, rock), b = put(2.2, hide), c = put(-2.2, hide);
  a.v.take('water', 1); b.v.take('water', 1); a.v.take('volt', 1); ex.step(0.5); assert.ok(b.v.on('volt') > 0, 'lightning crosses from wet stone to wet hide'); assert.equal(c.v.on('volt'), 0, 'not to the dry hide'); near(a.v.on('volt') + b.v.on('volt'), 1, 'and what crossed is gone from where it was');
  for (const m of [rock.with('mean rock', { pass: 0 }), hide.with('mean hide', { pass: 0 })]) { const v = thing(m).v, O = []; v.take('volt', 1); v.offers(O); assert.deepEqual(O, [], m.name + ': dry, it keeps its charge to itself'); v.out.water = 1; v.offers(O); assert.deepEqual(O, ['volt', 0.5], m.name + ': wet, the charge runs out of it all the same, and only the charge'); }
  class Host { constructor(m) { this.vessel = new Vessel(this, m); } lift() { return -1; } } carries(Host); const hh = new Host(rock); hh.vessel.take('water', 1); assert.equal(hh.conducts('volt'), 1.5, 'a class is given the same node'); assert.equal(hh.lift('water', 1), -1, 'and keeps what it says itself');
  // the charge in something wet gets out of its heart too: water on it is the way out
  const lv = thing(lamp('volt').with('lamp:volt', { conduct: { volt: 1.5 } })).v; lv.fill('volt', 4); let O = []; lv.offers(O); assert.deepEqual(O, [], 'a dry lightning lamp keeps its charge'); lv.take('water', 1); O = []; lv.offers(O); assert.deepEqual(O, ['water', 0.5, 'volt', 0.5], 'a wet one lets it out, as much a round as its matter passes');
  near(lv.lift('volt', 0.5), 0.5, 'and what is taken of it comes out of its store'); near(lv.inside('volt'), 3.5);
});

test('supply: the world keeps giving to whatever it reaches', () => {
  const ex = new Exchange(), a = ex.add(node(0, 0, cup)), b = ex.add(node(5, 0, cup, { roof: true }));
  const sky = ex.source('rain', ['water']), rain = sky.supply({ el: 'water', units: 1, every: 2, reach: (n) => (n.roof ? 0 : 1), by: 'rain' });
  for (let i = 0; i < 200; i++) { ex.step(0.1); a.v.update(0.1); b.v.update(0.1); }
  assert.equal(a.kind, 'lamp:water'); assert.equal(a.how, 'supply'); assert.equal(a.from, 'rain'); assert.equal(b.kind, 'cup'); assert.ok(b.v.empty);
  near(sky.made.water, 10, 'ten showers on the one thing they reached'); rain.off = true; const was = a.v.sum; for (let i = 0; i < 50; i++) ex.step(0.1); assert.equal(a.v.sum, was); near(sky.made.water, 10);
});

test('a thing that is not round, and the ground that is everywhere', () => {
  const ex = new Exchange(), ground = ex.add({ pos: { x: 0, y: 0, z: 0 }, distTo: (x, y) => y, got: [], take(el, u, src, how, at) { this.got.push([how, at.x ?? at.pos.x, +u.toFixed(2)]); return u; } });
  const beam = ex.add(Object.assign(node(0, 0, wood), { distTo: (x, y, z) => Math.hypot(Math.max(Math.abs(x) - 4, 0), y, z) }));
  const orb = ex.source('orb'); orb.release(30, 0, 5, 2, 'fire', 2); assert.deepEqual(ground.got, [['release', 30, 2]]); assert.equal(beam.v.on('fire'), 0);
  orb.release(4.5, 0, 0, 1, 'fire', 2); assert.ok(beam.v.on('fire') > 0, 'the end of the beam is within reach');
  const ball = ex.add(node(-20, 0.4, soil, { reach: 0.5, offers: (O) => O.push('water', 0.5) })); ground.got.length = 0; ex.step(0.5);
  assert.deepEqual(ground.got, [['contact', -20, 0.5]], 'what rolls on the ground leaves its mark there');
});

test('the whole of it: in a world left to itself there is never more than its sources made and its things were made of', () => {
  // a field of everything, a few sources, and a long time: orbs of every kind thrown about, rain, wind, things touching — and the sum only ever goes down
  let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296, pick = (a) => a[Math.floor(rnd() * a.length)];
  const ex = new Exchange({ period: 0.5, carried: { fire: 1, steam: 1 }, drift: 2.5 }), things = [], mats = [soil, soil, cup, stone, wood, wood, soil.with('ball', { pass: 1 })]; let born = 0;
  for (let i = 0; i < 40; i++) { const m = pick(mats), h = node((i % 8) * 1.1, Math.floor(i / 8) * 1.1, m); h.offers = (O, had) => h.v.offers(O, had); h.lift = (el, u) => h.v.lift(el, u); h.back = (el, u) => h.v.back(el, u); h.conducts = (el) => (el === 'volt' && h.v.on('water') > 0.2 ? 1.5 : 0);
    h.onReact = (rx, d) => { if (d.product && d.product !== 'seed' && d.product !== 'blast') ex.spill(h.pos.x, 0, h.pos.z, 2.5, d.product === 'scatter' || d.product === 'crystal' ? d.with : d.product, d.amount, h); };   // what it cannot keep goes back to the world, as a game would send it
    for (const e in m.made) born += m.made[e]; things.push(ex.add(h)); }
  const orb = ex.source('orb'), sky = ex.source('rain', ['water']); sky.supply({ el: 'water', units: 0.5, every: 3 });
  const sum = () => things.reduce((s, h) => s + h.v.sum, 0), made = () => orb.total + sky.total; assert.equal(sum(), born);
  for (let t = 0; t < 1200; t++) {
    if (t % 25 === 0) orb.release(rnd() * 8, 0, rnd() * 5, 2.4, pick([...ELS, 'wind', 'stone']), 4); if (t % 200 === 0) { ex.wind.x = rnd() * 2 - 1; ex.wind.z = rnd() * 2 - 1; }
    const before = sum(), was = made(); ex.step(0.1); for (const h of things) h.v.update(0.1);
    assert.ok(sum() <= before + (made() - was) + 1e-6, `at step ${t} the world grew by ${sum() - before - (made() - was)} of its own accord`);
  }
  assert.ok(sum() <= born + made() + 1e-6); assert.ok(made() > 100, 'and a good deal was made, all of it by the two that may');
});

console.log(`evolve: all ${n} tests passed`);
