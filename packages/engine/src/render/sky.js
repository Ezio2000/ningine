// ningine/render/sky — sky dome with banded anime clouds, and a sea of cumulus to look down on
import * as THREE from 'three';
import { RNG } from '../core/math.js';
import { GLSL_ENV, GLSL_SUN } from './env.js';
import { resources } from '../resources/resources.js';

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
  float openness = smoothstep(0.22, 0.79, t.b);
  float lit = (0.68 * t.g * sun + 0.32 * openness) * (0.70 + 0.30 * t.r);
  float body = smoothstep(0.15, 0.80, lit);
  vec3 shadow = mix(uShade * vec3(0.77, 0.85, 0.98), mix(uShade, uCol, 0.49), openness * 0.60 + t.r * 0.4);
  vec3 crown = uCol * mix(vec3(1.0), uSunColor, 0.30);
  return mix(shadow, crown, body) + vec3(0.084, 0.057, 0.04) * smoothstep(0.72, 0.92, lit);
}
void main(){
  vec3 ray = vW - cameraPosition; vec2 wind = uWind.xy * uTime; float far = length(ray.xz);
  vec3 deck = cameraPosition + ray * ((cameraPosition.y - vW.y + uSet.x) / max(cameraPosition.y - vW.y, 0.01));
  vec2 dx = dFdx(vW.xz), dy = dFdy(vW.xz); float lod = 0.5 * log2(max(dot(dx, dx), dot(dy, dy))) + 9.0;
  float herd = (textureLod(uCloudTex, vW.xz * 0.0034 + wind * 0.0006, 0.0).r - 0.5) * 1.5;   // heaps gather and part over distances no tile could hold
  // Fray the silhouettes with the smaller drifting lobes; keep the deck at a different depth for parallax.
  vec2 at = (vW.xz + wind * uSea.z) * uSea.x;
  vec3 curl = textureLod(uCloudTex, at * 3.7, 1.0).rgb - 0.5;
  vec2 edge = curl.rg * 0.041 + curl.b * 0.013;
  vec4 t = textureLod(uTile, at + edge, lod + log2(uSea.x));
  t.g = clamp(t.g + dot(curl.gb, vec2(0.34, 0.44)), 0.0, 1.0);
  float a = smoothstep(uSet.y - 0.08, uSet.y + 0.045, t.r + herd + curl.b * 0.11);
  vec3 col = vec3(0.0);
  if (a < 1.0) {
    float shade = smoothstep(uSet.y - 0.10, uSet.y + 0.12, textureLod(uTile, (deck.xz + uSunDir.xz * (uSet.x / uSunDir.y)) * uSea.x + wind * uSea.x * uSea.z, 2.5).r + herd);
    vec4 d = textureLod(uTile, deck.xz * uSea.y + wind * uSea.y * uSea.w + 0.37 - edge, lod + log2(uSea.y)); deck.y += d.r * 5.0;
    col = mix(uShade * vec3(0.65, 0.82, 1.0), billow(d.rgb, 1.0 - 0.8 * max(shade, 1.0 - ninSunFast(ninSunPos(deck, vec3(0.0))))), 0.74); col = ninFog(col, deck, cameraPosition);   // (the deck lies in the haze of all the air above it)
  }
  if (a > 0.0) col = mix(col, ninFog(billow(t.rgb, 1.0 - 0.8 * (1.0 - ninSunFast(ninSunPos(vW + vec3(0.0, t.r * 5.0, 0.0), vec3(0.0))))), vW, cameraPosition), a);
  gl_FragColor = vec4(mix(col, uFogColor, smoothstep(uSet.z, uSet.w, far)), 1.0);
}`,
  });
  const g = new THREE.PlaneGeometry(size, size, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat); m.position.y = y; m.renderOrder = 99; m.frustumCulled = false; m.updateMatrix(); m.matrixAutoUpdate = false; return m;
}
