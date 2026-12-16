// ningine/audio — tiny procedural synth: layered SFX recipes + generative ambient music (no audio assets)
export class Audio {
  constructor() { this.ctx = null; this.muted = false; this.vol = 0.6; this._last = {}; this.music = null; }
  /** must be called from a user gesture */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext; const c = (this.ctx = new AC());
      this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.vol;
      const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; this.master.connect(comp); comp.connect(c.destination);
      // shared feedback-delay "space"
      this.wet = c.createGain(); this.wet.gain.value = 0.28; const d = c.createDelay(1); d.delayTime.value = 0.31; const fb = c.createGain(); fb.gain.value = 0.42; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
      this.wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(this.master);
      const len = c.sampleRate, buf = c.createBuffer(1, len, c.sampleRate), ch = buf.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1; this.noise = buf;
    } catch (e) { this.ctx = null; }
  }
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : this.vol, this.ctx.currentTime, 0.05); }
  _env(g, t, a, d, peak) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  /** tone: {f, f2 (glide to), type, a, d, v, wet, delay} */
  tone(o) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + (o.delay || 0), osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(o.f, t); if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a || 0.005) + (o.d || 0.2));
    this._env(g, t, o.a || 0.005, o.d || 0.2, o.v ?? 0.2); osc.connect(g); g.connect(this.master); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(this.wet); }
    osc.start(t); osc.stop(t + (o.a || 0.005) + (o.d || 0.2) + 0.05);
  }
  /** filtered noise burst: {f, f2, q, type, a, d, v, wet, delay} */
  hiss(o) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + (o.delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true; f.type = o.type || 'bandpass'; f.Q.value = o.q ?? 1; f.frequency.setValueAtTime(o.f, t); if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a || 0.005) + (o.d || 0.2));
    this._env(g, t, o.a || 0.005, o.d || 0.2, o.v ?? 0.2); s.connect(f); f.connect(g); g.connect(this.master); if (o.wet) { const w = c.createGain(); w.gain.value = o.wet; g.connect(w); w.connect(this.wet); }
    s.start(t, Math.random()); s.stop(t + (o.a || 0.005) + (o.d || 0.2) + 0.05);
  }
  /** play a named recipe (registered via define) with rate limiting */
  play(name, p = 1, v = 1) {
    if (!this.ctx || this.muted || this.sfxOff) return; const now = this.ctx.currentTime, r = this.recipes[name]; if (!r) return;
    if (this._last[name] && now - this._last[name] < (r.gap ?? 0.05)) return; this._last[name] = now; r.fn(this, p, v);
  }
  define(recipes) { this.recipes = Object.assign(this.recipes || {}, recipes); }
  /** generative ambient: scale = semitone offsets, root Hz, mood 0..1 (density) */
  startMusic({ root = 220, scale = [0, 2, 4, 7, 9], tempo = 0.5, pad = 'sine', bright = 1 } = {}) {
    this.stopMusic(); const c = this.ctx; if (!c) return; const self = this; let step = 0, alive = true; const g = c.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(0.5, c.currentTime, 1.5); g.connect(this.master); const gw = c.createGain(); gw.gain.value = 0.5; g.connect(gw); gw.connect(this.wet);
    const note = (deg, oct, dur, vol, type, at) => { const f = root * Math.pow(2, (scale[((deg % scale.length) + scale.length) % scale.length] + 12 * (oct + Math.floor(deg / scale.length))) / 12); const o = c.createOscillator(), e = c.createGain(); o.type = type; o.frequency.value = f; e.gain.setValueAtTime(0.0001, at); e.gain.exponentialRampToValueAtTime(vol, at + Math.min(0.4, dur * 0.3)); e.gain.exponentialRampToValueAtTime(0.0001, at + dur); o.connect(e); e.connect(g); o.start(at); o.stop(at + dur + 0.05); };
    const prog = [[0, 2, 4], [3, 5, 7], [1, 3, 5], [4, 6, 8]];
    const tick = () => {
      if (!alive) return; const t = c.currentTime + 0.05, bar = Math.floor(step / 8) % prog.length, ch = prog[bar];
      if (step % 8 === 0) for (const d of ch) note(d, -1, tempo * 9, 0.035, pad, t);
      if (step % 8 === 0) note(ch[0], -2, tempo * 8, 0.06, 'sine', t);
      if (Math.random() < 0.55 * bright) note(ch[(Math.random() * 3) | 0] + ((Math.random() * 3) | 0) * (Math.random() < 0.3 ? 1 : 0), Math.random() < 0.3 ? 1 : 0, tempo * 2.5, 0.045, 'triangle', t + (Math.random() < 0.3 ? tempo / 2 : 0));
      step++; self.music.timer = setTimeout(tick, tempo * 1000);
    };
    this.music = { stop() { alive = false; clearTimeout(this.timer); g.gain.setTargetAtTime(0, c.currentTime, 0.4); setTimeout(() => g.disconnect(), 2500); } }; tick();
  }
  stopMusic() { if (this.music) { this.music.stop(); this.music = null; } }
}
