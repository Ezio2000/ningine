// ningine/render/textures — procedural painterly textures (all art is generated, no image assets)
import * as THREE from 'three';
import { RNG, TAU, lerp } from '../core/math.js';

export function canvasTexture(canvas, { repeat = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4; t.needsUpdate = true; return t;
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

/** preset painterly ground textures. pal = [dark, mid, light, accent] */
export function groundTexture(kind, pal, seed = 7, size = 256) {
  const [d, m, l, a] = pal; let L;
  if (kind === 'grass') L = [
    { type: 'blotch', colors: [d, l, m], count: 40, size: [30, 70], alpha: [0.18, 0.4] },
    { type: 'blade', colors: [d, mixHex(d, m, 0.5)], count: 700, size: [7, 13], alpha: [0.35, 0.7], spread: 0.5 },
    { type: 'blade', colors: [l, mixHex(m, l, 0.5)], count: 520, size: [6, 12], alpha: [0.35, 0.75], spread: 0.5 },
    { type: 'blade', colors: [a], count: 60, size: [5, 9], alpha: [0.5, 0.9], spread: 0.6 },
  ];
  else if (kind === 'rock') L = [
    { type: 'blotch', colors: [d, l], count: 26, size: [30, 80], alpha: [0.2, 0.4] },
    { type: 'poly', colors: [d, m, l, mixHex(m, l, 0.5)], count: 150, size: [10, 30], alpha: [0.25, 0.6], squash: 0.6, spread: 0.5 },
    { type: 'stroke', colors: [l, a], count: 130, size: [8, 22], alpha: [0.25, 0.6], spread: 0.25, width: 0.12, curve: 0.2 },
    { type: 'crack', colors: [mixHex(d, '#000000', 0.35)], count: 46, size: [14, 30], alpha: [0.35, 0.7] },
  ];
  else if (kind === 'dirt') L = [
    { type: 'blotch', colors: [d, l, m], count: 50, size: [20, 60], alpha: [0.2, 0.45] },
    { type: 'stroke', colors: [d, l], count: 260, size: [5, 14], alpha: [0.2, 0.5], width: 0.3, spread: 0.6 },
    { type: 'dot', colors: [l, a, d], count: 180, size: [1, 3.2], alpha: [0.4, 0.8] },
  ];
  else if (kind === 'sand') L = [
    { type: 'blotch', colors: [d, l], count: 40, size: [30, 70], alpha: [0.15, 0.35] },
    { type: 'stroke', colors: [l, d], count: 200, size: [14, 34], alpha: [0.15, 0.4], width: 0.08, spread: 0.2, curve: 0.5 },
    { type: 'dot', colors: [a, l], count: 140, size: [0.8, 2], alpha: [0.4, 0.9] },
  ];
  else if (kind === 'snow') L = [
    { type: 'blotch', colors: [d, l, m], count: 50, size: [26, 70], alpha: [0.2, 0.5] },
    { type: 'stroke', colors: [d, l], count: 120, size: [16, 40], alpha: [0.12, 0.35], width: 0.1, spread: 0.3, curve: 0.6 },
    { type: 'dot', colors: ['#ffffff', a], count: 160, size: [0.7, 1.8], alpha: [0.6, 1] },
  ];
  else if (kind === 'lava') L = [
    { type: 'blotch', colors: [d, m], count: 40, size: [30, 70], alpha: [0.3, 0.6] },
    { type: 'poly', colors: [d, m, mixHex(d, '#000000', 0.4)], count: 130, size: [12, 30], alpha: [0.5, 0.9], squash: 0.8 },
    { type: 'crack', colors: [a, l], count: 70, size: [16, 36], alpha: [0.6, 1] },
    { type: 'dot', colors: [l], count: 60, size: [0.8, 2], alpha: [0.5, 1] },
  ];
  else if (kind === 'tile') L = [ // ancient paving
    { type: 'blotch', colors: [d, l], count: 30, size: [30, 70], alpha: [0.2, 0.4] },
    { type: 'poly', colors: [m, l, d], count: 90, size: [16, 30], alpha: [0.5, 0.9], squash: 0.9, edge: mixHex(d, '#000000', 0.3) },
    { type: 'blade', colors: [a], count: 120, size: [4, 8], alpha: [0.4, 0.8], spread: 0.6 },
    { type: 'crack', colors: [mixHex(d, '#000000', 0.4)], count: 30, size: [10, 22], alpha: [0.4, 0.7] },
  ];
  else if (kind === 'wood') L = [
    { type: 'stroke', colors: [d, l, m], count: 360, size: [20, 60], alpha: [0.2, 0.5], width: 0.05, spread: 0.04, curve: 0.08 },
    { type: 'stroke', colors: [mixHex(d, '#000000', 0.3)], count: 40, size: [20, 50], alpha: [0.3, 0.6], width: 0.03, spread: 0.03, curve: 0.05 },
    { type: 'dot', colors: [d], count: 14, size: [2, 5], alpha: [0.3, 0.6] },
  ];
  else L = [{ type: 'blotch', colors: [d, l], count: 40, size: [20, 60], alpha: [0.2, 0.5] }];
  return canvasTexture(paintTexture(size, seed, m, L));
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
  ctx.putImageData(img, 0, 0); return canvasTexture(c);
}

/** leaf-cluster alpha card for fluffy foliage; style: 'round' | 'pine' | 'petal' | 'crystal' | 'frond' */
export function leafTexture(style = 'round', seed = 5, size = 128) {
  const c = makeCanvas(size), ctx = c.getContext('2d'), rng = new RNG(seed), S = size;
  ctx.clearRect(0, 0, S, S);
  const leaf = (x, y, r, ang, shade) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); const v = Math.round(lerp(150, 255, shade)); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.beginPath();
    if (style === 'pine') { ctx.moveTo(0, -r * 1.5); ctx.lineTo(r * 0.22, r * 0.3); ctx.lineTo(-r * 0.22, r * 0.3); }
    else if (style === 'crystal') { ctx.moveTo(0, -r * 1.3); ctx.lineTo(r * 0.45, -r * 0.2); ctx.lineTo(r * 0.3, r * 0.8); ctx.lineTo(-r * 0.3, r * 0.8); ctx.lineTo(-r * 0.45, -r * 0.2); }
    else if (style === 'frond') { ctx.moveTo(0, -r * 1.6); ctx.quadraticCurveTo(r * 0.5, -r * 0.2, 0, r * 0.5); ctx.quadraticCurveTo(-r * 0.5, -r * 0.2, 0, -r * 1.6); }
    else { ctx.moveTo(0, -r); ctx.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.7, r * 0.5, 0, r); ctx.bezierCurveTo(-r * 0.7, r * 0.5, -r * 0.9, -r * 0.6, 0, -r); }
    ctx.closePath(); ctx.fill(); ctx.restore();
  };
  const n = style === 'pine' ? 46 : 34;
  for (let i = 0; i < n; i++) {
    const a = rng.next() * TAU, rr = Math.sqrt(rng.next()) * S * 0.34, x = S / 2 + Math.cos(a) * rr, y = S / 2 + Math.sin(a) * rr;
    leaf(x, y, S * rng.range(0.09, 0.15), a + Math.PI / 2 + rng.range(-0.6, 0.6), 1 - rr / (S * 0.4) * 0.5 + rng.range(-0.1, 0.1));
  }
  const t = canvasTexture(c, { repeat: false }); return t;
}

/** 4x4 particle sprite atlas. Cells: 0 glow,1 dot,2 star,3 smoke,4 ring,5 shard,6 leaf,7 drop,8 flake,9 flame,10 streak,11 petal,12 rune,13 flare,14 bubble,15 dust */
export function particleAtlas(cell = 128) {
  const S = cell * 4, c = makeCanvas(S), ctx = c.getContext('2d'), rng = new RNG(11);
  const at = (i, fn) => { ctx.save(); ctx.translate((i % 4) * cell + cell / 2, Math.floor(i / 4) * cell + cell / 2); ctx.beginPath(); ctx.rect(-cell / 2, -cell / 2, cell, cell); ctx.clip(); fn(cell / 2 - 3); ctx.restore(); };
  const rad = (r, stops) => { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r); for (const [o, a] of stops) g.addColorStop(o, `rgba(255,255,255,${a})`); return g; };
  at(0, (r) => { ctx.fillStyle = rad(r, [[0, 1], [0.25, 0.55], [0.6, 0.14], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(1, (r) => { ctx.fillStyle = rad(r * 0.8, [[0, 1], [0.7, 1], [0.85, 0.5], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(2, (r) => { ctx.fillStyle = '#fff'; for (let k = 0; k < 2; k++) { ctx.save(); ctx.rotate(k * Math.PI / 2); ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.08, -r * 0.08, r * (k ? 1 : 0.6), 0); ctx.quadraticCurveTo(r * 0.08, r * 0.08, 0, r); ctx.quadraticCurveTo(-r * 0.08, r * 0.08, -r * (k ? 1 : 0.6), 0); ctx.quadraticCurveTo(-r * 0.08, -r * 0.08, 0, -r); ctx.fill(); ctx.restore(); } ctx.fillStyle = rad(r * 0.5, [[0, 1], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(3, (r) => { for (let i = 0; i < 9; i++) { const a = rng.next() * TAU, d = rng.next() * r * 0.45, rr = r * rng.range(0.3, 0.5); ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.fillStyle = rad(rr, [[0, 0.55], [0.6, 0.35], [1, 0]]); ctx.fillRect(-rr, -rr, 2 * rr, 2 * rr); ctx.restore(); } });
  at(4, (r) => { const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.35)'); g.addColorStop(0.88, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(5, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.5, -r * 0.1); ctx.lineTo(r * 0.2, r * 0.9); ctx.lineTo(-r * 0.45, r * 0.3); ctx.closePath(); ctx.fill(); ctx.fillStyle = 'rgba(190,190,190,1)'; ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(r * 0.2, r * 0.9); ctx.lineTo(-r * 0.45, r * 0.3); ctx.closePath(); ctx.fill(); });
  at(6, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.bezierCurveTo(r * 0.8, -r * 0.5, r * 0.6, r * 0.5, 0, r * 0.9); ctx.bezierCurveTo(-r * 0.6, r * 0.5, -r * 0.8, -r * 0.5, 0, -r * 0.9); ctx.fill(); ctx.strokeStyle = 'rgba(170,170,170,1)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -r * 0.7); ctx.lineTo(0, r * 0.7); ctx.stroke(); });
  at(7, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.bezierCurveTo(r * 0.2, -r * 0.3, r * 0.6, 0, r * 0.6, r * 0.35); ctx.arc(0, r * 0.35, r * 0.6, 0, Math.PI); ctx.bezierCurveTo(-r * 0.6, 0, -r * 0.2, -r * 0.3, 0, -r * 0.95); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.0)'; });
  at(8, (r) => { ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = r * 0.1; for (let k = 0; k < 6; k++) { ctx.save(); ctx.rotate(k * TAU / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -r * 0.9); ctx.moveTo(0, -r * 0.5); ctx.lineTo(r * 0.22, -r * 0.72); ctx.moveTo(0, -r * 0.5); ctx.lineTo(-r * 0.22, -r * 0.72); ctx.stroke(); ctx.restore(); } });
  at(9, (r) => { const g = ctx.createLinearGradient(0, r, 0, -r); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0.0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -r * 0.98); ctx.bezierCurveTo(r * 0.15, -r * 0.4, r * 0.75, -r * 0.1, r * 0.55, r * 0.5); ctx.bezierCurveTo(r * 0.4, r * 0.95, -r * 0.4, r * 0.95, -r * 0.55, r * 0.5); ctx.bezierCurveTo(-r * 0.75, -r * 0.05, -r * 0.3, -r * 0.2, 0, -r * 0.98); ctx.fill(); });
  at(10, (r) => { const g = ctx.createLinearGradient(0, -r, 0, r); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r * 0.14, r, 0, 0, TAU); ctx.fill(); });
  at(11, (r) => { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, r * 0.9); ctx.bezierCurveTo(r * 0.9, r * 0.2, r * 0.6, -r * 0.9, 0, -r * 0.55); ctx.bezierCurveTo(-r * 0.6, -r * 0.9, -r * 0.9, r * 0.2, 0, r * 0.9); ctx.fill(); });
  at(12, (r) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = r * 0.05; ctx.beginPath(); ctx.arc(0, 0, r * 0.92, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * 0.72, 0, TAU); ctx.stroke(); ctx.lineWidth = r * 0.04; for (let k = 0; k < 12; k++) { ctx.save(); ctx.rotate(k * TAU / 12); ctx.beginPath(); ctx.moveTo(r * 0.76, 0); ctx.lineTo(r * 0.88, 0); ctx.stroke(); ctx.restore(); } ctx.beginPath(); for (let k = 0; k < 7; k++) { const a = k * TAU * 3 / 7; k ? ctx.lineTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7) : ctx.moveTo(r * 0.7, 0); } ctx.closePath(); ctx.stroke(); ctx.fillStyle = rad(r, [[0, 0.25], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(13, (r) => { for (let k = 0; k < 2; k++) { ctx.save(); ctx.rotate(k * Math.PI / 2); const g = ctx.createLinearGradient(-r, 0, r, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.06, 0, 0, TAU); ctx.fill(); ctx.restore(); } ctx.fillStyle = rad(r * 0.45, [[0, 1], [0.4, 0.5], [1, 0]]); ctx.fillRect(-r, -r, 2 * r, 2 * r); });
  at(14, (r) => { const g = ctx.createRadialGradient(0, 0, r * 0.5, 0, 0, r * 0.9); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.85, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 0.9, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.beginPath(); ctx.ellipse(-r * 0.35, -r * 0.38, r * 0.2, r * 0.11, -0.7, 0, TAU); ctx.fill(); });
  at(15, (r) => { for (let i = 0; i < 5; i++) { const a = rng.next() * TAU, d = rng.next() * r * 0.4, rr = r * rng.range(0.35, 0.55); ctx.save(); ctx.translate(Math.cos(a) * d, Math.sin(a) * d); ctx.fillStyle = rad(rr, [[0, 0.8], [0.75, 0.6], [1, 0]]); ctx.fillRect(-rr, -rr, 2 * rr, 2 * rr); ctx.restore(); } });
  return canvasTexture(c, { repeat: false });
}
