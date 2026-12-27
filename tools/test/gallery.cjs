// Reproducible, HUD-free first-wave views of Jiye: node tools/test/gallery.cjs [directory] [scale]
// Reuse a single WebGL context: missing uniforms, stale materials or a leaking theme will show on the next stage.
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, mkdirSync, statSync } = require('node:fs');
const { join, resolve, sep } = require('node:path');
const root = resolve(process.env.DIST || 'dist'), out = process.argv[2] || '.shots/gallery', scale = Number(process.argv[3] || 1.5);
const seconds = [5, 10, 10, 10, 16, 16, 16, 10];
const server = createServer((req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname, file = join(root, name === '/' ? 'index.html' : name);
  if (!file.startsWith(root + sep) || !statSync(file, { throwIfNoEntry: false })?.isFile()) { res.writeHead(404); res.end(); return; }
  res.setHeader('Content-Type', file.endsWith('.js') ? 'text/javascript' : file.endsWith('.mp3') ? 'audio/mpeg' : 'text/html');
  res.end(readFileSync(file));
});

async function gallery() {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: scale, isMobile: true, hasTouch: true });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('GPU stall')) errors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/?level=1&fast`);
    await page.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, { timeout: 120000 });
    await page.addScriptTag({ path: join(__dirname, '../debug/sim.js') });
    await page.addStyleTag({ content: '#ui, #boot { display: none !important }' });
    for (const [i, sec] of seconds.entries()) {
      const level = i + 1;
      const info = await page.evaluate(({ level, sec }) => {
        const app = window.__g, engine = app.eng; engine.stop(); engine.autoQuality = false;
        const game = app.openWorld(app.levels.find((l) => l.id === level), {}); app.ui.bind(game); game.intro(true);
        // solve checks the stop condition on whole seconds. Allow for floating point drift on the final step.
        const r = window.solve(60, { stop: (g) => g.phase === 'wave' && g.waveT >= sec - 0.001 });
        if (r.err || r.wave !== 0 || r.phase !== 'wave' || engine.renderer.getContext().isContextLost()) throw Error(r.err || 'Could not capture wave 1');
        return { level, seconds: game.waveT.toFixed(2), state: app.stateHash(), calls: engine.stats.calls, triangles: engine.stats.tris };
      }, { level, sec });
      await page.screenshot({ path: join(out, String(level).padStart(2, '0') + '.png'), timeout: 60000 });
      if (errors.length) throw Error(errors.join('\n'));
      console.log(JSON.stringify(info));
    }
  } finally { await browser.close(); }
}
server.listen(0, '127.0.0.1', () => gallery().catch((err) => { console.error(err); process.exitCode = 1; }).finally(() => server.close()));
