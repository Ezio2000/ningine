// Evolution test — 霁野's elemental evolution in the running game: the hand (simple pieces and orbs, nothing else), orbs thrown at the ground and what
// they make of seats, buds, blocks and boulders, cores drained and turned by what opposes them, the ground as a carrier (fire travelling on turf,
// puddles, ice, steam), physics carrying elements from one thing to the next (a boulder through fire onto a wooden bridge; a river frozen over),
// and a battle with all of it played twice (and once more from its recorded deeds) to the same fingerprint.
//   node tools/test/evolve.cjs [--dist path]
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
  window.world = (level = 1) => { const a = __g; a.eng.stop(); const g = a.openWorld(a.def(level), {}); a.ui.bind(g); g.intro(true); g.mana = 1000; return g; };
  window.checker = () => { const bad = []; const want = (what, got, exp) => { if (got !== exp) bad.push(what + ': ' + got + ', expected ' + exp); }; want.ok = (what, cond, note) => { if (!cond) bad.push(what + (note !== undefined ? ': ' + note : '')); }; want.bad = bad; return want; };
  window.kindOf = (id) => { const p = __g.game.pieceById(id); return p ? p.kind : null; };
  window.wait = (sec) => { const err = ff(sec); if (err) throw new Error(err); };
  window.patches = () => __g.game.ground.list.map((f) => f.type);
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
    want('kinds', n, 24); want.ok('no level is locked', !document.querySelectorAll('.node.lock').length); window.__n = n; return want.bad;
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
    g.ground.clear(); // Isolate the soak test from the neighbouring ice and spreading grass fire.
    // stone has to be kept wet: one orb is not enough, a few are; a block that carries something stays a block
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
    for (let i = 0; i < 12; i++) g.emit(-6, g.stage.yAt(-6, 8), 8, 2, 'water', 0.5); want('splashes bead off a finished core', V(f).inside('fire'), 4); want.ok('they do not even wet it', V(f).bare);
    const seen = [kindOf(f)]; for (let i = 0; i < 8 && kindOf(f) !== 'water'; i++) { orb('water', -6, 8); wait(0.3); if (seen[seen.length - 1] !== kindOf(f)) seen.push(kindOf(f)); } want('fire core under water', seen.join('>'), 'fire>seat>water');
    orb('ice', 0, 8); orb('ice', 0, 8); wait(0.2); want('a water core frozen through', kindOf(w), 'ice'); want.ok('keeps what it held, as ice', V(w).inside('ice') >= 4, V(w).inside('ice'));
    for (let i = 0; i < 9 && kindOf(w) === 'ice'; i++) { orb('fire', 0, 8); wait(1); } want.ok('and melted through again (slowly: the fire has its own meltwater to get past each time)', kindOf(w) === 'seat' || kindOf(w) === 'water', kindOf(w));
    orb('fire', 6, 8); orb('fire', 6, 8); wait(0.2); want('a flora core set alight', kindOf(fl), 'fire');
    orb('water', -6, 14); wait(0.2); want('lightning and water leave each other alone', kindOf(v), 'volt'); want('the core is only wet', V(v).wears, 'water');
    const k0 = g.log.reactions; orb('fire', -6, 14); orb('fire', -6, 14); orb('fire', -6, 14); wait(0.3); want.ok('fire in a lightning core: it blows', g.log.reactions > k0); want('and is spent', kindOf(v), 'seat');
    for (let i = 0; i < 6 && kindOf(jet) === 'jet'; i++) { orb('water', 0, 14); wait(0.3); } want.ok('a device drained is a block again (or what the water makes of it)', kindOf(jet) === 'block' || kindOf(jet) === 'fountain', kindOf(jet));
    return want.bad;
  },
  'the ground carries elements: fire travels on turf and leaves it scorched, puddles freeze, ice melts to water, water and fire leave steam': () => {
    const g = world(), want = checker(), G = g.ground, y = (x, z) => g.stage.yAt(x, z), at = (x, z) => G.at(x, z, y(x, z));
    want.ok('grass grows here', g.stage.grassAt(-6, 8) && G.turfAt(-6, 8)); want.ok('not in the river', !g.stage.grassAt(1.5, -4));
    g.emit(-6, y(-6, 8), 8, 2, 'fire', 0.5); want('a splash does not stay on bare ground', G.list.length, 0);
    orb('fire', -6, 8); want('a fire orb on turf', at(-6, 8) && at(-6, 8).type, 'fire'); want('it lies on', at(-6, 8).over, 'turf'); wait(2); want.ok('the fire has crept on', G.list.filter((f) => f.type === 'fire').length > 1, patches()); const n1 = G.list.length;
    wait(14); want.ok('and burnt out', !G.list.some((f) => f.type === 'fire'), patches()); want.ok('the turf there is scorched', !G.turfAt(-6, 8)); want.ok('but grass is grass', g.stage.grassAt(-6, 8)); want.ok('it never ran wild', n1 < 12, n1);
    orb('water', 6, 8); want('a puddle', at(6, 8).type, 'puddle'); g.emit(6, y(6, 8), 8, 2, 'volt', 0.5); want('lightning in it', at(6, 8).type, 'shock');
    wait(3); g.emit(6, y(6, 8), 8, 2, 'ice', 0.5); want('frost on it', at(6, 8).type, 'ice'); want.ok('all of the water froze', !(at(6, 8).v.on('water') > 0));
    g.emit(6, y(6, 8), 8, 2, 'fire', 0.5); wait(0.1); const p = at(6, 8); want.ok('a small fire leaves meltwater', p && p.v.on('water') > 0.5, p && JSON.stringify(p.v.out));
    orb('water', 6, 14); orb('fire', 6, 14); want.ok('fire in a puddle: steam', G.clouds.length > 0); wait(4); want('steam drifts off', G.clouds.length, 0);
    orb('flora', 12, 8); want('undergrowth', at(12, 8).type, 'growth'); const s0 = g.seeds.length; orb('water', 12, 8); want.ok('water on it sprouts a seed', g.seeds.length > s0);
    // a seat in a puddle fills from it; a finished core standing in fire does not
    const s = put('seat', -12, 14), c = put('ice', -12, 8); wait(0.5); G.land(-12, y(-12, 14), 14, 1.5, 'water', 6); wait(6); want('a seat in a puddle', kindOf(s), 'water');
    G.land(-12, y(-12, 8), 8, 1.5, 'fire', 6); wait(3); want('an ice core in a patch of fire', kindOf(c), 'ice'); want('loses nothing', g.pieceById(c).vessel.inside('ice'), 4);
    return want.bad;
  },
  'four touching puddles relay a finite charge; freezing severs the route and stone breaks the ice': () => {
    const g = world(), G = g.ground, want = checker(), y = (x) => g.stage.yAt(x, 8);
    const pools = [-6, -3.75, -1.5, 0.75].map((x) => G.land(x, y(x), 8, 1.25, 'water', 4));
    const tick = () => { G.update(0.5); g.exchange.step(0.5); };
    pools[0].apply('volt', 5, 'orb');
    const total = () => pools.reduce((s, f) => s + f.v.on('volt'), 0);
    for (let i = 1; i < pools.length; i++) {
      const before = total(); tick();
      want('pulse ' + i, pools[i].type, 'shock');
      if (i + 1 < pools.length) want('one boundary at a time', pools[i + 1].type, 'puddle');
      want.ok('no amplification', total() < before, total());
    }
    for (const f of pools) f.v.draw('volt', Infinity);
    pools[1].apply('ice', 1, 'orb'); pools[0].apply('volt', 4, 'orb'); tick();
    want('no charge through ice', pools[1].v.on('volt'), 0);
    want('cold took the neighbouring pool', pools[2].type, 'ice'); want('stops at the next boundary', pools[3].type, 'puddle');
    tick(); want('the next pool froze too', pools[3].type, 'ice'); want('the far bank stayed uncharged', pools[3].v.on('volt'), 0);
    const f = pools[2]; g.emit(f.x, f.y, f.z, 0.6, 'stone', 1);
    want('ice broke without refreezing itself', f.v.on('ice'), 0);
    want.ok('shards registered', g.log.react.shatter?.n > 0);
    G.clear();
    const rock = g.pieceById(put('boulder', -6, 8));
    const road = G.land(-6, y(-6), 8, 1.4, 'ice', 3);
    rock.body.vel.set(4, 0, 0); rock.wade(0.01);
    want('a moving body shatters the surface', road.v.on('ice'), 0);
    want.ok('the boulder picked up fragments', rock.vessel.on('ice') > 0);
    return want.bad;
  },
  'wind lifts a real dose, predicts its destination, accepts lightning en route and deposits it once': () => {
    const g = world(), G = g.ground, want = checker(), y = g.stage.yAt(-6, 8);
    g.exchange.wind.x = g.exchange.wind.z = 0;
    const f = G.land(-6, y, 8, 1.25, 'water', 4), aim = { orb: 'wind', x: -7, y, z: 8 };
    const before = __g.stateHash(); G.preview(aim, 2.4, 4);
    want('prediction does not spend the puddle', __g.stateHash(), before); want('one path', aim.paths.length, 1);
    const dest = f.x + aim.paths[0].dx;
    g.emit(-7, y, 8, 2.4, 'wind', 4);
    want('emptied at takeoff', f.v.on('water'), 0); want('one cloud', G.clouds.length, 1);
    const c = G.clouds[0]; want('carried dose', c.v.on('water'), 4); G.update(0.4);
    // A shot centred in the air, beyond the reach of the ground.
    g.emit(c.x, c.pos.y, c.z, 0.3, 'volt', 2);
    want('lightning caught midair', c.v.on('volt'), 2); want('ground still bare', G.list.length, 0);
    G.update(0.5); const landed = G.at(dest, 8);
    want('predicted landing', landed?.type, 'shock'); want('whole dose', landed?.v.on('water'), 4);
    want('spent in the air', G.clouds.length, 0); want.ok('removed from the exchange', c._out);
    G.update(0.1); want.ok('not repeated', landed?.v.on('water') < 4);
    return want.bad;
  },
  'boiling, rain and interception form a lossy cycle, including steam from living targets': () => {
    const g = world(), G = g.ground, want = checker(), y = g.stage.yAt(6, 8);
    const boil = () => { G.land(6, y, 8, 1.3, 'water', 4); G.land(6, y, 8, 1.3, 'fire', 4); return G.clouds[0]; };
    const a = boil(); want('half the water returns', a.v.on('water'), 2);
    G.update(2.5); want('rain', G.at(6, 8)?.type, 'puddle'); want('less water than boiled', G.at(6, 8)?.v.on('water'), 2);
    G.clear(); const b = boil(); g.emit(6, b.pos.y, 8, 0.3, 'ice', 1); G.update(0.3);
    want('frost brings it down early', G.at(6, 8)?.type, 'ice');
    G.clear(); const c = boil(); g.emit(6, c.pos.y, 8, 0.3, 'fire', 4); G.update(3);
    want('reheated vapour cannot store overflow fire', G.list.length + G.clouds.length, 0);
    const e = g.spawnEnemy({ t: 'brute', sp: 0 }); e.pos.set(6, y, 8); e.spawnT = 1;
    e.applyElement('water', 2); e.applyElement('fire', 1);
    want('the aura contributes the water actually consumed', G.clouds[0]?.v.on('water'), 0.25);
    return want.bad;
  },
  'stone banks a dose in a shield, which releases it at the bearer on impact': () => {
    const g = world(), want = checker(), G = g.ground, p = g.pieceById(put('seat', 0, 8));
    const f = G.land(-4, g.stage.yAt(-4, 8), 8, 1, 'water', 3);
    g.emit(f.x, f.y, f.z, 0.8, 'stone', 2);
    want('withdrawn', f.v.on('water'), 1); want('shield carries water', p.shieldEl, 'water'); want('stored', p.shieldUnits, 2);
    const hp = p.hp; p.damage(p.shield); want('absorbed', p.hp, hp);
    want('no second payout', p.shieldUnits, 0); want('water at the seat', G.at(0, 8)?.v.on('water'), 2);
    want('the seat did not absorb its own payout', p.vessel.sum, 0);
    return want.bad;
  },
  'a lightning core spends its second element on the next real shot and can set up its own reaction': () => {
    const g = world(), want = checker(), p = g.pieceById(put('volt', 0, 8));
    const sc = g.project(p.pos), aim = g.aimOrb(sc.x, sc.y, 'water');
    want('preview', aim.hits.find((h) => h.p === p)?.primer, 'water'); want('not spent yet', p.primer, null);
    p.take('water', 4, 'orb', 'release'); const v = p.vessel, before = v.sum;
    const e = g.spawnEnemy({ t: 'brute', sp: 0 }); e.pos.set(3, g.stage.yAt(3, 8), 8); e.spawnT = 1;
    g.phase = 'wave'; p.cd = 0; p.fire();
    want('spent one', before - v.sum, 1); want('core preserved', v.inside('volt'), 4);
    want.ok('water before lightning', e.aura.ec && g.log.react.charged?.n > 0, JSON.stringify(e.aura.g));
    want('next shot can draw from the interior', p.primer, 'water'); p.load(); p.load(); want('no unlimited coating', p.primer, null);
    return want.bad;
  },
  'reaction art is bounded, depth tested and independent of simulation randomness': () => {
    const g = world(), want = checker(), fx = g.fx, y = g.stage.yAt(0, 8);
    fx.clear(); g.particles.clear(); const before = __g.stateHash();
    for (let i = 0; i < 30; i++) fx.reaction('frozen', 0, y, 8);
    fx.update(0.25); const m = fx.facets.mesh;
    want('one seam', m.count, 7); want('depth test', m.material.depthTest, true); want('opaque', m.material.transparent, false);
    for (let i = 0; i < 80; i++) fx.reaction('shatter', i * 2, y, 8);
    fx.update(0.1); want.ok('bounded solid debris', m.count <= 192 && m.count > 7, m.count);
    want('no additive particles', g.particles.add.n, 0); want('effects did not change the fight', __g.stateHash(), before);
    fx.update(3); want('all retired', m.count, 0);
    return want.bad;
  },
  'a wet bridge passes a charge to a walker, but dry and frozen timber do not conduct': () => {
    const g = world(2), want = checker(), b = g.bridges[0];
    const e = g.spawnEnemy({ t: 'brute', sp: 0 });
    e.pos.set(b.mid.x, b.topAt(0.5), b.mid.z); e.spawnT = 1;
    want('dry bridge rejects charge', b.take('volt', 3), 0);
    b.take('water', 1); b.take('volt', 3); g.exchange.step(0.5);
    want.ok('walking on charged wood', e.aura.ec && g.log.react.charged?.n > 0);
    b.take('ice', 1); want('ice interrupts', b.take('volt', 2), 0);
    const offers = []; b.offers(offers); want('no current through frozen wood', offers.includes('volt'), false);
    return want.bad;
  },
  'physics carries the elements: a boulder rolled through fire brings it to a wooden bridge, which burns through and drops what stood on it; a river freezes over': () => {
    const g = world(2), want = checker(), G = g.ground, st = g.stage, B = g.bridges[0];
    // through the fire
    orb('fire', 0, 16); const bo = put('boulder', 0, 12.5); wait(0.4); g.issue({ do: 'fling', id: bo, v: [0, 2, 9], pow: 0.6 }); let lit = false; for (let i = 0; i < 20 && !lit; i++) { wait(0.1); const p = g.pieceById(bo); lit = !!p && p.vessel.on('fire') > 0.3; } want.ok('a boulder rolled through fire carries it', lit);
    // onto the bridge: a burning boulder and a block set on the deck
    want('the bridge is timber', B.vessel.m.name, 'wood'); const mx = (B.a.x + B.b.x) / 2, mz = (B.a.z + B.b.z) / 2, top = B.topAt(0.5);
    const blk = g.build('block', { x: mx, y: top + 0.95, z: mz + 2, yaw: 0 }), hot = g.build('boulder', { x: mx, y: top + 0.95, z: mz - 1, yaw: 0 }); wait(1); want.ok('the block stands on the deck', Math.abs(blk.baseY - top) < 0.6, blk.baseY - top);
    hot.vessel.take('fire', 2.5); wait(1.2); want.ok('the bridge has caught', B.vessel.on('fire') > 0.3, B.vessel.on('fire')); want.ok('and is still up', B.alive && B.link.enabled); const y0 = blk.pos.y;
    wait(6); want.ok('burnt through', !B.alive); want.ok('nobody crosses it now', !B.link.enabled); want.ok('what stood on it fell', !blk.alive || blk.pos.y < y0 - 2, blk.alive ? blk.pos.y - y0 : 'gone');
    // water on the other one puts it out, and the char stays
    const C = g.bridges[1]; C.take('fire', 1); wait(1.5); want.ok('the second bridge burns', C.burning); C.take('water', 2); wait(0.2); want.ok('doused', !C.burning && C.alive); want.ok('but weakened for good', C.charred > 0.2 && C.charred < 1, C.charred); const ch = C.charred; wait(3); want('it does not heal', C.charred, ch);
    // the river
    let wz = null; for (let z = -12; z < 3 && wz === null; z += 0.5) { const l = st.liquidAt(2, z, st.yAt(2, z)); if (l && l.depth > 0.98) wz = z; } want.ok('deep water', wz !== null); want.ok('no way through it', !g.nav.walkable(st.groundSurf, 2, wz));
    orb('fire', 2, wz); want('fire does not stay on water', G.list.filter((f) => Math.hypot(f.x - 2, f.z - wz) < 1).length, 0); orb('ice', 2, wz); wait(0.6); const fl = G.at(2, wz); want('frost does', fl && fl.over, 'pond'); want.ok('the ice carries', !!st.crustAt(2, wz) && g.nav.walkable(st.groundSurf, 2, wz));
    const lv = st.liquidAt(2, wz, st.yAt(2, wz)).level, on = g.build('block', { x: 2, y: lv + 2, z: wz, yaw: 0 }); wait(1.5); want.ok('a block rests on it', Math.abs(on.baseY - lv) < 0.3, on.baseY - lv);
    orb('fire', 2, wz); wait(1.5); want.ok('melted', !st.crustAt(2, wz) && !g.nav.walkable(st.groundSurf, 2, wz)); want.ok('and the block went in', !on.alive || on.baseY < lv - 0.3, on.alive ? on.baseY - lv : 'gone');
    return want.bad;
  },
  'one way in: the river, lava, the cold, scenery and seeds all act through the exchange, and nothing else does their work a second time': () => {
    let g = world(1), want = checker(), st = g.stage; const V = (id) => g.pieceById(id).vessel, wet = (x0, x1, z0, z1, kind, min) => { for (let z = z0; z <= z1; z += 0.5) for (let x = x0; x <= x1; x += 0.5) { const y = st.yAt(x, z), l = st.liquidAt(x, z, y); if (l && l.kind === kind && l.depth > min && l.depth < min + 0.35) return [x, z]; } return null; };
    want.ok('no side doors', !('elementHooks' in g) && !('fields' in g) && !g.exchange.on && !__g.evolution.RIDER && !__g.hand);
    // the river is a supply: a seat set in a ford fills by itself, a core there is fed (or drained) — and is not broken by the water as well
    const ford = wet(-12, 12, -8, 2, 'water', 0.45); want.ok('a ford', !!ford); const s = put('seat', ford[0], ford[1]), w = put('water', ford[0] + 2.4, ford[1]); wait(1); const hp = g.pieceById(w) && g.pieceById(w).hp, p0 = g.pieceById(s);
    want.ok('no shims left on a piece', !p0.ignite && !p0.douse && !('rider' in p0) && !p0.D.form && !('flammable' in p0.D)); wait(9);
    if (g.pieceById(s)) want('a seat standing in the river', kindOf(s), 'water'); if (g.pieceById(w)) { want.ok('a water core in the river grows', V(w).inside('water') > 6, V(w).inside('water')); want.ok('and takes no harm from standing there', g.pieceById(w).hp >= hp, g.pieceById(w).hp + ' < ' + hp); }
    // creatures wade through the same supply
    const e = g.spawnEnemy({ t: 'nib', sp: 0 }); e.pos.x = ford[0] - 2; e.pos.z = ford[1]; e.spawnT = 1; wait(1.5); want.ok('a creature in the ford is wet', e.dead || e.aura.g.water > 0, JSON.stringify(e.aura.g)); e.hp = 0; e.die();
    // scenery is told like everything else: fire creeping up to a keg (no blast, no orb, only a patch beside it) sets it off
    const kg = g.kegs[0]; want.ok('a keg', kg && !kg.gone); g.ground.land(kg.x + 1.1, kg.y, kg.z, 1.3, 'fire', 3); wait(2.2); want.ok('a patch of fire beside a keg lights it', kg.gone);
    // a seed is a node too: one that lies in fire bursts
    wait(8); orb('water', 6, 8); orb('flora', 6, 8); want.ok('a seed', g.seeds.length > 0); const n0 = (g.log.react.burgeon || { n: 0 }).n; g.ground.land(6, st.yAt(6, 8), 8, 2, 'fire', 3); wait(1.2); want.ok('fire on the ground under a seed', (g.log.react.burgeon || { n: 0 }).n > n0);
    // frost on a core slows it, wherever it came from
    const c = put('volt', -6, 14); wait(0.5); want('a dry core', g.pieceById(c).frost, 0); orb('ice', -6, 14); want.ok('an ice orb on a core frosts it', g.pieceById(c).frost > 0.9, g.pieceById(c).frost); wait(12); want.ok('and the frost wears off', g.pieceById(c).frost < 0.1, g.pieceById(c).frost);
    // lava is a supply of fire
    g = world(6); st = g.stage; const lv = wet(-14, 14, -22, 18, 'lava', 0.3); want.ok('lava', !!lv); if (lv) { const pl = put('plank', lv[0], lv[1]), se = put('seat', lv[0] + 0.4, lv[1] + 1.6); wait(0.4); const el = g.spawnEnemy({ t: 'brute', sp: 0 }); el.pos.x = lv[0]; el.pos.z = lv[1]; el.spawnT = 1; const h0 = el.hp; wait(7);
      want.ok('timber in lava burns away', !g.pieceById(pl)); want.ok('a seat in lava is a fire core (if it is still there)', !g.pieceById(se) || kindOf(se) === 'fire', kindOf(se)); want.ok('a creature in lava burns', el.dead || el.hp < h0); }
    // the killing cold is a supply too, and the frozen lake a sheet over the ground
    g = world(5); st = g.stage; const B = g.cold.braziers[0], cold = put('volt', -8, 0), bare = put('seat', -10, 2), warm = put('volt', B.x + 2, B.z), hot = put('fire', -10, -4), wc = put('water', -8, 4); wait(0.5); g.startWave();
    const F = (id) => (g.pieceById(id) ? g.pieceById(id).frost : -1); let most = 0; for (let i = 0; i < 20; i++) { wait(2); B.lit = Math.max(B.lit, 10); most = Math.max(most, F(cold)); if (g.phase === 'build') g.startWave(); }   // (the cold only bites while a fight is on)
    want.ok('out in the cold a core frosts over', most > 0.5, most); want('beside a lit brazier it does not', F(warm), 0); want('a fire core does not', F(hot), 0); if (g.pieceById(bare)) want('an empty seat in the cold', kindOf(bare), 'ice'); if (g.pieceById(wc)) want('a water core in the cold', kindOf(wc), 'ice');
    const n1 = g.ground.list.length; orb('fire', 1, 1); orb('water', 1, 3); want('nothing lies on the frozen lake', g.ground.list.filter((f) => Math.hypot(f.x - 1, f.z - 2) < 4).length, 0); want.ok('but fire there went to the ice', !g.nav.walkable(st.groundSurf, 1, 1) || g.navDirty); void n1;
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
  const script = [[5, { do: 'build', kind: 'seat', x: -4, z: 6 }], [6, { do: 'build', kind: 'seat', x: 2, z: 6 }], [7, { do: 'build', kind: 'boulder', x: -8, z: 12 }], [8, { do: 'build', kind: 'seat', x: -1, z: 3 }], [9, { do: 'build', kind: 'block', x: 5, z: 3 }], [10, { do: 'build', kind: 'bud', x: -3, z: 1 }], [11, { do: 'build', kind: 'bud', x: 6, z: 7 }],
    [30, { do: 'orb', el: 'fire', x: -4, z: 6 }], [34, { do: 'orb', el: 'volt', x: 2, z: 6 }], [38, { do: 'orb', el: 'water', x: -1, z: 3 }], [42, { do: 'orb', el: 'flora', x: -3, z: 1 }], [46, { do: 'orb', el: 'water', x: 5, z: 3 }], [50, { do: 'orb', el: 'fire', x: -8, z: 12 }], [60, { do: 'wave' }],
    [200, { do: 'orb', el: 'fire', x: -4, z: 6 }], [260, { do: 'orb', el: 'water', x: 6, z: 7 }], [400, { do: 'fling', n: 2, v: [6, 5, -14], pow: 0.8 }], [500, { do: 'orb', el: 'ice', x: -2, z: -6 }], [700, { do: 'orb', el: 'fire', x: -4, z: 6 }], [900, { do: 'orb', el: 'water', x: 5, z: 3 }], [1000, { do: 'sell', n: 4 }],
    [1080, { do: 'orb', el: 'water', x: 9, z: 10 }], [1100, { do: 'orb', el: 'wind', x: 10, z: 10 }], [1120, { do: 'orb', el: 'volt', x: 7, z: 10 }],
    [1440, { do: 'orb', el: 'water', x: 9, z: 10 }], [1480, { do: 'orb', el: 'fire', x: 9, z: 10 }]];
  const play = (deeds, frames, replayed) => { const a = __g; a.eng.stop(); const g = a.openWorld(a.def(1), {}); a.ui.bind(g); g.intro(true); g.mana = 3000; const log = [], ids = []; g.recorder = { deed: (c) => log.push([f, c]), frame() {} };
    let f = 0, k = 0, err = null; a.eng.skipRender = true;
    try { for (; f < frames; f++) { while (k < deeds.length && deeds[k][0] === f) { let c = deeds[k++][1]; if (replayed) { g.perform(c); continue; } c = { ...c }; if (c.n !== undefined) { c.id = ids[c.n]; delete c.n; } if (c.do === 'build') c = { ...c, y: g.stage.yAt(c.x, c.z) + 0.9, yaw: 0 }; else if (c.do === 'orb') c = { ...c, y: g.stage.yAt(c.x, c.z) }; const p = g.issue(c); if (c.do === 'build') ids.push(p.id); } a.eng.step(1 / 60); } } catch (e) { err = e.stack.slice(0, 600); }
    a.eng.skipRender = false; return { hash: a.stateHash(), log, err, kinds: g.pieces.filter((p) => p.alive && !p.temp).map((p) => p.kind + (p.level > 1 ? p.level : '')).sort(), kills: g.log.kills, rx: g.log.reactions, orbs: g.log.orbs, units: [...g.log.units.values()].filter((u) => u.dmg > 0).map((u) => u.kind) }; };
  const A = play(script, 1500), B = play(script, 1500), C = play(A.log, 1500, true), bad = [];
  if (A.err) bad.push(A.err); if (A.hash !== B.hash) bad.push('the same battle played twice differs: #' + A.hash + ' / #' + B.hash); if (A.hash !== C.hash) bad.push('the battle replayed from its deeds differs: #' + A.hash + ' / #' + C.hash + (C.err ? ' ' + C.err : ''));
  if (!A.kinds.some((k) => k.startsWith('fire'))) bad.push('no fire core: ' + A.kinds); if (!A.kinds.includes('volt')) bad.push('no lightning core: ' + A.kinds); if (!A.kinds.includes('thorn')) bad.push('no thorn: ' + A.kinds);
  if (!A.units.length) bad.push('nothing dealt any damage'); if (A.kills < 5) bad.push('only ' + A.kills + ' kills'); if (A.orbs !== 16 || A.log.filter((d) => d[1].do === 'orb').length !== 16) bad.push('orb deeds not recorded: ' + A.orbs);
  window.__battle = { hash: A.hash, kinds: A.kinds, kills: A.kills, rx: A.rx }; return bad;
})()`;

(async () => {
  const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), errs = []; pg.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
  await pg.goto(`http://localhost:${srv.address().port}/?level=1&fast`); await pg.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, { timeout: 60000 });
  await pg.addScriptTag({ path: join(here, '../debug/sim.js') }); await pg.evaluate(HELPERS);
  let failed = 0; const report = (name, bad) => { if (bad.length) failed++; console.log(`${bad.length ? 'FAIL ' : 'ok   '} ${name}`); for (const b of bad) console.log('      ' + b); };
  for (const [name, fn] of Object.entries(CHECKS)) { let bad; try { bad = await pg.evaluate(`(${fn})()`); } catch (e) { bad = [e.message.split('\n').slice(0, 3).join(' ').slice(0, 500)]; } report(name, bad.concat(errs.splice(0))); }
  let bad; try { bad = await pg.evaluate(BATTLE); } catch (e) { bad = [e.message.slice(0, 400)]; } report('a battle with all of it, played twice and replayed from its deeds, comes out the same', bad.concat(errs.splice(0)));
  const n = await pg.evaluate('window.__n'), bt = await pg.evaluate('window.__battle');
  if (n) console.log(`      ${n} kinds named, pictured and made of something`); if (bt) console.log(`      battle #${bt.hash}: ${bt.kills} kills, ${bt.rx} reactions, standing: ${bt.kinds.join(' ')}`);
  await browser.close(); srv.close();
  console.log(failed ? `${failed} checks failed` : `evolve: all ${Object.keys(CHECKS).length + 1} checks passed`); process.exit(failed ? 1 : 0);
})();
