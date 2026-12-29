// ningine/world/slab — a piece of land cut clean out of the world, like a slice of cake: what shows where it was cut. A fringe of turf hangs over the edge, under it lie loam, clay and
// rock in their beds, and where a liquid reaches the edge its own section shows: how deep it stands, and the ice on it. The sides are one sheet of columns round the land; everything on
// them is worked out pixel by pixel from how far a point lies under the ground above it.
import * as THREE from 'three';
import { GLSL_ENV, GLSL_SUN } from '../render/env.js';

const VERT = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
attribute vec3 aCut; varying vec3 vP, vN, vCut, vSun; varying vec4 vAir;   // aCut: the ground above, the level of the liquid there (far below: none), how far along the edge
void main(){ vP = position; vN = normal; vCut = aCut; vSun = ninSunPos(position, normal); vAir = ninAir(position, cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const FRAG = /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
uniform vec3 uTurf, uLoam, uClay, uRock, uShallow, uDeep, uHot; uniform vec4 uBeds;   // uBeds: how far down the turf hangs, where the loam ends, where the clay ends, 0 water / 1 melt / 2 frozen over
varying vec3 vP, vN, vCut, vSun; varying vec4 vAir;
vec2 cell(vec2 p){ return vec2(ninHash(p), ninHash(p + 17.3)); }
// stones set in a wall: x how far inside the nearest one (0 at the crack), y its own number
vec2 stones(vec2 p, float round_){ vec2 i = floor(p), f = fract(p); float a = 9.0, b = 9.0; vec2 id = i; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), c = g + 0.5 + (cell(i + g) - 0.5) * round_ - f; float d = dot(c, c); if (d < a) { b = a; a = d; id = i + g; } else if (d < b) b = d; } return vec2(sqrt(b) - sqrt(a), ninHash(id + 3.7)); }
void main(){
  float u = vCut.z, y = vP.y, under = vCut.x - y, n1 = ninNoise(vec2(u * 0.55, 3.0)), n2 = ninNoise(vec2(u * 0.23, 9.0)), n3 = ninNoise(vec2(u * 2.6, y * 2.6)), light = 1.0; vec3 base;
  float px = max(fwidth(under), 0.004);
  if (under < 0.0) {   // the liquid's own section
    float d = vCut.y - y; vec3 c = mix(uShallow, uDeep, smoothstep(0.0, 1.7, d + (n3 - 0.5) * 0.25)); float net = abs(ninNoise(vec2(u * 1.6 + uTime * 0.12, y * 2.2 - uTime * 0.05)) - 0.5);
    c += uShallow * 0.35 * smoothstep(0.05, 0.0, net) * smoothstep(1.6, 0.1, d); if (uBeds.w > 0.5 && uBeds.w < 1.5) c = mix(uDeep, uHot, smoothstep(0.9, 0.0, d) * 0.8 + 0.25 * smoothstep(0.12, 0.0, net)) * (0.94 + 0.06 * sin(uTime * 1.7 + u * 2.0));
    if (uBeds.w > 1.5) { float t = 0.34 + n1 * 0.16; if (d < t) { vec2 s = stones(vec2(u * 1.1, y * 1.6 + n1), 0.9); c = mix(vec3(0.72, 0.88, 0.96), vec3(0.95, 0.99, 1.0), smoothstep(t, 0.0, d)) - vec3(0.16, 0.09, 0.05) * smoothstep(0.05, 0.0, s.x); } else c *= 0.86; }
    c = mix(c, vec3(1.0), smoothstep(0.075, 0.035, d) * (uBeds.w > 0.5 && uBeds.w < 1.5 ? 0.25 : 0.7)); float lit = ninSun(vSun) * smoothstep(-0.1, 0.35, dot(vN, uSunDir)); c *= mix(uShadowColor * 1.1 + 0.18, vec3(1.0), uBeds.w > 0.5 && uBeds.w < 1.5 ? 1.0 : 0.35 + 0.65 * lit);
    gl_FragColor = vec4(mix(c, vAir.rgb, vAir.a), 1.0); return;
  }
  float teeth = abs(fract(u * 1.35 + n1 * 1.7) - 0.5) * 2.0, hang = uBeds.x * (0.45 + 0.75 * teeth * teeth + 0.5 * n2), b1 = uBeds.y * (0.72 + 0.6 * n1), b2 = uBeds.z * (0.8 + 0.42 * n2);
  if (under < hang) { base = uTurf * (0.80 + 0.34 * smoothstep(hang, 0.0, under) + 0.10 * (ninHash(floor(vec2(u * 9.0, 0.0))) - 0.5)); light = 1.0; }
  else if (under < b2) {
    bool loam = under < b1; base = loam ? uLoam : uClay; float grain = ninNoise(vec2(u * 0.9 + n1 * 2.0, under * 5.5)); base *= 0.90 + 0.20 * grain;
    vec2 q = vec2(u * 1.25, under * 1.7), i = floor(q), r = cell(i + 5.0); vec2 c = fract(q) - 0.5 - (r - 0.5) * 0.45; c.y *= 0.8; float s = 0.12 + 0.17 * ninHash(i + 9.1), e = length(c * vec2(1.0, 1.25)) - s;   // pebbles bedded in it: lit above, in their own shade below
    if (ninHash(i + 2.2) > (loam ? 0.70 : 0.52) && e < 0.0) { base = mix(uRock * 1.08, uClay * 1.12, r.x * 0.6) * (1.0 + 0.24 * clamp(-c.y / s, -1.0, 1.0)); base *= mix(0.42, 1.0, smoothstep(0.0, 0.035, -e)); } else base *= 1.0 - 0.30 * smoothstep(0.07, 0.0, e) * step(loam ? 0.70 : 0.52, ninHash(i + 2.2)) * step(0.0, c.y);
    if (loam) { float root = abs(ninNoise(vec2(u * 2.2 + under * 0.8, under * 0.7)) - 0.5); base = mix(base, uClay * 1.25, smoothstep(0.018, 0.006, root) * smoothstep(b1, b1 * 0.35, under) * 0.75); }
    float seam = abs(under - b1); base *= 1.0 - 0.34 * smoothstep(px * 2.0 + 0.02, px, seam); light = mix(0.58, 1.0, smoothstep(0.0, 0.30, under - hang));   // (in the shade of what hangs over it)
  } else {
    vec2 s = stones(vec2(u * 0.46 + n1 * 0.25, under * 0.62 + n2 * 0.4), 0.85); float in_ = s.x, up = ninNoise(vec2(u * 0.9, under * 1.3)); base = uRock * (0.80 + 0.34 * s.y) * (0.92 + 0.18 * up); base *= mix(0.36, 1.0, smoothstep(0.015, 0.075, in_)); base += uRock * 0.22 * smoothstep(0.17, 0.09, in_) * smoothstep(0.06, 0.10, in_);
    base *= 1.0 - 0.34 * smoothstep(px * 2.0 + 0.03, px, abs(under - b2)); light = mix(0.66, 1.0, smoothstep(0.0, 0.35, under - b2));
  }
  float deep = smoothstep(uBeds.z * 0.9, uBeds.z * 2.4, under); float ramp = smoothstep(0.42, 0.62, min(dot(vN, uSunDir) * 0.55 + 0.5, 1.0)) * ninCloudShadow(vP) * ninSun(vSun); ramp = max(ramp, 0.22);
  vec3 col = ninShade(base * light, vN, ramp); col = mix(col, uShadowColor * base * 0.9, deep * 0.5);
  gl_FragColor = vec4(mix(col, vAir.rgb, clamp(vAir.a + deep * 0.12, 0.0, 1.0)), 1.0);
}`;

/**
 * The sides of a slab w by d round the origin. heightFn(x, z): its ground; levelFn(x, z): the level of the liquid there, below −1e8 for none (kind: 'water' | 'lava', frozen).
 * depth: how thick it is; colors: {turf, loam, clay, rock, shallow, deep, hot}; beds: [turf hangs, loam ends, clay ends] metres down; noise: a Noise, for its ragged foot
 */
export function buildSlab(atm, { w, d, heightFn, levelFn = null, kind = 'water', frozen = false, depth = 5, res = 0.25, colors = {}, beds = [0.34, 1.1, 2.3], noise = null }) {
  const pos = [], nor = [], cut = [], idx = [], ROWS = 9, hw = w / 2, hd = d / 2, SIDES = [[-hw, hd, 1, 0, w, 0, 1], [hw, hd, 0, -1, d, 1, 0], [hw, -hd, -1, 0, w, 0, -1], [-hw, -hd, 0, 1, d, -1, 0]]; let along = 0;
  for (const [x0, z0, dx, dz, len, nx, nz] of SIDES) {
    const n = Math.round(len / res), first = pos.length / 3;
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * len, x = x0 + dx * t, z = z0 + dz * t, h = heightFn(x, z), lv = levelFn ? levelFn(x, z) : -1e9, wet = lv > h, top = wet ? lv : h, u = along + t, rag = noise ? noise.n2(u * 0.16, 4) * 0.9 + noise.n2(u * 0.55, 8) * 0.4 : 0, foot = -depth * (1 + rag * 0.22), corner = Math.min(t, len - t);
      for (let k = 0; k <= ROWS; k++) { const v = k / ROWS, y = top + (foot - top) * v, q = Math.max(0, (v - 0.52) / 0.48), jut = noise ? noise.n3(u * 0.35, y * 0.5, 2) * 0.28 * Math.min(1, v * 3) * Math.min(1, corner) : 0, inn = q * q * (2.2 + rag * 0.8) + jut, cx = Math.min(hw, inn), pull = q * q * 1.6 * Math.max(0, 1 - corner / 3); const px = x - nx * cx + dx * (t < len / 2 ? pull : -pull), pz = z - nz * cx + dz * (t < len / 2 ? pull : -pull); pos.push(px, y, pz); const ny = -q * 0.8, nl = Math.hypot(1, ny); nor.push(nx / nl, ny / nl, nz / nl); cut.push(h, wet ? lv : -999, u); }
    }
    for (let i = 0; i < n; i++) for (let k = 0; k < ROWS; k++) { const a = first + i * (ROWS + 1) + k, b = a + ROWS + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); } along += len;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aCut', new THREE.Float32BufferAttribute(cut, 3)); g.setIndex(idx); g.computeBoundingSphere();
  const C = (v, def) => ({ value: new THREE.Color(v ?? def) }), mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, atm.uniforms, { uTurf: C(colors.turf, 0x6cae4c), uLoam: C(colors.loam, 0x6a4a3a), uClay: C(colors.clay, 0xa07850), uRock: C(colors.rock, 0x8a8698), uShallow: C(colors.shallow, 0x5fd8d0), uDeep: C(colors.deep, 0x2a7fc0), uHot: C(colors.hot, 0xffc040), uBeds: { value: new THREE.Vector4(beds[0], beds[1], beds[2], kind === 'lava' ? 1 : frozen ? 2 : 0) } }), vertexShader: VERT, fragmentShader: FRAG });
  const m = new THREE.Mesh(g, mat); m.name = 'slab'; m.receiveShadow = true; m.castShadow = false; m.matrixAutoUpdate = false; m.renderOrder = 51; return m;
}
