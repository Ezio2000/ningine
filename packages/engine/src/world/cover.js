// ningine/world/cover — what stands on a stage, seen from straight above: where something solid lies so close over the ground that nothing can grow there (a floor, a step,
// a plinth, the end of a bridge), how high the tallest thing over a spot reaches (for whoever flies over it), and where something stands at the height of a body: that is in the way — of whoever
// walks, of whatever rolls, of whoever is thrown. Read once off the meshes themselves, so that it is as good as they are: nobody has to say how wide the foot of anything is, or that it has one.

const BESIDE = [[0, 0], [0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]];
/** is this mesh leaves? Those are no floor: grass comes up through a bush */
const leafy = (o) => !!(o.material.defines && o.material.defines.SWAY);

export class Cover {
  /** the rect [x0, z0] + [w, d]; groundAt(x, z): the height of the ground that is drawn. low: whatever hangs lower than this over the ground keeps the turf down; cell, wide: how finely the floors and the tops are kept (m); body: [from, to] over the ground: what stands between these is in the way */
  constructor({ x0, z0, w, d, groundAt, low = 0.6, cell = 0.2, wide = 0.8, body = [0.45, 1.5] }) {
    Object.assign(this, { x0, z0, groundAt, low, cell, wide, body }); this.way = new Uint8Array(Math.ceil(w / cell) * Math.ceil(d / cell)); this.high = new Float32Array(this.way.length).fill(-1e9); this.gy = new Float32Array(this.way.length).fill(NaN); this.nx = Math.ceil(w / cell); this.nz = Math.ceil(d / cell); this.floor = new Uint8Array(this.nx * this.nz);
    this.mx = Math.ceil(w / wide); this.mz = Math.ceil(d / wide); this.top = new Float32Array(this.mx * this.mz).fill(-1e9); this.rise = new Float32Array(this.mx * this.mz).fill(NaN);
  }
  /** does something lie close over the ground at (x, z)? */
  has(x, z) { const i = Math.floor((x - this.x0) / this.cell), j = Math.floor((z - this.z0) / this.cell); return i >= 0 && j >= 0 && i < this.nx && j < this.nz && this.floor[j * this.nx + i] === 1; }
  /** the height of the tallest thing within r of (x, z) (−1e9: there is none) */
  over(x, z, r) {
    const c = this.wide, i0 = Math.max(0, Math.floor((x - r - this.x0) / c)), i1 = Math.min(this.mx - 1, Math.floor((x + r - this.x0) / c)), j0 = Math.max(0, Math.floor((z - r - this.z0) / c)), j1 = Math.min(this.mz - 1, Math.floor((z + r - this.z0) / c)); let y = -1e9;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const h = this.top[j * this.mx + i]; if (h > y) y = h; } return y;
  }
  /** is something in the way within r of (x, z)? */
  inWay(x, z, r = 0) { const c = this.cell, i0 = Math.max(0, Math.floor((x - r - this.x0) / c)), i1 = Math.min(this.nx - 1, Math.floor((x + r - this.x0) / c)), j0 = Math.max(0, Math.floor((z - r - this.z0) / c)), j1 = Math.min(this.nz - 1, Math.floor((z + r - this.z0) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (this.way[j * this.nx + i]) { const dx = Math.max(0, Math.abs(this.x0 + (i + 0.5) * c - x) - c / 2), dz = Math.max(0, Math.abs(this.z0 + (j + 0.5) * c - z) - c / 2); if (dx * dx + dz * dz <= r * r) return true; } return false; }
  /** once everything has been taken in: what is shut in on all sides by what stands is in the way too — the inside of a hut, the middle of a rock taller than anybody (of those only the sides were ever at the height of a body) */
  close() {
    const nx = this.nx, nz = this.nz, W = this.way, out = new Uint8Array(W.length), Q = new Int32Array(W.length); let n = 0; const put = (k) => { if (!W[k] && !out[k]) { out[k] = 1; Q[n++] = k; } };
    for (let i = 0; i < nx; i++) { put(i); put((nz - 1) * nx + i); } for (let j = 0; j < nz; j++) { put(j * nx); put(j * nx + nx - 1); } for (let h = 0; h < n; h++) { const k = Q[h], i = k % nx; if (i > 0) put(k - 1); if (i < nx - 1) put(k + 1); if (k >= nx) put(k - nx); if (k < W.length - nx) put(k + nx); }
    for (let k = 0; k < W.length; k++) if (!W[k] && !out[k]) { W[k] = 1; let g = this.gy[k]; if (g !== g) g = this.gy[k] = this.groundAt(this.x0 + ((k % nx) + 0.5) * this.cell, this.z0 + (((k / nx) | 0) + 0.5) * this.cell); this.high[k] = g + this.body[1]; }
  }
  /** all that is in the way, as boxes standing on the ground: [{x, z, hx, hz: half its sides, y0, y1: from where to where it stands}, …] — rows of cells run together, and rows that are alike */
  boxes() {
    const out = [], open = new Map(), c = this.cell; for (let j = 0; j <= this.nz; j++) { const now = new Map(); if (j < this.nz) for (let i = 0; i < this.nx; i++) { if (!this.way[j * this.nx + i]) continue; let k = i; while (k + 1 < this.nx && this.way[j * this.nx + k + 1]) k++; const key = i * 4096 + k, b = open.get(key) || { i0: i, i1: k, j0: j, y0: 1e9, y1: -1e9 }; b.j1 = j; for (let q = i; q <= k; q++) { const t = j * this.nx + q; if (this.gy[t] < b.y0) b.y0 = this.gy[t]; if (this.high[t] > b.y1) b.y1 = this.high[t]; } now.set(key, b); open.delete(key); i = k; }
      for (const b of open.values()) out.push({ x: this.x0 + (b.i0 + b.i1 + 1) / 2 * c, z: this.z0 + (b.j0 + b.j1 + 1) / 2 * c, hx: (b.i1 - b.i0 + 1) / 2 * c, hz: (b.j1 - b.j0 + 1) / 2 * c, y0: b.y0, y1: b.y1 }); open.clear(); for (const [k, b] of now) open.set(k, b); }
    return out;
  }
  /** take in a mesh as it stands under the matrix `e` (16 numbers, column by column). skin: how far over the ground of it may lie and still be ground itself (the piece of a bank whose turf goes on over it); geo: its geometry at its finest, if what it draws just now is coarser; stands: may it be in the way? (what came later, and may be gone again, is not) */
  add(o, e, skin = 0, geo = null, stands = true) {
    const q = geo || o.geometry, P = q.attributes.position, ix = q.index, L = q.userData.lods, start = L ? L[0].start : 0, count = L ? L[0].count : ix ? ix.count : P.count, n = P.count, V = _room(n * 3), wide = this.wide, soft = leafy(o), gives = !stands || (soft && !(o.material.uniforms.uSway.value.z >= this.body[1])); let any = false;   // (gives: it moves in the wind at the height of a body — grass, a bush: one goes through that)
    if (!q.boundingSphere) q.computeBoundingSphere(); { const s = q.boundingSphere, c = s.center, x = e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12], z = e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14], r = s.radius * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10])); if (x + r < this.x0 || z + r < this.z0 || x - r > this.x0 + this.nx * this.cell || z - r > this.z0 + this.nz * this.cell) return; }
    for (let v = 0, k = 0; v < n; v++, k += 3) {
      const a = P.getX(v), b = P.getY(v), c = P.getZ(v), x = e[0] * a + e[4] * b + e[8] * c + e[12], y = e[1] * a + e[5] * b + e[9] * c + e[13], z = e[2] * a + e[6] * b + e[10] * c + e[14]; V[k] = x; V[k + 1] = y; V[k + 2] = z;
      const i = Math.floor((x - this.x0) / wide), j = Math.floor((z - this.z0) / wide); if (i < 0 || j < 0 || i >= this.mx || j >= this.mz) continue; any = true; const t = j * this.mx + i; if (y > this.top[t]) this.top[t] = y;   // (a mesh is finer than these cells: its corners will do)
    }
    if (!any || (soft && gives)) return;
    for (let i = start; i < start + count; i += 3) { const a = (ix ? ix.getX(i) : i) * 3, b = (ix ? ix.getX(i + 1) : i + 1) * 3, c = (ix ? ix.getX(i + 2) : i + 2) * 3, y = Math.min(V[a + 1], V[b + 1], V[c + 1]); if (y > this._high(V[a], V[a + 2]) + 1.5 && y > this._high(V[b], V[b + 2]) + 1.5) continue; const top = Math.max(V[a + 1], V[b + 1], V[c + 1]); if (!soft) this._lay(V[a], V[a + 2], V[b], V[b + 2], V[c], V[c + 2], y, top, skin); if (!gives) this._over(V[a], V[a + 2], V[b], V[b + 2], V[c], V[c + 2], (k, x, z) => { let g = this.gy[k]; if (g !== g) g = this.gy[k] = this.groundAt(x, z); if (g < -1e8 || top < g + this.body[0] || y > g + this.body[1]) return; this.way[k] = 1; if (top > this.high[k]) this.high[k] = top; }); }
  }
  /** about how high the ground is there, plus what is still low (one reading for a whole cell: most of what stands is far above that, and need not be looked at more closely) */
  _high(x, z) { const i = Math.floor((x - this.x0) / this.wide), j = Math.floor((z - this.z0) / this.wide); if (i < 0 || j < 0 || i >= this.mx || j >= this.mz) return -1e9; const t = j * this.mx + i; let h = this.rise[t]; if (h !== h) h = this.rise[t] = this.groundAt(this.x0 + (i + 0.5) * this.wide, this.z0 + (j + 0.5) * this.wide) + this.low; return h; }
  /** one triangle, by its shadow straight down: every cell it so much as touches, if it hangs low enough there (and is not wholly under the ground) */
  _lay(ax, az, bx, bz, cx, cz, y, top, skin) {
    const mx = (ax + bx + cx) / 3, mz = (az + bz + cz) / 3, gy = this.groundAt(mx, mz); if (y > gy + this.low || top < gy - 0.02) return; if (skin > 0) for (const [i, j] of BESIDE) if (Math.abs(top - this.groundAt(mx + i, mz + j)) < skin) return;   // (it goes on from the turf beside it)
    this._over(ax, az, bx, bz, cx, cz, (k) => { this.floor[k] = 1; });
  }
  /** every cell a triangle so much as touches, seen from above → fn(its number, its middle: x, z) */
  _over(ax, az, bx, bz, cx, cz, fn) {
    const s = this.cell; if ((bx - ax) * (cz - az) - (bz - az) * (cx - ax) < 0) { let t = bx; bx = cx; cx = t; t = bz; bz = cz; cz = t; }
    const X = this.x0, Z = this.z0, i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - X) / s)), i1 = Math.min(this.nx - 1, Math.floor((Math.max(ax, bx, cx) - X) / s)), j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - Z) / s)), j1 = Math.min(this.nz - 1, Math.floor((Math.max(az, bz, cz) - Z) / s)); if (i1 < i0 || j1 < j0) return;
    if (i0 === i1 && j0 === j1) { fn(j0 * this.nx + i0, X + (i0 + 0.5) * s, Z + (j0 + 0.5) * s); return; }
    const h = s / 2, e1x = bx - ax, e1z = bz - az, e2x = cx - bx, e2z = cz - bz, e3x = ax - cx, e3z = az - cz, b1 = h * (Math.abs(e1x) + Math.abs(e1z)), b2 = h * (Math.abs(e2x) + Math.abs(e2z)), b3 = h * (Math.abs(e3x) + Math.abs(e3z));   // (each edge moved out by half a cell: a sliver counts, and so does a wall seen from above)
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X + (i + 0.5) * s, z = Z + (j + 0.5) * s; if (e1x * (z - az) - e1z * (x - ax) >= -b1 && e2x * (z - bz) - e2z * (x - bx) >= -b2 && e3x * (z - cz) - e3z * (x - cx) >= -b3) fn(j * this.nx + i, x, z); }
  }
}
let _buf = new Float32Array(0);
const _room = (n) => (_buf.length < n ? (_buf = new Float32Array(n * 2)) : _buf);
