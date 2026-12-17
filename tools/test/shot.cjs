// one screenshot of the built game: node tools/test/shot.cjs out.png [evalJS] [waitMs] [scale]
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const root = process.env.DIST || join(__dirname, '../../dist');
const srv = createServer((q, r) => { const p = join(root, q.url.split('?')[0] === '/' ? 'index.html' : q.url.split('?')[0]); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
const port = srv.address().port;
const [out = 'out.png', ev = '', wait = '2500', scale = '1'] = process.argv.slice(2);
(async()=>{
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +scale, hasTouch: true, isMobile: true });
pg.on('console', (m) => { const t = m.text(); if (!t.includes('GPU stall')) console.log('[' + m.type() + ']', t.slice(0, 600)); });
pg.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 800)));
await pg.goto(`http://localhost:${port}/`);
await pg.waitForTimeout(+wait);
if (ev) { const r = await pg.evaluate(ev); if (r !== undefined) console.log('eval:', JSON.stringify(r)); await pg.waitForTimeout(600); }
await pg.screenshot({ path: out });
await b.close(); srv.close();

})();
