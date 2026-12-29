// ningine/world/fall — water that goes over an edge: a sheet that leaves the lip, bends, and comes down in strands, whiter the faster it is. It takes the light and the air of the world it falls in;
// what it throws up where it lands is for whoever has particles.
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN } from '../render/env.js';
import { sharedRipple } from '../resources/resources.js';

const VERT = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
attribute vec4 aRun;   // across it (metres), down it (metres), from side to side (0…1), from its lip to its foot (0…1)
varying vec4 vRun; varying vec3 vSun; varying float vCloud; varying vec4 vAir; varying vec3 vN;
void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); float w = sin(aRun.x * 3.1 + uTime * 5.0) * 0.03 + sin(aRun.x * 7.3 - uTime * 7.0) * 0.015; wp.xyz += normal * w * aRun.w; vRun = aRun; vN = normal; vSun = ninSunPos(wp.xyz, normal); vCloud = ninCloudShadow(wp.xyz); vAir = ninAir(wp.xyz, cameraPosition); gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FRAG = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
uniform vec3 uShallow, uDeep, uFoam; uniform vec3 uPace; uniform sampler2D uRipple; varying vec4 vRun; varying vec3 vSun; varying float vCloud; varying vec4 vAir; varying vec3 vN;
void main(){
  float t = uTime * uPace.x, down = vRun.w; vec2 a = vec2(vRun.x * 0.42, vRun.y * 0.075 - t * 0.16), b = vec2(vRun.x * 0.95 + 0.37, vRun.y * 0.13 - t * 0.31); vec4 n = texture2D(uCloudTex, a), m = texture2D(uCloudTex, b); float cell = texture2D(uRipple, vec2(vRun.x * 0.33, vRun.y * 0.09 - t * 0.22)).r;
  float strand = n.g * 0.55 + m.r * 0.45, white = smoothstep(0.52, 0.60, strand + down * 0.10) * 0.85 + smoothstep(0.10, 0.0, cell) * 0.35, foot = smoothstep(0.80, 1.0, down + (n.r - 0.5) * 0.25), lip = 1.0 - smoothstep(0.0, 0.16, down);
  float side = min(vRun.z, 1.0 - vRun.z) * uPace.y, edge = smoothstep(0.0, 0.16, side - (m.g - 0.42) * 0.42 * (0.35 + down)), gap = smoothstep(0.30, 0.38, strand + (1.0 - down) * 0.22);
  if (uPace.z > 0.5) {   // (melt: it burns down its middle and has a skin at its sides, that tears)
    float skin = smoothstep(0.42, 0.62, strand + 0.30 * (1.0 - smoothstep(0.0, 0.55, side)) - 0.10), body = smoothstep(0.02, 0.20, side - (m.g - 0.4) * 0.5); if (body < 0.5) discard;
    vec3 hot = mix(uDeep, uShallow, smoothstep(0.35, 0.75, n.b * 0.6 + m.g * 0.5)); hot = mix(hot, uFoam, smoothstep(0.66, 0.80, n.g * 0.6 + n.b * 0.5)); gl_FragColor = vec4(mix(mix(hot, vec3(0.20, 0.08, 0.08), skin * 0.88), vAir.rgb, vAir.a), 1.0); return;
  }
  float light = 0.55 + 0.45 * vCloud * ninSun(vSun); vec3 col = mix(mix(uDeep, uShallow, 0.45 + 0.4 * n.b), uFoam, clamp(white + foot * 0.8, 0.0, 1.0)); col *= mix(uShadowColor * 0.9 + 0.30, vec3(1.02), light);
  float al = edge * mix(gap, 1.0, 0.45) * mix(0.90, 0.45, lip * (1.0 - white)); if (al < 0.02) discard; gl_FragColor = vec4(mix(col, vAir.rgb, vAir.a), al);
}`;
/**
 * A fall. top: [[x, y, z], …] along the lip; out: [x, z] which way it goes over; foot(x, z) → how high whatever it lands on is; style: {shallow, deep, foam}: the water's (world/water), pace: how fast, hot: it is melt
 * → a mesh, with `userData.foot`: [[x, y, z], …] where it comes down
 */
export function buildFall(atm, { top, out, foot, style = {}, pace = 1, reach = 0.34, back = 0.30, hot = false }) {
  const rows = 14, n = top.length, pos = [], nor = [], run = [], idx = [], land = []; let wide = 0; const l = Math.hypot(out[0], out[1]) || 1, ox = out[0] / l, oz = out[1] / l; for (let i = 0; i < n; i++) {
    if (i) wide += Math.hypot(top[i][0] - top[i - 1][0], top[i][2] - top[i - 1][2]); const [x, y, z] = top[i], h = Math.max(0.05, y - foot(x + ox * 0.5, z + oz * 0.5)), far = reach * Math.sqrt(h) * 1.1 + 0.12; let px = -back, py = 0, s = 0; for (let r = 0; r <= rows; r++) { const v = r / rows, q = Math.max(0, (v - 0.10) / 0.90), a = v < 0.10 ? -back + (back + 0.02) * (v / 0.10) : 0.02 + far * Math.pow(q, 0.72), b = v < 0.10 ? 0.015 : -h * Math.pow(q, 1.55); s += Math.hypot(a - px, b - py); px = a; py = b; pos.push(x + ox * a, y + b + 0.02, z + oz * a); const k = Math.min(1, q * 1.8); nor.push(ox * k, 1 - k * 0.92, oz * k); run.push(wide, s, i / (n - 1), v); if (r === rows) land.push([x + ox * a, y + b, z + oz * a]); } }
  for (let i = 0; i < n - 1; i++) for (let r = 0; r < rows; r++) { const a = i * (rows + 1) + r, b = a + 1, c = a + rows + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aRun', new THREE.Float32BufferAttribute(run, 4)); g.setIndex(idx); g.computeBoundingSphere();
  const C = (c, d) => ({ value: new THREE.Color(c ?? d) }), m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Object.assign({}, atm.uniforms, { uShallow: C(style.shallow, 0x9ae0ee), uDeep: C(style.deep, 0x4aa6c8), uFoam: C(style.foam, 0xffffff), uPace: { value: new THREE.Vector3(pace, wide, hot ? 1 : 0) }, uRipple: { value: sharedRipple() } }), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 2; m.castShadow = false; m.userData.foot = land; m.userData.loose = true; return m;
}
