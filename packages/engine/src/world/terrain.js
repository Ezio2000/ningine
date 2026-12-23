// ningine/world/terrain — continuous heightfield surfaces (ground + floating islands), splat-shaded meshes
import * as THREE from 'three';
import { GLSL_ENV } from '../render/env.js';
import { clamp, lerp } from '../core/math.js';

const NONE = -1e9;

/**
 * A walkable surface: uniform height grid with optional mask (floating islands / platforms).
 * heightFn(x,z) → y ; maskFn(x,z) → signed distance (negative inside) or omitted for full rect.
 */
export class Surface {
  constructor({ id = 0, x0, z0, w, d, res = 1, heightFn, maskFn = null, thickness = Infinity }) {
    Object.assign(this, { id, x0, z0, w, d, res, heightFn, maskFn, thickness });
    this.nx = Math.round(w / res) + 1; this.nz = Math.round(d / res) + 1;
    this.h = new Float32Array(this.nx * this.nz); this.in = new Uint8Array(this.nx * this.nz);
    this.minY = Infinity; this.maxY = -Infinity;
    this.rebuild();
  }
  rebuild() {
    const { nx, nz, res, x0, z0 } = this;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + i * res, z = z0 + j * res, k = j * nx + i, y = this.heightFn(x, z);
      this.h[k] = y; this.in[k] = !this.maskFn || this.maskFn(x, z) < 0 ? 1 : 0;
      if (this.in[k]) { if (y < this.minY) this.minY = y; if (y > this.maxY) this.maxY = y; }
    }
  }
  inside(x, z) {
    const fx = (x - this.x0) / this.res, fz = (z - this.z0) / this.res;
    if (fx < 0 || fz < 0 || fx > this.nx - 1 || fz > this.nz - 1) return false;
    if (!this.maskFn) return true;
    return this.in[Math.round(fz) * this.nx + Math.round(fx)] === 1 && this.maskFn(x, z) < 0;
  }
  /** bilinear height; NONE (-1e9) when off the surface */
  heightAt(x, z) {
    const fx = (x - this.x0) / this.res, fz = (z - this.z0) / this.res, nx = this.nx;
    if (fx < 0 || fz < 0 || fx >= nx - 1 || fz >= this.nz - 1) return NONE;
    if (this.maskFn && this.maskFn(x, z) >= 0) return NONE;
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i, h = this.h;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
  }
  /** unmasked bilinear height (clamped to bounds) */
  rawHeight(x, z) {
    const nx = this.nx, fx = clamp((x - this.x0) / this.res, 0, nx - 1.001), fz = clamp((z - this.z0) / this.res, 0, this.nz - 1.001);
    const i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * nx + i, h = this.h;
    return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + nx] * (1 - u) + h[k + nx + 1] * u) * v;
  }
  normalAt(x, z, out) {
    const e = this.res * 0.6, hx = this.rawHeight(x + e, z) - this.rawHeight(x - e, z), hz = this.rawHeight(x, z + e) - this.rawHeight(x, z - e);
    return out.set(-hx, 2 * e, -hz).normalize();
  }
  slopeAt(x, z) { const e = this.res; const hx = this.rawHeight(x + e, z) - this.rawHeight(x - e, z), hz = this.rawHeight(x, z + e) - this.rawHeight(x, z - e); return Math.hypot(hx, hz) / (2 * e); }
}

/**
 * A set of surfaces: resolves "which ground is under this point" for multi-layer worlds.
 * wet: the one of them that liquids lie on. Where a liquid is frozen over, the sheet on it is the ground there — for what walks, falls, rolls or is aimed at it alike.
 */
export class Ground {
  constructor(surfaces, wet = null) {
    this.surfaces = surfaces; this.wet = wet;
    /** the solid sheets that lie on a liquid. Each is a function: (x, z) → the height of its top, or NO_GROUND where it does not reach (or has a hole) */
    this.crusts = [];
    /** what makes ground slippery, if whoever owns it has anything to say about that: (x, y, z) → how well it holds there, 0..1 */
    this.slick = null;
  }
  /** the top of the sheet over the liquid at a point (NO_GROUND: none lies there) */
  crustAt(x, z) { let y = NONE; for (const c of this.crusts) { const h = c(x, z); if (h > y) y = h; } return y; }
  /** height of surface `s` at a point, with the sheet that lies there; and the way it faces (y: its height, if that is known already) */
  heightOf(s, x, z) { const h = s.heightAt(x, z); return s === this.wet && h > NONE && this.crusts.length ? Math.max(h, this.crustAt(x, z)) : h; }
  normalOf(s, x, z, out, y = this.heightOf(s, x, z)) { return s === this.wet && y > s.rawHeight(x, z) + 1e-3 ? out.set(0, 1, 0) : s.normalAt(x, z, out); }
  /** how well it holds what lies on it or walks over it, of 1 */
  gripOf(s, x, y, z) { return (s.friction ?? 1) * (this.slick ? this.slick(x, y, z) : 1); }
  /** highest surface at (x,z) whose top is <= y + tol. returns surface or null; height in this.y */
  below(x, y, z, tol = 0.6) {
    let best = null, by = NONE;
    for (const s of this.surfaces) {
      const h = s.heightAt(x, z); if (h > by && h <= y + tol) { by = h; best = s; }
      if (s === this.wet && h > NONE && this.crusts.length) { const c = this.crustAt(x, z); if (c > by && c <= y + tol) { by = c; best = s; } }   // (seen from beneath, a sheet is no ground: the bed is)
    }
    this.y = by; return best;
  }
  /** topmost surface at (x,z) */
  top(x, z) { return this.below(x, 1e9, z, 0); }
  heightAt(x, z) { this.below(x, 1e9, z, 0); return this.y; }
  /** march a ray against all surfaces; returns {point, surface} or null */
  raycast(o, d, maxT = 600, out = new THREE.Vector3()) {
    let t = 0, prevT = 0, step = 0.6;
    for (let i = 0; i < 700 && t < maxT; i++) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      for (const s of this.surfaces) {
        const h = this.heightOf(s, x, z);
        if (h > NONE && y <= h && y > h - Math.min(s.thickness, 6) - step * 2) {
          let a = prevT, b = t; // bisect
          for (let k = 0; k < 8; k++) { const m = (a + b) / 2, hm = this.heightOf(s, o.x + d.x * m, o.z + d.z * m); if (hm > NONE && o.y + d.y * m <= hm) b = m; else a = m; }
          out.set(o.x + d.x * b, 0, o.z + d.z * b); const hh = this.heightOf(s, out.x, out.z); out.y = hh > NONE ? hh : o.y + d.y * b;
          return { point: out, surface: s, t: b };
        }
      }
      prevT = t; t += step; if (t > 80) step = 1.5;
    }
    return null;
  }
}
export const NO_GROUND = NONE;

const T_VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 aSplat; attribute vec3 aTint;
varying vec3 vWorldPos; varying vec3 vN; varying vec4 vSplat; varying vec3 vTint;
void main(){
  vec3 transformed = position; vec3 objectNormal = normal;
  vec3 transformedNormal = normalMatrix * objectNormal;
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz; vN = normalize(mat3(modelMatrix) * normal); vSplat = aSplat; vTint = aTint;
}`;
const T_FRAG = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${GLSL_ENV}
uniform sampler2D uTex0, uTex1, uTex2, uTex3;
uniform vec4 uTexScale; uniform vec3 uStrata; uniform vec4 uGlow; // rgb glow colour for layer 3, a = strength
varying vec3 vWorldPos; varying vec3 vN; varying vec4 vSplat; varying vec3 vTint;
void main(){
  vec3 N = normalize(vN); vec2 uv = vWorldPos.xz;
  vec4 nz = texture2D(uCloudTex, uv * 0.045);
  vec4 w = vSplat + (nz.g - 0.5) * 0.5 * step(0.02, vSplat) ;
  w = max(w, 0.0); float mx = max(max(w.x, w.y), max(w.z, w.w));
  w = max(w - mx + 0.14, 0.0); w /= (w.x + w.y + w.z + w.w);
  vec3 g = texture2D(uTex0, uv * uTexScale.x).rgb;
  vec3 an = abs(N); float side = an.x + an.z + 0.0001;
  vec3 rk = (texture2D(uTex1, vWorldPos.xy * uTexScale.y).rgb * an.z + texture2D(uTex1, vWorldPos.zy * uTexScale.y).rgb * an.x) / side;
  rk = mix(texture2D(uTex1, uv * uTexScale.y).rgb, rk, smoothstep(0.35, 0.7, side));
  float band = sin(vWorldPos.y * uStrata.x + nz.r * 5.0) * 0.5 + 0.5;
  rk *= mix(1.0, 0.72 + 0.4 * band, uStrata.y * smoothstep(0.3, 0.75, side));
  vec3 d = texture2D(uTex2, uv * uTexScale.z).rgb;
  vec3 e = texture2D(uTex3, uv * uTexScale.w).rgb;
  vec3 base = g * w.x + rk * w.y + d * w.z + e * w.w;
  base *= vTint * (0.9 + 0.22 * nz.r);
  float shadow = ninCloudShadow(vWorldPos);
  #ifdef USE_SHADOWMAP
    shadow *= getShadowMask();
  #endif
  float ndl = dot(N, uSunDir);
  float l = min(ndl * 0.55 + 0.5, 1.0);
  float ramp = smoothstep(0.42, 0.62, l) * shadow; ramp = max(ramp, smoothstep(0.1, 0.3, l) * 0.3);
  vec3 col = ninShade(base, N, ramp);
  col += uGlow.rgb * (uGlow.a * w.w * (0.6 + 0.4 * sin(uTime * 1.3 + nz.g * 12.0)) * smoothstep(0.35, 0.8, e.r));
  col = ninFog(col, vWorldPos, cameraPosition);
  gl_FragColor = vec4(col, 1.0);
}`;

export function terrainMaterial(atm, { textures, scales = [0.2, 0.14, 0.22, 0.2], strata = [1.6, 0.6], glow = [0, 0, 0, 0] }) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.lights), atm.uniforms, {
      uTex0: { value: textures[0] }, uTex1: { value: textures[1] }, uTex2: { value: textures[2] }, uTex3: { value: textures[3] },
      uTexScale: { value: new THREE.Vector4(...scales) }, uStrata: { value: new THREE.Vector3(strata[0], strata[1], 0) }, uGlow: { value: new THREE.Vector4(...glow) },
    }),
    vertexShader: T_VERT, fragmentShader: T_FRAG, lights: true,
  });
}

/** monotonic coordinate array: uniform `res` inside [a,b], geometrically growing spacing out to [a-ext, b+ext] */
export function gridAxis(a, b, res, ext, growth = 1.22) {
  const mid = []; for (let x = a; x <= b + 1e-6; x += res) mid.push(x);
  const out = []; let s = res, d = 0; while (d < ext) { s *= growth; d += s; out.push(d); }
  return [...out.slice().reverse().map((v) => a - v), ...mid, ...out.map((v) => b + v)];
}

/**
 * Build a ground mesh over arbitrary axis arrays. fns: heightFn(x,z), splatFn(x,z,y,ny,out[4]), tintFn(x,z,y,out[3])
 */
export function buildTerrainMesh(material, xs, zs, heightFn, splatFn, tintFn) {
  const nx = xs.length, nz = zs.length, n = nx * nz;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), spl = new Float32Array(n * 4), tint = new Float32Array(n * 3);
  const s4 = [1, 0, 0, 0], t3 = [1, 1, 1];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], y = heightFn(x, z), e = 0.5;
    const hx = heightFn(x + e, z) - heightFn(x - e, z), hz = heightFn(x, z + e) - heightFn(x, z - e);
    const il = 1 / Math.hypot(hx, 2 * e, hz), ny = 2 * e * il;
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; nor[k * 3] = -hx * il; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = -hz * il;
    s4[0] = 1; s4[1] = s4[2] = s4[3] = 0; t3[0] = t3[1] = t3[2] = 1;
    splatFn(x, z, y, ny, s4); if (tintFn) tintFn(x, z, y, t3);
    spl.set(s4, k * 4); tint.set(t3, k * 3);
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6); let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if ((i + j) & 1) { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    else { idx[q++] = a; idx[q++] = c; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4)); g.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.renderOrder = 50; return m; // the ground has the costliest pixels: draw it after what stands on it
}

/**
 * Build a floating island / platform mesh from a masked Surface: the rim folds under into a tapered rocky underside.
 * opts: depth, skirt (m), splatFn, tintFn, noise (Noise), apex {x,z} optional
 */
export function buildIslandMesh(material, surf, { depth = 14, skirt = 5, splatFn, tintFn, noise, flatBottom = 0 }) {
  const res = surf.res * 0.5 > 0.5 ? surf.res : surf.res, pad = skirt + res;
  const xs = [], zs = []; for (let x = surf.x0 - pad; x <= surf.x0 + surf.w + pad; x += res) xs.push(x); for (let z = surf.z0 - pad; z <= surf.z0 + surf.d + pad; z += res) zs.push(z);
  const nx = xs.length, nz = zs.length, n = nx * nz, sdf = surf.maskFn;
  // centroid of the island for the apex
  let cx = 0, cz = 0, cn = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (sdf(xs[i], zs[j]) < 0) { cx += xs[i]; cz += zs[j]; cn++; }
  cx /= cn; cz /= cn;
  const pos = new Float32Array(n * 3), spl = new Float32Array(n * 4), tint = new Float32Array(n * 3), ok = new Uint8Array(n), sArr = new Float32Array(n);
  const s4 = [1, 0, 0, 0], t3 = [1, 1, 1];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], sd = sdf(x, z);
    s4[0] = 1; s4[1] = s4[2] = s4[3] = 0; t3[0] = t3[1] = t3[2] = 1;
    if (sd <= 0) {
      const y = surf.heightFn(x, z); pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; ok[k] = 1; sArr[k] = 0;
      const e = 0.5, hx = surf.heightFn(x + e, z) - surf.heightFn(x - e, z), hz = surf.heightFn(x, z + e) - surf.heightFn(x, z - e);
      splatFn(x, z, y, (2 * e) / Math.hypot(hx, 2 * e, hz), s4); if (sd > -1.2) { const r = 1 + sd / 1.2; s4[1] += r * 0.9; } if (tintFn) tintFn(x, z, y, t3);
    } else {
      const s = sd / skirt; sArr[k] = s; if (s > 1.0) { ok[k] = s < 1.0 + (res * 1.5) / skirt ? 2 : 0; }
      else ok[k] = 1;
      const e = 0.4; let gx = sdf(x + e, z) - sdf(x - e, z), gz = sdf(x, z + e) - sdf(x, z - e); const gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl;
      const bx = x - gx * sd, bz = z - gz * sd, by = surf.heightFn(bx, bz), sc = Math.min(s, 1);
      const nzv = noise ? noise.n3(bx * 0.15, sc * 2.0, bz * 0.15) : 0, dl = depth * (0.75 + 0.5 * (noise ? noise.n2(bx * 0.08 + 9, bz * 0.08) : 0));
      const drop = flatBottom ? Math.min(1, sc * 2.5) * flatBottom + (1 - Math.pow(1 - sc, 2)) * 0.2 * dl : (1 - Math.pow(1 - sc, 1.8)) * dl;
      const inw = flatBottom ? sc * 0.25 : Math.pow(sc, 1.6) * (0.92 + nzv * 0.12);
      pos[k * 3] = lerp(bx, cx, inw) + gx * nzv * 0.8 * (1 - sc); pos[k * 3 + 1] = by - drop - Math.abs(nzv) * 1.2 * sc; pos[k * 3 + 2] = lerp(bz, cz, inw) + gz * nzv * 0.8 * (1 - sc);
      s4[0] = 0; s4[1] = 1; const v = 0.95 - sc * 0.35; t3[0] = v; t3[1] = v; t3[2] = v + 0.03;
    }
    spl.set(s4, k * 4); tint.set(t3, k * 3);
  }
  const idx = []; const use = (k) => ok[k] > 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (!(use(a) && use(b) && use(c) && use(d))) continue;
    if (ok[a] === 2 && ok[b] === 2 && ok[c] === 2 && ok[d] === 2) continue;
    idx.push(a, c, d, a, d, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4)); g.setAttribute('aTint', new THREE.BufferAttribute(tint, 3));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 49; return m;
}
