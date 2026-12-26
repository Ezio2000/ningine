// Evolution test — 霁野's elemental evolution in the running game: the hand (simple pieces and orbs, nothing else), orbs thrown at the ground and what
// they make of seats, buds, blocks and boulders, cores drained and turned by what opposes them, the ground as a carrier (fire travelling on turf,
// puddles, ice, steam), physics carrying elements from one thing to the next (a boulder through fire onto a wooden bridge; a river frozen over),
// the four laws at work on things nobody wrote a case for (steam that rains, wind that strews, stone that binds, current through the wet, frost
// over a river, a core that holds its own element and no other), and a battle with all of it played twice (and once more from its recorded deeds) to the same fingerprint.
//   node tools/test/evolve.cjs [--dist path] [--only regex: just the checks whose name matches] [--pages n: how many run side by side]
// The rules themselves, with no game around them, are tested by evolve.mjs.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, existsSync } = require('node:fs');
const { join, resolve } = require('node:path');
const here = __dirname, args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = resolve(opt('dist', join(here, '../../dist')));
if (!existsSync(join(root, 'game.js'))) { console.error(`no build at ${root}: run node tools/build/build.mjs first`); process.exit(2); }

// helpers every check can use (defined in the page once)
const HELPERS = `
  // (level 0 is the proving ground: a meadow with a river and a few kegs that no player sees, so that no level has to keep its ground where a check expects it)
  window.world = (level = 0) => { const a = __g; a.eng.stop(); const g = a.openWorld(a.def(level), {}); a.ui.bind(g); g.intro(true); g.mana = 1000; return g; };
  window.checker = () => { const bad = []; const want = (what, got, exp) => { if (got !== exp) bad.push(what + ': ' + got + ', expected ' + exp); }; want.ok = (what, cond, note) => { if (!cond) bad.push(what + (note !== undefined ? ': ' + note : '')); }; want.bad = bad; return want; };
  window.kindOf = (id) => { const p = __g.game.pieceById(id); return p ? p.kind : null; };
  window.wait = (sec) => { const e = __g.eng; e.stop(); e.skipRender = true; for (let i = 0, n = Math.round(sec * 60); i < n; i++) e.step(1 / 60); };   // (nothing here looks at a picture: none is drawn)
  window.patches = () => __g.game.ground.list.map((f) => f.type);
  // the test's own hand is a source like any other: declared, and on the books
  window.emit = (x, y, z, r, el, units) => { const G = __g.game; return G['emit'](G.source('test'), x, y, z, r, el, units); };
  window.dab = (e, el, units) => __g.game.source('test').give(e, el, units);
  window.fix = (env) => __g.game.fixtures.filter((f) => f.env === env);
  window.iced = (x, z) => __g.game.stage.ground.crustAt(x, z) > -1e8;
  /** a wave held open with nobody due, for so long */
  /** the proving ground with three pools of the mire and two singing crystals set down in it */
  window.cave = () => { const g = world(0); __g.mech.darkMire(g, [{ x: -8, z: 14 }, { x: 8.5, z: 17 }, { x: 5, z: -19.5 }]); __g.mech.resonators(g, [{ x: 4, z: 13.5, el: 'fire' }, { x: -4, z: 9, el: 'ice' }]); return g; };
  window.tick = (sec) => { const g = __g.game, ph = g.phase; g.phase = 'wave'; g.queue.push({ t: 1e9 }); wait(sec); g.queue.length = 0; g.phase = ph; };
`;
// each check runs in the page on a fresh world and returns a list of complaints (none: it passed)
const CHECKS = {
  'the hand is five simple pieces and seven orbs; every tower is what an element makes of one of them': () => {
    const E = __g.evolution, want = checker(), simple = ['seat', 'block', 'bud', 'boulder', 'plank'];
    want('cards', E.BASE_HAND.join(), 'seat,block,bud,boulder,plank'); want('cards on screen', [...document.querySelectorAll('.card')].length, 5); want('orbs on screen', [...document.querySelectorAll('.orb')].length, E.ELS.length); want('orb', E.orb('fire') + E.orbOf('@fire') + E.orbOf('fire'), '@firefirenull');
    const made = new Set(); for (const r of E.GRID.rows) for (const el of E.ELS) { const k = E.GRID.cell(r, el), none = r === 'bud' && (el === 'volt' || el === 'stone'); if (!k !== none) want.bad.push(`${r} ← ${el}: ${k}`); if (k) { made.add(k); const D = E.pieceDef(k); if (D.from !== r || (D.grown || D.el) !== el) want.bad.push(`${k} does not know it came of ${r} and ${el}`); } }
    for (const L of __g.levels) for (const k of L.bot) if (!E.ELS.includes(k)) want.bad.push(`level ${L.id}: the bot is told to throw ${k}`);
    for (const k of Object.keys(E.pieceDef('seat') && __g.evolution.PIECES)) want.ok(k + ' is simple', simple.includes(k));
    let n = 0; for (const k of [...simple, ...made]) { n++; const I = E.pieceInfo(k), D = E.pieceDef(k); if (!I.name || I.name === k || !I.desc) want.bad.push('no name for ' + k); if (!E.matOf(D)) want.bad.push('no material for ' + k); __g.thumbs.piece(k, 96); }
    want('kinds', n, 24); want('what stone makes of an element has a name', E.pieceInfo('shard').name, '晶石'); want.ok('and is made of something that takes nothing in', !E.matOf(E.pieceDef('shard')).deep); want.ok('it cannot be bought', !E.BASE_HAND.includes('shard') && E.pieceDef('shard').cost === 0); __g.thumbs.piece('shard', 96);
    want.ok('no level is locked', !document.querySelectorAll('.node.lock').length); window.__n = n; return want.bad;
  },
  'an orb goes to the ground, lets go once, and what has taken in enough is something else': () => {
    const g = world(), E = __g.evolution, want = checker(), V = (id) => g.pieceById(id).vessel;
    const s = put('seat', -6, 8), far = put('seat', 4, 8), u = put('bud', 0, 8), u2 = put('bud', 0, 13), bo = put('boulder', -9, 13); wait(0.6); g.mana = 1000;
    // aiming: the orb lands on the ground at the seat's foot, and says what it would do
    const sc = g.project(g.pieceById(s).pos), aim = g.placementAt(sc.x, sc.y, '@fire'); want('aimed at a seat: the orb', aim.orb, 'fire'); want('and what it would make of it', (aim.hits.find((h) => h.p.id === s) || {}).turn, 'fire'); want('its price', aim.cost, 30); want.ok('it lands at the seat\'s foot', Math.abs(aim.y - g.pieceById(s).baseY) < 0.3, aim.y);
    want('the seat is still a seat', kindOf(s), 'seat'); g.mana = 10; want('an orb one cannot pay for', g.placementAt(sc.x, sc.y, '@fire').why, 'mana'); g.mana = 1000;
    want.ok('thrown', g.orb('fire', aim)); want('a seat that took in fire', kindOf(s), 'fire'); want('mana', g.mana, 970); want('inside', V(s).inside('fire'), 4); want.ok('it is a working core', !!g.pieceById(s).core && g.pieceById(s).D.turret);
    want('one out of reach', kindOf(far), 'seat'); want.ok('and bare', V(far).empty); want('spent on it', g.pieceById(s).spent, 25); want('what taking it back returns', g.refund(g.pieceById(s)), 25);
    want('what a second orb would do', (g.aimOrb(sc.x, sc.y, 'fire').hits.find((h) => h.p.id === s) || {}).level, 1); const hp0 = g.pieceById(s).maxHp;
    orb('fire', -6, 8); want('8 inside: still level', g.pieceById(s).level, 1); orb('fire', -6, 8); want('12 inside: level', g.pieceById(s).level, 2); want.ok('hit points follow', g.pieceById(s).maxHp > hp0 * 1.29); orb('fire', -6, 8); orb('fire', -6, 8); want('20 inside: level', g.pieceById(s).level, 3); orb('fire', -6, 8); want('it holds no more than', V(s).inside('fire'), 20);
    orb('water', 0, 8); want('a bud that drank', kindOf(u), 'honey'); orb('volt', 0, 13); orb('stone', 0, 13); want('a bud and lightning', kindOf(u2), 'bud'); want.ok('it takes none of it', V(u2).empty); orb('ice', 0, 13); want('a bud in frost', kindOf(u2), 'rime');
    orb('ice', -9, 13); want('a boulder stays a boulder', kindOf(bo), 'boulder'); want('but carries', V(bo).wears, 'ice'); wait(0.1); want('and shows it', g.pieceById(bo).carry, 'ice'); want('it is still only stone', g.pieceById(bo).el, null); want('nothing got in', V(bo).keeps, null);
    // stone has to be kept wet: one orb is not enough, a few are; a block that carries something stays a block
    g.ground.clear(); wait(0.2); for (const q of g.pieces) q.vessel.out = {};   // (the frost of a moment ago would get to the stone first: that is another test)
    const b = put('block', -3, 13), b2 = put('block', 3, 13); wait(0.5); const top = put('seat', 3, 13, 0, 1.7); wait(0.8); want.ok('a seat stands on the second block', g.pieceById(top).baseY > g.pieceById(b2).pos.y && Math.hypot(g.pieceById(top).pos.x - g.pieceById(b2).pos.x, g.pieceById(top).pos.z - g.pieceById(b2).pos.z) < 0.6);
    orb('water', -3, 13); wait(3); want('a block, one orb', kindOf(b), 'block'); want.ok('something has sunk in', V(b).inside('water') > 0.5, V(b).inside('water'));
    for (let i = 0; i < 4 && kindOf(b) === 'block'; i++) { orb('water', -3, 13); wait(4); } want('a block kept wet', kindOf(b), 'fountain'); want('the fountain is a device', g.pieceById(b).D.dev, 'fountain');
    g.pieceById(b2).vessel.fill('water', 5); wait(0.5); orb('water', 3, 13); wait(1); want('a block that carries something', kindOf(b2), 'block'); g.pieceById(top).destroy(false); wait(0.3); want('and once it is free', kindOf(b2), 'fountain');
    want.ok('orbs in the log', g.log.orbs > 8); want('what they cost', g.log.mana.orbs, 30 * g.log.orbs);
    return want.bad;
  },
  'what opposes a core drains it: rain on a fire core leaves an empty seat, then a water core; frost turns water to ice': () => {
    const g = world(), want = checker(), V = (id) => g.pieceById(id).vessel;
    const f = put('fire', -6, 8), w = put('water', 0, 8), fl = put('flora', 6, 8), v = put('volt', -6, 14), jet = put('jet', 0, 14); wait(0.6);
    want('a core set down ready-made', V(f).inside('fire'), 4); want('its material lives on', V(f).m.own, 'fire'); want('a device falls back to', V(jet).m.spent, 'block');
    for (let i = 0; i < 12; i++) emit(-6, g.stage.yAt(-6, 8), 8, 2, 'water', 0.5); want('splashes bead off a finished core', V(f).inside('fire'), 4); want.ok('they do not even wet it', V(f).bare);
    const seen = [kindOf(f)]; for (let i = 0; i < 8 && kindOf(f) !== 'water'; i++) { orb('water', -6, 8); wait(0.3); if (seen[seen.length - 1] !== kindOf(f)) seen.push(kindOf(f)); } want('fire core under water', seen.join('>'), 'fire>seat>water');
    for (let i = 0; i < 10 && kindOf(w) !== 'ice'; i++) { orb('ice', 0, 8); wait(0.2); } want('a water core frozen through, frost after frost', kindOf(w), 'ice'); want.ok('keeps what it held, as ice', V(w).inside('ice') >= 4, V(w).inside('ice'));
    for (let i = 0; i < 14 && kindOf(w) === 'ice'; i++) { orb('fire', 0, 8); wait(1); } want.ok('and melted through again (slowly: the fire has its own meltwater to get past each time)', kindOf(w) === 'seat' || kindOf(w) === 'water', kindOf(w));
    for (let i = 0; i < 14 && kindOf(fl) !== 'fire'; i++) { orb('fire', 6, 8); wait(2); } want('a flora core set alight burns through (the fire eats its green, two tenths a second)', kindOf(fl), 'fire');
    orb('water', -6, 14); wait(0.2); want('lightning and water leave each other alone', kindOf(v), 'volt'); want('the core is only wet', V(v).wears, 'water');
    const k0 = g.log.reactions; orb('fire', -6, 14); orb('fire', -6, 14); orb('fire', -6, 14); wait(0.3); want.ok('fire in a lightning core: it blows', g.log.reactions > k0); want('and is spent', kindOf(v), 'seat');
    for (let i = 0; i < 6 && kindOf(jet) === 'jet'; i++) { orb('water', 0, 14); wait(0.3); } want.ok('a device drained is a block again (or what the water makes of it)', kindOf(jet) === 'block' || kindOf(jet) === 'fountain', kindOf(jet));
    return want.bad;
  },
  'the ground carries elements: fire travels on turf and leaves it scorched, puddles freeze, ice melts to water, water and fire leave steam': () => {
    const g = world(), want = checker(), G = g.ground, y = (x, z) => g.stage.yAt(x, z), at = (x, z) => G.at(x, z, y(x, z));
    want.ok('grass grows here', g.stage.grassAt(-6, 8) && G.turfAt(-6, 8)); want.ok('not in the river', !g.stage.grassAt(1.5, -4));
    emit(-6, y(-6, 8), 8, 2, 'fire', 0.5); want('a splash does not stay on bare ground', G.list.length, 0);
    orb('fire', -6, 8); want('a fire orb on turf', at(-6, 8) && at(-6, 8).type, 'fire'); want('it lies on', at(-6, 8).over, 'turf'); wait(2); want.ok('the fire has crept on', G.list.filter((f) => f.type === 'fire').length > 1, patches()); const n1 = G.list.length;
    wait(14); want.ok('and burnt out', !G.list.some((f) => f.type === 'fire'), patches()); want.ok('the turf there is scorched', !G.turfAt(-6, 8)); want.ok('but grass is grass', g.stage.grassAt(-6, 8)); want.ok('it never ran wild', n1 < 12, n1);
    orb('water', 6, 8); want('a puddle', at(6, 8).type, 'puddle'); emit(6, y(6, 8), 8, 2, 'volt', 0.5); want('lightning in it', at(6, 8).type, 'shock');
    wait(3); emit(6, y(6, 8), 8, 2, 'ice', 0.5); want('frost on it', at(6, 8).type, 'ice'); want.ok('the frost took its measure of the water and is used up: what is left is a freeze, not ice', at(6, 8).v.on('frozen') > 0.5 && at(6, 8).v.on('water') > 0 && !(at(6, 8).v.on('ice') > 0), JSON.stringify(at(6, 8).v.out));
    emit(6, y(6, 8), 8, 2, 'fire', 0.5); wait(0.1); const p = at(6, 8); want.ok('a small fire leaves meltwater', p && p.v.on('water') > 0.5, p && JSON.stringify(p.v.out));
    orb('water', 6, 14); orb('fire', 6, 14); const cl = at(6, 14); want.ok('fire in a puddle: the steam lies there', !!cl && cl.v.on('steam') > 1, cl && JSON.stringify(cl.v.out)); wait(12); want.ok('and thins away', !G.list.some((f) => f.v.on('steam') > 0.05), patches());
    orb('flora', 12, 8); want('undergrowth', at(12, 8).type, 'growth'); const s0 = g.seeds.length; orb('water', 12, 8); want.ok('water on it sprouts a seed', g.seeds.length > s0);
    // a seat in a puddle fills from it; a finished core standing in fire does not
    const s = put('seat', -12, 14), c = put('ice', -12, 8); wait(0.5); G.land(-12, y(-12, 14), 14, 1.5, 'water', 6); wait(6); want('a seat in a puddle', kindOf(s), 'water');
    G.land(-12, y(-12, 8), 8, 1.5, 'fire', 6); wait(3); want('an ice core in a patch of fire', kindOf(c), 'ice'); want('loses nothing', g.pieceById(c).vessel.inside('ice'), 4);
    return want.bad;
  },
  'four laws, no special cases: steam scalds and rains, wind strews, stone binds, current runs through the wet, frost creeps over a river, a core holds its own element and no other': () => {
    const g = world(), want = checker(), G = g.ground, st = g.stage, y = (x, z) => st.yAt(x, z), at = (x, z) => G.at(x, z, y(x, z)), rx = (k) => (g.log.react[k] || { n: 0 }).n;
    const foe = (x, z) => { const e = g.spawnEnemy({ t: 'brute', sp: 0 }); e.pos.x = x; e.pos.z = z; e.pos.y = y(x, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; return e; };
    // 相遇: what fire and water leave is an element again
    orb('water', 6, 14); orb('fire', 6, 14); orb('fire', 6, 14); const cl = at(6, 14); want('fire enough in a puddle (water puts out twice its measure)', cl && cl.type, 'steam'); const e = foe(6, 14), h0 = e.hp; wait(1.2); want.ok('whoever stands in the steam is scalded', e.hp < h0, e.hp + ' of ' + h0); want.ok('and slowed', e.dsT > 0); e.hp = 0; e.die();
    const c0 = rx('condense'); emit(6, y(6, 14), 14, 2, 'ice', 1); want.ok('frost wrings the water back out of it', cl.v.on('water') > 1 && rx('condense') > c0, JSON.stringify(cl.v.out)); emit(6, y(6, 14), 14, 2, 'ice', 1); wait(0.1); want('and then freezes that', cl.type, 'ice');
    // wind does not lie on the ground: it throws what lies there wider
    G.clear(); wait(0.1); orb('fire', -6, 14); const n0 = G.list.length, s0 = rx('swirl'), bystander = foe(-9.6, 14);   /* (clear of the orb itself: wind that reached it would strip it again) */ orb('wind', -6, 14); want.ok('wind on a fire strews it', G.list.length >= n0 + 2, G.list.length + ' from ' + n0); want.ok('that is a swirl', rx('swirl') > s0); want.ok('and whoever stands near catches some', bystander.on('fire') > 0, JSON.stringify(bystander.vessel.out)); want.ok('no wind is left lying', !G.list.some((f) => f.v.on('wind') > 0)); bystander.hp = 0; bystander.die();
    // stone does not either: it binds what lies there into a crystal — a boulder full of it
    G.clear(); wait(15); orb('ice', 10, 14); orb('stone', 10, 14); orb('stone', 10, 14); wait(0.3); const gem = g.pieces.find((p) => p.kind === 'shard'); want.ok('stone on a sheet of ice makes a crystal', !!gem); want.ok('the ice is in the crystal now', !at(10, 14), patches());
    if (gem) { want('it carries', gem.vessel.wears, 'ice'); want.ok('it can be slung', gem.D.fling && !gem.temp); want('it cost nothing', g.refund(gem), 0); wait(0.5); want('and shows it', gem.carry, 'ice'); gem.vessel.clear(); wait(1.3); want.ok('empty, it crumbles', !gem.alive); }
    // 传递: lightning runs through whatever is wet — from puddle to puddle, not to dry ground
    G.clear(); wait(0.1); const A = G.land(-12, y(-12, 8), 8, 1.2, 'water', 4), B = G.land(-8.4, y(-8.4, 8), 8, 1.2, 'water', 4), D = G.land(-12, y(-12, 11.6), 11.6, 1.2, 'flora', 4); want.ok('three patches, apart', A && B && D && A !== B && G.list.length === 3, patches());
    emit(-12, y(-12, 8), 8, 1, 'volt', 3); want.ok('lightning in the first puddle only', A.v.on('volt') > 1 && !(B.v.on('volt') > 0)); wait(0.6); want.ok('it crosses the gap to the next puddle', B.v.on('volt') > 0 || B.type === 'shock', JSON.stringify(B.v.out)); want.ok('but not to the undergrowth', !(D.v.on('volt') > 0), JSON.stringify(D.v.out));
    // …and the living carry too: a creature that is wet wets what it stands against, one that carries a charge makes the puddle it walks into live
    G.clear(); wait(0.1); const cup = put('seat', -12, 14); wait(0.5); const wetOne = foe(-10.9, 14); dab(wetOne, 'water', 2); wait(2.2); want.ok('a wet creature wets the seat it stands at', g.pieceById(cup).vessel.sum > 0.9 || kindOf(cup) === 'water', JSON.stringify(g.pieceById(cup).vessel.out)); wetOne.hp = 0; wetOne.die();
    const pud = G.land(-6, y(-6, 8), 8, 1.4, 'water', 4), live = foe(-6, 8), c1 = rx('charged'); dab(live, 'volt', 2); wait(2.4); want.ok('a creature that carries a charge into a puddle is live there: the charge beats in the wet', rx('charged') > c1, JSON.stringify(live.vessel.out) + JSON.stringify(pud.v.out)); live.hp = 0; live.die();
    // 蔓延: frost on open water spreads by itself
    G.clear(); wait(0.1); let wx = null, wz = null; for (let z = -8; z < 2 && wx === null; z += 0.5) for (let x = -12; x < 12; x += 0.5) { const l = st.liquidAt(x, z, st.yAt(x, z)); if (l && l.kind === 'water' && l.depth > 0.9) { wx = x; wz = z; break; } }
    want.ok('deep water', wx !== null); orb('ice', wx, wz); want('one floe', G.list.filter((f) => f.over === 'water' && f.solid).length, 1); wait(2.5); want.ok('more floes', G.list.filter((f) => f.solid).length >= 2, patches()); let vx = null, vz = null; for (let z = -8; z < 2 && vx === null; z += 0.5) for (let x = -12; x < 12; x += 0.5) { const l = st.liquidAt(x, z, st.yAt(x, z)); if (l && l.kind === 'water' && l.depth > 0.9 && Math.hypot(x - wx, z - wz) > 9) { vx = x; vz = z; break; } }
    want.ok('more deep water, clear of the ice', vx !== null); orb('volt', vx, vz); const lv = G.list.find((f) => f.over === 'water' && f.v.on('volt') > 0); want.ok('lightning stays on open water', !!lv && lv.type === 'shock', patches()); want.ok('which is wet: it is made of water, and that is why current runs on through it', !!lv && lv.v.conducts('volt') > 0); if (lv) { const w = foe(lv.x, lv.z); w.pos.y = lv.y - 0.3; const hw = w.hp; const c2 = rx('charged'); wait(1.3); want.ok('and whoever wades there is struck', w.hp < hw); want.ok('the charge beats in the river as in any puddle', rx('charged') > c2); w.hp = 0; w.die(); }
    // what a thing has become it holds, and nothing else. An element that has nothing to do with its own lies on the outside of it and wears off — on a core and on a device alike — and what does have to do with it meets it
    const c = put('flora', 0, 14), dv = put('lantern', 6, 14); wait(0.5); const core = g.pieceById(c), aim = g.project(core.pos), says = (el) => g.placementAt(aim.x, aim.y, '@' + el).hits.find((h) => h.p === core); want.ok('the orb in hand says so: frost would do nothing in a flora core, water and green would', says('ice') && !says('ice').works && says('water').works && says('flora').works);
    for (const [id, x, own, el] of [[c, 0, 'flora', 'ice'], [dv, 6, 'ice', 'flora']]) { const p = g.pieceById(id), was = p.vessel.inside(own), k = p.kind; orb(el, x, 14); wait(0.1); want(`${el} on ${k}: none of it inside`, p.vessel.inside(el), 0); want.ok('some on it', p.vessel.on(el) > 0.5, p.vessel.on(el)); want('it is still what it was', p.kind, k); want.ok('and has what it had', Math.abs(p.vessel.inside(own) - was) < 0.05, was + ' → ' + p.vessel.inside(own)); }
    want.ok('frost on a core slows it, for as long as it lies there', core.frost > 0.5, core.frost); G.clear(); wait(12); want('then it is gone', core.frost, 0); g.pieceById(dv).destroy(false);
    { const id = put('seat', 6, 3), q = g.pieceById(id); wait(0.5); G.clear(); q.take('ice', 3); const held = q.vessel.inside('ice'); q.take('flora', 4); want('a seat that had gathered frost as well', kindOf(id), 'flora'); want('has none of it now', q.vessel.inside('ice'), 0); want.ok('it lies round it instead', held > 1.5 && patches().includes('ice'), JSON.stringify(patches())); q.destroy(false); wait(0.1); G.clear(); }
    const s1 = g.seeds.length; orb('water', 0, 14); wait(0.2); want.ok('water in a flora core does fight it: seeds', g.seeds.length > s1 || rx('bloom') > 0); wait(12);
    // lightning in what is green: the two are something quickened, and that is the world's (a core keeps none of it)
    const q0 = rx('quicken'); orb('volt', 0, 14); wait(0.1); want.ok('lightning into a flora core quickens it', rx('quicken') > q0);
    // frost and water use each other up, and no ice comes of it: a 冰核 kept in water is worn away, and the water makes a 水核 of the seat
    { const ic = put('ice', 6, 8); wait(0.5); const was = [kindOf(ic)]; for (let i = 0; i < 40 && kindOf(ic) !== 'water'; i++) { orb('water', 6, 8); wait(2); if (was[was.length - 1] !== kindOf(ic)) was.push(kindOf(ic)); } want('an ice core kept in water', was.filter((k) => k !== 'seat').join('>'), 'ice>water'); }
    // lightning and water wear each other away, in the heart of a core as anywhere: a 雷核 kept in water goes out, and the water makes a 水核 of the seat
    const vc = put('volt', -6, 14); wait(0.5); const seen = [kindOf(vc)]; for (let i = 0; i < 40 && kindOf(vc) !== 'water'; i++) { orb('water', -6, 14); wait(2); if (seen[seen.length - 1] !== kindOf(vc)) seen.push(kindOf(vc)); } want('a lightning core kept wet goes out, and is a water core (an empty seat in between, for no time at all: it is wet already)', seen.filter((k) => k !== 'seat').join('>'), 'volt>water');
    return want.bad;
  },
  'physics carries the elements: a boulder rolled through fire brings it to a wooden bridge, which burns through and drops what stood on it; a river freezes over': () => {
    let g = world(2), G = g.ground, st = g.stage; const want = checker(), B = g.bridges[0];
    // through the fire
    orb('fire', 0, 17.5); const bo = put('boulder', 0, 14); wait(0.4); g.issue({ do: 'fling', id: bo, v: [0, 2, 9], pow: 0.6 }); let lit = false; for (let i = 0; i < 20 && !lit; i++) { wait(0.1); const p = g.pieceById(bo); lit = !!p && p.vessel.on('fire') > 0.3; } want.ok('a boulder rolled through fire carries it', lit);
    // onto the bridge: a burning boulder and a block set on the deck
    want('the bridge is timber', B.vessel.m.name, 'wood'); const mx = (B.a.x + B.b.x) / 2, mz = (B.a.z + B.b.z) / 2, top = B.topAt(0.5);
    const blk = g.build('block', { x: mx, y: top + 0.95, z: mz + 2, yaw: 0 }), hot = g.build('boulder', { x: mx, y: top + 0.95, z: mz - 1, yaw: 0 }); wait(1); want.ok('the block stands on the deck', Math.abs(blk.baseY - top) < 0.6, blk.baseY - top);
    hot.vessel.take('fire', 2.5); wait(1.2); want.ok('the bridge has caught', B.vessel.on('fire') > 0.3, B.vessel.on('fire')); want.ok('and is still up', B.alive && B.link.enabled); const y0 = blk.pos.y;
    wait(6); want.ok('burnt through', !B.alive); want.ok('nobody crosses it now', !B.link.enabled); want.ok('what stood on it fell', !blk.alive || blk.pos.y < y0 - 2, blk.alive ? blk.pos.y - y0 : 'gone');
    // water on the other one puts it out, and the char stays
    const C = g.bridges[1]; C.take('fire', 1); wait(1.5); want.ok('the second bridge burns', C.burning); C.take('water', 2); wait(0.2); want.ok('doused', !C.burning && C.alive); want.ok('but weakened for good', C.charred > 0.2 && C.charred < 1, C.charred); const ch = C.charred; wait(3); want('it does not heal', C.charred, ch);
    // the river (on the proving ground)
    g = world(0); G = g.ground; st = g.stage; let wz = null; for (let z = -12; z < 3 && wz === null; z += 0.5) { const l = st.liquidAt(2, z, st.yAt(2, z)); if (l && l.depth > 0.98) wz = z; } want.ok('deep water', wz !== null); want.ok('no way through it', !g.nav.walkable(st.groundSurf, 2, wz));
    orb('fire', 2, wz); { const cl = G.at(2, wz); want('fire on the river is steam', cl && cl.type, 'steam'); want.ok('and no fire', !(cl.v.on('fire') > 0)); } G.clear(); orb('ice', 2, wz); wait(0.6); const fl = G.at(2, wz); want('frost lies on it', fl && fl.over, 'water'); want.ok('and carries', iced(2, wz) && g.nav.walkable(st.groundSurf, 2, wz));
    const lv = st.liquidAt(2, wz).level, on = g.build('block', { x: 2, y: lv + 2, z: wz, yaw: 0 }); wait(1.5); want.ok('a block rests on it', Math.abs(on.baseY - lv) < 0.3, on.baseY - lv);
    orb('fire', 2, wz); wait(1.5); want.ok('melted', !iced(2, wz) && !g.nav.walkable(st.groundSurf, 2, wz)); want.ok('and the block went in', !on.alive || on.baseY < lv - 0.3, on.alive ? on.baseY - lv : 'gone');
    return want.bad;
  },
  'one way in: the river, lava, the cold, scenery and seeds all act through the exchange, and nothing else does their work a second time': () => {
    let g = world(0), want = checker(), st = g.stage; const V = (id) => g.pieceById(id).vessel, wet = (x0, x1, z0, z1, kind, min) => { for (let z = z0; z <= z1; z += 0.5) for (let x = x0; x <= x1; x += 0.5) { const y = st.yAt(x, z), l = st.liquidAt(x, z, y); if (l && l.kind === kind && l.depth > min && l.depth < min + 0.35) return [x, z]; } return null; };
    want.ok('no side doors', !('elementHooks' in g) && !('fields' in g) && !g.exchange.on && !__g.evolution.RIDER && !__g.hand);
    // the river is a supply: a seat set in a ford fills by itself, a core there is fed (or drained) — and is not broken by the water as well
    const ford = wet(-12, 12, -8, 2, 'water', 0.45); want.ok('a ford', !!ford); const s = put('seat', ford[0], ford[1]), w = put('water', ford[0] + 2.4, ford[1]); wait(1); const hp = g.pieceById(w) && g.pieceById(w).hp, p0 = g.pieceById(s);
    want.ok('no shims left on a piece', !p0.ignite && !p0.douse && !('rider' in p0) && !p0.D.form && !('flammable' in p0.D)); wait(9);
    if (g.pieceById(s)) want('a seat standing in the river', kindOf(s), 'water'); if (g.pieceById(w)) { want.ok('a water core in the river grows', V(w).inside('water') > 6, V(w).inside('water')); want.ok('and takes no harm from standing there', g.pieceById(w).hp >= hp, g.pieceById(w).hp + ' < ' + hp); }
    // creatures wade through the same supply
    const e = g.spawnEnemy({ t: 'nib', sp: 0 }); e.pos.x = ford[0] - 2; e.pos.z = ford[1]; e.spawnT = 1; wait(1.5); want.ok('a creature in the ford is wet', e.dead || e.on('water') > 0, JSON.stringify(e.vessel.out)); e.hp = 0; e.die();
    // scenery is told like everything else: fire creeping up to a keg (no blast, no orb, only a patch beside it) sets it off
    const kg = fix('keg')[0]; want.ok('a keg', kg && !kg.gone); g.ground.land(kg.x + 1.1, kg.y, kg.z, 1.3, 'fire', 3); wait(2.2); want.ok('a patch of fire beside a keg lights it', kg.gone);
    // a seed is a node too: one that lies in fire bursts
    wait(8); orb('water', 6, 8); orb('flora', 6, 8); want.ok('a seed', g.seeds.length > 0); const n0 = (g.log.react.burgeon || { n: 0 }).n; g.ground.land(6, st.yAt(6, 8), 8, 2, 'fire', 3); wait(1.2); want.ok('fire on the ground under a seed', (g.log.react.burgeon || { n: 0 }).n > n0);
    // frost on a core slows it, wherever it came from
    const c = put('volt', -6, 14); wait(0.5); want('a dry core', g.pieceById(c).frost, 0); orb('ice', -6, 14); want.ok('an ice orb on a core frosts it', g.pieceById(c).frost > 0.9, g.pieceById(c).frost); wait(12); want.ok('and the frost wears off', g.pieceById(c).frost < 0.1, g.pieceById(c).frost);
    // lava is a supply of fire
    g = world(6); st = g.stage; const lv = wet(-14, 14, -22, 18, 'lava', 0.3); want.ok('lava', !!lv); if (lv) { const pl = put('plank', lv[0], lv[1]), se = put('seat', lv[0] + 0.4, lv[1] + 1.6); wait(0.4); const el = g.spawnEnemy({ t: 'brute', sp: 0 }); el.pos.x = lv[0]; el.pos.z = lv[1]; el.spawnT = 1; const h0 = el.hp; wait(7);
      want.ok('timber in lava burns away', !g.pieceById(pl)); want.ok('a seat in lava is a fire core (if it is still there)', !g.pieceById(se) || kindOf(se) === 'fire', kindOf(se)); want.ok('a creature in lava burns', el.dead || el.hp < h0); }
    // the killing cold is a supply too
    g = world(5); st = g.stage; const B = fix('brazier')[0], cold = put('volt', -13.5, 6), bare = put('seat', -13, 9.5), warm = put('volt', B.x + 2, B.z), hot = put('fire', -13.5, -9), wc = put('water', -13, 13); wait(0.5); g.startWave();
    const F = (id) => (g.pieceById(id) ? g.pieceById(id).frost : -1); let most = 0; for (let i = 0; i < 20; i++) { wait(2); most = Math.max(most, F(cold)); if (g.phase === 'build') g.startWave(); }   // (the cold only bites while a fight is on)
    want.ok('out in the cold a core frosts over', most > 0.5, most); want('beside a lit brazier it does not', F(warm), 0); want('a fire core does not', F(hot), 0); if (g.pieceById(bare)) want('an empty seat in the cold', kindOf(bare), 'ice'); if (g.pieceById(wc)) want.ok('a water core in the cold is being worn away', kindOf(wc) !== 'water' || g.pieceById(wc).vessel.inside('water') < 4, kindOf(wc));
    // the lake is ice, as a floe is: it carries, it is slick, fire melts through it — and what is in the hole is deep water, for as long as the meltwater lies there; frost closes it
    g = world(5); st = g.stage; const G = g.ground, lvl = st.liquidAt(5.5, 3).level, walker = (x, z) => { const e = g.spawnEnemy({ t: 'nib', sp: 0 }); e.pos.set(x, lvl, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; return e; };
    const blk = g.pieceById(put('block', 5.5, 3)), on = walker(2.5, 5.5), thief = walker(6.1, 3.4); wait(1.2); want.ok('the ice carries a block', Math.abs(blk.baseY - lvl) < 0.2, blk.baseY - lvl); want.ok('and whoever walks on it, dry', !on.dead && Math.abs(on.pos.y - lvl) < 0.1 && !on.wet, on.pos.y - lvl); want.ok('and is slick to both', st.ground.gripOf(st.groundSurf, 5.5, lvl, 3) < 0.5 && st.ground.gripOf(st.groundSurf, 0, st.yAt(0, 15), 15) === 1); want.ok('there is a way across', g.nav.walkable(st.groundSurf, 5.5, 3));
    orb('fire', 5.5, 3); wait(0.6); want.ok('fire melts through', !iced(5.5, 3) && !g.nav.walkable(st.groundSurf, 5.5, 3)); want('meltwater is what lies there', G.at(5.5, 3) && G.at(5.5, 3).type, 'puddle'); want.ok('the rest of it is whole', iced(2.5, 5.5) && !on.dead); wait(1); want.ok('whoever stood there is gone under', thief.dead); want.ok('and the block with them', !blk.alive || blk.baseY < lvl - 0.4, blk.baseY - lvl);
    orb('ice', 5.5, 3); wait(0.5); want.ok('frost closes it', iced(5.5, 3) && g.nav.walkable(st.groundSurf, 5.5, 3)); orb('fire', 5.5, -1); wait(0.6); want.ok('another hole', !iced(5.5, -1)); wait(14); want.ok('left alone, it closes when the last of the meltwater has gone', iced(5.5, -1), patches());
    return want.bad;
  },
  'no rule beside the rules: a ward is a coat of an element, stone leaves a crystal and nothing else, neighbours earn nothing, a ley blossom is a source, the mire is water': () => {
    let g = world(), want = checker(), st = g.stage, y = (x, z) => st.yAt(x, z); const E = __g.evolution, near = (what, a, b, tol = 0.02) => want.ok(what, Math.abs(a - b) <= tol, a + ', expected ' + b);
    const foe = (x, z, o = {}) => { const e = g.spawnEnemy({ t: 'brute', sp: 0, ...o }); e.pos.x = x; e.pos.z = z; e.pos.y = y(x, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; return e; };
    const gems = () => g.pieces.filter((p) => p.alive && p.kind === 'shard');
    // ── a ward is matter: the one table wears it ──
    const s = foe(4, 14, { t: 'shell', shield: 'fire' }), by = foe(6.6, 14); want('a shell comes wearing five of its element', s.shield, 5); want.ok('as a vessel of its own', !!s.ward && s.ward !== s.vessel);
    dab(s, 'water', 1); near('water puts out twice its measure of a ward of fire', s.shield, 3); want('none of it got to the flesh', s.on('water'), 0); want.ok('and whoever stands by is scalded by the steam', by.hp < by.maxHp, by.hp + ' of ' + by.maxHp);
    dab(s, 'fire', 1); near('more of its own mends it', s.shield, 4); const h0 = s.hp; s.damage(100, 'phys'); near('little of a blow gets through', h0 - s.hp, 12, 0.5);
    by.vessel.clear(); s.damage(80, 'phys', { kinetic: true }); near('a heavy blow knocks a piece off (fire gives: half a unit for each of its weight)', s.shield, 3); want.ok('and the piece lands on whoever stands near', by.on('fire') > 0, JSON.stringify(by.vessel.out));
    by.hp = 0; by.die(); dab(s, 'wind', 2); near('wind tears half its measure off', s.shield, 2); dab(s, 'stone', 2); near('stone binds half its measure', s.shield, 1); want.ok('into a crystal of that element', gems().some((p) => p.vessel.wears === 'fire'), gems().map((p) => p.vessel.wears).join());
    dab(s, 'water', 1); want.ok('with none left the ward is down', !s.ward && s.shield === 0); want.ok('and what else lay on it is on the hide now', s.on('water') > 0.3, JSON.stringify(s.vessel.out)); s.hp = 0; s.die();
    const r = foe(-4, 14, { t: 'shell' }); want('a plain shell wears stone', r.shieldEl, 'stone'); for (const el of E.ELS) dab(r, el, 2); near('no element touches a ward of stone', r.shield, 5); r.damage(80, 'phys', { kinetic: true }); near('a blow does: rock is brittle', r.shield, 1.8); r.hp = 0; r.die();
    const w = foe(-9, 14, { t: 'shell', shield: 'water' }); dab(w, 'volt', 1); wait(1); want.ok('lightning lying in a ward of water wears it', w.shield < 4.8 && w.shield > 4, w.shield); dab(w, 'flora', 2); want.ok('green drinks twice its measure of it', w.shield < 1, w.shield); w.hp = 0; w.die();
    // ── stone leaves a crystal, and nothing else ──
    for (const p of gems()) p.destroy(false); const c = foe(9, 14); dab(c, 'water', 2); const m1 = g.mana, h1 = c.hp; dab(c, 'stone', 2); want('stone on something wet: no coin', g.mana, m1); want('no blow', c.hp, h1); want.ok('nothing you built wears a shield for it', !g.pieces.some((p) => p.shield > 0));
    want('a crystal', gems().length, 1); if (gems()[0]) { near('with what stone bound in it', gems()[0].vessel.on('water'), 1); dab(c, 'water', 2); dab(c, 'stone', 2); want('more of the same beside it: it grows, no second one', gems().length, 1); near('to hold both', gems()[0].vessel.on('water'), 2, 0.1); } want('and still no coin', g.mana, m1); c.hp = 0; c.die();
    // 岩嶂 listens to nothing: a meeting beside it draws no stone from it. What it does with stone is bite back — and stone on whoever struck it binds what that one carries, as stone does anywhere
    for (const p of gems()) p.destroy(false); g.ground.clear(); const wall = g.pieceById(put('bastion', 0, 8)); wait(0.5); orb('water', 3, 8); const m2 = g.mana, v = foe(3, 8); dab(v, 'fire', 1); dab(v, 'water', 2); wait(0.5); want('a meeting beside a wall draws nothing from it', gems().length, 0);
    dab(v, 'water', 2); wall.damage(1, v); want.ok('struck by something wet it bites back with stone, and that is a crystal of water', gems().some((p) => p.vessel.wears === 'water'), gems().length + ' crystals'); want('for no coin', g.mana, m2); v.hp = 0; v.die();
    // ── cores of different elements side by side: nothing is added to either ──
    const a = g.pieceById(put('fire', -6, 4)), b = g.pieceById(put('water', -3, 4)); wait(0.5); g.updateTactics(); want('they are linked (to say what the two would do together)', g.links.length, 1); want.ok('and neither is the faster for it', a.reso === undefined && b.reso === undefined);
    // ── a ley blossom: a source of one element, and no bonus ──
    const n = g.nodes[0], el = n.el; want.ok('a blossom has an element', E.ELS.includes(el), el); want.ok('and is a declared source of it', g.sources.ley && g.sources.ley.makes(el));
    const core = g.pieceById(put(el === 'fire' ? 'water' : 'fire', g.nodes[1].x, g.nodes[1].z)), seat = put('seat', n.x, n.z), D = core.D; wait(0.5); g.updateTactics(); want.ok('a core on a blossom stands on it', core.node === g.nodes[1]); want('its reach is its own', core.range, D.range); want('and its damage', core.dmg, D.dmg * g.dmgScale);
    const made = () => (g.books().by.ley || {})[el] || 0;
    want.ok('it gives as the river and the rain do: a supply of the exchange, and no loop of its own', g.leyTick === undefined && g.exchange.supplies.some((q) => q.src === g.sources.ley && q.by === n));
    wait(8); want('between waves it gives nothing', made(), 0); const t = foe(n.x + 1.6, n.z); let fed = 0; { const tk = t.take.bind(t); t.take = (e2, u, src, how, at) => { const r = tk(e2, u, src, how, at); if (src === n) fed += r; return r; }; }
    tick(6); want.ok('through a wave it gives to what touches it', made() >= 2, made()); want.ok('the one who came to trample it included', fed > 0, fed); t.hp = 0; t.die();
    tick(60); want('a seat set on it becomes that element\'s core by itself', kindOf(seat), el); const was = made(); g.wiltNode(n); tick(10); want('trampled, it gives nothing', made(), was); g.bloomNodes(); tick(6); want.ok('up again, it gives again', made() > was);
    // ── the mire: black water, a source, and matter like any puddle ──
    g = cave(); st = g.stage; const M = fix('mire'), P = 2; want('three pools', M.length, 3); near('each as full as it gets', M[0].vessel.on('water'), P); want.ok('the deep is a declared source of water', g.source('mire').makes('water') && !g.source('mire').makes('fire'));
    want.ok('a pool is wet, so lightning runs through it as through any puddle', M[0].conducts('volt') > 0);
    const wd = foe(M[0].x, M[0].z); wait(1.2); want.ok('whoever wades it is wet', wd.wet, JSON.stringify(wd.vessel.out)); want.ok('and has carried some of it off', M[0].vessel.on('water') < P, M[0].vessel.on('water')); wd.hp = 0; wd.die();
    const s0 = g.seeds.length; orb('flora', M[0].x, M[0].z); near('green drinks it dry', M[0].vessel.on('water'), 0); want('and dry, it carries no current', M[0].conducts('volt'), 0); want.ok('and seeds come of that', g.seeds.length > s0);
    orb('water', M[2].x, M[2].z); near('water only fills it', M[2].vessel.on('water'), P); orb('stone', M[2].x, M[2].z); near('stone binds it', M[2].vessel.on('water'), 0, 0.05); want.ok('into a crystal of water', gems().some((p) => p.vessel.wears === 'water'));
    orb('ice', M[1].x, M[1].z); want.ok('frost stiffens it', M[1].vessel.on('water') < 0.5, M[1].vessel.on('water'));
    g = cave(); const far = (m) => Math.min(...g.spawns.map((sp) => Math.hypot(sp.x - m.x, sp.z - m.z))), Q = fix('mire').sort((p, q) => far(q) - far(p))[0]; Q.vessel.lift('water', 9); wait(11); want('emptied, between waves nothing wells up', Q.vessel.on('water'), 0);
    tick(11); want.ok('through a wave the deep presses more up', Q.vessel.on('water') > 0.4, Q.vessel.on('water')); want.ok('and that is on the books', (g.books().by.mire || {}).water > 0.5, JSON.stringify(g.books().by.mire));
    return want.bad;
  },
  'one table for what a reaction does to the world: a blast is the same blast on the ground, in a core and on a creature; so is every other': () => {
    const g = world(), want = checker(), st = g.stage, G = g.ground, y = (x, z) => st.yAt(x, z), rx = (k) => (g.log.react[k] || { n: 0 }).n;
    const foe = (x, z, o = {}) => { const e = g.spawnEnemy({ t: 'brute', sp: 0, ...o }); e.pos.x = x; e.pos.z = z; e.pos.y = y(x, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 0; return e; };
    const gone = (...es) => { for (const e of es) { e.hp = 0; e.die(); } wait(0.1); G.clear(); }, lay = (x, z, el, n) => G.land(x, y(x, z), z, 1.4, el, n, { sure: true });
    // every host hands its meetings to the same place, and has no word of its own for what they do
    want.ok('the ground keeps no table of its own', G.react === undefined && G.strew === undefined); want.ok('nor does the game keep one for pieces, and another for the living', g.product === undefined && g.runReaction === undefined);
    // ── overload: on a patch of ground ──
    lay(-6, 8, 'volt', 3); const a = foe(-4.4, 8), sh = foe(-7.6, 8, { t: 'shell', shield: 'fire' }), n0 = rx('overload'), h0 = a.hp, w0 = sh.shield;
    emit(-6, y(-6, 8), 8, 1.5, 'fire', 2); want('fire into lightning lying on the ground: an overload', rx('overload'), n0 + 1); want.ok('whoever stands by is hurt', a.hp < h0, a.hp + ' of ' + h0); want.ok('thrown off its feet', a.airborne || a.vel.y > 0 || Math.hypot(a.vel.x, a.vel.z) > 1, JSON.stringify(a.vel)); want.ok('and held', a.stunT > 0.3, a.stunT);
    want.ok('it breaks pieces off a ward, as it does on a creature', sh.shield < w0 - 1, sh.shield + ' of ' + w0); gone(a, sh);
    // ── …in the heart of a core ──
    const c = put('volt', 6, 8); wait(0.5); const b = foe(7.8, 8), n1 = rx('overload'), h1 = b.hp; orb('fire', 6, 8); want.ok('fire into a lightning core: the same overload', rx('overload') > n1); want.ok('and the same blast on whoever stands by', b.hp < h1 && b.stunT > 0.3, b.hp + ' of ' + h1 + ', held ' + b.stunT); gone(b); if (g.pieceById(c)) g.pieceById(c).destroy(false);
    // ── superconduct: lightning through frost on the ground leaves those round it brittle, as it would on one of them ──
    lay(0, 14, 'ice', 3); const d = foe(1.6, 14), n2 = rx('superconduct'); want('not brittle yet', d.superT, 0); emit(0, y(0, 14), 14, 1.5, 'volt', 2); want('lightning into ice on the ground: superconduct', rx('superconduct'), n2 + 1); want.ok('whoever stands by is brittle', d.superT > 10, d.superT);
    const h2 = d.hp; d.damage(50, 'phys'); want.ok('and a blow lands the harder for it', h2 - d.hp > 80, h2 - d.hp); gone(d);
    // ── …and on a ward ──
    const iw = foe(-9, 3, { t: 'shell', shield: 'ice' }), n3 = rx('superconduct'), w3 = iw.shield; dab(iw, 'volt', 2); want.ok('lightning into a ward of ice: superconduct', rx('superconduct') > n3); want.ok('the wearer is brittle', iw.superT > 10, iw.superT); want.ok('and the ward has cracked besides what the lightning took', iw.shield < w3 - 2, iw.shield + ' of ' + w3); gone(iw);
    // ── swirl: wind on fire lying on the ground throws it at those round, and thins them to it ──
    lay(8, 14, 'fire', 3); const e = foe(9.8, 14), n4 = rx('swirl'), h4 = e.hp; emit(8, y(8, 14), 14, 1.5, 'wind', 2); want.ok('wind on a fire on the ground: a swirl', rx('swirl') > n4); want('whoever stands by takes more of that element for a while', e.vulnEl, 'fire'); want.ok('is struck with it', e.hp < h4); want.ok('and has it on its hide', e.on('fire') > 0, JSON.stringify(e.vessel.out)); gone(e);
    // ── aggravate: lightning into something quickened answers with a bolt — from a creature, and from the undergrowth ──
    lay(-6, 2, 'flora', 3); emit(-6, y(-6, 2), 2, 1.5, 'volt', 1); const q = G.at(-6, 2, y(-6, 2)); want.ok('lightning into undergrowth leaves it quickened', q && q.v.on('quicken') > 0.3, q && JSON.stringify(q.v.out));
    const f = foe(-3.5, 2), n5 = rx('aggravate'), h5 = f.hp; emit(-6, y(-6, 2), 2, 1.5, 'volt', 1); want.ok('more lightning into it: aggravate', rx('aggravate') > n5); want.ok('a bolt forks off to whoever is near', f.hp < h5, f.hp + ' of ' + h5); want.ok('and what is quickened is not worn by it', q.v.on('quicken') > 0.3, JSON.stringify(q.v.out));
    const n6 = rx('spread'), h6 = f.hp; f.pos.x = -4.4; emit(-6, y(-6, 2), 2, 1.5, 'flora', 1); want.ok('green into it: spread', rx('spread') > n6); want.ok('thorns on whoever stands by', f.hp < h6 && f.dsT > 0, f.hp + ' of ' + h6); gone(f);
    // ── what a meeting leaves goes back by one road: wind off a core lands on the ground beyond it, as wind off the ground does ──
    const k = g.pieceById(put('seat', 0, 4)); wait(0.5); k.vessel.out.fire = 1; const p0 = G.list.length; emit(0, k.pos.y, 4, 1, 'wind', 2); want.ok('wind tears the fire off a seat', k.vessel.on('fire') < 0.6, k.vessel.on('fire')); want.ok('and it comes down on the ground round it', G.list.length > p0 && G.list.some((f2) => f2.v.on('fire') > 0), patches().join());
    // ── a river and a puddle answer to the same table: every pair of elements whose first can lie there does the same on both ──
    { const E = __g.evolution.ELS, M = __g.gameplay.meeting; let wx = null, wz = null; for (let z = -8; z < 2 && wx === null; z += 0.5) for (let x = -12; x < 12; x += 0.5) { const l = st.liquidAt(x, z); if (l && l.kind === 'water' && l.depth > 0.9 && !iced(x, z)) { wx = x; wz = z; break; } }
      for (const el of E) { if (el === 'water') continue; const says = []; for (const [x, z] of [[wx, wz], [-6, 8]]) { G.clear(); wait(0.05); if (z === 8) lay(x, z, 'water', 6); const was = {}; for (const k in g.log.react) was[k] = g.log.react[k].n; orb(el, x, z); wait(1.4); says.push(Object.keys(g.log.react).filter((k) => g.log.react[k].n > (was[k] || 0))); } const rxn = M(el, 'water').rx; want.ok(el + ' in the river: ' + rxn, says[0].includes(rxn), says[0].join()); want.ok(el + ' in a puddle: ' + rxn, says[1].includes(rxn), says[1].join()); }
      G.clear(); for (const q of g.pieces.filter((p) => p.kind === 'shard')) q.destroy(false); wait(0.1); G.clear(); }
    // ── stone breaks a freeze wherever it lies — on the ground, on a creature: the same splinters, and they are ice for whoever stands by ──
    for (const where of ['ground', 'hide']) { const v = foe(1.8, 14), n = rx('shatter'); v.stunT = 99; dab(v, 'water', 2); let host = null; if (where === 'ground') lay(0, 14, 'frozen', 3); else { host = foe(0, 14); host.stunT = 99; dab(host, 'water', 2); dab(host, 'ice', 2); want.ok('frozen stiff', host.frozenT > 0); }
      const hv = v.hp; if (host) dab(host, 'stone', 2); else emit(0, y(0, 14), 14, 1.2, 'stone', 2); want.ok(where + ': stone on a freeze shatters it', rx('shatter') > n); want.ok(where + ': the splinters cut whoever stands by', v.hp < hv, v.hp + ' of ' + hv); want.ok(where + ': and freeze them, if they are wet', v.frozenT > 0, JSON.stringify(v.vessel.out)); gone(...(host ? [v, host] : [v])); }
    // ── a seed set off is a reaction like the rest: its row is in the same table, thrown with what the seed holds ──
    gone(); const t = foe(-2, 10), n7 = rx('burgeon'), h7 = t.hp; G.land(-4, y(-4, 10), 10, 1.4, 'flora', 3, { sure: true }); emit(-4, y(-4, 10), 10, 1.5, 'water', 2); want.ok('a seed', g.seeds.length > 0); wait(0.5); const sd = g.seeds[0]; if (sd) { sd.body.pos.set(-3.4, y(-3.4, 10) + 0.4, 10); sd.body.vel.set(0, 0, 0); dab(sd, 'fire', 1); want('fire reaches it: burgeon', rx('burgeon'), n7 + 1); want.ok('whoever is near takes the burst', t.hp < h7, t.hp + ' of ' + h7); want.ok('and the seed is gone', sd.dead); }
    // lightning in a seed quickens it, and off it flies: what it is, it carries to whoever it finds
    gone(t); g.seeds.forEach((q) => { q.dead = true; g.exchange.remove(q); }); { const f = foe(3, 10); f.stunT = 99; lay(-4, 10, 'flora', 3); emit(-4, y(-4, 10), 10, 1.5, 'water', 2); wait(0.5); const q = g.seeds.find((x) => !x.dead), n = rx('hyperbloom'), h = f.hp; want.ok('another seed', !!q); if (q) { dab(q, 'volt', 1); want('one bolt sets it off', rx('hyperbloom'), n + 1); wait(1.2); want.ok('it strikes', f.hp < h); want.ok('and leaves its green there', f.on('flora') + f.on('quicken') > 0.3, JSON.stringify(f.vessel.out)); } gone(f); }
    return want.bad;
  },
  'what holds for one thing holds for all: a charge in the wet and a fire in the green beat alike wherever they lie, whatever is wet conducts, a blast throws whatever is loose, and weather meets like anything else': () => {
    let g = world(), want = checker(), st = g.stage, G = g.ground, y = (x, z) => st.yAt(x, z); const rx = (k) => (g.log.react[k] || { n: 0 }).n, T = () => g.source('test'), sp = (v) => Math.hypot(v.x, v.z);
    const foe = (x, z, o = {}) => { const e = g.spawnEnemy({ t: 'nib', sp: 0, ...o }); e.pos.x = x; e.pos.z = z; e.pos.y = y(x, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; return e; };
    const gone = (...es) => { for (const e of es) { e.hp = 0; e.die(); } wait(0.1); G.clear(); }, has = (p, el) => p.vessel.on(el) + p.vessel.inside(el);
    want.ok('no creature keeps a clock for a charge or a fire of its own', (() => { const e = foe(0, 0); const ok = e.ec === undefined && e.ecT === undefined && e.burnT === undefined; gone(e); return ok; })()); want.ok('and nothing in the game is told to keep quiet about a meeting', g.hush === undefined);
    // ── a charge in the wet: each beat of it arcs to the wet round it — from a puddle, from a creature, from the heart of a seat. One row, three hosts ──
    G.land(-6, y(-6, 8), 8, 1.4, 'water', 4); emit(-6, y(-6, 8), 8, 1, 'volt', 3); const a = foe(-2.2, 8); dab(a, 'water', 2); const ha = a.hp, ca = rx('charged'); wait(2.5);
    want.ok('a live puddle beats', rx('charged') > ca, rx('charged')); want.ok('and a beat arcs to the wet one standing by, which never touched it', a.hp < ha && !(a.on('volt') > 0), a.hp + ' of ' + ha + ' ' + JSON.stringify(a.vessel.out)); gone(a);
    const b = foe(6, 8), b2 = foe(9, 8); dab(b, 'water', 2); dab(b2, 'water', 2); dab(b, 'volt', 2); const hb = b.hp, hb2 = b2.hp, cb = rx('charged'); wait(2.5);
    want.ok('a drenched creature that carries a charge beats the same', rx('charged') > cb); want.ok('it is hurt by what wears on it', b.hp < hb, b.hp + ' of ' + hb); want.ok('and the wet one beside it by the arc', b2.hp < hb2 && !(b2.on('volt') > 0), b2.hp + ' of ' + hb2); gone(b, b2);
    const seat = g.pieceById(put('seat', 0, 14)); wait(0.6); const c = foe(3.4, 14); dab(c, 'water', 2); T().give(seat, 'water', 2); T().give(seat, 'volt', 2); const hc = c.hp, cc = rx('charged'); wait(2.5);
    want.ok('so does the charge in a soaked seat, from its heart', rx('charged') > cc, JSON.stringify(seat.vessel.in)); want.ok('with the same arc', c.hp < hc, c.hp + ' of ' + hc); gone(c); seat.destroy(false);
    // ── fire in what is green: each beat throws the fire it made as sparks — off a hide, off a beam ──
    const d = foe(-6, 14), d2 = foe(-3.8, 14); dab(d, 'flora', 2); dab(d, 'fire', 1); const nd = rx('burning'), hd = d.hp; wait(2.7);
    want.ok('fire in the green on a hide beats', rx('burning') > nd && d.hp < hd, rx('burning') - nd); want.ok('and the sparks of a beat land on the dry one beside it', d2.on('fire') > 0 || d2.hp < d2.maxHp, JSON.stringify(d2.vessel.out)); gone(d, d2);
    const beam = g.pieceById(put('plank', 6, 14)); wait(1.2); const e = foe(beam.pos.x, beam.pos.z + 1.9); let sparks = 0; { const tk = e.take.bind(e); e.take = (e2, u, src, how, at) => { const r = tk(e2, u, src, how, at); if (how === 'spill' && src === beam && e2 === 'fire') sparks += r; return r; }; } T().give(beam, 'fire', 1); const ne = rx('burning'); wait(2.8);
    want.ok('fire in a beam beats the same', rx('burning') > ne, rx('burning') - ne); want.ok('and its sparks land on whoever stands by', sparks > 0, JSON.stringify(e.vessel.out) + ' at ' + Math.hypot(e.pos.x - beam.pos.x, e.pos.z - beam.pos.z)); gone(e); beam.destroy(false);
    // ── whatever is wet conducts: a stone to a stone, a creature to a stone — and nothing that is dry ──
    const A = g.pieceById(put('block', -12, 8)), B = g.pieceById(put('block', -8.8, 8)), C = g.pieceById(put('block', -12, 4.8)); wait(1);
    want('a dry stone carries no current', A.conducts('volt'), 0); T().give(A, 'water', 2); T().give(B, 'water', 2); want.ok('a wet one does', A.conducts('volt') > 0 && B.conducts('volt') > 0 && C.conducts('volt') === 0); T().give(A, 'volt', 1.5); wait(1.1); const reached = (p) => p.vessel.out.volt !== undefined || p.vessel.in.volt !== undefined;   // (it wears off in the wet as soon as it is there: that it came at all is what is asked)
    want.ok('lightning crosses the gap from a wet stone to the next wet stone', reached(B), JSON.stringify(B.vessel.out)); want.ok('but not to the dry one, as near', !reached(C), JSON.stringify(C.vessel.out));
    const w = foe(C.pos.x + 2.6, C.pos.z); T().give(C, 'water', 2); dab(w, 'water', 2); want.ok('a creature conducts for the same reason, and by the same number', w.conducts('volt') === C.conducts('volt') && w.wet); dab(w, 'volt', 2); wait(1.1); want.ok('from a wet creature to a wet stone', reached(C), JSON.stringify(C.vessel.out) + ' at ' + Math.hypot(w.pos.x - C.pos.x, w.pos.z - C.pos.z));
    const shell = foe(0, 4, { t: 'shell', shield: 'water' }); want.ok('one that wears a ward of water is wet by its ward', shell.wet && !(shell.on('water') > 0)); dab(shell, 'flora', 3); want.ok('and dry once green has drunk the ward', !shell.wet, shell.shield); gone(w, shell); for (const p of [A, B, C]) p.destroy(false);
    // ── a blast throws whatever is loose, by its weight: a boulder, a small creature, a heavy one, the heaviest ──
    const rock = g.pieceById(put('boulder', 7.4, 8)); wait(1.5); const light = foe(6, 9.4), heavy = foe(6, 6.4, { t: 'brute' }), huge = foe(4.2, 8, { t: 'boss' }); rock.body.vel.set(0, 0, 0); g.blast(6, y(6, 8), 8, 3.2, 6, 5.5);
    want.ok('the boulder', Math.hypot(rock.body.vel.x, rock.body.vel.y, rock.body.vel.z) > 0.5, JSON.stringify(rock.body.vel)); want.ok('the small one, off its feet', light.airborne && sp(light.vel) > 4, sp(light.vel)); want.ok('the heavy one less', sp(heavy.vel) > 0.5 && sp(heavy.vel) < sp(light.vel) * 0.6, sp(heavy.vel));
    want.ok('and the heaviest a little: weight is a number, and nothing is exempt', sp(huge.vel) > 0.2 && sp(huge.vel) < sp(heavy.vel), sp(huge.vel));
    for (const q of [light, heavy, huge]) { q.vel.set(0, 0, 0); q.airborne = false; } rock.body.vel.set(0, 0, 0); g.release(T(), 6, y(6, 8), 8, 3.2, 'fire', 4, null, { skip: () => true }); want('fire let go throws nothing', sp(light.vel) + sp(heavy.vel), 0);
    g.release(T(), 6, y(6, 8), 8, 3.2, 'wind', 4, null, { skip: () => true }); want.ok('wind let go is a gust, whoever lets it go: the same boulder, the same creatures', Math.hypot(rock.body.vel.x, rock.body.vel.y, rock.body.vel.z) > 0.5 && sp(light.vel) > 4 && sp(heavy.vel) > 0.5 && sp(huge.vel) > 0.2, sp(light.vel));
    gone(light, heavy, huge); rock.destroy(false);
    // …and so does everything else that moves things: a block of wood and stone is thrown as a creature is, and nothing is let off for what it is — not a core, not the warden
    const speed = (t) => { const v = t.body ? t.body.vel : t.vel; return Math.hypot(v.x, v.y, v.z); };
    for (const [what, act] of [['wind let go one way', (x, z) => g.release(T(), x, y(x, z), z, 3, 'wind', 4, null, { skip: () => true, dir: [1, 0] })], ['a stamp', (x, z) => g.blast(x, y(x, z), z, 3, 4, 7)], ['a pull', (x, z) => g.blast(x, y(x, z) + 0.6, z, 3, -4, 0)]]) {
      const core = g.pieceById(put('volt', 1.4, 14)), blk = g.pieceById(put('block', -1.4, 14)); wait(1); const cr = foe(0, 15.4), big = foe(0, 12.2, { t: 'boss' }); for (const q of [cr, big]) q.vel.set(0, 0, 0); for (const q of [core, blk]) q.body.vel.set(0, 0, 0); act(0, 14);
      const S = [cr, core, blk, big].map(speed); want.ok(what + ' moves them all', S.every((v) => v > 0.2), S.map((v) => v.toFixed(2)).join()); want.ok(what + ': the lighter the farther', S[0] > S[1] && S[1] > S[2] && S[2] > S[3], S.map((v) => v.toFixed(2)).join());
      if (what === 'wind let go one way') want.ok('and all of them that way', cr.vel.x > 0 && core.body.vel.x > 0 && blk.body.vel.x > 0 && big.vel.x > 0); if (what === 'a pull') want.ok('inward', cr.vel.z < 0 && core.body.vel.x < 0 && blk.body.vel.x > 0); gone(cr, big); core.destroy(false); blk.destroy(false); wait(0.1); G.clear(); }
    { const g3 = (g = world(3)), D = fix('updraft')[0], blk = g.pieceById(put('block', D.x + 0.3, D.z)), cr = foe(D.x - 0.4, D.z), big = foe(D.x, D.z + 1.2, { t: 'boss' }); let up = 0, cu = 0, bu = 0; const b0 = blk.pos.y, c0 = cr.pos.y; for (let i = 0; i < 40; i++) { wait(0.05); up = Math.max(up, blk.pos.y - b0); cu = Math.max(cu, cr.pos.y - c0); bu = Math.max(bu, big.vel.y); } want.ok('a current throws a block as it throws a creature', up > 0.15 && cu > up, up.toFixed(2) + ' ' + cu.toFixed(2)); want.ok('and what is too heavy stays on its feet', !big.airborne); void g3; }
    g = world(); st = g.stage; G = g.ground;
    // ── weather meets like anything else: rain on a fire on the ground, and on a burning creature, are the same event ──
    g = world(4); st = g.stage; G = g.ground; let x = null, z = null; for (let zz = 16; zz > -16 && x === null; zz -= 2) for (let xx = -10; xx <= 10; xx += 2) { const yy = st.yAt(xx, zz); if (!st.liquidAt(xx, zz, yy) && st.slopeAt(xx, zz) < 0.3 && g.nav.walkable(st.groundSurf, xx, zz) && Math.hypot(xx - g.goal.x, zz - g.goal.z) > 6) { x = xx; z = zz; break; } }
    wait(0.3); G.land(x, st.yAt(x, z), z, 1.4, 'fire', 5, { sure: true }); const v0 = rx('vaporize'); wait(2.4); want.ok('rain on a fire lying on the ground hisses: a meeting, and an event', rx('vaporize') > v0, rx('vaporize') - v0);
    G.clear(); wait(0.1); const burnt = foe(x, z); for (let i = 0; i < 6 && !(burnt.on('fire') > 1.5); i++) dab(burnt, 'fire', 2); const v1 = rx('vaporize'); wait(2.4); want.ok('so does rain on a creature that burns', rx('vaporize') > v1, JSON.stringify(burnt.vessel.out));
    return want.bad;
  },
  'what the world touches of a thing is its outermost layer: a ward hands on, conducts, burns, shows and is answered for as a bare hide does, and what lies under it stays there': () => {
    const g = world(), want = checker(), st = g.stage; const foe = (x, z, o = {}) => { const e = g.spawnEnemy({ t: 'nib', sp: 0, ...o }); e.pos.x = x; e.pos.z = z; e.pos.y = st.yAt(x, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; e.hp = e.maxHp = 1e6; return e; };
    const got = (e, el) => { let n = 0; const tk = e.take.bind(e); e.take = (e2, u, ...a) => { const r = tk(e2, u, ...a); if (e2 === el) n += r; return r; }; return () => n; }, gone = (...es) => { for (const e of es) { e.hp = 0; e.die(); } wait(0.1); g.ground.clear(); };   // (what clung to them falls to the ground first)
    const wet = { hide: () => { const e = foe(-6, 8); dab(e, 'water', 2); return e; }, ward: () => foe(-6, 8, { t: 'shell', shield: 'water' }) }, green = { hide: () => { const e = foe(-6, 8); dab(e, 'flora', 2); return e; }, ward: () => foe(-6, 8, { t: 'shell', shield: 'flora' }), 'ward of fire': () => foe(-6, 8, { t: 'shell', shield: 'fire' }) };
    for (const k in wet) { const a = wet[k](), b = foe(-6 + a.radius + 1.7, 8); dab(b, 'water', 2); const n = got(b, 'volt'); g.log.as('orb', undefined, () => dab(a, 'volt', 2)); want.ok(k + ': the charge on it shows', a.list([]).includes('volt'), a.list([]).join()); const d0 = g.log.row('orb').dmg; wait(1.6); want.ok(k + ': wet, it carries lightning on', n() > 0.3, n()); want.ok(k + ': and what the charge does is put down to whoever laid it', g.log.row('orb').dmg > d0); gone(a, b); }
    for (const k in green) { const a = green[k](), b = foe(-6 + a.radius + 1.6, 8), n = got(b, 'fire'); dab(a, k === 'ward of fire' ? 'flora' : 'fire', 2); wait(4.2); want.ok(k + ': sparks fly off it', n() > 0.3, n()); gone(a, b); }
    const h = foe(-6, 8); dab(h, 'fire', 2); let O = []; h.offers(O); want('a burning hide hands its fire on', O[0], 'fire'); h.raiseWard('ice', 5); O = []; h.offers(O); want('under a ward it does not', O.length, 0); want('nor does it show', h.list([]).includes('fire'), false); want.ok('it is still there', h.on('fire') > 0); gone(h);
    const v = foe(-6, 8, { t: 'shell', shield: 'volt' }), b = foe(-3.4, 8); dab(b, 'water', 2); O = []; v.offers(O); want('a ward of lightning, dry, keeps to itself', O.length, 0); dab(v, 'water', 2); const n = got(b, 'volt'); wait(1.2); want.ok('drenched, it runs out into the wet round it, and is the thinner for it', n() > 0.3 && v.shield < 4.6, n() + ' ' + v.shield); gone(v, b);
    return want.bad;
  },
  'what a level sets down is matter like the rest: its state is what it holds, the one table is all the elements do to it, and nothing beside a core has a say in its pace': () => {
    let g, st; const want = checker(), go = (lv) => { g = lv === 'cave' ? cave() : world(lv); st = g.stage; }, rx = (k) => (g.log.react[k] || { n: 0 }).n, V = (f) => f.vessel;
    const foe = (x, z, o = {}) => { const e = g.spawnEnemy({ t: 'nib', sp: 0, ...o }); e.pos.x = x; e.pos.z = z; e.pos.y = st.yAt(x, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; e.hp = e.maxHp = 1e5; return e; };
    // a keg is packed with fire: water puts that out and it is a dud, lightning meets it and it goes off — and all the fire that was in it is thrown about
    go(0); { const [a, b] = fix('keg'), by = foe(b.x + 1.8, b.z), n = rx('vaporize'), m = rx('overload'); dab(a, 'water', 4); want.ok('water in a keg: steam', rx('vaporize') > n); dab(a, 'fire', 1); wait(1); want.ok('and it is a dud', !a.gone); dab(b, 'volt', 2); want.ok('lightning in a keg: an overload', rx('overload') > m); wait(0.6); want.ok('and off it goes', b.gone); want.ok('its fire is on whoever stood by', by.on('fire') > 0.3, JSON.stringify(by.vessel.out)); want.ok('and it holds none', V(b).empty); }
    // a bough's charge runs out through the water on its bark; lightning fills it
    go(2); { const [a, b] = fix('bough'), c0 = a.charge, n = rx('charged'); dab(a, 'water', 2); wait(2.4); want.ok('water on a charged bough: it beats, and runs down', rx('charged') > n && a.charge < c0 + 0.1, a.charge); V(b).draw('volt', 99); dab(b, 'volt', 6); want.ok('lightning fills an empty one', b.charge > 0.95, b.charge); }
    // a current: more wind and it blows the harder, for a while; and it takes up what reaches it, as the whirl of a 风核 does
    go(3); { const D = fix('updraft')[0], w0 = V(D).inside('wind'); dab(D, 'wind', 3); want.ok('wind feeds it', V(D).inside('wind') > w0 + 2, V(D).inside('wind')); dab(D, 'fire', 3); const e = foe(D.x, D.z); wait(0.8); want.ok('fire in a current is on whoever it throws', e.on('fire') > 0.2 && V(D).on('fire') > 0, JSON.stringify(e.vessel.out)); const f0 = V(D).on('fire'); dab(D, 'wind', 2); want.ok('more of it blows the fire off', V(D).on('fire') < f0 - 0.5, V(D).on('fire') + ' from ' + f0); wait(12); want.ok('until it has blown itself out', V(D).inside('wind') < 3.1, V(D).inside('wind')); }
    // a brazier is a bowl of fire: water puts it out as it would any fire, and it flares up again
    go(5); { const B = fix('brazier')[0], n = rx('vaporize'); want.ok('lit', B.lit > 0.9); dab(B, 'water', 3); want.ok('put out, with steam', !(B.lit > 0.05) && rx('vaporize') > n, B.lit); wait(4.5); want.ok('alight again', B.lit > 0.2, B.lit); }
    // a prism keeps what reaches it, and that meets what lies there; its light lays it on the road, on ground and creature alike
    go(8); { const P = fix('prism')[0]; for (const b of fix('bough')) V(b).draw('volt', 99);   /* (the charged boughs of that shelf would answer the frost with lightning: another check) */ dab(P, 'water', 2); dab(P, 'fire', 2); want('fire on a wet prism: steam', P.el, 'steam' === P.el ? 'steam' : 'water'); want.ok('it was a meeting', rx('vaporize') > 0); V(P).clear(); dab(P, 'ice', 4); const at = P.at(0.5), e = foe(at[0], at[2]); P.shine(); wait(2.8); want.ok('its beam lays frost on whoever stands there', e.on('ice') > 0 || e.on('frozen') > 0, JSON.stringify(e.vessel.out)); want.ok('out of what it held', V(P).on('ice') < 1, V(P).on('ice')); want.ok('and makes none', !(g.books().by.prism || g.books().by.lens)); }
    // a singing crystal: another element in it meets its own, and it rings with all it has — which is less for having just rung
    go('cave'); { const C = fix('crystal').find((c) => c.el === 'fire'), e = foe(C.x + 3, C.z), h = e.hp, n = rx('vaporize'); dab(C, 'water', 2); wait(0.1); want.ok('water in a crystal of fire: steam', rx('vaporize') > n); want.ok('and it rings: whoever stands round is struck, and alight', e.hp < h && e.on('fire') > 0, JSON.stringify(e.vessel.out)); want.ok('it has nothing left to ring with', V(C).inside('fire') < 1); wait(4.2); want.ok('until that has welled up', V(C).full, V(C).inside('fire')); }
    // a mushroom is green: lightning quickens it, fire eats it flat, and it grows again
    go(7); { const [a, b] = fix('cap'), n = rx('quicken'); dab(a, 'volt', 1); want.ok('lightning quickens a cap', a.awake && rx('quicken') > n); wait(8); want.ok('for a while', !a.awake && !a.flat); dab(b, 'fire', 1); wait(10); want.ok('fire eats one flat, as it eats a beam: it holds for as long as there is green', b.flat && rx('burning') > 0, JSON.stringify([V(b).in, V(b).out])); wait(16); want.ok('and when it has gone out the cap comes up again', !b.flat, JSON.stringify([V(b).in, V(b).out])); }
    // no haloes: a core keeps its own time beside a vent in spate, under a storm, in the mire — and what each of them gives it is an element, in it or on it
    const pace = (c) => { V(c).out.ice = 0; c.cd = 9; wait(1); return 9 - c.cd; }, same = (what, c) => want.ok(what + ': its pace is its own', Math.abs(pace(c) - 1) < 0.02, pace(c));
    go(6); { const T = fix('vent')[0], c = g.pieceById(put('fire', T.x - 1.6, T.z + 0.6)); wait(0.6); const f0 = V(c).inside('fire'); g.tide.phase = 'high'; g.tide.t = 1e6; wait(6); want.ok('a vent in spate feeds a fire core', V(c).inside('fire') > f0 + 1, V(c).inside('fire')); same('a vent', c); }
    go(4); { const y = g.goal, c = g.pieceById(put('volt', y.x + 3, y.z - 4)); wait(0.6); g.storm.source.supply({ el: 'water', units: 1, every: 1e9 }); const v0 = V(c).inside('volt'); g.phase = 'wave'; g.queue.push({ t: 1e9 }); g.storm.lure = { x: c.pos.x, z: c.pos.z, top: c.pos.y + 2, t: 9, answered() { g.storm.lure = null; } }; g.storm.pending = null; g.storm.t = 0.1; wait(0.3); want.ok('a bolt that comes down on a lightning core is in it', V(c).inside('volt') > v0 + 0.5, V(c).inside('volt') + ' from ' + v0); g.queue.length = 0; g.phase = 'build'; same('a bolt', c); }
    go('cave'); { const M = fix('mire')[0], c = g.pieceById(put('stone', M.x - 2.4, M.z)); wait(3); want.ok('the mire soaks what stands in it, a finished core too: and what is wet is live', V(c).on('water') > 0 && c.conducts('volt') > 0, JSON.stringify(V(c).out)); same('the mire', c); }
    return want.bad;
  },
  'nothing is gone: what clings to a thing or lies in it is the world\'s again when the thing is no more — slain, sold, broken, burst — and stone keeps whatever it binds': () => {
    const g = world(), want = checker(), st = g.stage, G = g.ground, y = (x, z) => st.yAt(x, z), gems = () => g.pieces.filter((p) => p.alive && p.kind === 'shard');
    const foe = (x, z, o = {}) => { const e = g.spawnEnemy({ t: 'nib', sp: 0, ...o }); e.pos.x = x; e.pos.z = z; e.pos.y = y(x, z); e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; e.hp = e.maxHp = 1e5; return e; }, held = () => g.books().held;
    // one that dies alight sets light to the next one along; a core taken back wets the seat beside it; a shell that falls lets go of its ward too
    const a = foe(-6, 8), b = foe(-4.6, 8); dab(a, 'fire', 2); a.hp = 0; a.die(); wait(0.1); want.ok('slain: what it carried is on the one beside it', b.on('fire') > 0.3, JSON.stringify(b.vessel.out)); want.ok('and no longer on it', a.vessel.empty); b.hp = 0; b.die(); wait(0.1); G.clear();
    const w = g.pieceById(put('water', 0, 8)), s = g.pieceById(put('seat', 1.9, 8)); wait(0.6); g.sell(w); want.ok('sold: what was in it is in the seat beside it, or on it', s.vessel.sum > 0.8, s.vessel.sum); s.destroy(false); wait(0.1); G.clear();
    const sh = foe(-6, 8, { t: 'shell', shield: 'volt' }), c = foe(-4, 8); dab(c, 'water', 2); sh.hp = 0; sh.die(); wait(0.1); want.ok('a ward is let go of like the rest', c.on('volt') > 0.2, JSON.stringify(c.vessel.out)); c.hp = 0; c.die(); wait(0.2); G.clear();
    // stone binds whatever lies there, what comes of other elements too; and where nothing would hold together, it lies where it lay
    for (const el of ['steam', 'quicken', 'ice']) { for (const q of gems()) q.destroy(false); wait(0.1); G.clear(); G.land(-6, y(-6, 14), 14, 1.4, el, 4, { sure: true }); emit(-6, y(-6, 14), 14, 1, 'stone', 4); want.ok('a crystal of ' + el, gems().some((q) => q.vessel.wears === el && q.vessel.on(el) > 1.5), gems().map((q) => q.vessel.wears + q.vessel.on(q.vessel.wears || 'fire')).join()); }
    for (const q of gems()) q.destroy(false); wait(0.1); G.clear(); const p = G.land(-6, y(-6, 14), 14, 1.4, 'water', 4), h0 = held(), n0 = (g.log.react.crystal || { n: 0 }).n; emit(-6, y(-6, 14), 14, 1, 'stone', 0.6); want('too little for a crystal: none', gems().length, 0); want.ok('and the water is where it was', Math.abs(p.v.on('water') - 4) < 0.05 && Math.abs(held() - h0) < 0.1, p.v.on('water')); want('nobody is told of it', (g.log.react.crystal || { n: 0 }).n, n0);
    G.clear(); for (let i = 0; i < 14; i++) g.sprout(-12 + (i % 7) * 3.4, 0, i < 7 ? 14 : 18, 1); const p2 = G.land(9, y(9, 8), 8, 1.4, 'water', 4), sd = g.seeds.length; emit(9, y(9, 8), 8, 1, 'flora', 1); want('too many seeds about: no more', g.seeds.length, sd); want.ok('green and water lie side by side', p2.v.on('water') > 3.9 && p2.v.on('flora') > 0.9, JSON.stringify(p2.v.out));
    return want.bad;
  },
  'nothing makes an element but a source: through whole battles the world never holds more than its sources made and its things were made of': () => {
    // Five lands, each with its own way of giving (a river, rain and lightning, cold and braziers, lava and its vents, singing crystals), the first of each battle played by the bot.
    // Once a second the books are read: what the world holds may have grown since the last look by what the sources made and what new things were
    // made of — and by nothing else. And whatever is on the list of sources at the end is something that was declared to be one.
    const want = checker(), E = __g.evolution, ok = /^(orb|river|lava|storm|cold|coals|vent|bough|cap|draft|volcano|ley|mire|warden|(crystal|seat|block|plant|flesh):\w+|wall)$/, seen = new Set(); let looks = 0, made = 0;
    for (const lv of [2, 4, 5, 6, 8]) {
      const g = world(lv); g.mana = g.def.mana ?? 200; let prev = g.books(), worst = 0, at = 0;
      const r = autoplay(150, { each: (G, t) => { const b = G.books(), grew = b.held - prev.held, may = b.made - prev.made + (b.born - prev.born); if (grew - may > worst) { worst = grew - may; at = t; } prev = b; looks++; } });
      if (r.err) want.bad.push('level ' + lv + ': ' + r.err); want.ok('level ' + lv + ': the world grew of its own accord', worst < 1e-6, worst.toFixed(4) + ' units at ' + at + 's');
      const b = g.books(); made += b.made; for (const k in b.by) { seen.add(k); if (!ok.test(k)) want.bad.push('level ' + lv + ': ' + k + ' made an element and is no declared source'); }
      for (const k in b.by) { const m = /^(?:crystal|seat|block|plant|flesh):(\w+)$/.exec(k); if (m) for (const el in b.by[k]) if (el !== m[1]) want.bad.push(k + ' made ' + el); }
      want.ok('level ' + lv + ': a battle was fought', r.kills > 10 && b.made > 50, r.kills + ' kills, ' + b.made.toFixed(0) + ' made');
    }
    for (const k of ['orb', 'river', 'storm', 'cold', 'lava']) want.ok(k + ' is among the sources that gave', seen.has(k), [...seen].join(' '));
    want.ok('cores gave too, each its own element', [...seen].some((k) => k.startsWith('seat:')));
    window.__books = looks + ' looks at the books over five battles, ' + made.toFixed(0) + ' units made by ' + seen.size + ' sources: ' + [...seen].sort().join(' ');
    return want.bad;
  },
  'who walks in differs by what it is made of and what it does now and then, and both are the world\'s: straw burns as a beam does, powder goes off as a keg does, a gust is a gust, rain is rain, and what is inside comes out': () => {
    const g = world(), want = checker(), G = g.ground, y = (x, z) => g.stage.yAt(x, z), rx = (k) => (g.log.react[k] || { n: 0 }).n;
    const foe = (x, z, t = 'brute', o = {}) => { const e = g.spawnEnemy({ t, sp: 0, ...o }); e.pos.x = x; e.pos.z = z; e.pos.y = y(x, z) + e.fly; e.vel.set(0, 0, 0); e.spawnT = 1; e.stunT = 99; e.habitT = 0; return e; };
    const clear = () => { for (const e of g.enemies) { e.T = { ...e.T, bears: null }; if (!e.dead) { e.hp = 0; e.die(); } } for (const p of g.pieces) if (p.alive) p.destroy(false); wait(4); g.enemies.length = 0; G.clear(); };
    // straw: green lies open on it, and there is only so much. Fire eats it at the pace it eats a beam, and it flies off as sparks; flesh only smoulders
    const s = foe(-6, 8, 'straw', { hp: 50 }), by = foe(-4.6, 8), n = foe(2, 8, 'nib', { hp: 50 }), beam = g.pieceById(put('plank', 7, 14)); wait(0.6); want.ok('it comes made of green', s.on('flora') > 2.5, s.on('flora')); const lone = foe(-10, 14, 'straw', { hp: 50 }), f0 = lone.on('flora'), w0 = beam.vessel.inside('flora'); by.hp = by.maxHp = 1e5;
    dab(s, 'fire', 1); dab(lone, 'fire', 1); dab(n, 'fire', 1); beam.take('fire', 1); wait(2); const ate = f0 - lone.on('flora'), wood = w0 - beam.vessel.inside('flora'); want.ok('fire eats it as fast as it eats a beam', Math.abs(ate - wood) < 0.1 && wood > 0.3, ate + ' / ' + wood); want.ok('and it is hurt far worse than flesh is', s.maxHp - s.hp > (n.maxHp - n.hp) * 1.5, (s.maxHp - s.hp) + ' / ' + (n.maxHp - n.hp)); want.ok('whoever stands by has caught it', by.on('fire') > 0 || by.hp < by.maxHp, by.on('fire')); clear();
    { const e = foe(-6, 8, 'straw', { hp: 50 }), k = g.seeds.length; dab(e, 'water', 1); want.ok('water on straw: a seed, as in any green', g.seeds.length > k || rx('bloom') > 0); clear(); }
    // powder: the matter of a keg, on legs
    { const e = foe(-6, 8, 'burr', { hp: 50 }), o = foe(-4.4, 8), r0 = rx('overload'), h = o.hp; dab(e, 'fire', 1); want.ok('a little more fire, and it goes off', e.dead && rx('overload') === r0 + 1); want.ok('an overload like any other', o.hp < h && o.stunT > 0 && (o.airborne || o.vel.length() > 1), JSON.stringify(o.vel)); clear(); }
    { const e = foe(-6, 8, 'burr', { hp: 50 }); dab(e, 'water', 2); dab(e, 'water', 2); const r0 = rx('overload'); dab(e, 'fire', 1); want.ok('put out from within, it is a dud', !e.dead && rx('overload') === r0, JSON.stringify(e.vessel.in)); clear(); }
    { const e = foe(-6, 8, 'burr', { hp: 50 }), e2 = foe(-4.6, 8, 'burr', { hp: 50 }); dab(e, 'fire', 1); wait(1.5); want.ok('one sets off the next: nobody wrote that', e.dead && e2.dead); clear(); }
    // a sponge: keeps what it is given and hands on all of it — to its own kind and to what was built alike
    { const e = foe(-6, 8, 'sop'), p = foe(2, 8); dab(e, 'water', 6); dab(p, 'water', 6); wait(3); want.ok('it holds more than flesh, and keeps it', e.on('water') > 4 && p.on('water') < 2, e.on('water') + ' / ' + p.on('water')); const seat = g.pieceById(put('seat', -4.5, 8)); wait(2.5); want.ok('and an empty seat it brushes against drinks of it', seat.vessel.inside('water') > 0.4, JSON.stringify(seat.vessel.in)); clear(); }
    // wind and rain: sources by nature, and what they let go of is what an orb of the same lets go of
    { const e = foe(-6, 8, 'blow'), b = g.pieceById(put('boulder', -3.8, 8)), o = foe(-7.6, 8, 'nib'); wait(0.5); G.land(-6, y(-6, 9.6), 9.6, 1.2, 'fire', 4, { sure: true }); const x0 = b.pos.x, x1 = o.pos.x, r0 = rx('swirl'); e.stunT = 0; e.habitT = 0; wait(1.2); want.ok('its gust rolls a boulder', b.pos.x > x0 + 0.2, b.pos.x - x0); want.ok('and throws its own kind', o.pos.x < x1 - 0.3, o.pos.x - x1); want.ok('and scatters what burns there', rx('swirl') > r0); want.ok('it is on the books', (g.books().by['flesh:wind'] || {}).wind > 0); clear(); }
    for (const [el, k] of [['water', 'water'], ['ice', 'ice']]) { const e = foe(-6, 8, 'bell', { el: el === 'water' ? undefined : el }), seat = g.pieceById(put('seat', -6, 8)), o = foe(-5, 9.2); wait(0.5); e.stunT = 0; e.habitT = 0; e.speed = 0; e.airborne = false; e.pos.x = -6; e.pos.z = 8; wait(0.4); want.ok(`a cloud of ${el} gives ${el}: to whom it hangs over`, o.on(k) > 0.3, o.on(k)); want.ok('and to the seat', seat.vessel.sum > 0.3 || seat.kind === k, seat.kind); clear(); }
    // a pull is a pull: what rolls, what was built and who walks all come, by their weight
    { const e = foe(-6, 8, 'lode'), b = g.pieceById(put('boulder', -1.8, 8)), o = foe(-6, 12.5, 'nib'); wait(0.6); const x0 = b.pos.x, z0 = o.pos.z; e.stunT = 0; e.habitT = 0; wait(0.6); want.ok('a boulder comes to it', b.pos.x < x0 - 0.3, b.pos.x - x0); want.ok('and so does its own kind', o.pos.z < z0 - 0.3, o.pos.z - z0); clear(); }
    // a leap is a shove it gives itself: over a wall, and it lands where that carries it
    { const e = foe(-6, 14, 'hop'); for (const x of [-7.6, -6, -4.4]) put('block', x, 11.6); wait(0.4); e.pos.x = -6; e.pos.z = 14; e.yaw = Math.PI; e.stunT = 0; e.habitT = 0; let up = 0; const y0 = e.pos.y; for (let i = 0; i < 20; i++) { wait(0.05); up = Math.max(up, e.pos.y - y0); } want.ok('it is off the ground', up > 0.6, up); want.ok('and over the wall', e.pos.z < 11, e.pos.z); clear(); }
    // whoever was inside is there when it is gone, and what clung to the coat falls on them
    { const e = foe(-6, 8, 'coat'), k = g.enemies.length; dab(e, 'water', 2); e.hp = 0; e.die(); const kids = g.enemies.slice(k); want('three of them', kids.map((o) => o.kind).join(), 'nib,nib,nib'); wait(0.1); want.ok('wet, as it was', kids.some((o) => o.on('water') > 0.2), kids.map((o) => o.on('water')).join()); clear(); }
    { const e = foe(-6, 8, 'coat', { el: 'fire' }), k = g.enemies.length; e.die(); want.ok('and of its element', g.enemies.slice(k).every((o) => o.innate === 'fire')); clear(); }
    // nobody walks in without a name, a picture and a body
    want.ok('every kind that a level sends is somebody', __g.levels.every((L) => L.waves.flat().every((w) => g.balance === undefined && __g.balance.enemies[w.t]))); for (const k in __g.balance.enemies) __g.thumbs.enemy(k, 96);
    return want.bad;
  },
  'a liquid is a liquid, and a level\'s set-pieces are pieces: lava carries off what deep water carries off; a dam a level set out burns as a beam you laid does, lets its boulders go, and is put out again': () => {
    let g = world(0), st = g.stage; const want = checker();
    // whatever a liquid nearly covers is carried off — the river and the lava alike: one line, two liquids, and by the same depth
    const deep = (kind, x0, x1, z0, z1) => { for (let z = z0; z <= z1; z += 0.5) for (let x = x0; x <= x1; x += 0.5) { const y = st.yAt(x, z), l = st.liquidAt(x, z, y); if (l && l.kind === kind && l.depth > 1.23) return [x, z]; } return null; };
    const drop = (at, t = 'nib') => { const e = g.spawnEnemy({ t, sp: 0 }); e.pos.x = at[0]; e.pos.z = at[1]; e.pos.y = st.yAt(at[0], at[1]); e.surf = st.groundSurf; e.vel.set(0, 0, 0); e.spawnT = 1; return e; };
    const pool = deep('water', -12, 12, -10, 4); want.ok('deep water', !!pool); if (pool) { const n = g.log.ends.swept, a = drop(pool), b = drop(pool, 'dash'); wait(0.3); want.ok('deep water carries a creature off', a.dead && b.dead && g.log.ends.swept === n + 2, g.log.ends.swept - n); }
    g = world(6); st = g.stage; const pit = deep('lava', -12, 14, -18, 14); want.ok('deep lava', !!pit); if (pit) { const n = g.log.ends.swept, a = drop(pit), b = drop(pit, 'dash'); wait(0.3); want.ok('and so does deep lava', a.dead && b.dead && g.log.ends.swept === n + 2, g.log.ends.swept - n); }
    // a level's dam is the timber a player lays: it is made of the same wood, burns through in the same time — and then what it held back is on its way
    g = world(1); st = g.stage; wait(5); const dams = () => g.pieces.filter((p) => p.alive && p.kind === 'plank' && p.anchored), rocks = () => g.pieces.filter((p) => p.alive && p.kind === 'boulder');
    want('two dams set out', dams().length, 2); want('six boulders behind them', rocks().length, 6); want.ok('and they wait behind them', rocks().every((p) => p.pos.x < -7.5), JSON.stringify(rocks().map((p) => +p.pos.x.toFixed(1))));
    const D = dams()[0], held = rocks().filter((p) => Math.abs(p.pos.z - D.pos.z) < 4), x0 = held.map((p) => p.pos.x), mine = g.pieceById(put('plank', 5.5, 16)); wait(1);
    want('a dam is made of what a beam is made of', D.vessel.m.name, mine.vessel.m.name); want.ok('and nobody paid for it', D.spent === 0 && g.refund(D) === 0);
    D.take('fire', 1); mine.take('fire', 1); let tD = 0, tM = 0; for (let i = 1; i <= 80 && (!tD || !tM); i++) { wait(0.1); if (!tD && !D.alive) tD = i; if (!tM && !mine.alive) tM = i; }
    want.ok('alight, both burn through', tD > 0 && tM > 0, tD + ' / ' + tM); want.ok('in the same time', Math.abs(tD - tM) <= 3, tD + ' / ' + tM); wait(2.5);
    want.ok('and what the dam held back has gone down the hill', held.every((p, i) => !p.alive || p.pos.x > x0[i] + 3), JSON.stringify(held.map((p) => +p.pos.x.toFixed(1))));
    // when the fight is over it is all set out again as it was
    g = world(1); st = g.stage; for (const k of fix('keg')) { k.gone = true; g.exchange.remove(k); st.physics.remove(k.body); }   // (without the powder: boulders coming down a slide set the kegs on it off, and that fire would let the next lot go as well)
    wait(5); dams()[0].destroy(false); rocks()[4].destroy(false); wait(6); want('a dam and a boulder gone, and three more down the hill', dams().length + rocks().length, 6);
    for (const f of g.rests) f(); wait(5); want('the dams are back', dams().length, 2); want('and the boulders', rocks().length, 6); want.ok('behind them', rocks().every((p) => p.pos.x < -7.5), JSON.stringify(rocks().map((p) => +p.pos.x.toFixed(1))));
    // …and whatever is gone again by the time a wave is called is made good then
    dams()[1].destroy(false); wait(4); want('a dam lost between waves', dams().length, 1); g.startWave(); wait(0.3); want('is there again as the wave is called', dams().length, 2); want.ok('with its boulders behind it', rocks().filter((p) => p.pos.x < -7.5).length === 6, JSON.stringify(rocks().map((p) => +p.pos.x.toFixed(1))));
    return want.bad;
  },
  'the weather is a supply: in the storm an empty seat fills by itself, and a fire core is put out': () => {
    const g = world(4), want = checker(); let x = null, z = null; for (let zz = 16; zz > -16 && x === null; zz -= 2) for (let xx = -10; xx <= 10; xx += 2) { const y = g.stage.yAt(xx, zz); if (!g.stage.liquidAt(xx, zz, y) && g.stage.slopeAt(xx, zz) < 0.3 && g.nav.walkable(g.stage.groundSurf, xx, zz) && Math.hypot(xx - g.goal.x, zz - g.goal.z) > 6) { x = xx; z = zz; break; } }
    const s = put('seat', x, z), f = put('fire', x + 3, z); wait(0.6); const kinds = [kindOf(f)]; for (let i = 0; i < 60 && kindOf(f) !== 'water'; i++) { wait(2); if (kinds[kinds.length - 1] !== kindOf(f)) kinds.push(kindOf(f)); }
    want('a seat left out in the rain', kindOf(s), 'water'); want('a fire core left out in the rain', kinds.join('>'), 'fire>seat>water'); return want.bad;
  },
};
// one battle with everything in it, as a list of [frame, deed]; `n` in a deed counts the pieces built so far (ids are handed out in order)
const BATTLE = `(() => {
  const script = [[5, { do: 'build', kind: 'seat', x: -4, z: 6 }], [6, { do: 'build', kind: 'seat', x: 2, z: 6 }], [7, { do: 'build', kind: 'boulder', x: -8, z: 12 }], [8, { do: 'build', kind: 'seat', x: -1, z: 3 }], [9, { do: 'build', kind: 'block', x: 5, z: 3 }], [10, { do: 'build', kind: 'bud', x: -9, z: 5 }], [11, { do: 'build', kind: 'bud', x: 6, z: 7 }],
    [30, { do: 'orb', el: 'fire', x: -4, z: 6 }], [34, { do: 'orb', el: 'volt', x: 2, z: 6 }], [38, { do: 'orb', el: 'water', x: -1, z: 3 }], [42, { do: 'orb', el: 'flora', x: -9, z: 5 }], [46, { do: 'orb', el: 'water', x: 5, z: 3 }], [50, { do: 'orb', el: 'fire', x: -8, z: 12 }], [60, { do: 'wave' }],
    [200, { do: 'orb', el: 'fire', x: -4, z: 6 }], [260, { do: 'orb', el: 'water', x: 6, z: 7 }], [400, { do: 'fling', n: 2, v: [6, 5, -14], pow: 0.8 }], [500, { do: 'orb', el: 'ice', x: -2, z: -6 }], [700, { do: 'orb', el: 'fire', x: -4, z: 6 }], [900, { do: 'orb', el: 'water', x: 5, z: 3 }], [1000, { do: 'sell', n: 4 }]];
  const play = (deeds, frames, replayed) => { const a = __g; a.eng.stop(); const g = a.openWorld(a.def(0), {}); a.ui.bind(g); g.intro(true); g.mana = 3000; const log = [], ids = []; g.recorder = { deed: (c) => log.push([f, c]), frame() {} };
    let f = 0, k = 0, err = null; a.eng.skipRender = true;
    try { for (; f < frames; f++) { while (k < deeds.length && deeds[k][0] === f) { let c = deeds[k++][1]; if (replayed) { g.perform(c); continue; } c = { ...c }; if (c.n !== undefined) { c.id = ids[c.n]; delete c.n; } if (c.do === 'build') c = { ...c, y: g.stage.yAt(c.x, c.z) + 0.9, yaw: 0 }; else if (c.do === 'orb') c = { ...c, y: g.stage.yAt(c.x, c.z) }; const p = g.issue(c); if (c.do === 'build') ids.push(p.id); } a.eng.step(1 / 60); } } catch (e) { err = e.stack.slice(0, 600); }
    a.eng.skipRender = false; return { hash: a.stateHash(), log, err, kinds: g.pieces.filter((p) => p.alive && !p.temp).map((p) => p.kind + (p.level > 1 ? p.level : '')).sort(), kills: g.log.kills, rx: g.log.reactions, orbs: g.log.orbs, units: [...g.log.units.values()].filter((u) => u.dmg > 0).map((u) => u.kind) }; };
  const A = play(script, 1500), B = play(script, 1500), C = play(A.log, 1500, true), bad = [];
  if (A.err) bad.push(A.err); if (A.hash !== B.hash) bad.push('the same battle played twice differs: #' + A.hash + ' / #' + B.hash); if (A.hash !== C.hash) bad.push('the battle replayed from its deeds differs: #' + A.hash + ' / #' + C.hash + (C.err ? ' ' + C.err : ''));
  if (!A.kinds.some((k) => k.startsWith('fire'))) bad.push('no fire core: ' + A.kinds); if (!A.kinds.includes('volt')) bad.push('no lightning core: ' + A.kinds); if (!A.kinds.includes('thorn')) bad.push('no thorn: ' + A.kinds);
  if (!A.units.length) bad.push('nothing dealt any damage'); if (A.kills < 5) bad.push('only ' + A.kills + ' kills'); if (A.orbs !== 11 || A.log.filter((d) => d[1].do === 'orb').length !== 11) bad.push('orb deeds not recorded: ' + A.orbs);
  window.__battle = { hash: A.hash, kinds: A.kinds, kills: A.kills, rx: A.rx }; return bad;
})()`;

(async () => {
  const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = async () => {
    const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); pg.errs = []; pg.on('pageerror', (e) => pg.errs.push(e.message.slice(0, 300)));
    await pg.goto(`http://localhost:${srv.address().port}/?level=1&fast`); await pg.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, { timeout: 60000 }); await pg.addScriptTag({ path: join(here, '../debug/sim.js') }); await pg.evaluate(HELPERS + '__g.eng.stop();'); return pg;
  };
  // every check starts from a world of its own, so they run side by side, each page taking the next one; they are told in the order they are written
  const only = opt('only') ? new RegExp(opt('only')) : null, jobs = [...Object.entries(CHECKS).map(([name, fn]) => [name, `(${fn})()`]), ['a battle with all of it, played twice and replayed from its deeds, comes out the same', BATTLE]].filter(([name]) => !only || only.test(name)), found = [], notes = {}; let next = 0;
  await Promise.all(Array.from({ length: Math.min(+opt('pages', 5), jobs.length) }, async () => {
    const pg = await page(); for (let i = next++; i < jobs.length; i = next++) { let bad; try { bad = await pg.evaluate(jobs[i][1]); } catch (e) { bad = [e.message.split('\n').slice(0, 3).join(' ').slice(0, 500)]; } found[i] = bad.concat(pg.errs.splice(0)); }
    for (const k of ['__n', '__books', '__battle']) { const v = await pg.evaluate(`window.${k}`); if (v) notes[k] = v; }
  }));
  let failed = 0; jobs.forEach(([name], i) => { const bad = found[i]; if (bad.length) failed++; console.log(`${bad.length ? 'FAIL ' : 'ok   '} ${name}`); for (const b of bad) console.log('      ' + b); });
  const { __n: n, __books: bk, __battle: bt } = notes;
  if (n) console.log(`      ${n} kinds named, pictured and made of something`); if (bk) console.log('      ' + bk); if (bt) console.log(`      battle #${bt.hash}: ${bt.kills} kills, ${bt.rx} reactions, standing: ${bt.kinds.join(' ')}`);
  await browser.close(); srv.close();
  console.log(failed ? `${failed} checks failed` : `evolve: all ${jobs.length} checks passed`); process.exit(failed ? 1 : 0);
})();
