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
  g.userData.lods = lods; g.setDrawRange(0, lods[0].count); return g;
}
/** choose the version a mesh draws: level() for the view (and its outline), a fixed coarse one for the shadow pass */
export function useLod(mesh, level, shadow = null) {
  const L = mesh.geometry.userData.lods; if (!L) return;
  const view = () => { const l = L[Math.min(L.length - 1, level())]; mesh.geometry.setDrawRange(l.start, l.count); };
  mesh.onBeforeRender = view; if (mesh.outline) mesh.outline.onBeforeRender = view;
  if (shadow !== null) { const s = L[Math.min(L.length - 1, shadow)]; mesh.onBeforeShadow = () => mesh.geometry.setDrawRange(s.start, s.count); }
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
export function facet(geo) { const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals(); return g; }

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

/** lathe from profile [[r,y],...] with smooth normals */
export function lathe(profile, seg = 16) {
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
export { mergeVertices, lerp };
