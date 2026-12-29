// ningine/core/engine — main loop, fixed-step scheduling, tweens, events, adaptive quality
import * as THREE from 'three';
import { Ease, clamp } from './math.js';
import { Jobs } from './jobs.js';

THREE.ColorManagement.enabled = false; // ningine shades in display space (stylised pipeline)

export class Emitter {
  constructor() { this._h = new Map(); }
  on(n, f) { let a = this._h.get(n); if (!a) this._h.set(n, (a = [])); a.push(f); return () => this.off(n, f); }
  off(n, f) { const a = this._h.get(n); if (a) { const i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } }
  emit(n, ...args) { const a = this._h.get(n); if (a) for (let i = a.length - 1; i >= 0; i--) a[i](...args); }
}

/** Lightweight tween scheduler. All game-side eased motion goes through here. */
export class Tweens {
  constructor() { this.list = []; }
  /** tween numeric props of obj. opts: {ease, delay, onUpdate, onDone} */
  to(obj, props, dur, opts = {}) {
    const tw = { obj, props, from: null, dur: Math.max(dur, 1e-4), t: -(opts.delay || 0), ease: opts.ease || Ease.cubicOut, onUpdate: opts.onUpdate, onDone: opts.onDone, dead: false };
    this.list.push(tw); return tw;
  }
  /** call fn(k) with eased k in 0..1 */
  run(dur, fn, opts = {}) { return this.to({ k: 0 }, { k: 1 }, dur, { ...opts, onUpdate: (o) => fn(o.k) }); }
  delay(t, fn) { return this.to({}, {}, 1e-4, { delay: t, onDone: fn }); }
  kill(tw) { if (tw) tw.dead = true; }
  killOf(obj) { for (const t of this.list) if (t.obj === obj) t.dead = true; }
  clear() { this.list.length = 0; }
  update(dt) {
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const t = L[i]; if (t.dead) continue;
      t.t += dt; if (t.t < 0) continue;
      if (!t.from) { t.from = {}; for (const k in t.props) t.from[k] = t.obj[k]; }
      const u = clamp(t.t / t.dur, 0, 1), e = t.ease(u);
      for (const k in t.props) t.obj[k] = t.from[k] + (t.props[k] - t.from[k]) * e;
      if (t.onUpdate) t.onUpdate(t.obj, e);
      if (u >= 1) { t.dead = true; if (t.onDone) t.onDone(t.obj); }
    }
    let w = 0; for (let i = 0; i < L.length; i++) if (!L[i].dead) L[w++] = L[i]; L.length = w;
  }
}

/**
 * A frame is `advance` (the world moves on: fixedUpdate, tweens, update) followed by lateUpdate and drawing.
 * Normally the wall clock decides how far the world moves. A `clock` set on the engine takes that over: its frame(realDt, engine) calls `advance` as often as it
 * likes (not at all holds the world still) and returns the simulated seconds that went by.
 */
export class Engine {
  /** screenDepth: false when a post chain draws the scene into a target of its own, and the screen only takes the finished picture */
  constructor({ canvas, maxPixelRatio = 2, fixedStep = 1 / 60, screenDepth = true } = {}) {
    this.canvas = canvas;
    const r = (this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: screenDepth }));
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.autoClear = true; r.info.autoReset = false; r.shadowMap.enabled = false; this.sun = null; // whoever draws the sun's shadows before a frame (render/shadow; an Atmosphere hangs its own here)
    this.maxPixelRatio = maxPixelRatio; this.pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; // a frame draws the scene more than once (shadows, then the view): its matrices are brought up to date once, in render()
    this.camera = new THREE.PerspectiveCamera(30, 1, 1, 900);
    this.events = new Emitter(); this.tweens = new Tweens(); this.uiTweens = new Tweens(); this.jobs = new Jobs();
    this.systems = []; this.post = null; this.over = [];   // over: whoever draws on top of the finished picture ({render(renderer)}: render/dock)
    this.time = 0; this.realTime = 0; this.timeScale = 1; this.fixedStep = fixedStep; this._acc = 0; this.frame = 0; this.clock = null;
    this.running = false; this.paused = false; this.covered = false;   // covered: an opaque page lies over the whole view, so there is nothing to draw
    this.stats = { fps: 60, ms: 16, calls: 0, tris: 0, logicMs: 0 };
    this.quality = 1; this._slow = 0; this._fast = 0; this.autoQuality = true;
    this._loop = this._loop.bind(this);
    this.resize(); window.addEventListener('resize', () => this.resize());
    canvas.addEventListener('webglcontextrestored', () => { if (this.sun) this.sun.reset(); });   // (a phone may take the graphics context from a page in the background: what was drawn once and kept is gone with it)
  }
  add(sys) { this.systems.push(sys); if (sys.init) sys.init(this); return sys; }
  remove(sys) { const i = this.systems.indexOf(sys); if (i >= 0) this.systems.splice(i, 1); if (sys.dispose) sys.dispose(); }
  resize() {
    const w = this.canvas.clientWidth || window.innerWidth, h = this.canvas.clientHeight || window.innerHeight;
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(this.pixelRatio); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    if (this.post) this.post.setSize(w, h, this.pixelRatio);
    this.events.emit('resize', w, h);
  }
  setPixelRatio(pr) { if (Math.abs(pr - this.pixelRatio) > 0.01) { this.pixelRatio = pr; this.resize(); } }
  /** a new world begins: everything that carries over from one frame to the next is forgotten, so the same world stepped the same way always unfolds the same */
  reset() { this.tweens.clear(); this.uiTweens.clear(); this.paused = false; this.timeScale = 1; this._acc = 0; }
  start() { if (!this.running) { this.running = true; this._last = performance.now(); requestAnimationFrame(this._loop); } }
  stop() { this.running = false; }
  _loop(now) {
    if (!this.running) return;
    requestAnimationFrame(this._loop);
    let dt = Math.max(0, now - this._last) / 1000; this._last = now; const wall = Math.min(dt, 0.5);   // (a frame's timestamp may lie before the moment the loop was started: time never runs backwards, or everything that dies away would grow)
    if (dt > 0.1) dt = 0.1;
    this.stats.ms += (dt * 1000 - this.stats.ms) * 0.05; this.stats.fps = 1000 / this.stats.ms;
    this._autoQuality(dt);
    this.step(dt, wall);
  }
  _autoQuality(dt) {
    if (!this.autoQuality || this.frame < 90) return;
    if (dt > 1 / 40) this._slow++; else if (dt < 1 / 55) this._fast++;
    if ((this.frame & 127) !== 0) return;
    const slow = this._slow, fast = this._fast; this._slow = this._fast = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, this.maxPixelRatio);
    if (slow > 50 && this.quality > 0.5) { this.quality = Math.max(0.5, this.quality - 0.125); }
    else if (fast > 120 && slow < 4 && this.quality < 1) { this.quality = Math.min(1, this.quality + 0.0625); }
    else return;
    this.setPixelRatio(Math.max(1, dpr * this.quality)); this.events.emit('quality', this.quality);
  }
  /** advance one frame by real dt (also callable manually for deterministic capture) */
  step(realDt, wallDt = realDt) {
    const t0 = performance.now();
    this.realTime += realDt; this.frame++;
    this.uiTweens.update(wallDt); // interface motion follows the wall clock even when frames are long
    const dt = this.clock ? this.clock.frame(realDt, this) : this.advance(this.paused ? 0 : realDt * this.timeScale, realDt);
    for (const s of this.systems) if (s.lateUpdate) s.lateUpdate(dt, this, realDt);
    this.stats.logicMs += (performance.now() - t0 - this.stats.logicMs) * 0.05;
    if (this.skipRender) return;
    if (!this.covered && !(this.paused && this.frame % 3)) this.render();   // (a frozen scene behind a menu needs few frames)
    const J = this.jobs.list; if (J.length) this.jobs.run(this.covered ? 12 : J[0].soon ? clamp(realDt * 250, 5, 20) : 3);   // what can wait gets a few milliseconds of every frame: more if somebody waits for it, most of it if nothing else is to be done
  }
  /** move the world on by `dt` seconds; 0 updates it in place */
  advance(dt, realDt) {
    if (dt > 0) {
      this.time += dt; this._acc += dt;
      let n = 0;
      while (this._acc >= this.fixedStep && n < 4) { for (const s of this.systems) if (s.fixedUpdate) s.fixedUpdate(this.fixedStep, this); this._acc -= this.fixedStep; n++; }
      if (n === 4) this._acc = 0;
      this.tweens.update(dt);
    }
    for (const s of this.systems) if (s.update) s.update(dt, this, realDt);
    return dt;
  }
  /** hand the graphics card every shader the scene on stage will want, all at once: a card that can works on them side by side, and nothing is compiled in the middle of things because something is drawn for the first time */
  warm() { const r = this.renderer, rt = r.getRenderTarget(); if (this.sun && this.sun.warm) this.sun.warm(r); if (this.post) { this.post.warm(); r.setRenderTarget(this.post.rtScene); } r.compile(this.scene, this.camera); r.setRenderTarget(rt); }
  render() {
    const r = this.renderer; r.info.reset();
    this.scene.updateMatrixWorld(); if (this.sun) this.sun.render(r, this.scene, this.camera);
    if (this.post && this.post.enabled) this.post.render(this.scene, this.camera);
    else { r.setRenderTarget(null); r.render(this.scene, this.camera); }
    for (const o of this.over) o.render(r);
    this.stats.calls = r.info.render.calls; this.stats.tris = r.info.render.triangles;
  }
}
