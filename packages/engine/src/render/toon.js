// ningine/render/toon — cel-shaded surface material (skinning / instancing / shadows / outline / dissolve / frost), and for whatever is modelled with care (resources/model): what each part of it
// is like (gloss, metal, jelly, wool), which of it wears the colours of an element, and eyes (render/eyes)
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN, GLSL_PAINT } from './env.js';

/** what goes from the corners to the pixels (as little as each kind of surface can do with) */
const VARY = /* glsl */ `varying vec4 vAir; varying vec3 vObjPos;
#ifdef BODY
  varying float vNear;
#endif
#ifdef USE_UVMAP
  varying vec2 vUv2;
#endif
#ifndef OUTLINE
  varying vec3 vNormalW; varying vec3 vEye; varying float vGlow; varying vec3 vSun; varying float vShade;
  #ifdef TRIPLANAR
    varying vec3 vObjN;
  #endif
  #ifdef SURFACED
    varying vec4 vSurf;
  #endif
#endif`;

const VERT = /* glsl */ `
#include <common>
#include <color_pars_vertex>
#include <skinning_pars_vertex>
${GLSL_ENV}
${GLSL_SUN}
#ifdef ROOTED
${GLSL_PAINT}
#endif
attribute float aGlow;
#if defined(SURFACED) || defined(OUTLINE) && defined(MASKED)
  attribute vec4 aSurf;   // gloss, metal, jelly, wool
#endif
#ifdef OUTLINE
  attribute vec3 aHull;   // the normal, averaged over every face that meets at this point: a hull pushed out along it has no gaps at hard edges
#endif
uniform float uOutline, uPx; uniform vec4 uBody; uniform vec2 uLens;
uniform vec4 uSway; // amp, freq, heightStart, _
#ifdef JELLY
  uniform vec4 uJelly;   // how far its top hangs to one side (x, z, in metres), where its foot is, one over how tall it is
#endif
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
  #ifdef USE_UVMAP
    vUv2 = uv;
  #endif
  #include <skinning_vertex>
  #ifdef ROOTED   // what grows on the ground goes with what comes over it there (world/paint): burnt off, or bent under rime
    #ifdef USE_INSTANCING
      vec4 root = modelMatrix * vec4(instanceMatrix[3].xyz, 1.0);
    #else
      vec4 root = modelMatrix[3];
    #endif
    vec4 cov = ninPaint(root.xz, 0.5); transformed *= vec3(1.0, 1.0 - 0.35 * cov.y, 1.0) * (1.0 - 0.97 * smoothstep(0.15, 0.6, cov.z));
  #endif
  vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    mat4 at = modelMatrix * instanceMatrix;
  #else
    mat4 at = modelMatrix;
  #endif
  wp = at * wp;
  #ifdef JELLY   // it is soft: the higher up, the later it follows
    { float hj = clamp((wp.y - uJelly.z) * uJelly.w, 0.0, 1.35); wp.xz += uJelly.xy * hj * hj; }
  #endif
  #ifdef BODY   // how far it is from being in the way of whoever looks: the same for all of it, so that it goes as one and shows nothing of its inside
    vNear = uLens.y > 0.0 ? (distance((at * vec4(uBody.xyz, 1.0)).xyz, cameraPosition) - uBody.w * length(at[1].xyz) - uLens.x) / (uLens.y - uLens.x) : 1.0;
  #endif
  #ifdef SWAY
    float sw = max(position.y - uSway.z, 0.0) * uSway.x;
    float ph = wp.x * 0.35 + wp.z * 0.27;
    wp.x += sin(uTime * uSway.y + ph) * sw; wp.z += cos(uTime * uSway.y * 0.8 + ph * 1.3) * sw * 0.7;
    wp.xz += ninThump(at[3].xz) * min(max(position.y - uSway.z * 0.4, 0.0) * 0.22, 0.6);   // (and it is shaken by what comes down on the ground near it: all of it at once, from its root)
  #endif
  vec3 nw = normalize(inverseTransformDirection(transformedNormal, viewMatrix));
  vec4 vp = viewMatrix * wp;
  #ifdef OUTLINE   // an ink line: as wide as it was modelled up close, never thinner than a pen stroke from afar
    float line = max(uOutline * length(modelMatrix[1].xyz), uPx * -vp.z * 0.62);
    #ifdef MASKED   // (down has next to none)
      line *= 1.0 - 0.8 * smoothstep(0.8, 1.0, aSurf.w);
    #endif
    vp = viewMatrix * vec4(wp.xyz - nw * line, 1.0);   // (three turns the normals of a back-faced material round: outward is minus)
  #else
    vNormalW = nw; vEye = cameraPosition - wp.xyz; vGlow = aGlow; vSun = ninSunPos(wp.xyz, nw);
    vShade = ninCloudShadow(wp.xyz) * (receiveShadow ? 1.0 : ninStill(vSun));   // the clouds' shadows are broad; and what moves takes the shade of the world it moves through point by point
    #ifdef TRIPLANAR
      vObjN = normal;
    #endif
    #ifdef SURFACED
      vSurf = aSurf;
    #endif
  #endif
  vAir = ninAir(wp.xyz, cameraPosition);
  gl_Position = projectionMatrix * vp;
}`;

/** what the parts of a body are made of, as light finds it. All of it works on a base colour that is lit and shaded already */
const GLSL_SURF = /* glsl */ `
/* s: gloss, metal, jelly, wool. N, V, L: outward, to the eye, to the sun; lit: 0 in shade … 1 */
vec3 ninSurface(vec3 col, vec3 base, vec4 s, vec3 N, vec3 V, float lit){
  float nv = max(dot(N, V), 0.0), fr = 1.0 - nv, nl = dot(N, uSunDir); vec3 H = normalize(uSunDir + V), R = reflect(-V, N); float nh = max(dot(N, H), 0.0);
  if (s.w > 0.0) {   // wool and fur: light sinks in and comes out again all round, so the edge between light and shade is wide, and the outline is pale with it
    float w = smoothstep(-0.55, 0.75, nl + (ninNoise(vObjPos.xy * 21.0 + vObjPos.z * 17.0) - 0.5) * 0.35) * (0.35 + 0.65 * lit); vec3 soft = mix(ninShade(base, N, w), base * vec3(0.84, 0.80, 0.88), 0.45 * (1.0 - w));
    col = mix(col, soft, s.w * 0.65) + (base * 0.42 + 0.05) * uSunColor * fr * fr * fr * s.w * (0.30 + 0.30 * lit);
  }
  if (s.z > 0.0) {   // jelly: deep in its middle, bright where it is thin; what light enters on one side gathers on the other
    vec3 deep = base * mix(vec3(0.72, 0.78, 0.92), vec3(1.0), lit) * 0.92, thin = mix(base, vec3(1.0), 0.62) * mix(uSkyColor, vec3(1.0), 0.6); float far = smoothstep(0.15, 0.95, dot(N, normalize(vec3(-uSunDir.x, -uSunDir.y * 0.8, -uSunDir.z))));
    vec3 j = mix(deep, thin, pow(fr, 1.7) * 0.85) + base * uSunColor * (far * 0.42 * (0.4 + 0.6 * fr)) + thin * smoothstep(0.35, 0.95, N.y) * 0.12;
    j += vec3(0.95) * smoothstep(0.86, 0.99, nh) * lit * 0.34 + vec3(0.8) * smoothstep(0.82, 0.97, dot(N, normalize(V + vec3(-0.35, 0.75, 0.0)))) * 0.14; col = mix(col, j, s.z);
  }
  if (s.y > 0.0) {   // metal: it has no light and shade of its own, only bands of what is round it: ground, haze, sky
    float t = R.y * 0.5 + 0.5 + (ninNoise(vObjPos.xz * 9.0 + vObjPos.y * 7.0) - 0.5) * 0.05; vec3 dark = base * base * vec3(0.55, 0.42, 0.46), pale = mix(base, vec3(1.0, 0.98, 0.90), 0.72);
    vec3 g = mix(dark, base * 0.86, smoothstep(0.22, 0.40, t)); g = mix(g, base * 1.12, smoothstep(0.48, 0.54, t)); g = mix(g, pale, smoothstep(0.66, 0.70, t) * (1.0 - smoothstep(0.80, 0.86, t))); g = mix(g, base * 1.05, smoothstep(0.86, 0.95, t) * 0.6);
    g *= mix(uShadowColor * 1.15 + 0.1, vec3(1.04), 0.45 + 0.55 * lit); g += vec3(1.0, 0.97, 0.86) * smoothstep(0.93, 0.96, nh) * lit * 0.8; col = mix(col, g, s.y);
  }
  if (s.x > 0.0) {   // gloss: a hard small sun and a soft window of sky
    col += uSkyColor * (smoothstep(0.35, 0.95, R.y) * (0.06 + 0.30 * fr * fr) * s.x * (0.4 + 0.6 * lit)); col = mix(col, vec3(1.0, 0.99, 0.96), smoothstep(0.84, 0.985, nh) * lit * s.x * 0.36);   // (a soft sheen: nothing here is hard enough to mirror the sun)
  }
  return col;
}`;

const FRAG = (eyes) => /* glsl */ `
#include <common>
#include <color_pars_fragment>
${GLSL_ENV}
${GLSL_SUN}
uniform vec3 uColor, uEmissive, uRimColor, uFlashColor, uOutlineColor, uDissolveColor, uTint;
uniform float uRim, uSpec, uFlash, uDissolve, uFrost, uOpacity, uGlowAll, uTriScale, uTintAmt, uInk;
uniform sampler2D uMap, uMask; uniform bool receiveShadow;
uniform vec3 uTone[3]; uniform vec4 uEye, uSoak, uMouth;   // uMouth: how far open, how its corners go (-1 … 1), how sad the eyes are (render/eyes)
//   // uSoak: how wet it is, how charred, how grown over, how pale with fright (0…1 each)
${VARY}
vec3 ninTone(float t){ return t < 0.5 ? mix(uTone[0], uTone[1], t * 2.0) : mix(uTone[1], uTone[2], t * 2.0 - 1.0); }
#if defined(SURFACED) && !defined(OUTLINE)
${GLSL_SURF}
#endif
#if defined(EYES) && !defined(OUTLINE)
${eyes}
#endif
float ninSieve(vec2 p){ vec2 a = mod(floor(p), 2.0), b = mod(floor(p * 0.5), 2.0); return fract(b.x * 0.5 + b.y * 0.75) * 0.25 + fract(a.x * 0.5 + a.y * 0.75) + 0.03125; }   // (one pixel in sixteen after another)
void main(){
  #ifdef BODY
    if (vNear < ninSieve(gl_FragCoord.xy)) discard;
  #endif
  #ifdef DISSOLVE
    float dn = 1.0;
    if (uDissolve > 0.0) { dn = ninNoise(vObjPos.xy * 7.0 + vObjPos.z * 5.0) * 0.7 + ninNoise(vObjPos.zy * 17.0) * 0.3; if (dn < uDissolve) discard; }
  #endif
  #ifdef OUTLINE
    vec3 ink = uOutlineColor;
    #ifdef USE_UVMAP   // drawn with a darker paint of what it goes round, not with black
      vec3 of = texture2D(uMap, vUv2, 3.0).rgb;
      #ifdef MASKED
        vec4 el = texture2D(uMask, vUv2, 3.0); of = mix(of, ninTone(el.g), el.r);
      #endif
      ink = mix(ink, mix(of * of, of, 0.55) * vec3(0.66, 0.52, 0.58) + ink * 0.08, uInk);   // (a soft line: the colour of what it goes round, a little deeper)
    #endif
    gl_FragColor = vec4(mix(ink, vAir.rgb, vAir.a), 1.0);
  #else
  vec3 N = normalize(vNormalW);
  #if defined(DOUBLE_SIDED) && !defined(SOFT)
    if (!gl_FrontFacing) N = -N;
  #endif
  vec3 V = normalize(vEye);
  vec3 base = uColor; float glow = vGlow + uGlowAll; vec4 surf = vec4(0.0), over = vec4(0.0);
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
  #ifdef MASKED   // the parts of it that are an element's: how much, which tone, how bright
    vec4 el = texture2D(uMask, vUv2); base = mix(base, ninTone(el.g), el.r); glow += el.b;
  #endif
  #ifdef SURFACED
    surf = vSurf;
  #endif
  #ifdef EYES
    ninEyes(vObjPos, over);
  #endif
  base = mix(base, uTint, uTintAmt);
  #ifdef SURFACED
    float patchy = ninNoise(vObjPos.xz * 5.0 + vObjPos.y * 3.7);
    if (uSoak.x > 0.0) { float w = uSoak.x * smoothstep(0.75, 0.25, patchy * 0.8 + 0.1); base *= mix(vec3(1.0), vec3(0.62, 0.66, 0.76), w); surf.x = max(surf.x, w * 0.85); surf.w *= 1.0 - w * 0.7; }
    if (uSoak.y > 0.0) { float w = smoothstep(1.0 - uSoak.y, 1.25 - uSoak.y, patchy * 0.7 + 0.35); base = mix(base, vec3(0.13, 0.11, 0.12), w * 0.85); }
    if (uSoak.w > 0.0) base = mix(base, vec3(dot(base, vec3(0.3, 0.6, 0.1))) * vec3(0.98, 1.0, 1.08) + 0.06, uSoak.w);
  #endif
  float shadow = receiveShadow ? vShade * ninSun(vSun) : vShade;
  float ramp = ninRamp(dot(N, uSunDir), shadow);
  vec3 col = ninShade(base, N, ramp);
  float fr = 1.0 - max(dot(N, V), 0.0);
  #ifdef SURFACED
    { float wide = smoothstep(0.24, 0.78, dot(N, uSunDir) * 0.5 + 0.5) * (0.35 + 0.65 * shadow); ramp = mix(ramp, wide, 0.72); col = ninShade(base, N, ramp); }   // (what is modelled is soft: light turns into shade over half of it, not along a line)
    col = mix(col, base * vec3(0.92, 0.86, 0.95), 0.58 * (1.0 - ramp)); col = ninSurface(col, base, surf, N, V, ramp);   // (the shade on it keeps its own colour, and is pale: the place it stands in only tints it)
    float edge = smoothstep(0.38, 0.98, fr) * smoothstep(-0.35, 0.55, dot(N, normalize(vec3(uSunDir.x, 0.35, uSunDir.z)))); col += (uRimColor * 0.10 + base * 0.34) * (edge * edge * uRim * (0.35 + 0.65 * ramp));   // the light from behind is a soft glow down the side the sun is on
  #else
    col += uRimColor * (fr * fr * fr * uRim * (0.25 + 0.75 * ramp));
  #endif
  if (uSpec > 0.0) { vec3 H = normalize(uSunDir + V); col += uSunColor * (smoothstep(0.90, 0.94, pow(max(dot(N, H), 0.0), 24.0)) * uSpec * ramp); }
  #ifdef MASKED
    col += base * glow * 0.85;
  #else
    col += uEmissive * glow;
  #endif
  #ifdef EYES
    col = mix(col, over.rgb * mix(uShadowColor * 0.55 + 0.48, uSunColor * 1.02, 0.35 + 0.65 * ramp), over.a);   // (eyes keep most of their light in the shade: they are what is looked at)
  #endif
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

/** what an element's parts look like until somebody says which element: plain gold */
const TONES = [0x9a6a20, 0xe8b64c, 0xfff0b8];

/**
 * Create a toon material.
 * opts: color, map (uv), triplanar (number scale, uses map), vertexColors, rim, rimColor, spec, emissive,
 *       outline (number → creates .outlineMaterial), ink (0…1: how much of the outline's colour comes from what it goes round), sway {amp,freq,start}, rooted (a plant: it goes with what comes over the ground it grows on), dissolve (bool), transparent, side, alphaCut,
 *       soft (its normals are those of the mass it belongs to, whichever face of a leaf is seen),
 *       surface (its geometry says what each part of it is like: aSurf), mask (texture: how much of it is an element's, which tone, how bright), tones ([deep, middle, light]: that element's),
 *       eyes (render/eyes: compileEyes). For all of these see resources/model;
 *       body (THREE.Sphere, in its own frame: what it takes up): it moves about, and when it comes right up to the lens it thins out, all of it at once (Atmosphere: uLens)
 */
export function createToonMaterial(atm, opts = {}) {
  const defines = {};
  if (opts.map && opts.triplanar) defines.TRIPLANAR = 1; else if (opts.map) defines.USE_UVMAP = 1;
  if (opts.alphaCut) defines.ALPHA_CUT = 1;
  if (opts.dissolve) defines.DISSOLVE = 1;
  if (opts.sway) defines.SWAY = 1;
  if (opts.rooted) defines.ROOTED = 1;
  if (opts.soft) defines.SOFT = 1;
  if (opts.surface) defines.SURFACED = 1;
  if (opts.mask) defines.MASKED = 1;
  if (opts.eyes) defines.EYES = 1;
  if (opts.body) defines.BODY = 1; if (opts.jelly) defines.JELLY = 1;
  const uniforms = Object.assign({}, atm.uniforms, {
    uColor: { value: new THREE.Color(opts.color ?? 0xffffff) }, uMap: { value: opts.map || null }, uMask: { value: opts.mask || null }, uTriScale: { value: opts.triplanar || 1 },
    uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000) }, uGlowAll: { value: opts.glowAll ?? 0 },
    uRimColor: { value: new THREE.Color(opts.rimColor ?? 0xfff2dd) }, uRim: { value: opts.rim ?? 0.35 }, uSpec: { value: opts.spec ?? 0 },
    uFlashColor: { value: new THREE.Color(0xffffff) }, uFlash: { value: 0 }, uFrost: { value: 0 },
    uTint: { value: new THREE.Color(0xffffff) }, uTintAmt: { value: 0 },
    uDissolve: { value: 0 }, uDissolveColor: { value: new THREE.Color(opts.dissolveColor ?? 0xffc070) },
    uOpacity: { value: opts.opacity ?? 1 }, uOutline: { value: opts.outline || 0 }, uOutlineColor: { value: new THREE.Color(opts.outlineColor ?? 0x2a2233) }, uInk: { value: opts.ink ?? 0 },
    uJelly: { value: new THREE.Vector4(0, 0, 0, 1) }, uSway: { value: new THREE.Vector4(opts.sway?.amp ?? 0, opts.sway?.freq ?? 1.5, opts.sway?.start ?? 0, 0) },
    uTone: { value: (opts.tones || TONES).map((c) => new THREE.Color(c)) }, uBody: { value: opts.body ? new THREE.Vector4(...opts.body.center, opts.body.radius * 0.6) : new THREE.Vector4() },   // (a body fills some six tenths of the sphere that is drawn round it)
    uEye: { value: new THREE.Vector4(0, 0, 0, 0) }, uMouth: { value: new THREE.Vector4(0, 0.45, 0, 0) }, uSoak: { value: new THREE.Vector4(0, 0, 0, 0) },
  });
  const frag = FRAG(opts.eyes || ''), mat = new THREE.ShaderMaterial({
    uniforms, defines, vertexShader: VERT, fragmentShader: frag,
    vertexColors: !!opts.vertexColors, side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, depthWrite: opts.depthWrite ?? true,
  });
  if (opts.outline) {   // (its ink knows nothing of textures, unless it is to be mixed from them: every outline that moves alike is one shader)
    const ink = { OUTLINE: 1 }; for (const k of ['BODY', 'JELLY', 'DISSOLVE', 'SWAY', 'ROOTED', ...(opts.ink ? ['USE_UVMAP', 'MASKED'] : [])]) if (defines[k]) ink[k] = 1;
    mat.outlineMaterial = new THREE.ShaderMaterial({ uniforms, defines: ink, vertexShader: VERT, fragmentShader: FRAG(''), side: THREE.BackSide });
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
