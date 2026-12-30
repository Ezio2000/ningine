// 《灵野》— the page: an engine, one land on stage at a time, a camera, a ledge, an interface, and somebody who leads through it all (flow.js).
import * as N from 'ningine';
import { Creature, loadCreatures, loadProps, makeProp, keepModels, FX, iconAtlas, defineSfx, defineVoices, MUSIC } from '@ningine/assets';
import { View, loadThings, THINGS_THERE } from './show/view.js';
import { Words } from './show/words.js';
import { Shots } from './show/shots.js';
import { Ledge } from './show/ledge.js';
import { UI } from './ui/ui.js';
import { ICON } from './ui/icons.js';
import { Flow } from './flow.js';
import { makeLand, loadLand, LANDS } from './lands.js';
import { BEASTS, KINDS } from './bestiary.js';
import { Battle } from './battle.js';
import { SORT } from './weather.js';
import { Run } from './run.js';
import { tell } from './ui/tale.js';
const store = { get(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem('lingye.' + k) || '{}') }; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lingye.' + k, JSON.stringify(v)); } catch { /* (it is only a setting) */ } } };

class App {
  constructor() {
    const canvas = document.getElementById('gl'), root = document.getElementById('ui'), eng = (this.eng = new N.Engine({ canvas, maxPixelRatio: 2, screenDepth: false })); this.atm = new N.Atmosphere(); this.atm.attach(eng); this.atm.uniforms.uCloudTex.value = N.sharedNoise(); this.post = eng.post = new N.PostFX(eng.renderer, {}); eng.resize(); this.opt = store.get('opt', { music: true, sound: true, shake: true, quick: false }); eng.autoQuality = true;
    this.particles = new N.Particles(this.atm, N.sharedAtlas()); this.marks = new N.Particles(this.atm, N.sharedAtlas(), { maxAdd: 8, maxAlpha: 160, order: 8 }); this.icons = new N.Particles(this.atm, iconAtlas(), { maxAdd: 8, maxAlpha: 8, texMix: 1, order: 9 }); this.ribbons = new N.Ribbons(); eng.scene.add(this.particles.group, this.marks.group, this.ribbons.mesh);
    this.rig = new N.TopDownRig(eng.camera, { dist: 28, pitch: 48, fov: 30, minDist: 5, maxDist: 110 }); this.shots = new Shots(this); this.fx = new FX({ atm: this.atm, particles: this.particles, iconSprites: this.icons, ribbons: this.ribbons, shake: (k) => this.view && this.view.shake(k) }); this.audio = new N.Audio(); defineSfx(this.audio); defineVoices(this.audio); this.audio.prepare(); this.view = null; this.mood = null; this.hover = null;
    this.words = new Words(root, this.rig, eng); this.ui = new UI(root, this); this.ledge = new Ledge(this); this.flow = new Flow(this);
    const inp = (this.input = new N.Input(canvas)), F = this.flow; inp.on('down', (p) => F.down(p)); inp.on('move', (p, dx, dy) => F.move(p, dx, dy)); inp.on('up', (p) => F.up(p)); inp.on('tap', (p) => F.tap(p)); inp.on('pinch', (f) => { if (this.ui.root.dataset.mode === 'fight') this.shots.zoom(f); }); addEventListener('pointermove', (e) => { this.hover = e.pointerType === 'mouse' || e.buttons ? { x: e.clientX, y: e.clientY } : null; }, { passive: true });
    eng.add({
      fixedUpdate: (h) => { if (this.view) this.view.fixed(h); },
      update: (dt, e, rdt) => { this.marks.begin(); this.flow.update(rdt); if (this.view) this.view.frame(dt, rdt); this.ledge.update(rdt, this.hover); },
      lateUpdate: (dt, e, rdt) => { this.shots.update(rdt); this.rig.update(rdt); this.words.update(dt || 0); this.ui.place(); if (this.view) this.view.stage.cull(e.camera); this.atm.update(e.time, this.rig.target, e.camera, e.height); const live = this.view && this.view.battle ? dt : rdt; this.particles.update(live); this.marks.update(0); this.ribbons.update(live, e.camera.position); },
    });
    addEventListener('keydown', (e) => { if (e.repeat) return; const m = this.ui.root.dataset.mode; if (e.key === 'Escape' && m !== 'none') this.menu(); else if (e.key === ' ' && m === 'fight') this.fast(); else if (e.key === ' ' && m === 'camp') F.fight(); });
    const unlock = () => { if (this.audio.ctx && this.audio.ctx.state === 'running') return; this.audio.unlock(); this.sound(); }; for (const ev of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']) document.addEventListener(ev, unlock, { capture: true, passive: true });
    eng.events.on('quality', (q) => { if (this.view) this.view.stage.setQuality(q); }); eng.events.on('resize', () => { this.ledge.layout(); if (this.view && !this.shots.move) { this.shots.aim(0, true); this.rig.snap(); } }); addEventListener('resize', () => eng.resize());
    document.addEventListener('visibilitychange', () => { this.audio.setHidden(document.hidden); eng.paused = document.hidden || this.ui.at.sheet.classList.contains('on'); });
    // (lab: what tools take hold of; with ?lab the page stands there with nothing on it)
    window.__g = this; this.lab = { N, View, LANDS, BEASTS, KINDS, Battle, Creature, makeLand, loadLand, loadThings, loadCreatures, loadProps, makeProp, Run, tell }; eng.start(); if (!new URLSearchParams(location.search).has('lab')) this.flow.home();
  }
  /** another land comes on stage, and what only the last one needed is let go of. kinds: the creatures that come along */
  async open(key, seed, kinds = []) {
    if (this.view) { this.view.dispose(); this.view = null; } this.ledge.clear(); keepModels(this.atm, [...LANDS[key].props, ...THINGS_THERE, ...kinds]); let n = 0; const all = [loadLand(key), loadThings(), loadCreatures(kinds)].map((p) => p.then((r) => { this.ui.load(++n / 4); return r; })); await Promise.all(all); this.eng.reset(); this.view = new View(this, makeLand(key, seed)); this.ui.load(1); return this.view;
  }
  // ── what is heard ──
  sfx(name, pitch = 1, vol = 1) { this.audio.play(name, pitch, vol); }
  /** what is played: home, road, land, fight, hush, won */
  score(mood) { this.mood = mood; this.sound(); }
  sound() {
    const a = this.audio, o = this.opt, th = this.view && this.view.def.theme; a.setLevels(o.music ? 0.8 : 0, o.sound ? 1 : 0); if (!a.ctx || !this.mood) return; const giant = this.flow.run && this.flow.run.giant, m = this.mood, clip = m === 'home' || m === 'road' ? MUSIC.camp : m === 'land' ? th && th.music : m === 'fight' ? (giant ? MUSIC.giant : th && th.battle) : m === 'won' ? MUSIC.ascend : null;
    if (o.music && clip) a.startMusic(clip, m === 'road' ? 0.6 : m === 'fight' ? 0.85 : 0.95); else if (m !== 'hush' || !o.music) a.stopMusic(); else a.startMusic(th.music, 0.25); a.setAmbience(th && m !== 'road' ? th.ambience : null, m === 'fight' ? 0.3 : 0.6);
  }
  /** while a land is being made nothing is drawn and nothing is heard */
  quiet(on) { this.eng.covered = on; }
  // ── buttons ──
  menu() { const on = !this.ui.at.sheet.classList.contains('on'), run = this.flow.run; this.eng.paused = on; this.ui.sheet(on, { opt: this.opt, set: () => { store.set('opt', this.opt); this.sound(); }, close: () => this.menu(), leave: run ? () => { this.menu(); this.flow.home(); } : null, leaveText: '回到开头' }); }
  fast() { this.opt.quick = !this.opt.quick; store.set('opt', this.opt); this.pace(); }
  pace() { const on = this.opt.quick; this.ui.at.fast.classList.toggle('on', on); if (!this.flow.rewatch) this.eng.timeScale = on ? 2 : 1; }
  // ── what the battle says (show/view.js) ──
  onTell(what, d) { this.flow.heard(what, d); }
  onEnd(d) { this.flow.ended(d); }
  onWeather() { const L = this.view.def; this.ui.note(LANDS[L.key].turns, ICON[SORT[[].concat(L.weather).pop()]]); }
}
new App();
