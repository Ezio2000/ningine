// scripted play and screenshots of the built game at phone size: node tools/test/shots.cjs steps.json [scale] [query]
// steps: [{eval, tap, tapAt, drag, dragAt, twist, down, move, up, seq, wait, out, clip}] — the debug helpers and perf probes are available to eval
const { chromium } = require('playwright'); const { createServer } = require('node:http'); const { readFileSync, existsSync } = require('node:fs'); const { join } = require('node:path');
const root = process.env.DIST || join(__dirname, '../../dist');
const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
(async () => {
  const steps = JSON.parse(readFileSync(process.argv[2], 'utf8')); const scale = +(process.argv[3] || 1); const query = process.argv[4] || '';
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: scale, hasTouch: true, isMobile: true });
  pg.on('console', (m) => { const t = m.text(); if (!t.includes('GPU stall') && !t.includes('WebGL: INVALID')) console.log('[' + m.type() + ']', t.slice(0, 700)); });
  pg.on('pageerror', (e) => console.log('[pageerror]', e.message.slice(0, 900)));
  await pg.goto(`http://localhost:${srv.address().port}/${query}`); await pg.waitForTimeout(+(process.env.BOOT || 2500));
  await pg.addScriptTag({ path: join(__dirname, '../debug/sim.js') }); await pg.addScriptTag({ path: join(__dirname, '../perf/probes.js') });
  for (const s of steps) {
    if (s.eval) { try { const r = await pg.evaluate(s.eval); if (r !== undefined && r !== null) console.log('eval:', JSON.stringify(r).slice(0, 1500)); } catch (e) { console.log('[evalerr]', e.message.slice(0, 500)); } }
    if (s.tapAt) { const xy = await pg.evaluate(s.tapAt); console.log('tapAt:', JSON.stringify(xy)); if (xy) await pg.touchscreen.tap(xy[0], xy[1]); }
    if (s.tap) await pg.touchscreen.tap(s.tap[0], s.tap[1]);
    if (s.dragAt) { const d = await pg.evaluate(s.dragAt); console.log('dragAt:', JSON.stringify(d)); if (d) s.drag = d; }
    if (s.twist) { // two-finger gesture: [cx, cy, r0, r1, a0, a1] (radius and angle, start → end)
      const [cx, cy, r0, r1, a0, a1] = s.twist, cdp = await pg.context().newCDPSession(pg), pts = (r, a) => [{ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, id: 0 }, { x: cx - Math.cos(a) * r, y: cy - Math.sin(a) * r, id: 1 }];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pts(r0, a0) });
      for (let i = 1; i <= 12; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pts(r0 + (r1 - r0) * i / 12, a0 + (a1 - a0) * i / 12) }); await pg.waitForTimeout(40); }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); }
    if (s.drag) { const [x0, y0, x1, y1] = s.drag; await pg.mouse.move(x0, y0); await pg.mouse.down(); for (let i = 1; i <= 8; i++) { await pg.mouse.move(x0 + (x1 - x0) * i / 8, y0 + (y1 - y0) * i / 8); await pg.waitForTimeout(40); } if (!s.hold) await pg.mouse.up(); }
    if (s.down) { await pg.mouse.move(s.down[0], s.down[1]); await pg.mouse.down(); }
    if (s.move) { const [x1, y1, n = 8] = s.move; const x0 = s.from ? s.from[0] : x1, y0 = s.from ? s.from[1] : y1; for (let i = 1; i <= n; i++) { await pg.mouse.move(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await pg.waitForTimeout(30); } }
    if (s.up) await pg.mouse.up();
    if (s.seq) { const q = s.seq; for (let i = 0; i < q.n; i++) { await pg.evaluate(`ff(${q.dt}); ${q.each || ''}`); await pg.screenshot({ path: `${q.prefix}_${String(i).padStart(2, '0')}.png`, clip: q.clip }); } }
    if (s.wait) await pg.waitForTimeout(s.wait);
    if (s.out) await pg.screenshot({ path: s.out, clip: s.clip });
  }
  await b.close(); srv.close();
})();
