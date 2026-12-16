// Replay of the battle just fought — its frame lengths and the player's deeds, held in memory, and the same battle run again from them.
// Nothing is filmed and nothing is stored: the recording goes when the battle is left. Every so often the recorder notes a fingerprint of the state, and the re-run is held against it.

/** frames between two fingerprints */
const CHECK = 128;

const _f = new Float64Array(1), _u = new Uint32Array(_f.buffer);
/** a hash over the exact bits of the state a battle hangs on: random numbers, purse, lamp, and where everyone stands */
export function fingerprint(g) {
  let h = 0x811c9dc5; const add = (...nums) => { for (const x of nums) { _f[0] = x; h = Math.imul(h ^ _u[0], 0x01000193); h = Math.imul(h ^ _u[1], 0x01000193); } };
  add(g.rng.s, g.time, g.mana, g.lamp, g.wave, g.nextId, g.projectiles.length, g.fields.list.length);
  for (const e of g.enemies) add(e.id, e.pos.x, e.pos.y, e.pos.z, e.hp, e.stunT, e.dead ? 1 : 0);
  for (const p of g.pieces) add(p.id, p.pos.x, p.pos.y, p.pos.z, p.body.quat.w, p.hp, p.cd);
  for (const s of g.seeds) add(s.id, s.body.pos.x, s.body.pos.y, s.body.pos.z);
  return h >>> 0;
}

export class Recorder {
  constructor(game) { this.g = game; this.frames = []; this.deeds = []; this.checks = []; }
  deed(c) { this.deeds.push([this.frames.length, c]); }
  frame(dt) { this.frames.push(dt); if (this.frames.length % CHECK === 0) this.checks.push(fingerprint(this.g)); }
  /** the finished recording: frames (seconds each), deeds ([frame, deed] in order), checks, and what the battle came to */
  finish(stars) { const { g, frames, deeds, checks } = this; return { def: g.def, stars, frames, deeds, checks, report: g.log.report(), moments: g.log.highlights() }; }
}

/**
 * Plays a recording: the engine's clock while it runs (see Engine). Between two recorded frames the world stands still and only the view moves,
 * so any speed steps through exactly the frames that were recorded. Going back means starting over: `reopen` must put a fresh battle on stage and return it.
 * `drift`: the second at which the battle was first seen to differ from the recorded one (null: it never did).
 */
export class Playback {
  constructor(rec, { reopen, change }) {
    this.rec = rec; const F = rec.frames, at = (this.at = new Float64Array(F.length + 1)); for (let i = 0; i < F.length; i++) at[i + 1] = at[i] + F[i];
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
    if (this.i % CHECK === 0 && this.drift === null && fingerprint(g) !== checks[this.i / CHECK - 1]) { this.drift = this.time; this.change(); }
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
