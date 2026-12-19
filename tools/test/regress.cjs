// Regression test — the battle must not change unless it is meant to.
// For every level a bot plays the built game to the end (no rendering, fixed steps), and the battle's outcome and state fingerprint are compared with
// the values kept in golden.json. A refactor leaves them bit for bit the same; a change to rules or numbers shows up as a difference, level by level.
//   node tools/test/regress.cjs                 compare dist/ with golden.json (exit 1 on any difference)
//   node tools/test/regress.cjs --update        play and rewrite golden.json (after a deliberate change)
//   --levels 1,4,7    only these        --secs 400    how long the bot may play        --dist path    another build
// Fingerprints hang on exact floating-point bits, so golden.json belongs to one browser build (its `browser` field): on another, --update first.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, writeFileSync, existsSync } = require('node:fs');
const { join, resolve } = require('node:path');
const { availableParallelism } = require('node:os');

const here = __dirname, args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = resolve(opt('dist', join(here, '../../dist'))), GOLDEN = join(here, 'golden.json'), update = args.includes('--update'), secs = +opt('secs', 400);
if (!existsSync(join(root, 'game.js'))) { console.error(`no build at ${root}: run node tools/build/build.mjs first`); process.exit(2); }
const golden = existsSync(GOLDEN) ? JSON.parse(readFileSync(GOLDEN, 'utf8')) : { levels: {} };

(async () => {
const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const url = `http://localhost:${srv.address().port}/`;
const workers = Math.min(6, availableParallelism());
const ready = { timeout: 180000 };

async function play(level) {
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), errs = [];
  pg.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
  // Stop the real-time loop before the first draw. Otherwise loading several
  // levels at once can stall on software rendering before autoplay even starts.
  await pg.addInitScript(() => {
    requestAnimationFrame(function stopLoop() {
      if (window.__g) window.__g.eng.stop();
      else requestAnimationFrame(stopLoop);
    });
  });
  try {
    await pg.goto(`${url}?level=${level}&fast`); await pg.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, ready);
    await pg.addScriptTag({ path: join(here, '../debug/sim.js') });
    // a fresh world with every clock at zero, so the run does not depend on how long the page took to load
    await pg.evaluate(`(() => { const a = __g; a.eng.stop(); const g = a.openWorld(a.game.def, {}); a.ui.bind(g); g.intro(true); })()`);
    const r = await pg.evaluate(`autoplay(${secs})`), hash = await pg.evaluate('__g.stateHash()');
    return { phase: r.phase, wave: r.wave, lamp: r.lamp, time: r.time, kills: r.kills, reactions: r.react, hash, ...(r.err || errs.length ? { error: r.err || errs.join(' | ') } : {}) };
  } catch (e) { return { error: (errs.join(' | ') || e.message).slice(0, 400) }; } finally { await pg.close(); }
}

const count = await (async () => { const pg = await browser.newPage(); await pg.goto(url); await pg.waitForFunction('window.__g && __g.levels', null, ready); const ids = await pg.evaluate('__g.levels.map((l) => l.id)'); await pg.close(); return ids; })();
const levels = opt('levels') ? opt('levels').split(',').map(Number) : count, got = {};
for (let i = 0; i < levels.length; i += workers) await Promise.all(levels.slice(i, i + workers).map(async (lv) => { got[lv] = await play(lv); }));
const version = browser.version(); await browser.close(); srv.close();

let failed = 0;
for (const lv of levels) {
  const g = got[lv], want = golden.levels[lv], line = g.error ? `error: ${g.error}` : `${g.phase} wave ${g.wave + 1} lamp ${g.lamp} t=${g.time}s kills ${g.kills} reactions ${g.reactions} #${g.hash}`;
  const same = !g.error && want && JSON.stringify(want) === JSON.stringify(g);
  if (update) { console.log(`level ${lv}: ${line}`); if (g.error) failed++; continue; }
  if (same) console.log(`ok    level ${lv}: ${line}`); else { failed++; console.log(`FAIL  level ${lv}: ${line}`); if (want && !g.error) console.log(`      golden:  ${want.phase} wave ${want.wave + 1} lamp ${want.lamp} t=${want.time}s kills ${want.kills} reactions ${want.reactions} #${want.hash}`); else if (!want) console.log('      no golden value for this level (run with --update)'); }
}
if (update) { if (failed) { console.error('not written: a level failed to play'); process.exit(1); } writeFileSync(GOLDEN, JSON.stringify({ browser: version, secs, levels: { ...golden.levels, ...got } }, null, 1) + '\n'); console.log(`golden.json written (${levels.length} levels, Chromium ${version})`); }
else { if (golden.browser && golden.browser !== version) console.log(`note: golden.json was made with Chromium ${golden.browser}, this is ${version}`); if (golden.secs && golden.secs !== secs) console.log(`note: golden.json was made with --secs ${golden.secs}`); console.log(failed ? `${failed} of ${levels.length} levels differ` : `all ${levels.length} levels match`); process.exit(failed ? 1 : 0); }
})();
