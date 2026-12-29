// ningine/mesh/geom — organic procedural geometry helpers (lofted tubes, noisy blobs, lathes, merging)
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TAU, lerp } from '../core/math.js';

const _c = new THREE.Color();
/** set per-vertex colour; c: colour | (x,y,z,nx,ny,nz,i)=>colour(hex or THREE.Color) */
export function paint(geo, c) {
  const p = geo.attributes.position, n = geo.attributes.normal, arr = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    let col = typeof c === 'function' ? c(p.getX(i), p.getY(i), p.getZ(i), n ? n.getX(i) : 0, n ? n.getY(i) : 1, n ? n.getZ(i) : 0, i) : c;
    if (!(col && col.isColor)) col = _c.set(col);
    arr[i * 3] = col.r; arr[i * 3 + 1] = col.g; arr[i * 3 + 2] = col.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return geo;
}
export function glow(geo, v) { const a = new Float32Array(geo.attributes.position.count); if (typeof v === 'function') { const p = geo.attributes.position; for (let i = 0; i < a.length; i++) a[i] = v(p.getX(i), p.getY(i), p.getZ(i)); } else a.fill(v); geo.setAttribute('aGlow', new THREE.BufferAttribute(a, 1)); return geo; }
export function merge(geos) {
  // normalise attribute sets so heterogeneous pieces can be merged
  const names = new Set(); for (const g of geos) for (const k in g.attributes) names.add(k);
  for (const g of geos) {
    const n = g.attributes.position.count;
    for (const k of names) if (!g.attributes[k]) { const size = k === 'uv' ? 2 : k === 'aGlow' ? 1 : k === 'skinIndex' || k === 'skinWeight' ? 4 : 3; const a = new Float32Array(n * size); if (k === 'color') a.fill(1); g.setAttribute(k, new THREE.BufferAttribute(a, size)); }
    if (!g.index) { const idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
  }
  return mergeGeometries(geos, false);
}
/** several versions of one model packed into a single geometry (finest first); each is drawn by its index range */
export function lodGeometry(geos) {
  const g = merge(geos), lods = []; let start = 0;
  for (const p of geos) { lods.push({ start, count: p.index.count }); start += p.index.count; }
  g.userData.lods = lods; g.userData.smooth = geos.every((p) => p.userData.smooth); g.setDrawRange(0, lods[0].count); return g;
}
/** one density of a geometry that has several, as a geometry of its own (its corners are shared, and it is made once): what is drawn in many copies is drawn in one of them */
export function lodView(geo, level) {
  const V = geo.userData.views || (geo.userData.views = {}), l = Math.min(level, geo.userData.lods.length - 1); if (V[l]) return V[l]; const g = (V[l] = new THREE.BufferGeometry()), L = geo.userData.lods[l];
  for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); g.setIndex(geo.index); g.setDrawRange(L.start, L.count); g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox; return g;
}
/** choose the version a mesh draws: level() for the view (and its outline), a fixed coarse one for the shadow pass */
export function useLod(mesh, level, shadow = null) {
  const L = mesh.geometry.userData.lods; if (!L) return;
  const view = () => { const l = L[Math.min(L.length - 1, level())]; mesh.geometry.setDrawRange(l.start, l.count); };
  const s = shadow === null ? null : L[Math.min(L.length - 1, shadow)];
  mesh.onBeforeRender = s ? (r, sc, cam, g, mat) => { if (mat.isCaster) mesh.geometry.setDrawRange(s.start, s.count); else view(); } : view; if (mesh.outline) mesh.outline.onBeforeRender = view;
}
export function xform(geo, { t, r, s } = {}) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...(t || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(r || [0, 0, 0]))), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...(s || [1, 1, 1])));
  geo.applyMatrix4(m); return geo;
}

/** noisy blob (icosphere displaced by noise): rocks, canopies, clouds. squash=[sx,sy,sz] */
export function blob(r = 1, detail = 2, noise = null, amp = 0.25, freq = 1.2, squash = [1, 1, 1], seedOff = 0) {
  let g = new THREE.IcosahedronGeometry(1, detail); g.deleteAttribute('uv'); g = mergeVertices(g, 1e-4);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = 1 + (noise ? noise.fbm3(x * freq + seedOff, y * freq + seedOff * 1.7, z * freq - seedOff, 3) * amp : 0);
    p.setXYZ(i, x * d * r * squash[0], y * d * r * squash[1], z * d * r * squash[2]);
  }
  g.computeVertexNormals(); return g;
}
/** faceted version (duplicate verts per face) for chiselled rock/crystal look */
export function facet(geo) { const g = geo.toNonIndexed(); g.computeVertexNormals(); return g; }

/**
 * Loft a tube along points. pts: [[x,y,z],...], radius: number | (t)=>r, seg: radial segments.
 * Uses parallel-transport frames; caps both ends with rounded tips.
 */
export function tube(pts, radius, seg = 7, { capStart = true, capEnd = true, ellipse = 1, twist = 0 } = {}) {
  const P = pts.map((p) => new THREE.Vector3(...p)), n = P.length, rf = typeof radius === 'function' ? radius : () => radius;
  const pos = [], idx = [], T = new THREE.Vector3(), N = new THREE.Vector3(), B = new THREE.Vector3(), prevT = new THREE.Vector3(), q = new THREE.Quaternion();
  T.subVectors(P[1], P[0]).normalize(); N.set(0, 0, 1); if (Math.abs(T.z) > 0.9) N.set(1, 0, 0); B.crossVectors(T, N).normalize(); N.crossVectors(B, T).normalize();
  for (let i = 0; i < n; i++) {
    prevT.copy(T);
    if (i === 0) T.subVectors(P[1], P[0]); else if (i === n - 1) T.subVectors(P[n - 1], P[n - 2]); else T.subVectors(P[i + 1], P[i - 1]);
    T.normalize(); q.setFromUnitVectors(prevT, T); N.applyQuaternion(q); B.crossVectors(T, N).normalize(); N.crossVectors(B, T).normalize();
    const t = i / (n - 1), r = rf(t), tw = twist * t;
    for (let j = 0; j < seg; j++) { const a = (j / seg) * TAU + tw, ca = Math.cos(a) * r, sa = Math.sin(a) * r * ellipse; pos.push(P[i].x + N.x * ca + B.x * sa, P[i].y + N.y * ca + B.y * sa, P[i].z + N.z * ca + B.z * sa); }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  const cap = (i, flip, on) => { if (!on) return; const c = pos.length / 3; const dir = flip ? -1 : 1, tt = new THREE.Vector3().subVectors(P[flip ? 0 : n - 1], P[flip ? 1 : n - 2]).normalize(); const r = rf(flip ? 0 : 1) * 0.5; pos.push(P[i].x + tt.x * r, P[i].y + tt.y * r, P[i].z + tt.z * r); for (let j = 0; j < seg; j++) { const a = i * seg + j, b = i * seg + ((j + 1) % seg); dir > 0 ? idx.push(a, b, c) : idx.push(b, a, c); } };
  cap(0, true, capStart); cap(n - 1, false, capEnd);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** lathe from profile [[r,y],...] with smooth normals. It may be given from the foot up or from the top down: either way its outside is out */
export function lathe(profile, seg = 16) {
  let area = 0; for (let i = 0; i < profile.length; i++) { const [r0, y0] = profile[i], [r1, y1] = profile[(i + 1) % profile.length]; area += r0 * y1 - r1 * y0; } if (area < -1e-6) profile = profile.slice().reverse();
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 0.0001), y)), seg); g.deleteAttribute('uv');
  const m = mergeVertices(g, 1e-4); m.computeVertexNormals(); return m;
}
/** smooth a polyline profile with catmull-rom (for lathes/tubes) */
export function smoothPts(pts, sub = 4) {
  const out = [], n = pts.length, d = pts[0].length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(i + 2, n - 1)];
    for (let s = 0; s < sub; s++) { const t = s / sub, t2 = t * t, t3 = t2 * t, v = []; for (let k = 0; k < d; k++) v.push(0.5 * (2 * p1[k] + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)); out.push(v); }
  }
  out.push(pts[n - 1].slice()); return out;
}
/** rounded, slightly irregular box (weathered stone / timber): subdivided + spherified corners + noise */
export function softBox(w, h, d, { bevel = 0.12, seg = 4, noise = null, amp = 0.03, freq = 1.5 } = {}) {
  let g = new THREE.BoxGeometry(w, h, d, Math.max(2, Math.round(seg * w / Math.max(w, h, d)) + 1), Math.max(2, Math.round(seg * h / Math.max(w, h, d)) + 1), Math.max(2, Math.round(seg * d / Math.max(w, h, d)) + 1));
  const uv = g.attributes.uv; g = mergeVertices(g.clone().deleteAttribute('normal').deleteAttribute('uv') || g, 1e-4);
  const p = g.attributes.position, hx = w / 2 - bevel, hy = h / 2 - bevel, hz = d / 2 - bevel;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const cx = Math.max(-hx, Math.min(hx, x)), cy = Math.max(-hy, Math.min(hy, y)), cz = Math.max(-hz, Math.min(hz, z));
    let dx = x - cx, dy = y - cy, dz = z - cz; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    const nn = noise ? noise.n3(x * freq, y * freq, z * freq) * amp : 0;
    p.setXYZ(i, cx + dx * (bevel + nn), cy + dy * (bevel + nn), cz + dz * (bevel + nn));
  }
  g.computeVertexNormals(); return g;
}
/**
 * Darken a model's vertex colours where it shuts itself in: under an eave, between two steps, where a leaf meets its stem. The model is stamped into a coarse grid and every
 * vertex looks out of it in a few directions — a few milliseconds once, nothing when it is drawn. strength: how dark the deepest corner gets; reach: how far a wall is felt,
 * as a share of the model's size; ground: it stands on something at its foot; tint: what the shade leaves of each channel (cool, like every shade here); by: the model that
 * shuts it in, if that is another one (leaves on a crown)
 */
export function occlude(geo, { strength = 0.75, reach = 0.32, ground = true, tint = [0.36, 0.33, 0.52], cells = 30, by = geo } = {}) {
  const p = geo.attributes.position, n = geo.attributes.normal, c = geo.attributes.color; if (!c || !n) return geo; by.computeBoundingBox(); const b = by.boundingBox, P = by.attributes.position, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z, size = Math.max(sx, sy, sz); if (!(size > 1e-4)) return geo;
  const h = size / cells, NX = Math.ceil(sx / h) + 3, NY = Math.ceil(sy / h) + 3, NZ = Math.ceil(sz / h) + 3, G = new Uint8Array(NX * NY * NZ), ox = b.min.x - h, oy = b.min.y - h, oz = b.min.z - h, ix = by.index, T = (ix ? ix.count : P.count) / 3, at = (t) => (ix ? ix.getX(t) : t);
  for (let t = 0; t < T; t++) {
    const i = at(t * 3), j = at(t * 3 + 1), k = at(t * 3 + 2), ax = P.getX(i), ay = P.getY(i), az = P.getZ(i), ux = P.getX(j) - ax, uy = P.getY(j) - ay, uz = P.getZ(j) - az, vx = P.getX(k) - ax, vy = P.getY(k) - ay, vz = P.getZ(k) - az;
    const m = Math.min(40, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)) / (h * 0.8)) + 1);
    for (let a = 0; a <= m; a++) for (let q = 0; q <= m - a; q++) { const u = a / m, v = q / m; G[(((az + uz * u + vz * v - oz) / h) | 0) * NX * NY + (((ay + uy * u + vy * v - oy) / h) | 0) * NX + (((ax + ux * u + vx * v - ox) / h) | 0)] = 1; }
  }
  const R = size * reach, steps = Math.max(3, Math.min(10, Math.round(R / h))), floor = b.min.y;
  for (let i = 0; i < p.count; i++) {
    const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i), x0 = p.getX(i) + nx * h * 1.6, y0 = p.getY(i) + ny * h * 1.6, z0 = p.getZ(i) + nz * h * 1.6; let shut = 0, all = 0;
    for (const [dx, dy, dz] of LOOK) { const w = dx * nx + dy * ny + dz * nz; if (w < 0.12) continue; all += w;
      for (let s = 0; s < steps; s++) { const d = ((s + 0.5) / steps) * R, x = x0 + dx * d, y = y0 + dy * d, z = z0 + dz * d; if (ground && y < floor) { shut += w * (1 - s / steps) * 0.7; break; } const a = ((x - ox) / h) | 0, e = ((y - oy) / h) | 0, f = ((z - oz) / h) | 0; if (x < ox || y < oy || z < oz || a >= NX || e >= NY || f >= NZ) break; if (G[f * NX * NY + e * NX + a]) { shut += w * (1 - (s / steps) * 0.7); break; } } }
    const k = all ? Math.min(1, (shut / all) * strength * 1.25) : 0; c.setXYZ(i, c.getX(i) * (1 - k * (1 - tint[0])), c.getY(i) * (1 - k * (1 - tint[1])), c.getZ(i) * (1 - k * (1 - tint[2])));
  }
  return geo;
}
/** the directions a vertex looks out in: twenty of them, evenly over the sphere */
const LOOK = Array.from({ length: 20 }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / 20, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
export { mergeVertices, lerp };

/**
 * How far a thing reaches sideways from its own upright axis, half metre by half metre from its foot up: [0…0.5, 0.5…1, …], n of them. parts: geometries that stand on one foot (s: how large), or
 * one Object3D with all that hangs on it. So nobody has to say how wide a thing is drawn: it says so itself. (What is seen through, and outlines, do not count; leaves do)
 */
export function profile(parts, s = 1, n = 12) {
  const wide = new Float32Array(n), read = (q, e, x0, y0, z0) => {
    const P = q.attributes.position, L = q.userData.lods, ix = q.index, start = L ? L.at(-1).start : 0, count = L ? L.at(-1).count : ix ? ix.count : P.count;   // (its coarsest mesh will do)
    for (let i = start; i < start + count; i++) { const v = ix ? ix.getX(i) : i, a = P.getX(v), b = P.getY(v), c = P.getZ(v), x = e ? e[0] * a + e[4] * b + e[8] * c + e[12] - x0 : a * s, y = e ? e[1] * a + e[5] * b + e[9] * c + e[13] - y0 : b * s, z = e ? e[2] * a + e[6] * b + e[10] * c + e[14] - z0 : c * s, k = Math.floor(y * 2); if (k < 0 || k >= n) continue; const r = Math.hypot(x, z); if (r > wide[k]) wide[k] = r; } };
  if (parts.isObject3D) { parts.updateMatrixWorld(true); const m = parts.matrixWorld.elements; parts.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.name !== 'outline' && !o.material.transparent && o.material.side !== THREE.BackSide) read(o.geometry, o.matrixWorld.elements, m[12], m[13], m[14]); }); } else for (const q of parts) if (q) read(q, null, 0, 0, 0);
  for (let k = 1, last = 0; k < n; k++) if (wide[k] > 0) { for (let j = last + 1; j < k; j++) wide[j] = Math.max(wide[last], wide[k]); last = k; }   // (a tall plain wall has corners only at its ends)
  return wide;
}
/** the widest such a profile is between two heights over its foot */
export const widest = (w, lo, hi) => { let r = 0; for (let k = Math.max(0, Math.floor(lo * 2)); k < w.length && k < hi * 2; k++) if (w[k] > r) r = w[k]; return r; };
