// The country — a land as somewhere to be: what the ground is made of at a point, where somebody can stand, and where whom likes to be. All of it is there for everybody; nothing in it is marked out.
import { Site } from '@ningine/gameplay';
import { BALANCE as B, DEEDS } from './balance.js';
import { BEASTS, GIFTS } from './bestiary.js';
import { GROUND, WANTS } from './matter.js';
const F = B.field, X = F.w / 2 - F.edge, ROUND = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

/** what the ground is made of at a point of a stage → {over, y, afloat} (a finger's breadth of water is no water) */
export function groundOf(stage, def, x, z) { const y = stage.yAt(x, z); if (y < -1e8) return null; const lq = stage._surf === stage.groundSurf ? stage.liquidAt(x, z) : null; if (lq && lq.depth > 0.05) return { over: lq.frozen ? 'ice' : lq.kind, y: lq.level, afloat: true }; return { over: def.over ? def.over(x, z, y, stage) : stage.grassAt(x, z) ? 'turf' : 'soil', y }; }
/** where nest i would like to be: along the near side, one here and one there → [x, z]. (Nothing else is set down in these places: lands.js) */
export const bed = (i) => [(i - (B.run.nests - 1) / 2 + ((i * 0.618) % 1) * 0.3 - 0.15) * F.nests.every, F.nests.z + ((i * 0.414 + 0.3) % 1 - 0.5) * 0.9];
/** how wide somebody stands, or something lies */
export const wide = (u) => { const S = BEASTS[u.kind]; return S ? S.r * (S.giant ? 1 : (S.size || B.size) * B.tiers[(u.tier || 1) - 1].size) : 0.7; };

export class Country extends Site {
  constructor(stage, def) {
    super((x, z, r) => this.carries(x, z, r)); this.stage = stage; this.def = def; this.zones = [F.mine, F.theirs].map(([z0, z1]) => ({ x0: -X, x1: X, z0, z1 })); this.things = (def.fixtures || []).map((f) => ({ x: f.x, z: f.z, r: f.r || 0.8, el: f.el || null }));
    const beds = [[1.5, 0.22], [1, 0.5]].map(([k, step]) => new Site((x, z, r) => { if (!this.carries(x, z, r * k)) return false; const y = stage.yAt(x, z); for (let i = 0; i < 8; i++) { const u = x + Math.cos(i * 0.785) * r * k, v = z + Math.sin(i * 0.785) * r * k, g = groundOf(stage, def, u, v); if (!g || g.afloat || Math.abs(stage.yAt(u, v) - y) > step) return false; } return true; }));   // (dry all round, and level, so that no bank runs through it; if there is no such place left, then nearly)
    const n = B.run.nests, zone = { x0: -X, x1: X, z0: F.mine[1] + 0.6, z1: F.d / 2 - 0.5 }; this.nests = []; for (let i = 0; i < n; i++) { const [x, z] = bed(i), o = { zone, far: 6, others: this.nests.map((q) => ({ ...q, r: 1.05 })) }, q = beds[0].near(x, z, 0.7, o) || beds[1].near(x, z, 0.7, { ...o, far: 16 }) || { x, z }; this.nests.push({ i, nest: i, x: q.x, z: q.z }); }
  }
  /** the ground carries it: it is dry or shallow, no steeper than one can stand on, and there is nothing in the way */
  carries(x, z, r) { const st = this.stage; let y0 = 0; for (const [a, b] of ROUND) { const px = x + a * r * 0.6, pz = z + b * r * 0.6, s = st.surfAt(px, pz); if (!s || !(st.walkCost(s, px, pz) > 0)) return false; const y = st.ground.heightOf(s, px, pz); if (!a && !b) y0 = y; else if (Math.abs(y - y0) > 0.5) return false; } return true; }
  /** does the ground there feed whoever is of that element? 0 … 1 */
  feeds(el, x, z) { if (!el) return 0; for (const t of this.things) if (t.el === el && Math.hypot(t.x - x, t.z - z) < t.r + 1.6) return 0.8; const g = groundOf(this.stage, this.def, x, z), M = g && GROUND[g.over]; return M && M.made[el] > 0 ? 1 : 0; }
  /** somewhere on that side (0: one's own, 1: the far one) where it would be of its own accord: on what feeds it, about as far back as what it does wants it, and not in a crowd → {x, z}, or null */
  haunt(u, side, others, rng) {
    const S = BEASTS[u.kind], Z = this.zones[side], r = wide(u), near = u.kind in GIFTS ? 6 : DEEDS[S.deed].near, el = u.nature !== undefined && u.nature ? u.nature : S ? S.el || WANTS[S.hide] : null, back = S && S.giant ? 0.45 : near < 3.4 ? 0.2 : near < 7 ? 0.45 : 0.7, L = [...this.things, ...others]; let best = null, bs = -1e9;
    for (let k = 0; k < 48; k++) { const u1 = rng.next() * 2 - 1, x = Math.sign(u1) * Math.pow(Math.abs(u1), 1.25) * X * 0.94, v = rng.next(), z = side ? Z.z1 + (Z.z0 - Z.z1) * v : Z.z0 + (Z.z1 - Z.z0) * v; if (!this.free(x, z, r, L, 1.12)) continue; let s = this.feeds(el, x, z) * 2.4 - Math.abs(v - back) * 3 + rng.next() * 1.4; for (const o of others) s -= Math.max(0, 3.4 - Math.hypot(o.x - x, o.z - z)) * 0.5; if (s > bs) { bs = s; best = { x, z }; } }
    return best || this.near(0, (Z.z0 + Z.z1) / 2, r, { others: L, zone: Z, far: 14 });
  }
}
