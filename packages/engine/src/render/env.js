// ningine/render/env — shared atmosphere uniforms + GLSL library used by every ningine material
import * as THREE from 'three';
import { SunShadow } from './shadow.js';

/** Shared uniforms: one object referenced by all materials, updated once per frame. */
export class Atmosphere {
  constructor({ shadowSize = 1024 } = {}) {
    this.uniforms = {
      uTime: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.5, 0.8, 0.3).normalize() },
      uSunColor: { value: new THREE.Color(1.0, 0.96, 0.88) },
      uSkyColor: { value: new THREE.Color(0.62, 0.74, 0.95) },     // hemisphere up
      uGroundColor: { value: new THREE.Color(0.55, 0.5, 0.45) },   // hemisphere down
      uShadowColor: { value: new THREE.Color(0.42, 0.44, 0.72) },  // cel shadow tint
      uFogColor: { value: new THREE.Color(0.75, 0.85, 0.95) },
      uFogColor2: { value: new THREE.Color(0.95, 0.9, 0.8) },      // sun-side fog
      uFogParams: { value: new THREE.Vector4(60, 260, -6, 0.04) }, // near, far, heightBase, heightFalloff
      uWind: { value: new THREE.Vector4(1, 0, 0.6, 1) },           // dir.xz, strength, gust
      uFront: { value: new THREE.Vector4(1, 0, 0, 0) },            // a gust that goes over the country as a line: which way (xz), how far it has got that way, how hard it is (0: there is none)
      uCloudTex: { value: null },
      uCloudParams: { value: new THREE.Vector4(0.012, 0.35, 0.02, 0.0) }, // scale, strength, speed, _
      uThumps: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] },   // what has come down hard on the ground of late: x, z, when, how hard (0: nothing)
      uActorN: { value: 0 },
      uActors: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, // xyz + radius: grass benders
      uSunMap: { value: null }, uStillMap: { value: null }, uSunMat: { value: new THREE.Matrix4() }, uSunP: { value: new THREE.Vector4(1 / 1024, 0.06, 0.0005, 1) }, // the shadow maps (render/shadow): all of it, and only what stands still; world → map; texel, offset along the normal, bias, strength
      uGround: { value: null }, uGroundAt: { value: new THREE.Vector4(0, 0, 0, 0) },   // the height of the ground on stage (world/terrain: GroundMap) and where it lies: x0, z0, 1/width, 1/depth (all 0: there is none)
      uPaint: { value: null }, uPaint2: { value: null }, uPaintAt: { value: new THREE.Vector4(0, 0, 0, 0) },   // what has come over the ground since (world/paint), and where that map lies (all 0: there is none)
      uZenith: { value: new THREE.Color(0x3d7fd8) }, uHorizon: { value: new THREE.Color(0xbfe3ff) }, uCloud: { value: new THREE.Color(0xffffff) }, uCloudShade: { value: new THREE.Color(0xb9c8ee) }, uBank: { value: null }, uSkyP: { value: new THREE.Vector4(0.5, 0, 5, 0.6) },   // the sky (render/sky): its paints; a painted bank of cloud that stands along the horizon; how much of the sky is veiled, how much of the bank shows, how often it goes round, how high it stands
      uLens: { value: new THREE.Vector2(0, 0) },                   // whoever comes right up to the lens thins out (render/toon: body): gone when it is this near, whole again this far off (0, 0: nobody does)
      uPx: { value: 0 },                                           // how big one screen pixel is at unit distance (0: ink lines keep their modelled width)
    };
    this.shadow = new SunShadow(this.uniforms, shadowSize);
  }
  /** hang this atmosphere's sun over an engine: its shadows are drawn before each frame */
  attach(eng) { eng.sun = this.shadow; }
  /** something has come down hard at (x, z), k hard (about 0.3 a footfall of something heavy … 2 a blast): a ring goes out from there over the ground, and whatever is soft and stands on it — grass, and all that sways (render/toon) — is shaken as it passes. The last four are remembered */
  thump(x, z, k = 1) { const T = this.uniforms.uThumps.value, i = (this._thump = ((this._thump || 0) + 1) % T.length); T[i].set(x, z, this.uniforms.uTime.value, k); }
  /** what bends the grass this frame: up to eight [x, y, z, radius] (none: it stands) */
  bend(list) { const A = this.uniforms.uActors.value, n = Math.min(list ? list.length : 0, A.length); for (let i = 0; i < n; i++) A[i].set(list[i][0], list[i][1], list[i][2], list[i][3]); this.uniforms.uActorN.value = n; for (let i = n; i < A.length; i++) A[i].set(0, -999, 0, 0); }
  /** copy a palette (plain object) onto uniforms */
  apply(p) {
    const u = this.uniforms;
    if (p.sunDir) u.uSunDir.value.set(...p.sunDir).normalize();
    for (const [k, n] of [['sun', 'uSunColor'], ['sky', 'uSkyColor'], ['ground', 'uGroundColor'], ['shadow', 'uShadowColor'], ['fog', 'uFogColor'], ['fog2', 'uFogColor2']]) if (p[k] !== undefined) u[n].value.set(p[k]);
    if (p.fogParams) u.uFogParams.value.set(...p.fogParams);
    if (p.wind) u.uWind.value.set(...p.wind);
    if (p.cloud) u.uCloudParams.value.set(...p.cloud);
  }
  /** once a frame: the clock, the ground the camera looks at (focus) and how it looks at it (camera, viewH: the view's height in pixels) */
  update(time, focus, camera, viewH) {
    const u = this.uniforms; u.uTime.value = time; this.shadow.groundY = Math.round(focus.y / 4) * 4;
    if (camera) u.uPx.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / viewH;
  }
}

/** GLSL shared by all ningine shaders (declared uniforms mirror Atmosphere.uniforms). */
export const GLSL_ENV = /* glsl */ `
uniform float uTime;
uniform vec4 uThumps[4];
// how far what stands at p (xz) is pushed, just now, by what has come down on the ground of late: outward as the ring reaches it, back as it passes
vec2 ninThump(vec2 p) {
  vec2 o = vec2(0.0);
  for (int i = 0; i < 4; i++) { vec4 T = uThumps[i]; float age = uTime - T.z; if (T.w <= 0.0 || age < 0.0 || age > 1.8) continue; vec2 d = p - T.xy; float l = length(d), reach = 3.0 + T.w * 5.0, front = age * 11.0; if (l > reach) continue; o += (d / max(l, 0.3)) * (sin((front - l) * 2.4) * T.w * exp(-age * 3.0) * (1.0 - l / reach) * smoothstep(front + 0.8, front - 0.8, l)); }
  return o;
}
uniform vec3 uSunDir, uSunColor, uSkyColor, uGroundColor, uShadowColor, uFogColor, uFogColor2;
uniform vec4 uFogParams, uWind, uCloudParams, uFront;
uniform sampler2D uCloudTex;
float ninHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ninNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(ninHash(i), ninHash(i+vec2(1,0)), f.x), mix(ninHash(i+vec2(0,1)), ninHash(i+vec2(1,1)), f.x), f.y); }
float ninCloudShadow(vec3 wp){   // (one read: its coarse and its finer octaves drift together)
  vec4 c = texture2D(uCloudTex, wp.xz * uCloudParams.x + uWind.xy * (uTime * uCloudParams.z));
  return 1.0 - uCloudParams.y * smoothstep(0.5, 0.72, c.r * 0.65 + c.g * 0.35);
}
// the air between the eye and a point: its colour, and how much of it there is. It changes slowly, so a mesh works it out at its corners and a pixel only mixes it in
vec4 ninAir(vec3 wp, vec3 camPos){
  vec3 d = wp - camPos; float dist = length(d), hf = exp(-max(wp.y - uFogParams.z, 0.0) * uFogParams.w), s = max(dot(d.xz, uSunDir.xz) / (dist * length(uSunDir.xz)), 0.0);
  float f = smoothstep(uFogParams.x, uFogParams.y, dist) * (0.35 + 0.65 * hf) + (1.0 - exp(-dist * 0.0012)) * hf * 0.5;
  return vec4(mix(uFogColor, uFogColor2, s * s * s * 0.7), clamp(f, 0.0, 1.0));
}
vec3 ninFog(vec3 col, vec3 wp, vec3 camPos){ vec4 a = ninAir(wp, camPos); return mix(col, a.rgb, a.a); }
/* broad patches of warmer and of cooler ground, by the world's own noise (n: uCloudTex.r at xz * 0.045): turf and the blades that stand in it take the same */
vec3 ninDrift(float n){ return mix(vec3(0.86, 0.92, 1.00), vec3(1.14, 1.09, 0.96), smoothstep(0.26, 0.74, n)); }
// two-band cel ramp with soft terminator
float ninRamp(float ndl, float shadow){
  float l = min(ndl * 0.5 + 0.5, 1.0);
  float lit = smoothstep(0.46, 0.54, l) * shadow;
  float mid = smoothstep(0.12, 0.2, l) * 0.35;
  return max(lit, mid * (0.4 + 0.6 * shadow));
}
// lit and shaded are two paints of the same thing; where one turns into the other (a terminator, the rim of a cast shadow) the light runs warm into the shade
vec3 ninShade(vec3 base, vec3 N, float ramp){
  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 shadowCol = base * uShadowColor * (0.75 + 0.5 * hemi);
  vec3 litCol = base * uSunColor * (0.82 + 0.3 * hemi);
  float warm = smoothstep(0.34, 0.6, ramp) * smoothstep(1.0, 0.72, ramp);
  return mix(shadowCol, litCol, ramp) + base * base * vec3(0.30, 0.12, 0.03) * warm;
}
`;

/** GLSL for whatever lies or grows on the ground: what has come over it there (world/paint). n: the world's own noise at the place — such things have no straight edges */
export const GLSL_PAINT = /* glsl */ `
uniform sampler2D uPaint, uPaint2; uniform vec4 uPaintAt;
vec4 ninPaintOf(sampler2D t, vec2 xz, float n){
  vec2 q = (xz - uPaintAt.xy) * uPaintAt.zw; if (uPaintAt.z <= 0.0 || min(q.x, q.y) <= 0.0 || max(q.x, q.y) >= 1.0) return vec4(0.0);
  vec2 rim = min(q, 1.0 - q) / uPaintAt.zw; vec4 p = textureLod(t, q, 0.0) * smoothstep(0.1, 1.7, min(rim.x, rim.y) + (n - 0.5) * 2.4);   // (where the map ends what it says runs out raggedly, too)
  return clamp((p - (0.62 - n) * 0.42 * step(0.004, p)) * 1.35, 0.0, 1.0);
}
#define ninPaint(xz, n) ninPaintOf(uPaint, xz, n)
#define ninPaint2(xz, n) ninPaintOf(uPaint2, xz, n)
`;

/** GLSL for whoever takes the sun's shadow: 1 lit, 0 in shade. p: a point in map space (ninSunPos). Works in either shader stage */
export const GLSL_SUN = /* glsl */ `
uniform highp sampler2DShadow uSunMap, uStillMap; uniform mat4 uSunMat; uniform vec4 uSunP;
vec3 ninSunPos(vec3 wp, vec3 n){ return (uSunMat * vec4(wp + n * uSunP.y, 1.0)).xyz; }
float ninSunEdge(vec3 p){ vec2 e = min(p.xy, 1.0 - p.xy); return p.z >= 1.0 ? 0.0 : clamp(min(e.x, e.y) * 24.0, 0.0, 1.0) * uSunP.w; }   // beyond the window nothing is known: it fades to lit
float ninSun(vec3 p){
  float k = ninSunEdge(p); if (k <= 0.0) return 1.0;
  float z = p.z - uSunP.z, t = uSunP.x * 0.82, s = texture(uSunMap, vec3(p.xy - t, z)) + texture(uSunMap, vec3(p.xy + t, z));
  if (s > 0.0 && s < 2.0) s = (s + texture(uSunMap, vec3(p.x - t, p.y + t, z)) + texture(uSunMap, vec3(p.x + t, p.y - t, z))) * 0.5;   // two reads tell sunlight from shade; only where they waver is there an edge to soften
  return 1.0 - k * (1.0 - s * 0.5);
}
/** the same, in one read */
float ninSunFast(vec3 p){ float k = ninSunEdge(p); return k <= 0.0 ? 1.0 : 1.0 - k * (1.0 - texture(uSunMap, vec3(p.xy, p.z - uSunP.z))); }
/** only what stands still counts: for whatever moves, which would otherwise stand in its own shadow */
float ninStill(vec3 p){ float k = ninSunEdge(p); return k <= 0.0 ? 1.0 : 1.0 - k * (1.0 - texture(uStillMap, vec3(p.xy, p.z - uSunP.z * 2.0))); }
`;
