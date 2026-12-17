// Combination test — 霁野's recipe book in the running game: the towers as blueprints of simple pieces, the starting hand, everything the
// book can make built and run, towers put together in the field from pieces and elements (in any level: nothing is locked), elements soaking in, and a battle with all of it played
// twice (and once more from its recorded deeds) to the same fingerprint.
//   node tools/test/combine.cjs [--dist path]
// The rules themselves, with no game around them, are tested by combine.mjs.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, existsSync } = require('node:fs');
const { join, resolve } = require('node:path');
const here = __dirname, args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = resolve(opt('dist', join(here, '../../dist')));
if (!existsSync(join(root, 'game.js'))) { console.error(`no build at ${root}: run node tools/build/build.mjs first`); process.exit(2); }

// each check runs in the page and returns a list of complaints (none: it passed)
const CHECKS = {
  'every tower is a blueprint of a simple piece and an element': () => {
    const R = __g.recipes, C = __g.combine, B = R.BOOK, bad = [], simple = ['block', 'plank', 'boulder', 'seat', 'bud'];
    for (const k of __g.poolFor(99)) { const bp = R.recipeOf(k), w = C.assemble(B, bp), D = R.pieceDef(k);
      if (simple.includes(k)) { if (bp.adds.length) bad.push(k + ' should be simple'); continue; }
      if (bp.adds.length !== 1 || !simple.includes(bp.base) || !C.isElem(bp.adds[0])) bad.push(`${k} is ${bp}`);
      if (!w.ok || w.out !== k) bad.push(`${k}: its blueprint makes ${w.out}`); if (w.cost !== D.cost) bad.push(`${k}: costs ${D.cost}, its blueprint ${w.cost}`); }
    for (const base of R.GRID.rows) for (const el of R.ELS) { const k = R.GRID.cell(base, el), free = base === 'bud' && (el === 'volt' || el === 'stone'); if (!k !== free) bad.push(`${base} + ${el} → ${k}`); }
    return bad;
  },
  'nothing is locked: the simple pieces and all seven elements, in every level, make every tower': () => {
    const R = __g.recipes, C = __g.combine, bad = [], h = __g.suggest(), pool = __g.poolFor();
    if (h.cards.join() !== 'seat,block,bud,boulder,plank' || h.els.join() !== R.ELS.join()) bad.push('the starting hand: ' + h.cards + ' | ' + h.els);
    for (const L of __g.levels) for (const k of L.loadout) { const bp = R.recipeOf(k); if (!pool.includes(k)) bad.push(`level ${L.id}: ${k} is not in the pool`); if (!h.cards.includes(bp.base) || (bp.adds.length && !h.els.includes(C.elemOf(bp.adds[0])))) bad.push(`level ${L.id}: no way to ${k} from the starting hand`); }
    for (const k of R.STOCK) if (k[0] !== '@' && !pool.includes(k)) bad.push(k + ' is not in the pool'); if (document.querySelectorAll('.node.lock').length) bad.push('a level is locked');
    return bad;
  },
  'everything the book makes can be built, stood through a fight, and named': () => {
    const R = __g.recipes, g = __g.game, bad = [], stock = R.STOCK, made = [...R.BOOK.reach(stock, 3).keys()], all = [...new Set([...stock.filter((t) => t[0] !== '@'), ...made])];
    let n = 0; g.mana = 1e6;
    for (const k of all) { const I = R.pieceInfo(k); if (!I.name || I.name === k || !I.desc) bad.push('no name for ' + k); if (!(R.pieceDef(k).cost > 0)) bad.push('no price for ' + k); }
    // a sample of every family in the world at once, then a wave over them
    const pick = all.filter((k, i) => !/\+.*\+/.test(k) || i % 9 === 0); const ids = [];
    pick.forEach((k, i) => { try { ids.push(put(k, -14 + (i % 15) * 2, 16 + Math.floor(i / 15) * 2.2)); n++; } catch (e) { bad.push(`${k}: ${e.message}`); } });
    let err = ff(1); if (err) bad.push('settling: ' + err); g.startWave(); err = ff(6); if (err) bad.push('fighting: ' + err);
    for (const id of ids) { const p = g.pieceById(id); if (p) p.destroy(true); } err = ff(0.5); if (err) bad.push('breaking: ' + err);
    __g.thumbs.piece('fire+volt+@ice', 96); __g.thumbs.piece('giant+@water', 96); __g.thumbs.piece('seat', 96); __g.thumbs.piece('bud', 96);
    if (all.length < 150) bad.push('only ' + all.length + ' kinds'); window.__n = [all.length, n]; return bad;
  },
  'towers are put together in the field: orbs and cards onto pieces': () => {
    const g = __g.game, C = __g.combine, bad = [], want = (what, got, exp) => { if (got !== exp) bad.push(`${what}: ${got}, expected ${exp}`); }, fz = (id, add) => { const p = g.issue({ do: 'fuse', id, add }); return p ? p.kind : null; }; g.mana = 1000;
    const a = put('seat', -6, 8), b = put('boulder', -9, 13), c = put('block', -3, 13), d = put('block', 3, 13), u = put('bud', 0, 8); ff(0.6); g.mana = 1000; const P = (id) => g.pieceById(id);
    want('what the hand offers a seat', g.offers(P(a)).map((o) => o.m.out).join(), 'fire,water,volt,ice'); want('seat + fire', fz(a, '@fire'), 'fire'); want('mana after a core', g.mana, 970); want('it is a working core', !!P(a).core && P(a).D.turret, true); want('spent', P(a).spent, 55);
    want('what the hand offers a core', g.offers(P(a)).map((o) => o.m.out).join(), 'fire+@water,fire+@volt,fire+@ice,fire+seat'); want('the same element again', fz(a, '@fire'), null);
    want('a second seat', fz(a, 'seat'), 'fire+seat'); want('mana', g.mana, 945); want('still shooting as before', P(a).el + '/' + !!P(a).second, 'fire/false'); want('an element into the empty seat', fz(a, '@water'), 'fire+water'); want('mana after a twin', g.mana, 925);
    const p = P(a); want('twin hp', p.maxHp, 416); want('twin spent', p.spent, 100); want('twin has a second core', !!p.second && p.second.el, 'water'); want('refund of a piece built before the fight', g.refund(p), 100);
    want('a third core', fz(a, 'volt'), null); want('inlay in the field', fz(a, '@volt'), 'fire+water+@volt'); want('mana after an inlay', g.mana, 895); want('a second inlay', fz(a, '@ice'), null); want('mana untouched', g.mana, 895);
    want('block + ice', fz(c, '@ice'), 'lantern'); want('mana after a device', g.mana, 854); want('the lantern is a device', P(c).D.dev, 'lantern'); want('bud + water', fz(u, '@water'), 'honey'); want('bud + lightning', fz(put('bud', 6, 8), '@volt'), null);
    const top = put('fire', 3, 13, 0, 1.7); ff(0.8); want('a core stands on the block', P(top).baseY > P(d).pos.y, true); want('a block that carries something stays a block', fz(d, '@fire'), null); want('core onto a block is still stacking', fz(d, 'fire'), null);
    want('boulder + boulder', fz(b, 'boulder'), 'giant'); want('giant radius', +P(b).body.radius.toFixed(2), 1.38); want('giant + frost', fz(b, '@ice'), 'giant+@ice');
    want('a ready-made core onto a core: the one standing leads', fz(put('volt', 8, 8), 'fire+@ice') && g.pieces[g.pieces.length - 1].kind, 'volt+fire+@ice');
    const s2 = put('seat', -6, 3); ff(0.3); const sc = g.project(P(s2).pos), aim = g.placementAt(sc.x + 20, sc.y - 10, '@volt'); want('an orb near a seat aims at it', aim.fuse && aim.fuse.id, s2); want('and says what it would cost', aim.cost, 40); want('an orb over nothing', g.placementAt(5, 5, '@volt').why, 'target');
    // level one is no different: whatever the hand holds can be put together there
    const a1 = __g; a1.eng.stop(); const g1 = a1.openWorld({ ...a1.def(1), hand: a1.suggest() }, {}); a1.ui.bind(g1); g1.intro(true); g1.mana = 500; const s1 = put('seat', -6, 8), b1 = put('block', -3, 13); ff(0.4);
    want('level 1: lightning in a seat', (g1.canFuse(g1.pieceById(s1), '@volt') || {}).out, 'volt'); want('level 1: fire in a block', (g1.canFuse(g1.pieceById(b1), '@fire') || {}).out, 'jet'); want('level 1: what the hand offers a block', g1.offers(g1.pieceById(b1)).length, 7); want('level 1: what it offers a seat', g1.offers(g1.pieceById(s1)).length, 7);
    return bad;
  },
  'elements soak in: boulder at once, seat in five, bud in three, block never': () => {
    const g = __g.game, bad = [], want = (what, got, exp) => { if (got !== exp) bad.push(`${what}: ${got}, expected ${exp}`); }; g.mana = 1000;
    const ids = { bo: put('boulder', -9, 9), se: put('seat', -5, 9), bu: put('bud', -1, 9), bl: put('block', 3, 9), fi: put('fire', 7, 9), gi: put('giant', -9, 13) }; ff(0.6); const P = (k) => g.pieceById(ids[k]);
    const touch = (k, el, n) => { for (let i = 0; i < n; i++) { g.time += 0.31; const p = P(k); g.areaObjects(p.pos.x, p.pos.y, p.pos.z, 1.5, el); } return P(k).kind; };
    want('boulder, one touch of ice', touch('bo', 'ice', 1), 'boulder+@ice'); want('and no second element', touch('bo', 'fire', 3), 'boulder+@ice'); want('giant', touch('gi', 'volt', 1), 'giant+@volt');
    want('seat after four', touch('se', 'volt', 4), 'seat'); want('seat after five', touch('se', 'volt', 1), 'volt'); want('the new core is a core', !!P('se').core && P('se').D.turret, true); want('what was spent on it', P('se').spent, 25);
    want('bud after two', touch('bu', 'fire', 2), 'bud'); want('bud after three', touch('bu', 'fire', 1), 'ember');
    const b2 = put('bud', -1, 13); ff(0.3); ids.b2 = b2; want('bud in water', touch('b2', 'water', 6), 'bud'); want('bud, flora', touch('b2', 'flora', 3), 'thorn');
    want('block', touch('bl', 'fire', 9), 'block'); want('core', touch('fi', 'volt', 9), 'fire');
    const s2 = put('seat', -5, 13); ff(0.3); ids.s2 = s2; touch('s2', 'fire', 3); ff(9); want('a seat dries', touch('s2', 'fire', 3), 'seat');
    return bad;
  },
};
// one battle with everything in it, as a list of [frame, deed]; `id` in a deed counts the pieces built so far (ids are handed out in order)
const ALL = `{ ...__g.def(1), hand: { cards: ['seat', 'block', 'bud', 'boulder'], els: ['fire', 'water', 'volt', 'ice'] } }`;
const BATTLE = `(() => {
  const script = [[5, { do: 'build', kind: 'seat', x: -4, z: 6 }], [6, { do: 'build', kind: 'volt', x: 2, z: 6 }], [7, { do: 'build', kind: 'boulder', x: -8, z: 12 }], [8, { do: 'build', kind: 'seat', x: -1, z: 4 }], [9, { do: 'build', kind: 'fountain+@ice', x: 5, z: 3 }], [10, { do: 'build', kind: 'thorn+@fire', x: 0, z: 1 }], [11, { do: 'build', kind: 'bud', x: -3, z: 2 }],
    [30, { do: 'fuse', n: 0, add: '@fire' }], [35, { do: 'fuse', n: 0, add: 'seat' }], [40, { do: 'fuse', n: 0, add: '@water' }], [41, { do: 'fuse', n: 1, add: 'flora+@fire' }], [42, { do: 'fuse', n: 2, add: 'boulder' }], [60, { do: 'wave' }], [400, { do: 'fling', n: 2, v: [6, 5, -14], pow: 0.8 }], [900, { do: 'upgrade', n: 0 }]];
  const play = (deeds, frames, replayed) => { const a = __g; a.eng.stop(); const g = a.openWorld(${ALL}, {}); a.ui.bind(g); g.intro(true); g.mana = 3000; const log = [], ids = []; g.recorder = { deed: (c) => log.push([f, c]), frame() {} };
    let f = 0, k = 0, err = null; a.eng.skipRender = true;
    try { for (; f < frames; f++) { while (k < deeds.length && deeds[k][0] === f) { let c = deeds[k++][1]; if (replayed) { g.perform(c); continue; } c = { ...c }; if (c.n !== undefined) { c.id = ids[c.n]; delete c.n; } if (c.do === 'build') { const y = g.stage.yAt(c.x, c.z); c = { ...c, y: y + 0.9, yaw: 0 }; } const p = g.issue(c); if (c.do === 'build') ids.push(p.id); } a.eng.step(1 / 60); } } catch (e) { err = e.stack.slice(0, 600); }
    a.eng.skipRender = false; return { hash: a.stateHash(), log, err, kinds: g.pieces.filter((p) => p.alive && !p.temp).map((p) => p.kind).sort(), kills: g.log.kills, rx: g.log.reactions, units: [...g.log.units.values()].filter((u) => u.dmg > 0).map((u) => u.kind) }; };
  const A = play(script, 1500), B = play(script, 1500), C = play(A.log, 1500, true), bad = [];
  if (A.err) bad.push(A.err); if (A.hash !== B.hash) bad.push('the same battle played twice differs: #' + A.hash + ' / #' + B.hash); if (A.hash !== C.hash) bad.push('the battle replayed from its deeds differs: #' + A.hash + ' / #' + C.hash + (C.err ? ' ' + C.err : ''));
  if (!A.kinds.includes('fire+water')) bad.push('no twin: ' + A.kinds); if (!A.kinds.includes('volt+flora+@fire')) bad.push('no inlaid twin: ' + A.kinds); if (!A.kinds.some((k) => k.startsWith('giant'))) bad.push('no giant: ' + A.kinds);
  if (!A.units.includes('fire+water')) bad.push('the twin dealt nothing: ' + A.units); if (A.kills < 5) bad.push('only ' + A.kills + ' kills'); if (A.log.filter((d) => d[1].do === 'fuse').length !== 5) bad.push('fuse deeds not recorded');
  window.__battle = { hash: A.hash, kinds: A.kinds, kills: A.kills, rx: A.rx }; return bad;
})()`;

(async () => {
  const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), errs = []; pg.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
  await pg.goto(`http://localhost:${srv.address().port}/?level=1&fast`); await pg.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, { timeout: 60000 });
  await pg.addScriptTag({ path: join(here, '../debug/sim.js') });
  // level one's map, and a hand of four pieces and four elements
  const fresh = `(() => { const a = __g; a.eng.stop(); const g = a.openWorld(${ALL}, {}); a.ui.bind(g); g.intro(true); })()`;
  let failed = 0; const report = (name, bad) => { if (bad.length) failed++; console.log(`${bad.length ? 'FAIL ' : 'ok   '} ${name}`); for (const b of bad) console.log('      ' + b); };
  for (const [name, fn] of Object.entries(CHECKS)) { await pg.evaluate(fresh); let bad; try { bad = await pg.evaluate(`(${fn})()`); } catch (e) { bad = [e.message.split('\n')[0].slice(0, 400)]; } report(name, bad.concat(errs.splice(0))); }
  let bad; try { bad = await pg.evaluate(BATTLE); } catch (e) { bad = [e.message.slice(0, 400)]; } report('a battle with all of it, played twice and replayed from its deeds, comes out the same', bad.concat(errs.splice(0)));
  const n = await pg.evaluate('window.__n'), bt = await pg.evaluate('window.__battle');
  if (n) console.log(`      ${n[0]} kinds named and priced, ${n[1]} built`); if (bt) console.log(`      battle #${bt.hash}: ${bt.kills} kills, ${bt.rx} reactions, standing: ${bt.kinds.join(' ')}`);
  await browser.close(); srv.close();
  console.log(failed ? `${failed} checks failed` : `combine: all ${Object.keys(CHECKS).length + 1} checks passed`); process.exit(failed ? 1 : 0);
})();
