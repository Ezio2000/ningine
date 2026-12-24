// Regression test — the battle must not change unless it is meant to, and every level must be winnable without a hand on it.
// Each level is played twice in the built game (no rendering, fixed steps), and the outcome and state fingerprint of both are compared with golden.json:
//   plan   the level's own answer (`def.plan`: what is put down before each wave; nothing is touched while a wave is on). It has to WIN, whatever golden.json says:
//          that is the game's promise — set the pieces well, call the wave, and keep your hands off
//   bot    a naive bot that sets seats beside the route and feeds them (tools/debug/sim.js: autoplay). It may lose: it is there to notice changes
// A refactor leaves all of it bit for bit the same; a change to rules or numbers shows up as a difference, level by level.
//   node tools/test/regress.cjs                 compare dist/ with golden.json (exit 1 on any difference, or a plan that does not win)
//   node tools/test/regress.cjs --update        play and rewrite golden.json (after a deliberate change)
//   --levels 1,4,7    only these        --secs 1200   how long a battle may last (the last level's own answer takes ten to fifteen minutes)        --dist path    another build
// Fingerprints hang on exact floating-point bits, so golden.json belongs to one browser build (its `browser` field): on another, --update first.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, writeFileSync, existsSync } = require('node:fs');
const { join, resolve } = require('node:path');

const here = __dirname, args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = resolve(opt('dist', join(here, '../../dist'))), GOLDEN = join(here, 'golden.json'), update = args.includes('--update'), secs = +opt('secs', 1200);
if (!existsSync(join(root, 'game.js'))) { console.error(`no build at ${root}: run node tools/build/build.mjs first`); process.exit(2); }
const golden = existsSync(GOLDEN) ? JSON.parse(readFileSync(GOLDEN, 'utf8')) : { levels: {} };

(async () => {
const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const url = `http://localhost:${srv.address().port}/`;

async function play(level, mode) {
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), errs = [];
  pg.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
  try {
    await pg.goto(`${url}?level=${level}&fast`); await pg.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, { timeout: 60000 });
    await pg.addScriptTag({ path: join(here, '../debug/sim.js') });
    // a fresh world with every clock at zero, so the run does not depend on how long the page took to load
    await pg.evaluate(`(() => { const a = __g; a.eng.stop(); const g = a.openWorld(a.game.def, {}); a.ui.bind(g); g.intro(true); })()`);
    const r = await pg.evaluate(`${mode === 'plan' ? 'solve' : 'autoplay'}(${secs})`), hash = await pg.evaluate('__g.stateHash()');
    return { phase: r.phase, wave: r.wave, lamp: r.lamp, time: r.time, kills: r.kills, reactions: r.react, hash, ...(r.err || errs.length ? { error: r.err || errs.join(' | ') } : {}) };
  } catch (e) { return { error: (errs.join(' | ') || e.message).slice(0, 400) }; } finally { await pg.close(); }
}

const count = await (async () => { const pg = await browser.newPage(); await pg.goto(url); await pg.waitForFunction('window.__g && __g.levels', null, { timeout: 60000 }); const ids = await pg.evaluate('__g.levels.map((l) => l.id)'); await pg.close(); return ids; })();
const levels = opt('levels') ? opt('levels').split(',').map(Number) : count, got = {}, jobs = levels.flatMap((lv) => [[lv, 'plan'], [lv, 'bot']]);
for (let i = 0; i < jobs.length; i += 4) await Promise.all(jobs.slice(i, i + 4).map(async ([lv, mode]) => { (got[lv] = got[lv] || {})[mode] = await play(lv, mode); }));
const version = browser.version(); await browser.close(); srv.close();

let failed = 0;
for (const lv of levels) for (const mode of ['plan', 'bot']) {
  const g = got[lv][mode], want = (golden.levels[lv] || {})[mode], line = g.error ? `error: ${g.error}` : `${g.phase} wave ${g.wave + 1} lamp ${g.lamp} t=${g.time}s kills ${g.kills} reactions ${g.reactions} #${g.hash}`, name = `level ${lv} ${mode.padEnd(4)}`;
  const lostPlan = mode === 'plan' && !g.error && g.phase !== 'won', same = !g.error && want && JSON.stringify(want) === JSON.stringify(g);
  if (lostPlan) console.log(`FAIL  ${name}: ${line}\n      the level's own plan does not win it: set well and left alone, it must`);
  if (update) { if (!lostPlan) console.log(`${name}: ${line}`); if (g.error || lostPlan) failed++; continue; }
  if (lostPlan) { failed++; continue; }
  if (same) console.log(`ok    ${name}: ${line}`); else { failed++; console.log(`FAIL  ${name}: ${line}`); if (want && !g.error) console.log(`      golden:  ${want.phase} wave ${want.wave + 1} lamp ${want.lamp} t=${want.time}s kills ${want.kills} reactions ${want.reactions} #${want.hash}`); else if (!want) console.log('      no golden value for this (run with --update)'); }
}
if (update) { if (failed) { console.error('not written: a level failed to play, or its plan did not win'); process.exit(1); } const all = opt('levels') ? { ...golden.levels, ...got } : got; writeFileSync(GOLDEN, JSON.stringify({ browser: version, secs, levels: all }, null, 1) + '\n'); console.log(`golden.json written (${levels.length} levels, Chromium ${version})`); }
else { if (golden.browser && golden.browser !== version) console.log(`note: golden.json was made with Chromium ${golden.browser}, this is ${version}`); if (golden.secs && golden.secs !== secs) console.log(`note: golden.json was made with --secs ${golden.secs}`); console.log(failed ? `${failed} of ${jobs.length} runs differ` : `all ${levels.length} levels match, and every plan wins`); process.exit(failed ? 1 : 0); }
})();
