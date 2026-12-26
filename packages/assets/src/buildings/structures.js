// Structures — what gets built and what stands in the way: stone block, timber, basalt bastion, portcullis, bridge deck, ruined pillar.
import * as N from 'ningine';
const { THREE } = N;
import { noise, G, part, shadeY } from '../craft.js';
import { STONE, mat, plainMat, stoneMat, withOutline, woodMat } from '../materials/materials.js';
import { groundTex } from '../textures/textures.js';
export function blockMesh(ctx) {
  const g = G('block', () => {
    const body = N.softBox(1.46, 1.3, 1.46, { bevel: 0.12, seg: 5, noise, amp: 0.03, freq: 1.4 }); N.paint(body, (x, y, z, nx, ny) => new THREE.Color(0xffffff).multiplyScalar(0.8 + 0.2 * N.sat(y / 1.3 + 0.5)));
    const parts = [body];
    for (const sy of [-1, 1]) { const cap = N.softBox(1.6, 0.2, 1.6, { bevel: 0.07, seg: 4, noise, amp: 0.02 }); N.xform(cap, { t: [0, sy * 0.68, 0] }); N.paint(cap, () => new THREE.Color(sy > 0 ? 0xf4f0ff : 0xb8b4cc)); parts.push(cap); }
    for (let i = 0; i < 4; i++) { const inlay = []; for (let k = 0; k < 4; k++) { const d = N.softBox(0.56, 0.075, 0.07, { bevel: 0.02, seg: 2 }); N.xform(d, { t: [0, 0.245, 0] }); N.xform(d, { r: [0, 0, Math.PI / 4 + (k * Math.PI) / 2] }); inlay.push(d); } { const d = N.softBox(0.15, 0.15, 0.09, { bevel: 0.03, seg: 2 }); N.xform(d, { r: [0, 0, Math.PI / 4] }); inlay.push(d); } for (const d of inlay) { N.xform(d, { t: [0, 0, 0.735] }); N.xform(d, { r: [0, (i * Math.PI) / 2, 0] }); N.paint(d, () => 0xe8b04c); N.glow(d, 0.06); parts.push(d); } }
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(g, mat(ctx, 'blockstone', () => N.toon(ctx.atm, { vertexColors: true, map: groundTex('tile', STONE, 21), triplanar: 0.55, rim: 0.18, emissive: 0xffd070, outline: 0.018, outlineColor: 0x2c2a3c })))); m.castShadow = true; m.receiveShadow = true; return m;
}
export function plankMesh(ctx, len = 4.6) {
  const g = G('plank' + len, () => { const body = N.softBox(len, 0.34, 1.1, { bevel: 0.07, seg: 8, noise, amp: 0.02, freq: 2 }); N.paint(body, () => 0xffffff);
    const parts = [body]; for (const sx of [-1, 1]) { const ring = N.tube([[0, -0.2, -0.57], [0, 0.2, -0.57], [0, 0.2, 0.57], [0, -0.2, 0.57], [0, -0.2, -0.57]].map((p) => [p[0] + sx * (len / 2 - 0.5), p[1], p[2]]), 0.05, 5, { capStart: false, capEnd: false }); N.paint(ring, () => 0x5a4030); parts.push(ring); }
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(g, woodMat(ctx))); m.castShadow = true; m.receiveShadow = true; return m;
}
/** 岩嶂: a cluster of basalt columns veined with amber — a wall that drinks reactions */
export function bastionMesh(ctx) {
  const geo = G('bastion', () => { const parts = []; for (const [x, z, r, h] of [[0, 0, 0.5, 2.1], [-0.36, 0.26, 0.36, 1.6], [0.38, 0.2, 0.34, 1.75], [0.05, -0.38, 0.36, 1.45], [0.36, -0.3, 0.26, 1.15], [-0.4, -0.24, 0.28, 1.2]]) {
    const g = N.facet(new THREE.CylinderGeometry(r * 0.86, r, h, 6, 1).deleteAttribute('uv')); N.xform(g, { r: [0, x * 3 + z, 0] }); N.xform(g, { t: [x, h / 2 - 1.05, z] });
    N.paint(g, (px, py, pz) => { const t = N.sat((py + 1.05) / h), c = new THREE.Color(0x4a4658).lerp(new THREE.Color(0xa49cb4), t); if (Math.abs(((py * 2.3 + px * 3) % 1) - 0.5) < 0.07) c.set(0xffc24a); if (py > h - 1.05 - 0.05) c.set(0xffd070); return c; }); N.glow(g, (px, py) => (Math.abs(((py * 2.3 + px * 3) % 1) - 0.5) < 0.07 ? 0.8 : 0)); parts.push(g); }
    return N.merge(parts); });
  const m = withOutline(new THREE.Mesh(geo, mat(ctx, 'bastion', () => N.toon(ctx.atm, { vertexColors: true, emissive: 0xffc24a, rim: 0.4, rimColor: 0xfff0b0, outline: 0.015, spec: 0.3 })))); m.castShadow = true; m.receiveShadow = true; return m;
}
/** a sliding portcullis for indoor doorways */
export function gateMesh(ctx, w = 3.3, h = 2.9) {
  const parts = []; for (let i = 0; i < 6; i++) { const x = (i / 5 - 0.5) * (w - 0.3), bar = N.tube([[x, 0, 0], [x, h, 0]], (t) => 0.085, 6); N.paint(bar, shadeY(0x4a4660, 0x9a94b8, 0, h)); parts.push(bar); const tip = N.lathe([[0, 0], [0.13, 0.08], [0, 0.34]], 5); N.xform(tip, { r: [Math.PI, 0, 0] }); N.xform(tip, { t: [x, 0.02, 0] }); N.paint(tip, () => 0xe0b450); parts.push(tip); }
  for (const y of [0.55, h - 0.35]) { const beam = N.softBox(w, 0.24, 0.24, { bevel: 0.05, seg: 2 }); N.xform(beam, { t: [0, y, 0] }); N.paint(beam, () => 0xd8ac4c); parts.push(beam); }
  const m = withOutline(new THREE.Mesh(N.occlude(N.merge(parts)), plainMat(ctx, 'gate', { spec: 0.7, rim: 0.5 }))); m.castShadow = true; return m;
}
/** stone / rope bridge deck between two points (visual only). kind: 'stone' | 'wood' */
export function bridgeMesh(ctx, len, width = 2.2, kind = 'wood', rise = null, lean = 0) {
  const parts = [], n = Math.max(3, Math.round(len / 0.75)), up = rise || (() => 0), sn = Math.sin(lean), cs = Math.cos(lean);
  const bent = (g, t, y) => { const h = up(t), d = 0.4 / len, a = Math.atan2((up(Math.min(1, t + d)) - up(Math.max(0, t - d))) * cs, (Math.min(1, t + d) - Math.max(0, t - d)) * len); if (a) N.xform(g, { r: [0, 0, a] }); N.xform(g, { t: [(t - 0.5) * len + h * sn, y + h * cs, 0] }); };
  if (kind === 'wood') {
    // Deck coordinates before bending: the grain follows the long axis of each board, even on a sloping span.
    const half = width / 2, step = len / n, sag = (t) => -Math.sin(t * Math.PI) * len * 0.035, c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, board = N.softBox(step * 0.94, 0.16, width + noise.n2(i, 1.5) * 0.12, { bevel: 0.045, seg: 3, noise, amp: 0.014 });
      const p = board.attributes.position, uv = new Float32Array(2 * p.count), warm = 1 + noise.n2(i * 3.1, 1) * 0.19;
      for (let k = 0; k < p.count; k++) { uv[2 * k] = p.getZ(k) / width + 0.31 * i; uv[2 * k + 1] = p.getX(k) * 0.33 + i * 0.23; }
      board.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      N.paint(board, (x, y, z) => c.set(y < 0.03 ? 0x81432a : x < -step * 0.36 ? 0xfed496 : 0xdda469).multiplyScalar(warm * (Math.abs(z) > half - 0.24 ? 0.84 : 1)));
      const pieces = [board];
      for (const s of [-1, 1]) { const z = s * (half - 0.24); pieces.push(part(N.tube([[0, 0.04, z], [0, 0.105, z]], 0.056, 4, { capStart: false }), 0x73432f)); }
      const plank = N.merge(pieces); N.xform(plank, { r: [0, noise.n2(i, 3) * 0.025, 0] }); bent(plank, t, sag(t)); parts.push(plank);
    }
    for (const s of [-1, 1]) {
      const z = s * (half - 0.055), edge = (t, h) => [(t - 0.5) * len + up(t) * sn, sag(t) + up(t) * cs + h, z];
      // A low line follows each edge. The darker load-bearing rope is tucked below the planks.
      for (const top of [false, true]) {
        const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(edge(t, top ? 0.74 - 0.49 * Math.sin(t * Math.PI) : -0.075)); }
        parts.push(part(N.tube(pts, top ? 0.051 : 0.09, 4, { capStart: false, capEnd: false }), top ? 0xffcc7a : 0x714229));
      }
      for (const t of [0, 1]) {
        const post = N.lathe([[0.15, -0.34], [0.14, 0.14], [0.19, 0.19], [0.19, 0.28], [0.14, 0.32], [0.14, 0.56], [0.19, 0.61], [0.19, 0.79], [0.14, 0.83], [0.14, 0.93], [0, 0.93]], 6);
        part(post, (x, y, zz) => Math.hypot(x, zz) > 0.16 || y > 0.91 ? 0xffcf7b : 0xac6137); parts.push(post.translate(...edge(t, 0)));
      }
    }
    const wood = plainMat(ctx, 'deck', { map: groundTex('wood', ['#925330', '#f2ddbf', '#fff8e5', '#fffbda'], 22), rim: 0.16, outline: 0.013, outlineColor: 0x542d1b });
    const m = withOutline(new THREE.Mesh(N.occlude(N.merge(parts), { ground: false, cells: 60, reach: 0.12 }), wood)); m.castShadow = true; m.receiveShadow = true; return m;
  }
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, arch = Math.sin(t * Math.PI) * len * 0.05, g = N.softBox(len / n + 0.03, 0.5, width, { bevel: 0.08, seg: 3, noise, amp: 0.03 });
    const c = new THREE.Color(); N.paint(g, (x, y, z) => c.set(y < 0.15 ? 0xb0aebe : Math.abs(z) > width / 2 - 0.2 ? 0xffe1ac : 0xfffaff).multiplyScalar(1 + noise.n2(i * 3, 7) * 0.15));
    bent(g, t, arch - 0.25); parts.push(g);
  }
  const m = withOutline(new THREE.Mesh(N.occlude(N.merge(parts), { ground: false, cells: 50, reach: 0.12 }), stoneMat(ctx))); m.castShadow = true; m.receiveShadow = true; return m;
}
/** ruined pillar / arch pieces for scenery */
export function pillarMesh(ctx, h = 3.2, broken = 0.3) {
  // a broken shaft ends in a level break (chipped round the rim, never above it), so whatever is stood on it sits flush; `stand` is that height
  const whole = broken < 0.15, H = whole ? h : h * (1 - broken * 0.25), top = whole ? H + 0.19 : H, geo = G(`pillar${h}|${broken}`, () => {
  const prof = N.smoothPts(whole ? [[0, 0], [0.62, 0], [0.64, 0.16], [0.46, 0.3], [0.42, H * 0.5], [0.44, H - 0.3], [0.58, H - 0.14], [0.56, H], [0, H]] : [[0, 0], [0.62, 0], [0.64, 0.16], [0.46, 0.3], [0.42, H * 0.5], [0.43, H - 0.05], [0.4, H], [0, H]], 3);
  const g = N.lathe(prof, 10), p = g.attributes.position, y0 = H - 0.5 - broken * 0.5; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), r = Math.hypot(x, z), f = 1 + Math.cos(a * 8) * 0.04 * (y > 0.35 && y < H - 0.35 ? 1 : 0), cut = !whole && y > y0 && r > 0.3 ? Math.max(0, noise.n2(a * 2, 3 + h)) * 1.1 * broken * (y - y0) : 0; p.setXYZ(i, x * f, y - cut, z * f); }
  g.computeVertexNormals(); N.paint(g, (x, y) => new THREE.Color(0xffffff).multiplyScalar(0.8 + 0.2 * N.sat(y / h)));
  const parts = [g], pl = N.softBox(1.5, 0.3, 1.5, { bevel: 0.07, seg: 3, noise, amp: 0.03 }); N.xform(pl, { t: [0, 0.05, 0] }); N.paint(pl, () => new THREE.Color(0xd8d4e2)); parts.push(pl);
  if (broken < 0.15) { const ab = N.softBox(1.36, 0.26, 1.36, { bevel: 0.06, seg: 3, noise, amp: 0.03 }); N.xform(ab, { t: [0, h + 0.06, 0] }); N.paint(ab, () => new THREE.Color(0xf0ecf6)); parts.push(ab); }
  else for (let i = 0; i < 3; i++) { const rb = N.blob(0.26 + i * 0.05, 1, noise, 0.3, 1.5, [1, 0.7, 1], i * 5 + h); N.xform(rb, { t: [Math.cos(i * 2.2 + h) * (0.9 + i * 0.25), 0.12, Math.sin(i * 2.2 + h) * (0.9 + i * 0.25)] }); N.paint(rb, () => new THREE.Color(0xc4c0d0)); parts.push(N.facet(rb)); }   // fallen rubble
  for (let i = 0; i < 5; i++) { const a = i * 1.9 + h, y0 = 0.3 + (i / 5) * h * 0.55, iv = N.blob(0.2, 1, noise, 0.3, 2, [1.2, 0.6, 0.5], i * 3); N.xform(iv, { t: [Math.cos(a) * 0.46, y0, Math.sin(a) * 0.46] }); N.paint(iv, () => new THREE.Color(i % 2 ? 0x5a9a4a : 0x7cba58)); parts.push(iv); }   // creeping ivy
  return N.merge(parts); }, 0.85), m = withOutline(new THREE.Mesh(geo, stoneMat(ctx))); m.castShadow = true; m.receiveShadow = true; m.userData.stand = top; return m;
}
