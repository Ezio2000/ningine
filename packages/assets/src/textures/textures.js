// Textures — the named painterly looks (ground kinds, leaf cards), painted with the engine's texture tools and kept once in the shared resource store.
import { canvasTexture, makeCanvas, mixHex, paintTexture, resources, RNG, TAU, lerp } from 'ningine';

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

/** shared copies: the same (kind, palette, seed) is painted once */
export const groundTex = (kind, pal, seed) => resources.get('tex:g' + kind + pal.join() + seed, () => groundTexture(kind, pal, seed));
export const leafTex = (style, seed = 5) => resources.get('tex:l' + style + seed, () => leafTexture(style, seed));
