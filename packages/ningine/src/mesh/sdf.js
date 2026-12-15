// ningine/mesh/sdf — implicit-surface modelling (smooth-blended primitives) meshed with naive surface nets,
// with automatic vertex colours, glow masks and skin weights. Used for all organic characters & props.
import * as THREE from 'three';

const _q = new THREE.Quaternion(), _v = new THREE.Vector3();

export class SDFModel {
  constructor() { this.prims = []; this.bones = new Map(); this.boneList = []; }
  /** declare a bone (rest position in model space). Order matters: parents first. */
  bone(name, parent, pos) { const b = { name, parent, pos, index: this.boneList.length }; this.bones.set(name, b); this.boneList.push(b); return this; }
  _add(p, o) {
    p.k = o.k ?? 0.08; p.color = new THREE.Color(o.color ?? 0xffffff); p.glow = o.glow ?? 0; p.sub = !!o.sub; p.bone = o.bone ?? null; p.bone2 = o.bone2 ?? null; p.ck = o.ck ?? 0.05; p.cw = o.cw ?? 1;
    this.prims.push(p);
    if (o.mirror) { const m = this._mirror(p); m.bone = p.bone ? swapLR(p.bone) : null; m.bone2 = p.bone2 ? swapLR(p.bone2) : null; this.prims.push(m); }
    return this;
  }
  _mirror(p) {
    const m = Object.assign({}, p);
    if (p.t === 0) { m.a = [-p.a[0], p.a[1], p.a[2]]; m.b = [-p.b[0], p.b[1], p.b[2]]; }
    else { m.c = [-p.c[0], p.c[1], p.c[2]]; if (p.q) { m.q = p.q.clone(); m.q.y *= -1; m.q.z *= -1; m.qi = m.q.clone().invert(); } }
    m.bs = boundOf(m); return m;
  }
  /** round cone from a to b (radii ra, rb). opts: {bone, bone2 (weight blends a→b), color, k, glow, mirror, sub} */
  limb(a, b, ra, rb, o = {}) { const p = { t: 0, a, b, ra, rb }; p.bs = boundOf(p); return this._add(p, o); }
  /** ellipsoid at c with radii r, optional euler rotation */
  ball(c, r, o = {}) {
    const p = { t: 1, c, r: typeof r === 'number' ? [r, r, r] : r, q: null, qi: null };
    if (o.rot) { p.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot)); p.qi = p.q.clone().invert(); }
    p.bs = boundOf(p); return this._add(p, o);
  }
  dist(x, y, z) {
    let d = 1e9; const P = this.prims;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], bs = p.bs, bx = x - bs[0], by = y - bs[1], bz = z - bs[2], lim = bs[3] + p.k + Math.max(d, 0) ;
      if (!p.sub && bx * bx + by * by + bz * bz > (lim + 0.0) * (lim + 0.0) && d < 1e8) { continue; }
      const di = primDist(p, x, y, z);
      if (p.sub) { const k = p.k, h = Math.max(k - Math.abs(-di - d), 0) / k; d = Math.max(d, -di) + h * h * k * 0.25; }
      else { const k = p.k, h = Math.max(k - Math.abs(di - d), 0) / k; d = Math.min(d, di) - h * h * k * 0.25; }
    }
    return d;
  }
  /** per-vertex attributes at a surface point */
  shade(x, y, z, out) {
    const P = this.prims; let wsum = 0, r = 0, g = 0, b = 0, gl = 0; const bw = out.bw; bw.fill(0);
    for (let i = 0; i < P.length; i++) {
      const p = P[i]; if (p.sub) continue; const di = primDist(p, x, y, z);
      // colour: tight falloff ; skin: wider falloff
      const wc = Math.exp(-Math.max(di, 0) / p.ck) * p.cw; wsum += wc; r += p.color.r * wc; g += p.color.g * wc; b += p.color.b * wc; gl += p.glow * wc;
      if (p.bone) {
        const ws = Math.exp(-Math.max(di, 0) / (out.skinFalloff));
        const bi = this.bones.get(p.bone).index;
        if (p.bone2 && p.t === 0) { const u = segParam(p, x, y, z), b2 = this.bones.get(p.bone2).index, s = u * u * (3 - 2 * u); bw[bi] += ws * (1 - s); bw[b2] += ws * s; }
        else bw[bi] += ws;
      }
    }
    out.r = r / wsum; out.g = g / wsum; out.b = b / wsum; out.glow = gl / wsum;
  }
  bounds(pad = 0.1) {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const p of this.prims) { if (p.sub) continue; for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p.bs[a] - p.bs[3]); mx[a] = Math.max(mx[a], p.bs[a] + p.bs[3]); } }
    return { min: mn.map((v) => v - pad), max: mx.map((v) => v + pad) };
  }
  /** mesh with surface nets. cell: voxel size. Returns BufferGeometry (position, normal, color, aGlow, skinIndex, skinWeight) */
  build({ cell = 0.06, skinFalloff = 0.08, smooth = 1 } = {}) {
    const { min, max } = this.bounds(cell * 2), nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
    const F = new Float32Array(nx * ny * nz), sxy = nx * ny;
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[k * sxy + j * nx + i] = this.dist(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell);
    const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
    const co = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1], cx = [0, 1, 0, 1, 0, 1, 0, 1], cy = [0, 0, 1, 1, 0, 0, 1, 1], cz = [0, 0, 0, 0, 1, 1, 1, 1];
    const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
    for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const base = k * sxy + j * nx + i; let mask = 0;
      for (let c = 0; c < 8; c++) if (F[base + co[c]] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      let px = 0, py = 0, pz = 0, n = 0;
      for (let e = 0; e < 12; e++) {
        const a = edges[e][0], b = edges[e][1], fa = F[base + co[a]], fb = F[base + co[b]];
        if ((fa < 0) === (fb < 0)) continue; const t = fa / (fa - fb);
        px += cx[a] + (cx[b] - cx[a]) * t; py += cy[a] + (cy[b] - cy[a]) * t; pz += cz[a] + (cz[b] - cz[a]) * t; n++;
      }
      vid[base] = pos.length / 3; pos.push(min[0] + (i + px / n) * cell, min[1] + (j + py / n) * cell, min[2] + (k + pz / n) * cell);
    }
    // quads across sign-changing edges
    for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const base = k * sxy + j * nx + i, f0 = F[base] < 0;
      if (f0 !== (F[base + 1] < 0)) { const a = vid[base - nx - sxy], b = vid[base - sxy], c = vid[base], d = vid[base - nx]; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) f0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
      if (f0 !== (F[base + nx] < 0)) { const a = vid[base - 1 - sxy], b = vid[base - 1], c = vid[base], d = vid[base - sxy]; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) f0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
      if (f0 !== (F[base + sxy] < 0)) { const a = vid[base - 1 - nx], b = vid[base - nx], c = vid[base], d = vid[base - 1]; if (a >= 0 && b >= 0 && c >= 0 && d >= 0) f0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); }
    }
    const nv = pos.length / 3, P = new Float32Array(pos), Nn = new Float32Array(nv * 3), C = new Float32Array(nv * 3), G = new Float32Array(nv), SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4);
    const out = { bw: new Float32Array(Math.max(1, this.boneList.length)), skinFalloff, r: 1, g: 1, b: 1, glow: 0 }, e = cell * 0.5;
    for (let v = 0; v < nv; v++) {
      let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], gx, gy, gz;
      for (let it = 0; it <= smooth; it++) { // project onto the true iso-surface
        gx = this.dist(x + e, y, z) - this.dist(x - e, y, z); gy = this.dist(x, y + e, z) - this.dist(x, y - e, z); gz = this.dist(x, y, z + e) - this.dist(x, y, z - e);
        const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
        if (it < smooth) { const d = this.dist(x, y, z); x -= gx * d * 0.8; y -= gy * d * 0.8; z -= gz * d * 0.8; }
      }
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; Nn[v * 3] = gx; Nn[v * 3 + 1] = gy; Nn[v * 3 + 2] = gz;
      this.shade(x, y, z, out); C[v * 3] = out.r; C[v * 3 + 1] = out.g; C[v * 3 + 2] = out.b; G[v] = out.glow;
      // top-4 bone weights
      const bw = out.bw; let tot = 0;
      for (let s = 0; s < 4; s++) { let bi = 0, bv = -1; for (let q = 0; q < bw.length; q++) if (bw[q] > bv) { bv = bw[q]; bi = q; } SI[v * 4 + s] = bi; SW[v * 4 + s] = Math.max(bv, 0); tot += Math.max(bv, 0); bw[bi] = -1; }
      if (tot <= 0) { SW[v * 4] = 1; tot = 1; } for (let s = 0; s < 4; s++) SW[v * 4 + s] /= tot;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(G, 1));
    if (this.boneList.length) { g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); }
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
  /** instantiate a THREE bone hierarchy for this model. returns {root, bones[], byName} */
  makeSkeleton() {
    const bones = [], byName = {};
    for (const b of this.boneList) {
      const bone = new THREE.Bone(); bone.name = b.name; const par = b.parent ? this.bones.get(b.parent) : null;
      bone.position.set(b.pos[0] - (par ? par.pos[0] : 0), b.pos[1] - (par ? par.pos[1] : 0), b.pos[2] - (par ? par.pos[2] : 0));
      bone.userData.rest = bone.position.clone();
      if (par) byName[par.name].add(bone); bones.push(bone); byName[b.name] = bone;
    }
    return { root: bones[0], bones, byName, skeleton: new THREE.Skeleton(bones) };
  }
}
function swapLR(n) { return n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n; }
function boundOf(p) {
  if (p.t === 0) { const cx = (p.a[0] + p.b[0]) / 2, cy = (p.a[1] + p.b[1]) / 2, cz = (p.a[2] + p.b[2]) / 2; return [cx, cy, cz, Math.hypot(p.a[0] - p.b[0], p.a[1] - p.b[1], p.a[2] - p.b[2]) / 2 + Math.max(p.ra, p.rb)]; }
  return [p.c[0], p.c[1], p.c[2], Math.max(p.r[0], p.r[1], p.r[2])];
}
function segParam(p, x, y, z) { const bax = p.b[0] - p.a[0], bay = p.b[1] - p.a[1], baz = p.b[2] - p.a[2]; const u = ((x - p.a[0]) * bax + (y - p.a[1]) * bay + (z - p.a[2]) * baz) / (bax * bax + bay * bay + baz * baz || 1); return u < 0 ? 0 : u > 1 ? 1 : u; }
function primDist(p, x, y, z) {
  if (p.t === 0) { // round cone (iq)
    const a = p.a, b = p.b, r1 = p.ra, r2 = p.rb, bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2], l2 = bax * bax + bay * bay + baz * baz;
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    if (l2 < 1e-10) return Math.hypot(pax, pay, paz) - Math.max(r1, r2);
    const rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2, yy = pax * bax + pay * bay + paz * baz, zz = yy - l2;
    const qx = pax * l2 - bax * yy, qy = pay * l2 - bay * yy, qz = paz * l2 - baz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  }
  let px = x - p.c[0], py = y - p.c[1], pz = z - p.c[2];
  if (p.qi) { _v.set(px, py, pz).applyQuaternion(p.qi); px = _v.x; py = _v.y; pz = _v.z; }
  const r = p.r, ax = px / r[0], ay = py / r[1], az = pz / r[2], k0 = Math.hypot(ax, ay, az), k1 = Math.hypot(ax / r[0], ay / r[1], az / r[2]);
  return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : (k0 * (k0 - 1)) / k1;
}
