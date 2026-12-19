// Materials — what a thing is made of decides what the elements can do to it: whether they cling, whether they get in, how much it keeps,
// and what it becomes once enough has gathered. A material is plain numbers; a game writes one for every kind of matter in its world
// (a seat that drinks anything, stone that lets water in slowly, timber that fire feeds on, turf, a pond) and gives it to a Vessel.
//
//   hold    how much of an element its surface carries. More than that is surplus                      量变 · the surface
//   fade    what the surface loses a second. Negative: the element grows there by itself, up to `hold` (a flame on dry timber)
//   pour    the share of a surplus that goes inside at once (0: it runs off, 1: all of it)             渗透 · the way in
//   seep    what sinks from the surface into the inside a second, and is gone from the surface
//   feeds   what an element lying on the surface drives into the inside a second without getting any less (fire eating into wood)
//   creep   how readily an element lying on it moves onto more of the same matter beside it, 0..1 (fire over turf, frost over open water)
//   store   how much the inside holds of each element
//   leak    what the inside loses a second
//   proof   an amount that arrives all at once and is smaller than this does not touch it at all (a splash beads off a finished core)
//   turns   [{el, at, to}]: with `at` of `el` inside, the thing becomes `to` (the host's word for what that is)   质变 · thresholds
//   own     the element the thing now is: it goes straight inside, and the thing lives on what it keeps of it
//   steps   [amount, …] of `own` inside: each one passed is a level gained (and lost again when it drains below)
//   spent   what the thing falls back to when none of `own` is left (null: it stays what it is)
//   only / shuns   the elements it takes at all, or will not take
// Everything that is "per element" may be one number for all, or {fire: 1, water: 0.5, _: 0} with `_` for the rest.
const NONE = Object.freeze([]);
const per = (v, d) => { if (v === undefined || v === null) return () => d; if (typeof v === 'number') return () => v; const rest = v._ ?? d; return (el) => v[el] ?? rest; };

export class Material {
  constructor(name, d = {}) {
    this.name = name; this.def = d;
    this.hold = per(d.hold, 1); this.fade = per(d.fade, 0.2); this.pour = per(d.pour, 0); this.seep = per(d.seep, 0); this.feeds = per(d.feeds, 0); this.leak = per(d.leak, 0); this.creep = per(d.creep, 0);
    this.store = d.store ?? 0; this.proof = d.proof ?? 0; this.own = d.own ?? null; this.turns = d.turns || NONE; this.steps = d.steps || NONE; this.spent = d.spent ?? null;
    this.only = d.only ? new Set(d.only) : null; this.shuns = d.shuns ? new Set(d.shuns) : null;
  }
  /** does it take this element at all? */
  takes(el) { return (!this.only || this.only.has(el)) && !(this.shuns && this.shuns.has(el)); }
  /** can this element get inside it, one way or another? */
  lets(el) { return this.takes(el) && this.store > 0 && (el === this.own || this.pour(el) > 0 || this.seep(el) > 0 || this.feeds(el) > 0); }
  /** what `el` makes of it, once enough is inside: {el, at, to}, or undefined */
  turn(el) { for (const t of this.turns) if (t.el === el) return t; return undefined; }
  /** the same matter with some of its numbers changed */
  with(name, more) { return new Material(name, { ...this.def, ...more }); }
}
export const material = (name, def) => new Material(name, def);
