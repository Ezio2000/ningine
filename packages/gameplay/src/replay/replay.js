// Replay — a session's frame lengths and the player's deeds, held in memory, and the same session run again from them.
// Nothing is filmed: the world is deterministic, so the same frames and the same deeds give the same battle. Every so often the recorder notes
// a fingerprint of the state, and the re-run is held against it.

/** frames between two fingerprints */
export const CHECK = 128;

export class Recorder {
  /** fingerprint(world) → number: a hash of the state the session hangs on (see StateHash) */
  constructor(world, fingerprint) { this.g = world; this.fingerprint = fingerprint; this.frames = []; this.deeds = []; this.checks = []; }
  deed(c) { this.deeds.push([this.frames.length, c]); }
  frame(dt) { this.frames.push(dt); if (this.frames.length % CHECK === 0) this.checks.push(this.fingerprint(this.g)); }
  /** the finished recording: frames (seconds each), deeds ([frame, deed] in order), checks, and whatever the game wants kept with it */
  finish(extra = {}) { const { frames, deeds, checks } = this; return { ...extra, frames, deeds, checks }; }
}

/**
 * Plays a recording: the engine's clock while it runs (see Engine). Between two recorded frames the world stands still and only the view moves,
 * so any speed steps through exactly the frames that were recorded. Going back means starting over: `reopen` must put a fresh world on stage and return it.
 * `fingerprint(world)`: the same function the recording was made with; `game.perform(deed)` carries a recorded deed out.
 * `drift`: the second at which the battle was first seen to differ from the recorded one (null: it never did).
 */
export class Playback {
  constructor(rec, { reopen, change, fingerprint }) {
    this.rec = rec; this.fingerprint = fingerprint; const F = rec.frames, at = (this.at = new Float64Array(F.length + 1)); for (let i = 0; i < F.length; i++) at[i + 1] = at[i] + F[i];
    this.reopen = reopen; this.change = change; this.game = null; this.speed = 1; this.playing = true; this.goal = null; this.drift = null; this._rewind();
  }
  _rewind() { this.i = 0; this.d = 0; this.lead = 0; }
  get time() { return this.at[this.i]; }
  get duration() { return this.at[this.rec.frames.length]; }
  get done() { return this.i >= this.rec.frames.length; }
  get seeking() { return this.goal !== null; }
  /** how far a seek has come, 0..1 */
  get progress() { return this.goal === null ? 1 : this.restart ? 0 : (this.i - this.from) / Math.max(1, this.goal - this.from); }
  play(on = !this.playing) { if (on && this.done) this.seek(0); this.playing = on; this.change(); }
  stop() { this.goal = null; this.playing = false; this.change(); }
  seek(t) {
    let a = 0, b = this.rec.frames.length; while (a < b) { const m = (a + b) >> 1; if (this.at[m] < t) a = m + 1; else b = m; }
    this.goal = a; this.restart = a < this.i; this.from = this.restart ? 0 : this.i; this.wait = 2; this.change();   // two frames for the screen to say so before the work starts
  }
  _step(eng, share) {
    const { frames, deeds, checks } = this.rec, g = this.game; while (this.d < deeds.length && deeds[this.d][0] === this.i) g.perform(deeds[this.d++][1]);
    const dt = eng.advance(frames[this.i++], share);
    if (this.i % CHECK === 0 && this.drift === null && this.fingerprint(g) !== checks[this.i / CHECK - 1]) { this.drift = this.time; this.change(); }
    return dt;
  }
  frame(realDt, eng) {
    let dt = 0;
    if (this.seeking) {
      if (this.wait-- > 0) return 0;
      if (this.restart) { this.restart = false; this.game = this.reopen(); this._rewind(); return 0; }
      const t0 = performance.now(); while (this.i < this.goal && performance.now() - t0 < 24) { const n = Math.min(this.goal, this.i + 8); while (this.i < n) dt += this._step(eng, 1 / 60); }
      if (this.i >= this.goal) { this.goal = null; this.lead = 0; if (this.done) this.playing = false; this.change(); } return dt;
    }
    if (!this.playing) return 0;
    const F = this.rec.frames; let k = this.i; this.lead += realDt * this.speed; while (k < F.length && this.lead >= F[k]) this.lead -= F[k++];
    const share = realDt / (k - this.i || 1); while (this.i < k) dt += this._step(eng, share);
    if (this.done) { this.playing = false; this.change(); } return dt;
  }
}
