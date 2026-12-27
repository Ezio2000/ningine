// ningine/world/terrain — continuous heightfield surfaces (ground + floating islands), splat-shaded meshes
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN } from '../render/env.js';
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

// ───────────────────────── what the ground looks like ─────────────────────────
/** how many metres a ground map takes to give way to what the mesh's vertices say */
const SEAM = 3;
/**
 * Two small maps laid over a rect of a height function, worked out once: `shape` (which way the ground faces, how much sky it sees, how worn or shaded it is) and `splat`
 * (how much of each of the four ground layers lies there). They are finer than the mesh and cost it nothing, so borders and shading do not follow the triangles; and the
 * height itself is kept (`bed`), for a liquid to know how deep it stands (world/water).
 */
export class GroundMap {
  /** splatFn(x, z, y, ny, out[4]): the layers' weights, as for a mesh; toneFn(x, z, y) → brightness, about 1. grid: a Surface over the same ground, whose samples are taken over where the two fall together */
  constructor({ x0, z0, w, d, res = 0.3, heightFn, splatFn, toneFn = null, grid = null }) {
    const nx = (this.nx = Math.round(w / res) + 1), nz = (this.nz = Math.round(d / res) + 1), n = nx * nz; Object.assign(this, { x0, z0, res, w: (nx - 1) * res, d: (nz - 1) * res });
    const h = (this.h = new Float32Array(n)), shape = (this.shape = new Uint8Array(n * 4)), splat = (this.splat = new Uint8Array(n * 4)), s4 = [1, 0, 0, 0];
    const step = grid ? Math.round(grid.res / res) : 0, gi = grid ? Math.round((grid.x0 - x0) / res) : 0, gj = grid ? Math.round((grid.z0 - z0) / res) : 0, fits = grid && Math.abs(step * res - grid.res) < 1e-6 && Math.abs(x0 + gi * res - grid.x0) < 1e-4 && Math.abs(z0 + gj * res - grid.z0) < 1e-4;
    for (let j = 0, k = 0; j < nz; j++) { const b = (j - gj) / step, row = fits && b >= 0 && b < grid.nz && b === (b | 0) ? b * grid.nx : -1; for (let i = 0; i < nx; i++, k++) { const a = (i - gi) / step; h[k] = row >= 0 && a >= 0 && a < grid.nx && a === (a | 0) ? grid.h[row + a] : heightFn(x0 + i * res, z0 + j * res); } }
    // the sky a point sees: in each of eight directions, how high the ground stands over its horizon
    const DIR = [], cx = (i) => (i < 0 ? 0 : i >= nx ? nx - 1 : i), cz = (j) => (j < 0 ? 0 : j >= nz ? nz - 1 : j);
    for (let a = 0; a < 8; a++) for (const r of [0.6, 1.3, 2.6, 5]) { const di = Math.round((Math.cos((a * Math.PI) / 4) * r) / res), dj = Math.round((Math.sin((a * Math.PI) / 4) * r) / res); DIR.push(a, di, dj, 1 / ((di * di + dj * dj) * res * res)); }
    const up = new Float32Array(8);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) {
      const y = h[k], hx = h[j * nx + cx(i + 1)] - h[j * nx + cx(i - 1)], hz = h[cz(j + 1) * nx + i] - h[cz(j - 1) * nx + i], il = 1 / Math.sqrt(hx * hx + hz * hz + 4 * res * res);
      const gx = h[j * nx + cx(i + 2)] - h[j * nx + cx(i - 2)], gz = h[cz(j + 2) * nx + i] - h[cz(j - 2) * nx + i], ny = (4 * res) / Math.sqrt(gx * gx + gz * gz + 16 * res * res), x = x0 + i * res, z = z0 + j * res;
      up.fill(0); for (let q = 0; q < DIR.length; q += 4) { const dh = h[cz(j + DIR[q + 2]) * nx + cx(i + DIR[q + 1])] - y; if (dh > 0) { const t = dh * dh * DIR[q + 3], s2 = t / (1 + t); if (s2 > up[DIR[q]]) up[DIR[q]] = s2; } }
      const shut = (up[0] + up[1] + up[2] + up[3] + up[4] + up[5] + up[6] + up[7]) / 8, bulge = y - (h[j * nx + cx(i + 2)] + h[j * nx + cx(i - 2)] + h[cz(j + 2) * nx + i] + h[cz(j - 2) * nx + i]) / 4;
      const tone = (toneFn ? toneFn(x, z, y) : 1) * (1 + clamp(bulge * 0.55, -0.16, 0.2));   // an edge is worn light, a hollow keeps its dirt
      shape[k * 4] = (-hx * il * 0.5 + 0.5) * 255; shape[k * 4 + 1] = (-hz * il * 0.5 + 0.5) * 255; shape[k * 4 + 2] = clamp(1 - shut * 1.25, 0, 1) * 255; shape[k * 4 + 3] = clamp(tone / 1.6, 0, 1) * 255;
      s4[0] = 1; s4[1] = s4[2] = s4[3] = 0; splatFn(x, z, y, ny, s4); for (let q = 0; q < 4; q++) splat[k * 4 + q] = clamp(s4[q] / 2, 0, 1) * 255;
    }
    const tex = (data, format, type) => { const t = new THREE.DataTexture(data, nx, nz, format, type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.shapeTex = tex(shape, THREE.RGBAFormat, THREE.UnsignedByteType); this.splatTex = tex(splat, THREE.RGBAFormat, THREE.UnsignedByteType); this.bedTex = null;
    this.rect = new THREE.Vector4(x0 - res / 2, z0 - res / 2, 1 / (nx * res), 1 / (nz * res));   // (world → texture: a sample sits in the middle of its texel)
  }
  /** something stands here: the ground round its foot (r) loses up to k of its light */
  shadeAt(x, z, r, k = 0.45) {
    const { nx, nz, res, shape } = this, R = r * 1.9, i0 = Math.max(0, Math.ceil((x - R - this.x0) / res)), i1 = Math.min(nx - 1, Math.floor((x + R - this.x0) / res)), j0 = Math.max(0, Math.ceil((z - R - this.z0) / res)), j1 = Math.min(nz - 1, Math.floor((z + R - this.z0) / res));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = this.x0 + i * res - x, dz = this.z0 + j * res - z, u = clamp(1 - Math.sqrt(dx * dx + dz * dz) / R, 0, 1); shape[(j * nx + i) * 4 + 2] *= 1 - k * u * u * (3 - 2 * u); }
    this.shapeTex.needsUpdate = true;
  }
  /** its height at a point inside it (`has`) */
  has(x, z) { return x >= this.x0 && z >= this.z0 && x < this.x0 + this.w && z < this.z0 + this.d; }
  heightAt(x, z) { const fx = (x - this.x0) / this.res, fz = (z - this.z0) / this.res, i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * this.nx + i, h = this.h, n = this.nx; return (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v; }
  /** how much light the ground has at a point, 0..1 (1 outside the map) */
  lightAt(x, z) { const i = Math.round((x - this.x0) / this.res), j = Math.round((z - this.z0) / this.res); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 1 : this.shape[(j * this.nx + i) * 4 + 2] / 255; }
  /** the height as a texture (made when a liquid first asks for it) */
  get bed() { if (!this.bedTex) { const a = new Uint16Array(this.h.length); for (let i = 0; i < a.length; i++) a[i] = THREE.DataUtils.toHalfFloat(this.h[i]); const t = (this.bedTex = new THREE.DataTexture(a, this.nx, this.nz, THREE.RedFormat, THREE.HalfFloatType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; } return this.bedTex; }
  dispose() { for (const t of [this.shapeTex, this.splatTex, this.bedTex]) if (t) t.dispose(); }
}

const T_VERT = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
attribute vec4 aSplat; attribute vec2 aLight;
#ifdef TERRAIN_LIGHTS
  uniform vec4 uLamp[TERRAIN_LIGHTS]; uniform vec3 uLampColor[TERRAIN_LIGHTS];
  varying vec3 vBounce;
#endif
varying vec3 vWorldPos; varying vec3 vN; varying vec4 vSplat; varying vec2 vLight; varying vec3 vSun; varying vec4 vAir;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vSplat = aSplat; vLight = aLight; vSun = ninSunPos(wp.xyz, vN); vAir = ninAir(wp.xyz, cameraPosition);
  #ifdef TERRAIN_LIGHTS
    vBounce = vec3(0.0);
    for (int i = 0; i < TERRAIN_LIGHTS; i++) {
      vec3 delta = (uLamp[i].xyz - wp.xyz) * uLamp[i].w;
      float reach = max(0.0, 1.0 - dot(delta, delta));
      vBounce += uLampColor[i] * reach * reach;
    }
  #endif
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const T_FRAG = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
#ifdef TERRAIN_LIGHTS
  varying vec3 vBounce;
#endif
uniform sampler2D uTex0, uTex1, uTex2, uTex3, uShape, uSplat;
uniform vec4 uTexScale, uLod, uBake, uGlow, uShore; uniform vec3 uStrata, uTint, uShoreCol; uniform vec2 uLum[4], uSeam;   // uGlow: rgb glow of layer 3, a = strength; uShore: level of the liquid beside it, how far up it is felt, 1 water / 2 lava; uLum: each texture's mean brightness and how to stretch it into relief
varying vec3 vWorldPos; varying vec3 vN; varying vec4 vSplat; varying vec2 vLight; varying vec3 vSun; varying vec4 vAir;
vec4 relief(vec3 c, vec2 l){ return vec4(c, clamp((dot(c, vec3(0.3, 0.6, 0.1)) - l.x) * l.y, -0.5, 0.5)); }   // what is painted lighter stands higher
void main(){
  vec3 N = vN; vec4 w = vSplat; float ao = vLight.y, tone = vLight.x; vec2 uv = vWorldPos.xz, b = (uv - uBake.xy) * uBake.zw, eb = min(b, 1.0 - b) * uSeam; float in_ = min(min(eb.x, eb.y), 1.0);
  if (in_ > 0.0) { vec4 s = textureLod(uShape, b, 0.0); vec3 n; n.xz = s.xy * 2.0 - 1.0; n.y = sqrt(max(1.0 - dot(n.xz, n.xz), 0.0025)); N = mix(N, n, in_); ao = mix(ao, s.z, in_); tone = mix(tone, s.w * 1.6, in_); w = mix(w, textureLod(uSplat, b, 0.0) * 2.0, in_); }   // (at its rim the map gives way to the vertices over a few metres)
  N = normalize(N);
  vec4 nz = texture2D(uCloudTex, uv * 0.045); vec3 px = dFdx(vWorldPos), py = dFdy(vWorldPos); vec4 lod = uLod + 0.5 * log2(max(dot(px, px), dot(py, py)));
  w = max(w + (nz.g - 0.5) * 0.5 * step(0.02, w), 0.0);
  // only the layers that lie here are read (each at the level of detail worked out above, so a read may stand inside a branch)
  vec4 c0 = vec4(0.0), c1 = vec4(0.0), c2 = vec4(0.0), c3 = vec4(0.0), s = uTexScale; vec3 an = abs(N); float side = smoothstep(0.42, 0.78, an.x + an.z);
  if (w.x > 0.01) c0 = relief(textureLod(uTex0, uv * s.x, lod.x).rgb, uLum[0]);
  if (w.y > 0.01) {
    float kx = smoothstep(0.38, 0.62, an.x / (an.x + an.z + 1e-4)); vec3 c = vec3(0.0);
    vec3 cliff = vWorldPos;
    #ifdef CLIFF_FOLD
      // The grain runs along the ridge. Warp it in world space so neighbouring walls do not repeat the same cut.
      cliff.y += nz.r * 2.4 + nz.g * 0.46 + nz.b * 0.16 + vWorldPos.z * 0.29;
      cliff.xz += vWorldPos.zx * 0.41;
    #endif
    if (side < 1.0) c += (1.0 - side) * textureLod(uTex1, uv * s.y, lod.y).rgb;
    if (side > 0.0 && kx < 1.0) c += side * (1.0 - kx) * textureLod(uTex1, cliff.xy * s.y, lod.y).rgb;
    if (side > 0.0 && kx > 0.0) c += side * kx * textureLod(uTex1, cliff.zy * s.y, lod.y).rgb;
    float bed = vWorldPos.y * uStrata.x * 0.26 + nz.r * 1.35 + nz.b * 0.21, f = fract(bed), ledge = smoothstep(0.0, 0.10, f) * (1.0 - 0.55 * f);   // beds of rock: each is lit along its upper edge, and dark where the next one overhangs it
    c *= mix(1.0, 0.48 + 0.84 * ledge, uStrata.y * side); c1 = relief(c, uLum[1]);
  }
  if (w.z > 0.01) c2 = relief(textureLod(uTex2, uv * s.z, lod.z).rgb, uLum[2]);
  if (w.w > 0.01) c3 = relief(textureLod(uTex3, uv * s.w, lod.w).rgb, uLum[3]);
  // where layers meet the one that stands higher shows: blades over stone, pebbles through turf
  vec4 h = w + vec4(c0.a, c1.a, c2.a, c3.a) * min(w * 2.5, 1.0) * 0.62; float mx = max(max(h.x, h.y), max(h.z, h.w));
  vec4 k = max(h - mx + 0.20, 0.0) * step(0.01, w); k /= max(k.x + k.y + k.z + k.w, 1e-4);
  vec3 base = c0.rgb * k.x + c1.rgb * k.y + c2.rgb * k.z + c3.rgb * k.w; float rise = c0.a * k.x + c1.a * k.y + c2.a * k.z + c3.a * k.w;
  base *= 1.0 - 0.34 * (1.0 - k.x) * smoothstep(0.42, 0.0, mx - h.x) * step(0.03, w.x);   // turf has a thickness: what lies against it is in its shade
  base *= uTint * tone * mix(ninDrift(nz.r), vec3(1.0), 0.85 * smoothstep(0.62, 0.81, uLum[0].x)) * mix(uShadowColor * 0.82 + 0.06, vec3(1.0), ao);
  if (uShore.z > 0.5 && uShore.z < 1.5) { float wet = smoothstep(uShore.x + uShore.y, uShore.x + 0.1 * uShore.y, vWorldPos.y + (nz.g - 0.5) * 0.45 * uShore.y); base *= 1.0 - wet * vec3(0.36, 0.30, 0.22); }   // the wet margin of a pool
  float l = min((dot(N, uSunDir) + rise * 0.34 * side) * 0.55 + 0.5, 1.0), ramp = smoothstep(0.42, 0.62, l);
  float sky = ninCloudShadow(vWorldPos);
  if (ramp > 0.0) ramp *= sky * ninSun(vSun);
  ramp = max(ramp, smoothstep(0.1, 0.42, l) * (0.09 + 0.22 * sky));
  // The lip catches light, then a cool recess beneath. Keep the upper plane quiet at playing distance.
  float face = side * k.y, lip = smoothstep(0.96, 1.16, tone) * smoothstep(0.20, 0.88, N.y);
  base *= 1.0 + rise * (0.10 + face * 0.36);
  base *= mix(vec3(1.0), vec3(0.79, 0.83, 0.95), face * (1.0 - ao));
  vec3 col = ninShade(base, N, ramp);
  // Sky bounce on receding walls prevents a deep cleft from collapsing into black.
  col += (uSkyColor * 0.075 + base * vec3(0.22, 0.15, 0.12)) * face * (1.0 - ramp);
  col += vec3(0.21, 0.16, 0.092) * lip * sky * (0.68 + 0.6 * rise);
  if (uShore.w > 0.0 && (k.z + k.w) > 0.01) {
    // Wind furrows catch strips of the sky in wet mud, even between the pools.
    float trail = textureLod(uCloudTex, uv * vec2(0.085, 0.34) + nz.b * 0.036, 1.7).b;
    col += uSkyColor * (k.z + k.w) * uShore.w * (0.033 + 0.13 * smoothstep(0.58, 0.79, trail + (nz.r - 0.5) * 0.65)) * ao;
  }
  #ifdef CLIFF_FOLD
    float depth = smoothstep(uStrata.z - 6.5, uStrata.z, vWorldPos.y);
    col = mix(col, mix(vec3(0.105, 0.045, 0.124) + col * 0.20, col * vec3(0.93, 1.08, 1.05), depth), k.y);
  #endif
  if (uGlow.a > 0.0 && k.w > 0.01) col += uGlow.rgb * (uGlow.a * k.w * (0.6 + 0.4 * sin(uTime * 1.3 + nz.g * 12.0)) * smoothstep(0.35, 0.8, c3.r));
  if (uShore.z > 1.5) {
    // The liquid level changes with the tide. A narrow reflected line sits inside a broader wash up the rock face.
    float h = max(0.0, vWorldPos.y - uShore.x) / uShore.y;
    float fire = (0.84 + 0.16 * sin(uTime * 1.6 + nz.r * 16.0)) * (0.86 + rise * 0.46);
    col += fire * (uShoreCol * exp(-h * 1.22) * (0.18 + 0.67 * side) + vec3(1.0, 0.5, 0.09) * exp(-h * 6.0));
  }
  #ifdef TERRAIN_LIGHTS
    col += vBounce * (base + 0.18) * (0.87 + rise * 0.25);
  #endif
  gl_FragColor = vec4(mix(col, vAir.rgb, vAir.a), 1.0);
}`;

/** map: a GroundMap, for the part of the ground it covers; elsewhere (far hills, islands) the mesh's own vertices say what lies there */
export function terrainMaterial(atm, { textures, scales = [0.2, 0.14, 0.22, 0.2], strata = [1.6, 0.6], glow = [0, 0, 0, 0], tint = [1.02, 1, 0.97], map = null }) {
  const lum = textures.map((t) => { const u = t.userData || {}; return new THREE.Vector2(u.lum ?? 0.5, u.gain ?? 2); });
  return new THREE.ShaderMaterial({
    defines: strata[2] == null ? {} : { CLIFF_FOLD: 1 },
    uniforms: Object.assign({}, atm.uniforms, {
      uTex0: { value: textures[0] }, uTex1: { value: textures[1] }, uTex2: { value: textures[2] }, uTex3: { value: textures[3] }, uLum: { value: lum },
      uShape: { value: map ? map.shapeTex : null }, uSplat: { value: map ? map.splatTex : null }, uBake: { value: map ? map.rect : new THREE.Vector4(0, 0, 0, 0) }, uSeam: { value: map ? new THREE.Vector2(map.w / SEAM, map.d / SEAM) : new THREE.Vector2(0, 0) },
      uTexScale: { value: new THREE.Vector4(...scales) }, uLod: { value: new THREE.Vector4(...textures.map((t, i) => Math.log2(((t.image && t.image.width) || 256) * scales[i]) - 0.4)) }, uStrata: { value: new THREE.Vector3(strata[0], strata[1], strata[2] ?? 0) }, uGlow: { value: new THREE.Vector4(...glow) }, uTint: { value: new THREE.Color(...tint) },
      uShore: { value: new THREE.Vector4(0, 0.4, 0, 0) }, uShoreCol: { value: new THREE.Color(1, 0.4, 0.1) },
    }),
    vertexShader: T_VERT, fragmentShader: T_FRAG,
  });
}

/** monotonic coordinate array: uniform `res` inside [a,b], geometrically growing spacing out to [a-ext, b+ext] */
export function gridAxis(a, b, res, ext, growth = 1.22) {
  const mid = []; for (let x = a; x <= b + 1e-6; x += res) mid.push(x);
  const out = []; let s = res, d = 0; while (d < ext) { s *= growth; d += s; out.push(d); }
  return [...out.slice().reverse().map((v) => a - v), ...mid, ...out.map((v) => b + v)];
}

/**
 * Build a ground mesh over arbitrary axis arrays. heightFn(x, z); splatFn(x, z, y, ny, out[4]) and toneFn(x, z, y) are asked only where `map` (a GroundMap) does not reach.
 * grid: a Surface whose samples the mesh shares, so that things sit exactly on the drawn ground
 */
export function buildTerrainMesh(material, xs, zs, heightFn, splatFn, toneFn, { map = null, grid = null } = {}) {
  const nx = xs.length, nz = zs.length, n = nx * nz, pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), spl = new Float32Array(n * 4), light = new Float32Array(n * 2), s4 = [1, 0, 0, 0], H = (i, j) => pos[((j < 0 ? 0 : j >= nz ? nz - 1 : j) * nx + (i < 0 ? 0 : i >= nx ? nx - 1 : i)) * 3 + 1];
  const on = (v, v0, m) => { const i = Math.round((v - v0) / grid.res); return i >= 0 && i < m && Math.abs(v0 + i * grid.res - v) < 1e-4 ? i : -1; }, gi = xs.map((x) => (grid ? on(x, grid.x0, grid.nx) : -1)), gj = zs.map((z) => (grid ? on(z, grid.z0, grid.nz) : -1));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 3; pos[k] = xs[i]; pos[k + 1] = gi[i] >= 0 && gj[j] >= 0 ? grid.h[gj[j] * grid.nx + gi[i]] : heightFn(xs[i], zs[j]); pos[k + 2] = zs[j]; }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], y = pos[k * 3 + 1], i0 = Math.max(i - 1, 0), i1 = Math.min(i + 1, nx - 1), j0 = Math.max(j - 1, 0), j1 = Math.min(j + 1, nz - 1), sx = (H(i1, j) - H(i0, j)) / (xs[i1] - xs[i0]), sz = (H(i, j1) - H(i, j0)) / (zs[j1] - zs[j0]), ny = 1 / Math.sqrt(sx * sx + 1 + sz * sz);
    nor[k * 3] = -sx * ny; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = -sz * ny; spl[k * 4] = 1; light[k * 2] = light[k * 2 + 1] = 1;
    if (map && x > map.x0 + SEAM + 2 && z > map.z0 + SEAM + 2 && x < map.x0 + map.w - SEAM - 2 && z < map.z0 + map.d - SEAM - 2) continue;
    s4[0] = 1; s4[1] = s4[2] = s4[3] = 0; splatFn(x, z, y, ny, s4); spl.set(s4, k * 4); light[k * 2] = toneFn ? toneFn(x, z, y) : 1;
    let shut = 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let up = 0; for (const r of [1, 2, 4]) { const a = Math.max(0, Math.min(nx - 1, i + di * r)), b = Math.max(0, Math.min(nz - 1, j + dj * r)), dh = H(a, b) - y, d2 = (xs[a] - x) ** 2 + (zs[b] - z) ** 2; if (dh > 0 && d2 > 0) up = Math.max(up, (dh * dh) / (dh * dh + d2)); } shut += up / 4; } light[k * 2 + 1] = 1 - shut * 1.1;
  }
  const idx = new (n > 65535 ? Uint32Array : Uint16Array)((nx - 1) * (nz - 1) * 6); let q = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {   // each square is folded along its more level diagonal: slopes break along their contours, not across them
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (Math.abs(pos[a * 3 + 1] - pos[d * 3 + 1]) > Math.abs(pos[b * 3 + 1] - pos[c * 3 + 1])) { idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
    else { idx[q++] = a; idx[q++] = c; idx[q++] = d; idx[q++] = a; idx[q++] = d; idx[q++] = b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4)); g.setAttribute('aLight', new THREE.BufferAttribute(light, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 50; return m; // the ground has the costliest pixels: draw it after what stands on it
}

/**
 * Build a floating island / platform mesh from a masked Surface: the rim folds under into a tapered rocky underside.
 * opts: depth, skirt (m), splatFn, toneFn, noise (Noise), flatBottom, res: the mesh's own spacing (it may be finer than the surface's)
 */
export function buildIslandMesh(material, surf, { depth = 14, skirt = 5, splatFn, toneFn, noise, flatBottom = 0, res = surf.res }) {
  const pad = skirt + res;
  const xs = [], zs = []; for (let x = surf.x0 - pad; x <= surf.x0 + surf.w + pad; x += res) xs.push(x); for (let z = surf.z0 - pad; z <= surf.z0 + surf.d + pad; z += res) zs.push(z);
  const nx = xs.length, nz = zs.length, n = nx * nz, sdf = surf.maskFn, S = new Float32Array(n); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) S[j * nx + i] = sdf(xs[i], zs[j]);
  // centroid of the island for the apex
  let cx = 0, cz = 0, cn = 0; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (S[j * nx + i] < 0) { cx += xs[i]; cz += zs[j]; cn++; }
  cx /= cn; cz /= cn; const point = surf.heightFn(cx, cz) - depth * 1.02;
  const pos = new Float32Array(n * 3), spl = new Float32Array(n * 4), light = new Float32Array(n * 2), ok = new Uint8Array(n), s4 = [1, 0, 0, 0];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = xs[i], z = zs[j], sd = S[k]; let tone = 1, ao = 1;
    s4[0] = 1; s4[1] = s4[2] = s4[3] = 0;
    if (sd <= 0) {
      const y = surf.heightFn(x, z); pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; ok[k] = 1;
      const e = 0.5, hx = surf.heightFn(x + e, z) - surf.heightFn(x - e, z), hz = surf.heightFn(x, z + e) - surf.heightFn(x, z - e);
      splatFn(x, z, y, (2 * e) / Math.sqrt(hx * hx + 4 * e * e + hz * hz), s4); if (sd > -0.9) { const r = 1 + sd / 0.9; s4[1] += r * r * 1.05; } if (toneFn) tone = toneFn(x, z, y);
    } else {
      const s = sd / skirt; if (s > 1.0) { ok[k] = s < 1.0 + (res * 1.5) / skirt ? 2 : 0; if (!ok[k]) continue; } else ok[k] = 1;
      const e = 0.4; let gx = sdf(x + e, z) - sdf(x - e, z), gz = sdf(x, z + e) - sdf(x, z - e); const gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl;
      const bx = x - gx * sd, bz = z - gz * sd, by = surf.heightFn(bx, bz), sc = Math.min(s, 1);
      const nzv = noise ? noise.n3(bx * 0.15, sc * 2.0, bz * 0.15) + noise.n3(bx * 0.5, sc * 3.0, bz * 0.5) * 0.35 : 0, dl = depth * (0.75 + 0.5 * (noise ? noise.n2(bx * 0.08 + 9, bz * 0.08) : 0));
      const drop = flatBottom ? Math.min(1, sc * 2.5) * flatBottom + (1 - Math.pow(1 - sc, 2)) * 0.2 * dl : (1 - Math.pow(1 - sc, 1.8)) * dl;
      const tip = flatBottom ? 0 : clamp((sc - 0.8) / 0.2, 0, 1), inw = flatBottom ? sc * 0.25 : lerp(Math.pow(sc, 1.6) * (0.92 + nzv * 0.12), 1, tip * tip);   // (the last of it runs together in one point: nothing is left open underneath)
      pos[k * 3] = lerp(bx, cx, inw) + gx * nzv * 0.8 * (1 - sc); pos[k * 3 + 1] = lerp(by - drop - Math.abs(nzv) * 1.2 * sc, point, tip * tip); pos[k * 3 + 2] = lerp(bz, cz, inw) + gz * nzv * 0.8 * (1 - sc);
      s4[0] = 0; s4[1] = 1; tone = 1.02 - sc * 0.3; ao = 1 - 0.5 * sc;   // (it darkens toward the point, where only the cloud below lights it)
    }
    spl.set(s4, k * 4); light[k * 2] = tone; light[k * 2 + 1] = ao;
  }
  const idx = []; const use = (k) => ok[k] > 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    if (!(use(a) && use(b) && use(c) && use(d))) continue;
    if (ok[a] === 2 && ok[b] === 2 && ok[c] === 2 && ok[d] === 2) continue;
    if (Math.abs(S[a] - S[d]) > Math.abs(S[b] - S[c])) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);   // (folded along the rim)
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSplat', new THREE.BufferAttribute(spl, 4)); g.setAttribute('aLight', new THREE.BufferAttribute(light, 2));
  g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; m.renderOrder = 49; return m;
}
