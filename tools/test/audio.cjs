// Audio integration — decode the actual distribution under a nested URL, check the sprite, then exercise the game's mixer in Chromium.
//   node tools/test/audio.cjs     (after npm run build)
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { createServer } = require('node:http'), { readFileSync, existsSync } = require('node:fs'), { join } = require('node:path');
const root = process.env.DIST || join(__dirname, '../../dist'), requests = [], errors = [];
const srv = createServer((q, r) => {
  const path = q.url.split('?')[0], file = join(root, path.slice('/jiye/'.length) || 'index.html');
  if (!path.startsWith('/jiye/') || !existsSync(file)) { r.writeHead(404); r.end(); return; }
  if (file.endsWith('.mp3')) requests.push(path);
  r.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.mp3') ? 'audio/mpeg' : 'text/html' }); r.end(readFileSync(file));
});

(async () => {
  const { MUSIC, AMBIENCE, SFX } = await import('@ningine/assets');
  const clips = [...Object.values(MUSIC), ...Object.values(AMBIENCE)], browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] });
  try {
    srv.listen(0, '127.0.0.1'); await new Promise((resolve) => srv.once('listening', resolve));
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const url = 'http://127.0.0.1:' + srv.address().port + '/jiye/?fast', wait = (fn) => page.waitForFunction(fn, null, { timeout: 30000 });
    page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.text().includes('Audio unavailable')) errors.push(m.text()); });
    await page.goto(url); await wait(() => window.__g && !__g.busy && __g.attract && __g.audio.bank);
    await page.evaluate(() => { __g.eng.stop(); __g.eng.skipRender = true; });
    assert.equal(await page.evaluate(() => __g.audio.ctx), null);
    assert.deepEqual(requests, ['/jiye/audio/effects.mp3'], 'no score downloads before a gesture');
    await page.locator('.title .tbar .mb').last().tap();
    await wait(() => __g.audio.ctx?.state === 'running' && __g.audio.music.current && __g.audio.ambience.current);
    assert.equal(await page.evaluate(() => __g.audio.music.current.clip.src), MUSIC.lanterns.src);
    await page.evaluate(() => {
      const a = __g.audio, meter = a.ctx.createAnalyser(), data = new Float32Array(meter.fftSize);
      a.master.connect(meter);
      window.peak = () => { meter.getFloatTimeDomainData(data); let v = 0; for (const x of data) v = Math.max(v, Math.abs(x)); return v; };
    });
    await wait(() => peak() > 0.01);
    const toggle = (name) => page.getByRole('switch', { name }).tap();
    await toggle('音乐'); await wait(() => !__g.audio.music.current && __g.audio.ambience.current);
    await toggle('音效'); await wait(() => !__g.audio.ambience.current && peak() === 0);
    await page.evaluate(() => { __g.audio.play('win'); });
    assert.equal(await page.evaluate(() => __g.audio.voices.size), 0);
    await toggle('音效'); await toggle('音乐');
    const fxVolume = page.getByRole('slider', { name: '音效音量' });
    await fxVolume.fill('43'); await fxVolume.fill('0');
    assert.equal(await page.evaluate(() => __g.audio.sfxOff), true);
    await toggle('音效'); assert.equal(await fxVolume.inputValue(), '43', 'restore the last non-zero volume');
    await page.getByRole('slider', { name: '音乐音量' }).press('ArrowLeft');
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('jiye.opt')).musicVolume), 74);
    await page.evaluate(() => { __g.ui.settings(false); __g.startLevel(1); });
    await wait(() => !__g.busy && !__g.attract && __g.audio.music.current?.clip === __g.game.def.theme.music);
    const pans = await page.evaluate(() => {
      const { game, audio, rig } = __g, pose = rig.pose(), nodes = [], ctx = audio.ctx;
      const create = ctx.createStereoPanner;
      ctx.createStereoPanner = () => { const p = create.call(ctx); nodes.push(p); return p; };
      const stone = rig.target.clone(); stone.x += 10;
      rig.goalYaw = 0; rig.snap(); game.soundAt(stone, 'roll');
      rig.goalYaw = Math.PI; rig.snap(); game.soundAt(stone, 'thud');
      rig.pose(pose); delete ctx.createStereoPanner; audio.clearSfx();
      return nodes.map((p) => p.pan.value);
    });
    assert.ok(pans[0] > 0 && pans[1] < 0, 'the same stone changes sides when the camera turns');
    const build = await page.evaluateHandle(() => __g.audio.music.current.source.buffer);
    await page.evaluate(() => { __g.game.startWave(); });
    await wait(() => __g.audio.music.current?.clip === __g.game.def.theme.battle);
    assert.equal(await page.evaluate(() => {
      const g = __g.game, a = __g.audio, track = a.music.current.source;
      __g.toggleSpeed(); __g.pause(true); __g.setVolume('sfx', 60); __g.pause(false);
      return g.speed === 2 && track === a.music.current.source;
    }), true, 'audio options must preserve speed and playback');
    await page.evaluate(() => { const g = __g.game; g.queue.length = 0; g.updateWaves(0); });
    await wait(() => __g.audio.music.current?.clip === __g.game.def.theme.music);
    assert.ok(await page.evaluate((buffer) => __g.audio.music.current.source.buffer === buffer, build), 'resume the previous loop without decoding it again');
    await build.dispose();
    await page.evaluate(() => __g.quiet(true)); await wait(() => peak() === 0);
    await page.evaluate(() => __g.quiet(false)); await wait(() => peak() > 0.005);
    assert.ok(await page.evaluate(async () => {
      const a = __g.audio, t = __g.def(4).theme, original = a.load, current = a.music.current;
      let finish;
      a.load = () => new Promise((resolve) => { finish = resolve; });
      const loading = a.startMusic(t.music); a.startMusic(current.clip); finish(current.source.buffer); await loading; a.load = original;
      return a.music.current === current;
    }), 'a stale decode must not take over a newer request');
    const stress = await page.evaluate(() => {
      const a = __g.audio; a.clearSfx();
      for (const [key, s] of Object.entries(a.recipes)) if (!s.priority) a.play(key);
      const background = a.voices.size;
      for (const [key, s] of Object.entries(a.recipes)) if (s.priority && key !== 'win') a.play(key);
      a.play('win');
      const state = [background, a.voices.size, a.last.has('win')]; a.clearSfx(); return state;
    });
    assert.deepEqual(stress, [10, 16, true], 'a dense fight must leave room for the result cue');
    await page.evaluate(() => __g.audio.setHidden(true)); await wait(() => __g.audio.ctx.state === 'suspended');
    await page.evaluate(() => __g.audio.setHidden(false)); await wait(() => __g.audio.ctx.state === 'running');
    const bad = await page.evaluate(async (loops) => {
      const a = __g.audio, bad = [], data = a.bank.getChannelData(0), rate = a.bank.sampleRate;
      let end = 0;
      for (const [name, s] of Object.entries(a.recipes)) {
        const from = Math.round(s.start * rate / 1000), to = from + Math.round(s.duration * rate / 1000);
        if (from < end || to > data.length || !data.subarray(from, to).some((v) => Math.abs(v) > 0.05)) bad.push(name);
        end = to;
      }
      for (const { src } of loops) {
        const buffer = await a.load(src);
        if (!buffer || buffer.numberOfChannels !== 2 || buffer.duration < 10 || !buffer.getChannelData(0).some((v) => Math.abs(v) > 0.02)) bad.push(src);
      }
      return bad;
    }, clips);
    assert.deepEqual(bad, [], 'all recordings must decode, with non-overlapping audible slices');
    await page.evaluate(() => __g.startLevel(8)); await wait(() => !__g.busy && __g.levelId === 8);
    await page.evaluate(() => { const g = __g.game; g.waves.i = g.waveCount - 2; g.startWave(); });
    await wait(() => __g.audio.music.current?.clip.src === 'audio/warden.mp3');
    await page.evaluate(() => __g.game.finish(false));
    assert.ok(await page.evaluate(() => __g.audio.music.current === null && __g.audio.last.has('lose')), 'let the result cue play alone');
    await page.addInitScript(() => { window.AudioContext = window.webkitAudioContext = undefined; });
    await page.reload(); await wait(() => window.__g && !!__g.game && !__g.busy); await page.keyboard.press('Enter');
    assert.deepEqual(await page.evaluate(() => [__g.audio.ctx, __g.opt.musicVolume, __g.opt.sfxVolume]), [null, 74, 60]);
    assert.deepEqual(errors, []);
    console.log(`audio passed: ${clips.length} stereo loops, ${Object.keys(SFX).length} cues, gestures, levels, transitions, silence and fallback`);
  } finally { await browser.close(); srv.close(); }
})().catch((err) => { console.error(err); process.exitCode = 1; });
