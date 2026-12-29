// Crafts — what people have made and left standing: a stack of hay, a water jar, a bronze chest of ice, a paper pinwheel on its pole; and what one travels on: a raft of bamboo, a jetty of
// planks. Models only: what each is good for is its game's affair.
import * as N from 'ningine';
const { THREE } = N;
import { TAU, noise, G, part } from '../craft.js';
import { mat } from '../materials/materials.js';

const shade = (lo, hi, y0, y1) => { const a = new THREE.Color(lo), b = new THREE.Color(hi), c = new THREE.Color(); return (x, y) => c.copy(a).lerp(b, N.sat((y - y0) / (y1 - y0))); };
const mesh = (g, m) => { const o = new THREE.Mesh(g, m); N.addOutline(o); o.castShadow = true; o.receiveShadow = true; return o; }, C = new THREE.Color();
const craft = (ctx, key, o = {}) => mat(ctx, 'craft-' + key, () => N.toon(ctx.atm, { vertexColors: true, rim: 0.25, outline: 0.018, outlineColor: 0x3a2a30, ...o }));

/** 草垛: straw heaped round a pole and bound with rope */
export function hayMesh(ctx) {
  const g = G('hay', () => {
    const rng = new N.RNG(5), parts = [], tone = [0xe0b850, 0xd0a03c, 0xf0d070, 0xc08c34], R = (t) => 0.98 * Math.pow(1 - t, 0.62) + 0.1;
    parts.push(part(N.lathe([[0, 0], [0.92, 0.02], [0.98, 0.3], [0.86, 0.72], [0.56, 1.1], [0.2, 1.38], [0, 1.42]], 18), shade(0xa87628, 0xe8c058, 0, 1.3)));
    for (let i = 0; i < 90; i++) { const t = Math.pow(rng.next(), 1.2) * 0.96, a = i * 2.39996, r = R(t), y = t * 1.38, x = Math.cos(a) * r, z = Math.sin(a) * r, l = rng.range(0.2, 0.36); parts.push(part(N.tube([[x * 0.9, y + l * 0.55, z * 0.9], [x * 1.04, y + 0.02, z * 1.04], [x * 1.13, y - l * 0.5, z * 1.13]], (u) => 0.034 * (1 - u * 0.75), 4), rng.pick(tone))); }
    for (const [y, r] of [[0.52, 0.96], [0.98, 0.7]]) { const pts = []; for (let i = 0; i <= 26; i++) { const a = (i / 26) * TAU; pts.push([Math.cos(a) * r, y + Math.sin(i * 1.7) * 0.014, Math.sin(a) * r]); } parts.push(part(N.tube(pts, 0.036, 5, { capStart: false, capEnd: false }), 0xb8443c)); } parts.push(part(N.tube([[0, 1.3, 0], [0.02, 1.76, 0.02]], 0.04, 6), 0x7a5236)); return N.merge(parts);
  }); return mesh(g, craft(ctx, 'hay', { rim: 0.12 }));
}
/** 水缸: a glazed jar as wide as an armful, a wave round its shoulder, full to the brim */
export function vatMesh(ctx) {
  const g = G('vat', () => {
    const wall = N.lathe(N.smoothPts([[0, 0], [0.42, 0], [0.5, 0.06], [0.72, 0.46], [0.82, 0.84], [0.76, 1.16], [0.66, 1.3], [0.72, 1.38], [0.66, 1.42], [0.6, 1.36], [0.6, 1.24]], 3), 34); N.paint(wall, (x, y, z) => { const a = Math.atan2(z, x), w = 0.98 + 0.07 * Math.sin(a * 7), r = Math.hypot(x, z); return C.set(y > 1.31 ? 0xd8b080 : Math.abs(y - w) < 0.035 || Math.abs(y - w + 0.13) < 0.02 ? 0xe8cfa0 : y < 0.1 ? 0x5a3428 : 0x8a5034).multiplyScalar(0.86 + 0.24 * N.sat(y) + (r < 0.62 && y > 1.1 ? -0.3 : 0)); }); N.glow(wall, -0.7);
    const top = N.lathe([[0, 1.27], [0.61, 1.27]], 26); N.paint(top, (x, y, z) => C.set(Math.hypot(x, z) > 0.5 ? 0x9fdcf0 : 0x4aa6d8)); N.glow(top, -1); const leaf = N.lathe([[0, 1.285], [0.22, 1.29]], 12); N.xform(leaf, { t: [0.18, 0, 0.12] }); return N.merge([wall, top, part(leaf, 0x5fae5a, -0.2)]);
  }); return mesh(g, craft(ctx, 'vat'));
}
/** 冰鉴: a square bronze chest on four feet, green with age, ice piled higher than its lid would close */
export function iceboxMesh(ctx) {
  const g = G('icebox', () => {
    const parts = [], bronze = (x, y, z) => { const band = Math.abs(y - 0.55) < 0.09, key = band && (Math.floor(x * 9 + 40) + Math.floor(z * 9 + 40)) % 2 === 0; return C.set(key ? 0xe0c070 : band ? 0x3f6a60 : 0x5f9486).multiplyScalar(0.8 + 0.3 * N.sat(y)); };
    const box = N.softBox(1.16, 0.66, 1.16, { bevel: 0.07, seg: 7 }); N.xform(box, { t: [0, 0.5, 0] }); N.paint(box, bronze); N.glow(box, -0.5); parts.push(box); const rim = N.softBox(1.3, 0.12, 1.3, { bevel: 0.04, seg: 4 }); N.xform(rim, { t: [0, 0.86, 0] }); parts.push(part(rim, 0x7fb0a0, -0.6)); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const f = N.softBox(0.2, 0.26, 0.2, { bevel: 0.05, seg: 2 }); N.xform(f, { t: [x * 0.46, 0.12, z * 0.46] }); parts.push(part(f, 0x3f6a60)); }
    for (const s of [1, -1]) { const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * TAU; pts.push([s * 0.64, 0.58 + Math.sin(a) * 0.13, Math.cos(a) * 0.13]); } parts.push(part(N.tube(pts, 0.034, 6), 0xd8b860, -0.6)); }
    const rng = new N.RNG(3); for (let i = 0; i < 7; i++) { const s = rng.range(0.24, 0.4), b = N.facet(N.softBox(s, s, s, { bevel: 0.03, seg: 1 })), a = (i / 6) * TAU, r = i ? 0.33 : 0; N.xform(b, { r: [rng.range(-0.5, 0.5), rng.next() * 3, rng.range(-0.5, 0.5)] }); N.xform(b, { t: [Math.cos(a) * r, 1.0 + (i ? 0 : 0.16), Math.sin(a) * r] }); parts.push(part(b, (x, y) => C.set(0x9fdcf4).lerp(new THREE.Color(0xffffff), N.sat((y - 0.9) * 1.8)), -0.9)); } return N.merge(parts);
  }); return mesh(g, craft(ctx, 'icebox'));
}
/** 纸风车: a pole with three paper wheels on it. userData.wheels: what turns, and about which way */
export function pinwheelMesh(ctx) {
  const wheel = (key, r, cols) => G('pin' + key, () => { const parts = []; for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, b = a + TAU / 8, geo = new THREE.BufferGeometry(), P = [0, 0, 0.02, Math.cos(a) * r, Math.sin(a) * r, 0.02, Math.cos(b) * r * 0.62, Math.sin(b) * r * 0.62, 0.2 * r, 0, 0, 0.09 * r]; geo.setAttribute('position', new THREE.Float32BufferAttribute([...P.slice(0, 9), ...P.slice(0, 3), ...P.slice(6, 9), ...P.slice(3, 6)], 3)); geo.computeVertexNormals(); parts.push(part(geo, cols[i % cols.length])); } const hub = N.blob(0.07 * r + 0.03, 1); N.xform(hub, { t: [0, 0, 0.1 * r] }); parts.push(part(hub, 0xf6d870, -0.6)); return N.merge(parts); }, 0);
  const pole = G('pinpole', () => N.merge([part(N.tube([[0, -0.1, 0], [0.01, 1.2, 0], [0, 2.5, 0]], (t) => 0.06 - t * 0.02, 7), (x, y) => C.set(Math.abs((y * 2.1) % 1) < 0.1 ? 0x6f8a3c : 0xa8c060)), part(N.tube([[-0.5, 1.72, 0], [0.5, 1.86, 0]], 0.03, 6), 0xa8c060), part(N.lathe([[0, 0], [0.34, 0], [0.3, 0.16], [0.12, 0.22], [0, 0.22]], 12), 0x9a90a4)])), g = new THREE.Group(), m = craft(ctx, 'pinwheel', { side: THREE.DoubleSide, rim: 0.15 }); g.add(mesh(pole, craft(ctx, 'pinpole')));
  g.userData.wheels = [[0, 2.42, 0.08, 0.72, 'a', [0xe0483c, 0xfff2dc]], [-0.5, 1.74, 0.06, 0.42, 'b', [0xf2b84a, 0xfff2dc]], [0.5, 1.88, 0.06, 0.42, 'c', [0x4aa694, 0xfff2dc]]].map(([x, y, z, r, k, cols]) => { const w = new THREE.Mesh(wheel(k, r, cols), m); w.castShadow = true; w.position.set(x, y, z); g.add(w); return w; }); return g;
}
export const CRAFTS = { hay: hayMesh, vat: vatMesh, icebox: iceboxMesh, pinwheel: pinwheelMesh };

const bamboo = (x, y, z) => C.set(Math.abs(((z + 40) * 0.72 + Math.floor((x + 40) * 3.1) * 0.37) % 1 - 0.5) < 0.035 ? 0x8a7a3c : 0xd6c078).multiplyScalar(0.86 + 0.2 * noise.n2(x * 5, z * 0.7) + 0.1);
/** 竹筏: w across and d long, its deck at height 0; at one corner a pole with a paper lantern on it. userData.lantern: the lantern */
export function raftMesh(ctx, w = 4, d = 10) {
  const g = G(`raft${w}x${d}`, () => {
    const parts = [], n = Math.round(w / 0.42), rng = new N.RNG(9); for (let i = 0; i < n; i++) { const x = (i - (n - 1) / 2) * (w / n), e = rng.range(-0.28, 0.28), pts = []; for (let k = 0; k <= 14; k++) { const z = -d / 2 + (k / 14) * d + e; pts.push([x, -0.2 + (k < 2 ? (2 - k) * 0.1 : 0), z]); } parts.push(part(N.tube(pts, 0.2, 8), bamboo)); }
    for (const z of [-d * 0.36, 0, d * 0.36]) { parts.push(part(N.tube([[-w / 2 - 0.18, -0.02, z], [w / 2 + 0.18, -0.02, z]], 0.085, 7), 0xb89a5c)); for (let i = 0; i < n; i += 2) { const x = (i - (n - 1) / 2) * (w / n), pts = []; for (let k = 0; k <= 8; k++) { const a = (k / 8) * TAU; pts.push([x + Math.cos(a) * 0.05, -0.12 + Math.sin(a) * 0.2, z + Math.cos(a) * 0.12]); } parts.push(part(N.tube(pts, 0.03, 5), 0x8a5a3a)); } }
    const px = -w / 2 + 0.2, pz = -d / 2 + 0.7; parts.push(part(N.tube(N.smoothPts([[px, -0.3, pz], [px, 1.8, pz], [px + 0.04, 2.9, pz], [px + 0.5, 3.35, pz + 0.1], [px + 1, 3.3, pz + 0.2]], 4), 0.07, 7), (x, y) => C.set(Math.abs((y * 1.7) % 1) < 0.07 ? 0x6f7a3a : 0xb8b05c))); return N.merge(parts);
  }, 0.6), o = new THREE.Group(); o.add(mesh(g, craft(ctx, 'raft', { outlineColor: 0x4a3a2c }))); const l = mesh(G('raftlamp', () => { const b = N.lathe(N.smoothPts([[0.1, -0.34], [0.28, -0.24], [0.34, 0], [0.28, 0.24], [0.1, 0.34]], 4), 14); N.paint(b, (x, y, z) => C.set(Math.abs(Math.sin(Math.atan2(z, x) * 7)) < 0.18 ? 0xd88a4a : 0xffd890)); N.glow(b, 0.4); return N.merge([b, part(N.lathe([[0, 0.33], [0.13, 0.33], [0.13, 0.4], [0, 0.42]], 10), 0x5a3a30), part(N.lathe([[0, -0.42], [0.13, -0.4], [0.13, -0.33], [0, -0.33]], 10), 0x5a3a30), part(N.tube([[0, -0.4, 0], [0, -0.78, 0]], (t) => 0.02 + t * 0.04, 5), 0xd0483c)]); }, 0), craft(ctx, 'lamp', { emissive: 0xffa850 })); l.position.set(-w / 2 + 1.2, 2.72, -d / 2 + 0.9); o.add(l); o.userData.lantern = l; return o;
}
/** 栈桥: planks w across and d long on piles that go down out of sight, the deck at height 0 */
export function jettyMesh(ctx, w = 3.4, d = 14) {
  const g = G(`jetty${w}x${d}`, () => { const parts = [], n = Math.round(d / 0.62), rng = new N.RNG(4), tone = [0xa87c54, 0xb88a5e, 0x9a7048, 0xc2966a]; for (let i = 0; i < n; i++) { const b = N.softBox(w + rng.range(-0.16, 0.2), 0.14, 0.56, { bevel: 0.03, seg: 3 }); N.xform(b, { r: [0, rng.range(-0.02, 0.02), rng.range(-0.012, 0.012)] }); N.xform(b, { t: [rng.range(-0.06, 0.06), -0.07, (i - (n - 1) / 2) * 0.62] }); const c = tone[(i * 7) % 4]; parts.push(part(b, (x, y, z) => C.set(c).multiplyScalar(0.92 + 0.12 * noise.n2(x * 1.4, z * 9)))); }
    for (const s of [1, -1]) { parts.push(part(N.tube([[s * (w / 2 - 0.35), -0.26, -d / 2 + 0.1], [s * (w / 2 - 0.35), -0.26, d / 2 - 0.1]], 0.12, 7), 0x7a5438)); for (let k = 0; k < 4; k++) { const z = -d / 2 + 0.5 + (k * (d - 1)) / 3; parts.push(part(N.tube([[s * (w / 2 - 0.1), 0.42, z], [s * (w / 2 - 0.1), -5.5, z]], (t) => 0.15 + t * 0.05, 8), shade(0x4a3850, 0x9a7050, -4, 0))); const pts = []; for (let i = 0; i <= 10; i++) { const a = (i / 10) * TAU; pts.push([s * (w / 2 - 0.1) + Math.cos(a) * 0.17, 0.12, z + Math.sin(a) * 0.17]); } parts.push(part(N.tube(pts, 0.04, 5), 0xd8c090)); } } return N.merge(parts); }, 0.6);
  return mesh(g, craft(ctx, 'jetty', { outlineColor: 0x40302c }));
}
