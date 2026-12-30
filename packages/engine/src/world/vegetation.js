// ningine/world/vegetation — the systems that put plant life and dressing on a world: instanced grass, instanced copies with per-copy culling, scatter.
// What is planted (trees, rocks, flowers…) comes from an asset library; this module only knows how to draw many of something cheaply.
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN, GLSL_PAINT } from '../render/env.js';
import { TAU } from '../core/math.js';

// ───────────────────────── grass ─────────────────────────
// everything is lit per vertex: a tuft takes one reading of the sun's shadow at its root, so there is nothing a pixel could add.
// A blade comes out of the ground in the ground's own colour and only finds its own further up: turf and grass are one surface, not blades stuck into a carpet
const G_VERT = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
${GLSL_PAINT}
attribute vec4 aOffset; attribute vec4 aColorRot; attribute vec2 aBlade;   // of a corner of a blade: its tone, and how far along the blade it is; of the whole tuft: root and size; colour, and packed into one number the light its ground has (whole part, of 63) and its heading (fraction of a turn)
uniform vec4 uActors[8]; uniform int uActorN; uniform vec3 uTipColor, uRoot;
varying vec3 vCol;
void main(){
  float turn = fract(aColorRot.w) * 6.2832, cs = cos(turn), sn = sin(turn), light = floor(aColorRot.w) / 63.0;
  vec4 cov = ninPaint(aOffset.xz, textureLod(uCloudTex, aOffset.xz * 0.045, 0.0).g);   // what has come over the ground has come over what grows there: burnt down to stubble, weighed down by rime, grown rank
  float tall = aOffset.w * (1.0 - 0.80 * cov.z) * (1.0 - 0.22 * cov.y) * (1.0 + 0.45 * cov.w);
  vec3 p = position; p.xz = mat2(cs, -sn, sn, cs) * p.xz; p *= vec3(aOffset.w, tall, aOffset.w);
  float h = aBlade.y, aShade = aBlade.x;
  vec3 wp = p + aOffset.xyz;
  float ph = aOffset.x * 0.22 + aOffset.z * 0.17;
  // rolling gust bands sweep across the field (two incommensurate waves)
  float gust = sin(uTime * 0.9 - dot(aOffset.xz, uWind.xy) * 0.16 + sin(ph * 0.5) * 1.5) * 0.5 + 0.5;
  gust = gust * gust * (0.6 + 0.4 * sin(uTime * 0.37 + ph * 0.23));
  vec2 sway = uWind.xy * (sin(uTime * 2.1 + ph * 2.0 + aShade * 2.0) * 0.1 + gust * 0.42 * uWind.w + sin(uTime * 5.3 + ph * 7.0 + aShade * 5.0) * 0.025) * uWind.z;
  // where a gust front goes through, all of it lies down before it, and gets up again behind
  float lag = dot(aOffset.xz, uFront.xy) - uFront.z + sin(ph * 9.0) * 0.5, wave = uFront.w * (lag > 0.0 ? exp(-lag * lag * 0.7) : exp(lag * 0.42) * (0.72 + 0.28 * sin(lag * 3.2 + ph * 5.0)));
  sway += uFront.xy * wave * 0.95; gust = max(gust, wave);
  // bend away from actors
  vec2 push = vec2(0.0);
  for (int i = 0; i < 8; i++) { if (i >= uActorN) break; vec3 d = aOffset.xyz - uActors[i].xyz; float r = uActors[i].w; float l = length(d.xz); float k = (1.0 - smoothstep(r * 0.4, r, l)) * step(abs(d.y), 1.6) * step(0.001, r); push += (d.xz / max(l, 0.05)) * k * 0.55; }
  push += ninThump(aOffset.xz) * 0.85;   // (and what comes down hard on the ground goes through it as a ring)
  wp.xz += (sway + push) * h * h * aOffset.w; wp.y -= (dot(push, push) * 0.5 + dot(sway, sway) * 0.6) * h * aOffset.w;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  float drift = textureLod(uCloudTex, aOffset.xz * 0.045, 0.0).r;
  float shadow = ninCloudShadow(wp) * ninSun(ninSunPos(aOffset.xyz + vec3(0.0, 0.12, 0.0), vec3(0.0, 1.0, 0.0)));
  vec3 body = mix(aColorRot.rgb, uTipColor, h * h * (0.26 + 0.34 * gust)) * (0.88 + 0.24 * aShade);
  vec3 base = mix(uRoot * (0.80 + 0.34 * h), body, smoothstep(0.05, 0.75, h)) * ninDrift(drift) * mix(uShadowColor * 0.82 + 0.06, vec3(1.0), light);
  base = mix(base * (1.0 - 0.26 * cov.x), vec3(0.36, 0.72, 0.20) * (0.55 + 0.7 * h), cov.w * 0.5); base = mix(base, vec3(0.30, 0.20, 0.14), cov.z * 0.86); base = mix(base, vec3(0.88, 0.95, 1.0), cov.y * (0.40 + 0.55 * h));
  vCol = ninFog(ninShade(base, vec3(0.0, 1.0, 0.0), shadow * (0.82 + 0.18 * h)), wp, cameraPosition);
}`;
const G_FRAG = /* glsl */ `varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.0); }`;

/**
 * One tuft, drawn two ways out of one buffer: up close a spray of narrow blades with a bend in them, for the usual far view a few broad straight ones.
 * Blades stand round the middle and lean outward; y runs 0..1 along a blade, and all of it is in units of the tuft's height
 */
function tuft(height, width) {
  const pos = [], blade = [], idx = [], lods = [], G = 2.39996;
  for (const [n, rows, wide, spread, long] of [[9, [0, 0.55], 1, 0.30, 1], [5, [0], 1.75, 0.24, 1.08]]) {
    const start = idx.length;
    for (let b = 0; b < n; b++) {
      const a = b * G + 0.4, rr = spread * Math.sqrt((b + 0.35) / n), dir = a + Math.sin(b * 5.1) * 0.8, hh = long * (0.62 + 0.38 * (((b * 7) % 5) / 4)), lean = (0.26 + 0.3 * (((b * 5) % 7) / 6)) * hh, w = (width * wide * (0.8 + 0.4 * (((b * 3) % 4) / 3))) / height, base = pos.length / 3, tone = ((b * 11) % 9) / 8;
      const ox = (Math.cos(a) * rr) / height, oz = (Math.sin(a) * rr) / height, dx = Math.cos(dir), dz = Math.sin(dir), k = lean / 1, pt = (u, v) => { pos.push(ox + dz * u * w + dx * k * v * v, v * hh, oz - dx * u * w + dz * k * v * v); blade.push(tone, v); };
      rows.forEach((v) => { const t = v ? 0.78 : 1; pt(-t, v); pt(t, v); }); pt(0, 1);
      for (let r = 0; r < rows.length; r++) { const q = base + r * 2; if (r < rows.length - 1) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else idx.push(q, q + 1, q + 2); }
    }
    lods.push({ start, count: idx.length - start });
  }
  return { pos: new THREE.Float32BufferAttribute(pos, 3), blade: new THREE.Float32BufferAttribute(blade, 2), idx: new THREE.Uint16BufferAttribute(idx, 1), lods };
}

/** a tuft on the rim of something: its blades lean out toward +z, and most of them have given in and hang down before it */
function hangs(height, width) {
  const pos = [], blade = [], idx = [], lods = []; for (const [n, rows, wide] of [[9, [0, 0.34, 0.68], 1.15], [5, [0, 0.5], 1.9]]) {
    const start = idx.length; for (let b = 0; b < n; b++) { const u0 = ((b + 0.5) / n - 0.5) * 2, dir = u0 * 0.75, len = 0.75 + 0.45 * (((b * 7) % 5) / 4), up = 0.34 - 0.20 * (((b * 5) % 7) / 6), tone = ((b * 11) % 9) / 8, w = (width * wide * (0.9 + 0.5 * (((b * 3) % 4) / 3))) / height, base = pos.length / 3, dx = Math.sin(dir), dz = Math.cos(dir), at = (v) => { const out = 0.60 * len * (1 - (1 - v) * (1 - v)), y = up * Math.sin(Math.min(1, v * 1.6) * Math.PI * 0.5) - 0.95 * len * v * v * v; return [u0 * 0.20 / height + dx * out, y, dz * out - 0.02]; }, pt = (u, v) => { const [x, y, z] = at(v); pos.push(x + dz * u * w, y, z - dx * u * w); blade.push(tone, 0.25 + 0.75 * v); };
      rows.forEach((v) => { const t = 1 - v * 0.35; pt(-t, v); pt(t, v); }); pt(0, 1); for (let r = 0; r < rows.length; r++) { const q = base + r * 2; if (r < rows.length - 1) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else idx.push(q, q + 1, q + 2); } }
    lods.push({ start, count: idx.length - start });
  } return { pos: new THREE.Float32BufferAttribute(pos, 3), blade: new THREE.Float32BufferAttribute(blade, 2), idx: new THREE.Uint16BufferAttribute(idx, 1), lods };
}

/**
 * instanced grass tufts, split into ground cells so that off-screen ones are never drawn and far ones are drawn coarser. items: [{x,y,z,s,rot,color:[r,g,b],light?}] → Group of cell meshes.
 * root: the colour of the ground it grows out of; light (per tuft): how much sky its ground sees, 0..1; hang: tufts on a rim (rot: which way is down)
 */
export function buildGrass(atm, items, { tipColor = 0xd8f08a, root = null, height = 0.5, width = 0.045, cell = 10, hang = false } = {}) {
  const T = hang ? hangs(height, width) : tuft(height, width);
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, atm.uniforms, { uTipColor: { value: new THREE.Color(tipColor) }, uRoot: { value: root ? new THREE.Color(...root) : new THREE.Color(0.35, 0.6, 0.3) } }),
    vertexShader: G_VERT, fragmentShader: G_FRAG, side: THREE.DoubleSide,
  });
  const cells = new Map(); for (const it of items) { const k = Math.floor(it.x / cell) * 4096 + Math.floor(it.z / cell); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(it); }
  const group = new THREE.Group(); group.matrixAutoUpdate = false; group.userData.count = items.length;
  for (const list of cells.values()) {
    const n = list.length, off = new Float32Array(n * 4), cr = new Float32Array(n * 4), box = new THREE.Box3(), p = new THREE.Vector3(); let sMax = 0;
    for (let i = 0; i < n; i++) { const it = list[i], q = i * 4, turn = it.rot / TAU; off[q] = it.x; off[q + 1] = it.y; off[q + 2] = it.z; off[q + 3] = it.s * height; cr[q] = it.color[0]; cr[q + 1] = it.color[1]; cr[q + 2] = it.color[2]; cr[q + 3] = Math.round((it.light ?? 1) * 63) + (turn - Math.floor(turn)) * 0.999; box.expandByPoint(p.set(it.x, it.y, it.z)); sMax = Math.max(sMax, it.s); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', T.pos); g.setAttribute('aBlade', T.blade); g.setIndex(T.idx); g.setDrawRange(T.lods[1].start, T.lods[1].count);
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 4)); g.setAttribute('aColorRot', new THREE.InstancedBufferAttribute(cr, 4)); g.instanceCount = n;
    const pad = sMax * height * 1.3 + 0.5; box.min.subScalar(pad); box.max.addScalar(pad); // blades lean and sway beyond their roots
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; Object.assign(m.userData, { count: n, box, lods: T.lods, lod: 1, mid: box.getCenter(new THREE.Vector3()) }); group.add(m);
  }
  return group;
}
/** draw only the grass cells the frustum can see, the near ones (within `near` metres of the camera) in full */
export function cullGrass(cells, frustum, eye, near = 56) {
  for (const m of cells) {
    const u = m.userData; if (!(m.visible = frustum.intersectsBox(u.box))) continue;
    const l = u.mid.distanceTo(eye) < near + (u.lod ? 0 : 5) ? 0 : 1; if (l !== u.lod) { u.lod = l; m.geometry.setDrawRange(u.lods[l].start, u.lods[l].count); }   // (a little slack, so that a pinch does not flicker)
  }
}

/** a floor has come or gone: blades whose root hid(x, z) says is under something are not there, all others stand as they were sown. Only the cells that reach into box [x0, z0, x1, z1] are gone through */
export function layGrass(cells, hid, [x0, z0, x1, z1]) {
  for (const m of cells) {
    const u = m.userData, b = u.box; if (b.max.x < x0 || b.min.x > x1 || b.max.z < z0 || b.min.z > z1) continue;
    const at = m.geometry.attributes.aOffset, a = at.array, own = u.own || (u.own = Float32Array.from({ length: u.count }, (_, i) => a[i * 4 + 3])); let any = false;
    for (let i = 0, q = 0; i < u.count; i++, q += 4) { if (a[q] < x0 || a[q] > x1 || a[q + 2] < z0 || a[q + 2] > z1) continue; const s = hid(a[q], a[q + 2]) ? 0 : own[i]; if (s !== a[q + 3]) { a[q + 3] = s; any = true; } } if (any) at.needsUpdate = true;
  }
}

/** place many copies of a geometry: items [{x,y,z,s,rot,tilt?,color?}] → InstancedMesh */
export function instanced(geo, mat, items, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
  items.forEach((it, i) => {
    e.set(it.tilt?.[0] ?? 0, it.rot ?? 0, it.tilt?.[1] ?? 0, 'YXZ'); q.setFromEuler(e); p.set(it.x, it.y, it.z);
    if (Array.isArray(it.s)) s.set(...it.s); else s.setScalar(it.s ?? 1);
    m.setMatrixAt(i, M.compose(p, q, s)); if (it.color !== undefined) m.setColorAt(i, c.set(it.color));
  });
  m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  m.castShadow = cast; m.receiveShadow = receive; m.frustumCulled = false; m.matrixAutoUpdate = false;
  // keep the full set aside: cullInstances() packs the copies that are in view to the front and draws only those
  if (!geo.boundingSphere) geo.computeBoundingSphere(); const bs = geo.boundingSphere, n = items.length, ctr = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { m.getMatrixAt(i, M); p.copy(bs.center).applyMatrix4(M); ctr.set([p.x, p.y, p.z, bs.radius * M.getMaxScaleOnAxis() + (cast ? 4.5 : 0.6)], i * 4); } // casters keep a margin for the shadow they throw into view
  m.userData.inst = { n, mats: m.instanceMatrix.array.slice(), cols: m.instanceColor ? m.instanceColor.array.slice() : null, ctr, shown: new Uint16Array(n), k: -1 };
  return m;
}
/** one copy of an instanced() mesh is there, or it is not */
export function showInstance(m, i, on) { const I = m.userData.inst, r = I.ctr[i * 4 + 3]; if (on === r > -1e5) return; I.ctr[i * 4 + 3] = on ? r + 1e6 : r - 1e6; }
/** one copy of an instanced() mesh stands otherwise than it did: its matrix, 16 numbers */
export function setInstance(m, i, e) { const I = m.userData.inst; I.mats.set(e, i * 16); I.k = -1; }
const _seen = new Uint16Array(65536);
/** draw only the copies of instanced() meshes that the frustum can see — and, if an eye is given, what comes into view if that moves or turns a little: more of it the further off it is */
export function cullInstances(meshes, frustum, eye = null) {
  const P = frustum.planes, ex = eye ? eye.x : 0, ez = eye ? eye.z : 0;
  for (const m of meshes) {
    const I = m.userData.inst, c = I.ctr, S = I.shown; let k = 0;
    each: for (let i = 0; i < I.n; i++) { const j = i * 4, x = c[j], y = c[j + 1], z = c[j + 2], r = -c[j + 3] - (eye ? 1.4 + 0.05 * (Math.abs(x - ex) + Math.abs(z - ez)) : 0); for (let q = 0; q < 6; q++) { const p = P[q], n = p.normal; if (n.x * x + n.y * y + n.z * z + p.constant < r) continue each; } _seen[k++] = i; }
    let same = k === I.k; for (let j = 0; same && j < k; j++) same = S[j] === _seen[j]; if (same) continue;
    I.k = k; m.count = k; m.visible = k > 0; if (m.outline && m.outline.isInstancedMesh) m.outline.count = k;
    const dst = m.instanceMatrix.array, src = I.mats, dc = I.cols ? m.instanceColor.array : null;
    for (let j = 0; j < k; j++) { const i = (S[j] = _seen[j]), a = j * 16, b = i * 16; for (let q = 0; q < 16; q++) dst[a + q] = src[b + q]; if (dc) { dc[j * 3] = I.cols[i * 3]; dc[j * 3 + 1] = I.cols[i * 3 + 1]; dc[j * 3 + 2] = I.cols[i * 3 + 2]; } }
    m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, k * 16); m.instanceMatrix.needsUpdate = true; if (dc) { m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, k * 3); m.instanceColor.needsUpdate = true; }
  }
}

/**
 * Poisson-ish scatter over a rect: accept(x,z) → falsy | item extras. Returns [{x,z,...}]
 */
export function scatter(rng, { x0, z0, w, d, count, minDist = 0, accept }) {
  const out = [], cell = Math.max(minDist, 0.01), grid = new Map(), key = (x, z) => ((Math.floor(x / cell) + 4096) << 13) | (Math.floor(z / cell) + 4096);
  for (let tries = 0; tries < count * 6 && out.length < count; tries++) {
    const x = x0 + rng.next() * w, z = z0 + rng.next() * d;
    if (minDist > 0) { let bad = false; const cx = Math.floor(x / cell), cz = Math.floor(z / cell); for (let i = -1; i <= 1 && !bad; i++) for (let j = -1; j <= 1; j++) { const p = grid.get(((cx + i + 4096) << 13) | (cz + j + 4096)); if (p && Math.hypot(p.x - x, p.z - z) < minDist) { bad = true; break; } } if (bad) continue; }
    const r = accept(x, z); if (!r) continue;
    const it = Object.assign({ x, z }, r === true ? {} : r); out.push(it); if (minDist > 0) grid.set(key(x, z), it);
  }
  return out;
}
