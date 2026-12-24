// 霁野 — application shell: boots ningine, owns the persistent render services, runs the title → level → result flow.
import * as N from 'ningine';
import { iconAtlas, defineSfx, prepareCreatures, MUSIC } from '@ningine/assets';
import { Game } from './game.js';
import { ETYPES } from './enemies.js';
import { UI } from './ui.js';
import { Review } from './review.js';
import { record, playback, fingerprint } from './replay.js';
import * as EVOLUTION from './evolution.js';
import * as GAMEPLAY from '@ningine/gameplay';
const { BASE_HAND, EL_NAME, ORB, orbOf } = EVOLUTION;
import { LEVELS, HIDDEN } from './levels/index.js';
import * as MECH from './levels/mech.js';
import * as REGION from './levels/region.js';
import { Thumbs } from './thumbs.js';
import { BALANCE, TUNED, tune } from './balance.js';

/** the two elements whose meeting is each reaction (for the first-time toast) */
const RX_OF = { vaporize: ['fire', 'water'], melt: ['fire', 'ice'], overload: ['fire', 'volt'], superconduct: ['ice', 'volt'], charged: ['water', 'volt'], frozen: ['water', 'ice'], burning: ['fire', 'flora'], bloom: ['water', 'flora'], quicken: ['volt', 'flora'] };
const VOLUMES = { sfxVolume: 85, musicVolume: 75 };
const store = { get(k, d) { try { const v = localStorage.getItem('jiye.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('jiye.' + k, JSON.stringify(v)); } catch (e) {} } };

class App {
  constructor() {
    const canvas = document.getElementById('gl'), q = new URLSearchParams(location.search);
    const eng = (this.eng = new N.Engine({ canvas, maxPixelRatio: 2, screenDepth: false })); this.atm = new N.Atmosphere(); this.atm.attach(eng); this.atm.uniforms.uCloudTex.value = N.sharedNoise();
    this.post = eng.post = new N.PostFX(eng.renderer, {}); eng.resize();
    this.particles = new N.Particles(this.atm, N.sharedAtlas()); this.iconSprites = new N.Particles(this.atm, iconAtlas(), { maxAdd: 16, maxAlpha: 420, texMix: 1, order: 9 }); this.markers = new N.Particles(this.atm, N.sharedAtlas(), { maxAdd: 16, maxAlpha: 1600, order: 8 });   // health and element marks, drawn over every effect
    this.ribbons = new N.Ribbons();
    eng.scene.add(this.particles.group, this.iconSprites.group, this.markers.group, this.ribbons.mesh);
    this.audio = new N.Audio(); defineSfx(this.audio);
    this.rig = new N.TopDownRig(eng.camera, { dist: 78, pitch: 52, fov: 34, minDist: 40, maxDist: 104 });
    this.progress = store.get('stars', {}); this.seen = store.get('seen', {}); this.game = null; this.attract = false; this.busy = false; this.levelId = 0;
    this.levels = LEVELS; this.thumbs = new Thumbs(this); this.opt = Object.assign({ sfx: true, music: true, ...VOLUMES, shake: true, quality: 'auto', speed: false }, store.get('opt', {}));
    for (const [key, fallback] of Object.entries(VOLUMES)) if (!(this.opt[key] > 0 && this.opt[key] <= 100)) this.opt[key] = fallback;
    this.replay = null; this.fought = null;   // the battle just finished: {win, stars, …, rec}, until the player moves on
    this.ui = new UI(this); this.review = new Review(this); this.applyOptions(); this.audio.prepare();
    // start from the level this device settled on last time instead of rediscovering it
    if (this.opt.quality === 'auto') { const q0 = store.get('q', 1); if (q0 >= 0.5 && q0 < 1) { eng.quality = q0; eng.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, eng.maxPixelRatio) * q0)); } }
    const inp = (this.input = new N.Input(canvas));
    inp.on('down', (p) => { if (this.playing) this.game.pointerDown(p); });
    inp.on('move', (p, dx, dy, h) => { if (this.playing) this.game.pointerMove(p, dx, dy, h); });
    inp.on('up', (p) => { if (this.playing) this.game.pointerUp(p); });
    inp.on('tap', (p) => { if (this.review.reveal()) return; if (this.playing) { this.game.tap(p); this.ui.refreshCards(); } });
    inp.on('pinch', (f, dx, dy, h, da) => { if (this.playing) this.game.pinch(f, dx, dy, h, da); });
    inp.on('pinchstart', () => { if (this.game) this.game.twist = 0; });
    addEventListener('keydown', (e) => { if (!this.playing || e.repeat) return; if (e.key === 'q' || e.key === 'Q') this.rig.rotate(-Math.PI / 4); else if (e.key === 'e' || e.key === 'E') this.rig.rotate(Math.PI / 4); });
    eng.add({
      fixedUpdate: (h) => { if (this.game) this.game.fixedUpdate(h); },
      update: (dt, e, rdt) => { if (this.game) this.game.update(dt, e, rdt); if (this.attract) { this.rig.goalYaw = this.game.camHome.yaw + Math.sin(e.realTime * 0.09) * 0.5; } },
      lateUpdate: (dt, e, rdt) => { this.ui.update(rdt); this.review.update(); this.rig.update(rdt); if (this.game) this.game.cull(); this.atm.update(e.time, this.rig.target, e.camera, e.height); this.particles.update(dt); this.iconSprites.update(dt); this.markers.update(dt); this.ribbons.update(dt, e.camera.position); },
    });
    // Capture also sees menu taps that stop propagation. Touch devices may only grant playback on release.
    const unlock = () => { if (this.audio.ctx?.state === 'running') return; this.audio.unlock(); this.syncAudio(); };
    for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) document.addEventListener(ev, unlock, { capture: true, passive: true });
    eng.events.on('quality', (q) => { if (this.game) this.game.stage.setQuality(q); store.set('q', q); });
    document.addEventListener('visibilitychange', () => { this.audio.setHidden(document.hidden); if (!document.hidden || !this.playing) return; if (this.replay) this.replay.play(false); else if (!this.game.ended) this.pause(true); });
    window.__g = this; this.q = q; this.evolution = EVOLUTION; this.gameplay = GAMEPLAY; this.balance = BALANCE; this.tuned = TUNED; window.tune = tune; this.mech = { ...MECH, ...REGION };   // (mech: what a level can set down, so that a test can set it down anywhere)   // for tools/test and the console
    eng.start();
    const lv = q.has('level') ? +q.get('level') : null;
    setTimeout(() => { if (lv !== null) this.load(lv, false); else this.home(true); }, 30);
  }
  get playing() { return this.game && !this.attract && !this.eng.paused; }
  /** the battle's state fingerprint right now (for tools/test) */
  stateHash() { return this.game ? fingerprint(this.game) : 0; }
  def(id) { return LEVELS.find((l) => l.id === id) || HIDDEN.find((l) => l.id === id) || LEVELS[0]; }
  applyTheme(th) { const p = th.post || {}; this.post.params.set(p.bloom ?? 0.7, p.saturation ?? 1.12, p.contrast ?? 1.06, p.vignette ?? 0.3); this.post.mBright.uniforms.th.value = p.threshold ?? 0.84; this.post.tint.setRGB(1, 1, 1); }
  /** do `fn` (which puts another world on stage) behind a fade */
  behindFade(fn) {
    if (this.busy) return; this.busy = true; this.ui.fade(true, true); this.ui.hideOverlays(); this.review.hide();
    setTimeout(() => {
      this.ui.unbind(); this.review.unbind(); this.replay = this.eng.clock = null; this.quiet(false); this.audio.clearSfx(); fn(); this.syncAudio();
      requestAnimationFrame(() => requestAnimationFrame(() => { this.ui.fade(false); this.busy = false; }));
    }, this.game ? 480 : 60);
  }
  /** a fresh battle on stage, every clock at zero */
  openWorld(def, hooks) { if (this.game) this.game.dispose(); this.eng.reset(); this.applyTheme(def.theme); const g = (this.game = new Game(this, def, hooks)); g.stage.setQuality(this.eng.quality); this.eng.warm(); return g; }
  load(id, attract) {
    this.behindFade(() => {
      this.fought = null; const def = this.def(id);
      this.levelId = def.id; this.attract = attract;
      const g = this.openWorld(def, {
        hud: (gm) => this.onHud(gm), select: (p) => this.ui.select(p), end: (res) => this.onEnd(res),
        built: (p) => this.onBuilt(p), reaction: (t) => this.onReaction(t), turned: (p, from, how) => this.onTurned(p, from, how), orbed: () => this.onOrb(), deny: (why, kind) => this.onDeny(why, kind), flung: () => this.ui.hideHint(), spawned: (k) => { if (!this.seen['e_' + k]) { this.seen['e_' + k] = 1; store.set('seen', this.seen); } },
      });
      this.rig.goalYaw = this.rig.yaw = g.camHome.yaw; prepareCreatures(new Set(def.waves.flat().map((w) => ETYPES[w.t].rig)), this.eng.jobs);   // (who will come is made ready between frames, so that nobody's first appearance holds the game up)
      if (attract) { const c = g.camHome; this.rig.goal.set(c.x, 0, c.z + 4); this.rig.goal.y = this.rig.heightFn(c.x, c.z + 4); this.rig.goalDist = c.dist * 0.8; this.rig.goalPitch = (36 * Math.PI) / 180; this.rig.snap(); this.ui.showTitle(LEVELS, this.progress); }
      else { g.recorder = record(g); this.ui.hideTitle(); g.fresh = !(this.progress[def.id] > 0); this.ui.bind(g); if (this.opt.speed) g.speed = 2; g.intro(this.q.has('fast')); if (!this.q.has('fast')) this.ui.arrive(def.id); if (!this.seen.built) this.eng.uiTweens.delay(this.q.has('fast') ? 1.2 : 3.6, () => { if (this.game === g) this.hintBuild(); }); }
    });
  }
  // ── the battle just fought, again ──
  watch() {
    const rec = this.fought.rec; this.behindFade(() => {
      const open = () => { const g = this.openWorld(rec.def, { hud: (gm) => { if (!rp.seeking) this.onHud(gm); } }); g.spectate = true; return g; };
      const rp = (this.replay = playback(rec, { reopen: () => { const v = this.rig.pose(), g = open(); this.rig.pose(v); this.ui.bind(g); return g; }, change: () => { this.quiet(rp.seeking); if (!rp.seeking) { this.ui.onHud(rp.game); this.syncAudio(); } this.review.sync(); } }));
      rp.game = open(); this.eng.clock = rp; this.ui.bind(rp.game); this.review.bind(rp);
    });
  }
  /** back to the result of that battle; the replayed world stays behind it, standing still */
  unwatch() { this.replay.stop(); this.review.unbind(); this.ui.hud.classList.remove('on'); this.showResult(); }
  /** while a replay races ahead: nothing is drawn or heard, and the long frames say nothing about the device */
  quiet(on) { this.eng.skipRender = on; this.audio.setMuted(on); this.eng.autoQuality = !on && this.opt.quality === 'auto'; }
  // Nothing is locked and nothing is chosen: every level is open, and the hand is the same everywhere (evolution.js: BASE_HAND, and an orb of every element).
  startLevel(id) { if (!this.busy) this.load(id, false); }
  home(first) { const next = LEVELS.find((l) => !this.progress[l.id]) || LEVELS[0]; this.load(first ? next.id : this.levelId || next.id, true); }
  retry() { this.load(this.levelId, false); }
  next() { const i = LEVELS.findIndex((l) => l.id === this.levelId); this.startLevel(LEVELS[Math.min(LEVELS.length - 1, i + 1)].id); }
  pause(on) { if (!this.game || this.attract || this.replay || this.game.ended) return; if (!on) { this.ui.settings(false); this.ui.codex(false); } this.eng.paused = on; this.game.cancelInput(); this.ui.pause(on); this.ui.refreshCards(); this.syncAudio(); }
  toggleTactical() { const o = this.opt; o.tac = !o.tac; store.set('opt', o); this.audio.play('tap', o.tac ? 1.3 : 1); if (this.game) this.ui.onHud(this.game); }
  toggleSpeed() { const g = this.game; if (!g) return; g.speed = g.speed > 1 ? 1 : 2; this.audio.play('tap', g.speed > 1 ? 1.3 : 1); this.ui.onHud(g); }
  setOption(k) {
    const o = this.opt;
    if (k === 'quality') o.quality = { auto: 'high', high: 'low', low: 'auto' }[o.quality]; else o[k] = !o[k];
    if (k === 'music' || k === 'sfx') this.syncAudio(); else this.applyOptions();
    store.set('opt', o); this.ui.syncOptions();
  }
  setVolume(channel, value) {
    const o = this.opt, key = channel + 'Volume';
    o[channel] = value > 0; if (value) o[key] = value;
    store.set('opt', o); this.syncAudio(); this.ui.syncOptions();
  }
  applyOptions() {
    const o = this.opt, e = this.eng, dpr = Math.min(window.devicePixelRatio || 1, e.maxPixelRatio); this.syncAudio();
    e.autoQuality = o.quality === 'auto'; if (o.quality !== 'auto') { e.quality = o.quality === 'high' ? 1 : 0.5; e.setPixelRatio(Math.max(1, dpr * (o.quality === 'high' ? 1 : 0.6))); if (this.game) this.game.stage.setQuality(e.quality); }
    if (this.game && !this.attract) { this.game.speed = o.speed ? 2 : this.game.speed > 1 && !o.speed ? 1 : this.game.speed; this.ui.onHud(this.game); }
  }
  resetProgress() { this.progress = {}; this.seen = {}; store.set('stars', {}); store.set('seen', {}); if (this.attract) this.ui.showTitle(LEVELS, this.progress); }
  onHud(g) { this.ui.onHud(g); if (this.audioPhase !== g.phase) this.syncAudio(); }
  syncAudio() {
    const a = this.audio, o = this.opt, g = this.game, rp = this.replay;
    const music = o.music ? o.musicVolume / 100 : 0, sfx = o.sfx ? o.sfxVolume / 100 : 0;
    a.setLevels(music, sfx);
    if (!a.ctx || !g || rp?.seeking) return;
    this.audioPhase = g.phase;
    const th = g.def.theme, result = this.fought && !this.review.rp, wave = !result && g.phase === 'wave';
    const quiet = this.eng.paused || (rp && !rp.playing), boss = wave && g.def.waves[g.wave].some((w) => ETYPES[w.t].boss);
    const score = this.attract ? MUSIC.lanterns : boss ? MUSIC.warden : wave ? th.battle || th.music : th.music;
    // Leave the ending flourish alone until the result panel opens. The countryside stays audible between phrases.
    if (music && (!g.ended || result)) a.startMusic(score, result ? 0.44 : quiet ? 0.35 : wave ? 0.85 : 1);
    else a.stopMusic();
    a.setAmbience(sfx ? th.ambience : null, quiet ? 0.13 : wave ? 0.18 : 0.33);
  }
  onEnd(res) {
    const g = this.game; this.fought = res; res.rec = g.recorder.done(res.stars); g.recorder = null;
    if (res.win) { const prev = this.progress[this.levelId] || 0; if (res.stars > prev) { this.progress[this.levelId] = res.stars; store.set('stars', this.progress); } }
    this.ui.hud.classList.remove('on'); this.ui.select(null); this.showResult();
  }
  showResult() { this.ui.result(this.fought, LEVELS.findIndex((l) => l.id === this.levelId) < LEVELS.length - 1); this.syncAudio(); }
  hintBuild() { const g = this.game; if (!g || g.ended || g.log.built > 0 || this.attract) return; const a = this.ui.cardPos(BASE_HAND[0]); if (!a) return; const sp = g.spawns[0], s = g.project({ x: N.lerp(sp.x, g.goal.x, 0.45), y: 0, z: N.lerp(sp.z, g.goal.z, 0.45) }); this.ui.hint(a, { x: N.clamp(s.x, 60, this.eng.width - 60), y: N.clamp(s.y, 200, this.eng.height - 260) }); }
  onBuilt(p) {
    this.ui.hideHint(); const g = this.game;
    if (!this.seen.built) { this.seen.built = 1; store.set('seen', this.seen); }
    // a bare seat or bud is half a thing: the first time, show the throw — an orb, dragged to the ground at its foot. It is not picked for you: putting a thing down opens nothing; tap it to see what it is
    if ((p.D.seat || p.D.plant === 'bud') && !g.spectate) { if (!this.seen.orb) this.eng.uiTweens.delay(0.7, () => { if (!p.alive || this.game !== g || p.D.from) return; const a = this.ui.orbPos(0), s = g.project({ x: p.pos.x, y: p.baseY, z: p.pos.z }); if (a) this.ui.hint(a, { x: s.x, y: s.y }, { dur: 1100 }); }); }
    if (p.D.fling && !this.seen.fling) { this.seen.fling = 1; store.set('seen', this.seen); this.eng.uiTweens.delay(0.9, () => { if (!p.alive || !this.game) return; const s = this.game.project(p.pos); this.ui.hint({ x: s.x, y: s.y }, { x: s.x + 10, y: s.y + 110 }, { dur: 1100 }); }); }
  }
  onDeny(why, kind) { const el = orbOf(kind); if (el && why === 'mana') this.ui.showInfo('灵力不足', `一枚${EL_NAME[el]}珠要 ${ORB.cost} 灵力。`, '#ff9a9a', 3); }
  onOrb() { if (!this.seen.orb) { this.seen.orb = 1; store.set('seen', this.seen); this.ui.hideHint(); } }
  /** the first time the elements make a thing of another, it is announced: what it was, what it is now */
  onTurned(p, from, how) { if (this.game.spectate) return; const k = (how === 'turn' ? 't_' : 's_') + p.kind + (how === 'turn' ? '' : '<' + from); if (this.seen[k]) return; this.seen[k] = 1; store.set('seen', this.seen); this.ui.turned(from, p.kind, how); }
  onReaction(t) { if (this.seen[t]) return; this.seen[t] = 1; store.set('seen', this.seen); const r = RX_OF[t]; if (r) this.ui.reactionSeen(r[0], r[1]); }
}
new App();
