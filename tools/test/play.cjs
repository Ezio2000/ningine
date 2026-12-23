// Play — try a level without a hand on it: the level's own plan (`def.plan`: pieces set before each wave, nothing touched while it is on) or the naive bot,
// with a line for each wave. For tuning levels and numbers; regress.cjs is what holds the result to account.
//   node tools/test/play.cjs --levels 1,2 [--mode plan|bot] [--secs 500] [--tune "orb.cost=20;enemies.nib.hp=80"] [--shots dir [--at 2,14]: pictures of each wave, so many seconds in (the log is then only of the last stretch)]
//   [--pre "js run in the page before the battle"] [--eval "js run after it": their values are printed]
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, existsSync, mkdirSync } = require('node:fs');
const { join, resolve } = require('node:path');
const here = __dirname, args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = resolve(opt('dist', join(here, '../../dist'))), secs = +opt('secs', 500), mode = opt('mode', 'plan'), tune = opt('tune', ''), shots = opt('shots'), ev = opt('eval'), pre = opt('pre');
if (!existsSync(join(root, 'game.js'))) { console.error(`no build at ${root}: run node tools/build/build.mjs first`); process.exit(2); }
(async () => {
  const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), url = `http://localhost:${srv.address().port}/`;
  const ids = await (async () => { const pg = await browser.newPage(); await pg.goto(url); await pg.waitForFunction('window.__g && __g.levels', null, { timeout: 60000 }); const v = await pg.evaluate('__g.levels.map((l) => l.id)'); await pg.close(); return v; })();
  const levels = opt('levels') ? opt('levels').split(',').map(Number) : ids, out = {};
  if (shots) mkdirSync(shots, { recursive: true });
  const play = async (lv) => {
    const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), errs = []; pg.on('pageerror', (e) => errs.push(e.message.slice(0, 300)));
    try {
      await pg.goto(`${url}?level=${lv}&fast${tune ? '&tune=' + encodeURIComponent(tune) : ''}`); await pg.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, { timeout: 60000 });
      await pg.addScriptTag({ path: join(here, '../debug/sim.js') });
      await pg.evaluate(`(() => { const a = __g; a.eng.stop(); const g = a.openWorld(a.game.def, {}); a.ui.bind(g); g.intro(true); })()`);
      let r; if (pre) console.log('   pre:', JSON.stringify(await pg.evaluate(pre)));
      if (shots) {   // wave by wave, with a look as each is called and again a while into it
        const at = (opt('at', '2,14')).split(',').map(Number);
        for (let w = 0; w < 12; w++) { let over = false; for (const T of at) { r = await pg.evaluate(`solve(${secs}, { log: true, stop: (g) => g.ended || g.wave > ${w} || (g.wave === ${w} && g.phase === 'wave' && g.waveT >= ${T}) })`); if (r.phase !== 'wave' || r.wave !== w) { over = r.phase === 'won' || r.phase === 'lost'; break; } await pg.screenshot({ path: join(shots, `l${lv}-w${w + 1}-${T}s.png`) }); } if (over || r.phase === 'won' || r.phase === 'lost') break; }
        r = await pg.evaluate(`solve(${secs}, { log: true })`);
      } else r = await pg.evaluate(mode === 'bot' ? `autoplay(${secs}, { log: true })` : `solve(${secs}, { log: true })`);
      if (shots) await pg.screenshot({ path: join(shots, `l${lv}-end.png`) });
      const extra = ev ? await pg.evaluate(ev) : undefined;
      return { ...r, hash: await pg.evaluate('__g.stateHash()'), ...(errs.length ? { err: (r.err || '') + errs.join(' | ') } : {}), extra };
    } catch (e) { return { err: (errs.join(' | ') || e.message).slice(0, 600) }; } finally { await pg.close(); }
  };
  for (let i = 0; i < levels.length; i += 4) await Promise.all(levels.slice(i, i + 4).map(async (lv) => { out[lv] = await play(lv); }));
  await browser.close(); srv.close();
  for (const lv of levels) {
    const r = out[lv]; if (r.err && !r.phase) { console.log(`level ${lv}: error: ${r.err}`); continue; }
    console.log(`level ${lv} [${mode}]: ${r.phase} wave ${r.wave + 1} lamp ${r.lamp} t=${r.time}s kills ${r.kills} (swept ${r.swept}, fell ${r.fell}) reactions ${r.react} mana left ${r.mana ?? '-'} #${r.hash}${r.err ? '\n  ERROR ' + r.err : ''}${r.skipped && r.skipped.length ? '\n  no mana for: ' + r.skipped.join(' | ') : ''}`);
    for (const w of r.log || []) console.log(`   wave ${w.wave}: called t=${w.t}s mana ${w.mana} pieces ${w.pieces} lamp ${w.lamp}${w.lampEnd !== undefined ? ' → ' + w.lampEnd + `, ${w.kills} kills (swept ${w.swept}, fell ${w.fell}) in ${w.secs}s` : ''}`);
    if (r.extra !== undefined) console.log('   eval:', JSON.stringify(r.extra));
  }
})();
