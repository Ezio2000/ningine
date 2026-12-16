// ningine/render/toon — cel-shaded surface material (skinning / instancing / shadows / outline / dissolve / frost)
import * as THREE from 'three';
import { GLSL_ENV } from './env.js';

const VERT = /* glsl */ `
#include <common>
#include <color_pars_vertex>
#include <skinning_pars_vertex>
#include <shadowmap_pars_vertex>
attribute float aGlow;
uniform float uOutline;
uniform vec4 uSway; // amp, freq, heightStart, _
uniform float uTime2;
varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vObjPos; varying vec3 vObjN; varying vec2 vUv2; varying float vGlow;
void main(){
  #include <color_vertex>
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  vObjPos = position; vObjN = normal; vUv2 = uv; vGlow = aGlow;
  #include <skinning_vertex>
  #ifdef OUTLINE
    transformed += normalize(objectNormal) * uOutline;
  #endif
  #include <project_vertex>
  #include <worldpos_vertex>
  #include <shadowmap_vertex>
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  #ifdef SWAY
    float sw = max(position.y - uSway.z, 0.0) * uSway.x;
    float ph = wp.x * 0.35 + wp.z * 0.27;
    wp.x += sin(uTime2 * uSway.y + ph) * sw; wp.z += cos(uTime2 * uSway.y * 0.8 + ph * 1.3) * sw * 0.7;
    gl_Position = projectionMatrix * viewMatrix * wp;
  #endif
  vWorldPos = wp.xyz;
  vNormalW = inverseTransformDirection(transformedNormal, viewMatrix);
}`;

const FRAG = /* glsl */ `
#include <common>
#include <packing>
#include <color_pars_fragment>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${GLSL_ENV}
uniform vec3 uColor, uEmissive, uRimColor, uFlashColor, uOutlineColor, uDissolveColor, uTint;
uniform float uRim, uSpec, uFlash, uDissolve, uFrost, uOpacity, uGlowAll, uTriScale, uTintAmt, uBands;
uniform sampler2D uMap;
varying vec3 vNormalW; varying vec3 vWorldPos; varying vec3 vObjPos; varying vec3 vObjN; varying vec2 vUv2; varying float vGlow;
void main(){
  #ifdef DISSOLVE
    float dn = ninNoise(vObjPos.xy * 7.0 + vObjPos.z * 5.0) * 0.7 + ninNoise(vObjPos.zy * 17.0) * 0.3;
    if (dn < uDissolve) discard;
  #endif
  #ifdef OUTLINE
    vec3 oc = ninFog(uOutlineColor, vWorldPos, cameraPosition);
    gl_FragColor = vec4(oc, 1.0); return;
  #endif
  vec3 N = normalize(vNormalW);
  #ifdef DOUBLE_SIDED
    if (!gl_FrontFacing) N = -N;
  #endif
  vec3 V = normalize(cameraPosition - vWorldPos);
  vec3 base = uColor;
  #ifdef USE_UVMAP
    vec4 tx = texture2D(uMap, vUv2);
    #ifdef ALPHA_CUT
      if (tx.a < 0.5) discard;
    #endif
    base *= tx.rgb;
  #endif
  #ifdef TRIPLANAR
    vec3 bw = pow(abs(normalize(vObjN)), vec3(4.0)); bw /= (bw.x + bw.y + bw.z);
    vec3 tp = vObjPos * uTriScale;
    base *= texture2D(uMap, tp.zy).rgb * bw.x + texture2D(uMap, tp.xz).rgb * bw.y + texture2D(uMap, tp.xy).rgb * bw.z;
  #endif
  #if defined(USE_COLOR) || defined(USE_INSTANCING_COLOR)
    base *= vColor.rgb;
  #endif
  base = mix(base, uTint * (0.1 + 1.5 * dot(base, vec3(0.3, 0.5, 0.2))), uTintAmt);   // a tint keeps the light and dark of what it colours: eyes stay eyes
  float shadow = ninCloudShadow(vWorldPos);
  #ifdef USE_SHADOWMAP
    shadow *= getShadowMask();
  #endif
  float ndl = dot(N, uSunDir);
  float ramp = ninRamp(ndl, shadow);
  vec3 col = ninShade(base, N, ramp);
  float fr = 1.0 - max(dot(N, V), 0.0);
  col += uRimColor * (pow(fr, 3.0) * uRim * (0.25 + 0.75 * ramp));
  vec3 H = normalize(uSunDir + V);
  col += uSunColor * (smoothstep(0.90, 0.94, pow(max(dot(N, H), 0.0), 24.0)) * uSpec * ramp);
  col += uEmissive * (vGlow + uGlowAll);
  // frost shell
  vec3 ice = mix(vec3(0.55, 0.78, 1.0), vec3(0.95, 1.0, 1.0), smoothstep(0.3, 0.9, fr) ) * (0.75 + 0.25 * ramp);
  ice += smoothstep(0.8, 0.86, ninNoise(vObjPos.xy * 9.0 + vObjPos.z * 4.0)) * 0.35;
  col = mix(col, ice, uFrost * 0.82);
  col = mix(col, uFlashColor, uFlash);
  #ifdef DISSOLVE
    col = mix(col, uDissolveColor * 2.2, smoothstep(uDissolve + 0.09, uDissolve, dn) * step(0.001, uDissolve));
  #endif
  col = ninFog(col, vWorldPos, cameraPosition);
  gl_FragColor = vec4(col, uOpacity);
}`;

/**
 * Create a toon material.
 * opts: color, map (uv), triplanar (number scale, uses map), vertexColors, rim, rimColor, spec, emissive,
 *       outline (number → creates .outlineMaterial), sway {amp,freq,start}, dissolve (bool), transparent, side, alphaCut
 */
export function createToonMaterial(atm, opts = {}) {
  const defines = {};
  if (opts.map && opts.triplanar) defines.TRIPLANAR = 1; else if (opts.map) defines.USE_UVMAP = 1;
  if (opts.alphaCut) defines.ALPHA_CUT = 1;
  if (opts.dissolve) defines.DISSOLVE = 1;
  if (opts.sway) defines.SWAY = 1;
  const uniforms = Object.assign({}, THREE.UniformsUtils.clone(THREE.UniformsLib.lights), atm.uniforms, {
    uColor: { value: new THREE.Color(opts.color ?? 0xffffff) }, uMap: { value: opts.map || null }, uTriScale: { value: opts.triplanar || 1 },
    uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000) }, uGlowAll: { value: opts.glowAll ?? 0 },
    uRimColor: { value: new THREE.Color(opts.rimColor ?? 0xfff2dd) }, uRim: { value: opts.rim ?? 0.35 }, uSpec: { value: opts.spec ?? 0 },
    uFlashColor: { value: new THREE.Color(0xffffff) }, uFlash: { value: 0 }, uFrost: { value: 0 },
    uTint: { value: new THREE.Color(0xffffff) }, uTintAmt: { value: 0 },
    uDissolve: { value: 0 }, uDissolveColor: { value: new THREE.Color(opts.dissolveColor ?? 0xffc070) },
    uOpacity: { value: opts.opacity ?? 1 }, uOutline: { value: opts.outline || 0 }, uOutlineColor: { value: new THREE.Color(opts.outlineColor ?? 0x2a2233) },
    uSway: { value: new THREE.Vector4(opts.sway?.amp ?? 0, opts.sway?.freq ?? 1.5, opts.sway?.start ?? 0, 0) }, uTime2: atm.uniforms.uTime,
  });
  const mat = new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: VERT, fragmentShader: FRAG, lights: true,
    vertexColors: !!opts.vertexColors, side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, depthWrite: opts.depthWrite ?? true,
  });
  if (opts.outline) {
    mat.outlineMaterial = new THREE.ShaderMaterial({ uniforms, defines: { ...defines, OUTLINE: 1 }, vertexShader: VERT, fragmentShader: FRAG, lights: true, side: THREE.BackSide });
  }
  return mat;
}
export const toon = createToonMaterial;

/** add an inverted-hull outline child sharing geometry (and skeleton when skinned) */
export function addOutline(mesh) {
  const om = mesh.material.outlineMaterial; if (!om) return null;
  let o;
  if (mesh.isSkinnedMesh) { o = new THREE.SkinnedMesh(mesh.geometry, om); o.bind(mesh.skeleton, mesh.bindMatrix); }
  else if (mesh.isInstancedMesh) { o = new THREE.InstancedMesh(mesh.geometry, om, mesh.count); o.instanceMatrix = mesh.instanceMatrix; }
  else o = new THREE.Mesh(mesh.geometry, om);
  o.frustumCulled = mesh.frustumCulled; o.castShadow = false; o.receiveShadow = false; o.name = 'outline';
  mesh.add(o); mesh.outline = o; return o;
}
