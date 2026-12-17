// Credit — who answers for what happens. Whoever hands the turn to something (the frame loop, a shot, a patch of fire, a reaction) wraps it in as(),
// and every blow, shove and stun inside is put down to that name. It only keeps a name: it never touches the battle, so a watched battle and a replayed one unfold alike.
export class Credit {
  constructor() { this.who = null; this.rx = null; }
  /** who answers for `src`; undefined for things that only pass a blow on (the current name then stands). Games override this with their own rules */
  creditOf(src) { return src || undefined; }
  /** run fn with everything in it credited to `src` (and to reaction `rx`, when given) */
  as(src, rx, fn) { const w = this.who, r = this.rx, c = this.creditOf(src); if (c !== undefined) this.who = c; if (rx !== undefined) this.rx = rx; try { return fn(); } finally { this.who = w; this.rx = r; } }
}
