// Two builds against each other — opened side by side, a few frames of one, a few of the other, over and over, so that whatever else the machine is doing falls on both alike.
// (Numbers taken in two separate runs can differ by a third for no reason at all. The rasteriser is a software one here: what it shows is how much work a frame is, not how fast a phone draws it)
//   node tools/perf/compare.cjs <old dist> <new dist> [--levels 1,4,7] [--rounds 8]
// A level is played to the third wave by its plan and measured there: the whole frame, the main thread's share of it, what a level takes to build, draw calls and triangles.
const { chromium } = require('playwright'); const { createServer } = require('node:http'); const { readFileSync, existsSync } = require('node:fs'); const { join, resolve } = require('node:path');
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; }, dists = args.slice(0, 2).map((d) => resolve(d)), rounds = +opt('rounds', 8);
if (dists.length < 2 || !dists.every((d) => existsSync(join(d, 'game.js')))) { console.error('usage: node tools/perf/compare.cjs <old dist> <new dist> [--levels 1,4,7] [--rounds 8]'); process.exit(2); }
const serve = (dist) => createServer((q, r) => { const u = q.url.split('?')[0], p = join(dist, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], sum = (o) => ({ frame: med(o.map((x) => x[0])), script: med(o.map((x) => x[1])) }), pc = (a, b) => `${b <= a ? '−' : '+'}${Math.abs(100 * (b / a - 1)).toFixed(0)}%`;
/** in the page: put the level at a busy, repeatable moment; then `_frames(n)` → [whole frame, main thread] in ms, n times */
const setUp = `(() => { const a = __g, e = a.eng, d = a.game.def; e.stop(); e.autoQuality = false; if (e.jobs) e.jobs.run(1e9); const build = []; let g; for (let i = 0; i < 4; i++) { const t = performance.now(); g = a.openWorld(d, {}); g.cull(); build.push(performance.now() - t); }
  a.ui.bind(g); g.intro(true); solve(400, { stop: (g) => g.ended || (g.wave === 2 && g.phase === 'wave' && g.waveT >= 9) }); ff(0.4); if (e.jobs) e.jobs.run(1e9);
  const gl = e.renderer.getContext(), px = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); window._frames = (n) => { const o = []; for (let i = 0; i < n; i++) { wait(); const t = performance.now(); e.step(1 / 240); const s = performance.now(); wait(); o.push([performance.now() - t, s - t]); } return o; };
  _frames(4); return { build: build.sort((x, y) => x - y)[1], calls: e.stats.calls, tris: e.stats.tris, foes: g.enemies.length }; })()`;
(async () => {
  const S = dists.map(serve), b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  for (const lv of opt('levels', '1,4,7').split(',')) {
    const P = [], I = [], T = [[], []];
    for (const s of S) { const pg = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }); pg.on('pageerror', (e) => console.error(`level ${lv}:`, e.message)); await pg.goto(`http://localhost:${s.address().port}/?level=${lv}&fast`); await pg.waitForFunction('window.__g && __g.game && !__g.busy', null, { timeout: 120000 }); await pg.addScriptTag({ path: join(__dirname, '../debug/sim.js') }); I.push(await pg.evaluate(setUp)); P.push(pg); }
    for (let i = 0; i < rounds; i++) for (const k of i & 1 ? [1, 0] : [0, 1]) T[k].push(...(await P[k].evaluate('_frames(3)')).slice(1));
    const [x, y] = T.map(sum), [p, q] = I; console.log(`level ${lv}  frame ${x.frame.toFixed(0)} → ${y.frame.toFixed(0)} ms (${pc(x.frame, y.frame)})   script ${x.script.toFixed(1)} → ${y.script.toFixed(1)} ms   build ${p.build.toFixed(0)} → ${q.build.toFixed(0)} ms (${pc(p.build, q.build)})   calls ${p.calls} → ${q.calls}   triangles ${(p.tris / 1e3) | 0}k → ${(q.tris / 1e3) | 0}k   (${q.foes} foes)`);
    for (const pg of P) await pg.close();
  }
  await b.close(); S.forEach((s) => s.close());
})().catch((e) => { console.error(e.message); process.exit(1); });
