// ningine/world/vegetation — the systems that put plant life and dressing on a world: instanced grass, instanced copies with per-copy culling, scatter.
// What is planted (trees, rocks, flowers…) comes from an asset library; this module only knows how to draw many of something cheaply.
import * as THREE from 'three';
import { GLSL_ENV } from '../render/env.js';
import { TAU } from '../core/math.js';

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
