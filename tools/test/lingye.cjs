// Tests of 《灵野》 — what the game promises and could lose without anybody noticing: that nothing in it asks whose anybody is, and that a battle is the same battle every time.
//   node tools/build/build.mjs lingye && node tools/test/lingye.cjs
const assert = require('node:assert/strict'), { readFileSync, existsSync } = require('node:fs'), { join, extname } = require('node:path'), { createServer } = require('node:http'), { chromium } = require('playwright');
const SRC = join(__dirname, '../../games/lingye/src'), DIST = process.env.DIST || join(__dirname, '../../dist'), code = (f) => readFileSync(join(SRC, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1'); let n = 0;
const test = async (name, fn) => { try { await fn(); n++; console.log('ok   ', name); } catch (e) { console.log('FAIL ', name, '\n     ', e.message); process.exitCode = 1; } };
(async () => {
  await test('a side is whom one walks towards, whom one means, and who has won — and nothing else in the battle reads it', () => {
    for (const f of ['habits.js', 'rows.js', 'things.js', 'weather.js', 'matter.js', 'bestiary.js']) assert.ok(!/\.side\b/.test(code(f)), `${f} asks whose somebody is`);
    const own = code('creature.js').match(/.{0,12}\.side\b/g) || []; assert.ok(own.every((s) => /ways\[this\.side$/.test(s)), `creature.js: only the way it finds may depend on its side (${own})`);
    for (const line of code('battle.js').split('\n')) if (/\.side\b/.test(line)) assert.match(line, /^\s*(foes|standing|left|find)\(/, `battle.js: ${line.trim().slice(0, 90)}`);
    const H = code('habits.js'); let at = -1; while ((at = H.indexOf('.foes(', at + 1)) >= 0) { const from = Math.max(H.lastIndexOf('\n    aim(', at), H.lastIndexOf(' aim(', at)), other = Math.max(...['do(', 'during(', 'before(', 'burst('].map((w) => H.lastIndexOf('\n    ' + w, at))); assert.ok(from > other, 'habits.js: the others are only asked for where a habit takes aim'); }
  });
  if (!existsSync(join(DIST, 'game.js'))) { console.error('no build of the game: run node tools/build/build.mjs lingye first'); process.exit(2); }
  const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }, srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(DIST, u.endsWith('/') ? u + 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': TYPE[extname(p)] || 'application/octet-stream' }); r.end(readFileSync(p)); }).listen(0);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), pg = await b.newPage({ viewport: { width: 320, height: 200 } }), errs = []; pg.on('pageerror', (e) => errs.push(e.message)); await pg.goto(`http://localhost:${srv.address().port}/?lab`); await pg.waitForFunction('window.__g', null, { timeout: 60000 });
  await pg.evaluate(async () => { const g = window.__g, L = g.lab; g.eng.stop(); await L.loadThings(); window.land = async (key) => { await L.loadLand(key); const def = L.makeLand(key, 5); return [def, new L.N.Stage(g, def, { groundTexture: () => ({ image: { width: 1, height: 1 }, userData: {} }) })]; }; window.herd = (list, x) => list.map((kind, i) => ({ id: kind + i + x, kind, tier: 1, x: x + (i % 2) * 1.6, z: -3 + i * 2 })); });
  for (const key of ['fengqi', 'tianque']) await test(`the same land, herds and seed are the same battle (${key})`, async () => {
    const [a, c, other] = await pg.evaluate(async (key) => { const L = window.__g.lab, [def, stage] = await window.land(key), run = (seed) => { const B = new L.Battle({ stage, def, seed, herds: [window.herd(['liaowei', 'paoni', 'leimian', 'zhiyuan'], -5), window.herd(['wuhe', 'sunxiong', 'gutun', 'xueshe'], 4)], things: [{ kind: 'boulder', x: -1, z: 2 }] }), out = []; for (let i = 0; i < 60 * 14; i++) { B.step(); if (i % 210 === 209) out.push(B.hash()); } B.dispose(); return out; }, r = [run(9), run(9), run(10)]; stage.dispose(); return r; }, key);
    assert.deepEqual(a, c, 'run twice, it is the same all the way'); assert.notDeepEqual(a, other, 'another seed is another battle');
  });
  await test('a deed takes whoever is there: the one beside it, of its own herd, burns as well', async () => {
    const [mate, foe] = await pg.evaluate(async () => { const L = window.__g.lab, [def, stage] = await window.land('fengqi'), B = new L.Battle({ stage, def, seed: 3, herds: [[{ id: 'a', kind: 'liaowei', tier: 1, x: -6, z: 0 }, { id: 'b', kind: 'pugui', tier: 1, x: -4.3, z: 0.4 }], [{ id: 'c', kind: 'pugui', tier: 1, x: -2.6, z: -0.4 }]] }); for (let i = 0; i < 60 * 3; i++) B.step(); const o = B.beasts.map((q) => q.maxHp - q.hp); B.dispose(); stage.dispose(); return [o[1], o[2]]; });
    assert.ok(mate > 5 && foe > 5, `both are hurt (${mate.toFixed(1)}, ${foe.toFixed(1)})`);
  });
  await test('nothing went wrong on the page', () => assert.deepEqual(errs, [])); await b.close(); srv.close(); console.log(process.exitCode ? 'lingye: failed' : `lingye: all ${n} tests passed`);
})();
