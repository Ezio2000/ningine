// ningine/render/toon — cel-shaded surface material (skinning / instancing / shadows / outline / dissolve / frost)
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN } from './env.js';

/** what goes from the corners to the pixels (as little as each kind of surface can do with) */
const VARY = /* glsl */ `varying vec4 vAir; varying vec3 vObjPos;
#ifndef OUTLINE
  varying vec3 vNormalW; varying vec3 vEye; varying float vGlow; varying vec3 vSun; varying float vShade;
  #ifdef USE_UVMAP
    varying vec2 vUv2;
  #endif
  #ifdef TRIPLANAR
    varying vec3 vObjN;
  #endif
  #ifdef INK
    varying vec4 vInk;
  #endif
  #ifdef JELLY
    varying float vJelly;
  #endif
#endif`;

const VERT = /* glsl */ `
#include <common>
#include <color_pars_vertex>
#include <skinning_pars_vertex>
${GLSL_ENV}
${GLSL_SUN}
attribute float aGlow;
#ifdef INK
  attribute vec4 aInk;   // what is painted on: its colour, and how far inside the stroke this point lies (below nothing: outside)
#endif
#ifdef JELLY
  attribute float aJelly;
#endif
#ifdef ROOTED
  uniform sampler2D uMarks; uniform vec4 uMarksAt;
#endif
#ifdef OUTLINE
  attribute vec3 aHull;   // the normal, averaged over every face that meets at this point: a hull pushed out along it has no gaps at hard edges
#endif
uniform float uOutline, uPx;
uniform vec4 uSway; // amp, freq, heightStart, _
uniform bool receiveShadow;
${VARY}
void main(){
  #include <color_vertex>
  #include <beginnormal_vertex>
  #ifdef OUTLINE
    objectNormal = aHull;
  #endif
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <defaultnormal_vertex>
  #include <begin_vertex>
  vObjPos = position;
  #include <skinning_vertex>
  #if defined(ROOTED) && defined(USE_INSTANCING)   // what grows out of the ground shares its fate: it goes when that burns, and lies flat under water or ice (world/marks)
    if (uMarksAt.z > 0.0) { vec4 mk = textureLod(uMarks, (instanceMatrix[3].xz - uMarksAt.xy) * uMarksAt.zw, 0.0); transformed *= (1.0 - smoothstep(0.2, 0.45, mk.b)) * (1.0 - 0.75 * smoothstep(0.3, 0.55, mk.r)) * (1.0 - 0.9 * smoothstep(0.2, 0.4, mk.g)); }
  #endif
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
  wp = modelMatrix * wp;
  #ifdef SWAY
    float sw = max(position.y - uSway.z, 0.0) * uSway.x;
    float ph = wp.x * 0.35 + wp.z * 0.27;
    wp.x += sin(uTime * uSway.y + ph) * sw; wp.z += cos(uTime * uSway.y * 0.8 + ph * 1.3) * sw * 0.7;
  #endif
  vec3 nw = normalize(inverseTransformDirection(transformedNormal, viewMatrix));
  vec4 vp = viewMatrix * wp;
  #ifdef OUTLINE   // an ink line: as wide as it was modelled up close, never thinner than a pen stroke from afar
    vp = viewMatrix * vec4(wp.xyz - nw * max(uOutline * length(modelMatrix[1].xyz), uPx * -vp.z * 0.62), 1.0);   // (three turns the normals of a back-faced material round: outward is minus)
  #else
    vNormalW = nw; vEye = cameraPosition - wp.xyz; vGlow = aGlow; vSun = ninSunPos(wp.xyz, nw);
    vShade = ninCloudShadow(wp.xyz) * (receiveShadow ? 1.0 : ninStill(vSun));   // the clouds' shadows are broad; and what moves takes the shade of the world it moves through point by point
    #ifdef USE_UVMAP
      vUv2 = uv;
    #endif
    #ifdef TRIPLANAR
      vObjN = normal;
    #endif
    #ifdef INK
      vInk = aInk;
    #endif
    #ifdef JELLY
      vJelly = aJelly;
    #endif
  #endif
  vAir = ninAir(wp.xyz, cameraPosition);
  gl_Position = projectionMatrix * vp;
}`;

const FRAG = /* glsl */ `
#include <common>
#include <color_pars_fragment>
${GLSL_ENV}
${GLSL_SUN}
uniform vec3 uColor, uEmissive, uRimColor, uFlashColor, uOutlineColor, uDissolveColor, uTint;
uniform float uRim, uSpec, uOutlineMix, uFlash, uDissolve, uFrost, uOpacity, uGlowAll, uTriScale, uTintAmt, uTintKeep, uWet, uSoot;
uniform sampler2D uMap; uniform bool receiveShadow;
${VARY}
void main(){
  #ifdef DISSOLVE
    float dn = 1.0;
    if (uDissolve > 0.0) { dn = ninNoise(vObjPos.xy * 7.0 + vObjPos.z * 5.0) * 0.7 + ninNoise(vObjPos.zy * 17.0) * 0.3; if (dn < uDissolve) discard; }
  #endif
  #ifdef OUTLINE
    vec3 line = uOutlineColor;
    #ifdef USE_COLOR   // drawn in a deep shade of the thing's own colour rather than in black
      line = mix(line, vColor.rgb * vColor.rgb * 0.42 + uOutlineColor * 0.12, uOutlineMix);
    #endif
    gl_FragColor = vec4(mix(line, vAir.rgb, vAir.a), 1.0);
  #else
  vec3 N = normalize(vNormalW);
  #if defined(DOUBLE_SIDED) && !defined(SOFT)
    if (!gl_FrontFacing) N = -N;
  #endif
  vec3 V = normalize(vEye);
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
  #ifdef INK
    base = mix(base, vInk.rgb, smoothstep(-0.7, 0.7, vInk.a / max(fwidth(vInk.a), 1e-5)));
  #endif
  if (uTintAmt > 0.0) { float lum = dot(base, vec3(0.35, 0.5, 0.15)); base = mix(base, mix(uTint, uTint * (0.16 + 1.35 * lum), uTintKeep), uTintAmt); }   // (dyed: what was light and dark in it stays so)
  if (uSoot > 0.0) base = mix(base, vec3(0.13, 0.10, 0.11), uSoot * smoothstep(0.30, 0.62, ninNoise(vObjPos.xy * 6.0 + vObjPos.z * 5.0) * 0.6 + ninNoise(vObjPos.zy * 13.0) * 0.4 + uSoot * 0.35 - 0.1));
  base *= 1.0 - uWet * vec3(0.34, 0.28, 0.20);
  float shadow = receiveShadow ? vShade * ninSun(vSun) : vShade;
  float ramp = ninRamp(dot(N, uSunDir), shadow);
  vec3 col = ninShade(base, N, ramp);
  float fr = 1.0 - max(dot(N, V), 0.0);
  col += uRimColor * (fr * fr * fr * uRim * (0.25 + 0.75 * ramp));
  float gloss = max(uSpec + uWet * 0.55, -vGlow); if (gloss > 0.0) { vec3 H = normalize(uSunDir + V); col += uSunColor * (smoothstep(0.90, 0.94, pow(max(dot(N, H), 0.0), 24.0)) * gloss * (0.25 + 0.75 * ramp)); }   // (a glow below nothing is a shine: an eye, brass, glaze)
  #ifdef JELLY   // light gets into it: bright along its edge, and shining through where the sun stands behind it
    if (vJelly > 0.0) { float e = smoothstep(0.30, 0.95, fr); vec3 gel = base * (0.72 + 0.40 * ramp) + base * base * 0.35; gel = mix(gel, mix(base, vec3(1.0), 0.62), e * 0.85) + base * (0.30 * max(-dot(N, uSunDir), 0.0) + 0.22 * smoothstep(0.2, -0.8, N.y)); vec3 Hj = normalize(uSunDir + V); gel += vec3(0.9) * smoothstep(0.955, 0.985, max(dot(N, Hj), 0.0)); col = mix(col, gel, vJelly); }
  #endif
  col += uEmissive * (max(vGlow, 0.0) + uGlowAll);
  if (uFrost > 0.0) {   // a shell of rime
    vec3 ice = mix(vec3(0.55, 0.78, 1.0), vec3(0.95, 1.0, 1.0), smoothstep(0.3, 0.9, fr) ) * (0.75 + 0.25 * ramp);
    ice += smoothstep(0.8, 0.86, ninNoise(vObjPos.xy * 9.0 + vObjPos.z * 4.0)) * 0.35;
    col = mix(col, ice, uFrost * 0.82);
  }
  col = mix(col, uFlashColor, uFlash);
  #ifdef DISSOLVE
    if (uDissolve > 0.0) col = mix(col, uDissolveColor * 2.2, smoothstep(uDissolve + 0.09, uDissolve, dn));
  #endif
  gl_FragColor = vec4(mix(col, vAir.rgb, vAir.a), uOpacity);
  #endif
}`;

/**
 * Create a toon material.
 * opts: color, map (uv), triplanar (number scale, uses map), vertexColors, rim, rimColor, spec, emissive,
 *       outline (number → creates .outlineMaterial), sway {amp,freq,start}, dissolve (bool), transparent, side, alphaCut,
 *       soft (its normals are those of the mass it belongs to, whichever face of a leaf is seen), ink (it has markings painted on: mesh/sdf, `mark`), tintKeep (0..1: how much of its light
 *       and dark a tint leaves it), jelly (parts of it are something light gets into: mesh/sdf), outlineMix (0..1: how far its outline is a deep shade of its own colours), rooted (copies of it
 *       grow out of the ground, and share its fate: world/marks). While it is drawn: uWet, uSoot, uFrost 0..1 — soaked, charred, rimed over
 */
export function createToonMaterial(atm, opts = {}) {
  const defines = {};
  if (opts.map && opts.triplanar) defines.TRIPLANAR = 1; else if (opts.map) defines.USE_UVMAP = 1;
  if (opts.alphaCut) defines.ALPHA_CUT = 1;
  if (opts.dissolve) defines.DISSOLVE = 1;
  if (opts.sway) defines.SWAY = 1;
  if (opts.soft) defines.SOFT = 1;
  if (opts.ink) defines.INK = 1;
  if (opts.jelly) defines.JELLY = 1;
  if (opts.rooted) defines.ROOTED = 1;
  const uniforms = Object.assign({}, atm.uniforms, {
    uColor: { value: new THREE.Color(opts.color ?? 0xffffff) }, uMap: { value: opts.map || null }, uTriScale: { value: opts.triplanar || 1 },
    uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000) }, uGlowAll: { value: opts.glowAll ?? 0 },
    uRimColor: { value: new THREE.Color(opts.rimColor ?? 0xfff2dd) }, uRim: { value: opts.rim ?? 0.35 }, uSpec: { value: opts.spec ?? 0 },
    uFlashColor: { value: new THREE.Color(0xffffff) }, uFlash: { value: 0 }, uFrost: { value: 0 },
    uTint: { value: new THREE.Color(0xffffff) }, uTintAmt: { value: 0 }, uTintKeep: { value: opts.tintKeep ?? 0 }, uWet: { value: 0 }, uSoot: { value: 0 },
    uDissolve: { value: 0 }, uDissolveColor: { value: new THREE.Color(opts.dissolveColor ?? 0xffc070) },
    uOpacity: { value: opts.opacity ?? 1 }, uOutline: { value: opts.outline || 0 }, uOutlineColor: { value: new THREE.Color(opts.outlineColor ?? 0x2a2233) }, uOutlineMix: { value: opts.outlineMix ?? 0 },
    uSway: { value: new THREE.Vector4(opts.sway?.amp ?? 0, opts.sway?.freq ?? 1.5, opts.sway?.start ?? 0, 0) },
  });
  const mat = new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: VERT, fragmentShader: FRAG,
    vertexColors: !!opts.vertexColors, side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, depthWrite: opts.depthWrite ?? true,
  });
  if (opts.outline) {   // (its ink knows nothing of textures: every outline that moves alike is one shader)
    const ink = { OUTLINE: 1 }; for (const k of ['DISSOLVE', 'SWAY']) if (defines[k]) ink[k] = 1;
    mat.outlineMaterial = new THREE.ShaderMaterial({ uniforms, defines: ink, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, vertexColors: !!opts.outlineMix });
  }
  return mat;
}
export const toon = createToonMaterial;

/** the direction each vertex of a hull is pushed in: its normal, averaged over all the vertices that share its place (a faceted model has several). Shared with the normals where there are none to average */
export function hullNormals(geo) {
  if (geo.attributes.aHull) return geo; const p = geo.attributes.position, n = geo.attributes.normal; if (geo.userData.smooth) { geo.setAttribute('aHull', n); return geo; }
  const at = new Map(), ids = new Int32Array(p.count), q = (v) => Math.round(v * 2e3) + 65536; let split = false;
  for (let i = 0; i < p.count; i++) { const k = q(p.getX(i)) + 131072 * (q(p.getY(i)) + 131072 * q(p.getZ(i))), j = at.get(k); if (j === undefined) { at.set(k, i); ids[i] = i; } else { ids[i] = j; if (!split && n.getX(i) * n.getX(j) + n.getY(i) * n.getY(j) + n.getZ(i) * n.getZ(j) < 0.98) split = true; } }
  if (!split) { geo.setAttribute('aHull', n); return geo; }
  const s = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const j = ids[i] * 3; s[j] += n.getX(i); s[j + 1] += n.getY(i); s[j + 2] += n.getZ(i); }
  const out = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const j = ids[i] * 3, l = Math.hypot(s[j], s[j + 1], s[j + 2]), v = l > 1e-4 ? [s[j] / l, s[j + 1] / l, s[j + 2] / l] : [n.getX(i), n.getY(i), n.getZ(i)]; out.set(v, i * 3); }
  geo.setAttribute('aHull', new THREE.BufferAttribute(out, 3)); return geo;
}

/** add an inverted-hull outline child sharing geometry (and skeleton when skinned) */
export function addOutline(mesh) {
  const om = mesh.material.outlineMaterial; if (!om) return null; hullNormals(mesh.geometry);
  let o;
  if (mesh.isSkinnedMesh) { o = new THREE.SkinnedMesh(mesh.geometry, om); o.bind(mesh.skeleton, mesh.bindMatrix); o.boundingSphere = mesh.boundingSphere; }
  else if (mesh.isInstancedMesh) { o = new THREE.InstancedMesh(mesh.geometry, om, mesh.count); o.instanceMatrix = mesh.instanceMatrix; }
  else o = new THREE.Mesh(mesh.geometry, om);
  o.frustumCulled = mesh.frustumCulled; o.castShadow = false; o.receiveShadow = false; o.name = 'outline';
  mesh.add(o); mesh.outline = o; return o;
}
