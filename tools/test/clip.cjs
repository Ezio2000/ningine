// Clipping test — nothing stands inside anything else (tools/debug/clip.js says how that is found out). In the built game, headless:
//   the stage     every level as it opens: no two things that were set down or scattered share room, no grass comes up through a floor, a step, a deck, no bridge runs through the edge of a bank
//   the crowd     the level's own plan is played, and once a second the creatures are looked at as they are drawn: on average hardly any reach deep into one another, those that fly hardly ever lie over one another, and
//                 none of them flies through a gate, a tree or the edge of a cliff
//   gives way     a bush lies down under whoever walks through it and is not there under a block, and turf not under a timber or a core; each comes up again when that is gone — with the camera standing still
//   only drawn    the same battle with nobody making room for anybody (the framework's ElbowRoom switched off) comes to the same fingerprint: where creatures are shown is nothing the battle knows of
//   node tools/test/clip.cjs [--levels 1,4,7] [--secs 420: how long a battle is watched] [--dist path] [--all: list every pair, however small]
const { chromium } = require('playwright');
const { createServer } = require('node:http');
const { readFileSync, existsSync } = require('node:fs');
const { join, resolve } = require('node:path');

const here = __dirname, args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const root = resolve(opt('dist', join(here, '../../dist'))), secs = +opt('secs', 420), all = args.includes('--all');
if (!existsSync(join(root, 'game.js'))) { console.error(`no build at ${root}: run node tools/build/build.mjs first`); process.exit(2); }
/** what is let pass: two crowns that brush (m³), a blade or two at the edge of something, pairs of bodies deep in one another per creature on foot, pairs of flyers over one another per flyer, flyers in something per flyer */
const MOST = { m3: 0.05, blades: 3, deep: 0.3, stack: 0.1, wings: 0.02 };

(async () => {
const srv = createServer((q, r) => { const u = q.url.split('?')[0], p = join(root, u === '/' ? 'index.html' : u); if (!existsSync(p)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'text/html' }); r.end(readFileSync(p)); }).listen(0);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), url = `http://localhost:${srv.address().port}/`;
let failed = 0; const say = (ok, name, more = '') => { if (!ok) failed++; console.log(`${ok ? 'ok   ' : 'FAIL '} ${name}${more ? ': ' + more : ''}`); };
/** a page with that level, every clock at zero, and the helpers in it */
const open = async (level) => {
  const pg = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 0.25 }); pg.errs = []; pg.on('pageerror', (e) => pg.errs.push(e.message.slice(0, 300)));
  await pg.goto(`${url}?level=${level}&fast`); await pg.waitForFunction('window.__g && __g.game && !__g.busy && !__g.attract', null, { timeout: 60000 }); for (const f of ['sim.js', 'clip.js']) await pg.addScriptTag({ path: join(here, '../debug', f) });
  await pg.evaluate(`(() => { const a = __g; a.eng.stop(); const g = a.openWorld(a.game.def, {}); a.ui.bind(g); g.intro(true); a.eng.step(1 / 60); })()`); return pg;
};
const levels = opt('levels') ? opt('levels').split(',').map(Number) : await (async () => { const pg = await browser.newPage(); await pg.goto(url); await pg.waitForFunction('window.__g && __g.levels', null, { timeout: 60000 }); const ids = await pg.evaluate('__g.levels.map((l) => l.id)'); await pg.close(); return ids; })();

const jobs = levels.map((lv) => async () => {
  const pg = await open(lv), s = await pg.evaluate(`clips({ least: ${all ? 0.002 : 0.01} })`), bad = s.pairs.filter((p) => p.m3 > MOST.m3), turf = s.turf.filter((t) => t.blades > MOST.blades);
  say(!bad.length && !turf.length && !s.sunk.length, `level ${lv} stage`, `${s.things} things` + (all ? s.pairs : bad).map((p) => `\n        ${p.a} and ${p.b} share ${p.m3.toFixed(3)} m³, ${p.deep.toFixed(2)} m deep`).join('') + turf.map((t) => `\n        ${t.blades} blades come up through ${t.thing}`).join('') + s.sunk.map((b) => `\n        the bridge at ${b.bridge} is under the ground for ${b.metres.toFixed(1)} m, by up to ${b.deep.toFixed(2)}`).join(''));
  const r = await pg.evaluate(`(() => { const S = { looks: 0, foot: 0, pairs: 0, deep: 0, wings: 0, stack: 0, through: {} }; const R = solve(${secs}, { each: () => { const j = jostle(); S.looks++; S.foot += j.foot; S.pairs += j.pairs; S.deep += j.deep; S.wings += j.wings; S.stack += j.stack; for (const [who, what] of j.through) S.through[who + ' in ' + what] = (S.through[who + ' in ' + what] || 0) + 1; } }); return { ...S, err: R.err, phase: R.phase }; })()`);
  const deep = r.deep / Math.max(1, r.foot), stack = r.stack / Math.max(1, r.wings), caught = Object.values(r.through).reduce((a, b) => a + b, 0); await pg.close();
  say(!r.err && !pg.errs.length && deep <= MOST.deep && r.stack <= Math.max(1, r.wings * MOST.stack) && caught <= Math.max(1, r.wings * MOST.wings), `level ${lv} crowd`, r.err || pg.errs[0] || `${(r.foot / r.looks).toFixed(1)} on foot at a time, ${(r.pairs / Math.max(1, r.foot)).toFixed(2)} overlaps each, ${deep.toFixed(2)} of them deep${r.wings ? `; ${stack.toFixed(2)} lie over another in the air, ${caught} of ${r.wings} wings in something` : ''}${caught ? ' ' + JSON.stringify(r.through) : ''}`);
});
jobs.push(async () => {
  const pg = await open(1), r = await pg.evaluate(`(() => {
    const g = __g.game, st = g.stage, e = __g.eng, run = (n, each) => { e.skipRender = true; for (let i = 0; i < n; i++) { if (each) each(); e.step(1 / 30); } g.cull(); }, b = st.brush.slice().sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z))[0], M = b.at[b.at.length - 1].mesh; g.mana += 999; cam(b.x, b.z, 40, 52); run(5);
    const tall = () => { const j = Array.from(M.userData.inst.shown.slice(0, M.count)).indexOf(b.at[0].i); return j < 0 ? 0 : Math.hypot(...M.instanceMatrix.array.slice(j * 16 + 4, j * 16 + 7)); }, full = tall(), out = {};
    const who = g.spawnEnemy({ t: 'nib', sp: 0 }) || g.enemies.at(-1); run(30, () => { who.pos.x = b.x; who.pos.z = b.z; who.stunT = 1; }); out.walked = tall() / full; who.remove(); g.enemies.length = 0; run(100); out.after = tall() / full;
    const stand = (kind, x, z) => { const id = put(kind, x, z); run(90); return () => { g.pieceById(id).destroy(false); run(100); }; }; const off = stand('block', b.x, b.z); out.under = tall() / full; off(); out.free = tall() / full;
    const blades = (x, z, r) => { let n = 0; for (const c of st.grassMeshes) { const a = c.geometry.attributes.aOffset.array; for (let i = 0; i < c.userData.count; i++) if (a[i * 4 + 3] > 0 && Math.abs(a[i * 4] - x) < r && Math.abs(a[i * 4 + 2] - z) < r) n++; } return n; };
    for (const k of ['plank', 'seat', 'block']) { const was = blades(0, 15, 0.45), up = stand(k, 0, 15), now = blades(0, 15, 0.45); up(); out[k] = [was, now, blades(0, 15, 0.45)]; } return out; })()`); await pg.close();
  const turf = ['plank', 'seat', 'block'].every((k) => r[k][0] > 0 && r[k][1] === 0 && r[k][2] === r[k][0]);
  say(!pg.errs.length && r.walked < 0.4 && r.under < 0.05 && r.after > 0.9 && r.free > 0.9 && turf, 'gives way', pg.errs[0] || `a bush stands ${r.walked.toFixed(2)} of its height under a creature, ${r.under.toFixed(2)} under a block, ${Math.min(r.after, r.free).toFixed(2)} after; blades where a timber, a seat, a block is set down and taken away: ${JSON.stringify([r.plank, r.seat, r.block])}`);
});
jobs.push(async () => {
  const lv = levels.includes(2) ? 2 : levels[0], hash = async (off) => { const pg = await open(lv), h = await pg.evaluate(`(() => { if (${off}) { const g = __g.game; g.elbow.settle = () => {}; } solve(150, {}); return __g.stateHash(); })()`); await pg.close(); return h; };
  const [a, b] = [await hash(false), await hash(true)]; say(a === b, `level ${lv} only drawn`, `#${a} with room made, #${b} without`);
});
await Promise.all(Array.from({ length: 4 }, async () => { for (let j = jobs.shift(); j; j = jobs.shift()) await j(); }));
await browser.close(); srv.close(); console.log(failed ? `${failed} failed` : 'nothing stands inside anything else'); process.exit(failed ? 1 : 0);
})();
