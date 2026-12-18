// Combination — two things put together make a third. A recipe book is a list of rules; a rule says which pairs it takes and what comes of them.
// Nothing here knows what a thing is: a game names its kinds, tags and prices them, and writes the rules. The same book answers a piece dropped
// onto another on a battlefield, an element soaking into a piece, and a blueprint drawn up beforehand (see blueprint.js, soak.js).
//
// Terms — whatever can go into a combination, written as a string:
//   'block'        a kind of piece (an atom: the game's catalogue describes it)
//   '@fire'        an element (elem('fire')); an element is only ever added to something, it is never the thing added to
//   'fire+volt'    a compound: what a rule made of 'fire' and 'volt' when it gave the result no name of its own.
//                  'a+b+@c' reads ((a+b)+@c); a compound that is itself the thing added goes in brackets: 'a+(b+c)'
// Selectors — what one side of a rule takes:
//   'block' | '@fire'   exactly that term       '#core'  any piece tagged core       '@'  any element       '*'  any piece
//   [sel, sel, …]       any of these            (term, info) => bool   a test of your own
// The more exactly a rule names a pair, the sooner it is chosen; among equals, the one written first.
// Names — a compound may be given a name of its own (book.name('seat+@fire', 'fire')). From then on the book calls it that wherever it turns up,
// and the name is a term like any other: its definition is still what the rule makes of the two, and `spell` tells how it is put together.
// This is how a game's ready-made things become blueprints of simpler ones without anybody having to learn new names for them.

/** an element as a term */
export const elem = (el) => '@' + el;
export const isElem = (term) => typeof term === 'string' && term.charCodeAt(0) === 64;
/** the element a term stands for (null for a piece) */
export const elemOf = (term) => (isElem(term) ? term.slice(1) : null);

/** the compound of `base` with `add` */
export const join = (base, add) => base + '+' + (isCompound(add) ? '(' + add + ')' : add);
/** where the last addition of a compound starts: the '+' that is inside no bracket, counted from the right (-1: not a compound) */
function cut(term) { let depth = 0; for (let i = term.length - 1; i > 0; i--) { const c = term[i]; if (c === ')') depth++; else if (c === '(') depth--; else if (c === '+' && depth === 0) return i; } return -1; }
export const isCompound = (term) => cut(term) > 0;
/** a compound taken apart into [base, add]; null for an atom */
export function split(term) { const i = cut(term); if (i < 0) return null; let add = term.slice(i + 1); if (add[0] === '(' && add[add.length - 1] === ')') add = add.slice(1, -1); return [term.slice(0, i), add]; }
/** every atom a term is made of, in the order they went in */
export function atoms(term, out = []) { const s = split(term); if (!s) out.push(term); else { atoms(s[0], out); atoms(s[1], out); } return out; }

const NONE = Object.freeze([]);
/** how exactly a selector names `term` (0: any … 4: by name), or -1 if it does not take it */
function fit(sel, term, info) {
  if (typeof sel === 'function') return sel(term, info) ? 1 : -1;
  if (Array.isArray(sel)) { let best = -1; for (const s of sel) best = Math.max(best, fit(s, term, info)); return best; }
  if (sel === '*') return isElem(term) ? -1 : 0;
  if (sel === '@') return isElem(term) ? 0 : -1;
  if (sel[0] === '#') return !isElem(term) && (info.tags || NONE).includes(sel.slice(1)) ? 2 : -1;
  return sel === term ? 4 : -1;
}

export class Recipes {
  /**
   * describe(term) → what the game knows of an atom, a piece or an element: {tags?: [...], cost?: n, …anything}; nothing if there is no such thing.
   * Whatever it returns is handed to the rules' own functions as the `info` of that term.
   */
  constructor({ describe }) { this.describe = describe; this.rules = []; this._info = new Map(); this._hit = new Map(); this._name = new Map(); this._spelt = new Map(); }
  /** call the compound `spelling` (a base and one addition, each an atom, a name or a compound) by `name` from now on */
  name(spelling, name) { const c = this.norm(spelling); this._name.set(c, name); this._spelt.set(name, c); this._hit.clear(); this._info.clear(); return this; }
  /** a term as the book writes it: every part that has a name, called by it */
  norm(term) { const s = split(term); if (!s) return term; const j = join(this.norm(s[0]), this.norm(s[1])); return this._name.get(j) || j; }
  /** the two things a term is made of, [base, add] (each as the book writes it) — for a name, what it stands for; null for an atom */
  parts(term) { return split(this._spelt.get(term) || term); }
  /** a term written out in atoms alone, every name taken apart */
  spell(term) { const s = this.parts(this.norm(term)); return s ? join(this.spell(s[0]), this.spell(s[1])) : term; }
  /**
   * Write a rule: {base, add, out?, fee?, need?, ordered?, when?, make?, id?, …}
   *   base, add   selectors: what must already stand there, and what is put to it
   *   out         what comes of it: a term, or (base, add, baseInfo, addInfo) => term. Left out, the result is the compound of the two
   *   fee         what the work costs on top of the thing added (a number, or (baseInfo, addInfo) => number; may be negative)
   *   need        for an element: how much of it must soak in before this happens of its own accord in the world (see soak.js).
   *               Left out, it never does: the rule then only answers a deliberate act
   *   ordered     the pair is only taken this way round. Otherwise two pieces may meet either way; `base` and `add` are then told as the rule names them
   *   when        (baseInfo, addInfo, base, add) => bool: a last word on whether the pair is taken
   *   make        (baseInfo, addInfo, match) => the info of a compound result: how the game builds the definition of a thing that has no entry in its catalogue.
   *               A result may set `tags` and `cost`; left out, a compound has no tags and costs what went into it.
   *               The same goes for a compound that has been given a name: a name only says what to call it
   * Anything else on the rule (a name, a text) is carried along untouched.
   */
  rule(r) { r.id = r.id ?? 'r' + this.rules.length; this.rules.push(r); this._hit.clear(); this._info.clear(); return this; }

  /** what is known of a term: the catalogue's entry for an atom, the made-up one for a compound (undefined if no rule makes it) */
  info(term) {
    if (typeof term !== 'string' || !term) return undefined;
    let d = this._info.get(term); if (d !== undefined) return d || undefined;
    const t = this.norm(term); if (t !== term) { d = this.info(t); this._info.set(term, d || null); return d; }
    d = this.describe(term);
    if (!d) { const s = this.parts(term), m = s && this._pair(s[0], s[1]); if (m && m.out === term) d = this._made(m); }
    this._info.set(term, d || null); return d || undefined;
  }
  _made(m) {
    const a = this.info(m.base), b = this.info(m.add), made = m.rule.make ? m.rule.make(a, b, m) : {};
    return { ...made, term: m.out, base: m.base, add: m.add, rule: m.rule, tags: made.tags || NONE, cost: made.cost ?? Math.max(0, (a.cost || 0) + (b.cost || 0) + m.fee) };
  }
  /** every atom that goes into a term, names taken apart */
  atoms(term) { return atoms(this.spell(term)); }
  /** what a term costs to put down from nothing */
  cost(term) { const d = this.info(term); return d ? d.cost || 0 : 0; }

  /**
   * What putting `add` to `base` makes: {out, rule, base, add, fee, cost, swapped} — `cost` is what the addition comes to (the thing added, plus the fee).
   * null if no rule takes the pair.
   */
  combine(base, add) {
    if (isElem(base)) { if (isElem(add)) return null; return this.combine(add, base); }
    const key = base + '|' + add; let m = this._hit.get(key); if (m !== undefined) return m;
    m = this._pair(this.norm(base), this.norm(add));
    if (m && !this.info(m.out)) m = null;   // a result nobody can describe is no result
    this._hit.set(key, m); return m;
  }
  _pair(base, add) {
    const A = this.info(base), B = this.info(add); if (!A || !B) return null;
    let best = null, bs = -1, swapped = false;
    for (const r of this.rules) {
      for (let way = 0; way < 2; way++) {
        if (way && (r.ordered || isElem(add))) break;
        const x = way ? add : base, y = way ? base : add, X = way ? B : A, Y = way ? A : B, s1 = fit(r.base, x, X); if (s1 < 0) continue; const s2 = fit(r.add, y, Y); if (s2 < 0) continue;
        if (s1 + s2 <= bs) continue; if (r.when && !r.when(X, Y, x, y)) continue;
        best = r; bs = s1 + s2; swapped = !!way; break;
      }
    }
    if (!best) return null;
    const r = best, b = swapped ? add : base, a = swapped ? base : add, Bi = swapped ? B : A, Ai = swapped ? A : B;
    let out = typeof r.out === 'function' ? r.out(b, a, Bi, Ai) : r.out ?? join(b, a); if (!out) return null; out = this.norm(out);
    const fee = typeof r.fee === 'function' ? r.fee(Bi, Ai) : r.fee || 0;
    return { out, rule: r, base: b, add: a, fee, cost: Math.max(0, (B.cost || 0) + fee), swapped };
  }
  /** of `terms`, the ones that can be put to `base`, each with what it would make */
  options(base, terms) { const out = []; for (const t of terms) { const m = this.combine(base, t); if (m) out.push(m); } return out; }
  /** does anything in `terms` go with `base`? */
  takes(base, terms) { for (const t of terms) if (this.combine(base, t)) return true; return false; }

  /**
   * Everything that can be made from `stock` (pieces and elements) by adding one thing from stock at a time, up to `depth` additions:
   * Map of term → {base, add, rule, depth} for the first way found to make it. The stock itself is not listed.
   */
  reach(stock, depth = 2) {
    const found = new Map(), pieces = stock.filter((t) => !isElem(t)); let edge = pieces;
    for (let d = 1; d <= depth && edge.length; d++) {
      const next = [];
      for (const base of edge) for (const add of stock) { const m = this.combine(base, add); if (!m || found.has(m.out) || pieces.includes(m.out)) continue; found.set(m.out, { base: m.base, add: m.add, rule: m.rule, depth: d }); next.push(m.out); }
      edge = next;
    }
    return found;
  }
}
