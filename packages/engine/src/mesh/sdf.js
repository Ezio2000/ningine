// ningine/mesh/sdf — implicit-surface modelling (smooth-blended primitives) meshed with naive surface nets,
// with automatic vertex colours, glow masks and skin weights, markings painted on with a sharp edge, and crisp parts riveted to its bones. Used for all organic characters & props.
import * as THREE from 'three';
import { merge } from './geom.js';

/** how far out a fold is felt, and how much each distance counts */
const FOLD = [0.045, 0.11, 0.24], FOLDS = [0.3, 0.4, 0.45];

export class SDFModel {
  constructor() { this.prims = []; this.marks = []; this.pieces = []; this.gel = false; this.bones = new Map(); this.boneList = []; }
  /** declare a bone (rest position in model space). Order matters: parents first. */
  bone(name, parent, pos) { const b = { name, parent, pos, index: this.boneList.length }; this.bones.set(name, b); this.boneList.push(b); return this; }
  _add(p, o) {
    if (o.mark) return this._mark(p, o);
    p.k = o.k ?? 0.08; p.color = new THREE.Color(o.color ?? 0xffffff); p.to = o.to === undefined ? null : new THREE.Color(o.to); p.glow = o.glow ?? 0; p.glowTo = o.glowTo ?? p.glow; p.jelly = o.jelly ?? 0; if (p.jelly) this.gel = true; p.sub = !!o.sub; p.bone = o.bone ?? null; p.bone2 = o.bone2 ?? null; p.ck = o.ck ?? 0.05; p.cw = o.cw ?? 1;
    this.prims.push(p); this._flat = null;
    if (o.mirror) { const m = this._mirror(p); m.bone = p.bone ? swapLR(p.bone) : null; m.bone2 = p.bone2 ? swapLR(p.bone2) : null; this.prims.push(m); }
    return this;
  }
  /**
   * `mark: true` on a limb, a ball or a block: it adds nothing to the body, it is painted on it — the skin inside it takes its colour, with an edge as sharp as a brush stroke however
   * coarse the mesh (each vertex keeps how far inside it lies, and the pixels find the line between them: render/toon, `ink`). Later marks lie over earlier ones
   */
  _mark(p, o) { p.color = new THREE.Color(o.color ?? 0x000000); p.k = 0.01; p.glow = 0; p.ck = 0.01; p.cw = 1; p.bone = p.bone2 = null; p.sub = false; this.marks.push(p); this._flatMarks = null; if (o.mirror) this.marks.push(this._mirror(p)); return this; }
  /**
   * A crisp part made elsewhere — an eye, a button, a brass ring, the lid of a pot — riveted to a bone: it is not blended into the body but added to its mesh as it is, and moves with
   * that bone. o: {bone, color (if it has none of its own), glow (0..1 it shines, below 0 it takes a highlight that strong), jelly, t, r, s: where it goes, mirror, far: false (leave it out of
   * the coarser meshes)}
   */
  piece(geo, o = {}) { this.pieces.push({ geo, o }); if (o.mirror) this.pieces.push({ geo, o: { ...o, bone: o.bone ? swapLR(o.bone) : null, flip: true } }); return this; }
  /** the crisp parts as they are added to a mesh. coarse: only those worth seeing from afar */
  _riveted(coarse) {
    const out = []; for (const { geo, o } of this.pieces) {
      if (coarse && o.far === false) continue; const g = geo.clone(), n = g.attributes.position.count, M = new THREE.Matrix4().compose(new THREE.Vector3(...(o.t || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))), typeof o.s === 'number' ? new THREE.Vector3(o.s, o.s, o.s) : new THREE.Vector3(...(o.s || [1, 1, 1]))); g.deleteAttribute('uv'); if (!g.attributes.normal) g.computeVertexNormals(); g.applyMatrix4(M); if (!g.index) g.setIndex(Array.from({ length: n }, (_, i) => i));
      if (o.flip) { g.applyMatrix4(new THREE.Matrix4().makeScale(-1, 1, 1)); const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } }
      const c = new THREE.Color(o.color ?? 0xffffff), fill = (name, size, v) => { const a = new Float32Array(n * size); for (let i = 0; i < a.length; i++) a[i] = v[i % size]; g.setAttribute(name, new THREE.BufferAttribute(a, size)); };
      if (!g.attributes.color || o.color !== undefined) fill('color', 3, [c.r, c.g, c.b]); if (!g.attributes.aGlow || o.glow !== undefined) fill('aGlow', 1, [o.glow ?? 0]); if (this.marks.length) fill('aInk', 4, [0, 0, 0, -1]); if (this.gel || o.jelly) { if (!this.gel) throw new Error('piece: jelly, but nothing on the body is (say so on a primitive first)'); fill('aJelly', 1, [o.jelly ?? 0]); }
      if (this.boneList.length) { const b = o.bone ? this.bones.get(o.bone) : null; if (o.bone && !b) throw new Error(`piece: there is no bone called ${o.bone}`); g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint16Array(n * 4).fill(0).map((_, i) => (i % 4 ? 0 : b ? b.index : 0)), 4)); fill('skinWeight', 4, [1, 0, 0, 0]); } out.push(g);
    } return out;
  }
  _mirror(p) {
    const m = Object.assign({}, p);
    if (p.t === 0) { m.a = [-p.a[0], p.a[1], p.a[2]]; m.b = [-p.b[0], p.b[1], p.b[2]]; }
    else { m.c = [-p.c[0], p.c[1], p.c[2]]; if (p.q) { m.q = p.q.clone(); m.q.y *= -1; m.q.z *= -1; m.qi = m.q.clone().invert(); } }
    m.bs = boundOf(m); return m;
  }
  /**
   * round cone from a to b (radii ra, rb). opts: {bone, bone2 (weight blends a→b), color, to (the colour it runs into toward b; of a ball or a block: toward its foot), glow, glowTo, jelly
   * (0..1: how far it is something light gets into: render/toon), k, mirror, sub, mark}
   */
  limb(a, b, ra, rb, o = {}) { const p = { t: 0, a, b, ra, rb }; p.bs = boundOf(p); return this._add(p, o); }
  /** ellipsoid at c with radii r, optional euler rotation */
  ball(c, r, o = {}) {
    const p = { t: 1, c, r: typeof r === 'number' ? [r, r, r] : r, q: null, qi: null };
    if (o.rot) { p.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot)); p.qi = p.q.clone().invert(); }
    p.bs = boundOf(p); return this._add(p, o);
  }
  /** hewn block at c with half sizes h, its edges taken off by `round`, optional euler rotation: what is cut or broken, where the other two are what has grown */
  block(c, h, o = {}) {
    const p = { t: 2, c, r: h, round: Math.min(o.round ?? 0.03, ...h), q: null, qi: null };
    if (o.rot) { p.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...o.rot)); p.qi = p.q.clone().invert(); }
    p.bs = boundOf(p); return this._add(p, o);
  }
  /** the primitives as the field reads them */
  get flat() { return this._flat || (this._flat = this.prims.map((p) => new Prim(p, this.bones))); }
  /** signed distance at a point. P: the primitives (of `flat`) that can matter there */
  dist(x, y, z, P = this.flat) {
    let d = 1e9;
    for (let i = 0, n = P.length; i < n; i++) {
      const p = P[i], bx = x - p.sx, by = y - p.sy, bz = z - p.sz, k = p.k, lim = p.sr + k + (d > 0 ? d : 0);
      if (d < 1e8 && !p.sub && bx * bx + by * by + bz * bz > lim * lim) continue;
      let di = primDist(p, x, y, z), a = 0;
      if (p.sub) { di = -di; a = d - di; const h = k - (a < 0 ? -a : a); d = a > 0 ? d : di; if (h > 0) d += (h * h * 0.25) / k; }
      else { a = di - d; const h = k - (a < 0 ? -a : a); if (a < 0) d = di; if (h > 0) d -= (h * h * 0.25) / k; }
    }
    return d;
  }
  /** per-vertex attributes at a surface point */
  shade(x, y, z, out, P = this.flat) {
    let wsum = 0, r = 0, g = 0, b = 0, gl = 0, je = 0; const bw = out.bw; bw.fill(0);
    for (let i = 0, n = P.length; i < n; i++) {
      const p = P[i]; if (p.sub) continue; let di = primDist(p, x, y, z); if (di < 0) di = 0;
      // colour: tight falloff ; skin: wider falloff
      const wc = Math.exp(-di / p.ck) * p.cw; wsum += wc; je += p.jelly * wc;
      if (p.runs) { let q = p.t === 0 ? ((x - p.ax) * p.bx + (y - p.ay) * p.by + (z - p.az) * p.bz) * p.il2 : 0.5 - (y - p.ay) / (2 * p.sr); q = q < 0 ? 0 : q > 1 ? 1 : q; q = q * q * (3 - 2 * q); r += (p.r + (p.tr - p.r) * q) * wc; g += (p.g + (p.tg - p.g) * q) * wc; b += (p.b + (p.tb - p.b) * q) * wc; gl += (p.glow + (p.glowTo - p.glow) * q) * wc; }   // (one colour washed into another, as a brush would)
      else { r += p.r * wc; g += p.g * wc; b += p.b * wc; gl += p.glow * wc; }
      if (p.b1 >= 0) {
        const ws = Math.exp(-di / out.skinFalloff);
        if (p.b2 >= 0) { let u = ((x - p.ax) * p.bx + (y - p.ay) * p.by + (z - p.az) * p.bz) * p.il2; u = u < 0 ? 0 : u > 1 ? 1 : u; const s = u * u * (3 - 2 * u); bw[p.b1] += ws * (1 - s); bw[p.b2] += ws * s; }
        else bw[p.b1] += ws;
      }
    }
    out.r = r / wsum; out.g = g / wsum; out.b = b / wsum; out.glow = gl / wsum; out.jelly = je / wsum;
  }
  bounds(pad = 0.1) {
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const p of this.prims) { if (p.sub) continue; for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], p.bs[a] - p.bs[3]); mx[a] = Math.max(mx[a], p.bs[a] + p.bs[3]); } }
    return { min: mn.map((v) => v - pad), max: mx.map((v) => v + pad) };
  }
  /**
   * mesh with surface nets. cell: voxel size; shut: how dark a fold gets where the body closes in on itself (baked into the colours); rough: only a shape is wanted (what casts a
   * shadow), so nothing is worked out about how it looks; coarse: it is for the far view. Returns BufferGeometry (position, normal, color, aGlow, aInk if anything is painted on, skinIndex, skinWeight).
   * The field is asked block by block: one the surface is nowhere near is passed over, and the others only hear the few primitives that reach into them
   */
  build(o) { const it = this.steps(o); let r = it.next(); while (!r.done) r = it.next(); return r.value; }
  /** the same work in small steps (a generator that returns the geometry), for whoever can spare a few milliseconds a frame (core/jobs) */
  *steps({ cell = 0.06, skinFalloff = 0.08, shut = 0.7, rough = false, coarse = false } = {}) {
    const { min, max } = this.bounds(cell * 2), nx = Math.ceil((max[0] - min[0]) / cell) + 1, ny = Math.ceil((max[1] - min[1]) / cell) + 1, nz = Math.ceil((max[2] - min[2]) / cell) + 1;
    const F = new Float32Array(nx * ny * nz), sxy = nx * ny, B = 4, bnx = Math.ceil(nx / B), bny = Math.ceil(ny / B), bnz = Math.ceil(nz / B), near = [], half = ((B - 1) * cell) / 2, reach = half * 1.7321 + cell, all = this.flat;
    for (let bk = 0; bk < bnz; bk++) for (let bj = 0; bj < bny; bj++, yield) for (let ba = 0; ba < bnx; ba++) {
      const i0 = ba * B, j0 = bj * B, k0 = bk * B, i1 = Math.min(nx, i0 + B), j1 = Math.min(ny, j0 + B), k1 = Math.min(nz, k0 + B), cx = min[0] + i0 * cell + half, cy = min[1] + j0 * cell + half, cz = min[2] + k0 * cell + half, dc = this.dist(cx, cy, cz);
      if (Math.abs(dc) > reach * 1.7) { for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) { const r = k * sxy + j * nx; F.fill(dc, r + i0, r + i1); } continue; }
      const P = [], lim = reach * 2.4 + (dc > 0 ? dc : 0) + 0.06; for (let q = 0; q < all.length; q++) { const p = all[q], x = cx - p.sx, y = cy - p.sy, z = cz - p.sz, l = lim + p.sr + p.k; if (p.sub || x * x + y * y + z * z < l * l) P.push(p); }
      near.push({ i0, j0, k0, i1, j1, k1, P });
      for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) for (let i = i0, q = k * sxy + j * nx + i0; i < i1; i++, q++) F[q] = this.dist(min[0] + i * cell, min[1] + j * cell, min[2] + k * cell, P);
    }
    const vid = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], from = [];
    const co = [0, 1, nx, nx + 1, sxy, sxy + 1, sxy + nx, sxy + nx + 1], cx = [0, 1, 0, 1, 0, 1, 0, 1], cy = [0, 0, 1, 1, 0, 0, 1, 1], cz = [0, 0, 0, 0, 1, 1, 1, 1];
    const ea = [0, 2, 4, 6, 0, 1, 4, 5, 0, 1, 2, 3], eb = [1, 3, 5, 7, 2, 3, 6, 7, 4, 5, 6, 7];
    const cells = (m, b, fn) => { for (let k = Math.max(m, b.k0), k1 = Math.min(nz - 1, b.k1); k < k1; k++) for (let j = Math.max(m, b.j0), j1 = Math.min(ny - 1, b.j1); j < j1; j++) for (let i = Math.max(m, b.i0), i1 = Math.min(nx - 1, b.i1); i < i1; i++) fn(k * sxy + j * nx + i, i, j, k, b); };
    const corner = (base, i, j, k, b) => {
      let mask = 0; for (let c = 0; c < 8; c++) if (F[base + co[c]] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) return;
      let px = 0, py = 0, pz = 0, n = 0;
      for (let e = 0; e < 12; e++) {
        const a = ea[e], q = eb[e], fa = F[base + co[a]], fb = F[base + co[q]];
        if ((fa < 0) === (fb < 0)) continue; const t = fa / (fa - fb);
        px += cx[a] + (cx[q] - cx[a]) * t; py += cy[a] + (cy[q] - cy[a]) * t; pz += cz[a] + (cz[q] - cz[a]) * t; n++;
      }
      vid[base] = from.length; from.push(b.P); pos.push(min[0] + (i + px / n) * cell, min[1] + (j + py / n) * cell, min[2] + (k + pz / n) * cell);
    };
    for (let q = 0; q < near.length; q++) { cells(0, near[q], corner); if ((q & 31) === 31) yield; }
    // quads across sign-changing edges
    const faces = (base) => {
      const f0 = F[base] < 0, quad = (a, b, c, d) => { if (a >= 0 && b >= 0 && c >= 0 && d >= 0) f0 ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); };
      if (f0 !== (F[base + 1] < 0)) quad(vid[base - nx - sxy], vid[base - sxy], vid[base], vid[base - nx]);
      if (f0 !== (F[base + nx] < 0)) quad(vid[base - 1 - sxy], vid[base - 1], vid[base], vid[base - sxy]);
      if (f0 !== (F[base + sxy] < 0)) quad(vid[base - 1 - nx], vid[base - nx], vid[base], vid[base - 1]);
    };
    for (let q = 0; q < near.length; q++) { cells(1, near[q], faces); if ((q & 63) === 63) yield; }
    const nv = from.length, P = new Float32Array(pos), Nn = new Float32Array(nv * 3), C = new Float32Array(nv * 3), G = new Float32Array(nv), J = this.gel ? new Float32Array(nv) : null, SI = new Uint16Array(nv * 4), SW = new Float32Array(nv * 4);
    const out = { bw: new Float32Array(Math.max(1, this.boneList.length)), skinFalloff, r: 1, g: 1, b: 1, glow: 0 }, e = cell * 0.4;
    for (let v = 0; v < nv; v++) {
      if ((v & 127) === 127) yield;
      let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], gx = 0, gy = 1, gz = 0; const L = from[v];
      for (let it = 0; it < (rough ? 1 : 2); it++) { // project onto the true iso-surface: four readings round a point give both the way out of it and how far out it is
        const a = this.dist(x + e, y - e, z - e, L), b = this.dist(x - e, y - e, z + e, L), c = this.dist(x - e, y + e, z - e, L), d = this.dist(x + e, y + e, z + e, L);
        gx = a - b - c + d; gy = c + d - a - b; gz = b + d - a - c; const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l;
        if (!it) { const o = (a + b + c + d) * 0.2; x -= gx * o; y -= gy * o; z -= gz * o; }
      }
      P[v * 3] = x; P[v * 3 + 1] = y; P[v * 3 + 2] = z; Nn[v * 3] = gx; Nn[v * 3 + 1] = gy; Nn[v * 3 + 2] = gz;
      this.shade(x, y, z, out, L); G[v] = out.glow; if (J) J[v] = out.jelly;
      let fold = 0; if (shut && !rough) for (let q = 0; q < 3; q++) { const h = FOLD[q]; fold += FOLDS[q] * Math.max(0, 1 - this.dist(x + gx * h, y + gy * h, z + gz * h) / h); }   // out along the normal the field should grow as fast as one walks: where it does not, something is closing in
      const dim = Math.min(1, fold) * shut * (1 - Math.min(1, out.glow)); C[v * 3] = out.r * (1 - dim * 0.62); C[v * 3 + 1] = out.g * (1 - dim * 0.66); C[v * 3 + 2] = out.b * (1 - dim * 0.45);
      // top-4 bone weights
      const bw = out.bw; let tot = 0;
      for (let s = 0; s < 4; s++) { let bi = 0, bv = -1; for (let q = 0; q < bw.length; q++) if (bw[q] > bv) { bv = bw[q]; bi = q; } SI[v * 4 + s] = bi; SW[v * 4 + s] = Math.max(bv, 0); tot += Math.max(bv, 0); bw[bi] = -1; }
      if (tot <= 0) { SW[v * 4] = 1; tot = 1; } for (let s = 0; s < 4; s++) SW[v * 4 + s] /= tot;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aGlow', new THREE.BufferAttribute(G, 1)); if (J) g.setAttribute('aJelly', new THREE.BufferAttribute(J, 1));
    if (this.boneList.length) { g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); }
    if (this.marks.length) {   // what is painted on: the colour of the stroke a point lies in (or nearest to), and how far inside it that is
      const I = new Float32Array(nv * 4), M = this._flatMarks || (this._flatMarks = this.marks.map((p) => new Prim(p, this.bones))); if (!rough) yield;
      for (let v = 0; v < nv; v++) { const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2]; let b = null, bd = -0.12; for (let q = 0; q < M.length; q++) { const p = M[q], dx = x - p.sx, dy = y - p.sy, dz = z - p.sz, l = p.sr + 0.12; if (dx * dx + dy * dy + dz * dz > l * l) continue; const d = -primDist(p, x, y, z); if (d > 0 && bd > 0 ? d > -0.004 : d > bd) { bd = d; b = p; } } if (b) { I[v * 4] = b.r; I[v * 4 + 1] = b.g; I[v * 4 + 2] = b.b; } I[v * 4 + 3] = bd; if (!rough && (v & 511) === 511) yield; }
      g.setAttribute('aInk', new THREE.BufferAttribute(I, 4));
    }
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1)); const parts = this._riveted(rough || coarse), all_ = parts.length ? merge([g, ...parts]) : g;
    all_.computeBoundingSphere(); all_.computeBoundingBox(); all_.userData.smooth = !parts.length;
    return all_;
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
  return [p.c[0], p.c[1], p.c[2], p.t === 2 ? Math.hypot(p.r[0], p.r[1], p.r[2]) : Math.max(p.r[0], p.r[1], p.r[2])];
}
/** a primitive with everything a distance to it needs worked out beforehand, and every field always there and in the same order: the field is asked hundreds of thousands of times */
class Prim {
  constructor(p, bones) {
    this.t = p.t; this.sub = p.sub; this.k = p.k; this.sx = p.bs[0]; this.sy = p.bs[1]; this.sz = p.bs[2]; this.sr = p.bs[3];
    const cone = p.t === 0, a = cone ? p.a : p.c, x = cone ? p.b[0] - a[0] : 0, y = cone ? p.b[1] - a[1] : 0, z = cone ? p.b[2] - a[2] : 0, l2 = x * x + y * y + z * z, rr = cone ? p.ra - p.rb : 0;
    this.ax = a[0]; this.ay = a[1]; this.az = a[2]; this.bx = x; this.by = y; this.bz = z; this.r1 = cone ? p.ra : 0; this.r2 = cone ? p.rb : 0; this.l2 = l2; this.il2 = 1 / (l2 || 1); this.rr = rr; this.a2 = l2 - rr * rr; this.cc = (rr < 0 ? -1 : rr > 0 ? 1 : 0) * rr * rr;
    this.ix = cone ? 0 : 1 / p.r[0]; this.iy = cone ? 0 : 1 / p.r[1]; this.iz = cone ? 0 : 1 / p.r[2]; this.rm = cone ? 0 : Math.min(p.r[0], p.r[1], p.r[2]); this.turned = !!p.qi;
    const cut = p.t === 2, e = cut ? p.round : 0; this.hx = cut ? p.r[0] - e : 0; this.hy = cut ? p.r[1] - e : 0; this.hz = cut ? p.r[2] - e : 0; this.e = e;
    const m = p.qi ? new THREE.Matrix4().makeRotationFromQuaternion(p.qi).elements : ONE; this.m0 = m[0]; this.m1 = m[1]; this.m2 = m[2]; this.m4 = m[4]; this.m5 = m[5]; this.m6 = m[6]; this.m8 = m[8]; this.m9 = m[9]; this.m10 = m[10];
    this.r = p.color.r; this.g = p.color.g; this.b = p.color.b; this.glow = p.glow; const to = p.to || p.color; this.runs = !!p.to || (p.glowTo !== undefined && p.glowTo !== p.glow); this.tr = to.r; this.tg = to.g; this.tb = to.b; this.glowTo = p.glowTo ?? p.glow; this.jelly = p.jelly || 0; this.ck = p.ck; this.cw = p.cw; this.b1 = p.bone ? bones.get(p.bone).index : -1; this.b2 = p.bone2 && cone ? bones.get(p.bone2).index : -1;
  }
}
const ONE = new THREE.Matrix4().elements;
function primDist(p, x, y, z) {
  let px = x - p.ax, py = y - p.ay, pz = z - p.az;
  if (p.t === 0) { // round cone (iq)
    const l2 = p.l2; if (l2 < 1e-10) return Math.sqrt(px * px + py * py + pz * pz) - Math.max(p.r1, p.r2);
    const yy = px * p.bx + py * p.by + pz * p.bz, zz = yy - l2, qx = px * l2 - p.bx * yy, qy = py * l2 - p.by * yy, qz = pz * l2 - p.bz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = p.cc * x2;
    if ((zz < 0 ? -z2 : z2) * p.a2 > k) return Math.sqrt(x2 + z2) * p.il2 - p.r2;
    if ((yy < 0 ? -y2 : y2) * p.a2 < k) return Math.sqrt(x2 + y2) * p.il2 - p.r1;
    return (Math.sqrt(x2 * p.a2 * p.il2) + yy * p.rr) * p.il2 - p.r1;
  }
  if (p.turned) { const u = px, v = py, w = pz; px = p.m0 * u + p.m4 * v + p.m8 * w; py = p.m1 * u + p.m5 * v + p.m9 * w; pz = p.m2 * u + p.m6 * v + p.m10 * w; }
  if (p.t === 2) { // block with its edges off (iq)
    px = (px < 0 ? -px : px) - p.hx; py = (py < 0 ? -py : py) - p.hy; pz = (pz < 0 ? -pz : pz) - p.hz; const m = Math.max(px, py, pz); if (m <= 0) return m - p.e;
    if (px < 0) px = 0; if (py < 0) py = 0; if (pz < 0) pz = 0; return Math.sqrt(px * px + py * py + pz * pz) - p.e;
  }
  px *= p.ix; py *= p.iy; pz *= p.iz; const k0 = Math.sqrt(px * px + py * py + pz * pz); px *= p.ix; py *= p.iy; pz *= p.iz; const k1 = Math.sqrt(px * px + py * py + pz * pz);
  return k1 < 1e-9 ? -p.rm : (k0 * (k0 - 1)) / k1;
}
