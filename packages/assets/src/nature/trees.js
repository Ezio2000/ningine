// Trees — trunk, canopy lobes and leaf cards for six archetypes (broadleaf, pine, blossom, dead, palm, bush), and colossal roots.
import * as N from 'ningine';
const { THREE } = N;
import { TAU } from '../craft.js';
import { blob, tube, merge, paint, xform, smoothPts, lathe, lerp, RNG } from 'ningine';
const pnoise = new N.Noise(303);
const vnoise = new N.Noise(41);
export const leafStyle = (kind) => kind === 'pine' ? 'pine' : kind === 'palm' ? 'frond' : kind === 'blossom' ? 'petal' : 'round';

// ───────────────────────── trees ─────────────────────────
/** solid, softly lumpy canopy masses painted in three cel tones (deep underside → body → sun-struck crown) */
export function lobeGeometry(blobs, rng, colors = [0x2e7d4a, 0x58b356, 0xa6dd6a], flat = 0, detail = 2) {
  const geos = [], cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cC = new THREE.Color(colors[2]), c = new THREE.Color();
  let minY = Infinity, maxY = -Infinity; for (const b of blobs) { minY = Math.min(minY, b[1] - b[3]); maxY = Math.max(maxY, b[1] + b[3]); }
  for (const [bx, by, bz, br] of blobs) {
    const g = blob(br * 0.93, detail, vnoise, 0.2, 1.5 / br, [1, 0.84 - flat * 0.3, 1], rng.next() * 50); xform(g, { r: [0, rng.next() * 6, 0] }); xform(g, { t: [bx, by, bz] });
    paint(g, (x, y, z, nx, ny) => { const hgt = (y - minY) / (maxY - minY), n = vnoise.n3(x * 1.1, y * 1.1, z * 1.1), t = ny * 0.55 + hgt * 0.75 + n * 0.35 - 0.2; return t < 0.28 ? c.copy(cA) : t < 0.78 ? c.copy(cA).lerp(cB, 0.55 + 0.45 * Math.min(1, (t - 0.28) * 4)) : c.copy(cB).lerp(cC, Math.min(1, (t - 0.78) * 3.5)); });
    geos.push(g);
  }
  const g = merge(geos); g.deleteAttribute('uv'); return g;
}
/** conifer: stacked skirts of boughs, each a star of long and short ones that droop at their tips, dark underneath and light where they reach out */
function pineTiers(rng, h, colors, detail = 2, snow = false) {
  const geos = [], cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cC = new THREE.Color(colors[2]), c = new THREE.Color(), n = detail > 1 ? 7 : 5;
  const needles = new THREE.Color(0x265564), ice = new THREE.Color(0xfff8ec), boughs = [], m = detail > 1 ? 32 : 12;
  const rows = [[0.36, 0.30], [0.76, 0.68]];
  if (snow) rows.push([0.91, 0.80, true], [0.91, 0.88, true]);   // lip of the snowcap, then its underside
  rows.push([1, 1]);
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), top = h * (0.44 + 0.70 * t), r = (1.62 - 1.24 * Math.pow(t, 0.9)) * rng.range(0.94, 1.06), hh = 1.55 - 0.62 * t, ph = rng.next() * 6, pos = [0, top, 0], idx = [];
    // Only the rigid boughs determine clearance. Neither the soft split tips nor a layer of snow can shift a placement.
    boughs.push(...pos);
    for (const [u, dy, cap] of rows) for (let k = 0; k < m; k++) {
      const j = detail > 1 ? k * 0.5 : k, split = j % 1 !== 0, a = (k / m) * TAU + ph, jitter = vnoise.n2(j * 3.3, i * 7.1);
      const long = split ? 0.90 + jitter * 0.15 : j % 2 ? 1 : 0.74, f = u < 0.5 ? 1 : 1 + (long - 1) * (u < 0.9 ? 0.55 : 1) + jitter * 0.12 * u;
      const droop = u < 0.9 ? 0 : split ? 0.04 + jitter * 0.19 : j % 2 ? 0.17 : -0.04;
      // Snow settles in uneven clumps, occasionally leaving a longer spray of needles exposed.
      const drift = cap ? vnoise.n2(Math.cos(a) * 2.8, Math.sin(a) * 2.8 + i * 7) : 0;
      const d = dy + droop + (cap ? jitter * 0.16 + drift * 0.18 - 0.05 : 0), reach = r * u * f * (1 + drift * 0.23);
      const x = Math.cos(a) * reach, y = top - hh * d, z = Math.sin(a) * reach;
      pos.push(x, y, z); if (!split && !cap) boughs.push(x, y, z);
    }
    const under = pos.length / 3, edge = under - m; pos.push(0, top - hh * 0.52, 0); boughs.push(0, top - hh * 0.52, 0);
    for (let k = 0; k < m; k++) {
      const q = (k + 1) % m; idx.push(0, 1 + q, 1 + k);
      for (let w = 0; w < rows.length - 1; w++) { const a = 1 + w * m + k, b = 1 + w * m + q, d = a + m, e = b + m; idx.push(a, b, d, b, e, d); }
      idx.push(under, edge + k, edge + q);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    paint(g, (x, y, z, nx, ny, nz, k) => {
      if (k === under) return c.copy(snow ? needles : cA).multiplyScalar(0.55);
      const rr = Math.hypot(x, z) / r, fleck = vnoise.n3(x * 2, y * 2, z * 2), row = Math.floor((k - 1) / m);
      if (snow) {
        if (row >= 3) return c.copy(needles).lerp(cB, N.sat((row === 3 ? 0.08 : 0.38) + fleck * 0.42));
        const frost = N.sat(0.02 + rr * 0.68 + fleck * 0.47 + t * 0.38 + ny * 0.18);
        return c.copy(cB).lerp(cC, frost).lerp(ice, 0.36 * frost);
      }
      const v = N.sat(rr * 0.72 + ny * 0.18 + fleck * 0.28 + t * 0.22);
      return v < 0.5 ? c.copy(cA).lerp(cB, v * 2) : c.copy(cB).lerp(cC, (v - 0.5) * 2);
    }); geos.push(g);
  }
  return { lobes: merge(geos), branches: new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(boughs, 3)) };
}

/** fluffy canopy geometry: leaf cards scattered over blobs with spherical normals. blobs: [[x,y,z,r],...] */
export function canopyGeometry(blobs, rng, { cards = 46, cardSize = 0.62, colors = [0x2e7d4a, 0x58b356, 0xa6dd6a], flat = 0 } = {}) {
  const pos = [], nor = [], uv = [], col = [], idx = []; const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), cC = new THREE.Color(colors[2]), c = new THREE.Color();
  let minY = Infinity, maxY = -Infinity; for (const b of blobs) { minY = Math.min(minY, b[1] - b[3]); maxY = Math.max(maxY, b[1] + b[3]); }
  const up = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), d = new THREE.Vector3();
  for (const [bx, by, bz, br] of blobs) {
    const n = Math.round(cards * br * br), phase = rng.next();
    for (let i = 0; i < n; i++) {
      // A jittered spiral keeps the top of each crown covered, even on low-detail trees.
      const th = (phase + rng.range(-0.025, 0.025)) * TAU + i * 2.39996, cy = lerp(-0.47, 1, (i + rng.next()) / n), sr = Math.sqrt(1 - cy * cy);
      d.set(Math.cos(th) * sr, cy * (1 - flat), Math.sin(th) * sr).normalize();
      const rr = br * rng.range(0.93, 1.05), px = bx + d.x * rr, py = by + d.y * rr * (0.92 - flat * 0.5), pz = bz + d.z * rr, s = cardSize * br * rng.range(0.78, 1.25);
      // card roughly tangent to the sphere, tilted randomly; normal = sphere direction (soft shading)
      up.set(rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)).normalize(); t1.crossVectors(d, up).normalize(); t2.crossVectors(d, t1).normalize();
      t1.addScaledVector(d, rng.range(-0.3, 0.3)).normalize(); t2.addScaledVector(d, rng.range(-0.3, 0.3)).normalize();   // (nearly along the crown: a card that stands out of it is seen edge on)
      const base = pos.length / 3, hgt = (py - minY) / (maxY - minY), shade = N.sat(hgt * 0.60 + d.y * 0.36 + rng.range(-0.19, 0.20));
      c.copy(cA).lerp(cB, Math.min(1, shade * 2)); if (shade > 0.50) c.lerp(cC, (shade - 0.50) * 2);
      c.multiplyScalar(0.97 + 0.19 * shade);
      for (const [su, sv] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        pos.push(px + (t1.x * su + t2.x * sv) * s, py + (t1.y * su + t2.y * sv) * s, pz + (t1.z * su + t2.z * sv) * s);
        nor.push(d.x, d.y + 0.25, d.z); uv.push(su * 0.5 + 0.5, sv * 0.5 + 0.5); col.push(c.r, c.g, c.b);
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
/** trunk with bend, root flare and a few branches; returns painted geometry */
export function trunkGeometry(rng, { h = 3, r = 0.28, bend = 0.5, branches = 2, colors = [0x5b4036, 0x8a6a52], seg = 7 } = {}) {
  const bx = rng.range(-bend, bend), bz = rng.range(-bend, bend);
  const spine = smoothPts([[0, -0.3, 0], [bx * 0.15, h * 0.3, bz * 0.15], [bx * 0.6, h * 0.65, bz * 0.6], [bx, h, bz]], 3);
  const geos = [tube(spine, (t) => r * (1 + Math.pow(1 - t, 6) * 1.1) * lerp(1, 0.5, t), seg, { capStart: false })];
  const tips = [[bx, h, bz]];
  for (let i = 0; i < branches; i++) {
    const t = rng.range(0.5, 0.8), a = rng.next() * TAU, len = h * rng.range(0.3, 0.5), sp = spine[Math.floor(t * (spine.length - 1))];
    const e = [sp[0] + Math.cos(a) * len * 0.8, sp[1] + len * 0.6, sp[2] + Math.sin(a) * len * 0.8];
    geos.push(tube(smoothPts([sp, [lerp(sp[0], e[0], 0.5), sp[1] + len * 0.15, lerp(sp[2], e[2], 0.5)], e], 3), (u) => r * lerp(0.45, 0.18, u), 5, { capStart: false })); tips.push(e);
  }
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + rng.next(), l = r * rng.range(2.4, 3.4); geos.push(tube(smoothPts([[Math.cos(a) * r * 0.5, h * 0.2, Math.sin(a) * r * 0.5], [Math.cos(a) * r * 1.3, 0.12, Math.sin(a) * r * 1.3], [Math.cos(a) * l, -0.22, Math.sin(a) * l]], 3), (u) => r * lerp(0.5, 0.14, u), 5, { capStart: false })); }   // buttress roots
  const g = merge(geos), cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color();
  paint(g, (x, y, z, nx) => c.copy(cA).lerp(cB, Math.min(1, Math.max(0, nx * 0.5 + 0.5 + Math.sin(y * 9 + x * 5) * 0.15))));
  g.userData.tips = tips; return g;
}

/**
 * Tree archetype → {trunk, lobes, leaves} for drawing, with optional branch positions for clearance. kinds: broadleaf | pine | blossom | dead | palm | bush
 */
export function makeTree(kind, seed, opt = {}) {
  const rng = new RNG(seed); let trunk, blobs = [], canopyOpt = {};
  if (kind === 'pine') {
    const h = opt.h ?? rng.range(4.5, 6.5);
    trunk = trunkGeometry(rng, { h: h * 0.9, r: 0.22, bend: 0.15, branches: 0, colors: opt.bark || [0x4a362e, 0x7a5a48] });
    for (let i = 0; i < 5; i++) { const t = i / 4; blobs.push([rng.range(-0.1, 0.1), lerp(h * 0.38, h * 1.02, t), rng.range(-0.1, 0.1), lerp(1.45, 0.45, t)]); }
    canopyOpt = { cards: 30, cardSize: 0.5, flat: 0.45, colors: opt.leaf || [0x174a40, 0x2b7a54, 0x74bc7a] };
  } else if (kind === 'bush') {
    trunk = null; const n = 2 + ((rng.next() * 2) | 0); for (let i = 0; i < n; i++) blobs.push([rng.range(-0.5, 0.5), rng.range(0.35, 0.6), rng.range(-0.5, 0.5), rng.range(0.5, 0.8)]);
    canopyOpt = { cards: 32, cardSize: 0.92, colors: opt.leaf || [0x16534a, 0x489551, 0xd2e952] };
  } else if (kind === 'dead') {
    trunk = trunkGeometry(rng, { h: opt.h ?? rng.range(2.5, 4), r: 0.24, bend: 0.9, branches: 4, colors: opt.bark || [0x2e2428, 0x5a4648] });
  } else if (kind === 'palm') {
    const h = opt.h ?? rng.range(4, 5.5); trunk = trunkGeometry(rng, { h, r: 0.2, bend: 1.2, branches: 0, colors: opt.bark || [0x6b5540, 0xa58a62] });
    const tip = trunk.userData.tips[0]; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; blobs.push([tip[0] + Math.cos(a) * 0.9, tip[1] - 0.05, tip[2] + Math.sin(a) * 0.9, 0.62]); } blobs.push([tip[0], tip[1] + 0.25, tip[2], 0.6]);
    canopyOpt = { cards: 34, cardSize: 0.75, flat: 0.6, colors: opt.leaf || [0x2f7a4a, 0x5fc060, 0xc8ee7a] };
  } else { // broadleaf / blossom
    const h = opt.h ?? rng.range(2.8, 4.2); trunk = trunkGeometry(rng, { h, r: opt.r ?? 0.3, bend: 0.7, branches: 2, colors: opt.bark || [0x5b4036, 0x8f6d55] });
    for (const t of trunk.userData.tips) blobs.push([t[0], t[1] + 0.5, t[2], rng.range(1.25, 1.75) * (opt.canopy ?? 1)]);
    const n = 2 + ((rng.next() * 3) | 0), tp = trunk.userData.tips[0];
    for (let i = 0; i < n; i++) { const a = rng.next() * TAU, d = rng.range(0.9, 1.6); blobs.push([tp[0] + Math.cos(a) * d, tp[1] + rng.range(0.1, 1.2), tp[2] + Math.sin(a) * d, rng.range(0.9, 1.3) * (opt.canopy ?? 1)]); }
    canopyOpt = { cards: 24, cardSize: 0.74, colors: opt.leaf || (kind === 'blossom' ? [0x9f3869, 0xff679d, 0xffb7d0] : [0x114e43, 0x488f47, 0xc7e850]) };
  }
  let lobes = null, leaves = null, branches = null;
  const far = opt.lobeDetail === 1;
  if (kind === 'pine') {
    ({ lobes, branches } = pineTiers(rng, opt.h ?? 5.5, canopyOpt.colors, opt.lobeDetail ?? 2, opt.snow));
    N.occlude(lobes, { strength: 0.7, reach: 0.16, ground: false });
  } else if (blobs.length) {
    lobes = lobeGeometry(blobs, rng, canopyOpt.colors, canopyOpt.flat ?? 0, opt.lobeDetail ?? 2); leaves = canopyGeometry(blobs.map((b) => [b[0], b[1], b[2], b[3] * 0.98]), rng, { ...canopyOpt, cards: (canopyOpt.cards ?? 30) * (far ? 0.28 : 1.55), cardSize: (canopyOpt.cardSize ?? 0.58) * (far ? 0.8 : 0.56) });
    N.occlude(leaves, { strength: 0.75, reach: 0.22, ground: false, by: lobes }); N.occlude(lobes, { strength: 0.85, reach: 0.22, ground: false });   // where two masses of leaves meet it is dark
  }
  if (trunk) N.occlude(trunk, { strength: 0.6 });
  return { trunk, leaves, lobes, blobs, branches };
}

/** colossal root / branch along a path; r0→r1 radius */
export function rootGeo(pts, r0 = 1.4, r1 = 0.5, colors = [0x4a3426, 0xa07c58]) {
  const g = N.tube(N.smoothPts(pts, 5), (t) => N.lerp(r0, r1, t) * (1 + Math.sin(t * 17) * 0.06), 9, { capStart: false }), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const n = pnoise.n3(p.getX(i) * 0.6, p.getY(i) * 0.6, p.getZ(i) * 0.6) * 0.22; p.setXYZ(i, p.getX(i) + n, p.getY(i) + n, p.getZ(i) + n); } g.computeVertexNormals();
  const cA = new THREE.Color(colors[0]), cB = new THREE.Color(colors[1]), c = new THREE.Color(); N.paint(g, (x, y, z, nx, ny) => c.copy(cA).lerp(cB, N.sat(ny * 0.5 + 0.5 + pnoise.n3(x * 1.5, y * 1.5, z * 1.5) * 0.3))); return g;
}
