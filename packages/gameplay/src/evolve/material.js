// Materials — what a thing is made of decides what the elements can do to it: whether they cling, whether they get in, how much it keeps,
// and what it becomes once enough has gathered. A material is plain numbers; a game writes one for every kind of matter in its world
// (a seat that drinks anything, stone that lets water in slowly, timber, turf, a pond, flesh) and gives it to a Vessel.
// The numbers are the only way two things differ under the elements. There is no other: nothing is told apart by what kind of thing it is.
//
//   hold    how much of an element its surface carries. More than that is surplus                      量变 · the surface
//   fade    what the surface loses a second. Never less than nothing: no element grows on anything by itself
//   pour    the share of a surplus that goes inside at once (0: it runs off, 1: all of it)             渗透 · the way in
//   seep    what sinks from the surface into the inside a second, and is gone from the surface
//   pass    how much of what clings to it it hands on, each round, to whatever touches it (and is then without)   传递 · contact
//   conduct how far beyond itself (metres) it carries an element across a gap to the next thing that carries it — while what that element runs
//           through lies on it, or it is made of that (elements/reactions.js: RUNS — a wet thing and lightning). 0: it never does
//   brim    how much of an element has to lie on it before it hands any on (an ember in the grass is not yet a grass fire). Never less than a trace
//   wear    how fast a pair that lies together on it, or in it, wears ({burning: 5}: dry grass is gone in seconds, a beam takes a minute). 1: as the table says
//   bears   a liquid only: what makes it firm enough to stand on: {el: at least so much of it lies there}, or below nothing: it is firm once there is less than that of it
//           ({frozen: 0.2}: a river with ice on it; {fire: -0.4}: melt with the heat gone out of it)
//   store   how much the inside holds of each element. What gets in and finds no room at all comes straight back out onto the surface
//   leak    what the inside loses a second
//   proof   an amount that arrives all at once and is smaller than this does not touch it at all (a splash beads off a finished core) —
//           however it comes: rain and a river are held to it like a shot
//   made    {element: amount}: what it is made of — this lies inside it from the first (the grass in turf, the wood in timber), or, if the matter
//           has no inside (no store), open on its surface, where everything can get at it (a river, a pool, a sheet of ice). It is all the element a
//           thing ever has of its own: when fire has turned the wood of a beam to flame, there is no more — unless it is a source, and wells
//   turns   [{el, at, to}]: with `at` of `el` inside, the thing becomes `to` (the host's word for what that is)   质变 · thresholds
//   own     the element the thing is: it goes straight inside, and the thing lives on what it keeps of it
//   steps   [amount, …] of `own` inside: each one passed is a level gained (and lost again when it drains below)
//   spent   what the thing falls back to when none of `own` is left (null: it stays what it is)
//   only / shuns   the elements it takes at all, or will not take
//   source  true: a thing of this matter is a source of its `own` element (evolve/exchange.js: Source) — it brings that element forth out of
//           nothing. This is the one privilege there is, and it has to be written here to be had; anything else only carries elements or turns
//           one into another
//   wells   a source only: how much of its own element comes forth in it again a second, until it is full of it (a spring fills, a brazier flares up
//           again, a creature of fire is soon alight once more). See Exchange.sourceOf
// Everything that is "per element" may be one number for all, or {fire: 1, water: 0.5, _: 0} with `_` for the rest.
const NONE = Object.freeze([]), NOTHING = Object.freeze({});
const per = (v, d) => { if (v === undefined || v === null) return () => d; if (typeof v === 'number') return () => v; const rest = v._ ?? d; return (el) => v[el] ?? rest; };
const least = (v) => (v === undefined || v === null ? 0 : typeof v === 'number' ? v : Math.min(...Object.values(v)));
const most = (v) => (v === undefined || v === null ? 0 : typeof v === 'number' ? v : Math.max(0, ...Object.values(v)));

export class Material {
  constructor(name, d = {}) {
    if (d.feeds !== undefined || least(d.fade) < 0) throw new Error(`material ${name}: nothing makes an element but a source — an element that grows on it has to come of what it is made of (made), or of a source`);
    if (d.source && !d.own) throw new Error(`material ${name}: a source is a source of its own element — say which (own)`);
    if (d.wells && !d.source) throw new Error(`material ${name}: nothing makes an element but a source — only a source wells (source)`);
    this.name = name; this.def = d;
    this.hold = per(d.hold, 1); this.fade = per(d.fade, 0.2); this.pour = per(d.pour, 0); this.seep = per(d.seep, 0); this.pass = per(d.pass, 0.5); this.leak = per(d.leak, 0); this.conduct = per(d.conduct, 0); this.brim = per(d.brim, 0); this.wear = d.wear || NOTHING; this.bears = d.bears || null;
    this.store = per(d.store, 0); this.deep = most(d.store) > 0; this.made = d.made || NOTHING;
    this.proof = d.proof ?? 0; this.own = d.own ?? null; this.turns = d.turns || NONE; this.steps = d.steps || NONE; this.spent = d.spent ?? null; this.source = !!d.source; this.wells = d.wells ?? 0;
    this.only = d.only ? new Set(d.only) : null; this.shuns = d.shuns ? new Set(d.shuns) : null;
  }
  /** does it take this element at all? */
  takes(el) { return (!this.only || this.only.has(el)) && !(this.shuns && this.shuns.has(el)); }
  /** can this element get inside it and stay there? */
  lets(el) { return this.takes(el) && this.store(el) > 0 && (el === this.own || this.pour(el) > 0 || this.seep(el) > 0); }
  /** can it carry this element — on its surface, or (inside: true) within? What it cannot carry, a meeting on it leaves to the world */
  carries(el, inside = false) { return this.takes(el) && (inside ? this.store(el) : this.hold(el)) > 0; }
  /** is it firm, with `lies` ({element: units}) on it? */
  firm(lies) { const B = this.bears; if (B) for (const el in B) { const v = lies[el] || 0; if (B[el] < 0 ? v < -B[el] : v >= B[el]) return true; } return false; }
  /** what `el` makes of it, once enough is inside: {el, at, to}, or undefined */
  turn(el) { for (const t of this.turns) if (t.el === el) return t; return undefined; }
  /** the same matter with some of its numbers changed */
  with(name, more) { return new Material(name, { ...this.def, ...more }); }
}
export const material = (name, def) => new Material(name, def);
