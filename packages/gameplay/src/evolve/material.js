// A material describes capacity, transport and thresholds. No rate can manufacture an element.
import { Source } from './vessel.js';

const NONE = Object.freeze([]);
function coefficient(n, max = Infinity) {
  if (!Number.isFinite(n) || n < 0 || n > max) throw new RangeError('Invalid material coefficient: ' + n);
  return n;
}
function per(v, fallback, max = Infinity) {
  const check = (n) => coefficient(n, max);
  if (v == null || typeof v === 'number') { const n = check(v ?? fallback); return () => n; }
  const values = new Map(Object.entries(v).map(([el, n]) => [el, check(n)]));
  const rest = values.get('_') ?? fallback;
  return (el) => values.get(el) ?? rest;
}

export class Material {
  constructor(name, d = {}) {
    if ('feeds' in d) throw new Error('Use seep for transport, or declare a source');
    this.name = name; this.def = d;
    this.hold = per(d.hold, 1); this.fade = per(d.fade, 0.2);
    this.pour = per(d.pour, 0, 1); this.seep = per(d.seep, 0); this.leak = per(d.leak, 0);
    this.creep = per(d.creep, 0, 1);
    this.give = per(d.give, 0);             // total budget per contact round
    this.reserve = per(d.reserve, 0);       // how much clings too tightly to pass on
    this.conduct = per(d.conduct, 0);       // extra reach when wet
    this.attraction = per(d.attraction, 0);
    this.exposure = per(d.exposure, 0);     // damage per unit accepted
    this.freezeScale = coefficient(d.freezeScale ?? 1);
    this.wet = coefficient(d.wet ?? 0);                  // intrinsic moisture
    this.warmth = coefficient(d.warmth ?? 0);            // radius warmed by fire held here
    this.start = coefficient(d.start ?? 0);              // minimum to form a new patch
    this.store = coefficient(d.store ?? 0); this.proof = coefficient(d.proof ?? 0); this.own = d.own ?? null;
    this.turns = d.turns || NONE; this.steps = d.steps || NONE; this.spent = d.spent ?? null;
    this.intake = per(d.intake, 1, 1);
    for (const source of [d.shot, d.fuel]) {
      if (source != null && !(source instanceof Source)) throw new TypeError('Expected a declared source');
    }
    this.fuel = d.fuel ?? null;             // declared source per second while its element is present
    this.shot = d.shot ?? null;             // declared source per discharge
    Object.freeze(this);
  }
  takes(el) { return this.intake(el) > 0; }
  lets(el) { return this.takes(el) && this.store > 0 && (this.pour(el) > 0 || this.seep(el) > 0); }
  turn(el) { return this.turns.find((t) => t.el === el); }
  with(name, more) { return new Material(name, { ...this.def, ...more }); }
}
export const material = (name, def) => new Material(name, def);
