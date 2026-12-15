// ningine/world/water — stylised flowing water / lava with shoreline foam derived from terrain depth
import * as THREE from 'three';
import { GLSL_ENV } from '../render/env.js';

const W_VERT = /* glsl */ `
#include <common>
#include <shadowmap_pars_vertex>
attribute float aDepth; attribute vec2 aFlow;
varying vec3 vWorldPos; varying float vDepth; varying vec2 vFlow;
uniform float uTimeW; uniform float uWave;
void main(){
  vec3 transformed = position;
  transformed.y += (sin(position.x * 0.6 + uTimeW * 1.3) + cos(position.z * 0.5 + uTimeW * 1.1)) * uWave * smoothstep(0.0, 1.0, aDepth);
  vec3 objectNormal = vec3(0.0, 1.0, 0.0); vec3 transformedNormal = normalMatrix * objectNormal;
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vDepth = aDepth; vFlow = aFlow;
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
uniform float uFrozen;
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
  // toon caustic ribbons
  float rib = smoothstep(0.035, 0.0, abs(b.b * 0.5 + a.g * 0.5 - 0.5 + (n - 0.5) * 0.3) - 0.004);
  col += uSpark * rib * (0.22 + 0.3 * (1.0 - dk));
  float shadow = ninCloudShadow(vWorldPos);
  #ifdef USE_SHADOWMAP
    shadow *= mix(1.0, getShadowMask(), 0.6);
  #endif
  col = mix(col * uShadowColor * 1.15, col, shadow) ;
  // sun glitter
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 Nw = normalize(vec3((a.r - 0.5) * 0.9, 1.0, (b.g - 0.5) * 0.9));
  float sp = pow(max(dot(reflect(-uSunDir, Nw), V), 0.0), 60.0);
  col += uSunColor * smoothstep(0.35, 0.6, sp) * 0.8 * shadow;
  col = mix(col, uSkyColor * 1.05, pow(1.0 - max(V.y, 0.0), 3.0) * 0.45);
  // shoreline + flow foam
  float lap = sin(uTime * 1.6 + n * 9.0) * 0.5 + 0.5;
  float shore = 1.0 - smoothstep(0.0, uWParams.y * (0.7 + 0.5 * lap), vDepth);
  float foam = smoothstep(0.45, 0.6, shore + (n - 0.5) * 0.8);
  foam = max(foam, smoothstep(0.62, 0.66, n + length(f) * 0.12) * (1.0 - still) * 0.7 * smoothstep(0.1, 0.6, vDepth));
  col = mix(col, uFoam, foam * 0.92);
  col += col * uWParams.w;
  // frozen sheet
  vec3 ice = mix(vec3(0.72, 0.88, 0.98), vec3(0.95, 0.99, 1.0), smoothstep(0.4, 0.7, n)) * (0.8 + 0.2 * shadow);
  ice -= smoothstep(0.02, 0.0, abs(a.g - 0.5)) * 0.18;
  col = mix(col, ice, uFrozen);
  float alpha = smoothstep(-0.12, 0.1, vDepth) * mix(0.72, 0.96, dk);
  alpha = max(alpha, foam * smoothstep(-0.2, 0.0, vDepth));
  col = ninFog(col, vWorldPos, cameraPosition);
  gl_FragColor = vec4(col, mix(alpha, 1.0, uFrozen * step(0.0, vDepth)));
}`;

/**
 * Build a water mesh over a rect. levelFn(x,z) → water surface y (or < -1e8 for none), groundFn(x,z), flowFn(x,z,out[2]).
 * style: {shallow, deep, foam, spark, depthRange, foamWidth, speed, emissive, wave}
 */
export function buildWater(atm, { x0, z0, w, d, res = 1, levelFn, groundFn, flowFn, style = {} }) {
  const nx = Math.round(w / res) + 1, nz = Math.round(d / res) + 1, n = nx * nz;
  const pos = new Float32Array(n * 3), dep = new Float32Array(n), flow = new Float32Array(n * 2), ok = new Uint8Array(n), f2 = [0, 0];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, x = x0 + i * res, z = z0 + j * res, lv = levelFn(x, z);
    if (lv < -1e8) { pos[k * 3] = x; pos[k * 3 + 2] = z; continue; }
    const g = groundFn(x, z); pos[k * 3] = x; pos[k * 3 + 1] = lv; pos[k * 3 + 2] = z; dep[k] = lv - g; ok[k] = dep[k] > -0.6 ? 1 : 0;
    f2[0] = f2[1] = 0; if (flowFn) flowFn(x, z, f2); flow[k * 2] = f2[0]; flow[k * 2 + 1] = f2[1];
  }
  const idx = [];
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, e = c + 1;
    if (!(ok[a] && ok[b] && ok[c] && ok[e])) continue;
    if (Math.max(dep[a], dep[b], dep[c], dep[e]) < -0.15) continue;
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
      uTimeW: atm.uniforms.uTime, uWave: { value: style.wave ?? 0.04 }, uFrozen: { value: 0 },
    }),
    vertexShader: W_VERT, fragmentShader: W_FRAG, lights: true, transparent: true, depthWrite: false,
  });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = 2; m.matrixAutoUpdate = false; return m;
}
