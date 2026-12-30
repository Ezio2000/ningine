// ningine/world/shatter — ground that can come to pieces. An island is cut into irregular pieces round so many points, each of which can tremble, tip and fall by itself, with whatever stands on it; some of them hold
// together for good, and are drawn as one. It is said once what stands and what has gone (`fallen`), and everything follows from that: how far beyond the ground a point is (`beyond`, for a Surface's mask), which
// piece it lies on (`at`), and what is drawn. Whoever owns it says when a piece goes; the ways across it and whatever is asked of the ground are theirs to have worked out again.
import * as THREE from 'three';
import { buildIslandMesh } from './terrain.js';

export class Shatter {
  /** mask(x, z): how far outside the whole of it a point is (on it: below 0); sites: [[x, z], …], the middle of each piece; holds(x, z): do those round there hold for good? */
  constructor(mask, sites, holds = () => false) {
    this.whole_ = mask; this.fallen = new Set(); this.moving = new Map(); this.all = sites.filter(([x, z]) => mask(x, z) < 0.1).map(([x, z], id) => ({ id, x, z, core: !!holds(x, z), load: [], by: [], rim: false })); this.loose = this.all.filter((p) => !p.core); this.holds = new Set(this.all.filter((p) => p.core).map((p) => p.id));
    for (const p of this.all) { const near = this.all.filter((o) => o !== p).map((o) => [Math.hypot(o.x - p.x, o.z - p.z), o]).sort((a, b) => a[0] - b[0]).slice(0, 9); p.by = near.filter(([d, o]) => { const mx = (o.x + p.x) / 2, mz = (o.z + p.z) / 2; return this.at(mx, mz, 1e-3) === p || this.at(mx, mz) === o || d < near[0][0] * 1.5; }).map(([, o]) => o); let out = 0; for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; if (mask(p.x + Math.cos(a) * 1.9, p.z + Math.sin(a) * 1.9) > 0) out++; } p.rim = out > 1; }
  }
  /** the piece a point lies on, whether it still stands or not (off the whole of it: the nearest) */
  at(x, z) { let best = null, bd = Infinity; for (const p of this.all) { const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (d < bd) { bd = d; best = p; } } return best; }
  /** how far beyond what still stands a point is; on it: below 0 */
  beyond = (x, z) => { const m = this.whole_(x, z); if (!this.fallen.size || m > 0) return m; let a = Infinity, b = Infinity; for (const p of this.all) { const d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z); if (this.fallen.has(p.id)) { if (d < b) b = d; } else if (d < a) a = d; } return Math.max(m, (Math.sqrt(a) - Math.sqrt(b)) / 2); };
  /** the outline of one piece alone (null: of all that hold), as a mask */
  outline(p) {
    const W = this.whole_; if (!p) return (x, z) => { let a = Infinity, b = Infinity; for (const q of this.all) { const d = Math.hypot(q.x - x, q.z - z); if (q.core) { if (d < a) a = d; } else if (d < b) b = d; } return Math.max(W(x, z), (a - b) / 2); };
    const near = this.all.filter((q) => q !== p && Math.hypot(q.x - p.x, q.z - p.z) < 9).map((q) => { const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz); return [dx / l, dz / l, l / 2]; }); return (x, z) => { let m = -Infinity; for (const [ux, uz, h] of near) m = Math.max(m, (x - p.x) * ux + (z - p.z) * uz - h); return Math.max(W(x, z), m); };
  }
  /** make what is seen of it. surf: the engine's Surface it is walked on (its height); o: as for buildIslandMesh; thick: how deep a loose piece reaches, and how far in its sides run */
  build(root, material, surf, { thick = [3.0, 1.0], ...o } = {}) {
    const part = (p, depth, skirt) => { const m = p || !this.loose.length ? this.outline(p) : this.outline(null); let x0 = surf.x0, z0 = surf.z0, w = surf.w, d = surf.d; if (p) { x0 = p.x - 4.4; z0 = p.z - 4.4; w = d = 8.8; } return buildIslandMesh(material, { x0, z0, w, d, res: surf.res, heightFn: surf.heightFn, maskFn: m }, { ...o, depth, skirt }); };
    if (this.holds.size) root.add((this.core = part(null, o.depth ?? 9, o.skirt ?? 4))); for (const p of this.loose) { p.group = new THREE.Group(); p.group.position.set(p.x, 0, p.z); const m = part(p, thick[0] * (0.8 + 0.4 * Math.abs(Math.sin(p.id * 7.3))), thick[1]); m.matrix.makeTranslation(-p.x, 0, -p.z); p.group.add(m); root.add(p.group); }
  }
  /** something stands on it, and goes where it goes */
  bear(mesh) { const P = mesh.position, p = this.at(P.x, P.z); if (p && !p.core && p.group) { p.group.attach(mesh); p.load.push(mesh); } return mesh; }
  /** it will fall in t seconds */
  shake(p, t) { this.moving.set(p, { t: 0, T: t, y: 0, v: 0, fell: false }); }
  /** it falls. way: which side of it goes first, a heading */
  drop(p, way = 0) { const o = this.moving.get(p) || { t: 0, T: 1, y: 0, v: 0 }; Object.assign(o, { fell: true, t: 0, a: Math.cos(way), b: -Math.sin(way) }); this.moving.set(p, o); }
  frame(dt) {
    for (const [p, o] of this.moving) {
      const G = p.group; if (!G) { this.moving.delete(p); continue; } o.t += dt; if (!o.fell) { const k = Math.min(1, o.t / o.T), w = 0.006 + k * 0.022; G.position.set(p.x + Math.sin(o.t * 47) * w, -k * k * 0.10 + Math.sin(o.t * 39) * w * 0.6, p.z + Math.cos(o.t * 43) * w); G.rotation.set(Math.sin(o.t * 31) * w * 0.7, 0, Math.cos(o.t * 37) * w * 0.7); continue; }
      o.v += 15 * dt; o.y -= o.v * dt; const u = Math.min(1.4, o.t * o.t * 0.8 + o.t * 0.22); G.position.set(p.x, o.y - 0.1, p.z); G.rotation.set(o.a * u, 0, o.b * u); if (o.y < -16) { G.visible = false; this.moving.delete(p); }
    }
  }
  /** all of it stands as it stood */
  whole() { this.moving.clear(); for (const p of this.loose) if (p.group) { p.group.visible = true; p.group.position.set(p.x, 0, p.z); p.group.rotation.set(0, 0, 0); } }
}
