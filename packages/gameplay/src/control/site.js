// Site — where somebody can be put down. Nothing is marked out on the ground: anywhere that bears and has room is a place, and all that is ever asked is "as near to here as can be". So whoever is held over it
// slides round a rock and past a neighbour instead of being refused, and stands where one let go.
const TAU = Math.PI * 2;

export class Site {
  /** bears(x, z, r): does the ground carry somebody r wide there? step: how closely one looks round, in metres; turns: into how many directions */
  constructor(bears, { step = 0.2, turns = 24 } = {}) { this.bears = bears; this.step = step; this.turns = turns; }
  /** is there room there for somebody r wide among `others` [{x, z, r}, …]? gap: how much of both their widths is kept between them */
  free(x, z, r, others = [], gap = 1) { for (const o of others) { const dx = o.x - x, dz = o.z - z, k = (o.r + r) * gap; if (dx * dx + dz * dz < k * k) return false; } return this.bears(x, z, r); }
  /**
   * The place nearest to (x, z) → {x, z}, or null if there is none within `far`. zone: {x0, x1, z0, z1}: only in there; last: where it was a moment ago — of two that are as good it is that one, so that nothing
   * jumps to and fro while a hand hovers between them
   */
  near(x, z, r, { others = [], zone = null, far = 4, gap = 1, last = null } = {}) {
    if (zone) { x = Math.min(zone.x1, Math.max(zone.x0, x)); z = Math.min(zone.z1, Math.max(zone.z0, z)); } if (this.free(x, z, r, others, gap)) return { x, z };
    for (let d = this.step; d <= far; d += this.step) {
      let best = null, bs = Infinity; for (let k = 0; k < this.turns; k++) { const a = (k / this.turns) * TAU, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (zone && (px < zone.x0 || px > zone.x1 || pz < zone.z0 || pz > zone.z1)) continue; if (!this.free(px, pz, r, others, gap)) continue; const s = last ? Math.hypot(px - last.x, pz - last.z) : k; if (s < bs) { bs = s; best = [px, pz]; } }
      if (!best) continue; let a = 0, b = 1; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (this.free(x + (best[0] - x) * m, z + (best[1] - z) * m, r, others, gap)) b = m; else a = m; } return { x: x + (best[0] - x) * b, z: z + (best[1] - z) * b };   // (and from there back as far as it goes: it touches what it had to give way to)
    }
    return null;
  }
}
