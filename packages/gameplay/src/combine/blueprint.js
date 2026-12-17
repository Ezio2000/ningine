// Blueprints — a combination worked out ahead of time: a base and what is put to it, in order. Working one out asks the recipe book the very
// questions that stacking the same things in the field asks, one addition at a time, so whatever can be drawn up can be built by hand and the
// other way round. The Bench is a blueprint being put together: it knows what the stock on hand can still add, and what the whole would make.
import { split, join, atoms, isElem } from './recipes.js';

export class Blueprint {
  constructor(base = null, adds = []) { this.base = base; this.adds = adds.slice(); }
  /** the blueprint a compound term spells: 'fire+volt+@ice' → fire, then volt, then @ice. An atom is a blueprint with nothing added */
  static of(term) { const adds = []; let t = term, s; while ((s = split(t))) { adds.unshift(s[1]); t = s[0]; } return new Blueprint(t, adds); }
  /** as one string: the compound its steps spell (whatever name a rule may give the result) */
  toString() { return this.base ? this.adds.reduce(join, this.base) : ''; }
  get empty() { return !this.base; }
  /** every atom its steps name (a book can take the names among them apart: book.atoms) */
  get parts() { return this.base ? atoms(this.toString()) : []; }
  clone() { return new Blueprint(this.base, this.adds); }
}
/**
 * How a term is put together, as the book tells it: the simplest thing at the bottom of it, then each thing that was put to it in turn.
 * Names along the way are taken apart ('fire' → seat, @fire); what is added keeps its name ('fire+volt' → seat, @fire, volt).
 */
export function blueprintOf(book, term) { const adds = []; let t = book.norm(term), s; while ((s = book.parts(t))) { adds.unshift(s[1]); t = s[0]; } return new Blueprint(t, adds); }

/**
 * Work a blueprint out: each addition in turn, as the book rules.
 * → {ok, out, steps, cost, stuck}: `out` is what it makes (as far as it got), `steps` the book's answer for each addition, `cost` what the result
 * costs to put down, `stuck` the number of the first thing that would not go (0: the base itself; -1: nothing).
 */
export function assemble(book, bp) {
  const steps = [], base = bp.base; if (!base || isElem(base) || !book.info(base)) return { ok: false, out: null, steps, cost: 0, stuck: 0 };
  let cur = base;
  for (let i = 0; i < bp.adds.length; i++) { const m = book.combine(cur, bp.adds[i]); if (!m) return { ok: false, out: cur, steps, cost: book.cost(cur), stuck: i + 1 }; steps.push(m); cur = m.out; }
  return { ok: true, out: cur, steps, cost: book.cost(cur), stuck: -1 };
}

export class Bench {
  /**
   * stock: the terms on hand, pieces and elements. max: how many things may be put to the base.
   * allow(term): may this be made at all? (a game's own gate: things not yet unlocked, say). Left out, anything the book makes may be
   */
  constructor(book, stock, max = 2, allow = null) { this.book = book; this.stock = stock; this.max = max; this.allow = allow; this.bp = new Blueprint(); this.work = assemble(book, this.bp); }
  _redo() { this.work = assemble(this.book, this.bp); return this; }
  /** what is on the bench comes to this (null while it is bare) */
  get out() { return this.work.ok ? this.work.out : null; }
  get cost() { return this.work.cost; }
  /** something has been made: there is a base and at least one thing put to it */
  get made() { return this.work.ok && this.bp.adds.length > 0; }
  get full() { return this.bp.adds.length >= this.max; }
  /** what `term` would do if put on the bench now: 'base' (it becomes the base), the book's match (it is added to what lies there), or null (it does not go) */
  can(term) {
    if (this.bp.empty) return !isElem(term) && this.book.info(term) ? 'base' : null;
    if (this.full) return null; const m = this.book.combine(this.work.out, term);
    return m && (!this.allow || this.allow(m.out)) ? m : null;
  }
  /** put a term on the bench → what it did (as `can`), or null */
  put(term) { const c = this.can(term); if (!c) return null; if (c === 'base') this.bp.base = term; else this.bp.adds.push(term); this._redo(); return c; }
  /** take the i-th thing off (0: the base) and everything that was put on after it */
  take(i) { if (i <= 0) this.bp = new Blueprint(); else this.bp.adds.length = Math.min(this.bp.adds.length, i - 1); return this._redo(); }
  clear() { return this.take(0); }
  /** lay a finished blueprint on the bench (as far as the book and the stock allow) */
  load(bp) { this.clear(); for (const t of [bp.base, ...bp.adds]) if (!this.stock.includes(this.book.norm(t)) || !this.put(t)) break; return this; }
  /** the whole stock, each term with what it would do now: [{term, can}] */
  offers() { return this.stock.map((term) => ({ term, can: this.can(term) })); }
}
