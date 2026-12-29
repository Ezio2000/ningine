// Web Audio mixer. The clock for every fade, retrigger and loop is the audio device, independent of simulation speed.
function gain(to, value = 1) { const g = to.context.createGain(); g.gain.value = value; g.connect(to); return g; }
function fade(node, value, seconds) {
  const p = node.gain, now = node.context.currentTime;
  const current = p.value; p.cancelScheduledValues(now); p.setValueAtTime(current, now);
  p.linearRampToValueAtTime(value, now + seconds);
}

// Keep one previous score for alternating scenes. A late decode may never replace a newer selection.
class Loop {
  constructor(audio, to, remember) {
    this.audio = audio; this.out = gain(to); this.remember = remember; this.positions = new Map();
    this.target = this.current = this.previous = this.request = null;
  }
  async set(clip, level = 1) {
    if (this.level !== level) { this.level = level; fade(this.out, level, 0.35); }
    if (clip === this.target) return;
    this.target = clip; this.request?.abort(); this.request = null;
    if (!clip) { this.retire(0.25); return; }
    if (this.current?.clip === clip) return;
    const request = (this.request = new AbortController());
    const buffer = this.previous?.clip === clip ? this.previous.buffer : await this.audio.load(clip.src, request.signal);
    if (request.signal.aborted) return;
    this.request = null;
    if (!buffer) { this.target = null; this.retire(0.5); return; }
    this.retire(0.9);
    const c = this.audio.ctx, source = c.createBufferSource(), bus = gain(this.out, 0), offset = this.positions.get(clip) || 0;
    source.buffer = buffer; source.loop = true; source.connect(bus); source.start(c.currentTime, offset);
    this.current = { clip, source, bus, started: c.currentTime - offset };
    fade(bus, 1, 1.1);
  }
  retire(seconds) {
    if (!this.current) return;
    const { clip, source, bus, started } = this.current, now = this.audio.ctx.currentTime;
    this.positions.set(clip, (now - started + seconds) % source.buffer.duration);
    if (this.remember) this.previous = { clip, buffer: source.buffer };
    this.current = null;
    fade(bus, 0, seconds); source.stop(now + seconds); source.onended = () => bus.disconnect();
  }
}

export class Audio {
  constructor({ baseURL = '' } = {}) {
    this.baseURL = baseURL; this.ctx = null; this.muted = this.hidden = this.sfxOff = false;
    this.voices = new Set(); this.last = new Map(); this.recipes = {}; this.banks = new Map(); this.pending = null;
  }
  /** a pack of effects: one file, and what is where in it. There may be several; a name defined again is the later one's */
  define(src, recipes) { this.banks.set(src, { buffer: null, loading: null }); for (const k in recipes) this.recipes[k] = { ...recipes[k], bank: src }; }
  /** (while a pack is on its way) resolves once every pack is in */
  get loading() { const L = [...this.banks.values()].filter((b) => b.loading).map((b) => b.loading); return L.length ? Promise.all(L) : null; }
  async load(src, signal) {
    try {
      const r = await fetch(this.baseURL + src, { signal });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = await r.arrayBuffer();
      if (signal?.aborted) return null;
      // Bound decoded stereo memory on high sample rate devices. This context never produces sound.
      const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
      const decoder = OC ? (this.decoder ||= new OC(2, 1, 32000)) : this.ctx;
      return decoder ? await decoder.decodeAudioData(data) : null;
    } catch (err) { if (!signal?.aborted) console.warn('Audio unavailable:', src, err); return null; }
  }
  /** Predecode just the effects before the first tap. No live context until a user gesture. */
  prepare() {
    if (this.sfxOff || !(window.AudioContext || window.webkitAudioContext)) return;
    if (!this.ctx && !(window.OfflineAudioContext || window.webkitOfflineAudioContext)) return;
    for (const [src, b] of this.banks) if (!b.buffer && !b.loading) b.loading = this.load(src).then((buffer) => { b.buffer = buffer; b.loading = null; });
    return this.loading;
  }
  unlock() {
    if (this.hidden) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      try {
        const c = new AC(), comp = c.createDynamicsCompressor();
        comp.threshold.value = -10; comp.knee.value = 12; comp.ratio.value = 6; comp.release.value = 0.22; comp.connect(c.destination);
        this.master = gain(comp, this.muted ? 0 : 0.9); this.effects = gain(this.master); this.score = gain(this.master);
        this.music = new Loop(this, this.score, true); this.ambience = new Loop(this, this.effects, false); this.ctx = c;
      } catch { return; }
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
    this.prepare();
  }
  setHidden(hidden) {
    this.hidden = hidden;
    if (!this.ctx) return;
    if (hidden) { this.clearSfx(); this.ctx.suspend().catch(() => {}); }
    else this.ctx.resume().catch(() => {});
  }
  setMuted(on) {
    if (this.muted === on) return;
    this.muted = on; if (on) this.clearSfx();
    if (this.ctx) fade(this.master, on ? 0 : 0.9, 0.04);
  }
  setLevels(music, sfx) {
    this.sfxOff = !sfx;
    if (!this.ctx) return;
    if (this.musicLevel !== music) { this.musicLevel = music; fade(this.score, music, 0.04); }
    if (this.sfxLevel !== sfx) { this.sfxLevel = sfx; fade(this.effects, sfx, 0.04); if (!sfx) this.clearSfx(); else this.prepare(); }
  }
  stopVoice(voice) {
    this.voices.delete(voice); fade(voice.bus, 0, 0.015); voice.source.stop(this.ctx.currentTime + 0.016);
  }
  clearSfx() {
    this.pending = null; this.last.clear();
    for (const voice of this.voices) this.stopVoice(voice);
  }
  play(name, pitch = 1, volume = 1, pan = 0) {
    const c = this.ctx, r = this.recipes[name];
    if (!c || !r || this.muted || this.hidden || this.sfxOff) return;
    const bank = this.banks.get(r.bank);
    if (!bank.buffer) {
      // The first tap can race the preload. Keep only the latest foreground cue for a very short time.
      if (r.priority && bank.loading) {
        const cue = (this.pending = { time: performance.now() });
        bank.loading.then(() => { if (this.pending === cue && bank.buffer && performance.now() - cue.time < 150) this.play(name, pitch, volume, pan); });
      }
      return;
    }
    const now = c.currentTime, n = this.voices.size;
    if (now - (this.last.get(name) ?? -Infinity) < r.gap || (!r.priority && n >= 10)) return;
    if (n >= 16) {
      const oldest = this.voices.values().next().value;
      this.stopVoice(Array.from(this.voices).find((v) => !v.priority) || oldest);
    }
    this.last.set(name, now);
    // Leave headroom for foreground cues. Slightly vary repeated impacts without touching a game's RNG.
    const source = c.createBufferSource(), level = r.priority ? 1 : 1 / Math.sqrt(1 + n * 0.23);
    source.buffer = bank.buffer; source.playbackRate.value = pitch * (r.priority ? 1 : 0.96 + Math.random() * 0.08);
    const bus = gain(this.effects, r.volume * volume * level), voice = { source, bus, priority: r.priority }; this.voices.add(voice);
    if (pan && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; source.connect(p); p.connect(bus); }
    else source.connect(bus);
    source.onended = () => { this.voices.delete(voice); bus.disconnect(); };
    source.start(now, r.start / 1000, r.duration / 1000);
  }
  startMusic(clip, level) { return this.music?.set(clip, level); }
  stopMusic() { return this.music?.set(null); }
  setAmbience(clip, level) { return this.ambience?.set(clip, level); }
}
