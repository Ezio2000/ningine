// 霁野 — application shell: boots ningine, owns the persistent render services, runs the title → level → result flow.
import * as N from 'ningine';
import { iconAtlas, defineSfx, warmCreatures } from '@ningine/assets';
import { Game } from './game.js';
import { UI } from './ui.js';
import { Review } from './review.js';
import { record, playback, fingerprint } from './replay.js';
import { UNLOCK } from './pieces.js';
import * as RECIPES from './recipes.js';
import * as COMBINE from '@ningine/gameplay';
const { stockOf, usable, keepable, BP_SLOTS } = RECIPES;
import { LEVELS } from './levels/index.js';
import { Thumbs } from './thumbs.js';

const RECIPE = { vaporize: ['fire', 'water'], melt: ['fire', 'ice'], overload: ['fire', 'volt'], superconduct: ['ice', 'volt'], charged: ['water', 'volt'], frozen: ['water', 'ice'], burning: ['fire', 'flora'], bloom: ['water', 'flora'], quicken: ['volt', 'flora'] };
const store = { get(k, d) { try { const v = localStorage.getItem('jiye.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('jiye.' + k, JSON.stringify(v)); } catch (e) {} } };

class App {
  constructor() {
    const canvas = document.getElementById('gl'), q = new URLSearchParams(location.search);
    const eng = (this.eng = new N.Engine({ canvas, maxPixelRatio: 2 })); this.atm = new N.Atmosphere(); this.atm.attach(eng.scene); this.atm.uniforms.uCloudTex.value = N.sharedNoise();
    this.post = eng.post = new N.PostFX(eng.renderer, {}); eng.resize();
    this.particles = new N.Particles(this.atm, N.sharedAtlas()); this.iconSprites = new N.Particles(this.atm, iconAtlas(), { maxAdd: 16, maxAlpha: 420, texMix: 1, order: 9 }); this.markers = new N.Particles(this.atm, N.sharedAtlas(), { maxAdd: 16, maxAlpha: 1600, order: 8 });   // health and element marks, drawn over every effect
    this.ribbons = new N.Ribbons();
    eng.scene.add(this.particles.group, this.iconSprites.group, this.markers.group, this.ribbons.mesh);
    this.audio = new N.Audio(); defineSfx(this.audio); this.audio.muted = store.get('mute', false);
    this.rig = new N.TopDownRig(eng.camera, { dist: 78, pitch: 52, fov: 34, minDist: 40, maxDist: 104 });
    this.progress = store.get('stars', {}); this.seen = store.get('seen', {}); this.game = null; this.attract = false; this.busy = false; this.levelId = 0;
    this.levels = LEVELS; this.thumbs = new Thumbs(this); this.opt = Object.assign({ sfx: true, music: true, shake: true, quality: 'auto', speed: false, all: false }, store.get('opt', {})); this.audio.muted = false;
    this.blueprints = [...new Set(store.get('bps', []).filter(keepable))].slice(0, BP_SLOTS);   // what the player drew up in the workshop: the kinds their blueprints make
    this.replay = null; this.fought = null;   // the battle just finished: {win, stars, …, rec}, until the player moves on
    this.ui = new UI(this); this.review = new Review(this); this.applyOptions();
    // start from the level this device settled on last time instead of rediscovering it
    if (this.opt.quality === 'auto') { const q0 = store.get('q', 1); if (q0 >= 0.5 && q0 < 1) { eng.quality = q0; eng.setPixelRatio(Math.max(1, Math.min(window.devicePixelRatio || 1, eng.maxPixelRatio) * q0)); } }
    const inp = (this.input = new N.Input(canvas));
    inp.on('down', (p) => { this.audio.unlock(); this.startMusic(); if (this.playing) this.game.pointerDown(p); });
    inp.on('move', (p, dx, dy, h) => { if (this.playing) this.game.pointerMove(p, dx, dy, h); });
    inp.on('up', (p) => { if (this.playing) this.game.pointerUp(p); });
    inp.on('tap', (p) => { if (this.review.reveal()) return; if (this.playing) { this.game.tap(p); this.ui.refreshCards(); } });
    inp.on('pinch', (f, dx, dy, h, da) => { if (this.playing) this.game.pinch(f, dx, dy, h, da); });
    inp.on('pinchstart', () => { if (this.game) this.game.twist = 0; });
    addEventListener('keydown', (e) => { if (!this.playing || e.repeat) return; if (e.key === 'q' || e.key === 'Q') this.rig.rotate(-Math.PI / 4); else if (e.key === 'e' || e.key === 'E') this.rig.rotate(Math.PI / 4); });
    eng.add({
      fixedUpdate: (h) => { if (this.game) this.game.fixedUpdate(h); },
      update: (dt, e, rdt) => { if (this.game) this.game.update(dt, e, rdt); if (this.attract) { this.rig.goalYaw = this.game.camHome.yaw + Math.sin(e.realTime * 0.09) * 0.5; } },
      lateUpdate: (dt, e, rdt) => { this.ui.update(rdt); this.review.update(); this.rig.update(rdt); if (this.game) this.game.cull(); this.atm.update(e.time, this.rig.target); this.particles.update(dt); this.iconSprites.update(dt); this.markers.update(dt); this.ribbons.update(dt, e.camera.position); },
    });
    for (const ev of ['pointerup', 'touchend', 'click']) document.addEventListener(ev, () => { this.audio.unlock(); this.startMusic(); }, { passive: true });
    eng.events.on('quality', (q) => { if (this.game) this.game.stage.setQuality(q); store.set('q', q); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden || !this.playing) return; if (this.replay) this.replay.play(false); else if (!this.game.ended) this.pause(true); });
    window.__g = this; this.q = q; this.recipes = RECIPES; this.combine = COMBINE;   // for tools/test and the console
    eng.start();
    const lv = +q.get('level');
    setTimeout(() => { warmCreatures(['nib', 'dash']); if (lv) this.load(lv, false); else this.home(true); }, 30);
  }
  get playing() { return this.game && !this.attract && !this.eng.paused; }
  /** the battle's state fingerprint right now (for tools/test) */
  stateHash() { return this.game ? fingerprint(this.game) : 0; }
  def(id) { return LEVELS.find((l) => l.id === id) || LEVELS[0]; }
  applyTheme(th) { const p = th.post || {}; this.post.params.set(p.bloom ?? 0.7, p.saturation ?? 1.12, p.contrast ?? 1.06, p.vignette ?? 0.3); this.post.mBright.uniforms.th.value = p.threshold ?? 0.84; this.post.tint.setRGB(1, 1, 1); }
  /** do `fn` (which puts another world on stage) behind a fade */
  behindFade(fn) {
    if (this.busy) return; this.busy = true; this.ui.fade(true, true); this.ui.hideOverlays(); this.review.hide();
    setTimeout(() => {
      this.ui.unbind(); this.review.unbind(); this.replay = this.eng.clock = null; this.quiet(false); fn(); this.startMusic(true);
      requestAnimationFrame(() => requestAnimationFrame(() => { this.ui.fade(false); this.busy = false; }));
    }, this.game ? 480 : 60);
  }
  /** a fresh battle on stage, every clock at zero */
  openWorld(def, hooks) { if (this.game) this.game.dispose(); this.eng.reset(); this.applyTheme(def.theme); const g = (this.game = new Game(this, def, hooks)); g.stage.setQuality(this.eng.quality); return g; }
  load(id, attract) {
    this.behindFade(() => {
      this.fought = null; const def0 = this.def(id), def = !attract && this.deck && this.deck.id === def0.id ? { ...def0, loadout: this.deck.cards } : def0; this.levelId = def.id; this.attract = attract;
      const g = this.openWorld(def, {
        hud: (gm) => this.ui.onHud(gm), select: (p) => this.ui.select(p), end: (res) => this.onEnd(res),
        built: (p) => this.onBuilt(p), reaction: (t) => this.onReaction(t), fused: (p, m, how) => this.onFused(p, m, how), flung: () => this.ui.hideHint(), spawned: (k) => { if (!this.seen['e_' + k]) { this.seen['e_' + k] = 1; store.set('seen', this.seen); } },
      });
      this.rig.goalYaw = this.rig.yaw = g.camHome.yaw;
      if (attract) { const c = g.camHome; this.rig.goal.set(c.x, 0, c.z + 4); this.rig.goal.y = this.rig.heightFn(c.x, c.z + 4); this.rig.goalDist = c.dist * 0.8; this.rig.goalPitch = (36 * Math.PI) / 180; this.rig.snap(); this.ui.showTitle(LEVELS, this.progress); }
      else { g.recorder = record(g); this.ui.hideTitle(); g.fresh = !(this.progress[def.id] > 0); this.ui.bind(g); if (this.opt.speed) g.speed = 2; g.intro(this.q.has('fast')); }
    });
  }
  // ── the battle just fought, again ──
  watch() {
    const rec = this.fought.rec; this.behindFade(() => {
      const open = () => { const g = this.openWorld(rec.def, { hud: (gm) => { if (!rp.seeking) this.ui.onHud(gm); } }); g.spectate = true; return g; };
      const rp = (this.replay = playback(rec, { reopen: () => { const v = this.rig.pose(), g = open(); this.rig.pose(v); this.ui.bind(g); return g; }, change: () => { this.quiet(rp.seeking); if (!rp.seeking) this.ui.onHud(rp.game); this.review.sync(); } }));
      rp.game = open(); this.eng.clock = rp; this.ui.bind(rp.game); this.review.bind(rp);
    });
  }
  /** back to the result of that battle; the replayed world stays behind it, standing still */
  unwatch() { this.replay.stop(); this.review.unbind(); this.ui.hud.classList.remove('on'); this.showResult(); }
  /** while a replay races ahead: nothing is drawn or heard, and the long frames say nothing about the device */
  quiet(on) { this.eng.skipRender = on; this.audio.sfxOff = on || !this.opt.sfx; this.eng.autoQuality = !on && this.opt.quality === 'auto'; }
  /** levels open one after another; `opt.all` (settings) opens everything */
  levelOpen(id) { const i = LEVELS.findIndex((l) => l.id === id); return i <= 0 || this.opt.all || this.progress[LEVELS[i - 1].id] > 0 || this.progress[id] > 0; }
  /** a piece joins the collection once the level that introduces it has been reached */
  unlocked(kind) { const at = UNLOCK[kind] || 1; return at <= 1 || this.levelOpen(at); }
  /** hand size grows with the journey: 4, then 5, 6 and finally 7 slots */
  slotsFor(id) { const i = LEVELS.findIndex((l) => l.id === id) + 1; return i <= 1 ? 4 : i <= 3 ? 5 : i <= 6 ? 6 : 7; }
  /** the cards a level's hand is chosen from: every piece unlocked by then, and the player's blueprints that can be built from them */
  poolFor(id) { const at = (k) => UNLOCK[k] <= id; return [...Object.keys(UNLOCK).filter(at).sort((a, b) => UNLOCK[a] - UNLOCK[b]), ...this.blueprints.filter((k) => usable(k, at))]; }
  // ── blueprints ──
  /** what the workbench has to work with: every simple piece and tower unlocked so far, and the element of every unlocked core */
  stock() { return stockOf((k) => this.unlocked(k)); }
  /** keep the blueprint of a kind → '' if it was kept, else why not: 'bad' (not something a player makes), 'have', 'full' */
  saveBlueprint(kind) { if (!keepable(kind)) return 'bad'; if (this.blueprints.includes(kind)) return 'have'; if (this.blueprints.length >= BP_SLOTS) return 'full'; this.blueprints.push(kind); store.set('bps', this.blueprints); return ''; }
  dropBlueprint(kind) { const i = this.blueprints.indexOf(kind); if (i >= 0) { this.blueprints.splice(i, 1); store.set('bps', this.blueprints); } }
  /** is this kind something a player put together, and not kept as a blueprint yet? */
  canKeep(kind) { return keepable(kind) && !this.blueprints.includes(kind); }
  startLevel(id, keep) {
    if (!this.levelOpen(id)) { this.audio.play('tap', 0.6); return; } if (this.busy) return;
    const def = this.def(id), pool = this.poolFor(id), n = this.slotsFor(id), decks = store.get('decks', {});
    if (pool.length <= n) { this.deck = { id, cards: [...def.loadout.filter((k) => pool.includes(k)), ...pool.filter((k) => !def.loadout.includes(k))] }; this.load(id, false); return; }
    const sel = (keep || decks[id] || def.loadout).filter((k) => pool.includes(k)).slice(0, n);
    this.ui.picker(def, pool, n, sel, def.loadout, (cards) => { decks[id] = cards; store.set('decks', decks); this.deck = { id, cards }; this.load(id, false); });
  }
  home(first) { const next = LEVELS.find((l) => !this.progress[l.id]) || LEVELS[0]; this.load(first ? next.id : this.levelId || next.id, true); }
  retry() { this.load(this.levelId, false); }
  next() { const i = LEVELS.findIndex((l) => l.id === this.levelId); this.startLevel(LEVELS[Math.min(LEVELS.length - 1, i + 1)].id); }
  pause(on) { if (!this.game || this.attract || this.replay || this.game.ended) return; if (!on) { this.ui.settings(false); this.ui.codex(false); } this.eng.paused = on; this.game.cancelInput(); this.ui.pause(on); this.ui.refreshCards(); }
  toggleTactical() { const o = this.opt; o.tac = !o.tac; store.set('opt', o); this.audio.play('tap', o.tac ? 1.3 : 1); if (this.game) this.ui.onHud(this.game); }
  toggleSpeed() { const g = this.game; if (!g) return; g.speed = g.speed > 1 ? 1 : 2; this.audio.play('tap', g.speed > 1 ? 1.3 : 1); this.ui.onHud(g); }
  setOption(k) { const o = this.opt; if (k === 'quality') o.quality = { auto: 'high', high: 'low', low: 'auto' }[o.quality]; else o[k] = !o[k]; store.set('opt', o); this.applyOptions(); this.ui.syncOptions(); if (k === 'all' && this.attract) this.ui.showTitle(LEVELS, this.progress); }
  applyOptions() {
    const o = this.opt, e = this.eng, dpr = Math.min(window.devicePixelRatio || 1, e.maxPixelRatio); this.audio.sfxOff = !o.sfx;
    if (!o.music) { this.audio.stopMusic(); this._music = null; } else this.startMusic(true);
    e.autoQuality = o.quality === 'auto'; if (o.quality !== 'auto') { e.quality = o.quality === 'high' ? 1 : 0.5; e.setPixelRatio(Math.max(1, dpr * (o.quality === 'high' ? 1 : 0.6))); if (this.game) this.game.stage.setQuality(e.quality); }
    if (this.game && !this.attract) { this.game.speed = o.speed ? 2 : this.game.speed > 1 && !o.speed ? 1 : this.game.speed; this.ui.onHud(this.game); }
  }
  resetProgress() { this.progress = {}; this.seen = {}; this.blueprints = []; store.set('stars', {}); store.set('seen', {}); store.set('bps', []); if (this.attract) this.ui.showTitle(LEVELS, this.progress); }
  startMusic(force) { const a = this.audio; if (!a.ctx || !this.opt.music) return; const key = this.levelId; if (!force && this._music === key && a.music) return; if (this._music === key && a.music) return; this._music = key; a.startMusic(this.def(key).theme.music || {}); }
  onEnd(res) {
    const g = this.game; this.fought = res; res.rec = g.recorder.done(res.stars); g.recorder = null;
    res.unlocks = [];
    if (res.win) { const prev = this.progress[this.levelId] || 0, nx = LEVELS[LEVELS.findIndex((l) => l.id === this.levelId) + 1]; if (!prev && nx) res.unlocks = Object.keys(UNLOCK).filter((k) => UNLOCK[k] === nx.id); if (res.stars > prev) { this.progress[this.levelId] = res.stars; store.set('stars', this.progress); } }
    this.ui.hud.classList.remove('on'); this.ui.select(null); this.showResult();
  }
  showResult() { this.ui.result(this.fought, LEVELS.findIndex((l) => l.id === this.levelId) < LEVELS.length - 1); }
  hintBuild() { const g = this.game; if (!g || g.ended || g.log.built > 0 || this.attract) return; const a = this.ui.cardPos(g.def.loadout[0]); if (!a) return; const sp = g.spawns[0], s = g.project({ x: N.lerp(sp.x, g.goal.x, 0.45), y: 0, z: N.lerp(sp.z, g.goal.z, 0.45) }); this.ui.hint(a, { x: N.clamp(s.x, 60, this.eng.width - 60), y: N.clamp(s.y, 200, this.eng.height - 260) }); }
  onBuilt(p) {
    this.ui.hideHint();
    if (p.D.fling && !this.seen.fling) { this.seen.fling = 1; store.set('seen', this.seen); this.eng.uiTweens.delay(0.9, () => { if (!p.alive || !this.game) return; const s = this.game.project(p.pos); this.ui.hint({ x: s.x, y: s.y }, { x: s.x + 10, y: s.y + 110 }, { dur: 1100 }); }); }
  }
  /** the first time a combination comes about, it is announced: what went in, what came out */
  onFused(p, m, how) { const k = 'f_' + m.out; if (this.seen[k]) return; this.seen[k] = 1; store.set('seen', this.seen); this.ui.made(m); }
  onReaction(t) { if (this.seen[t]) return; this.seen[t] = 1; store.set('seen', this.seen); const r = RECIPE[t]; if (r) this.ui.recipe(r[0], r[1]); }
}
new App();
