// ningine/render/env — shared atmosphere uniforms + GLSL library used by every ningine material
import * as THREE from 'three';

/** Shared uniforms: one object referenced by all materials, updated once per frame. */
export class Atmosphere {
  constructor() {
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
      uCloudTex: { value: null },
      uCloudParams: { value: new THREE.Vector4(0.012, 0.35, 0.02, 0.0) }, // scale, strength, speed, _
      uActorN: { value: 0 },
      uActors: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, // xyz + radius: grass benders
    };
    this.sunLight = new THREE.DirectionalLight(0xffffff, 1);
    this.sunLight.castShadow = true;
    const s = this.sunLight.shadow; s.mapSize.set(1024, 1024); s.bias = -0.0015; s.normalBias = 0.06;
    this.shadowRadius = 34; this._tgt = new THREE.Vector3();
  }
  attach(scene) { scene.add(this.sunLight, this.sunLight.target); }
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
  update(time, focus) {
    const u = this.uniforms; u.uTime.value = time;
    // keep the shadow frustum centred on the camera focus, snapped to texels to avoid shimmer
    const L = this.sunLight, R = this.shadowRadius, cam = L.shadow.camera;
    if (cam.right !== R) { cam.left = -R; cam.right = R; cam.top = R; cam.bottom = -R; cam.near = 1; cam.far = 220; cam.updateProjectionMatrix(); }
    const snap = (2 * R) / L.shadow.mapSize.x * 4;
    this._tgt.set(Math.round(focus.x / snap) * snap, Math.round(focus.y / snap) * snap, Math.round(focus.z / snap) * snap);
    L.target.position.copy(this._tgt); L.position.copy(this._tgt).addScaledVector(u.uSunDir.value, 110);
    L.target.updateMatrixWorld(); L.updateMatrixWorld();
  }
}

// three's stock filter reads the shadow map 17 times per pixel; under a hard toon ramp a rotated 5-tap kernel looks the same
THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
  /shadow = \(\s*texture2DCompare\( shadowMap, shadowCoord\.xy \+ vec2\( dx0, dy0 \)[\s\S]*?\* \( 1\.0 \/ 17\.0 \);/,
  `shadow = ( texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z ) * 2.0 +
    texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx0 * 0.8, dy2 * 0.5 ), shadowCoord.z ) +
    texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx3 * 0.5, dy0 * 0.8 ), shadowCoord.z ) +
    texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx1 * 0.8, dy3 * 0.5 ), shadowCoord.z ) +
    texture2DCompare( shadowMap, shadowCoord.xy + vec2( dx2 * 0.5, dy1 * 0.8 ), shadowCoord.z ) ) * ( 1.0 / 6.0 );`);

/** GLSL shared by all ningine shaders (declared uniforms mirror Atmosphere.uniforms). */
export const GLSL_ENV = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir, uSunColor, uSkyColor, uGroundColor, uShadowColor, uFogColor, uFogColor2;
uniform vec4 uFogParams, uWind, uCloudParams;
uniform sampler2D uCloudTex;
float ninHash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ninNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(ninHash(i), ninHash(i+vec2(1,0)), f.x), mix(ninHash(i+vec2(0,1)), ninHash(i+vec2(1,1)), f.x), f.y); }
float ninCloudShadow(vec3 wp){
  vec2 uv = wp.xz * uCloudParams.x + uWind.xy * (uTime * uCloudParams.z);
  float c = texture2D(uCloudTex, uv).r * 0.65 + texture2D(uCloudTex, uv * 2.7 + 0.31).g * 0.35;
  return 1.0 - uCloudParams.y * smoothstep(0.5, 0.72, c);
}
vec3 ninFog(vec3 col, vec3 wp, vec3 camPos){
  vec3 d = wp - camPos; float dist = length(d);
  float f = smoothstep(uFogParams.x, uFogParams.y, dist);
  float hf = exp(-max(wp.y - uFogParams.z, 0.0) * uFogParams.w);
  f = clamp(f * (0.35 + 0.65 * hf) + (1.0 - exp(-dist * 0.0012)) * hf * 0.5, 0.0, 1.0);
  float sunAmt = pow(max(dot(normalize(d), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 3.0);
  return mix(col, mix(uFogColor, uFogColor2, sunAmt * 0.7), f);
}
// two-band cel ramp with soft terminator
float ninRamp(float ndl, float shadow){
  float l = min(ndl * 0.5 + 0.5, 1.0);
  float lit = smoothstep(0.46, 0.54, l) * shadow;
  float mid = smoothstep(0.12, 0.2, l) * 0.35;
  return max(lit, mid * (0.4 + 0.6 * shadow));
}
vec3 ninShade(vec3 base, vec3 N, float ramp){
  vec3 hemi = mix(uGroundColor, uSkyColor, N.y * 0.5 + 0.5);
  vec3 shadowCol = base * uShadowColor * (0.75 + 0.5 * hemi);
  vec3 litCol = base * uSunColor * (0.82 + 0.3 * hemi);
  return mix(shadowCol, litCol, ramp);
}
`;
