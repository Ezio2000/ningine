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
 * types: blotch | stroke | poly | dot | crack | blade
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
  const c = makeCanvas(size), ctx = c.getContext('2d'), img = ctx.createImageData(size, size), d = img.data;
  const layer = (per, sd) => { // periodic value noise lattice
    const r = new RNG(sd), g = new Float32Array(per * per); for (let i = 0; i < g.length; i++) g[i] = r.next();
    return (u, v) => { const x = u * per, y = v * per, xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
      const a = g[(yi % per) * per + (xi % per)], b = g[(yi % per) * per + ((xi + 1) % per)], cc = g[((yi + 1) % per) * per + (xi % per)], dd = g[((yi + 1) % per) * per + ((xi + 1) % per)];
      return lerp(lerp(a, b, fx), lerp(cc, dd, fx), fy); };
  };
  const fbm = (base, sd) => { const ls = [layer(base, sd), layer(base * 2, sd + 1), layer(base * 4, sd + 2), layer(base * 8, sd + 3)]; return (u, v) => (ls[0](u, v) * 0.5 + ls[1](u, v) * 0.27 + ls[2](u, v) * 0.15 + ls[3](u, v) * 0.08); };
  const R = fbm(4, seed), G = fbm(8, seed + 10), B = fbm(16, seed + 20), rw = new RNG(seed + 99);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size, i = (y * size + x) * 4;
    d[i] = R(u, v) * 255; d[i + 1] = G(u, v) * 255; d[i + 2] = B(u, v) * 255; d[i + 3] = 255 * rw.next();
  }
  ctx.putImageData(img, 0, 0); return canvasTexture(c, { aniso: 1 }); // smooth noise, read by every lit pixel
}

/** Particle silhouettes in SPR order. Ground washes have broken edges and no luminous border. */
export function particleAtlas(cell = 128) {
  const S = cell * 4, ROWS = 8, c = makeCanvas(S, cell * ROWS), ctx = c.getContext('2d'), rng = new RNG(11);
  const at = (i, fn) => { ctx.save(); ctx.translate((i % 4) * cell + cell / 2, Math.floor(i / 4) * cell + cell / 2); ctx.beginPath(); ctx.rect(-cell / 2, -cell / 2, cell, cell); ctx.clip(); fn(cell / 2 - 3); ctx.restore(); };
  const rad = (r, stops) => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`); return g; };
  at(0, (r) => {
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.moveTo(-0.34 * r, -0.36 * r); ctx.lineTo(0.1 * r, -0.66 * r); ctx.lineTo(0.5 * r, 0.16 * r);
    ctx.lineTo(-0.3 * r, 0.43 * r); ctx.closePath(); ctx.fill();
  });
  at(1, (r) => { ctx.fillStyle = rad(r * 0.8, [[0, 1], [0.7, 1], [0.85, 0.5], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(2, (r) => { ctx.fillStyle = '#fff'; for (let k = 0; k < 2; k++) { ctx.save(); ctx.rotate(k * Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.08, -r * 0.08, r * (k ? 1 : 0.6), 0); ctx.quadraticCurveTo(r * 0.08, r * 0.08, 0, r); ctx.quadraticCurveTo(-r * 0.08, r * 0.08, -r * (k ? 1 : 0.6), 0); ctx.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -r); ctx.fill(); ctx.restore(); } ctx.fillStyle = rad(r * 0.5, [[0, 1], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(3, (r) => { for (let i = 0; i < 9; i++) { const a = rng.next() * TAU, d = rng.next() * r * 0.45, rr = r * rng.range(0.3, 0.5); ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.fillStyle = rad(rr, [[0, 0.55], [0.6, 0.35], [1, 0]]); ctx.fillRect(-rr, -rr, 2 * rr, 2 * rr); ctx.restore(); } });
  at(4, (r) => {
    ctx.fillStyle = '#fff'; ctx.beginPath();
    for (let i = 0; i < 38; i++) {
      const a = TAU * i / 38, d = r * (0.78 + 0.09 * Math.cos(3 * a) + 0.06 * Math.sin(7 * a) + 0.05 * Math.sin(11 * a));
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.86);
    }
    ctx.closePath(); ctx.fill();
  });
  at(5, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.5, -r * 0.1); ctx.lineTo(r * 0.2, r * 0.9); ctx.lineTo(-r * 0.45, r * 0.3); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(190,190,190,1)'; ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.2, r * 0.9); ctx.lineTo(-r * 0.45, r * 0.3); ctx.closePath(); ctx.fill(); });
  at(6, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.bezierCurveTo(r * 0.8, -r * 0.5, r * 0.6, r * 0.5, 0, r * 0.9); ctx.bezierCurveTo(-r * 0.6, r * 0.5, -r * 0.8, -r * 0.5, 0, -r * 0.9); ctx.fill(); ctx.strokeStyle = 'rgba(170,170,170,1)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, r * 0.7); ctx.stroke(); });
  at(7, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.bezierCurveTo(r * 0.2, -r * 0.3, r * 0.6, 0, r * 0.6, r * 0.35); ctx.arc(0, r * 0.35, r * 0.6, 0, Math.PI); ctx.bezierCurveTo(-r * 0.6, 0, -r * 0.2, -r * 0.3, 0, -r * 0.95); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.0)'; });
  at(8, (r) => { ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.1; for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate(k * TAU / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.9); ctx.moveTo(0, -r * 0.5); ctx.lineTo(r * 0.22, -r * 0.72); ctx.moveTo(0, -r * 0.5); ctx.lineTo(-r * 0.22, -r * 0.72); ctx.stroke(); ctx.restore(); } });
  at(9, (r) => { const g = ctx.createLinearGradient(0, r, 0, -r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0.0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -r * 0.98); ctx.bezierCurveTo(r * 0.15, -r * 0.4, r * 0.75, -r * 0.1, r * 0.55, r * 0.5); ctx.bezierCurveTo(r * 0.4, r * 0.95, -r * 0.4, r * 0.95, -r * 0.55, r * 0.5); ctx.bezierCurveTo(-r * 0.75, -r * 0.05, -r * 0.3, -r * 0.2, 0, -r * 0.98); ctx.fill(); });
  at(10, (r) => { const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.14, r, 0, 0, TAU); ctx.fill(); });
  at(11, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(r * 0.9, r * 0.2, r * 0.6, -r * 0.9, 0, -r * 0.55); ctx.bezierCurveTo(-r * 0.6, -r * 0.9, -r * 0.9, r * 0.2, 0, r * 0.9); ctx.fill(); });
  at(12, (r) => {
    for (const [x, h, lean] of [[-0.3, 0.9, -0.6], [0.45, 0.7, 0.4], [0, 1.7, 0.25], [-0.1, 1.4, -0.45], [0.2, 1.1, 0.52]]) {
      ctx.fillStyle = h > 1.2 ? '#fff' : '#aaa'; ctx.beginPath();
      ctx.moveTo(x * r, 0.8 * r); ctx.quadraticCurveTo((x + lean * 0.3) * r, 0, (x + lean) * r, (0.8 - h) * r);
      ctx.lineTo((x + 0.25) * r, 0.8 * r); ctx.fill();
    }
  });
  // Forked hairline fractures. One dark cut and one exposed edge on the ice.
  at(13, (r) => {
    const line = (pts, w) => {
      ctx.strokeStyle = '#fff'; ctx.lineWidth = w * r; ctx.lineJoin = 'bevel'; ctx.beginPath();
      for (const [x, y] of pts) ctx.lineTo(x * r, y * r);
      ctx.stroke();
    };
    line([[-0.9, 0.26], [-0.39, -0.04], [-0.19, 0.07], [0.09, -0.21], [0.39, -0.09], [0.84, -0.49]], 0.044);
    line([[-0.19, 0.07], [-0.12, 0.39], [0.23, 0.52], [0.25, 0.72]], 0.029);
    line([[0.09, -0.21], [-0.02, -0.46], [0.17, -0.71]], 0.024);
  });
  at(14, (r) => {
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.55, -r * 0.18); ctx.lineTo(0, r); ctx.lineTo(-r * 0.65, r * 0.16); ctx.fill();
    ctx.fillStyle = '#888'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.lineTo(-r * 0.65, r * 0.16); ctx.fill();
  });
  at(15, (r) => { for (let i = 0; i < 5; i++) { const a = rng.next() * TAU, d = rng.next() * r * 0.4, rr = r * rng.range(0.35, 0.55); ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.fillStyle = rad(rr, [[0, 0.8], [0.75, 0.6], [1, 0]]); ctx.fillRect(-rr, -rr, 2 * rr, 2 * rr); ctx.restore(); } });
  // ── second sheet: shapes that make each element read at a glance ──
  const W = '#fff', G = (a) => `rgba(255,255,255,${a})`, poly = (pts, fill) => { ctx.fillStyle = fill; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.fill(); };
  at(16, (r) => { ctx.strokeStyle = W; ctx.lineWidth = r * 0.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (const o of [-0.3, 0.25]) { ctx.beginPath(); ctx.moveTo(-r * 0.6, (o - 0.25) * r); ctx.lineTo(0, (o + 0.3) * r); ctx.lineTo(r * 0.6, (o - 0.25) * r); ctx.stroke(); } });
  at(17, (r) => {
    const rim = [[-0.95, 0.2], [-0.7, -0.6], [-0.18, -0.92], [0.66, -0.78], [0.92, -0.12], [0.82, 0.56], [0.08, 0.85], [-0.56, 0.72]];
    for (let i = 0; i < rim.length; i++) {
      const a = rim[i], b = rim[(i + 1) % rim.length];
      poly([[-0.2 * r, 0.12 * r], [a[0] * r, a[1] * r], [b[0] * r, b[1] * r]], G(0.6 + (i * 3 % 5) * 0.1));
    }
  });
  at(18, (r) => {
    for (const side of [-1, 1]) poly([[0, -0.92 * r], [side * 0.75 * r, -0.58 * r], [side * 0.55 * r, 0.4 * r], [0, 0.92 * r]], side < 0 ? W : '#999');
  });
  at(19, (r) => { poly([[0, -r * 0.98], [r * 0.34, -r * 0.3], [r * 0.26, r * 0.95], [-r * 0.26, r * 0.95], [-r * 0.34, -r * 0.3]], G(0.75)); poly([[0, -r * 0.98], [r * 0.34, -r * 0.3], [r * 0.26, r * 0.95], [r * 0.04, r * 0.95], [0.02 * r, -r * 0.3]], W); poly([[0, -r * 0.98], [-r * 0.34, -r * 0.3], [-r * 0.12, -r * 0.2]], G(0.95)); });
  at(20, (r) => {
    ctx.fillStyle = W;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo((-0.9 + i * 0.08) * r, (i * 0.22 + 0.2) * r);
      ctx.bezierCurveTo(-0.25 * r, (i * 0.24 - 0.52) * r, 0.25 * r, (i * 0.29 + 0.52) * r, (0.85 - i * 0.1) * r, (i * 0.25 - 0.3) * r);
      ctx.bezierCurveTo(0.25 * r, (i * 0.29 + 0.86) * r, -0.25 * r, (i * 0.24 - 0.42) * r, (-0.9 + i * 0.08) * r, (i * 0.22 + 0.2) * r); ctx.fill();
    }
  });
  at(21, (r) => {
    for (const [x, y, l] of [[-0.2, -0.24, 0.55], [0.28, 0.09, 0.58], [-0.47, 0.31, 0.33]]) {
      poly([[(x - l) * r, y * r], [x * r, (y - 0.12) * r], [(x + l) * r, (y - 0.09) * r], [x * r, (y + 0.04) * r]], W);
    }
  });
  at(22, (r) => { ctx.strokeStyle = W; ctx.lineJoin = 'miter'; ctx.lineCap = 'round'; const z = (pts, w) => { ctx.lineWidth = w; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r))); ctx.stroke(); }; ctx.shadowColor = W; ctx.shadowBlur = r * 0.18; z([[0.05, -0.96], [-0.22, -0.45], [0.16, -0.3], [-0.12, 0.2], [0.2, 0.32], [-0.02, 0.96]], r * 0.11); z([[0.16, -0.3], [0.52, -0.05], [0.4, 0.22], [0.7, 0.5]], r * 0.06); z([[-0.12, 0.2], [-0.5, 0.42], [-0.44, 0.7]], r * 0.05); ctx.shadowBlur = 0; });
  at(23, (r) => { for (let i = 0; i < 14; i++) { const t = i / 13, x = Math.sin(t * 5.2) * r * 0.3 * (0.4 + t), y = r * (0.8 - t * 1.55), rr = r * (0.34 - t * 0.2); ctx.save(); ctx.translate(x, y); ctx.fillStyle = rad(rr, [[0, 0.42], [0.6, 0.22], [1, 0]]); ctx.fillRect(-rr, -rr, 2 * rr, 2 * rr); ctx.restore(); } });
  at(24, (r) => {
    poly([[-0.92, -0.22], [-0.56, -0.08], [-0.66, -0.66], [-0.21, 0.04], [0.08, -0.91], [0.24, -0.04], [0.78, -0.58], [0.64, 0.08], [0.94, -0.08], [0.42, 0.56], [-0.38, 0.64]].map(([x, y]) => [x * r, y * r]), G(0.88));
  });
  at(25, (r) => { ctx.fillStyle = W; for (let k = 0; k < 2; k++) { ctx.save(); ctx.rotate(k * Math.PI / 2); const l = r * (k ? 0.5 : 0.98); ctx.beginPath(); ctx.moveTo(0, -l); ctx.quadraticCurveTo(r * 0.035, 0, 0, l); ctx.quadraticCurveTo(-r * 0.035, 0, 0, -l); ctx.lineTo(r * 0.05, 0); ctx.lineTo(0, l); ctx.lineTo(-r * 0.05, 0); ctx.closePath(); ctx.fill(); ctx.restore(); } ctx.fillStyle = rad(r * 0.3, [[0, 1], [0.4, 0.6], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(26, (r) => { ctx.strokeStyle = W; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.1; ctx.beginPath(); ctx.moveTo(-r * 0.1, r * 0.95); ctx.bezierCurveTo(-r * 0.7, r * 0.3, r * 0.75, r * 0.05, r * 0.2, -r * 0.5); ctx.bezierCurveTo(-r * 0.1, -r * 0.8, -r * 0.5, -r * 0.5, -r * 0.25, -r * 0.3); ctx.stroke(); ctx.fillStyle = W; for (const [x, y, a] of [[-0.36, 0.5, -1], [0.42, 0.12, 0.9], [0.3, -0.42, 0.4], [-0.02, 0.24, -2.2]]) { ctx.save(); ctx.translate(x * r, y * r); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * 0.2, -r * 0.16, r * 0.4, 0); ctx.quadraticCurveTo(r * 0.2, r * 0.16, 0, 0); ctx.fill(); ctx.restore(); } });
  at(27, (r) => { for (let k = 0; k < 5; k++) { ctx.save(); ctx.rotate(k * TAU / 5); ctx.fillStyle = k % 2 ? G(0.88) : W; ctx.beginPath(); ctx.moveTo(0, -r * 0.12); ctx.bezierCurveTo(r * 0.5, -r * 0.4, r * 0.36, -r * 1.0, 0, -r * 0.9); ctx.bezierCurveTo(-r * 0.36, -r * 1.0, -r * 0.5, -r * 0.4, 0, -r * 0.12); ctx.fill(); ctx.restore(); } ctx.fillStyle = G(0.6); ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, TAU); ctx.fill(); });
  at(28, (r) => { ctx.strokeStyle = W; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; for (let k = 0; k < 7; k++) { let a = k * TAU / 7 + rng.range(-0.25, 0.25), x = 0, y = 0; ctx.beginPath(); ctx.moveTo(0, 0); const n = 4; for (let i = 1; i <= n; i++) { a += rng.range(-0.5, 0.5); const l = r * rng.range(0.16, 0.27); x += Math.cos(a) * l; y += Math.sin(a) * l; ctx.lineTo(x, y); } ctx.lineWidth = r * 0.06; ctx.stroke(); if (k % 2) { ctx.beginPath(); ctx.moveTo(x * 0.5, y * 0.5); ctx.lineTo(x * 0.5 + Math.cos(a + 1.1) * r * 0.22, y * 0.5 + Math.sin(a + 1.1) * r * 0.22); ctx.lineWidth = r * 0.035; ctx.stroke(); } } ctx.fillStyle = rad(r * 0.35, [[0, 0.9], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(29, (r) => {
    for (const [x, y, l] of [[-0.4, -0.35, 0.34], [0.28, 0.28, 0.5], [0.34, 0.48, 0.23], [0.5, -0.54, 0.12], [-0.32, -0.17, 0.16]]) {
      poly([[(x - l) * r, y * r], [x * r, (y - 0.05) * r], [(x + l) * r, y * r], [(x - 0.07) * r, (y + 0.06) * r]], W);
    }
  });
  at(30, (r) => { poly([[-0.1 * r, -0.9 * r], [0.6 * r, -0.55 * r], [0.9 * r, 0.1 * r], [0.45 * r, 0.85 * r], [-0.5 * r, 0.8 * r], [-0.9 * r, 0.05 * r], [-0.65 * r, -0.6 * r]], G(0.6)); poly([[-0.1 * r, -0.9 * r], [0.6 * r, -0.55 * r], [0.15 * r, -0.05 * r], [-0.65 * r, -0.6 * r]], W); poly([[0.6 * r, -0.55 * r], [0.9 * r, 0.1 * r], [0.45 * r, 0.85 * r], [0.15 * r, -0.05 * r]], G(0.82)); });
  at(31, (r) => { for (let i = 0; i < 16; i++) { const a = rng.next() * TAU, d = rng.next() * r * 0.5, rr = r * rng.range(0.22, 0.46); ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d * 0.9); ctx.fillStyle = rad(rr, [[0, 0.7], [0.7, 0.45], [1, 0]]); ctx.fillRect(-rr, -rr, 2 * rr, 2 * rr); ctx.restore(); } });
  const tex = canvasTexture(c, { repeat: false }); tex.userData.rows = ROWS; return tex;
}
