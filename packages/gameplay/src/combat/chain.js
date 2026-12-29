// Chain — what led to what. Everything of note that happens is an event, and an event remembers what it came of: whose fire that was, what it lit, whose sparks flew on, what went off
// for it. Where Credit keeps a name (who answers for this), a chain keeps the story. It is only ever told: nothing a battle hangs on may read it.
//
// An event comes about in the course of another (`in`: whoever hands the turn to something wraps it), or by something that was already lying there — an element remembers the event
// that put it where it is (a host's `laid`: {element: event}), and two that meet are both the cause of what comes of it. Of several causes the one with the longer story is told.
// A thing that has already happened to the same one in the same story is no news: it goes round in a circle, and the story gets no longer by it. Nor is it news when it only goes on from one
// piece of a thing to the next (`kin`: what a host is a piece of — a fire that runs over the grass is one fire, however many squares of it burn).
const ORIGIN = { x: 0, y: 0, z: 0 };
export class Chain {
  /** clock(): the battle's time. o.heard(event): called as each event comes about · o.memory: how far back a repetition is looked for */
  constructor(clock = () => 0, { heard = null, memory = 16 } = {}) { this.clock = clock; this.heard = heard; this.memory = memory; this.now = null; this.best = null; this.count = 0; }
  /** run fn in the course of `e`: whatever comes about in there came of it */
  in(e, fn) { const was = this.now; this.now = e || null; try { return fn(); } finally { this.now = was; } }
  /** of some events (or nothing), the one with the longest story behind it */
  deeper(...of) { let best = null; for (const e of of) if (e && (!best || e.n > best.n)) best = e; return best; }
  /** what something that comes from `src` came of: src is an event itself, or a thing that remembers what put `el` on it, or neither — then it is what is under way */
  of(src, el) { if (src && src.isEvent) return src; const l = src && src.laid && src.laid[el]; return l || this.now; }
  /**
   * `what` happens to `who` (anything with a pos). of: what it came of, besides what is under way.
   * → the event {what, who, x, y, z, t, data, from, n: how many turns the story has taken, itself included — the same thing happening at once to the next one, and the next, is one turn};
   * if it is no news, the one it would have come of
   */
  note(what, who, data = null, ...of) {
    const from = this.deeper(this.now, ...of); const kin = who && who.kin; for (let e = from, k = 0; e && k < this.memory; e = e.from, k++) if (e.what === what && (e.who === who || (kin && e.who && e.who.kin === kin))) return from;
    const p = (who && who.pos) || ORIGIN, e = { isEvent: true, what, who, x: p.x, y: p.y, z: p.z, t: this.clock(), data, from, n: from ? from.n + (from.what === what ? 0 : 1) : 1 }; this.count++;
    if (!this.best || e.n > this.best.n) this.best = e; if (this.heard) this.heard(e); return e;
  }
  /** the whole story up to an event, first things first */
  path(e = this.best) { const out = []; for (; e; e = e.from) out.push(e); return out.reverse(); }
}
