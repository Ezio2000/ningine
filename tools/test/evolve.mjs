// Framework test — elemental evolution, with made-up materials that belong to no game. Plain node, no browser:
//   node tools/test/evolve.mjs
import assert from 'node:assert/strict';
import { meeting, pairReaction, RUNS } from '../../packages/gameplay/src/elements/reactions.js';
import { material, Material } from '../../packages/gameplay/src/evolve/material.js';
import { Vessel, carrier, carries } from '../../packages/gameplay/src/evolve/vessel.js';
import { Exchange, Source } from '../../packages/gameplay/src/evolve/exchange.js';
import { impressionable } from '../../packages/gameplay/src/evolve/nature.js';
import { Living } from '../../packages/gameplay/src/evolve/living.js';
import { Aftermath } from '../../packages/gameplay/src/evolve/aftermath.js';
import { Land } from '../../packages/gameplay/src/evolve/land.js';
import { Chain } from '../../packages/gameplay/src/combat/chain.js';

let n = 0; const test = (name, fn) => { fn(); n++; console.log('ok    ' + name); };
const near = (a, b, what) => assert.ok(Math.abs(a - b) < 1e-6, `${what || ''} ${a} ≠ ${b}`);

// a toy world: a cup that drinks anything and becomes what it drank, the lamp it becomes, slow stone, timber, plain ground
const ELS = ['fire', 'water', 'ice', 'flora', 'volt'];
const cup = material('cup', { hold: 1, fade: 0.1, pour: 1, store: 20, leak: 0.1, turns: ELS.map((el) => ({ el, at: 3, to: 'lamp:' + el })) });
const lamp = (el) => material('lamp:' + el, { own: el, shuns: ['steam'], hold: 1, fade: 0.1, pour: 0.5, store: { [el]: 20, _: 0 }, steps: [9, 17], spent: 'cup', proof: 1 });
const stone = material('stone', { hold: 2, fade: 0, seep: 0.5, store: 6, turns: [{ el: 'water', at: 3, to: 'spring' }] });
// timber is made of something fire turns into more fire: that — and nothing else — is why it burns
const wood = material('wood', { only: ['fire', 'water'], own: 'flora', made: { flora: 4 }, store: { flora: 4, _: 0 }, hold: 1, fade: { fire: 0.1, _: 0.25 }, pass: 0.25, spent: 'ash' });
const soil = material('soil', { hold: { wind: 0, stone: 0, _: 6 }, fade: 0.3 });
/** a host that does what a game would: swaps materials on a turn, writes everything down */
const thing = (mat) => { const h = { log: [], kind: mat.name }; h.v = new Vessel(h, mat);
  h.onTurn = (t, v) => { h.log.push('turn:' + t.to); h.kind = t.to; if (t.to.startsWith('lamp:')) h.shed = v.become(lamp(t.el)); };
  h.onSpent = (v) => { h.log.push('spent'); h.kind = v.m.spent; if (h.kind === 'cup') v.become(cup); };
  h.onStep = (lv, was) => h.log.push(`step:${was}>${lv}`); h.onReact = (rx, d) => { h.log.push(`${rx}${d.inside ? '*' : ''}${d.beat ? '~' : ''}${d.product ? '→' + d.product : ''}`); h.last = d; if (d.beat) h.beaten = (h.beaten || 0) + d.amount; }; return h; };   // (~: no meeting but a beat of two that lie together and wear; beaten: how much those beats told of in all)

/** a thing with a place: a node of an exchange */
const node = (x, z, mat, more = {}) => { const h = thing(mat); return Object.assign(h, { pos: { x, y: 0, z }, reach: 0.5, take: (el, u, src, how) => { h.how = how; h.from = src; return h.v.take(el, u); } }, more); };

test('a material: one number for all elements, or one each', () => {
  assert.ok(cup instanceof Material); assert.equal(cup.hold('fire'), 1); assert.equal(wood.fade('fire'), 0.1); assert.equal(wood.fade('water'), 0.25); assert.equal(stone.seep('water'), 0.5); assert.equal(wood.seep('water'), 0); assert.equal(cup.pass('fire'), 0.5, 'what a thing hands on by touch is a number of its material, too');
  assert.ok(wood.takes('fire')); assert.ok(!wood.takes('volt')); assert.ok(material('rock', { shuns: ['wind'] }).takes('fire')); assert.ok(!material('rock', { shuns: ['wind'] }).takes('wind'));
  assert.ok(cup.lets('fire')); assert.ok(!soil.lets('fire'), 'nothing gets into plain ground'); assert.ok(stone.lets('water')); assert.ok(!wood.lets('fire'), 'flame gets into timber but finds no room to stay'); assert.ok(!wood.lets('water'));
  assert.equal(wood.store('flora'), 4); assert.equal(wood.store('fire'), 0); assert.ok(wood.deep); assert.ok(!soil.deep); assert.equal(wood.made.flora, 4); assert.ok(soil.carries('water')); assert.ok(!soil.carries('wind')); assert.ok(!soil.carries('water', true)); assert.ok(cup.carries('water', true));
  assert.equal(soil.brim('fire'), 0); assert.deepEqual(soil.wear, {}); assert.equal(soil.hold('wind'), 0); assert.equal(soil.hold('ice'), 6);
  assert.equal(cup.turn('ice').to, 'lamp:ice'); assert.equal(stone.turn('fire'), undefined); assert.equal(cup.with('big', { hold: 5 }).hold('fire'), 5); assert.equal(cup.with('big', { hold: 5 }).store('ice'), 20);
});

test('no material makes an element: none grows on it by itself, and only what says so is a source', () => {
  assert.throws(() => material('magic', { fade: { fire: -0.5 } }), /nothing makes an element but a source/); assert.throws(() => material('magic', { fade: -1 }), /source/); assert.throws(() => material('magic', { feeds: { fire: 1 } }), /source/);
  assert.throws(() => material('spring', { own: 'water', wells: 1 }), /source/, 'nothing wells up but in a source'); assert.throws(() => material('spring', { source: true }), /own/); assert.ok(material('spring', { own: 'water', source: true }).source); assert.ok(!cup.source); assert.ok(!lamp('fire').source);
});

test('meetings: who uses up whom and by what measure, what one becomes, what wears away, what wind and stone do to anything', () => {
  assert.equal(meeting('fire', 'water').rx, 'vaporize'); assert.equal(meeting('water', 'fire'), meeting('fire', 'water')); assert.equal(meeting('fire', 'ice').leaves, 'water');
  assert.equal(meeting('fire', 'water').leaves, 'steam', 'what a meeting leaves is an element again'); assert.equal(meeting('ice', 'steam').leaves, 'water'); assert.equal(meeting('steam', 'fire'), null);
  // the measures: one table of them, for whatever the two meet on
  const m = (a, b) => { const r = meeting(a, b); return r.a + ':' + r.per; };
  assert.equal(m('fire', 'water'), 'water:2', 'water puts out twice its measure of fire'); assert.equal(m('fire', 'ice'), 'fire:2'); assert.equal(m('flora', 'water'), 'flora:2'); assert.equal(m('fire', 'volt'), 'fire:1'); assert.equal(m('ice', 'volt'), 'volt:1');
  assert.equal(meeting('wind', 'fire').product, 'scatter'); assert.equal(meeting('ice', 'wind'), meeting('wind', 'fire'), 'wind does the same to everything'); assert.equal(meeting('wind', 'fire').per, 0.5); assert.equal(meeting('stone', 'volt').product, 'crystal'); assert.ok(meeting('wind', 'ice').open && meeting('wind', 'ice').on === 'a', 'as it arrives, and only with what lies open'); assert.equal(meeting('wind', 'stone'), null); assert.equal(meeting('wind', 'wind'), null);
  { const f = meeting('ice', 'water'); assert.equal(f.each, 0.8, 'frost and water: whichever comes takes eight tenths of its measure of the other'); assert.equal(f.leaves, 'frozen', 'and what they leave is no ice: a freeze, that thaws'); assert.equal(f.gain, 2); assert.equal(meeting('fire', 'frozen').rx, 'melt'); assert.equal(meeting('volt', 'frozen').rx, 'superconduct'); const q = meeting('flora', 'volt'); assert.equal(q.each, 0.8); assert.equal(q.leaves, 'quicken'); assert.equal(q.plus, 0.4); }
  assert.equal(meeting('volt', 'quicken').rx, 'aggravate'); assert.equal(meeting('quicken', 'flora').rx, 'spread'); assert.equal(meeting('quicken', 'water').rx, 'bloom'); assert.equal(meeting('fire', 'flora').slow, 0.2, 'fire eats what is green, two tenths a second'); assert.ok(meeting('fire', 'flora').turns); assert.equal(meeting('fire', 'quicken').rx, 'burning'); assert.equal(meeting('fire', 'fire'), null);
  assert.equal(meeting('volt', 'water').slow, 0.4, 'lightning and water do nothing as they meet: they wear each other away'); assert.equal(meeting('ice', 'volt').rx, 'superconduct');
  assert.equal(pairReaction('volt', 'flora'), 'quicken');
  assert.equal(pairReaction('water', 'fire'), 'vaporize'); assert.equal(pairReaction('volt', 'water'), 'charged'); assert.equal(pairReaction('wind', 'ice'), 'swirl'); assert.equal(pairReaction('fire', 'fire'), null); assert.equal(pairReaction('wind', 'stone'), null);
});

test('the table has no way of meeting that nothing uses: what turns into another turns as it wears, never at a stroke', () => {
  const ALL = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora', 'steam', 'quicken', 'frozen']; let rows = 0;
  for (const x of ALL) for (const y of ALL) { const m = meeting(x, y); if (!m) continue; rows++; const ways = [m.per, m.each, m.slow].filter((w) => w !== undefined).length; assert.equal(ways, 1, `${x}+${y} meets in one of the three ways`); if (m.turns) assert.ok(m.slow > 0, `${x}+${y}: turning is a slow thing`); assert.equal(m.both, undefined); }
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
  assert.deepEqual(seen, ['lamp:volt', 'cup', 'lamp:water'], 'no rule was written for a lamp in a river: it is the same wearing, of what lies on it and what lies in it'); assert.ok(h.log.includes('charged~'), 'and the same beats');
  h = thing(cup); v = h.v; v.take('volt', 3); v.take('water', 3); v.out = {}; for (let i = 0; i < 20; i++) v.update(0.1); assert.ok(h.log.includes('charged*~'), 'where both have got in, they are told from its heart');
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
  // a freeze, stone breaks — on ground, on hide, on a stone alike: twice its measure of it, into splinters of ice that do not stay. And it is only stone coming that does it: a freeze that comes to a coat of stone leaves that be
  for (const m of [soil, material('hide', { hold: { wind: 0, stone: 0, _: 2 }, fade: 0 }), stone]) { h = thing(m); h.v.out.frozen = 2; h.v.take('stone', 0.5); near(h.v.on('frozen'), 1, m.name); assert.equal(h.log[0], 'shatter→ice', m.name); near(h.last.amount, 1); assert.deepEqual(h.last.used, { stone: 0.5, frozen: 1 }, 'a host is told what went into it'); }
  h = thing(material('coat', { hold: 6, fade: 0 })); h.v.coat('stone', 4); h.v.take('frozen', 2); near(h.v.on('stone'), 4); near(h.v.on('frozen'), 2); assert.deepEqual(h.log, []);
});

test('what a thing is made of lies in the heart of it — or open, if it has none; and its own element meets what lies on it before it gets there', () => {
  const pool = material('pool', { own: 'water', made: { water: 4 }, hold: { wind: 0, stone: 0, water: 4, _: 2 }, fade: 0 }), ice = material('sheet', { own: 'ice', made: { ice: 3 }, hold: 6, fade: 0 });
  let v = thing(pool).v; near(v.on('water'), 4, 'a pool is all surface'); assert.equal(v.inside('water'), 0); assert.ok(v.full); near(thing(wood).v.inside('flora'), 4); v.take('fire', 4); near(v.on('water'), 2, 'so what falls on it meets it at once'); near(v.on('steam'), 2); assert.ok(!v.full);
  v.take('water', 9); near(v.on('water'), 4, 'and it holds no more of itself than it was'); v.out.steam = 0; assert.equal(v.take('water', 1), 0, 'full, it takes no more of that: whoever would hand it some keeps it'); v = thing(pool).v; v.take('stone', 2); near(v.on('water'), 3, 'stone and wind get at it too'); v.take('wind', 2); near(v.on('water'), 2);
  v = thing(ice).v; v.take('fire', 1.5); assert.equal(v.on('ice'), 0, 'a sheet of ice melted through'); near(v.on('water'), 3); v.take('ice', 1); near(v.on('frozen'), 1.6, 'and frost closes it again');
  // on a lamp, a pool, a coat: what is a thing's own is held to the table like anything else
  for (const [h, own] of [[thing(lamp('fire')), 'fire'], [thing(material('ember', { own: 'fire', hold: 4, fade: 0 })), 'fire']]) { h.v.out.water = 1; h.v.take(own, 4); assert.equal(h.v.on('water'), 0, 'fire that comes to something of fire dries it first'); near(h.v.on('fire') + h.v.inside('fire'), 2, 'and is that much the less'); assert.equal(h.log[0].split('→')[0], 'vaporize'); }
  const w = thing(lamp('wind')); w.v.out.fire = 1; w.v.take('wind', 4); assert.deepEqual(w.log, ['swirl→scatter'], 'wind into a lamp of wind blows off what clings to it, on the way in'); near(w.v.inside('wind'), 2);
  // when it is no more, all of it comes out: from both, once
  const c = thing(cup); c.v.take('water', 2.5); const all = c.v.drain(); assert.deepEqual(all, ['water', 1, 'water', 1.5]); assert.ok(c.v.empty); assert.deepEqual(c.v.drain(), []);
  const born = Vessel.born; thing(wood).v.foresee('fire', 1); near(Vessel.born - born, 4, 'to look at what would happen brings nothing into the world');
});

test('what a thing has become it holds, and nothing else: another element meets it, or lies on the outside of it and wears off', () => {
  for (const [own, other] of [['ice', 'flora'], ['water', 'wax']]) { const h = thing(cup), v = h.v; v.take(own, 4); assert.equal(h.kind, 'lamp:' + own); h.log.length = 0; v.take(other, 6); near(v.inside(other), 0, 'no room for it in there'); near(v.on(other), 1, 'as much as its surface can hold'); near(v.inside(own), 4); assert.deepEqual(h.log, []); v.update(20); assert.ok(v.on(other) === 0 && v.inside(own) === 4, 'and that wears off'); }
  // what had gathered beside the element that turned it is handed back: it is not gone, and it is not kept
  const c = thing(cup); c.v.take('ice', 3); c.v.take('flora', 4); assert.equal(c.kind, 'lamp:flora'); assert.deepEqual(c.shed.map((x) => (typeof x === 'number' ? +x.toFixed(6) : x)), ['ice', 2]); near(c.v.inside('ice'), 0); near(c.v.on('ice'), 1, 'what clung to it still does');
  // what lies on a thing and what lies in it wear each other as if they lay together: green on a lamp of fire burns, fire on a lamp of green eats it to the last
  const f = thing(cup); f.v.take('fire', 4); f.v.take('flora', 2); for (let i = 0; i < 60; i++) f.v.update(0.1); assert.ok(f.v.on('flora') === 0 && f.v.inside('fire') > 4, 'and the fire is the more for it'); assert.ok(f.log.includes('burning~'));
  const g = thing(cup); g.v.take('flora', 4); g.v.take('fire', 1); for (let i = 0; i < 400 && g.kind !== 'cup'; i++) g.v.update(0.1); assert.equal(g.kind, 'cup', 'burnt out');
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

test('water goes down and fire goes up — a number of the element, whatever the thing is made of', () => {
  const sinks = { water: 1, fire: -0.8 }, get = (el, ys, mats) => { const ex = new Exchange({ period: 0.5, sinks }), from = node(0, 0, soil), to = ys.map((y, i) => { const n = node(i ? -0.8 : 0.8, 0, mats[i]); n.pos.y = y; return n; }); from.offers = (out) => out.push(el, 1); from.lift = (e, u) => u; for (const n of [from, ...to]) ex.add(n); ex.step(0.5); return to.map((n) => n.v.on(el)); };
  for (const m of [soil, wood, material('hide', { hold: { wind: 0, stone: 0, _: 2 }, fade: 0 })]) {
    let [low, high] = get('water', [-0.5, 0.5], [m, m]); near(low, 0.75, m.name + ': three parts of it go down'); near(high, 0.25); [low, high] = get('fire', [-0.5, 0.5], [m, m]); near(low, 0.3, m.name + ': fire, the other way'); near(high, 0.7);
    [low, high] = get('water', [0, 1], [m, m]); near(low, 1, m.name + ': none of it climbs a wall'); assert.equal(high, 0); [low, high] = get('water', [0, 0], [m, m]); near(low, high, 'on the level it is as it was');
  }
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

test('a source that wells keeps itself: a unit at a time, until it is full, in whatever is made of it — and what comes forth meets what lies there', () => {
  const ex = new Exchange(), ember = material('ember', { own: 'fire', source: true, wells: 0.5, made: { fire: 2 }, hold: { fire: 2, _: 2 }, fade: 0 }), spring = material('spring', { own: 'water', source: true, wells: 1, store: { water: 3, _: 0 }, pour: 1, hold: 1, fade: 0 });
  const put = (x, m, more) => { const h = node(x, 0, m, more); h.vessel = h.v; return ex.add(h); }, a = put(0, ember), b = put(20, ember), s = put(40, spring), asleep = put(60, spring, { wells: () => false });
  assert.deepEqual([...ex.sources.keys()].sort(), ['ember', 'spring'], 'a matter that is a source is on the list as soon as a thing of it is in the world'); assert.equal(ex.sourceOf(ember), ex.source('ember')); near(ex.source('ember').total, 0);
  for (let i = 0; i < 100; i++) ex.step(0.1); near(a.v.on('fire'), 2); near(ex.source('ember').total, 0, 'a full one brings nothing forth'); near(s.v.inside('water'), 3); near(ex.source('spring').total, 3, 'what it makes is on the books'); assert.ok(asleep.v.empty, 'one that does not well just now stays as it is');
  a.v.take('water', 1); assert.equal(a.v.on('fire'), 0, 'put out'); for (let i = 0; i < 45; i++) ex.step(0.1); near(a.v.on('fire'), 2, 'it is up again by itself, in its own time'); near(b.v.on('fire'), 2); near(ex.source('ember').total, 2);
  a.v.lift('fire', 9); a.v.out.water = 0.5; for (let i = 0; i < 20; i++) ex.step(0.1); assert.equal(a.v.on('water'), 0, 'and what wells up in it dries it, as fire that came from anywhere would'); assert.equal(a.log.at(-1).split('→')[0], 'vaporize');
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

// ── the ground, the living, and what comes of a meeting: a small world of all three ──
const turf = material('turf', { own: 'flora', made: { flora: 1 }, store: { flora: 1, _: 0 }, hold: { wind: 0, stone: 0, _: 1.5 }, fade: { fire: 0.2, _: 0.1 }, pass: 0.5, brim: { fire: 0.5 }, wear: { burning: 5 } });
const sod = material('sod', { hold: { wind: 0, stone: 0, _: 1.5 }, fade: 0.1, pass: 0.5 });
const river = material('river', { own: 'water', source: true, wells: 1, made: { water: 2 }, hold: { wind: 0, stone: 0, _: 2 }, fade: { water: 0, frozen: 0, volt: 0, _: 0.2 }, pass: { volt: 2, _: 0.5 }, conduct: { volt: 2 }, bears: { frozen: 0.2, ice: 0.3 } });
const melt = material('melt', { own: 'fire', source: true, wells: 0, made: { fire: 2 }, hold: { wind: 0, stone: 0, _: 2 }, fade: { fire: 0, _: 0.2 }, bears: { fire: -0.4 } });
const MATTER = { turf, sod, river, melt };
const flesh = impressionable(material('flesh', { hold: { steam: 0.5, wind: 0, stone: 0, _: 2 }, fade: 0.1, conduct: { volt: 1.5 } }), ['fire', 'water', 'volt', 'ice', 'flora']);
const fleece = impressionable(material('fleece', { hold: { wind: 0, stone: 0, _: 4 }, fade: 0.05, pour: { _: 0.5, steam: 0 } }), ['fire', 'water', 'volt', 'ice', 'flora']);
const PAIN = { reach: { fire: 10, volt: 6, ice: 4, steam: 3 }, meet: { vaporize: 8 }, wear: { charged: 8, burning: 12 }, mend: 5, brittle: 1.5, freeze: { least: 0.5, wane: 0.7, floor: 0.2, mend: 0.1, grace: 1 } };
/** kinds: a row of letters for each row of squares (t turf, s sod, r river, m melt, a blank: no ground) */
const world = (kinds, o = {}) => {
  const W = { time: 0, exchange: new Exchange({ carried: { fire: 1 }, drift: 2 }), rng: { next: () => 0.25 }, events: [], chain: o.chain ? new Chain(() => W.time) : undefined }; W.aftermath = new Aftermath(W, { rows: o.rows || {}, least: 0.3, tell: (rx, at, d) => W.events.push({ rx, at, d }) });
  const K = { t: 'turf', s: 'sod', r: 'river', m: 'melt' }; W.land = new Land(W, MATTER, { x0: 0, z0: 0, w: kinds[0].length, d: kinds.length, cell: 1, kindAt: (x, z) => { const k = K[kinds[Math.floor(z)][Math.floor(x)]]; return k ? { over: k, y: 0, afloat: k === 'river' || k === 'melt' } : null; } });
  W.live = []; W.step = (t) => { for (let i = 0, n = Math.round(t * 20); i < n; i++) { W.time += 0.05; W.exchange.step(0.05); W.land.update(0.05); for (const a of W.live) a.wear ? a.wear(0.05) : a.v.update(0.05); } };
  W.creature = (x, z, mat, more = {}) => { const a = new Living(W, { matter: mat, hp: 100, pain: PAIN, natures: { store: 6, wells: 0 }, ...more }); a.pos = { x, y: 0, z }; a.reach = 0.5; W.exchange.add(a); W.live.push(a); return a; };
  W.thing = (x, z, mat) => { const h = node(x, z, mat); h.vessel = h.v; Object.assign(h, carrier, { onReact: (rx, d) => { h.log.push(rx); W.aftermath.react(h, rx, d); } }); h.v.host = h; W.exchange.add(h); W.live.push(h); return h; }; return W;
};

test('a grass fire is a beam burning and one thing touching the next: the same two rules carry it over turf and along a row of beams', () => {
  const beam = turf.with('beam', { fade: { fire: 0.2, _: 0.1 } }), W = world(['tttttttt']), B = Array.from({ length: 8 }, (_, i) => W.thing(i + 0.5, 20, beam));
  W.land.at(0.5, 0.5).take('fire', 0.1); B[0].take('fire', 0.1); W.exchange.t = 0.05; W.step(0.1); assert.ok(W.land.at(1.5, 0.5).vessel.on('fire') === 0 && B[1].v.on('fire') === 0, 'an ember is not yet a fire: nothing is handed on before there is enough of it');
  W.step(14); for (let i = 0; i < 8; i++) { near(W.land.at(i + 0.5, 0.5).vessel.inside('flora'), 0, 'burnt turf'); near(B[i].v.inside('flora'), 0, 'burnt beam'); }
  W.step(20); assert.equal(W.land.at(3.5, 0.5).vessel.on('fire'), 0, 'and then it is out'); assert.ok(W.land.live.length === 8, 'what has burnt is not what it was: the ground remembers it'); W.land.at(3.5, 0.5).take('fire', 0.5); W.step(0.5); assert.ok(W.land.at(3.5, 0.5).vessel.on('fire') < 0.5, 'and there is nothing left there to burn');
});
test('the world moves, and the ground is another ground: whatever comes over whatever it was, only what has changed changes, what lay there lies there still, and it goes back the same way', () => {
  for (const [dry, wet, lies] of [['turf', 'river', 'steam'], ['sod', 'river', 'steam'], ['turf', 'melt', 'steam'], ['sod', 'melt', 'steam']]) {
    const W = world(['tstststs']), L = W.land, was = L.kindAt, row = [...'tstststs'].map((c) => ({ t: 'turf', s: 'sod' }[c])), told = [], over = (x) => x > 2 && row[Math.floor(x)] === dry; W.land.at(0.5, 0.5).take(lies, 0.4); const q = L.at(row.indexOf(dry, 3) + 0.5, 0.5); q.take(lies, 0.5); const lay = q.vessel.on(lies) + q.vessel.inside(lies), n = row.filter((k, i) => i > 1 && k === dry).length;
    L.kindAt = (x, z) => (over(x) ? { over: wet, y: 0.2, afloat: true } : was(x, z)); assert.equal(L.survey((s, now) => told.push(now)), n, 'as many squares as it has come over'); assert.ok(told.every((k) => k === wet), 'and whoever moved it is asked, square by square'); assert.equal(L.survey(), 0, 'it is asked again: nothing has moved since');
    row.forEach((k, i) => assert.equal(L.at(i + 0.5, 0.5).over, over(i + 0.5) ? wet : k, `${dry} under ${wet}, square ${i}`)); assert.equal(q.y, 0.2, 'it lies as high as the world says'); { const now = q.vessel.on(lies) + q.vessel.inside(lies), most = MATTER[wet].hold(lies); assert.ok(now > 0.09 && now <= lay + 1e-6 && (now > lay - 0.05 || most < lay), `${lies} that lay on ${dry} lies on ${wet}: ${now} of ${lay}, and it holds ${most}`); }
    L.kindAt = was; assert.equal(L.survey(null, (s, k) => assert.equal(k, wet)), n); row.forEach((k, i) => assert.equal(L.at(i + 0.5, 0.5).over, k)); L.kindAt = (x, z) => (x > 6 ? null : was(x, z)); L.survey(); assert.equal(L.at(7.5, 0.5), null, 'a piece of it falls away: there is no ground there'); assert.equal(L.at(5.5, 0.5).over, row[5]); W.step(0.5);
  }
});
test('downwind it goes further, over ground as over anything', () => {
  const run = (wx) => { const W = world(['ttttttttttttttt']), beam = turf.with('beam', {}), B = Array.from({ length: 15 }, (_, i) => W.thing(i + 0.5, 20, beam)); W.exchange.wind.x = wx; W.land.at(7.5, 0.5).take('fire', 0.6); B[7].take('fire', 0.6); W.step(3); const lit = (f) => [0, 1].map((s) => { let n = 0; for (let i = 1; i <= 7; i++) if (f(7 + (s ? i : -i))) n = i; return n; }); return [lit((i) => W.land.at(i + 0.5, 0.5).vessel.inside('flora') < 0.99), lit((i) => B[i].v.inside('flora') < 0.99)]; };
  const [g0, b0] = run(0), [g1, b1] = run(1); assert.equal(g0[0], g0[1], 'without a wind, as far one way as the other'); assert.ok(g1[1] > g1[0] && g1[1] > g0[1], `over turf: ${g1}`); assert.ok(b1[1] > b1[0] && b1[1] > b0[1], `along beams: ${b1}`);
});
test('water that lies on a step in the ground runs down over its edge, and stays below; fire at the foot of it gets up there — onto ground, creature and thing alike', () => {
  const run = (el, up) => { const W = world(['ssssss'], {}), at = (i) => W.land.at(i + 0.5, 0.5); W.exchange.sinks = { water: 1, fire: -0.8 }; for (let i = 3; i < 6; i++) { const q = at(i); q.y = q.pos.y = 0.9; } const who = [W.creature(up ? 3.4 : 2.6, 0.5, flesh), W.thing(up ? 3.4 : 2.6, 0.5, turf.with('beam', { own: null, made: {}, store: 0 }))]; for (const w of who) w.pos.y = up ? 0.9 : 0; at(up ? 2 : 3).take(el, 2); W.step(1.2); return [at(2).vessel.on(el), at(3).vessel.on(el), ...who.map((w) => (w.v || w.vessel).on(el))]; };
  const [foot, brow, ...below] = run('water', false); assert.ok(foot > 0.05 && brow < 2 * 0.8, `it is on its way down: ${foot} below, ${brow} above`); for (const w of below) assert.ok(w > 0, 'whoever stands under the edge gets some'); const [f0, f1, ...above] = run('fire', true); assert.ok(f1 > 0.05, `fire has climbed: ${f1}`); for (const w of above) assert.ok(w > 0, 'whoever stands at the edge catches it');
  const share = (y) => { const W = world(['sss']), at = (i) => W.land.at(i + 0.5, 0.5); W.exchange.sinks = { water: 1 }; at(2).y = at(2).pos.y = y; at(1).take('water', 2); W.step(0.55); return at(2).vessel.on('water') / at(0).vessel.on('water'); }; const about = (a, b, what) => assert.ok(Math.abs(a - b) < 0.12, `${what}: ${a}, not ${b}`); about(share(0), 1, 'on the level it goes either way'); about(share(0.4), 0.6, 'uphill there is less of it'); about(share(-0.4), 1.4, 'downhill more');
});
test('turf with rain on it does not burn; ground that is not green does not either', () => {
  const W = world(['ttttssss']); for (let i = 0; i < 4; i++) W.land.at(i + 0.5, 0.5).take('water', 1); W.land.at(0.5, 0.5).take('fire', 1); W.land.at(5.5, 0.5).take('fire', 1); W.step(6); for (let i = 0; i < 4; i++) near(W.land.at(i + 0.5, 0.5).vessel.inside('flora'), 1, 'wet turf'); assert.ok(W.events.some((e) => e.rx === 'vaporize')); assert.ok(W.land.lies(6.5, 0.5).fire === undefined || W.land.lies(6.5, 0.5).fire < 0.5);
});
test('a charge runs through water that is connected: a river, and whoever stands in it', () => {
  const W = world(['rrrrrr', 'ssssss']), a = W.creature(4.5, 0.5, flesh), b = W.creature(4.5, 4.4, flesh); W.step(1); assert.ok(a.wet, 'who stands in a river is wet'); const hp = b.hp; W.land.at(0.5, 0.5).take('volt', 2); W.land.at(0.5, 0.5).take('volt', 2); W.step(2.5); assert.ok(a.hp < 100, 'the charge has come down the river to it'); assert.ok(W.events.some((e) => e.rx === 'charged')); assert.equal(b.hp, hp, 'who stands dry, some way off, feels nothing');
});
test('a liquid bears once its matter says so: ice on a river, melt with the heat gone out of it — and lets go again', () => {
  const told = [], W = world(['rm']); W.land.tell = { froze: (q) => told.push('+' + q.over), broke: (q) => told.push('-' + q.over) }; const R = W.land.at(0.5, 0.5), M = W.land.at(1.5, 0.5); assert.ok(!R.solid && !M.solid);
  R.take('ice', 2); M.take('water', 2); W.step(0.4); assert.ok(R.solid, 'a river with ice on it'); assert.ok(M.solid, 'melt that has been put out'); assert.ok(R.icy && !M.icy); R.take('fire', 2); M.take('fire', 4); W.step(0.4); assert.ok(!R.solid && !M.solid); assert.deepEqual(told.slice().sort(), ['+melt', '+river', '-melt', '-river']);
});
test('what happens to many squares at once is told once; what each of them leaves is put back into the world by itself', () => {
  const W = world(['sss', 'sss', 'sss']); const src = W.exchange.source('sky'); src.release(1.5, 0, 1.5, 3, 'water', 1, null, { even: true }); W.step(0.1); W.events.length = 0; src.release(1.5, 0, 1.5, 3, 'fire', 1); W.land.update(0.05); const v = W.events.filter((e) => e.rx === 'vaporize'); assert.equal(v.length, 1, `nine squares steam, and it is one cloud (${v.length})`); assert.ok(v[0].d.amount > 1); let steam = 0; for (const q of W.land.live) steam += q.vessel.on('steam'); assert.ok(steam > 1.5, 'the steam lies where the water was');
});
test('what the matter cannot carry goes back into the world, whatever it happened on: a square, a creature, a thing', () => {
  const dry = { hold: { steam: 0, wind: 0, stone: 0, _: 2 }, fade: 0 }, took = (make) => { const W = world(['s']); W.land.matter = { ...MATTER, sod: material('sod', dry) }; const h = make(W), by = W.thing(1.6, 0.5, material('sponge', { hold: 9, fade: 0 })); h.take('water', 1); h.take('fire', 2); return by.v.on('steam'); };
  const a = took((W) => W.creature(0.5, 0.5, material('hide', dry))), b = took((W) => W.thing(0.5, 0.5, material('box', dry))), c = took((W) => W.land.at(0.5, 0.5)); near(a, b, 'creature, thing'); near(b, c, 'thing, square'); assert.ok(a > 0.2);
});
test('its own element is food to a creature, and any other is not — whoever threw it, and whichever element it is', () => {
  for (const [own, other] of [['fire', 'volt'], ['volt', 'fire'], ['ice', 'volt']]) for (const m of [flesh, fleece]) {
    const W = world(['s']), a = W.creature(0.5, 9, m, { nature: own }), src = W.exchange.source('someone'); a.hurt(50); src.give(a, own, 2, a); near(a.hp, 60, `${own} feeds ${m.name} of ${own}`); a.hp = a.maxHp; assert.equal(a.take(own, 1), 0, 'and when it is whole, and full, it has no use for more'); src.give(a, other, 1, a); assert.ok(a.hp < a.maxHp, `${other} hurts it, though it was its own doing`);
  }
});
test('a nature is what has gathered inside: of any flesh, by any element, however it came — and it goes as it came', () => {
  for (const m of [flesh, fleece]) for (const el of ['fire', 'water', 'ice']) {
    const W = world(['s']), a = W.creature(0.5, 9, m), was = []; a.turned = (now, before) => was.push(now, before); a.hp = a.maxHp = 1e6; for (let i = 0; i < 40 && !a.nature; i++) { a.take(el, 2); W.step(0.5); } assert.equal(a.nature, el, `${m.name} becomes ${el}`); assert.ok(a.source, 'and is a source of it'); assert.equal(a.source.els.size, 1);
    const foe = el === 'fire' ? 'water' : 'fire'; for (let i = 0; i < 40 && a.nature; i++) { a.take(foe, 3); W.step(0.2); } assert.equal(a.nature, null, `${foe} drives ${el} out of ${m.name}`); assert.equal(a.vessel.m, m, 'and it is what it was'); assert.deepEqual(was.slice(0, 2), [el, null]);
  }
});
test('a freeze takes hold of what is alive, and a blow breaks it: the splinters are ice again', () => {
  const W = world(['s']), a = W.creature(0.5, 9, flesh), by = W.thing(1.8, 9, material('sponge', { hold: 9, fade: 0 })); a.take('water', 1.5); a.take('ice', 1.5); assert.ok(a.frozenT > 0.5 && a.held); const hp = a.hp; a.strike(10); assert.ok(!(a.frozenT > 0)); assert.ok(a.hp <= hp - 10); assert.ok(by.v.on('ice') > 0.1, 'somebody beside it has the splinters'); a.take('water', 1.5); a.take('ice', 1.5); assert.ok(!(a.frozenT > 0), 'it has only just thawed');
});
test('what a creature lives on does it the less good the more it has had — whatever it lives on', () => {
  for (const el of ['fire', 'water']) { const W = world(['ssss']), a = new Living(W, { matter: flesh, nature: el, hp: 100, pain: { ...PAIN, full: 1 }, natures: {} }); a.pos = { x: 0.5, y: 0, z: 0.5 }; let first = 0, last = 0; for (let i = 0; i < 40; i++) { a.hp = 40; const was = a.hp; a.mend(20); if (!i) first = a.hp - was; last = a.hp - was; } near(first, 20, `${el}: the first mouthful is worth all of it`); assert.ok(last < 1 && a.fed <= 100 + 1e-6, `${el}: in the end it is full (${last}, ${a.fed})`); }
});
test('what one has kept, poured into another, meets what that one has kept — by the one table, whatever they are made of', () => {
  for (const m of [material('hide', { hold: 2, store: { _: 9 } }), material('jar', { hold: 1, store: { _: 20 } })]) { const h = { onReact() {} }, v = new Vessel(h, m); v.fill('fire', 6); v.soak('water', 2); near(v.inside('fire'), 2, `${m.name}: the water has put out its share of the fire`); near(v.inside('water'), 0, `${m.name}: and is gone for it`); v.soak('fire', 1); near(v.inside('fire'), 3, `${m.name}: more of the same is more of the same`); }
});
test('a chain is what led to what: over ground, creature and thing alike', () => {
  const W = world(['tttttt'], { chain: true }), C = W.chain, a = W.creature(4.5, 0.5, flesh); W.aftermath.least = 0.15; a.hp = a.maxHp = 1e6; const e0 = C.note('act', { pos: { x: 0, y: 0, z: 0 } }); C.in(e0, () => W.exchange.source('someone').release(0.5, 0.2, 0.5, 0.8, 'fire', 1)); W.step(4); a.take('water', 2); W.step(0.2);
  const best = C.path(); assert.equal(best[0], e0, 'it all began with that'); assert.ok(best.length >= 3, `act → … → steam off a creature five metres away (${best.map((e) => e.what)})`); assert.ok(best.some((e) => e.what === 'burning')); const p = C.note('x', a), q = C.in(p, () => C.note('x', a)); assert.equal(q, p, 'what happens to the same one again in the same story is no news');
});

console.log(`evolve: all ${n} tests passed`);
