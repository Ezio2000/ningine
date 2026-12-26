// ningine/world/water — stylised flowing water, melt and ice. How deep it stands is read pixel by pixel from the ground it lies on (a GroundMap's bed), so shores, foam and
// shallows follow the bank and not the triangles; beyond that map the mesh's own vertices say it
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN } from '../render/env.js';
import { lerp, RNG } from '../core/math.js';
import { resources, sharedRipple } from '../resources/resources.js';

/** how many holes a frozen sheet can show at once */
const HOLES = 10;

// Flat-sided ice plates need straighter seams than the rounded ripples of a liquid.
// Bake distance to a fracture, tint of the plate, and trapped air into one repeating
// tile. Both scales of cracks sample this tile, only built on the first frozen sheet.
function fractureTexture() {
  const size = 512, cells = 5, rng = new RNG(946), pixels = new Uint8Array(size * size * 4);
  const sites = Array.from({ length: cells ** 2 }, () => [rng.range(0.13, 0.87), rng.range(0.13, 0.87), rng.int(0, 255)]);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const u = x * cells / size, v = y * cells / size;
    let first = 9, second = 9, tint = 0;
    for (let b = Math.floor(v) - 1; b <= Math.floor(v) + 1; b++) for (let a = Math.floor(u) - 1; a <= Math.floor(u) + 1; a++) {
      const site = sites[((b + cells) % cells) * cells + (a + cells) % cells];
      const dx = u - a - site[0], dy = v - b - site[1], d = dx * dx + dy * dy;
      if (d < first) { second = first; first = d; tint = site[2]; }
      else if (d < second) second = d;
    }
    pixels[i] = 255 * Math.min(1, (Math.sqrt(second) - Math.sqrt(first)) * 4);
    pixels[i + 1] = tint;
    pixels[i + 3] = 255;
  }
  for (let cluster = 0; cluster < 22; cluster++) {
    const cx = rng.int(0, size - 1), cy = rng.int(0, size - 1);
    for (let n = 0; n < 9; n++) {
      const r = rng.range(0.7, 2.8), x = cx + rng.int(-9, 9), y = cy + rng.int(-18, 18);
      for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) {
        const q = Math.hypot(a, b) / r;
        if (q < 1.1) pixels[4 * (((y + b + size) % size) * size + (x + a + size) % size) + 2] = (0.24 + 0.60 * q * q) * (b < 0 ? 226 : 97);
      }
    }
  }
  const tex = new THREE.DataTexture(pixels, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true; tex.needsUpdate = true;
  return tex;
}

const W_VERT = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
attribute float aDepth; attribute vec2 aFlow;
varying vec3 vWorldPos; varying vec3 vDepth; varying vec2 vFlow; varying vec3 vSun; varying vec4 vAir;   // vDepth: depth, level, how much of the sun the clouds let through
uniform float uTimeW, uWave, uLevelOffset;
void main(){
  vec3 p = position; p.y += uLevelOffset; vDepth = vec3(aDepth + uLevelOffset, p.y, 1.0);
  p.y += (sin(position.x * 0.6 + uTimeW * 1.3) + cos(position.z * 0.5 + uTimeW * 1.1)) * uWave * smoothstep(0.0, 1.0, vDepth.x);
  vWorldPos = p; vFlow = aFlow; vSun = ninSunPos(p, vec3(0.0, 1.0, 0.0)); vDepth.z = ninCloudShadow(p); vAir = ninAir(p, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
  // where it is all but level with its bank the two would flicker through each other: it is drawn a hand's breadth nearer than it is, and the bank it does not cover is cut out below by depth
  vec4 c = projectionMatrix * viewMatrix * vec4(p + normalize(cameraPosition - p) * 0.14, 1.0); gl_Position.z = c.z / c.w * gl_Position.w;
}`;
const W_FRAG = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
uniform vec3 uShallow, uDeep, uFoam, uSpark;
uniform vec4 uWParams, uBake; // depthRange, foamWidth, flowSpeed, emissive
uniform sampler2D uBed, uShape, uRipple;
#ifdef FROZEN
  uniform sampler2D uFracture;
  uniform vec4 uHoles[${HOLES}];
#endif
varying vec3 vWorldPos; varying vec3 vDepth; varying vec2 vFlow; varying vec3 vSun; varying vec4 vAir;
void main(){
  vec2 uv = vWorldPos.xz, at = (uv - uBake.xy) * uBake.zw, ea = min(at, 1.0 - at); float d = vDepth.x, slope = 0.3, ao = 1.0;
  if (min(ea.x, ea.y) > 0.004) { d = vDepth.y - textureLod(uBed, at, 0.0).r; vec4 s = textureLod(uShape, at, 0.0); vec2 g = s.xy * 2.0 - 1.0; slope = length(g) / sqrt(max(1.0 - dot(g, g), 0.02)); ao = s.z; }
  if (d < 0.0) discard;
  // Depth expressed as distance along the bank keeps the outline legible at steep cliffs.
  float bank = d / clamp(slope, 0.20, 5.0);
  float shadow = vDepth.z * mix(1.0, ninSun(vSun), 0.82);
  float t = uTime * uWParams.z;
  float alpha = 1.0;
  #ifdef CRUST
    // Slow folds in the skin of the melt, finer currents within the cracks.
    vec2 scroll = t * vec2(0.012, 0.008);
    vec3 folds = texture2D(uCloudTex, uv * 0.046 + scroll).rgb;
    vec3 eddy = texture2D(uCloudTex, uv * 0.126 - scroll * 1.7 + folds.rg * 0.17).rgb;
    vec2 cu = uv * vec2(0.026, 0.039) - scroll + (folds.rg - 0.5) * 0.10 + (eddy.rg - 0.5) * 0.037;
    vec3 plate = texture2D(uRipple, cu).rgb;
    float hot = smoothstep(0.29, 0.71, folds.b * 0.4 + eddy.b * 0.6);
    float vein = plate.r * mix(1.65, 0.65, hot);
    float rim = 1.0 - smoothstep(0.03, 0.18, bank + (eddy.g - 0.5) * 0.09);
    float channel = 1.0 - smoothstep(0.02, 0.49, vein);
    float core = 1.0 - smoothstep(0.025, 0.087, vein);
    float thread = (1.0 - smoothstep(0.0, 0.10, plate.b)) * hot;
    float heat = clamp(channel * 0.68 + rim * 0.73 + hot * 0.32 + thread * 0.34, 0.0, 1.0);
    vec3 basalt = vec3(0.23, 0.12, 0.15) * (0.57 + 0.71 * eddy.g + 0.19 * shadow);
    vec3 col = mix(basalt, uDeep, smoothstep(0.01, 0.63, heat));
    col = mix(col, uShallow, smoothstep(0.61, 1.0, heat) * (0.16 + eddy.r * 0.75));
    col = mix(col, uSpark, max(rim * 0.60, core * (0.20 + hot * 0.63)));
    col *= 1.0 + uWParams.w * (0.30 * heat + 0.18 * thread);
  #elif defined(FROZEN)
    // One stationary pattern for the whole sheet. Only the water in a hole moves.
    vec3 frost = texture2D(uCloudTex, uv * 0.040 + 0.13).rgb;
    vec3 grain = texture2D(uCloudTex, uv * 0.141 + 0.24).rgb;
    vec2 fissureUV = uv * 0.031 + (grain.bg - 0.5) * 0.009 + (frost.gb - 0.5) * 0.015;
    vec3 slab = texture2D(uFracture, fissureUV).rgb;
    vec3 chips = texture2D(uFracture, fissureUV.yx * 2.83 + grain.bg * 0.034).rgb;
    float rim = 1.0 - smoothstep(0.02, 0.46, bank + (grain.r - 0.5) * 0.52);
    float sheet = smoothstep(0.22, 0.76, frost.g * 0.53 + slab.g * 0.24 + grain.r * 0.23);
    float scatter = (1.0 - smoothstep(0.0, 0.74, slab.r)) * (0.15 + 0.85 * sheet);
    float line = 1.0 - smoothstep(0.014, 0.068, slab.r);
    float hair = (1.0 - smoothstep(0.04, 0.176, chips.r)) * smoothstep(0.27, 0.67, grain.g);
    vec3 ice = mix(uDeep * vec3(1.1, 1.1, 0.91), uShallow, sheet * 0.72);
    ice += vec3(0.10, 0.21, 0.24) * (scatter + hair * 0.55 + rim * 0.78);
    float split = clamp(line * (0.40 + 0.65 * grain.b) + hair * 0.50 + rim * 0.42 + slab.b, 0.0, 1.0);
    ice = mix(ice, uFoam, split) * mix(uShadowColor * 0.80 + 0.14, vec3(1.0), shadow) * mix(0.74, 1.0, ao);
    float hole = 0.0, lip = 0.0;
    for (int i = 0; i < ${HOLES}; i++) {
      float r = uHoles[i].z;
      if (r > 0.01) {
        float sd = length(uv - uHoles[i].xy) - r + (grain.g - 0.5) * min(r, 0.46);
        hole = max(hole, 1.0 - smoothstep(-0.15, 0.0, sd));
        lip = max(lip, 1.0 - smoothstep(0.0, 0.20, abs(sd)));
      }
    }
    vec3 wave = texture2D(uRipple, uv * 0.125 + grain.rg * 0.036 + t * vec2(0.025, -0.011)).rgb;
    vec3 pool = uDeep * (0.37 + 0.22 * wave.g) + uSpark * (1.0 - smoothstep(0.04, 0.17, wave.r)) * 0.18;
    vec3 col = mix(mix(ice, pool, hole), uFoam, lip * 0.92);
  #elif defined(RAIN)
    // Broken columns of reflected sky on a wet flat, with short ripples where drops land.
    vec2 wind = vec2(uv.x, uv.y + uv.x * 0.048);
    vec3 sky = texture2D(uCloudTex, wind * vec2(0.085, 0.021) + t * vec2(0.004, 0.002)).rgb;
    vec3 chop = texture2D(uCloudTex, wind * vec2(0.104, 0.53) + t * vec2(0.013, -0.115)).rgb;
    vec3 facets = texture2D(uRipple, wind * vec2(0.135, 0.78) + chop.rg * 0.04 - t * vec2(0.02, 0.15)).rgb;
    float shine = smoothstep(0.42, 0.69, sky.r * 0.55 + sky.g * 0.45 + (chop.b - 0.5) * 0.32);
    float streak = (1.0 - smoothstep(0.08, 0.43, facets.r)) * smoothstep(0.18, 0.62, chop.r);
    float reflection = (0.13 + 0.87 * shine) * (streak * 0.65 + 0.42 * smoothstep(0.32, 0.7, chop.g));
    vec2 cell = uv * 0.47, id = floor(cell);
    float seed = ninHash(id), life = t * (0.48 + 0.32 * seed) + seed;
    vec2 drop = fract(cell) - 0.5 - (vec2(ninHash(id + floor(life)), ninHash(id.yx + floor(life) + 0.31)) - 0.5) * 0.42;
    float age = fract(life);
    float radius = length(drop) + (chop.b - 0.5) * 0.015 - (0.20 + seed * 0.11) * age;
    float wave = 1.0 - smoothstep(0.0, 0.028, abs(radius));
    float ripple = wave * smoothstep(0.0, 0.08, age) * (1.0 - smoothstep(0.14, 0.84, age)) * (0.24 + chop.r);
    float deep = smoothstep(0.0, uWParams.x, d);
    vec3 col = mix(uShallow, uDeep, 0.68 + 0.31 * deep) * (0.40 + 0.21 * shadow + 0.42 * sky.b);
    col += uSpark * (0.74 * reflection + 0.47 * ripple) * (0.44 + shadow * 0.56);
    alpha = smoothstep(0.0, 0.048, d) * min(1.0, 0.75 + 0.18 * deep + 0.64 * reflection + ripple * 0.36);
  #else
    // Crossfade the light gathered at a wave front, rather than meshing two distances
    // first. This keeps the fine lines unbroken when a current changes phase.
    vec2 drift = vec2(0.013, 0.009) * t;
    vec3 a = texture2D(uCloudTex, uv * 0.053 + drift).rgb;
    vec2 p = uv * vec2(0.093, 0.116) + (a.rg - 0.5) * 0.084;
    #ifdef FLOWS
      float ph = fract(t * 0.21), w = abs(1.0 - 2.0 * ph);
      vec2 f = vFlow * 0.55;
      vec3 b = texture2D(uRipple, p - ph * f - drift).rgb;
      vec3 c = texture2D(uRipple, p - fract(ph + 0.5) * f + drift + 0.37).rgb;
      vec3 web = mix(1.0 - smoothstep(vec3(0.02), vec3(0.13, 0.85, 0.15), b),
                     1.0 - smoothstep(vec3(0.02), vec3(0.13, 0.85, 0.15), c), w);
      float run = smoothstep(0.02, 0.3, length(f));
    #else
      vec3 web = 1.0 - smoothstep(vec3(0.02), vec3(0.13, 0.85, 0.15), texture2D(uRipple, p - drift).rgb);
      float run = 0.0;
    #endif
    float deep = smoothstep(0.0, uWParams.x, d + (a.r - 0.5) * 0.32 * min(d, 1.0));
    float sunny = smoothstep(0.19, 0.78, a.r + (a.b - 0.5) * 0.32);
    float shine = smoothstep(0.46, 0.79, a.g + (a.b - 0.5) * 0.45);
    vec3 bed = mix(uShallow, uDeep * vec3(0.65, 0.94, 0.95), deep);
    vec3 col = bed * (0.69 + sunny * 0.42 + web.g * 0.18) + uShallow * (1.0 - deep) * 0.09;
    col = mix(col * (uShadowColor * 0.68 + 0.31), col, shadow) * mix(0.65, 1.0, ao);
    float lace = web.r * (0.23 + 0.81 * shine) + web.b * (0.03 + 0.17 * sunny);
    col += uSpark * vec3(0.60, 0.94, 1.0) * lace * (0.27 + 0.17 * run + 0.25 * (1.0 - deep)) * shadow;
    col += uSpark * smoothstep(0.49, 0.99, web.r * shine) * (0.15 + 0.30 * run) * shadow;
    float fr = 1.0 - max(normalize(cameraPosition - vWorldPos).y, 0.0);
    col = mix(col, uSkyColor, fr * fr * fr * 0.5);
    float width = max(uWParams.y, 0.01);
    float distanceToBank = bank / width + (a.g - 0.5) * 0.40 - 0.21 * web.r;
    float edge = 1.0 - smoothstep(0.07, 0.52, distanceToBank);
    float lapT = fract(t * 0.30 + a.r * 0.6);
    float lap = (1.0 - smoothstep(0.0, 0.32, abs(distanceToBank - 0.34 - 2.2 * lapT))) * (1.0 - lapT);
    float foam = max(edge, lap * (0.20 + 0.65 * web.r)) * (0.6 + 0.31 * run);
    col = mix(col, uFoam * (0.72 + 0.28 * shadow), foam) * (1.0 + uWParams.w);
    alpha = max(0.68 + 0.30 * deep, foam) * smoothstep(0.0, 0.035, d);
  #endif
  gl_FragColor = vec4(mix(col, vAir.rgb, vAir.a), alpha);
}`;

/**
 * Build a water mesh over a rect. levelFn(x,z) → water surface y (or < -1e8 for none), groundFn(x,z), flowFn(x,z,out[2]). map: the GroundMap under it, if there is one.
 * style: {shallow, deep, foam, spark, depthRange, foamWidth, speed, emissive, wave, crust, rain}. frozen: a sheet of ice lies on it, but for the holes in `uHoles` (x, z, radius)
 */
export function buildWater(atm, { x0, z0, w, d, res = 1, levelFn, groundFn, flowFn, style = {}, rise = 0, frozen = false, map = null }) {
  const nx = Math.round(w / res) + 1, nz = Math.round(d / res) + 1, n = nx * nz;
  const pos = new Float32Array(n * 3), dep = new Float32Array(n), ok = new Uint8Array(n), f2 = [0, 0]; let flow = new Float32Array(n * 2);
  // the bed: as the map has it where there is one, and further off (where only a far shore is seen) asked for at every third corner
  const bed = new Float32Array(n), S = map ? 3 : 1, on = (i, m) => i % S === 0 || i === m - 1;
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const x = x0 + i * res, z = z0 + j * res; bed[k] = map && map.has(x, z) ? map.heightAt(x, z) : on(i, nx) && on(j, nz) ? groundFn(x, z) : NaN; }
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { if (bed[k] === bed[k]) continue; const i0 = i - (i % S), j0 = j - (j % S), i1 = Math.min(i0 + S, nx - 1), j1 = Math.min(j0 + S, nz - 1), u = (i - i0) / (i1 - i0 || 1), v = (j - j0) / (j1 - j0 || 1); bed[k] = lerp(lerp(bed[j0 * nx + i0], bed[j0 * nx + i1], u), lerp(bed[j1 * nx + i0], bed[j1 * nx + i1], u), v); }
  // a pool that ends at a line on the map is laid one corner past it: where it really ends is where the bank comes up through it, and that is found pixel by pixel
  const L = new Float32Array(n), top = new Float32Array(n); for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) top[k] = L[k] = levelFn(x0 + i * res, z0 + j * res);
  for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) if (L[k] < -1e8) for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < nx && b < nz) top[k] = Math.max(top[k], L[b * nx + a]); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * res, z = z0 + j * res, lv = top[k];
    if (lv < -1e8) { pos[k * 3] = x; pos[k * 3 + 2] = z; dep[k] = -1e3; continue; }
    const g = bed[k]; pos[k * 3] = x; pos[k * 3 + 1] = lv; pos[k * 3 + 2] = z; dep[k] = lv - g; ok[k] = dep[k] > -0.05 - rise ? 1 : 0;
    if (flowFn && dep[k] > -2.5 - rise) { f2[0] = f2[1] = 0; flowFn(x, z, f2); flow[k * 2] = f2[0]; flow[k * 2 + 1] = f2[1]; }
  }
  // a course given as a broken line turns all at once: the current takes its bends gradually
  if (flowFn) for (let it = 0; it < 5; it++) { const o = new Float32Array(n * 2); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let sx = 0, sz = 0, c = 0; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= nx || b >= nz) continue; const q = b * nx + a, wt = di || dj ? 1 : 2; if (!flow[q * 2] && !flow[q * 2 + 1]) continue; sx += flow[q * 2] * wt; sz += flow[q * 2 + 1] * wt; c += wt; } if (c) { o[k * 2] = sx / c; o[k * 2 + 1] = sz / c; } } flow = o; }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1;
    if (!(ok[a] || ok[b] || ok[c] || ok[e]) || Math.max(dep[a], dep[b], dep[c], dep[e]) < -0.05 - rise) continue;
    if (Math.min(dep[a], dep[b], dep[c], dep[e]) < -900) continue;
    idx.push(a, c, e, a, e, b);
  }
  // only the corners that are used go to the graphics card: most of the rect is dry land
  const to = new Int32Array(n).fill(-1), used = []; for (let i = 0; i < idx.length; i++) { const k = idx[i]; if (to[k] < 0) { to[k] = used.length; used.push(k); } idx[i] = to[k]; }
  const pick = (src, m) => { const o = new Float32Array(used.length * m); used.forEach((k, i) => { for (let c = 0; c < m; c++) o[i * m + c] = src[k * m + c]; }); return new THREE.BufferAttribute(o, m); };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', pick(pos, 3)); g.setAttribute('aDepth', pick(dep, 1)); g.setAttribute('aFlow', pick(flow, 2)); g.setIndex(idx); g.computeBoundingSphere();
  const defines = {}; if (flowFn) defines.FLOWS = 1; if (frozen) defines.FROZEN = 1; if (style.crust) defines.CRUST = 1; if (style.rain) defines.RAIN = 1;
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, atm.uniforms, {
      uShallow: { value: new THREE.Color(style.shallow ?? 0x5fd8d0) }, uDeep: { value: new THREE.Color(style.deep ?? 0x2a7fc0) },
      uFoam: { value: new THREE.Color(style.foam ?? 0xffffff) }, uSpark: { value: new THREE.Color(style.spark ?? 0xffffff) },
      uWParams: { value: new THREE.Vector4(style.depthRange ?? 1.6, style.foamWidth ?? 0.35, style.speed ?? 1, style.emissive ?? 0) },
      uTimeW: atm.uniforms.uTime, uWave: { value: style.wave ?? (frozen ? 0 : 0.04) }, uLevelOffset: { value: 0 }, uHoles: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) },
      uFracture: { value: frozen ? resources.get('tex:fracture', fractureTexture) : null },
      uBed: { value: map ? map.bed : null }, uShape: { value: map ? map.shapeTex : null }, uRipple: { value: sharedRipple() }, uBake: { value: map ? map.rect : new THREE.Vector4(0, 0, 0, 0) },
    }),
    defines, vertexShader: W_VERT, fragmentShader: W_FRAG, transparent: true, depthWrite: false,
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 2; m.matrixAutoUpdate = false; return m;
}
