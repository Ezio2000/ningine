// Asset test — opens the previewer (dist/preview) and shows every catalog entry once: an asset that throws while being built, drawn or played fails the run.
//   node tools/test/assets.cjs [outDir]      with outDir, a screenshot per category is saved there
const { chromium } = require('playwright'); const { createServer } = require('node:http'); const { readFileSync, existsSync, mkdirSync } = require('node:fs'); const { join } = require('node:path');
const root = process.env.DIST || join(__dirname, '../../dist'), out = process.argv[2];
if (!existsSync(join(root, 'preview/preview.js'))) { console.error('no previewer build: run node tools/build/build.mjs --preview first'); process.exit(2); }
const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u.endsWith('/') ? u + 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 1100, height: 720 }, deviceScaleFactor: 1 }), errs = []; let at = 'boot';
  pg.on('pageerror', (e) => errs.push(`${at}: ${e.message.slice(0, 300)}`)); pg.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('GPU stall')) errs.push(`${at}: ${m.text().slice(0, 300)}`); });
  await pg.goto(`http://localhost:${srv.address().port}/preview/`); await pg.waitForFunction('window.__p', null, { timeout: 60000 });
  const ids = await pg.evaluate('__p.CATALOG.map((e) => [e.id, e.category])'); if (out) mkdirSync(out, { recursive: true });
  const seen = new Set();
  for (const [id, cat] of ids) {
    at = id; const err = await pg.evaluate(`(async () => { try { await __p.show(__p.CATALOG.find((e) => e.id === ${JSON.stringify(id)})); __p.eng.stop(); for (let i = 0; i < 4; i++) __p.eng.step(1 / 30); return null; } catch (e) { return e.stack.slice(0, 400); } })()`);
    if (err) errs.push(`${id}: ${err}`);
    if (out && !seen.has(cat)) { seen.add(cat); await pg.evaluate('for (let i = 0; i < 20; i++) __p.eng.step(1 / 30)'); await pg.waitForTimeout(150); await pg.screenshot({ path: join(out, cat + '.png') }); }
  }
  await b.close(); srv.close();
  if (errs.length) { console.log(errs.join('\n')); console.log(`${errs.length} problems in ${ids.length} assets`); process.exit(1); }
  console.log(`all ${ids.length} assets built and shown without error`);
})();
