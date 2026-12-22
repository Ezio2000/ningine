// ningine/world/water — stylised flowing water / lava with shoreline foam derived from terrain depth
import * as THREE from 'three';
import { GLSL_ENV } from '../render/env.js';

/** how many holes a frozen sheet can show at once */
const HOLES = 10;

const W_VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute float aDepth; attribute vec2 aFlow;
varying vec3 vWorldPos; varying float vDepth; varying vec2 vFlow;
uniform float uTimeW; uniform float uWave; uniform float uLevelOffset;
void main(){
  vec3 transformed = position; transformed.y += uLevelOffset; float dp = aDepth + uLevelOffset;
  transformed.y += (sin(position.x * 0.6 + uTimeW * 1.3) + cos(position.z * 0.5 + uTimeW * 1.1)) * uWave * smoothstep(0.0, 1.0, dp);
  vec3 objectNormal = vec3(0.0, 1.0, 0.0); vec3 transformedNormal = normalMatrix * objectNormal;
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vDepth = dp; vFlow = aFlow;
}`;
const W_FRAG = /* glsl */ `
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${GLSL_ENV}
uniform vec3 uShallow, uDeep, uFoam, uSpark;
uniform vec4 uWParams; // depthRange, foamWidth, flowSpeed, emissive
uniform float uFrozen, uCrust; uniform vec4 uHoles[${HOLES}];
varying vec3 vWorldPos; varying float vDepth; varying vec2 vFlow;
void main(){
  vec2 uv = vWorldPos.xz; float t = uTime * uWParams.z;
  vec2 f = vFlow;
  // two-phase flow so the pattern never stretches
  float ph0 = fract(t * 0.25), ph1 = fract(t * 0.25 + 0.5);
  vec2 uv0 = uv * 0.09 - f * ph0 * 0.6, uv1 = uv * 0.09 - f * ph1 * 0.6 + 0.37;
  float fl = abs(1.0 - 2.0 * ph0);
  float still = 1.0 - smoothstep(0.0, 0.2, length(f));
  vec2 drift = vec2(t * 0.012, t * 0.009);
  vec4 a = mix(texture2D(uCloudTex, uv0 + drift), texture2D(uCloudTex, uv1 - drift), fl);
  vec4 b = mix(texture2D(uCloudTex, uv0 * 2.3 + 0.2 - drift), texture2D(uCloudTex, uv1 * 2.3 + drift), fl);
  float n = a.r * 0.6 + b.g * 0.4;
  float depth = vDepth + (n - 0.5) * 0.35;
  float dk = smoothstep(0.0, uWParams.x, depth);
  vec3 col = mix(uShallow, uDeep, dk);
  // soft caustic network, strongest in the shallows
  float cau = b.b * 0.5 + a.g * 0.5 + (n - 0.5) * 0.3;
  float rib = smoothstep(0.075, 0.0, abs(cau - 0.5)) * (0.5 + 0.5 * smoothstep(0.3, 0.7, b.r));
  col += uSpark * rib * (0.05 + 0.16 * (1.0 - dk));
  col *= 0.94 + 0.12 * n;
  float shadow = ninCloudShadow(vWorldPos);
  #ifdef USE_SHADOWMAP
    shadow *= mix(1.0, getShadowMask(), 0.6);
  #endif
  col = mix(col * uShadowColor * 1.15, col, shadow) ;
  // sparse sun sparkles
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 Nw = normalize(vec3((a.r - 0.5) * 0.9, 1.0, (b.g - 0.5) * 0.9));
  float sp = pow(max(dot(reflect(-uSunDir, Nw), V), 0.0), 90.0);
  float tw = ninNoise(uv * 3.1 + vec2(t * 0.7, -t * 0.5));
  col += uSunColor * smoothstep(0.55, 0.8, sp * (0.5 + tw)) * 0.5 * shadow;
  col = mix(col, uSkyColor * 1.05, pow(1.0 - max(V.y, 0.0), 3.0) * 0.45);
  // shoreline: a crisp wobbling edge line + a fainter lapping line further out, then flow streaks
  float fw = uWParams.y;
  // keep the foam line a constant world width however gentle the bank is
  float slope = length(vec2(dFdx(vDepth), dFdy(vDepth))) / max(length(vec2(dFdx(vWorldPos.x), dFdy(vWorldPos.x))) + length(vec2(dFdx(vWorldPos.z), dFdy(vWorldPos.z))), 1e-4);
  float ew = clamp(slope * 0.5, 0.012, fw * 0.4);
  float edge = 1.0 - smoothstep(ew * 0.55, ew, vDepth + (n - 0.5) * ew * 1.1);
  float lapT = fract(uTime * 0.16 + a.b * 0.35), lapD = ew * (1.6 + 3.4 * lapT);
  float lap = smoothstep(ew * 0.5, 0.0, abs(vDepth - lapD + (n - 0.5) * ew * 1.4)) * (1.0 - lapT) * 0.55;
  float streak = smoothstep(0.66, 0.74, n + length(f) * 0.06) * (1.0 - still) * 0.32 * smoothstep(0.25, 0.8, vDepth);
  float foam = max(max(edge, lap), streak);
  col = mix(col, uFoam * 0.94, foam * 0.9);
  col += col * uWParams.w;
  // molten crust: drifting dark plates split by glowing seams
  if (uCrust > 0.0) {
    vec2 cu = uv * 0.21 + drift * 4.0; float c1 = texture2D(uCloudTex, cu).g, c2 = texture2D(uCloudTex, cu * 2.1 + 0.4).r, pl = c1 * 0.65 + c2 * 0.35;
    float plate = smoothstep(0.5, 0.56, pl) * smoothstep(0.08, 0.5, vDepth) * uCrust;
    float seam = smoothstep(0.06, 0.0, abs(pl - 0.5)) * uCrust;
    col = mix(col, vec3(0.2, 0.05, 0.035) + uShallow * 0.1 * c2, plate * 0.82);
    col += uSpark * seam * 0.5 * (0.7 + 0.3 * sin(uTime * 2.0 + pl * 30.0));
  }
  // frozen sheet, with melt holes (xz, radius, _)
  float hole = 0.0, rim = 0.0;
  for (int i = 0; i < ${HOLES}; i++) { float r = uHoles[i].z; if (r > 0.01) { float dd = length(vWorldPos.xz - uHoles[i].xy) + (n - 0.5) * 0.9; hole = max(hole, 1.0 - smoothstep(r - 0.35, r, dd)); rim = max(rim, smoothstep(0.35, 0.0, abs(dd - r))); } }
  float frz = uFrozen * (1.0 - hole);
  col = mix(col, mix(uDeep * 0.75, uShallow, 0.25 + 0.2 * n) + uSpark * rib * 0.2, hole * uFrozen);
  vec3 ice = mix(vec3(0.66, 0.84, 0.97), vec3(0.93, 0.98, 1.0), smoothstep(0.35, 0.7, n)) * (0.8 + 0.2 * shadow);
  ice -= smoothstep(0.022, 0.0, abs(a.g - 0.5)) * 0.14 + smoothstep(0.012, 0.0, abs(b.r - 0.5)) * 0.1;
  ice += uSunColor * smoothstep(0.55, 0.8, sp * (0.5 + tw)) * 0.35;
  col = mix(col, ice, frz); col = mix(col, vec3(0.97, 1.0, 1.0), rim * uFrozen * 0.85);
  float alpha = smoothstep(-0.12, 0.1, vDepth) * mix(0.72, 0.96, dk);
  alpha = max(alpha, foam * smoothstep(-0.2, 0.0, vDepth));
  col = ninFog(col, vWorldPos, cameraPosition);
  gl_FragColor = vec4(col, mix(alpha, 1.0, uFrozen * step(-0.02, vDepth)));
}`;

/**
 * Build a water mesh over a rect. levelFn(x,z) → water surface y (or < -1e8 for none), groundFn(x,z), flowFn(x,z,out[2]).
 * style: {shallow, deep, foam, spark, depthRange, foamWidth, speed, emissive, wave}. frozen: a sheet of ice lies on it, but for the holes in `uHoles` (x, z, radius)
 */
export function buildWater(atm, { x0, z0, w, d, res = 1, levelFn, groundFn, flowFn, style = {}, rise = 0, frozen = false }) {
  const nx = Math.round(w / res) + 1, nz = Math.round(d / res) + 1, n = nx * nz;
  const pos = new Float32Array(n * 3), dep = new Float32Array(n), flow = new Float32Array(n * 2), ok = new Uint8Array(n), f2 = [0, 0];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * res, z = z0 + j * res, lv = levelFn(x, z);
    if (lv < -1e8) { pos[k * 3] = x; pos[k * 3 + 2] = z; continue; }
    const g = groundFn(x, z); pos[k * 3] = x; pos[k * 3 + 1] = lv; pos[k * 3 + 2] = z; dep[k] = lv - g; ok[k] = dep[k] > -0.05 - rise ? 1 : 0;
    f2[0] = f2[1] = 0; if (flowFn) flowFn(x, z, f2); flow[k * 2] = f2[0]; flow[k * 2 + 1] = f2[1];
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1;
    if (!(ok[a] || ok[b] || ok[c] || ok[e])) continue;
    if (Math.max(dep[a], dep[b], dep[c], dep[e]) < -0.05 - rise) continue;
    idx.push(a, c, e, a, e, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aDepth', new THREE.BufferAttribute(dep, 1)); g.setAttribute('aFlow', new THREE.BufferAttribute(flow, 2));
  g.setIndex(idx); g.computeBoundingSphere();
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.lights), atm.uniforms, {
      uShallow: { value: new THREE.Color(style.shallow ?? 0x5fd8d0) }, uDeep: { value: new THREE.Color(style.deep ?? 0x2a7fc0) },
      uFoam: { value: new THREE.Color(style.foam ?? 0xffffff) }, uSpark: { value: new THREE.Color(style.spark ?? 0xffffff) },
      uWParams: { value: new THREE.Vector4(style.depthRange ?? 1.6, style.foamWidth ?? 0.35, style.speed ?? 1, style.emissive ?? 0) },
      uTimeW: atm.uniforms.uTime, uWave: { value: style.wave ?? 0.04 }, uFrozen: { value: frozen ? 1 : 0 }, uCrust: { value: style.crust ?? 0 }, uLevelOffset: { value: 0 },
      uHoles: { value: Array.from({ length: HOLES }, () => new THREE.Vector4()) },
    }),
    vertexShader: W_VERT, fragmentShader: W_FRAG, lights: true, transparent: true, depthWrite: false, extensions: { derivatives: true },
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 2; m.matrixAutoUpdate = false; return m;
}
