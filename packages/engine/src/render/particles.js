// ningine/render/particles — pooled CPU-simulated instanced sprites (billboard / velocity-stretched / ground-flat) + ribbon batch
import * as THREE from 'three';
import { GLSL_ENV } from './env.js';
import { TAU, RNG } from '../core/math.js';

// ── the light budget ──
// Additive light has no ceiling of its own: a dozen overlapping bursts are plain white. So every pixel of the scene target starts with a
// budget of 1 in its alpha channel (opaque and alpha-blended surfaces leave it there); each additive layer is scaled by what is left and
// uses some of it up. One effect alone looks as authored, any number of them together stay bounded, and what lies beneath keeps its contrast.
const GLSL_BUDGET = /* glsl */ `vec4 ninLight(vec3 c){ c *= 0.8; return vec4(c, min(1.0, max(c.r, max(c.g, c.b)) * 2.4)); }`;
const LIGHT_BLEND = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };

const P_VERT = /* glsl */ `
${GLSL_ENV}
attribute vec4 aPosSize; attribute vec4 aCol; attribute vec4 aMisc; attribute vec3 aVel; uniform float uRows, uAdd; uniform sampler2D uGround; uniform vec4 uGroundAt;
// how high the ground is at a point (g: whether anything is known there)
float ground(vec2 p, out float g){ vec2 at = (p - uGroundAt.xy) * uGroundAt.zw, e = min(at, 1.0 - at); g = step(0.002, min(e.x, e.y)); return textureLod(uGround, at, 0.0).r; }
varying vec2 vUv; varying vec4 vCol; varying vec4 vAir;
void main(){
  vec2 c = position.xy; float rot = aMisc.x, frame = aMisc.y, stretch = aMisc.z, flat_ = aMisc.w;
  float cs = cos(rot), sn = sin(rot);
  vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  vec3 wp;
  if (flat_ > 0.5) {
    vec2 r = mat2(cs, -sn, sn, cs) * c; wp = aPosSize.xyz + vec3(r.x, 0.0, r.y) * aPosSize.w;
    float g0, g1, h0 = ground(aPosSize.xz, g0), h1 = ground(wp.xz, g1);   // what lies on the ground lies along it: each corner is as high above the ground there as the middle is
    wp.y += clamp(h1 - h0, -0.4 * aPosSize.w, 0.4 * aPosSize.w) * g0 * g1 * (1.0 - smoothstep(0.7, 1.1, abs(aPosSize.y - h0)));
  }
  else if (stretch > 0.001) {
    vec3 toCam = normalize(cameraPosition - aPosSize.xyz); vec3 v = aVel; float sp = length(v); vec3 d = sp > 0.001 ? v / sp : up;
    vec3 side = normalize(cross(d, toCam));
    wp = aPosSize.xyz + (side * c.x + d * c.y * (1.0 + stretch * sp)) * aPosSize.w;
  } else { vec2 r = mat2(cs, -sn, sn, cs) * c; wp = aPosSize.xyz + (right * r.x + up * r.y) * aPosSize.w; }
  vUv = (vec2(mod(frame, 4.0), uRows - 1.0 - floor(frame / 4.0)) + (c + 0.5)) / vec2(4.0, uRows);
  vCol = aCol; vAir = ninAir(wp, cameraPosition); if (uAdd > 0.5) vCol.a *= 1.0 - smoothstep(uFogParams.x, uFogParams.y * 1.4, length(wp - cameraPosition));   // (haze veils matter; light just fades in it)
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  if (flat_ > 0.5) { vec4 n = projectionMatrix * viewMatrix * vec4(wp + normalize(cameraPosition - wp) * 0.25, 1.0); gl_Position.z = n.z / n.w * gl_Position.w; }   // (and is not cut by a wrinkle it does not know of)
}`;
const P_FRAG = /* glsl */ `
${GLSL_BUDGET}
uniform sampler2D uAtlas; uniform float uAdd; uniform float uTexMix;
varying vec2 vUv; varying vec4 vCol; varying vec4 vAir;
void main(){
  vec4 t = texture2D(uAtlas, vUv); float a = t.a * vCol.a; if (a < 0.004) discard;
  vec3 col = vCol.rgb * mix(vec3(1.0), t.rgb, uTexMix);
  gl_FragColor = uAdd > 0.5 ? ninLight(col * a) : vec4(mix(col, vAir.rgb, vAir.a), a);
}`;

/** numbers an immediate-mode sprite takes: x y z size | frame r g b | rot flat alpha */
const IMM = 11;

class Pool {
  constructor(atm, atlas, max, additive, texMix, order) {
    this.max = max; this.n = 0;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const mk = (n) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * n), n); a.setUsage(THREE.DynamicDrawUsage); return a; };
    this.aPos = mk(4); this.aCol = mk(4); this.aMisc = mk(4); this.aVel = mk(3); this.attrs = [this.aPos, this.aCol, this.aMisc, this.aVel];
    g.setAttribute('aPosSize', this.aPos); g.setAttribute('aCol', this.aCol); g.setAttribute('aMisc', this.aMisc); g.setAttribute('aVel', this.aVel);
    g.instanceCount = 0; this.geo = g;
    const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, atm.uniforms, { uAtlas: { value: atlas }, uAdd: { value: additive ? 1 : 0 }, uRows: { value: (atlas.userData && atlas.userData.rows) || 4 }, uTexMix: { value: texMix } }), vertexShader: P_VERT, fragmentShader: P_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...(additive ? LIGHT_BLEND : { blending: THREE.NormalBlending }) });   // flat (ground-hugging) sprites face either way
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order + (additive ? 1 : 0); this.mesh.matrixAutoUpdate = false;
    this.imm = new Float32Array(max * IMM); this.m = 0; this.P = new Array(max); for (let i = 0; i < max; i++) this.P[i] = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, life: 1, s0: 1, s1: 1, r: 0, spin: 0, frame: 0, stretch: 0, flat: 0, g: 0, drag: 0, c0: [1, 1, 1], c1: [1, 1, 1], a: 1, fadeIn: 0.1, fadeOut: 0.5, sEase: 0 };
  }
  spawn() { if (this.n >= this.max) return this.P[(Math.random() * this.max) | 0]; return this.P[this.n++]; }
  update(dt) {
    const P = this.P, pa = this.aPos.array, ca = this.aCol.array, ma = this.aMisc.array, va = this.aVel.array; let n = this.n;
    for (let i = 0; i < n; i++) {
      const p = P[i]; p.t += dt;
      if (p.t >= p.life) { n--; P[i] = P[n]; P[n] = p; i--; continue; }
      if (p.t < 0) { pa[i * 4 + 3] = 0; ca[i * 4 + 3] = 0; continue; }
      const dr = Math.exp(-p.drag * dt); p.vx *= dr; p.vy = p.vy * dr - p.g * dt; p.vz *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.spin * dt;
      const u = p.t / p.life, su = p.sEase ? 1 - (1 - u) * (1 - u) * (1 - u) : u, s = p.s0 + (p.s1 - p.s0) * su;
      const al = p.a * Math.min(1, u / Math.max(p.fadeIn, 1e-4)) * Math.min(1, (1 - u) / Math.max(p.fadeOut, 1e-4));
      const j = i * 4; pa[j] = p.x; pa[j + 1] = p.y; pa[j + 2] = p.z; pa[j + 3] = s;
      ca[j] = p.c0[0] + (p.c1[0] - p.c0[0]) * u; ca[j + 1] = p.c0[1] + (p.c1[1] - p.c0[1]) * u; ca[j + 2] = p.c0[2] + (p.c1[2] - p.c0[2]) * u; ca[j + 3] = al;
      ma[j] = p.r; ma[j + 1] = p.frame; ma[j + 2] = p.stretch; ma[j + 3] = p.flat;
      va[i * 3] = p.vx; va[i * 3 + 1] = p.vy; va[i * 3 + 2] = p.vz;
    }
    this.n = n;
    // immediate-mode sprites (markers, HUD-in-world): they stand until the next begin()
    const I = this.imm, m = Math.min(this.m, this.max - n);
    for (let q = 0, k = 0; q < m; q++, k += IMM) { const i = n + q, j = i * 4; pa[j] = I[k]; pa[j + 1] = I[k + 1]; pa[j + 2] = I[k + 2]; pa[j + 3] = I[k + 3]; ma[j] = I[k + 8]; ma[j + 1] = I[k + 4]; ma[j + 2] = 0; ma[j + 3] = I[k + 9]; ca[j] = I[k + 5]; ca[j + 1] = I[k + 6]; ca[j + 2] = I[k + 7]; ca[j + 3] = I[k + 10]; va[i * 3] = va[i * 3 + 1] = va[i * 3 + 2] = 0; }
    n += m; this.geo.instanceCount = n; if (!n) return;
    for (const a of this.attrs) { const R = a.updateRanges; if (R.length) { R.length = 1; R[0].start = 0; R[0].count = n * a.itemSize; } else a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
  }
}

const _col = new THREE.Color();
const _rgb = new Map(), rgb = (c) => { if (Array.isArray(c)) return c; let v = _rgb.get(c); if (!v) { if (_rgb.size > 400) _rgb.clear(); _col.set(c); _rgb.set(c, (v = [_col.r, _col.g, _col.b])); } return v; };
export const SPR = { puff: 0, dot: 1, star: 2, smoke: 3, splat: 4, shard: 5, leaf: 6, drop: 7, flake: 8, flame: 9, streak: 10, petal: 11, frost: 12, gust: 13, bubble: 14, dust: 15,
  chev: 16, sprout: 17, facet: 18, crystal: 19, spiral: 20, arc: 21, fork: 22, wisp: 23, crown: 24, spark: 25, vine: 26, flower: 27, crack: 28, ripple: 29, chunk: 30, scorch: 31 };

export class Particles {
  /** texMix: how much of the atlas's own colour shows through (0.5 for white shape sheets tinted per particle, 1 for full-colour icon sheets).
   *  order: draw order of the translucent pool, the additive one follows it. Effects use 5–6 and ribbons 7; markers that must stay readable go above */
  constructor(atm, atlas, { maxAdd = 1400, maxAlpha = 3600, texMix = 0.5, order = 5 } = {}) {   // most of what is drawn is matter (the alpha pool); only what burns is in the additive one
    this.add = new Pool(atm, atlas, maxAdd, true, texMix, order); this.alpha = new Pool(atm, atlas, maxAlpha, false, texMix, order);
    this.group = new THREE.Group(); this.group.add(this.alpha.mesh, this.add.mesh); this.rng = new RNG(77);
  }
  /**
   * Emit a burst. o: {pos:[x,y,z]|Vector3, count, frame, blend:'add'|'alpha', life:[a,b], speed:[a,b], dir:[x,y,z], spread(0..1),
   *  radius, gravity, drag, size:[a,b], grow (end size multiplier), color, colorEnd, alpha, rot (random), spin, stretch, flat, fadeIn, fadeOut, delay:[a,b], vel:[x,y,z], sEase}
   */
  emit(o) {
    const pool = o.blend === 'alpha' ? this.alpha : this.add, r = this.rng, n = o.count ?? 1;
    const px = o.pos.x ?? o.pos[0], py = o.pos.y ?? o.pos[1], pz = o.pos.z ?? o.pos[2];
    const c0 = rgb(o.color ?? 0xffffff), c1 = o.colorEnd !== undefined ? rgb(o.colorEnd) : c0, life = o.life ?? [0.5, 0.8], sp = o.speed ?? [0, 0], size = o.size ?? [0.3, 0.5];
    const dir = o.dir, spread = o.spread ?? 1, rad = o.radius ?? 0, frames = Array.isArray(o.frame) ? o.frame : null;
    for (let i = 0; i < n; i++) {
      const p = pool.spawn();
      // random unit vector
      let ux = r.range(-1, 1), uy = r.range(-1, 1), uz = r.range(-1, 1); const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      let dx = ux, dy = uy, dz = uz;
      if (dir) { dx = dir[0] + ux * spread; dy = dir[1] + uy * spread; dz = dir[2] + uz * spread; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; }
      if (o.ringOut) { const a = r.next() * TAU; dx = Math.cos(a); dz = Math.sin(a); dy = o.ringOut * r.range(0, 1); ux = dx; uy = 0; uz = dz; }
      const s = r.range(sp[0], sp[1]), rr = rad * Math.cbrt(r.next());
      p.x = px + ux * rr; p.y = py + uy * rr * (o.flatSpawn ? 0 : 1); p.z = pz + uz * rr;
      p.vx = dx * s + (o.vel ? o.vel[0] : 0); p.vy = dy * s + (o.vel ? o.vel[1] : 0); p.vz = dz * s + (o.vel ? o.vel[2] : 0);
      p.life = r.range(life[0], life[1]); p.t = o.delay ? -r.range(o.delay[0], o.delay[1]) : 0;
      p.s0 = r.range(size[0], size[1]); p.s1 = p.s0 * (o.grow ?? 1); p.sEase = o.sEase ? 1 : 0;
      p.r = o.rot === false ? 0 : (o.rot ?? r.next() * TAU); p.spin = o.spin ? r.range(-o.spin, o.spin) : 0;
      p.frame = frames ? frames[(r.next() * frames.length) | 0] : (o.frame ?? 0); p.stretch = o.stretch ?? 0; p.flat = o.flat ? 1 : 0;
      p.g = o.gravity ?? 0; p.drag = o.drag ?? 0; p.c0 = c0; p.c1 = c1; p.a = o.alpha ?? 1; p.fadeIn = o.fadeIn ?? 0.08; p.fadeOut = o.fadeOut ?? 0.5;
    }
  }
  /** the world is about to move: last frame's sprites are dropped. A frame in which it stands still keeps them */
  begin() { this.add.m = this.alpha.m = 0; }
  /** one-frame sprite (call between begin and update). color: [r,g,b] */
  sprite(blend, x, y, z, size, frame, color, alpha = 1, rot = 0, flat = 0) { const p = blend === 'alpha' ? this.alpha : this.add; if (p.m >= p.max) return; const I = p.imm; let k = p.m++ * IMM; I[k++] = x; I[k++] = y; I[k++] = z; I[k++] = size; I[k++] = frame; I[k++] = color[0]; I[k++] = color[1]; I[k++] = color[2]; I[k++] = rot; I[k++] = flat; I[k] = alpha; }
  update(dt) { this.add.update(dt); this.alpha.update(dt); }
  clear() { this.begin(); this.add.n = 0; this.alpha.n = 0; this.add.geo.instanceCount = 0; this.alpha.geo.instanceCount = 0; }
}

// ───────────────────────── ribbons (trails, lightning, beams) ─────────────────────────
const R_FRAG = /* glsl */ `
${GLSL_BUDGET}
varying vec2 vUv; varying vec4 vCol;
void main(){ float e = 1.0 - abs(vUv.y * 2.0 - 1.0); float core = smoothstep(0.55, 0.95, e); float a = (smoothstep(0.0, 0.7, e) * 0.55 + core) * vCol.a;
  gl_FragColor = ninLight((vCol.rgb + core * 0.6) * a); }`;
const R_VERT = /* glsl */ `attribute vec4 aCol; varying vec2 vUv; varying vec4 vCol; void main(){ vUv = uv; vCol = aCol; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;

/** Many camera-facing ribbons in a single dynamic mesh. */
export class Ribbons {
  constructor(maxVerts = 6000) {
    this.max = maxVerts; this.list = [];
    const g = new THREE.BufferGeometry();
    this.pos = new THREE.BufferAttribute(new Float32Array(maxVerts * 3), 3); this.uv = new THREE.BufferAttribute(new Float32Array(maxVerts * 2), 2); this.col = new THREE.BufferAttribute(new Float32Array(maxVerts * 4), 4);
    for (const a of [this.pos, this.uv, this.col]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', this.pos); g.setAttribute('uv', this.uv); g.setAttribute('aCol', this.col);
    this.idx = new THREE.BufferAttribute(new Uint16Array(maxVerts * 3), 1); this.idx.setUsage(THREE.DynamicDrawUsage); g.setIndex(this.idx); g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: R_VERT, fragmentShader: R_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...LIGHT_BLEND }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 7; this.mesh.matrixAutoUpdate = false; this.rng = new RNG(5);
  }
  /** a trail that follows a moving point: call trail.push(x,y,z) each frame; fades when .dead = true */
  trail({ width = 0.3, color = 0xffffff, length = 14, alpha = 1 } = {}) {
    const t = { type: 'trail', pts: [], width, color: rgb(color), max: length, alpha, dead: false, fade: 1, push(x, y, z) { const p = this.pts; if (p.length && Math.hypot(p[p.length - 1][0] - x, p[p.length - 1][1] - y, p[p.length - 1][2] - z) < 0.05) return; p.push([x, y, z]); if (p.length > this.max) p.shift(); } };
    this.list.push(t); return t;
  }
  /** jagged lightning bolt a→b that flickers out */
  bolt(a, b, { width = 0.28, color = 0xc8a8ff, life = 0.22, jag = 0.6, forks = 1 } = {}) {
    const mk = (p, q, w, depth) => {
      const pts = [p.slice()], n = Math.max(3, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / 0.9));
      for (let i = 1; i < n; i++) { const t = i / n, k = jag * Math.sin(t * Math.PI); pts.push([p[0] + (q[0] - p[0]) * t + this.rng.range(-k, k), p[1] + (q[1] - p[1]) * t + this.rng.range(-k, k) * 0.6, p[2] + (q[2] - p[2]) * t + this.rng.range(-k, k)]); }
      pts.push(q.slice()); this.list.push({ type: 'bolt', pts, width: w, color: rgb(color), t: 0, life: life * (depth ? 0.7 : 1), alpha: 1 });
      if (depth < forks && n > 3) { const m = pts[1 + ((this.rng.next() * (n - 2)) | 0)]; mk(m, [m[0] + this.rng.range(-2, 2), m[1] + this.rng.range(-0.5, 1.2), m[2] + this.rng.range(-2, 2)], w * 0.55, depth + 1); }
    };
    mk(Array.isArray(a) ? a : [a.x, a.y, a.z], Array.isArray(b) ? b : [b.x, b.y, b.z], width, 0);
  }
  /** straight beam with life */
  beam(a, b, { width = 0.3, color = 0xffffff, life = 0.2 } = {}) { this.list.push({ type: 'bolt', pts: [a.slice ? a.slice() : [a.x, a.y, a.z], b.slice ? b.slice() : [b.x, b.y, b.z]], width, color: rgb(color), t: 0, life, alpha: 1, steady: true }); }
  update(dt, camPos) {
    const pa = this.pos.array, ua = this.uv.array, ca = this.col.array, ia = this.idx.array; let v = 0, q = 0; const L = this.list;
    for (let k = L.length - 1; k >= 0; k--) {
      const r = L[k]; let a = r.alpha;
      if (r.type === 'bolt') { r.t += dt; if (r.t >= r.life) { L.splice(k, 1); continue; } const u = r.t / r.life; a *= r.steady ? 1 - u : (1 - u) * (0.6 + 0.4 * Math.sin(r.t * 90)); }
      else if (r.dead) { r.fade -= dt * 4; if (r.pts.length > 1) r.pts.shift(); if (r.fade <= 0 || r.pts.length < 2) { L.splice(k, 1); continue; } a *= r.fade; }
      const P = r.pts, n = P.length; if (n < 2 || v + n * 2 > this.max) continue;
      for (let i = 0; i < n; i++) {
        const p = P[i], pn = P[Math.min(i + 1, n - 1)], pp = P[Math.max(i - 1, 0)];
        let tx = pn[0] - pp[0], ty = pn[1] - pp[1], tz = pn[2] - pp[2]; const cx = camPos.x - p[0], cy = camPos.y - p[1], cz = camPos.z - p[2];
        let sx = ty * cz - tz * cy, sy = tz * cx - tx * cz, sz = tx * cy - ty * cx; const sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
        const t = i / (n - 1), w = r.width * (r.type === 'trail' ? t : 1) * 0.5 / sl; sx *= w; sy *= w; sz *= w;
        const aa = a * (r.type === 'trail' ? t : 1), c = r.color, o = v * 3, u = v * 2, w4 = v * 4;   // (written straight in: a storm of bolts would otherwise make thousands of small arrays a frame)
        pa[o] = p[0] + sx; pa[o + 1] = p[1] + sy; pa[o + 2] = p[2] + sz; pa[o + 3] = p[0] - sx; pa[o + 4] = p[1] - sy; pa[o + 5] = p[2] - sz; ua[u] = t; ua[u + 1] = 0; ua[u + 2] = t; ua[u + 3] = 1;
        ca[w4] = ca[w4 + 4] = c[0]; ca[w4 + 1] = ca[w4 + 5] = c[1]; ca[w4 + 2] = ca[w4 + 6] = c[2]; ca[w4 + 3] = ca[w4 + 7] = aa;
        if (i < n - 1) { ia[q++] = v; ia[q++] = v + 1; ia[q++] = v + 2; ia[q++] = v + 1; ia[q++] = v + 3; ia[q++] = v + 2; }
        v += 2;
      }
    }
    this.mesh.geometry.setDrawRange(0, q);
    if (q > 0) for (const [b, k] of [[this.pos, v * 3], [this.uv, v * 2], [this.col, v * 4], [this.idx, q]]) { b.clearUpdateRanges(); b.addUpdateRange(0, k); b.needsUpdate = true; }   // (only what is in use is sent)
  }
  clear() { this.list.length = 0; this.mesh.geometry.setDrawRange(0, 0); }
}
