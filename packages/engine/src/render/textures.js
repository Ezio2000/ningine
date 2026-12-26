// ningine/render/textures — the tools procedural textures are painted with (canvas → texture, layered painterly strokes, tileable noise)
// and the particle sprite atlas the particle system is built around. Named looks (grass, rock, leaves…) belong to an asset library.
import * as THREE from 'three';
import { RNG, TAU, lerp } from '../core/math.js';

export function canvasTexture(canvas, { repeat = true, mip = true, aniso = 2 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = aniso; t.needsUpdate = true; return t; // a top-down camera sees the ground at a blunt angle: 2 is enough
}
/** what a painted canvas comes to, for whoever has to match it or read relief out of it → tex.userData: mean ([r, g, b] of the whole), lum (its mean brightness), gain (stretches brightness about that mean to about ±0.5) */
export function measureTexture(tex) {
  const src = tex.image, n = 64, c = makeCanvas(n), x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingEnabled = false; x.drawImage(src, 0, 0, n, n); const d = x.getImageData(0, 0, n, n).data, m = [0, 0, 0], L = []; let l1 = 0, l2 = 0;
  for (let i = 0; i < d.length; i += 4) { m[0] += d[i]; m[1] += d[i + 1]; m[2] += d[i + 2]; const l = (d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1) / 255; L.push(l); l1 += l; l2 += l * l; }
  const k = L.length, lum = l1 / k, dev = Math.sqrt(Math.max(l2 / k - lum * lum, 1e-5)); Object.assign(tex.userData, { mean: m.map((v) => v / k / 255), lum, gain: 0.25 / dev }); return tex;
}
/**
 * Even out a tile's broad patches of light and dark (whatever is wider than about 1/cells of it; cells: a power of two), so that the eye finds nothing to count where it repeats.
 * What varies over such distances has to come from the world it is laid on.
 */
export function evenTile(canvas, cells = 8) {
  const n = canvas.width, ctx = canvas.getContext('2d'); let s = canvas; for (let k = n >> 1; k >= cells; k >>= 1) { const h = makeCanvas(k), x = h.getContext('2d', { willReadFrequently: k === cells }); x.drawImage(s, 0, 0, k, k); s = h; }   // (halved step by step: each is a true mean)
  const d = s.getContext('2d').getImageData(0, 0, cells, cells).data, mean = [0, 0, 0], m = cells + 2, pad = makeCanvas(m), px = pad.getContext('2d'), out = px.createImageData(m, m);
  for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) mean[c] += d[i + c] / (cells * cells);
  for (let y = 0; y < m; y++) for (let x = 0; x < m; x++) { const i = (((y - 1 + cells) % cells) * cells + ((x - 1 + cells) % cells)) * 4, o = (y * m + x) * 4; for (let c = 0; c < 3; c++) out.data[o + c] = Math.min(255, (127.5 * mean[c]) / Math.max(d[i + c], 1)); out.data[o + 3] = 255; }
  px.putImageData(out, 0, 0); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'overlay'; ctx.imageSmoothingEnabled = true; ctx.drawImage(pad, -n / cells, -n / cells, (n * m) / cells, (n * m) / cells); ctx.restore(); return canvas;   // (laid over it, middle grey changes nothing, lighter lifts, darker lowers)
}
export function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
const hex = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
export function rgba(c, a = 1) { const col = new THREE.Color(c); return `rgba(${(col.r * 255) | 0},${(col.g * 255) | 0},${(col.b * 255) | 0},${a})`; }
export function mixHex(a, b, t) { return '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString(); }

/** call draw(ctx,x,y) at wrapped copies so the result tiles seamlessly */
function wrapDraw(ctx, S, x, y, m, draw) {
  for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
    const px = x + ox * S, py = y + oy * S;
    if (px < -m || px > S + m || py < -m || py > S + m) continue;
    draw(px, py);
  }
}

/**
 * Painterly layered texture. layers: [{type, colors, count, size:[a,b], alpha:[a,b], angle, spread, ...}]
 * types: blotch | stroke | poly | chip (a hewn face: lit along its upper edges, dark along its lower ones — `light`, `dark`) | dot | crack | blade
 */
export function paintTexture(size, seed, base, layers) {
  const c = makeCanvas(size), ctx = c.getContext('2d'), rng = new RNG(seed), S = size;
  ctx.fillStyle = hex(base); ctx.fillRect(0, 0, S, S);
  for (const L of layers) {
    const n = L.count || 100, sz = L.size || [4, 10], al = L.alpha || [0.3, 0.7];
    for (let i = 0; i < n; i++) {
      const x = rng.next() * S, y = rng.next() * S, s = rng.range(sz[0], sz[1]) * (S / 256), a = rng.range(al[0], al[1]);
      const col = rng.pick(L.colors), ang = (L.angle ?? 0) + rng.range(-1, 1) * (L.spread ?? Math.PI);
      const seedI = rng.next() * 1e9;
      wrapDraw(ctx, S, x, y, s * 2.5, (px, py) => {
        const r2 = new RNG(seedI);
        ctx.save(); ctx.translate(px, py); ctx.rotate(ang); ctx.globalAlpha = a;
        if (L.type === 'blotch') {
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s); g.addColorStop(0, rgba(col, 1)); g.addColorStop(L.hard ?? 0.4, rgba(col, 0.7)); g.addColorStop(1, rgba(col, 0));
          ctx.fillStyle = g; ctx.scale(1, L.squash ?? 0.7); ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill();
        } else if (L.type === 'stroke') {
          ctx.strokeStyle = hex(col); ctx.lineWidth = s * (L.width ?? 0.25); ctx.lineCap = 'round';
          ctx.beginPath(); ctx.moveTo(-s, 0); ctx.quadraticCurveTo(0, r2.range(-1, 1) * s * (L.curve ?? 0.4), s, 0); ctx.stroke();
        } else if (L.type === 'blade') { // tapered grass-like dab
          ctx.fillStyle = hex(col); ctx.beginPath(); ctx.moveTo(-s * 0.18, 0); ctx.quadraticCurveTo(-s * 0.1, -s * 0.6, r2.range(-0.3, 0.3) * s, -s); ctx.quadraticCurveTo(s * 0.1, -s * 0.5, s * 0.18, 0); ctx.fill();
        } else if (L.type === 'poly') {
          const k = 4 + ((r2.next() * 3) | 0); ctx.fillStyle = hex(col); ctx.beginPath();
          for (let j = 0; j < k; j++) { const aa = (j / k) * TAU + r2.range(-0.3, 0.3), rr = s * r2.range(0.6, 1.0); const vx = Math.cos(aa) * rr, vy = Math.sin(aa) * rr * (L.squash ?? 0.75); j ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy); }
          ctx.closePath(); ctx.fill();
          if (L.edge) { ctx.globalAlpha = a * 0.8; ctx.strokeStyle = hex(L.edge); ctx.lineWidth = Math.max(1, s * 0.08); ctx.stroke(); }
        } else if (L.type === 'chip') {
          const k = 5 + ((r2.next() * 3) | 0), P = []; for (let j = 0; j < k; j++) { const aa = (j / k) * TAU + r2.range(-0.3, 0.3), rr = s * r2.range(0.6, 1.0); P.push([Math.cos(aa) * rr, Math.sin(aa) * rr * (L.squash ?? 0.75)]); }
          const g = ctx.createLinearGradient(0, -s * 0.7, 0, s * 0.7); g.addColorStop(0, mixHex(hex(col), hex(L.light), 0.34)); g.addColorStop(0.55, hex(col)); g.addColorStop(1, mixHex(hex(col), hex(L.dark), 0.36));
          ctx.fillStyle = g; ctx.beginPath(); P.forEach(([vx, vy], j) => (j ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy))); ctx.closePath(); ctx.fill(); ctx.lineCap = 'round';
          for (let j = 0; j < k; j++) { const [ax, ay] = P[j], [bx, by] = P[(j + 1) % k], up = (ax - bx) / (Math.hypot(bx - ax, by - ay) || 1); if (Math.abs(up) < 0.15) continue; ctx.globalAlpha = a * Math.min(1, Math.abs(up) * 1.1) * (up < 0 ? 0.85 : 0.7); ctx.strokeStyle = hex(up < 0 ? L.light : L.dark); ctx.lineWidth = Math.max(0.8, s * (up < 0 ? 0.055 : 0.08)); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); }
        } else if (L.type === 'dot') {
          ctx.fillStyle = hex(col); ctx.beginPath(); ctx.arc(0, 0, s, 0, TAU); ctx.fill();
        } else if (L.type === 'crack') {
          ctx.strokeStyle = hex(col); ctx.lineWidth = Math.max(0.8, s * 0.06); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(0, 0);
          let cx = 0, cy = 0, ca = 0; for (let j = 0; j < 6; j++) { ca += r2.range(-0.9, 0.9); cx += Math.cos(ca) * s * 0.35; cy += Math.sin(ca) * s * 0.35; ctx.lineTo(cx, cy); }
          ctx.stroke();
        }
        ctx.restore();
      });
    }
  }
  return c;
}

/** tileable fbm noise texture (RGBA: 3 octaves-sets + white) used for clouds, water, dissolve */
export function noiseTexture(size = 256, seed = 3) {
  // These are four independent fields. Premultiplying by the white-noise channel in a canvas would punch pinholes into the smooth ones.
  const d = new Uint8Array(size * size * 4);
  const layer = (per, sd) => { // periodic value noise lattice
    const r = new RNG(sd), g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r.next();
    return (u, v) => { const x = u * per, y = v * per, xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const a = g[(yi % per) * per + (xi % per)], b = g[(yi % per) * per + ((xi + 1) % per)], cc = g[((yi + 1) % per) * per + (xi % per)], dd = g[((yi + 1) % per) * per + ((xi + 1) % per)];
      return lerp(lerp(a, b, fx), lerp(cc, dd, fx), fy); };
  };
  const fbm = (base, sd) => { const ls = [layer(base, sd), layer(base * 2, sd + 1), layer(base * 4, sd + 2), layer(base * 8, sd + 3)]; return (u, v) => (ls[0](u, v) * 0.5 + ls[1](u, v) * 0.27 + ls[2](u, v) * 0.15 + ls[3](u, v) * 0.08); };
  const R = fbm(4, seed), G = fbm(8, seed + 10), B = fbm(16, seed + 20), rw = new RNG(seed + 99);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = ((size - 1 - y) * size + x) * 4;
    d[i] = R(u, v) * 255; d[i + 1] = G(u, v) * 255; d[i + 2] = B(u, v) * 255; d[i + 3] = 255 * rw.next();
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/** tileable ripples: R how far a point is from where two round waves meet (0: a web of fine lines runs there), G the waves themselves (1 at their crowns), B a finer web */
export function rippleTexture(size = 256, seed = 9) {
  const cells = (n, sd) => { const r = new RNG(sd), P = new Float32Array(n * n * 2); for (let i = 0; i < P.length; i++) P[i] = r.range(0.12, 0.88);
    return (x, y, o) => { const cx = Math.floor(x), cy = Math.floor(y); let a = 9, b = 9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = cx + i, gy = cy + j, k = ((((gy % n) + n) % n) * n + (((gx % n) + n) % n)) * 2, dx = gx + P[k] - x, dy = gy + P[k + 1] - y, q = dx * dx + dy * dy; if (q < a) { b = a; a = q; } else if (q < b) b = q; } o[0] = Math.sqrt(a); o[1] = Math.sqrt(b); }; };
  const broad = cells(6, seed), fine = cells(13, seed + 1), d = new Uint8Array(size * size * 4), o = [0, 0], q = (v) => Math.max(0, Math.min(255, v * 255));
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const u = x / size, v = y / size, U = u * TAU, V = v * TAU, wx = Math.sin(V * 2 + Math.sin(U) * 1.3) * 0.018 + Math.sin(V * 5 + U * 2) * 0.008, wy = Math.sin(U * 2 + Math.cos(V) * 1.5) * 0.018 + Math.sin(U * 5 - V * 3) * 0.008;   // (bent a little: no wave has a straight side)
    broad((u + wx) * 6, (v + wy) * 6, o); d[i] = q((o[1] - o[0]) * 1.5); d[i + 1] = q(1.05 - o[0] * 1.35); fine((u + wx) * 13, (v + wy) * 13, o); d[i + 2] = q((o[1] - o[0]) * 1.5); d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, size, size); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

/** Particle sprite atlas, four cells a row (names in particles.js: SPR). Every cell is a piece of something — a drop, a shard, a billow, a leaf.
 *  There is no bare light among them (no glow, no ring, no flare): what shines in this engine is the thing that burns, and it is as big as that thing. */
export function particleAtlas(cell = 128) {
  const S = cell * 4, ROWS = 8, c = makeCanvas(S, cell * ROWS), ctx = c.getContext('2d'), rng = new RNG(11);
  const at = (i, fn) => { ctx.save(); ctx.translate((i % 4) * cell + cell / 2, Math.floor(i / 4) * cell + cell / 2); ctx.beginPath(); ctx.rect(-cell / 2, -cell / 2, cell, cell); ctx.clip(); fn(cell / 2 - 3); ctx.restore(); };
  const rad = (r, stops) => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`); return g; };
  const W = '#fff', G = (a) => `rgba(255,255,255,${a})`, T = (v) => { const k = Math.round(v * 255); return `rgb(${k},${k},${k})`; }, poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };
  /** a tapering stroke: pts in units of r, w(t) its half width there (t: 0..1 along it) */
  const brush = (pts, w, r, fill) => { const n = pts.length - 1, L = [], R = []; for (let i = 0; i <= n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, k = w(i / n); L.push([(pts[i][0] - (dy / l) * k) * r, (pts[i][1] + (dx / l) * k) * r]); R.unshift([(pts[i][0] + (dy / l) * k) * r, (pts[i][1] - (dx / l) * k) * r]); } poly([...L, ...R], fill); };
  /** a closed curve through points */
  const smooth = (P) => { const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; ctx.beginPath(); ctx.moveTo(...mid(P[n - 1], P[0])); for (let i = 0; i < n; i++) ctx.quadraticCurveTo(...P[i], ...mid(P[i], P[(i + 1) % n])); ctx.closePath(); };
  /** a heap of round lobes [x, y, size], the furthest first: in shade underneath, each crowned with light (firm: how much of a lobe is solid; lo, hi: its shade and its light) */
  const billow = (r, lobes, firm, lo, hi = 1) => {
    for (const [x, y, k] of lobes) { ctx.save(); ctx.translate(x * r, y * r); ctx.fillStyle = rad(k * r, [[0, 1], [firm, 0.96], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore(); }
    ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = T(lo); ctx.fillRect(-r * 1.1, -r * 1.1, 2.2 * r, 2.2 * r); const c = (v, a) => { const q = Math.round(v * 255); return `rgba(${q},${q},${q},${a})`; };
    for (const [x, y, k] of lobes) { const disc = (g) => { ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x * r, y * r, k * r * 1.02, 0, TAU); ctx.fill(); }; const u = ctx.createRadialGradient(x * r, y * r, 0, x * r, y * r, k * r); u.addColorStop(0, c(lo, 0.6)); u.addColorStop(0.85, c(lo, 0.5)); u.addColorStop(1, c(lo, 0)); disc(u); const g = ctx.createRadialGradient((x - k * 0.2) * r, (y - k * 0.36) * r, 0, (x - k * 0.08) * r, (y - k * 0.14) * r, k * r * 0.95); g.addColorStop(0, c(hi, 1)); g.addColorStop(0.5, c(hi, 0.92)); g.addColorStop(0.8, c(hi, 0.35)); g.addColorStop(1, c(hi, 0)); disc(g); }
    ctx.globalCompositeOperation = 'source-over';
  };
  at(0, (r) => billow(r, [[0.1, -0.42, 0.44], [-0.3, -0.3, 0.38], [-0.52, 0.06, 0.34], [0.5, -0.06, 0.4], [0.02, 0.0, 0.54], [-0.3, 0.32, 0.38], [0.56, 0.32, 0.27], [0.2, 0.36, 0.42]], 0.84, 0.58));   // puff: a billow with a firm edge (steam, smoke, frost mist)
  at(1, (r) => { ctx.fillStyle = rad(r * 0.8, [[0, 1], [0.7, 1], [0.85, 0.5], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(2, (r) => { ctx.fillStyle = '#fff'; for (let k = 0; k < 2; k++) { ctx.save(); ctx.rotate(k * Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.08, -r * 0.08, r * (k ? 1 : 0.6), 0); ctx.quadraticCurveTo(r * 0.08, r * 0.08, 0, r); ctx.quadraticCurveTo(-r * 0.08, r * 0.08, -r * (k ? 1 : 0.6), 0); ctx.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -r); ctx.fill(); ctx.restore(); } ctx.fillStyle = rad(r * 0.5, [[0, 1], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(3, (r) => { const L = []; for (let i = 0; i < 7; i++) { const a = i * 2.4 + rng.range(-0.3, 0.3), d = i ? rng.range(0.24, 0.42) : 0; L.push([Math.cos(a) * d, Math.sin(a) * d, rng.range(0.4, 0.54)]); } billow(r, L.sort((a, b) => a[1] - b[1]), 0.3, 0.55, 0.85); });
  at(4, (r) => { const P = []; for (let k = 0; k < 72; k++) { const a = (k / 72) * TAU, q = 0.66 + 0.05 * Math.sin(2 * a + 0.4) + 0.045 * Math.sin(5 * a + 2.2) + 0.05 * Math.sin(8 * a + 4) * (0.5 + 0.5 * Math.sin(3 * a)) + 0.03 * Math.sin(13 * a + 1); P.push([Math.cos(a) * r * q, Math.sin(a) * r * q]); } const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.8); g.addColorStop(0, T(0.72)); g.addColorStop(0.72, T(0.82)); g.addColorStop(0.95, W); ctx.fillStyle = g; ctx.shadowColor = W; ctx.shadowBlur = r * 0.05; smooth(P); ctx.fill();
    ctx.fillStyle = W; for (const [x, y, k] of [[0.8, 0.26, 0.06], [-0.76, -0.4, 0.085], [0.24, -0.85, 0.055], [-0.52, 0.72, 0.075], [0.62, 0.68, 0.035], [-0.9, 0.12, 0.03]]) { ctx.beginPath(); ctx.arc(x * r, y * r, k * r, 0, TAU); ctx.fill(); } ctx.shadowBlur = 0; });   // splat: a blot with an uneven rim (a puddle, a sheet of ice, soot), deeper toward its middle
  at(5, (r) => { poly([[0, -r * 0.95], [r * 0.5, -r * 0.1], [r * 0.2, r * 0.9], [-r * 0.45, r * 0.3]], W); poly([[0, -r * 0.95], [r * 0.06, r * 0.02], [r * 0.2, r * 0.9], [-r * 0.45, r * 0.3]], T(0.62)); poly([[r * 0.06, r * 0.02], [r * 0.5, -r * 0.1], [r * 0.2, r * 0.9]], T(0.84)); });
  at(6, (r) => { const half = (k, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, -r * 0.92); ctx.bezierCurveTo(k * r * 0.8, -r * 0.5, k * r * 0.6, r * 0.5, 0, r * 0.9); ctx.fill(); }; half(-1, W); half(1, T(0.78)); brush([[0, 0.92], [0.02, 0.1], [0, -0.8]], (t) => 0.034 * (1 - t * 0.8), r, T(0.52)); for (const y of [0.42, 0.08, -0.26]) for (const k of [-1, 1]) brush([[0, y], [k * 0.22, y - 0.16], [k * 0.38, y - 0.3]], (t) => 0.016 * (1 - t), r, T(0.6)); });
  at(7, (r) => { ctx.fillStyle = T(0.86); ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.bezierCurveTo(r * 0.2, -r * 0.3, r * 0.6, 0, r * 0.6, r * 0.35); ctx.arc(0, r * 0.35, r * 0.6, 0, Math.PI); ctx.bezierCurveTo(-r * 0.6, 0, -r * 0.2, -r * 0.3, 0, -r * 0.95); ctx.fill(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = W; ctx.beginPath(); ctx.arc(-r * 0.1, r * 0.22, r * 0.5, 0, TAU); ctx.fill(); ctx.fillStyle = T(0.68); ctx.beginPath(); ctx.ellipse(r * 0.1, r * 0.72, r * 0.42, r * 0.2, -0.2, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; });
  at(8, (r) => { ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.1; for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate(k * TAU / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.9); ctx.moveTo(0, -r * 0.5); ctx.lineTo(r * 0.22, -r * 0.72); ctx.moveTo(0, -r * 0.5); ctx.lineTo(-r * 0.22, -r * 0.72); ctx.stroke(); ctx.restore(); } });
  at(9, (r) => { const tongue = (k, dx, dy) => { const X = (v) => (v * k + dx) * r, Y = (v) => (0.92 - (0.92 - v) * k + dy) * r; ctx.beginPath(); ctx.moveTo(X(0.1), Y(-0.98)); ctx.bezierCurveTo(X(0.06), Y(-0.6), X(0.62), Y(-0.38), X(0.58), Y(0.26)); ctx.bezierCurveTo(X(0.55), Y(0.7), X(0.28), Y(0.92), X(0), Y(0.92)); ctx.bezierCurveTo(X(-0.36), Y(0.92), X(-0.62), Y(0.66), X(-0.57), Y(0.24)); ctx.bezierCurveTo(X(-0.54), Y(0.0), X(-0.4), Y(-0.14), X(-0.42), Y(-0.44)); ctx.bezierCurveTo(X(-0.24), Y(-0.34), X(-0.16), Y(-0.2), X(-0.14), Y(-0.04)); ctx.bezierCurveTo(X(-0.02), Y(-0.36), X(-0.12), Y(-0.68), X(0.1), Y(-0.98)); };
    const g = ctx.createLinearGradient(0, r, 0, -r); g.addColorStop(0, T(0.72)); g.addColorStop(0.55, T(0.62)); g.addColorStop(1, 'rgba(120,120,120,0.25)'); ctx.fillStyle = g; tongue(1, 0, 0); ctx.fill(); const c = ctx.createLinearGradient(0, r, 0, -r * 0.5); c.addColorStop(0, W); c.addColorStop(0.6, W); c.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = c; tongue(0.66, 0.02, -0.06); ctx.fill(); });   // flame: a tongue with a second one licking up beside it, brightest low in its middle
  at(10, (r) => { const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.14, r, 0, 0, TAU); ctx.fill(); });
  at(11, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(r * 0.9, r * 0.2, r * 0.6, -r * 0.9, 0, -r * 0.55); ctx.bezierCurveTo(-r * 0.6, -r * 0.9, -r * 0.9, r * 0.2, 0, r * 0.9); ctx.fill(); });
  at(12, (r) => { ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; const fern = (len, w, depth) => { ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ctx.stroke(); if (depth > 0) for (const [t, a] of [[0.35, 0.9], [0.35, -0.9], [0.62, 0.8], [0.62, -0.8], [0.84, 0.7], [0.84, -0.7]]) { ctx.save(); ctx.translate(0, -len * t); ctx.rotate(a); fern(len * (0.52 - t * 0.3), w * 0.7, depth - 1); ctx.restore(); } }; for (let k = 0; k < 7; k++) { ctx.save(); ctx.rotate(k * TAU / 7 + rng.range(-0.2, 0.2)); ctx.globalAlpha = rng.range(0.7, 1); fern(r * rng.range(0.62, 0.95), r * 0.045, 2); ctx.restore(); } ctx.globalAlpha = 1; ctx.fillStyle = rad(r * 0.5, [[0, 0.5], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });   // frost: rime creeping outward in ferns
  at(13, (r) => { for (const [y, l, w, a] of [[-0.5, 0.8, 0.05, 0.8], [-0.08, 0.96, 0.075, 1], [0.38, 0.7, 0.045, 0.7]]) { const P = []; for (let i = 0; i <= 24; i++) { const t = i / 24; P.push([(-1 + 2 * t) * l, y + Math.sin(t * 3.4 + y * 4) * 0.13]); } ctx.globalAlpha = a; brush(P, (t) => w * Math.pow(Math.sin(Math.min(1, t * 0.8 + 0.02) * Math.PI), 1.2), r, W); } ctx.globalAlpha = 1; });   // gust: lines of moving air
  at(14, (r) => { const g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 0.9); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.85, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.38, r * 0.2, r * 0.11, -0.7, 0, TAU); ctx.fill(); });
  at(15, (r) => { const L = []; for (let i = 0; i < 5; i++) { const a = i * 2.6 + 0.4, d = i ? rng.range(0.16, 0.34) : 0; L.push([Math.cos(a) * d, Math.sin(a) * d, rng.range(0.32, 0.44)]); } billow(r, L.sort((a, b) => a[1] - b[1]), 0.55, 0.6, 0.92); });
  // ── second sheet: shapes that make each element read at a glance ──
  at(16, (r) => { ctx.strokeStyle = W; ctx.lineWidth = r * 0.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const o of [-0.3, 0.25]) { ctx.beginPath(); ctx.moveTo(-r * 0.6, (o - 0.25) * r); ctx.lineTo(0, (o + 0.3) * r); ctx.lineTo(r * 0.6, (o - 0.25) * r); ctx.stroke(); } });
  at(17, (r) => { brush([[0, 0.95], [0.08, 0.4], [0, -0.15]], (t) => 0.055 * (1 - t * 0.35), r, T(0.8)); for (const s of [1, -1]) { ctx.save(); ctx.translate(0, -r * 0.1); ctx.rotate(s * 0.75); ctx.fillStyle = s > 0 ? W : T(0.88); ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(s * r * 0.5, -r * 0.2, s * r * 0.45, -r * 0.8, 0, -r * 0.85); ctx.bezierCurveTo(-s * r * 0.2, -r * 0.6, -s * r * 0.15, -r * 0.2, 0, 0); ctx.fill(); brush([[0, 0], [s * 0.09, -0.36], [s * 0.02, -0.72]], (t) => 0.024 * (1 - t), r, T(0.62)); ctx.restore(); } });   // sprout: a stem and its first two leaves
  at(18, (r) => { const h = (k, s) => [Math.cos(k * TAU / 6 + 0.52) * r * s, Math.sin(k * TAU / 6 + 0.52) * r * s * 1.1]; poly([h(0, 0.8), h(1, 0.8), h(2, 0.8), h(3, 0.8), h(4, 0.8), h(5, 0.8)], T(0.62)); poly([h(4, 0.8), h(5, 0.8), h(0, 0.8), h(0, 0.34), h(5, 0.34), h(4, 0.34)], T(0.82)); poly([h(0, 0.34), h(1, 0.34), h(2, 0.34), h(3, 0.34), h(4, 0.34), h(5, 0.34)], W); poly([h(1, 0.8), h(2, 0.8), h(2, 0.34), h(1, 0.34)], T(0.5)); });   // facet: a cut gem
  at(19, (r) => { poly([[0, -r * 0.98], [r * 0.34, -r * 0.3], [r * 0.26, r * 0.95], [-r * 0.26, r * 0.95], [-r * 0.34, -r * 0.3]], T(0.75)); poly([[0, -r * 0.98], [r * 0.34, -r * 0.3], [r * 0.26, r * 0.95], [r * 0.04, r * 0.95], [0.02 * r, -r * 0.3]], W); poly([[0, -r * 0.98], [-r * 0.34, -r * 0.3], [-r * 0.12, -r * 0.2]], T(0.95)); });
  at(20, (r) => { const g = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 0.98); g.addColorStop(0, W); g.addColorStop(0.55, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0.05)'); for (let k = 0; k < 3; k++) { const P = []; for (let i = 0; i <= 34; i++) { const t = i / 34, a = k * TAU / 3 + t * 3.6, q = 0.08 + t * 0.88; P.push([Math.cos(a) * q, Math.sin(a) * q]); } brush(P, (t) => 0.095 * Math.min(1, t * 7 + 0.25) * Math.pow(1 - t, 0.75), r, g); } });
  at(21, (r) => { ctx.fillStyle = W; ctx.beginPath(); ctx.arc(0, r * 0.25, r * 0.95, Math.PI * 1.12, Math.PI * 1.88); ctx.arc(0, r * 0.62, r * 0.98, Math.PI * 1.8, Math.PI * 1.2, true); ctx.closePath(); ctx.fill(); });
  at(22, (r) => { ctx.strokeStyle = W; ctx.lineJoin = 'miter'; ctx.lineCap = 'round'; const z = (pts, w) => { ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r))); ctx.stroke(); }; ctx.shadowColor = W; ctx.shadowBlur = r * 0.18; z([[0.05, -0.96], [-0.22, -0.45], [0.16, -0.3], [-0.12, 0.2], [0.2, 0.32], [-0.02, 0.96]], r * 0.11); z([[0.16, -0.3], [0.52, -0.05], [0.4, 0.22], [0.7, 0.5]], r * 0.06); z([[-0.12, 0.2], [-0.5, 0.42], [-0.44, 0.7]], r * 0.05); ctx.shadowBlur = 0; });
  at(23, (r) => { for (let i = 0; i < 14; i++) { const t = i / 13, x = Math.sin(t * 5.2) * r * 0.3 * (0.4 + t), y = r * (0.8 - t * 1.55), rr = r * (0.34 - t * 0.2); ctx.save(); ctx.translate(x, y); ctx.fillStyle = rad(rr, [[0, 0.42], [0.6, 0.22], [1, 0]]); ctx.fillRect(-rr, -rr, 2 * rr, 2 * rr); ctx.restore(); } });
  at(24, (r) => { ctx.fillStyle = W; for (let k = 0; k < 9; k++) { ctx.save(); ctx.rotate(k * TAU / 9 + 0.2); const l = r * (0.78 + (k % 3) * 0.08); ctx.beginPath(); ctx.moveTo(0, -l); ctx.bezierCurveTo(r * 0.12, -l * 0.7, r * 0.16, -r * 0.42, 0, -r * 0.34); ctx.bezierCurveTo(-r * 0.16, -r * 0.42, -r * 0.12, -l * 0.7, 0, -l); ctx.fill(); ctx.beginPath(); ctx.arc(0, -l - r * 0.02, r * 0.05, 0, TAU); ctx.fill(); ctx.restore(); } const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 0.45); g.addColorStop(0, G(0)); g.addColorStop(0.75, G(0.8)); g.addColorStop(1, G(0)); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(25, (r) => { ctx.fillStyle = W; for (let k = 0; k < 2; k++) { ctx.save(); ctx.rotate(k * Math.PI / 2); const l = r * (k ? 0.5 : 0.98); ctx.beginPath(); ctx.moveTo(0, -l); ctx.quadraticCurveTo(r * 0.035, 0, 0, l); ctx.quadraticCurveTo(-r * 0.035, 0, 0, -l); ctx.lineTo(r * 0.05, 0); ctx.lineTo(0, l); ctx.lineTo(-r * 0.05, 0); ctx.closePath(); ctx.fill(); ctx.restore(); } ctx.fillStyle = rad(r * 0.3, [[0, 1], [0.4, 0.6], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(26, (r) => { ctx.strokeStyle = W; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.moveTo(-r * 0.1, r * 0.95); ctx.bezierCurveTo(-r * 0.7, r * 0.3, r * 0.75, r * 0.05, r * 0.2, -r * 0.5); ctx.bezierCurveTo(-r * 0.1, -r * 0.8, -r * 0.5, -r * 0.5, -r * 0.25, -r * 0.3); ctx.stroke(); ctx.fillStyle = W; for (const [x, y, a] of [[-0.36, 0.5, -1], [0.42, 0.12, 0.9], [0.3, -0.42, 0.4], [-0.02, 0.24, -2.2]]) { ctx.save(); ctx.translate(x * r, y * r); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.2, -r * 0.16, r * 0.4, 0); ctx.quadraticCurveTo(r * 0.2, r * 0.16, 0, 0); ctx.fill(); ctx.restore(); } });
  at(27, (r) => { for (let k = 0; k < 5; k++) { ctx.save(); ctx.rotate(k * TAU / 5); ctx.fillStyle = k % 2 ? T(0.88) : W; ctx.beginPath(); ctx.moveTo(0, -r * 0.12); ctx.bezierCurveTo(r * 0.5, -r * 0.4, r * 0.36, -r * 1.0, 0, -r * 0.9); ctx.bezierCurveTo(-r * 0.36, -r * 1.0, -r * 0.5, -r * 0.4, 0, -r * 0.12); ctx.fill(); ctx.restore(); } ctx.fillStyle = T(0.6); ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, TAU); ctx.fill(); });
  at(28, (r) => { for (let k = 0; k < 7; k++) { let a = k * TAU / 7 + rng.range(-0.25, 0.25), x = 0, y = 0; const P = [[0, 0]], n = 5; for (let i = 1; i <= n; i++) { a += rng.range(-0.55, 0.55); const l = rng.range(0.14, 0.23); x += Math.cos(a) * l; y += Math.sin(a) * l; P.push([x, y]); } brush(P, (t) => 0.04 * (1 - t) + 0.004, r, W); if (k % 3 !== 1) { const [bx, by] = P[2], b = a + (k & 1 ? 1.0 : -1.0); brush([[bx, by], [bx + Math.cos(b) * 0.13, by + Math.sin(b) * 0.13], [bx + Math.cos(b + 0.3) * 0.27, by + Math.sin(b + 0.3) * 0.27]], (t) => 0.02 * (1 - t) + 0.002, r, W); } } });   // crack: fissures that run out to nothing
  at(29, (r) => { ctx.strokeStyle = W; for (const [k, w, a] of [[0.92, 0.05, 1], [0.66, 0.035, 0.7], [0.4, 0.025, 0.45]]) { ctx.globalAlpha = a; ctx.lineWidth = r * w; ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; });
  at(30, (r) => { poly([[-0.1 * r, -0.9 * r], [0.6 * r, -0.55 * r], [0.9 * r, 0.1 * r], [0.45 * r, 0.85 * r], [-0.5 * r, 0.8 * r], [-0.9 * r, 0.05 * r], [-0.65 * r, -0.6 * r]], T(0.6)); poly([[-0.1 * r, -0.9 * r], [0.6 * r, -0.55 * r], [0.15 * r, -0.05 * r], [-0.65 * r, -0.6 * r]], W); poly([[0.6 * r, -0.55 * r], [0.9 * r, 0.1 * r], [0.45 * r, 0.85 * r], [0.15 * r, -0.05 * r]], T(0.82)); });
  at(31, (r) => { const dab = (x, y, a, l, w, k) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1, w / l); ctx.fillStyle = rad(l, [[0, k], [0.55, k * 0.7], [1, 0]]); ctx.fillRect(-l, -l, 2 * l, 2 * l); ctx.restore(); };
    for (let i = 0; i < 15; i++) { const a = rng.next() * TAU, d = r * rng.range(0.3, 0.62); dab(Math.cos(a) * d, Math.sin(a) * d, a + rng.range(-0.5, 0.5), r * rng.range(0.22, 0.42), r * rng.range(0.1, 0.2), rng.range(0.22, 0.45)); } for (let i = 0; i < 12; i++) { const a = rng.next() * TAU, d = r * Math.sqrt(rng.next()) * 0.42, k = r * rng.range(0.2, 0.42); dab(Math.cos(a) * d, Math.sin(a) * d, 0, k, k * 0.9, rng.range(0.35, 0.6)); }
    ctx.fillStyle = W; for (let i = 0; i < 46; i++) { const a = rng.next() * TAU, d = r * rng.range(0.42, 0.95); ctx.globalAlpha = rng.range(0.25, 0.7); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, r * rng.range(0.008, 0.026), 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { const a = i * 2.4 + 1, d = r * rng.range(0.2, 0.62), k = r * rng.range(0.07, 0.16); ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.fillStyle = rad(k, [[0, 0.4], [1, 0]]); ctx.fillRect(-k, -k, 2 * k, 2 * k); ctx.restore(); } ctx.globalCompositeOperation = 'source-over'; });   // scorch: soot thick in the middle, thinning out in tongues and specks, with bare patches in it
  // (a canvas forgets the colour of what cannot be seen, and leaves it black: read between two pixels, every edge would be dirty)
  const img = ctx.getImageData(0, 0, S, cell * ROWS), d = img.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 6) d[i] = d[i + 1] = d[i + 2] = 255;
  const tex = new THREE.DataTexture(d, S, cell * ROWS); tex.flipY = true; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 2; tex.needsUpdate = true; tex.userData.rows = ROWS; return tex;
}
