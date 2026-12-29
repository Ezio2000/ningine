// ningine/render/sky — sky dome with banded anime clouds, and a sea of cumulus to look down on
import * as THREE from 'three';
import { RNG } from '../core/math.js';
import { GLSL_ENV, GLSL_SUN } from './env.js';
import { resources } from '../resources/resources.js';

/**
 * The sky in a direction (after GLSL_ENV): for the dome, and for whatever mirrors it. blur: how far down its pictures' levels it reads (a ripple has no use for crisp clouds).
 * Along the horizon stands a bank of cloud, painted once in greys (a sheet: how light it is above, where there is any below) and tinted here, near and once more further off; overhead only thin veils.
 */
export const GLSL_SKY = /* glsl */ `
uniform vec3 uZenith, uHorizon, uCloud, uCloudShade; uniform vec4 uSkyP; uniform sampler2D uBank;
vec2 ninBank(float turn, float v, float blur){ if (v <= 0.0 || v >= 1.0) return vec2(0.0); float y = v * 0.5; return vec2(textureLod(uBank, vec2(turn, clamp(y + 0.5, 0.502, 0.998)), blur).r, textureLod(uBank, vec2(turn, clamp(y, 0.002, 0.498)), blur).r); }
vec3 ninSky(vec3 d, float blur){
  float up = max(d.y, 0.0), flat_ = length(d.xz), sd = max(dot(d, uSunDir), 0.0), turn = atan(d.x, d.z) * 0.1591549, rise = atan(d.y, max(flat_, 0.001)); vec3 glow = uSunColor * (pow(sd, 6.0) * 0.16 + pow(sd, 60.0) * 0.30);
  vec3 col = mix(uHorizon, uZenith, 1.0 - exp(-up * 2.6)); col = mix(col, uFogColor, smoothstep(0.10, -0.08, d.y)) + glow;
  if (d.y > 0.01) {   // veils overhead, drawn out along the wind
    vec2 uv = d.xz / (d.y + 0.30) * vec2(0.055, 0.10) + uWind.xy * uTime * 0.0009; vec4 a = texture2D(uCloudTex, uv, blur), b = texture2D(uCloudTex, uv * 3.1 + 0.3, blur); float n = a.r * 0.66 + b.g * 0.26 + b.b * 0.08, th = 0.80 - uSkyP.x * 0.42;
    col = mix(col, mix(uCloudShade, uCloud, 0.75 + 0.25 * b.g), smoothstep(th, th + 0.26, n) * smoothstep(0.12, 0.5, d.y) * 0.62);
  }
  if (uSkyP.y > 0.0) {
    vec2 far_ = ninBank(turn * (uSkyP.z * 2.0) + 0.31 + uTime * 0.00012, (rise + 0.01) / (uSkyP.w * 0.42), blur), near_ = ninBank(turn * uSkyP.z + uTime * 0.0003, (rise + 0.02) / uSkyP.w, blur);
    col = mix(col, mix(mix(uCloudShade, uCloud, far_.x), uHorizon, 0.45), far_.y * 0.8 * uSkyP.y);
    float haze = smoothstep(0.16, 0.0, rise / uSkyP.w); vec3 c = mix(uCloudShade, uCloud, smoothstep(0.05, 0.92, near_.x)); c = mix(c + glow * near_.x * 0.7, mix(uHorizon, uFogColor, 0.4), haze * 0.75); col = mix(col, c, near_.y * uSkyP.y);
  }
  return col;
}
`;
/** o: {zenith, horizon, cloud, cloudShade: its paints, cover: how much of it is veiled, bank: a painted cloud sheet (see GLSL_SKY; none: a clear horizon), turns, high: how often that goes round, how high it stands (radians)} */
export function buildSky(atm, { zenith = 0x3d7fd8, horizon = 0xbfe3ff, cloud = 0xffffff, cloudShade = 0xb9c8ee, cover = 0.5, bank = null, turns = 5, high = 0.6, radius = 800 } = {}) {
  const U = atm.uniforms; U.uZenith.value.set(zenith); U.uHorizon.value.set(horizon); U.uCloud.value.set(cloud); U.uCloudShade.value.set(cloudShade); U.uBank.value = bank; U.uSkyP.value.set(cover, bank ? 1 : 0, turns, high);
  const mat = new THREE.ShaderMaterial({
    uniforms: atm.uniforms, vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
${GLSL_ENV}
${GLSL_SKY}
varying vec3 vDir;
void main(){ vec3 d = normalize(vDir); float sd = max(dot(d, uSunDir), 0.0); gl_FragColor = vec4(ninSky(d, 0.0) + uSunColor * smoothstep(0.9993, 0.9996, sd), 1.0); }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 24, 14), mat); m.frustumCulled = false; m.renderOrder = 100; m.matrixAutoUpdate = false; return m; // drawn after everything solid, so only the pixels nothing covers are shaded
}

/**
 * A tile of cumulus from above, heaped puff upon puff → a repeating texture: R how high it stands, G how much of the sun reaches it (its own heaps in the way), B how open the sky above it is.
 * What a cloud looks like is settled here, once for a sun; a pixel of cloud only looks it up.
 */
const PUFFS = [[14, 0.12, 0.20, 0.6, 0], [130, 0.045, 0.08, 0.9, 0.55], [800, 0.018, 0.034, 1, 0.6], [2200, 0.008, 0.013, 1, 0.66]]; // a generation: how many, their size (of a tile), how round, how deep they sit in the one before
function cloudTile(sun, n = 512) {
  const m = n - 1, H = new Float32Array(n * n), rng = new RNG(23);
  for (const [count, a, b, round, sink] of PUFFS) for (let i = 0; i < count; i++) {
    const r = rng.range(a, b) * n, cx = rng.next() * n, cy = rng.next() * n, base = sink ? H[(cy | 0) * n + (cx | 0)] - r * sink * round : -rng.next() * r * 0.35;
    for (let y = Math.ceil(cy - r); y <= cy + r; y++) { const q = r * r - (y - cy) * (y - cy); if (q <= 0) continue; const w = Math.sqrt(q), row = (y & m) * n; for (let x = Math.ceil(cx - w); x <= cx + w; x++) { const h = base + Math.sqrt(Math.max(q - (x - cx) * (x - cx), 0)) * round, k = row + (x & m); if (h > H[k]) H[k] = h; } }
  }
  // the sky over a point is open as far as the point stands above what lies around it (a wide mean, taken once along each axis)
  const W = 14, mean = new Float32Array(n * n), tmp = new Float32Array(n * n), blur = (src, dst, step, line) => { for (let j = 0; j < n; j++) { let s = 0; const o = j * line; for (let i = -W; i <= W; i++) s += src[o + (i & m) * step]; for (let i = 0; i < n; i++) { dst[o + i * step] = s / (2 * W + 1); s += src[o + ((i + W + 1) & m) * step] - src[o + ((i - W) & m) * step]; } } };
  blur(H, tmp, 1, n); blur(tmp, mean, n, 1);
  let top = 0; for (let i = 0; i < H.length; i++) if (H[i] > top) top = H[i];
  const flat = Math.hypot(sun.x, sun.z) || 1e-3, ux = sun.x / flat, uz = sun.z / flat, rise = sun.y / flat, STEPS = [2, 4, 7, 11, 17, 26, 40].map((d) => [Math.round(ux * d), Math.round(uz * d), d * rise, 1 / (1 + d * 0.35)]), D = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = y * n + x, h = H[k], dx = (H[y * n + ((x + 1) & m)] - H[y * n + ((x - 1) & m)]) / 2, dz = (H[((y + 1) & m) * n + x] - H[((y - 1) & m) * n + x]) / 2; let lit = Math.max((sun.y - dx * sun.x - dz * sun.z) / Math.sqrt(1 + dx * dx + dz * dz), 0);
    let open = 1; for (const [ox, oz, up, soft] of STEPS) { const over = 1 - (H[((y + oz) & m) * n + ((x + ox) & m)] - h - up) * soft; if (over < open) open = over; } if (open < 0) open = 0;
    D[k * 4] = (255 * h) / top; D[k * 4 + 1] = 255 * Math.min(lit * open, 1); D[k * 4 + 2] = 255 * Math.min(Math.max(0.5 + (h - mean[k]) / 34, 0), 1); D[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(D, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/**
 * A sea of cumulus (below sky islands, around peaks): heaps drifting over a closed deck of cloud `deep` below them, in one opaque sheet. The heaps lie on the sheet; the deck is found further along the same line of
 * sight, in the shade of the heaps where they stand before the sun. It is drawn after everything solid and before the sky, so only what shows is shaded; whatever falls into it is gone.
 */
export function buildCloudSea(atm, { y = -20, deep = 14, size = 900, color = 0xffffff, shade = 0xaebbe8, cover = 0.5, tile = [118, 150], drift = [0.6, 0.25] } = {}) {
  const sun = atm.uniforms.uSunDir.value, mat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, atm.uniforms, { uTile: { value: resources.get(`tex:cumulus${sun.toArray().map((v) => v.toFixed(3))}`, () => cloudTile(sun)) }, uCol: { value: new THREE.Color(color) }, uShade: { value: new THREE.Color(shade) }, uSea: { value: new THREE.Vector4(1 / tile[0], 1 / tile[1], drift[0], drift[1]) }, uSet: { value: new THREE.Vector4(deep, 1 - cover, size * 0.36, size * 0.5) } }),
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
${GLSL_ENV}
${GLSL_SUN}
uniform sampler2D uTile; uniform vec3 uCol, uShade; uniform vec4 uSea, uSet; varying vec3 vW;
// t: height, sun, open sky. Crowns the sun strikes, the bodies under them, and the folds between, where the sky's own blue lies
vec3 billow(vec3 t, float sun){
  float lit = smoothstep(0.14, 0.46, t.g * sun) * 0.6 + smoothstep(0.56, 0.86, t.g * sun) * 0.4, body = smoothstep(0.26, 0.60, t.b);
  return mix(uShade * mix(vec3(0.80, 0.86, 0.97), vec3(1.08), body), uCol * mix(vec3(1.0), uSunColor, 0.55), lit * (0.84 + 0.16 * body));
}
void main(){
  vec3 ray = vW - cameraPosition; vec2 wind = uWind.xy * uTime; float far = length(ray.xz);
  vec3 deck = cameraPosition + ray * ((cameraPosition.y - vW.y + uSet.x) / max(cameraPosition.y - vW.y, 0.01));
  vec2 dx = dFdx(vW.xz), dy = dFdy(vW.xz); float lod = 0.5 * log2(max(dot(dx, dx), dot(dy, dy))) + 9.0;
  float herd = (textureLod(uCloudTex, vW.xz * 0.0034 + wind * 0.0006, 0.0).r - 0.5) * 1.5;   // heaps gather and part over distances no tile could hold
  vec2 at = vW.xz * uSea.x + wind * uSea.x * uSea.z; vec4 t = textureLod(uTile, at, lod + log2(uSea.x)); float a = smoothstep(uSet.y, uSet.y + 0.035, t.r + herd);
  vec3 col = vec3(0.0);
  if (a < 1.0) {
    float shade = smoothstep(uSet.y - 0.10, uSet.y + 0.12, textureLod(uTile, (deck.xz + uSunDir.xz * (uSet.x / uSunDir.y)) * uSea.x + wind * uSea.x * uSea.z, 2.5).r + herd);
    vec4 d = textureLod(uTile, deck.xz * uSea.y + wind * uSea.y * uSea.w + 0.37, lod + log2(uSea.y)); deck.y += d.r * 5.0;
    col = mix(uShade * 0.96, billow(d.rgb, 1.0 - 0.8 * max(shade, 1.0 - ninSunFast(ninSunPos(deck, vec3(0.0))))), 0.62); col = ninFog(col, deck, cameraPosition);   // (the deck lies in the haze of all the air above it)
  }
  if (a > 0.0) col = mix(col, ninFog(billow(t.rgb, 1.0 - 0.8 * (1.0 - ninSunFast(ninSunPos(vW + vec3(0.0, t.r * 5.0, 0.0), vec3(0.0))))), vW, cameraPosition), a);
  gl_FragColor = vec4(mix(col, uFogColor, smoothstep(uSet.z, uSet.w, far)), 1.0);
}`,
  });
  const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.renderOrder = 99; m.frustumCulled = false; m.updateMatrix(); m.matrixAutoUpdate = false; return m;
}
