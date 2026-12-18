// Soaking — the world's elements sink into things. When enough of one has gathered for a rule of the recipe book (the rule's `need`), the thing is
// due to become what that rule makes: the same combination a player could have asked for, only brought about by a splash, a patch of fire, a storm.
// What has gathered is a plain field on the host (`soaked`: {element: units}), so anything with a `kind` can soak; the host's own update dries it.
import { elem } from './recipes.js';

const due = (need) => need > 0 && need < Infinity;
/** the elements among `els` that can turn `kind` by soaking: [{el, need, match}] */
export function thirsts(book, kind, els) { const out = []; for (const el of els) { const m = book.combine(kind, elem(el)); if (m && due(m.rule.need)) out.push({ el, need: m.rule.need, match: m }); } return out; }
/**
 * `units` of element `el` sink into `host` ({kind, soaked?}) → the book's match once enough has gathered (the host should now become match.out), else null.
 * A rule without `need` is never brought about this way.
 */
export function soak(book, host, el, units = 1) {
  const m = book.combine(host.kind, elem(el)); if (!m || !due(m.rule.need)) return null;
  const s = host.soaked || (host.soaked = {}); s[el] = (s[el] || 0) + units; if (s[el] < m.rule.need) return null;
  host.soaked = null; return m;
}
/** what has soaked in fades, `rate` units a second */
export function dry(host, dt, rate = 0.25) { const s = host.soaked; if (!s) return; let any = false; for (const el in s) { s[el] -= rate * dt; if (s[el] <= 0) delete s[el]; else any = true; } if (!any) host.soaked = null; }
/** the element furthest along in `host` → out.el, out.k (0..1 of what its rule needs); out.el is null when it is dry */
export function soakLevel(book, host, out = {}) {
  out.el = null; out.k = 0; const s = host.soaked; if (!s) return out;
  for (const el in s) { const m = book.combine(host.kind, elem(el)); if (!m || !due(m.rule.need)) continue; const k = s[el] / m.rule.need; if (k > out.k) { out.k = k; out.el = el; } }
  return out;
}
