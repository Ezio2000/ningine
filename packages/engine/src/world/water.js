// ningine/world/water — stylised flowing water, melt and ice. How deep it stands is read pixel by pixel from the ground it lies on (a GroundMap's bed), so shores, foam and
// shallows follow the bank and not the triangles; beyond that map the mesh's own vertices say it
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN, GLSL_PAINT } from '../render/env.js';
import { GLSL_SKY } from '../render/sky.js';
import { lerp } from '../core/math.js';
import { sharedRipple } from '../resources/resources.js';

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
${GLSL_PAINT}
#ifndef CRUST
${GLSL_SKY}
#endif
uniform vec3 uShallow, uDeep, uFoam, uSpark;
uniform vec4 uWParams, uBake; uniform float uMirror, uSurge; // depthRange, foamWidth, flowSpeed, emissive; how much of a mirror it is
uniform sampler2D uBed, uShape, uRipple;
/* a sheet of ice as it looks from above: white with frost along the shore, clear over deep water, cracked (d: how deep it is under it) */
vec3 iceOf(vec2 uv, float d, float shadow, float ao, float glint){
  vec4 g1 = texture2D(uCloudTex, uv * 0.021 + 0.13), g2 = texture2D(uCloudTex, uv * 0.062 + 0.4); float frost = clamp(smoothstep(0.9, 0.1, d) * 0.85 + smoothstep(0.56, 0.72, g1.g) * 0.55, 0.0, 1.0);
  // cracks run from one to the next in long lines, with finer ones off them; between them it is clear, and as blue as it is deep
  vec2 bend_ = (g2.rg - 0.5) * 0.03; float big = texture2D(uRipple, uv * 0.026 + bend_).r, mid = texture2D(uRipple, uv * 0.047 + 0.31 + bend_).r, crack = smoothstep(0.035, 0.0, big) * 0.95 + smoothstep(0.026, 0.0, mid) * 0.42 * smoothstep(0.35, 0.6, g1.b), web = smoothstep(0.16, 0.0, big) * 0.20;
  vec3 clear = mix(mix(uShallow, uDeep, smoothstep(0.2, 2.6, d)), vec3(0.72, 0.90, 0.98), 0.10 + 0.20 * g2.r) * (0.92 + 0.14 * g1.r); vec3 ice = mix(clear, vec3(0.90, 0.955, 0.985), frost * 0.80);
  ice = mix(ice, vec3(0.95, 0.985, 1.0), (crack + web) * (1.0 - frost * 0.6));
  return mix(ice * (uShadowColor * 0.9 + 0.22), ice, shadow) * mix(0.8, 1.0, ao) + uSunColor * glint * 0.3;
}
varying vec3 vWorldPos; varying vec3 vDepth; varying vec2 vFlow; varying vec3 vSun; varying vec4 vAir;
void main(){
  vec2 uv = vWorldPos.xz, at = (uv - uBake.xy) * uBake.zw, ea = min(at, 1.0 - at); float d = vDepth.x, slope = 0.3, ao = 1.0;
  if (min(ea.x, ea.y) > 0.004) { d = vDepth.y - textureLod(uBed, at, 0.0).r; vec4 s = textureLod(uShape, at, 0.0); vec2 g = s.xy * 2.0 - 1.0; slope = length(g) / sqrt(max(1.0 - dot(g, g), 0.02)); ao = s.z; }
  if (d < 0.0) discard;
  float t = uTime * uWParams.z; vec2 drift = vec2(t * 0.012, t * 0.009);
  #ifdef FLOWS   // two-phase flow so the pattern never stretches
    vec2 f = vFlow; float ph0 = fract(t * 0.25), ph1 = fract(t * 0.25 + 0.5), fl = abs(1.0 - 2.0 * ph0), run = smoothstep(0.02, 0.3, length(f)); vec2 uv0 = uv * 0.09 - f * ph0 * 0.6, uv1 = uv * 0.09 - f * ph1 * 0.6 + 0.37;
    vec4 a = mix(texture2D(uCloudTex, uv0 + drift), texture2D(uCloudTex, uv1 - drift), fl), b = mix(texture2D(uRipple, uv0 * 1.7 - drift), texture2D(uRipple, uv1 * 1.7 + drift), fl);
  #else
    float run = 0.0; vec4 a = texture2D(uCloudTex, uv * 0.09 + drift);
    #ifndef CRUST
      vec4 b = texture2D(uRipple, uv * 0.15 - drift * 1.6 + (a.rg - 0.5) * 0.16);
    #endif
  #endif
  float n = a.r * 0.6 + a.g * 0.4;
  float shadow = vDepth.z * mix(1.0, ninSun(vSun), 0.72);
  // the edge keeps one width on the ground, whatever the bank's slope: a crisp wobbling line, and a fainter one that laps out from it
  float ew = clamp(slope * uWParams.y * mix(0.5, 0.95, run), 0.022, 0.15), wob = (n - 0.5) * ew;
  #ifndef CRUST
    wob += ((smoothstep(0.0, 0.55, b.r) - 0.6) * 0.42 + (smoothstep(0.0, 0.5, b.b) - 0.6) * 0.34) * ew;   // it runs out along the lines of the net and draws back between them
  #endif
  wob *= smoothstep(0.0, 0.12, slope);   // (a film on level ground is no shore)
  float edge = 1.0 - smoothstep(ew * 0.55, ew * 0.95, d + wob * 1.5);
  vec4 cv2 = ninPaint2(uv, n);   // (what lay on it, or in it, and has gone: a hole in the ice, melt gone cold; and what charge there is in it)
  #ifdef CRUST
    // melt: it runs bright down its middle and skins over toward its banks — slabs of a dark crust, drawn out along the current, that crack apart as they go
    #ifdef FLOWS
      vec2 fd = normalize(vFlow + vec2(1e-4, 0.0)), cu = vec2(dot(uv, vec2(-fd.y, fd.x)), dot(uv, fd)) * vec2(0.17, 0.060) - vec2(0.0, t * 0.030);
    #else
      vec2 cu = uv * 0.09 + drift * 2.4;
    #endif
    vec4 q0 = texture2D(uCloudTex, cu), q1 = texture2D(uCloudTex, cu * 2.3 + 0.4); float deep_ = smoothstep(0.04, 0.55, d), skin = q0.r * 0.50 + q0.g * 0.30 + q1.g * 0.20 + (0.62 - deep_) * 0.30 - uSurge * 0.26, crust = smoothstep(0.50, 0.575, skin), seam = smoothstep(0.035, 0.0, abs(skin - 0.535));
    float cold = smoothstep(0.35, 0.75, cv2.y), beat = 0.94 + 0.06 * sin(uTime * 1.4 + skin * 22.0), hot = 0.18 + 1.05 * (q0.b * 0.55 + q1.r * 0.45) + deep_ * 0.22;
    vec3 run_ = mix(uDeep * 0.82, uShallow, smoothstep(0.62, 1.12, hot)) * beat, plate = vec3(0.24, 0.10, 0.11) * (0.7 + 0.6 * q1.b) * (0.6 + 0.55 * shadow);
    vec3 col = mix(run_, plate, max(crust * 0.90, cold * 0.97)); col = mix(col, uSpark, seam * 0.55 * (1.0 - cold)); col = mix(col, mix(uDeep, uShallow, 0.4), edge * 0.7 * (1.0 - cold)); col *= mix(0.78, 1.0, ao) * (1.0 + uWParams.w * 0.35 * (1.0 - crust));
    float alpha = 1.0;
  #else
    // light gathers in lines where round waves meet: a net over the shallows, a glimmer here and there over the deep
    float dk = smoothstep(0.0, uWParams.x, d + (n - 0.5) * 0.35 * smoothstep(0.0, 0.5, d)), here = smoothstep(0.36, 0.62, a.b), rib = smoothstep(0.08 + 0.14 * here, 0.02, b.r) * mix(0.35 + 0.65 * here, here * here, dk) + smoothstep(0.12, 0.02, b.b) * 0.30 * (1.0 - dk), lace = smoothstep(0.05, 0.30, b.b);
    vec3 V = normalize(cameraPosition - vWorldPos), Nw = normalize(vec3((a.r - 0.5) * 0.7 + (b.g - 0.5) * 0.35, 1.0, (a.g - 0.5) * 0.7 + (b.r - 0.4) * 0.3)); float sp = max(dot(reflect(-uSunDir, Nw), V), 0.0); sp *= sp; sp *= sp; sp *= sp; sp *= sp; sp *= sp; float glint = smoothstep(0.30, 0.90, sp) * smoothstep(0.20, 0.03, b.r) * shadow * dot(uSunColor, vec3(0.45, 0.35, 0.2));
    float far_ = length(cameraPosition - vWorldPos), rough = mix(0.26, 0.05, smoothstep(0.2, 0.7, uMirror)) / (1.0 + max(far_ - 18.0, 0.0) * 0.05); vec3 R = reflect(-V, normalize(vec3(Nw.x * rough, 1.0, Nw.z * rough))); R.y = abs(R.y) + 0.02;   /* a still pool is a clean mirror; far off, ripples are too small to be told apart */ float fr = 1.0 - max(V.y, 0.0); vec3 mirror = ninSky(R, 1.6), deepC = mix(uShallow, uDeep, dk); float shine = clamp(uMirror * (0.30 + 0.70 * fr) + fr * fr * fr * 0.55, 0.0, 0.9) * (0.62 + 0.38 * shadow);
    #ifdef FROZEN
      // a frozen sheet, and where it has melted through
      float hole = smoothstep(0.42, 0.62, cv2.y), rim = smoothstep(0.24, 0.0, abs(cv2.y - 0.45)) * step(0.02, cv2.y); vec3 ice = iceOf(uv, d, shadow, ao, glint);
      vec3 pool = (mix(uDeep * 0.62, uDeep, 0.3 + 0.7 * n) + uSpark * rib * 0.14) * mix(0.7, 1.0, shadow);
      vec3 col = mix(ice, mirror, shine * (1.0 - hole * 0.4) * (1.0 - 0.55 * smoothstep(0.9, 0.1, d))); col = mix(col, pool, hole * (1.0 - shine * 0.5)); col = mix(col, vec3(0.97, 1.0, 1.0), rim * 0.85); float alpha = 1.0;
    #else
      vec3 col = deepC * (0.90 + 0.10 * b.g + 0.12 * n) + uSpark * rib * mix(0.12, 0.035, dk) * smoothstep(0.02, 0.2, d) * (1.0 - 0.85 * uMirror) / (1.0 + max(far_ - 24.0, 0.0) * 0.04);
      col = mix(col * uShadowColor * 1.15, col, shadow) * mix(0.72, 1.0, ao); col = mix(col, mirror, shine); col += uSunColor * glint * 0.42 / (1.0 + max(far_ - 26.0, 0.0) * 0.05);
      float lapT = fract(uTime * 0.16 + a.b * 0.35), lap = smoothstep(ew * 0.42, 0.0, abs(d - ew * (1.7 + 3.2 * lapT) + wob * 1.6)) * (1.0 - lapT) * 0.5 * smoothstep(0.02, 0.10, slope), streak = smoothstep(0.60 - 0.26 * uSurge, 0.72 - 0.18 * uSurge, a.r * 0.7 + a.b * 0.3) * run * (0.42 + 0.90 * uSurge) * smoothstep(0.25 - 0.2 * uSurge, 0.8 - 0.6 * uSurge, d) * smoothstep(0.42 + 0.5 * uSurge, 0.10, b.b);   // (foam on a current is a net with holes in it; in spate the holes close)
     
      float foam = max(max(edge * (0.70 + 0.30 * lace), lap * (0.35 + 0.65 * lace)), streak * 0.7) * mix(0.55, 0.85, run); col = mix(col, uFoam * (0.72 + 0.24 * shadow), foam * 0.85);
      col += col * uWParams.w; float alpha = max(mix(0.42, 0.95, smoothstep(0.0, uWParams.x * 0.8, d)), max(foam, shine * 0.9)) * smoothstep(0.0, 0.035, d);
      float iced = ninPaint(uv, n * 0.6 + b.b * 0.4).y; if (iced > 0.0) { float sheet = smoothstep(0.30, 0.52, iced); col = mix(col, mix(vec3(0.97, 1.0, 1.0), iceOf(uv, d + 0.25, shadow, ao, glint), smoothstep(0.42, 0.70, iced)), sheet); alpha = max(alpha, sheet * smoothstep(0.0, 0.02, d)); }   // ice that has closed over it since, white at its edge
    #endif
  #endif
  #ifndef CRUST
    if (cv2.z > 0.0) { float vein = smoothstep(0.045, 0.0, abs(b.r - 0.16)) + smoothstep(0.03, 0.0, abs(a.g - 0.5 + 0.03 * sin(uTime * 9.0 + a.r * 40.0))); col = mix(col, vec3(0.62, 0.42, 1.0) * 0.9 + 0.1, cv2.z * 0.30); col += vec3(0.72, 0.52, 1.0) * vein * cv2.z * (0.45 + 0.4 * step(0.3, fract(uTime * 7.0 + a.b * 5.0))); }   // live: threads of it run along the net
  #endif
  gl_FragColor = vec4(mix(col, vAir.rgb, vAir.a), alpha);
}`;

/**
 * Build a water mesh over a rect. levelFn(x,z) → water surface y (or < -1e8 for none), groundFn(x,z), flowFn(x,z,out[2]). map: the GroundMap under it, if there is one.
 * style: {shallow, deep, foam, spark, depthRange, foamWidth, speed, emissive, wave, crust, mirror: how much of the sky it shows, 0..1}. frozen: a sheet of ice lies on it. (Where that has melted through, where ice has closed over open water, where melt has gone cold: world/paint)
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
  const defines = {}; if (flowFn) defines.FLOWS = 1; if (frozen) defines.FROZEN = 1; if (style.crust) defines.CRUST = 1;
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, atm.uniforms, {
      uShallow: { value: new THREE.Color(style.shallow ?? 0x5fd8d0) }, uDeep: { value: new THREE.Color(style.deep ?? 0x2a7fc0) },
      uFoam: { value: new THREE.Color(style.foam ?? 0xffffff) }, uSpark: { value: new THREE.Color(style.spark ?? 0xffffff) },
      uWParams: { value: new THREE.Vector4(style.depthRange ?? 1.6, style.foamWidth ?? 0.35, style.speed ?? 1, style.emissive ?? 0) },
      uMirror: { value: style.mirror ?? 0.15 }, uTimeW: atm.uniforms.uTime, uWave: { value: style.wave ?? 0.04 }, uLevelOffset: { value: 0 }, uSurge: { value: 0 },
      uBed: { value: map ? map.bed : null }, uShape: { value: map ? map.shapeTex : null }, uRipple: { value: sharedRipple() }, uBake: { value: map ? map.rect : new THREE.Vector4(0, 0, 0, 0) },
    }),
    defines, vertexShader: W_VERT, fragmentShader: W_FRAG, transparent: true, depthWrite: false,
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 2; m.matrixAutoUpdate = false; return m;
}
