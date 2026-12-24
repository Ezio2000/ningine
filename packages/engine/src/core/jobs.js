// ningine/core/jobs — work that can wait, done a few milliseconds at a time between frames: a generator is advanced until the frame's allowance is spent. Whoever needs a result
// before its turn comes calls finish(), and only then is it waited for. Nothing a battle hangs on may be done here: how far a job has got depends on the machine
export class Jobs {
  constructor() { this.list = []; }
  /** steps: an iterator (or a function that makes one, or does it all at once); done(value) once it has run out → the job. soon: somebody is looking at the empty place it will fill, so it goes before those nobody waits for */
  add(steps, done = null, soon = false) { const j = { it: null, make: steps, done, value: undefined, over: false, soon }, i = soon ? this.list.findIndex((o) => !o.soon) : -1; if (i < 0) this.list.push(j); else this.list.splice(i, 0, j); return j; }
  _step(j) { if (!j.it) { const r = typeof j.make === 'function' ? j.make() : j.make; j.it = r && r.next ? r : [][Symbol.iterator](); if (!(r && r.next)) j.value = r; } const s = j.it.next(); if (s.done) { j.over = true; if (s.value !== undefined) j.value = s.value; if (j.done) j.done(j.value); } return j.over; }
  /** go on with what is waiting for about `ms` milliseconds */
  run(ms) { const t = performance.now(); while (this.list.length) { const j = this.list[0]; if (this._step(j)) this._drop(j); if (performance.now() - t >= ms) break; } }
  /** this one is needed now → its value */
  finish(j) { while (!j.over) this._step(j); this._drop(j); return j.value; }
  _drop(j) { const i = this.list.indexOf(j); if (i >= 0) this.list.splice(i, 1); }
  clear() { this.list.length = 0; }
}
