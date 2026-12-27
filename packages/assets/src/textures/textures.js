// Textures — the named painterly looks (ground kinds, leaf cards), painted with the engine's texture tools and kept once in the shared resource store.
import { canvasTexture, evenTile, makeCanvas, measureTexture, mixHex, paintTexture, resources, RNG, TAU, lerp } from 'ningine';

/** preset painterly ground textures. pal = [dark, mid, light, accent] */
export function groundTexture(kind, pal, seed = 7, size = 256) {
  const [d, m, l, a] = pal; let L;
  if (kind === 'grass') L = [
    { type: 'blotch', colors: [d, l, m], count: 40, size: [30, 70], alpha: [0.18, 0.4] },
    { type: 'blade', colors: [d, mixHex(d, m, 0.5)], count: 700, size: [7, 13], alpha: [0.35, 0.7], spread: 0.5 },
    { type: 'blade', colors: [l, mixHex(m, l, 0.5)], count: 520, size: [6, 12], alpha: [0.35, 0.75], spread: 0.5 },
    { type: 'blade', colors: [a], count: 60, size: [5, 9], alpha: [0.5, 0.9], spread: 0.6 },
  ];
  else if (kind === 'rock') { const lt = mixHex(l, a, 0.55), dk = mixHex(d, '#000000', 0.42); L = [ // hewn faces, big ones first, each lit along its upper edge; a few seams run between them
    { type: 'blotch', colors: [d, l, m], count: 30, size: [34, 86], alpha: [0.2, 0.45] },
    { type: 'chip', colors: [d, m, mixHex(d, m, 0.5), mixHex(m, l, 0.4)], count: 74, size: [24, 50], alpha: [0.4, 0.75], squash: 0.62, spread: 0.2, light: lt, dark: dk },
    { type: 'chip', colors: [m, l, mixHex(m, l, 0.5), mixHex(d, m, 0.6)], count: 120, size: [9, 22], alpha: [0.35, 0.75], squash: 0.6, spread: 0.25, light: lt, dark: dk },
    { type: 'stroke', colors: [lt], count: 54, size: [5, 13], alpha: [0.22, 0.5], spread: 0.22, width: 0.1, curve: 0.2 },
    { type: 'crack', colors: [dk], count: 13, size: [12, 24], alpha: [0.35, 0.6], spread: 0.7 },
    { type: 'dot', colors: [dk, lt], count: 120, size: [0.6, 1.5], alpha: [0.25, 0.55] },
  ]; }
  else if (kind === 'dirt') { const lt = mixHex(l, a, 0.7), dk = mixHex(d, '#000000', 0.3); L = [ // trodden earth: soft ruts, crumbs, pebbles that each throw a little shade
    { type: 'blotch', colors: [d, l, m], count: 60, size: [20, 60], alpha: [0.2, 0.45] },
    { type: 'stroke', colors: [d, l, m], count: 200, size: [5, 16], alpha: [0.14, 0.34], width: 0.34, spread: 0.6 },
    { type: 'dot', colors: [dk, d, l], count: 240, size: [0.7, 1.9], alpha: [0.3, 0.6] },
    { type: 'chip', colors: [m, l, mixHex(l, a, 0.5)], count: 74, size: [2.2, 6], alpha: [0.6, 0.95], squash: 0.75, spread: 0.6, light: lt, dark: dk },
  ]; }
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
  else if (kind === 'tile') { const lt = mixHex(l, a, 0.6), dk = mixHex(d, '#000000', 0.38); L = [ // dressed stone: broad worn slabs, chipped at the edges
    { type: 'blotch', colors: [d, l, m], count: 34, size: [30, 74], alpha: [0.2, 0.42] },
    { type: 'chip', colors: [m, mixHex(m, l, 0.45), mixHex(d, m, 0.55)], count: 60, size: [18, 38], alpha: [0.4, 0.7], squash: 0.82, spread: 0.3, light: lt, dark: dk },
    { type: 'chip', colors: [m, l, mixHex(m, l, 0.6)], count: 56, size: [7, 15], alpha: [0.3, 0.6], squash: 0.8, spread: 0.5, light: lt, dark: dk },
    { type: 'crack', colors: [dk], count: 14, size: [9, 18], alpha: [0.35, 0.6] },
    { type: 'dot', colors: [dk, a], count: 170, size: [0.6, 1.6], alpha: [0.2, 0.5] },
  ]; }
  else if (kind === 'wood') L = [
    { type: 'stroke', colors: [d, l, m], count: 360, size: [20, 60], alpha: [0.2, 0.5], width: 0.05, spread: 0.04, curve: 0.08 },
    { type: 'stroke', colors: [mixHex(d, '#000000', 0.3)], count: 40, size: [20, 50], alpha: [0.3, 0.6], width: 0.03, spread: 0.03, curve: 0.05 },
    { type: 'dot', colors: [d], count: 14, size: [2, 5], alpha: [0.3, 0.6] },
  ];
  else L = [{ type: 'blotch', colors: [d, l], count: 40, size: [20, 60], alpha: [0.2, 0.5] }];
  return measureTexture(canvasTexture(evenTile(paintTexture(size, seed, m, L), kind === 'rock' || kind === 'tile' ? 4 : 8)));   // (measured: turf has to match it, and the ground reads relief out of it)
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

/** still black water from above, its middle in the middle of the sheet: night in its depth, bluer toward the rim, and the few long strokes a brush gives to water that turns slowly */
export const inkWaterTex = () => resources.get('tex:inkwater', () => {
  const S = 256, H = S / 2, c = makeCanvas(S), x = c.getContext('2d'), rng = new RNG(5), g = x.createRadialGradient(H, H, 0, H, H, H); for (const [k, v] of [[0, '#0c1022'], [0.5, '#151b36'], [0.8, '#20294c'], [1, '#36436e']]) g.addColorStop(k, v); x.fillStyle = g; x.fillRect(0, 0, S, S);
  const stroke = (r, a, len, w, ink) => { const n = 28, side = (k) => { for (let j = 0; j <= n; j++) { const t = (k > 0 ? j : n - j) / n, q = a + len * t, d = r + 0.014 * Math.sin(q * 3 + r * 31) + 0.01 * Math.sin(q * 5 - r * 47) + k * w * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.02)), 0.8); x.lineTo(H + Math.cos(q) * d * H, H + Math.sin(q) * d * H); } }; x.fillStyle = ink; x.beginPath(); side(1); side(-1); x.closePath(); x.fill(); };
  for (let r = 0.16; r < 0.97; r += 0.085) { const n = 2 + Math.floor(r * 3); for (let i = 0; i < n; i++) { const a = ((i + rng.range(-0.25, 0.25)) / n) * TAU + r * 5, u = rng.next(); stroke(r + rng.range(-0.02, 0.02), a, rng.range(0.55, 1.35) * (TAU / n) * 0.62, 0.006 + 0.012 * rng.next(), u < 0.62 ? 'rgba(62,80,138,0.75)' : u < 0.9 ? 'rgba(104,128,190,0.7)' : 'rgba(186,204,244,0.75)'); } }
  return canvasTexture(c, { repeat: false });
});

/** shared copies: the same (kind, palette, seed) is painted once */
export const groundTex = (kind, pal, seed) => resources.get('tex:g' + kind + pal.join() + seed, () => groundTexture(kind, pal, seed));
export const leafTex = (style, seed = 5) => resources.get('tex:l' + style + seed, () => leafTexture(style, seed));
