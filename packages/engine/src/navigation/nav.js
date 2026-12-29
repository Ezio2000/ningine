// ningine/navigation/nav — free-form navigation: per-surface cost grids, cross-surface links, Dijkstra distance field,
// continuous any-angle flow sampling. Dynamic obstacles add cost (so crowds route around or break through).
const INF = 1e9;

class Heap {
  constructor(n) { this.k = new Float32Array(n + 1); this.v = new Int32Array(n + 1); this.n = 0; }
  push(key, val) { if (this.n + 1 >= this.k.length) { const k = new Float32Array(this.k.length * 2), v = new Int32Array(this.k.length * 2); k.set(this.k); v.set(this.v); this.k = k; this.v = v; } let i = ++this.n; const K = this.k, V = this.v; while (i > 1) { const p = i >> 1; if (K[p] <= key) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = key; V[i] = val; }
  pop() { const K = this.k, V = this.v, top = V[1], key = K[this.n], val = V[this.n--]; let i = 1; const n = this.n; while (true) { let c = i << 1; if (c > n) break; if (c < n && K[c + 1] < K[c]) c++; if (K[c] >= key) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = key; V[i] = val; this.topKey = K[1]; return top; }
}

export class NavField {
  /** surfaces: Surface[]; cell: nav cell size; walkFn(surface, x, z) → base cost (>=1) or 0 if not walkable */
  constructor(surfaces, { cell = 1, walkFn }) {
    this.cell = cell; this.grids = []; let off = 0;
    for (const s of surfaces) {
      const nx = Math.max(1, Math.floor(s.w / cell)), nz = Math.max(1, Math.floor(s.d / cell));
      const g = { s, nx, nz, off, x0: s.x0 + (s.w - nx * cell) / 2, z0: s.z0 + (s.d - nz * cell) / 2 };
      this.grids.push(g); off += nx * nz;
    }
    this.n = off; this.base = new Float32Array(off); this.dyn = new Float32Array(off); this.occ = new Array(off).fill(null);
    this.dist = new Float32Array(off).fill(INF); this.via = new Int16Array(off).fill(-1); this.links = []; this.linkAt = new Map();
    this.goals = []; this.walkFn = walkFn; this.version = 0; this.rebuildBase();
  }
  rebuildBase() {
    for (const g of this.grids) for (let j = 0; j < g.nz; j++) for (let i = 0; i < g.nx; i++) this.base[g.off + j * g.nx + i] = this.walkFn(g.s, g.x0 + (i + 0.5) * this.cell, g.z0 + (j + 0.5) * this.cell);
  }
  grid(surf) { for (const g of this.grids) if (g.s === surf) return g; return null; }
  node(surf, x, z) { const g = surf.nx !== undefined && surf.off === undefined ? this.grid(surf) : surf; if (!g) return -1; const i = Math.floor((x - g.x0) / this.cell), j = Math.floor((z - g.z0) / this.cell); if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) return -1; return g.off + j * g.nx + i; }
  walkable(surf, x, z) { const n = this.node(surf, x, z); return n >= 0 && this.base[n] > 0; }
  /** add a traversable link between two surface points. returns link. oneWay: only a→b */
  addLink(a, b, { cost, oneWay = false, user = null } = {}) {
    const L = { id: this.links.length, a, b, cost: cost ?? Math.hypot(a.x - b.x, a.z - b.z) * 1.2, oneWay, enabled: true, user, na: this.node(a.surf, a.x, a.z), nb: this.node(b.surf, b.x, b.z) };
    this.links.push(L); this._indexLinks(); return L;
  }
  _indexLinks() { this.linkAt.clear(); for (const L of this.links) { if (!L.enabled || L.na < 0 || L.nb < 0) continue; for (const n of [L.na, L.nb]) { let a = this.linkAt.get(n); if (!a) this.linkAt.set(n, (a = [])); a.push(L); } } }
  setLinkEnabled(L, on) { L.enabled = on; this._indexLinks(); }
  clearDynamic() { this.dyn.fill(0); this.occ.fill(null); }
  /** add cost over a disc (structures). owner is stored so agents know what blocks them */
  stamp(surf, x, z, r, cost, owner = null) {
    const g = this.grid(surf); if (!g) return; const c = this.cell, i0 = Math.floor((x - r - g.x0) / c), i1 = Math.floor((x + r - g.x0) / c), j0 = Math.floor((z - r - g.z0) / c), j1 = Math.floor((z + r - g.z0) / c);
    for (let j = Math.max(0, j0); j <= Math.min(g.nz - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(g.nx - 1, i1); i++) {
      const cx = g.x0 + (i + 0.5) * c, cz = g.z0 + (j + 0.5) * c; if (Math.hypot(cx - x, cz - z) > r + c * 0.45) continue;
      const n = g.off + j * g.nx + i; if (this.dyn[n] < cost) { this.dyn[n] = cost; this.occ[n] = owner; }
    }
  }
  setGoals(goals) { this.goals = goals; } // [{surf,x,z}]
  compute() {
    const { dist, via, base, dyn, cell } = this; dist.fill(INF); via.fill(-1); const heap = new Heap(4096);
    for (const gl of this.goals) { const n = this.node(gl.surf, gl.x, gl.z); if (n >= 0) { const d0 = gl.d0 || 0; if (d0 < dist[n]) { dist[n] = d0; heap.push(d0, n); } } }   // d0: a head start the other goals have over this one
    const D = Math.SQRT2;
    while (heap.n > 0) {
      const key = heap.k[1], u = heap.pop(); if (key > dist[u] + 1e-4) continue;
      // locate grid
      let g = null; for (const gg of this.grids) if (u >= gg.off && u < gg.off + gg.nx * gg.nz) { g = gg; break; }
      const li = u - g.off, ui = li % g.nx, uj = (li / g.nx) | 0, cu = base[u] + dyn[u];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const i = ui + di, j = uj + dj; if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue;
        const v = g.off + j * g.nx + i, bv = base[v]; if (bv <= 0) continue;
        if (di && dj && (base[g.off + uj * g.nx + i] <= 0 || base[g.off + j * g.nx + ui] <= 0)) continue; // no corner cutting
        const nd = key + (di && dj ? D : 1) * cell * 0.5 * (cu + bv + dyn[v]);
        if (nd < dist[v]) { dist[v] = nd; via[v] = -1; heap.push(nd, v); }
      }
      const Ls = this.linkAt.get(u);
      if (Ls) for (const L of Ls) { // agent walks other→u through the link
        let v; if (L.nb === u) v = L.na; else if (!L.oneWay) v = L.nb; else continue;
        if (base[v] <= 0) continue; const nd = key + L.cost; if (nd < dist[v]) { dist[v] = nd; via[v] = L.id; heap.push(nd, v); }
      }
    }
    this.version++;
  }
  /** bilinear distance at a point (blocked/unreachable cells read as local + penalty) */
  distAt(g, x, z, fallback) {
    const c = this.cell, fx = (x - g.x0) / c - 0.5, fz = (z - g.z0) / c - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, d = this.dist;
    const rd = (ii, jj) => { if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.nz) return fallback; const n = g.off + jj * g.nx + ii; return this.base[n] > 0 && d[n] < INF ? d[n] : fallback; };
    return (rd(i, j) * (1 - u) + rd(i + 1, j) * u) * (1 - v) + (rd(i, j + 1) * (1 - u) + rd(i + 1, j + 1) * u) * v;
  }
  /** discrete steepest-descent route from a point to the goal: [{surf,x,z,link?}] — monotone, so it can never loop (route previews) */
  route(surf, x, z, max = 400) {
    const out = []; let n = this.node(surf, x, z); if (n < 0 || this.dist[n] >= INF) return out; const c = this.cell;
    for (let k = 0; k < max; k++) {
      let g = null; for (const gg of this.grids) if (n >= gg.off && n < gg.off + gg.nx * gg.nz) { g = gg; break; }
      const li = n - g.off, i = li % g.nx, j = (li / g.nx) | 0; out.push({ surf: g.s, x: g.x0 + (i + 0.5) * c, z: g.z0 + (j + 0.5) * c });
      if (this.via[n] >= 0) { const L = this.links[this.via[n]], to = L.na === n ? L.b : L.a, from = L.na === n ? L.a : L.b; out.push({ surf: from.surf, x: from.x, z: from.z, link: L, to }); n = L.na === n ? L.nb : L.na; continue; }
      let best = -1, bd = this.dist[n];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= g.nx || jj >= g.nz) continue; const v = g.off + jj * g.nx + ii; if (this.base[v] <= 0) continue; if (di && dj && (this.base[g.off + j * g.nx + ii] <= 0 || this.base[g.off + jj * g.nx + i] <= 0)) continue; if (this.dist[v] < bd) { bd = this.dist[v]; best = v; } }
      if (best < 0) break; n = best;
    }
    return out;
  }
  /** the nearest place within r of a point that a way leads on from, on whatever surface (ok(surf, x, z): and that will do) → {surf, x, z} or null */
  refuge(x, z, r, ok = null) { let best = null, bd = r * r; const c = this.cell; for (const g of this.grids) { const i0 = Math.max(0, Math.floor((x - r - g.x0) / c)), i1 = Math.min(g.nx - 1, Math.floor((x + r - g.x0) / c)), j0 = Math.max(0, Math.floor((z - r - g.z0) / c)), j1 = Math.min(g.nz - 1, Math.floor((z + r - g.z0) / c)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const n = g.off + j * g.nx + i; if (!(this.base[n] > 0) || this.dist[n] >= INF) continue; const px = g.x0 + (i + 0.5) * c, pz = g.z0 + (j + 0.5) * c, d = (px - x) * (px - x) + (pz - z) * (pz - z); if (d < bd && (!ok || ok(g.s, px, pz))) { bd = d; best = { surf: g.s, x: px, z: pz }; } } } return best; }
  /**
   * steering query. out = {x,z (unit flow dir), dist, link (Link to take from here or null), occ (blocking owner ahead or null)}
   */
  flow(surf, x, z, out) {
    const g = this.grid(surf); out.x = 0; out.z = 0; out.link = null; out.occ = null; out.dist = INF; if (!g) return out;
    const n = this.node(g, x, z); if (n < 0) return out;
    const here = this.base[n] > 0 && this.dist[n] < INF ? this.dist[n] : INF; out.dist = here;
    if (this.via[n] >= 0) { out.link = this.links[this.via[n]]; }
    const fb = (here < INF ? here : 1e5) + 4 * this.cell, e = this.cell * 0.55;
    let gx = this.distAt(g, x - e, z, fb) - this.distAt(g, x + e, z, fb), gz = this.distAt(g, x, z - e, fb) - this.distAt(g, x, z + e, fb);
    let l = Math.hypot(gx, gz);
    if (l < 1e-4 || here >= INF) { // stuck on blocked/plateau: head to best neighbour cell
      const li = n - g.off, ui = li % g.nx, uj = (li / g.nx) | 0; let best = here, bi = 0, bj = 0;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const i = ui + di, j = uj + dj; if (i < 0 || j < 0 || i >= g.nx || j >= g.nz) continue; const v = g.off + j * g.nx + i; if (this.base[v] > 0 && this.dist[v] < best) { best = this.dist[v]; bi = di; bj = dj; } }
      gx = bi; gz = bj; l = Math.hypot(gx, gz);
    }
    if (l > 0) { out.x = gx / l; out.z = gz / l; }
    // what dynamic obstacle lies ahead?
    const an = this.node(g, x + out.x * this.cell * 0.9, z + out.z * this.cell * 0.9); if (an >= 0 && this.dyn[an] > 0) out.occ = this.occ[an]; else if (this.dyn[n] > 0) out.occ = this.occ[n];
    return out;
  }
}
