// ningine/world/vegetation — instanced grass, fluffy-canopy trees, rocks, flowers; scatter helpers
import * as THREE from 'three';
import { GLSL_ENV } from '../render/env.js';
import { toon } from '../render/toon.js';
import { blob, tube, merge, paint, xform, smoothPts, facet, lathe } from '../mesh/geom.js';
import { TAU, lerp, RNG, Noise } from '../core/math.js';
const vnoise = new Noise(41);

// ───────────────────────── grass ─────────────────────────
// everything is lit per vertex: a tuft takes one shadow sample at its root, so there is nothing a pixel could add
const G_VERT = /* glsl */ `
#include <common>
#include <packing>
#include <shadowmap_pars_vertex>
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
  float grassTap(vec2 uv, float z){ return step(z, unpackRGBAToDepth(texture2D(directionalShadowMap[0], uv))); }
#endif
${GLSL_ENV}
attribute vec4 aOffset; attribute vec4 aColorRot;
uniform vec4 uActors[8]; uniform int uActorN; uniform vec3 uTipColor;
varying vec3 vCol;
void main(){
  float cs = cos(aColorRot.w), sn = sin(aColorRot.w);
  vec3 p = position; p.xz = mat2(cs, -sn, sn, cs) * p.xz; p *= aOffset.w;
  float h = position.y;
  vec3 wp = p + aOffset.xyz;
  float ph = wp.x * 0.22 + wp.z * 0.17;
  // rolling gust bands sweep across the field (two incommensurate waves)
  float gust = sin(uTime * 0.9 - dot(aOffset.xz, uWind.xy) * 0.16 + sin(ph * 0.5) * 1.5) * 0.5 + 0.5;
  gust = gust * gust * (0.6 + 0.4 * sin(uTime * 0.37 + ph * 0.23));
  vec2 sway = uWind.xy * (sin(uTime * 2.1 + ph * 2.0) * 0.1 + gust * 0.42 * uWind.w + sin(uTime * 5.3 + ph * 7.0) * 0.025) * uWind.z;
  // bend away from actors
  vec2 push = vec2(0.0);
  for (int i = 0; i < 8; i++) { if (i >= uActorN) break; vec3 d = aOffset.xyz - uActors[i].xyz; float r = uActors[i].w; float l = length(d.xz); float k = (1.0 - smoothstep(r * 0.4, r, l)) * step(abs(d.y), 1.6) * step(0.001, r); push += (d.xz / max(l, 0.05)) * k * 0.55; }
  wp.xz += (sway + push) * h * h * aOffset.w; wp.y -= (dot(push, push) * 0.5 + dot(sway, sway) * 0.6) * h * aOffset.w;
  gl_Position = projectionMatrix * (modelViewMatrix * vec4(wp, 1.0));
  float shadow = ninCloudShadow(wp);
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    vec4 sc = directionalShadowMatrix[0] * vec4(aOffset.xyz + vec3(0.0, 0.1 + directionalLightShadows[0].shadowNormalBias, 0.0), 1.0);
    sc.xyz /= sc.w; sc.z += directionalLightShadows[0].shadowBias;
    if (sc.x >= 0.0 && sc.x <= 1.0 && sc.y >= 0.0 && sc.y <= 1.0 && sc.z <= 1.0) {
      vec2 t = directionalLightShadows[0].shadowRadius / directionalLightShadows[0].shadowMapSize;
      float s = (grassTap(sc.xy, sc.z) * 2.0 + grassTap(sc.xy + t * vec2(-0.8, -0.25), sc.z) + grassTap(sc.xy + t * vec2(0.25, -0.8), sc.z) + grassTap(sc.xy + t * vec2(0.8, 0.25), sc.z) + grassTap(sc.xy + t * vec2(-0.25, 0.8), sc.z)) / 6.0;
      shadow *= mix(1.0, s, directionalLightShadows[0].shadowIntensity);
    }
  #endif
  vec3 tip = mix(aColorRot.rgb, uTipColor, 0.34 + 0.3 * gust);
  vec3 base = mix(aColorRot.rgb * 0.8, tip, h * h);
  vCol = ninFog(ninShade(base, vec3(0.0, 1.0, 0.0), shadow * (0.86 + 0.14 * h)), wp, cameraPosition);
}`;
const G_FRAG = /* glsl */ `varying vec3 vCol; void main(){ gl_FragColor = vec4(vCol, 1.0); }`;

/** instanced grass tufts, split into ground cells so that off-screen ones are never drawn. items: [{x,y,z,s,rot,color:[r,g,b]}] → Group of cell meshes */
export function buildGrass(atm, items, { tipColor = 0xd8f08a, blades = 4, height = 0.5, width = 0.1, spread = 0.2, cell = 8 } = {}) {
  const pos = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = (b / blades) * TAU * 1.37 + 0.3, ca = Math.cos(a), sa = Math.sin(a), lean = 0.3, rr = b ? spread * (0.55 + 0.45 * ((b * 5) % 4) / 3) : 0, ox = Math.cos(a * 2.1 + 1) * rr, oz = Math.sin(a * 2.1 + 1) * rr, hh = height * (0.62 + 0.38 * ((b * 7) % 5) / 4), base = pos.length / 3;
    const pt = (u, v) => pos.push(ox + ca * u * width + sa * lean * v * v, v * hh / height, oz + sa * u * width - ca * lean * v * v);
    pt(-1, 0); pt(1, 0); pt(-0.68, 0.52 * height); pt(0.68, 0.52 * height); pt(0, height);
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }
  // normalise y so that "h" varying is 0..1
  for (let i = 1; i < pos.length; i += 3) pos[i] /= height; const yScale = height;
  for (let i = 0; i < pos.length; i += 3) { pos[i] /= yScale; pos[i + 2] /= yScale; }
  const aPos = new THREE.Float32BufferAttribute(pos, 3), aIdx = new THREE.Uint16BufferAttribute(idx, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.lights), atm.uniforms, { uTipColor: { value: new THREE.Color(tipColor) } }),
    vertexShader: G_VERT, fragmentShader: G_FRAG, lights: true, side: THREE.DoubleSide,
  });
  const cells = new Map(); for (const it of items) { const k = Math.floor(it.x / cell) * 4096 + Math.floor(it.z / cell); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(it); }
  const group = new THREE.Group(); group.matrixAutoUpdate = false; group.userData.count = items.length;
  for (const list of cells.values()) {
    const n = list.length, off = new Float32Array(n * 4), cr = new Float32Array(n * 4), box = new THREE.Box3(), p = new THREE.Vector3(); let sMax = 0;
    for (let i = 0; i < n; i++) { const it = list[i]; off.set([it.x, it.y, it.z, it.s * yScale], i * 4); cr.set([it.color[0], it.color[1], it.color[2], it.rot], i * 4); box.expandByPoint(p.set(it.x, it.y, it.z)); sMax = Math.max(sMax, it.s); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', aPos); g.setIndex(aIdx);
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 4)); g.setAttribute('aColorRot', new THREE.InstancedBufferAttribute(cr, 4)); g.instanceCount = n;
    const pad = sMax * height * 1.3 + 0.5; box.min.subScalar(pad); box.max.addScalar(pad); // blades lean and sway beyond their roots
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData.count = n; m.userData.box = box; group.add(m);
  }
  return group;
}

// ───────────────────────── trees ─────────────────────────
/** solid, softly lumpy canopy masses painted in three cel tones (deep underside → body → sun-struck crown) */
export function lobeGeometry(blobs, rng, colors = [0x2e7d4a, 0x58b356, 0xa6dd6a], flat = 0, detail = 2) {
  const geos = [], cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cC = new THREE.Color(colors[2]), c = new THREE.Color();
  let minY = Infinity, maxY = -Infinity; for (const b of blobs) { minY = Math.min(minY, b[1] - b[3]); maxY = Math.max(maxY, b[1] + b[3]); }
  for (const [bx, by, bz, br] of blobs) {
    const g = blob(br * 0.93, detail, vnoise, 0.2, 1.5 / br, [1, 0.84 - flat * 0.3, 1], rng.next() * 50); xform(g, { r: [0, rng.next() * 6, 0] }); xform(g, { t: [bx, by, bz] });
    paint(g, (x, y, z, nx, ny) => { const hgt = (y - minY) / (maxY - minY), n = vnoise.n3(x * 1.1, y * 1.1, z * 1.1), t = ny * 0.55 + hgt * 0.75 + n * 0.35 - 0.2; return t < 0.28 ? c.copy(cA) : t < 0.78 ? c.copy(cA).lerp(cB, 0.55 + 0.45 * Math.min(1, (t - 0.28) * 4)) : c.copy(cB).lerp(cC, Math.min(1, (t - 0.78) * 3.5)); });
    geos.push(g);
  }
  const g = merge(geos); g.deleteAttribute('uv'); return g;
}
/** conifer: stacked, drooping, scalloped skirts */
function pineTiers(rng, h, colors) {
  const geos = [], cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cC = new THREE.Color(colors[2]), c = new THREE.Color(), n = 5;
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), top = lerp(h * 0.62, h * 1.12, t), r = lerp(1.55, 0.5, t), hh = lerp(1.9, 1.25, t), g = lathe([[0, top], [r * 0.34, top - hh * 0.3], [r * 0.74, top - hh * 0.72], [r, top - hh], [r * 0.9, top - hh * 1.02], [r * 0.5, top - hh * 0.8], [0, top - hh * 0.62]], 11), p = g.attributes.position, ph = rng.next() * 6;
    for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), a = Math.atan2(z, x), rr = Math.hypot(x, z) / r, f = 1 + Math.cos(a * 6 + ph) * 0.17 * rr + vnoise.n3(x * 1.3, p.getY(k), z * 1.3) * 0.12 * rr; p.setXYZ(k, x * f, p.getY(k) - Math.cos(a * 6 + ph) * 0.14 * rr * rr, z * f); }
    g.computeVertexNormals(); paint(g, (x, y, z, nx, ny) => { const rr = Math.hypot(x, z) / r, k = ny * 0.5 + rr * 0.45 + vnoise.n3(x * 2, y * 2, z * 2) * 0.25; return k < 0.25 ? c.copy(cA) : k < 0.68 ? c.copy(cB) : c.copy(cB).lerp(cC, Math.min(1, (k - 0.68) * 3)); }); geos.push(g);
  }
  const g = merge(geos); g.deleteAttribute('uv'); return g;
}
export function lobeMaterial(atm, { sway = 0.05, rimColor = 0xf6ffd0 } = {}) { return toon(atm, { vertexColors: true, rim: 0.42, rimColor, sway: { amp: sway, freq: 1.5, start: 1.2 } }); }

/** fluffy canopy geometry: leaf cards scattered over blobs with spherical normals. blobs: [[x,y,z,r],...] */
export function canopyGeometry(blobs, rng, { cards = 46, cardSize = 0.62, colors = [0x2e7d4a, 0x58b356, 0xa6dd6a], flat = 0 } = {}) {
  const pos = [], nor = [], uv = [], col = [], idx = []; const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cC = new THREE.Color(colors[2]), c = new THREE.Color();
  let minY = Infinity, maxY = -Infinity; for (const b of blobs) { minY = Math.min(minY, b[1] - b[3]); maxY = Math.max(maxY, b[1] + b[3]); }
  const up = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), d = new THREE.Vector3();
  for (const [bx, by, bz, br] of blobs) {
    const n = Math.round(cards * br * br);
    for (let i = 0; i < n; i++) {
      // fibonacci-ish random direction, biased away from bottom
      const u = rng.next(), v = rng.next(), th = u * TAU, cy = lerp(-0.55, 1, v), sr = Math.sqrt(1 - cy * cy);
      d.set(Math.cos(th) * sr, cy * (1 - flat), Math.sin(th) * sr).normalize();
      const rr = br * rng.range(0.78, 1.02), px = bx + d.x * rr, py = by + d.y * rr * (1 - flat * 0.5), pz = bz + d.z * rr, s = cardSize * br * rng.range(0.8, 1.25);
      // card roughly tangent to the sphere, tilted randomly; normal = sphere direction (soft shading)
      up.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(); t1.crossVectors(d, up).normalize(); t2.crossVectors(d, t1).normalize();
      t1.addScaledVector(d, rng.range(-0.5, 0.5)).normalize(); t2.addScaledVector(d, rng.range(-0.5, 0.5)).normalize();
      const base = pos.length / 3, hgt = (py - minY) / (maxY - minY), shade = hgt * 0.7 + rng.range(0, 0.3) + (d.y > 0.2 ? 0.1 : -0.1);
      c.copy(cA).lerp(cB, Math.min(1, shade * 1.6)); if (shade > 0.62) c.lerp(cC, (shade - 0.62) * 2.2);
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(px + (t1.x * su + t2.x * sv) * s, py + (t1.y * su + t2.y * sv) * s, pz + (t1.z * su + t2.z * sv) * s);
        nor.push(d.x, d.y + 0.25, d.z); uv.push(su * 0.5 + 0.5, sv * 0.5 + 0.5); col.push(c.r, c.g, c.b);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
/** trunk with bend, root flare and a few branches; returns painted geometry */
export function trunkGeometry(rng, { h = 3, r = 0.28, bend = 0.5, branches = 2, colors = [0x5b4036, 0x8a6a52], seg = 7 } = {}) {
  const bx = rng.range(-bend, bend), bz = rng.range(-bend, bend);
  const spine = smoothPts([[0, -0.3, 0], [bx * 0.15, h * 0.3, bz * 0.15], [bx * 0.6, h * 0.65, bz * 0.6], [bx, h, bz]], 3);
  const geos = [tube(spine, (t) => r * (1 + Math.pow(1 - t, 6) * 1.1) * lerp(1, 0.5, t), seg, { capStart: false })];
  const tips = [[bx, h, bz]];
  for (let i = 0; i < branches; i++) {
    const t = rng.range(0.5, 0.8), a = rng.next() * TAU, len = h * rng.range(0.3, 0.5), sp = spine[Math.floor(t * (spine.length - 1))];
    const e = [sp[0] + Math.cos(a) * len * 0.8, sp[1] + len * 0.6, sp[2] + Math.sin(a) * len * 0.8];
    geos.push(tube(smoothPts([sp, [lerp(sp[0], e[0], 0.5), sp[1] + len * 0.15, lerp(sp[2], e[2], 0.5)], e], 3), (u) => r * lerp(0.45, 0.18, u), 5, { capStart: false })); tips.push(e);
  }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + rng.next(), l = r * rng.range(2.4, 3.4); geos.push(tube(smoothPts([[Math.cos(a) * r * 0.5, h * 0.2, Math.sin(a) * r * 0.5], [Math.cos(a) * r * 1.3, 0.12, Math.sin(a) * r * 1.3], [Math.cos(a) * l, -0.22, Math.sin(a) * l]], 3), (u) => r * lerp(0.5, 0.14, u), 5, { capStart: false })); }   // buttress roots
  const g = merge(geos), cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color();
  paint(g, (x, y, z, nx) => c.copy(cA).lerp(cB, Math.min(1, Math.max(0, nx * 0.5 + 0.5 + Math.sin(y * 9 + x * 5) * 0.15))));
  g.userData.tips = tips; return g;
}

/**
 * Tree archetype → {trunk, leaves} geometries (leaves may be null). kinds: broadleaf | pine | blossom | dead | palm | bush
 */
export function makeTree(kind, seed, opt = {}) {
  const rng = new RNG(seed); let trunk, blobs = [], canopyOpt = {};
  if (kind === 'pine') {
    const h = opt.h ?? rng.range(4.5, 6.5);
    trunk = trunkGeometry(rng, { h: h * 0.9, r: 0.22, bend: 0.15, branches: 0, colors: opt.bark || [0x4a362e, 0x7a5a48] });
    for (let i = 0; i < 5; i++) { const t = i / 4; blobs.push([rng.range(-0.1, 0.1), lerp(h * 0.38, h * 1.02, t), rng.range(-0.1, 0.1), lerp(1.45, 0.45, t)]); }
    canopyOpt = { cards: 30, cardSize: 0.5, flat: 0.45, colors: opt.leaf || [0x1f5a4a, 0x2f8a5c, 0x7fcf8a] };
  } else if (kind === 'bush') {
    trunk = null; const n = 2 + ((rng.next() * 2) | 0); for (let i = 0; i < n; i++) blobs.push([rng.range(-0.5, 0.5), rng.range(0.35, 0.6), rng.range(-0.5, 0.5), rng.range(0.5, 0.8)]);
    canopyOpt = { cards: 40, cardSize: 0.6, colors: opt.leaf || [0x2e7d4a, 0x58b356, 0xb6e86a] };
  } else if (kind === 'dead') {
    trunk = trunkGeometry(rng, { h: opt.h ?? rng.range(2.5, 4), r: 0.24, bend: 0.9, branches: 4, colors: opt.bark || [0x2e2428, 0x5a4648] });
  } else if (kind === 'palm') {
    const h = opt.h ?? rng.range(4, 5.5); trunk = trunkGeometry(rng, { h, r: 0.2, bend: 1.2, branches: 0, colors: opt.bark || [0x6b5540, 0xa58a62] });
    const tip = trunk.userData.tips[0]; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; blobs.push([tip[0] + Math.cos(a) * 0.9, tip[1] - 0.05, tip[2] + Math.sin(a) * 0.9, 0.62]); } blobs.push([tip[0], tip[1] + 0.25, tip[2], 0.6]);
    canopyOpt = { cards: 34, cardSize: 0.75, flat: 0.6, colors: opt.leaf || [0x2f7a4a, 0x5fc060, 0xc8ee7a] };
  } else { // broadleaf / blossom
    const h = opt.h ?? rng.range(2.8, 4.2); trunk = trunkGeometry(rng, { h, r: opt.r ?? 0.3, bend: 0.7, branches: 2, colors: opt.bark || [0x5b4036, 0x8f6d55] });
    for (const t of trunk.userData.tips) blobs.push([t[0], t[1] + 0.5, t[2], rng.range(1.25, 1.75) * (opt.canopy ?? 1)]);
    const n = 2 + ((rng.next() * 3) | 0), tp = trunk.userData.tips[0];
    for (let i = 0; i < n; i++) { const a = rng.next() * TAU, d = rng.range(0.9, 1.6); blobs.push([tp[0] + Math.cos(a) * d, tp[1] + rng.range(0.1, 1.2), tp[2] + Math.sin(a) * d, rng.range(0.9, 1.3) * (opt.canopy ?? 1)]); }
    canopyOpt = { cards: 30, cardSize: 0.58, colors: opt.leaf || (kind === 'blossom' ? [0xd66a9a, 0xf5a0c0, 0xffe0ea] : [0x2a7a48, 0x52b356, 0xb8e86c]) };
  }
  let lobes = null, leaves = null;
  if (kind === 'pine') lobes = pineTiers(rng, opt.h ?? 5.5, canopyOpt.colors);
  else if (blobs.length) { lobes = lobeGeometry(blobs, rng, canopyOpt.colors, canopyOpt.flat ?? 0, opt.lobeDetail ?? 2); leaves = canopyGeometry(blobs.map((b) => [b[0], b[1], b[2], b[3] * 1.04]), rng, { ...canopyOpt, cards: (canopyOpt.cards ?? 30) * (opt.lobeDetail === 1 ? 0.22 : 0.42), cardSize: (canopyOpt.cardSize ?? 0.58) * 0.9 }); }
  return { trunk, leaves, lobes, blobs };
}

/** foliage material (alpha-cut leaf cards, wind sway, soft sphere normals) */
export function foliageMaterial(atm, leafTex, { sway = 0.045, rim = 0.5, rimColor = 0xf6ffd0 } = {}) {
  const m = toon(atm, { map: leafTex, alphaCut: true, vertexColors: true, side: THREE.DoubleSide, sway: { amp: sway, freq: 1.7, start: 1.0 }, rim, rimColor });
  return m;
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
  m.userData.inst = { n, mats: m.instanceMatrix.array.slice(), cols: m.instanceColor ? m.instanceColor.array.slice() : null, ctr, key: '' };
  return m;
}
const _sph = new THREE.Sphere();
/** draw only the copies of instanced() meshes that the frustum can see */
export function cullInstances(meshes, frustum) {
  for (const m of meshes) {
    const I = m.userData.inst, c = I.ctr; let k = 0, key = '';
    for (let i = 0; i < I.n; i++) { _sph.center.set(c[i * 4], c[i * 4 + 1], c[i * 4 + 2]); _sph.radius = c[i * 4 + 3]; if (frustum.intersectsSphere(_sph)) { key += String.fromCharCode(i); k++; } }
    if (key === I.key) continue; I.key = key; m.count = k; m.visible = k > 0; if (m.outline && m.outline.isInstancedMesh) m.outline.count = k;
    const dst = m.instanceMatrix.array, dc = I.cols ? m.instanceColor.array : null;
    for (let j = 0; j < k; j++) { const i = key.charCodeAt(j); for (let q = 0; q < 16; q++) dst[j * 16 + q] = I.mats[i * 16 + q]; if (dc) { dc[j * 3] = I.cols[i * 3]; dc[j * 3 + 1] = I.cols[i * 3 + 1]; dc[j * 3 + 2] = I.cols[i * 3 + 2]; } }
    m.instanceMatrix.needsUpdate = true; if (dc) m.instanceColor.needsUpdate = true;
  }
}

/** rock archetype geometry (noise-displaced, optionally faceted) */
export function rockGeometry(noise, seed, { faceted = true, squash = [1, 0.7, 1], amp = 0.38, detail = 2, colors = [0x6f7486, 0xa9afbf], cuts = 7, moss = null } = {}) {
  const rng = new RNG(seed * 97 + 3), parts = [], n = 1 + (seed % 3 === 0 ? 2 : seed % 3 === 1 ? 1 : 0);
  for (let j = 0; j < n; j++) { // a main mass with one or two companions leaning on it
    const sc = j ? rng.range(0.42, 0.62) : 1; let g = blob(sc, detail, noise, amp * 0.7, 1.1, [squash[0] * rng.range(0.85, 1.15), squash[1] * (j ? 0.9 : 1), squash[2] * rng.range(0.85, 1.15)], seed * 3.1 + j * 7);
    const p = g.attributes.position, pl = []; for (let k = 0; k < cuts; k++) { const a = rng.next() * TAU, e = rng.range(-0.15, 0.9), nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e); pl.push([nx, ny, nz, sc * squash[1] * rng.range(0.55, 0.85) * (0.6 + 0.4 * Math.abs(ny)) + sc * (1 - Math.abs(ny)) * rng.range(0.25, 0.45)]); }
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [nx, ny, nz, d] of pl) { const o = x * nx + y * ny + z * nz - d; if (o > 0) { x -= nx * o; y -= ny * o; z -= nz * o; } } p.setXYZ(i, x, y, z); }
    if (j) { const a = rng.next() * TAU; xform(g, { r: [rng.range(-0.3, 0.3), rng.next() * 6, rng.range(-0.3, 0.3)] }); xform(g, { t: [Math.cos(a) * 0.95, -0.22, Math.sin(a) * 0.95] }); }
    parts.push(g);
  }
  let g = n > 1 ? merge(parts) : parts[0]; if (faceted) g = facet(g); else g.computeVertexNormals();
  const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cM = moss ? new THREE.Color(moss) : null, c = new THREE.Color();
  paint(g, (x, y, z, nx, ny) => { const band = 0.92 + 0.08 * Math.sin(y * 11 + x * 2), k = Math.min(1, Math.max(0, ny * 0.62 + 0.36 + y * 0.18)); c.copy(cA).lerp(cB, k * k * (3 - 2 * k)).multiplyScalar(band); if (cM && ny > 0.72 && noise.n3(x * 1.6, y, z * 1.6) > -0.15) c.lerp(cM, 0.75); return c; }); return g;
}

/** a cluster of six-sided prisms with faceted points */
export function crystalGeometry(seed, { n = 5, h = 1.6, colors = [0x7a5cff, 0xc8b0ff] } = {}) {
  const rng = new RNG(seed), geos = [], cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const hh = h * rng.range(0.42, 1) * (i === 0 ? 1.2 : 1), r = hh * rng.range(0.11, 0.17), tip = hh * rng.range(0.2, 0.32);
    let g = lathe([[0, -0.2], [r * 1.05, -0.2], [r * 0.92, hh * 0.5], [r * 0.86, hh - tip], [r * 0.3, hh - tip * 0.25], [0, hh]], 6); g.scale(1, 1, rng.range(0.7, 1)); g.deleteAttribute('uv'); g = facet(g);
    const a = rng.next() * TAU, tilt = i === 0 ? 0.08 : rng.range(0.25, 0.75), d = i === 0 ? 0 : rng.range(0.14, 0.36) * h;
    xform(g, { r: [Math.cos(a) * tilt, rng.next() * 3, Math.sin(a) * tilt] }); xform(g, { t: [Math.sin(a) * d, -0.1, -Math.cos(a) * d] });
    paint(g, (x, y, z, nx, ny) => c.copy(cA).lerp(cB, Math.min(1, Math.max(0, y / (h * 1.1) * 0.7 + (nx + ny) * 0.22 + 0.12)))); geos.push(g);
  }
  const g = merge(geos); const gl = new Float32Array(g.attributes.position.count); const p = g.attributes.position; for (let i = 0; i < gl.length; i++) gl[i] = Math.min(1, Math.max(0, p.getY(i) / h)) * 0.8; g.setAttribute('aGlow', new THREE.BufferAttribute(gl, 1));
  return g;
}
export function flowerGeometry(petal = 0xffffff, core = 0xffd24a, stem = 0x4f9a4a, { r = 0.2, h = 0.34, petals = 5 } = {}) {
  const pos = [], col = [], idx = [], cP = new THREE.Color(petal), cC = new THREE.Color(core), cS = new THREE.Color(stem), cT = cP.clone().lerp(new THREE.Color(0xffffff), 0.35);
  const tri = (a, b, c2, cols) => { const base = pos.length / 3; pos.push(...a, ...b, ...c2); for (const cc of cols) col.push(cc.r, cc.g, cc.b); idx.push(base, base + 1, base + 2); };
  tri([-0.022, 0, 0], [0.022, 0, 0], [0, h, 0], [cS, cS, cS]); tri([0, 0, -0.022], [0, 0, 0.022], [0, h, 0], [cS, cS, cS]);
  tri([-0.1, 0.02, 0.03], [0.02, 0.02, -0.02], [-0.02, 0.12, 0.1], [cS, cS, cS]);
  for (let i = 0; i < petals; i++) { // each petal: a kite, cupped upward, wound to face the sky
    const a = (i / petals) * TAU, w = (TAU / petals) * 0.46, c = [0, h, 0], l = [Math.cos(a - w) * r * 0.62, h + 0.035, Math.sin(a - w) * r * 0.62], t = [Math.cos(a) * r, h + 0.06, Math.sin(a) * r], rgt = [Math.cos(a + w) * r * 0.62, h + 0.035, Math.sin(a + w) * r * 0.62];
    tri(c, rgt, l, [cP, cP, cP]); tri(l, rgt, t, [cP, cP, cT]);
  }
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU, a2 = a + TAU / 5, rc = r * 0.26; tri([0, h + 0.05, 0], [Math.cos(a2) * rc, h + 0.03, Math.sin(a2) * rc], [Math.cos(a) * rc, h + 0.03, Math.sin(a) * rc], [cC, cC, cC]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1; g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3)); return g;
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
