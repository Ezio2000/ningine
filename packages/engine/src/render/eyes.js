// ningine/render/eyes — eyes are not modelled: they are painted on the skin, pixel by pixel, in the space of the model at rest (render/toon hands a pixel the place it has there, whatever pose
// the body is in). So they are crisp from any distance, and they live: a number says how far they are shut, two where they look, one what mood they are in (the material's uEye).
// An eye: {at: [x, y, z], n: the way it looks, r: [half its width, half its height], up?, iris: [deep, light] (colours) or el: [t0, t1] (tones of the element the body wears: toon, uTone),
//   white?, lash?, lid?: how far the upper lid hangs (0…1), slant?: its outer corner is drawn up, size?: the iris, of the eye's height, slit?: a cat's, bead?: no white, all of it is iris,
//   mirror?: and the other one across x = 0}. A model says so itself (its `extras`: resources/model.js)
import * as THREE from 'three';

const f = (v) => { const s = (+v).toFixed(4); return s === '-0.0000' ? '0.0000' : s; }, v3 = (a) => `vec3(${a.map(f).join(',')})`, _c = new THREE.Color(), rgb = (c) => { _c.set(c); return `vec3(${f(_c.r)},${f(_c.g)},${f(_c.b)})`; };
const unit = (n) => { const l = Math.hypot(...n) || 1; return n.map((v) => v / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], tone = (t) => `ninTone(${f(t)})`;

const LIB = /* glsl */ `
float eyeStroke(vec2 p, vec2 a, vec2 b, float ra, float rb){ vec2 u = p - a, w = b - a; float h = clamp(dot(u, w) / dot(w, w), 0.0, 1.0); return length(u - w * h) - mix(ra, rb, h); }
/* An eye painted on the skin. q: from its middle; X, Y, Z: its own right, up and outward; r: half its width and height; k: iris (of its height), slant, how low the lid hangs, how narrow the pupil;
   side: which way its outer corner lies. uEye: how far it is shut, where it looks (x, y), its mood (-1 cross … 1 glad); and uMouth.z: how sad it is — the outer corner of the lid hangs. o: what is painted, and how much of it */
void mkEye(vec3 q, vec3 X, vec3 Y, vec3 Z, vec2 r, vec3 deep, vec3 lite, vec3 white, vec3 lash, vec4 k, float side, float bead, inout vec4 o){
  float z = dot(q, Z), R = max(r.x, r.y); if (z < -0.75 * R || z > 1.4 * R) return; vec2 e = vec2(dot(q, X), dot(q, Y)) / r; if (dot(e, e) > 2.6) return;
  float a = max(fwidth(e.x), fwidth(e.y)) * 0.9 + 1e-4, out_ = e.x * side; vec2 b = vec2(e.x, e.y - k.y * out_ * 0.42);
  float lidY = 1.0 - k.z * 0.9 - max(k.z - 0.3, 0.0) * 1.6 - max(-uEye.w, 0.0) * 0.28 * (1.0 - out_) - uMouth.z * 0.36 * (0.5 + 0.5 * out_), shut = mix(lidY, -0.62, uEye.x), bow = mix(-0.22, mix(0.30, -0.95, max(uEye.w, 0.0)), uEye.x), top = shut + bow * (b.x * b.x - 0.25);   // the lid's edge: it hangs in a bow, and shut in good spirits it bows the other way
  float body = length(vec2(b.x, b.y)) - 1.0, rim = length(vec2(b.x / 0.90, (b.y + 0.055) / 0.905)) - 1.0, line = abs(b.y - top) - 0.115 * (1.0 - 0.45 * b.x * b.x), in_ = smoothstep(a, -a, body);
  float open = smoothstep(a, -a, b.y - top), ink = in_ * open; vec3 col = lash;
  vec2 g = b * r / r.y - vec2(uEye.y * 0.24, uEye.z * 0.20) * r / r.y - vec2(-side * 0.05, -0.02); float iris = k.x, i = length(g) / iris;
  vec3 eye = mix(white * vec3(0.78, 0.80, 0.92), white, smoothstep(0.62, 0.12, b.y)); vec3 col0 = mix(deep, lite, smoothstep(0.55, -0.85, g.y / iris)); col0 = mix(col0, lite * 1.06 + 0.04, smoothstep(0.42, 0.10, length(g / iris - vec2(0.0, -0.55))) * 0.75); col0 = mix(col0, deep * 0.55, smoothstep(0.80, 0.97, i));
  if (bead > 0.5) { i = length(b) * 0.9; g = b * iris; col0 = mix(deep, lite, smoothstep(0.35, -0.95, b.y) * 0.9); }
  eye = mix(eye, col0, bead > 0.5 ? 1.0 : smoothstep(1.0 + a / iris, 1.0 - a / iris, i));
  float pu = length(vec2(g.x * mix(1.0, 3.0, k.w), g.y * mix(1.0, 0.62, k.w)) / iris - vec2(0.0, 0.06)); eye = mix(eye, deep * 0.22, smoothstep(0.46 + a, 0.40 - a, pu) * (bead > 0.5 ? 0.0 : 1.0));
  vec2 h = g / iris; eye = mix(eye, vec3(1.0), smoothstep(0.27 + a, 0.23 - a * 0.5, length(h - vec2(-0.34, 0.40)))); eye = mix(eye, vec3(1.0), 0.9 * smoothstep(0.13 + a, 0.10 - a * 0.5, length(h - vec2(0.36, -0.36))));
  col = mix(col, eye, smoothstep(a, -a, rim)); float al = ink;
  float lashes = smoothstep(a, -a, line) * smoothstep(1.16 + a, 1.08, length(vec2(b.x, b.y * 0.9))); col = mix(col, lash, lashes); al = max(al, lashes);
  float wing = smoothstep(a, -a, eyeStroke(vec2(out_, b.y), vec2(0.78, 0.46 * (1.0 - uEye.x) - 0.30 * uEye.x), vec2(1.20, 0.72 * (1.0 - uEye.x) - 0.24 * uEye.x), 0.12, 0.015)) * (bead > 0.5 ? 0.0 : 1.0); col = mix(col, lash, wing); al = max(al, wing);
  o = mix(o, vec4(col, 1.0), al);
}
/* A mouth painted on the skin, the same way. q: from its middle; r: half its width, and how far it opens; depth: how far behind and before that middle the skin may be (a muzzle stands out from between the eyes).
   uMouth: how far open (0 … 1), how its corners go (-1 down … 1 up). Shut it is one line; open, the lower lip drops — most in the middle — and there is a tongue in it */
void mkMouth(vec3 q, vec3 X, vec3 Y, vec3 Z, vec2 r, vec2 depth, vec3 line, vec3 inside, vec3 tongue, inout vec4 o){
  float z = dot(q, Z); if (z < depth.x || z > depth.y) return; vec2 e = vec2(dot(q, X) / r.x, dot(q, Y) / r.y); if (abs(e.x) > 1.2 || abs(e.y) > 2.2) return;
  float a = max(fwidth(e.x), fwidth(e.y)) * 0.9 + 1e-4, x2 = e.x * e.x, op = clamp(uMouth.x, 0.0, 1.0), c = clamp(uMouth.y, -1.0, 1.0), fade = smoothstep(1.0, 0.86, abs(e.x));
  float mid = c * 0.62 * (x2 - 0.45), lo = mid - op * 1.25 * (1.0 - x2), up = mid + op * 0.20 * (1.0 - x2), th = 0.13 + 0.05 * (1.0 - x2);
  float hole = smoothstep(a, -a, e.y - up) * smoothstep(a, -a, lo - e.y) * fade * step(0.05, op);
  vec3 col = mix(inside, tongue, smoothstep(lo + 0.78 * op, lo + 0.30 * op, e.y) * smoothstep(0.80, 0.45, abs(e.x)));
  float ink = smoothstep(th + a, th - a, op > 0.05 ? min(abs(e.y - up), abs(e.y - lo)) : abs(e.y - mid)) * fade;
  o = mix(o, vec4(col, 1.0), hole); o = mix(o, vec4(line, 1.0), ink);
}
`;

/** a piece of shader for a toon material (opts.eyes): `void ninEyes(vec3 p, inout vec4 over)`, over: what is painted at p, and how much of it */
/** mouth: {at, n?, up?, r: [half its width, how far it opens], depth?: [behind, before], line?, inside?, tongue?} — none: it has no painted mouth */
export function compileEyes(list, mouth = null) {
  let body = ''; for (const o of list) {
    const Z = unit(o.n || [0, 0, 1]), X = unit(cross(o.up || [0, 1, 0], Z)), Y = cross(Z, X), deep = o.el ? tone(o.el[0]) : rgb(o.iris ? o.iris[0] : 0x402010), lite = o.el ? tone(o.el[1]) : rgb(o.iris ? o.iris[1] : 0xffb040), k = [o.size ?? 0.74, o.slant ?? 0, o.lid ?? 0, o.slit ? 1 : 0].map(f).join(',');
    for (const s of o.mirror ? [1, -1] : [1]) { const w = ([x, y, z]) => v3([x * s, y, z]), R = s < 0 ? v3([X[0], -X[1], -X[2]]) : v3(X); body += `  mkEye(p - ${w(o.at)}, ${R}, ${w(Y)}, ${w(Z)}, vec2(${f(o.r[0])},${f(o.r[1])}), ${deep}, ${lite}, ${rgb(o.white ?? 0xffffff)}, ${rgb(o.lash ?? 0x2a1c2c)}, vec4(${k}), ${f(s * (o.at[0] < 0 ? -1 : 1))}, ${o.bead ? '1.0' : '0.0'}, over);\n`; }
  }
  if (mouth) { const Z = unit(mouth.n || [0, 0.1, 1]), X = unit(cross(mouth.up || [0, 1, 0], Z)), Y = cross(Z, X), d = mouth.depth || [-0.1, 0.5]; body += `  mkMouth(p - ${v3(mouth.at)}, ${v3(X)}, ${v3(Y)}, ${v3(Z)}, vec2(${f(mouth.r[0])},${f(mouth.r[1])}), vec2(${f(d[0])},${f(d[1])}), ${rgb(mouth.line ?? 0x4a2c34)}, ${rgb(mouth.inside ?? 0x8a3444)}, ${rgb(mouth.tongue ?? 0xf08a96)}, over);\n`; }
  return `${LIB}void ninEyes(vec3 p, inout vec4 over){\n${body}}\n`;
}
