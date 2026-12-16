// ningine/render/sky — sky dome with banded anime clouds + drifting cloud-sea layers
import * as THREE from 'three';
import { GLSL_ENV } from './env.js';

export function buildSky(atm, { zenith = 0x3d7fd8, horizon = 0xbfe3ff, cloud = 0xffffff, cloudShade = 0xb9c8ee, cover = 0.5, radius = 800 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, atm.uniforms, { uZenith: { value: new THREE.Color(zenith) }, uHorizon: { value: new THREE.Color(horizon) }, uCloud: { value: new THREE.Color(cloud) }, uCloudShade: { value: new THREE.Color(cloudShade) }, uCover: { value: cover } }),
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
${GLSL_ENV}
uniform vec3 uZenith, uHorizon, uCloud, uCloudShade; uniform float uCover; varying vec3 vDir;
void main(){
  vec3 d = normalize(vDir); float up = max(d.y, 0.0);
  vec3 col = mix(uHorizon, uZenith, pow(up, 0.55));
  col = mix(col, uFogColor, smoothstep(0.08, -0.12, d.y));
  float sd = max(dot(d, uSunDir), 0.0);
  col += uSunColor * (pow(sd, 6.0) * 0.18 + pow(sd, 90.0) * 0.5 + smoothstep(0.9993, 0.9996, sd) * 1.2);
  if (d.y > 0.01) {
    vec2 uv = d.xz / (d.y + 0.22) * 0.11 + uWind.xy * uTime * 0.0018;
    float n = texture2D(uCloudTex, uv).r * 0.62 + texture2D(uCloudTex, uv * 2.6 + 0.3).g * 0.28 + texture2D(uCloudTex, uv * 6.1).b * 0.1;
    vec2 uvs = uv + normalize(uSunDir.xz + 0.0001) * 0.012;
    float ns = texture2D(uCloudTex, uvs).r * 0.62 + texture2D(uCloudTex, uvs * 2.6 + 0.3).g * 0.28;
    float th = 1.0 - uCover * 0.62;
    float c = smoothstep(th, th + 0.05, n) * smoothstep(0.01, 0.2, d.y);
    float lit = smoothstep(-0.02, 0.05, n - ns);
    vec3 cc = mix(uCloudShade, uCloud, lit * 0.8 + 0.2 * smoothstep(th + 0.05, th + 0.2, n));
    col = mix(col, cc, c * 0.95);
  }
  gl_FragColor = vec4(col, 1.0);
}`,
    side: THREE.BackSide, depthWrite: false, depthTest: true,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 14), mat); m.frustumCulled = false; m.renderOrder = 100; m.matrixAutoUpdate = false; return m; // drawn after everything solid, so only the pixels nothing covers are shaded
}

/** a big horizontal sheet of stylised cloud (used below sky islands / around peaks) */
export function buildCloudLayer(atm, { y = -30, size = 900, color = 0xffffff, shade = 0xaebbe8, scale = 0.004, speed = 0.004, cover = 0.55, opacity = 0.95, seedOff = 0 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, atm.uniforms, { uCol: { value: new THREE.Color(color) }, uShade: { value: new THREE.Color(shade) }, uP: { value: new THREE.Vector4(scale, speed, cover, opacity) }, uOff: { value: seedOff } }),
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
${GLSL_ENV}
uniform vec3 uCol, uShade; uniform vec4 uP; uniform float uOff; varying vec3 vW;
void main(){
  vec2 uv = vW.xz * uP.x + uWind.xy * uTime * uP.y + uOff;
  vec2 wq = vec2(texture2D(uCloudTex, uv * 0.6 + 0.3).g, texture2D(uCloudTex, uv * 0.6 + 0.71).r) - 0.5;   // domain warp → billows
  uv += wq * 0.18;
  float n = texture2D(uCloudTex, uv).r * 0.58 + texture2D(uCloudTex, uv * 2.3 + 0.17).g * 0.3 + texture2D(uCloudTex, uv * 5.7).b * 0.12;
  vec2 uvs = uv + normalize(uSunDir.xz + 0.0001) * 0.03;
  float ns = texture2D(uCloudTex, uvs).r * 0.58 + texture2D(uCloudTex, uvs * 2.3 + 0.17).g * 0.3 + texture2D(uCloudTex, uvs * 5.7).b * 0.12;
  float th = 1.0 - uP.z * 0.62; float a = smoothstep(th, th + 0.06, n);
  float body = smoothstep(0.36, 0.6, n);                                               // crests vs troughs of the sheet
  float lit = smoothstep(-0.028, 0.03, n - ns);                                         // sun-facing flanks
  float tone = clamp(lit * 0.62 + body * 0.5, 0.0, 1.0); tone = smoothstep(0.22, 0.62, tone) * 0.8 + tone * 0.2;   // cel bands
  vec3 col = mix(uShade, uCol, tone) * mix(vec3(1.0), uSunColor, 0.4);
  col = mix(uShade * 0.8, col, 0.35 + 0.65 * body);
  col = ninFog(col, vW, cameraPosition);
  float edge = smoothstep(0.5, 0.35, length(vW.xz - cameraPosition.xz) / ${'(' + (size).toFixed(1) + ')'});
  gl_FragColor = vec4(col, a * uP.w * edge);
}`,
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.renderOrder = 1; m.frustumCulled = false; m.updateMatrix(); m.matrixAutoUpdate = false; return m;
}
