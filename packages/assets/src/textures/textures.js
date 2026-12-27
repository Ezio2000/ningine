// Textures — the named painterly looks (ground kinds, leaf cards), painted with the engine's texture tools and kept once in the shared resource store.
import { canvasTexture, evenTile, makeCanvas, measureTexture, mixHex, paintTexture, resources, RNG, TAU, lerp } from 'ningine';

// Periodic plaits of roots. Each has its own lit crest, a shaded underside and a few tapered fibres following its grain.
function bark(size, pal, seed) {
  const c = makeCanvas(size), ctx = c.getContext('2d'), rng = new RNG(seed);
  ctx.scale(size, size); ctx.fillStyle = pal[0]; ctx.fillRect(0, 0, 1, 1);
  const band = (y, radius, phase, sway) => {
    const path = (x) => y + sway * (Math.sin(TAU * x + phase) + 0.38 * Math.cos(2 * TAU * x - phase) + 0.12 * Math.cos(4 * TAU * x + phase));
    const span = (x) => radius * (0.88 + 0.18 * Math.sin(3 * TAU * x + phase));
    const draw = (offset, width, start, length, paint) => {
      for (let v = -1; v <= 1; v++) for (let u = start + length > 1 ? -1 : 0; u <= 0; u++) {
        ctx.beginPath();
        for (const sign of [1, -1]) for (let i = 0; i <= 64; i++) {
          const f = sign > 0 ? i / 64 : 1 - i / 64, x = start + f * length;
          ctx.lineTo(x + u, v + path(x) + span(x) * (offset + sign * width * (length === 1 ? 1 : Math.sin(f * Math.PI))));
        }
        ctx.fillStyle = paint; ctx.fill();
      }
    };
    draw(0, 1, 0, 1, pal[0]);
    for (const [o, w, color] of [[-0.075, 0.89, pal[1]], [-0.33, 0.57, mixHex(pal[1], pal[2], 0.6)], [-0.56, 0.29, pal[2]], [-0.72, 0.08, mixHex(pal[2], pal[3], 0.67)]]) draw(o, w, 0, 1, color);
    for (let i = 0; i < 74; i++) {
      ctx.globalAlpha = rng.range(0.28, 0.72);
      const o = rng.range(-0.93, 0.9);
      draw(o, rng.range(0.014, 0.078), rng.next(), rng.range(0.04, 0.31), rng.pick([pal[0], pal[1], o < 0 ? pal[3] : pal[2]]));
    }
    ctx.globalAlpha = 1;
  };
  for (let i = 0; i < 8; i++) band(i / 8, 0.10, i * 0.62, 0.059);
  for (let i = 0; i < 3; i++) band(i / 3 + 0.12, 0.082, 2.22 + i * 0.5, 0.11);
  return measureTexture(canvasTexture(c));
}

/** preset painterly ground textures. pal = [dark, mid, light, accent] */
export function groundTexture(kind, pal, seed = 7, size = 256) {
  const [d, m, l, a] = pal; let L;
  if (kind === 'bark') return bark(size * 2, pal, seed);
  if (kind === 'grass') L = [
    { type: 'blotch', colors: [d, l, m], count: 40, size: [30, 70], alpha: [0.18, 0.4] },
    { type: 'blade', colors: [d, mixHex(d, m, 0.5)], count: 550, size: [8, 17], alpha: [0.28, 0.66], angle: -0.62, spread: 0.40 },
    { type: 'blade', colors: [l, mixHex(m, l, 0.5)], count: 420, size: [7, 16], alpha: [0.29, 0.72], angle: -0.56, spread: 0.38 },
    { type: 'blade', colors: [a], count: 80, size: [6, 13], alpha: [0.45, 0.86], angle: -0.58, spread: 0.35 },
  ];
  else if (kind === 'rock') { const lt = mixHex(l, a, 0.55), dk = mixHex(d, '#000000', 0.42); L = [ // hewn faces, big ones first, each lit along its upper edge; a few seams run between them
    { type: 'blotch', colors: [d, l, m], count: 30, size: [34, 86], alpha: [0.2, 0.45] },
    { type: 'chip', colors: [d, m, mixHex(d, m, 0.5), mixHex(m, l, 0.4)], count: 53, size: [31, 64], alpha: [0.4, 0.75], squash: 0.62, spread: 0.2, light: lt, dark: dk },
    { type: 'chip', colors: [m, l, mixHex(m, l, 0.5), mixHex(d, m, 0.6)], count: 74, size: [11, 27], alpha: [0.35, 0.75], squash: 0.6, spread: 0.25, light: lt, dark: dk },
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
  // Almost transparent white under the cutout keeps the colour mipmaps from making black fringes around backlit leaves.
  ctx.fillStyle = 'rgba(255,255,255,0.004)'; ctx.fillRect(0, 0, S, S);
  const leaf = (x, y, r, ang, shade) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang); const v = Math.round(lerp(150, 255, shade)); ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.beginPath();
    if (style === 'pine') { ctx.moveTo(0, -r * 1.5); ctx.lineTo(r * 0.22, r * 0.3); ctx.lineTo(-r * 0.22, r * 0.3); }
    else if (style === 'crystal') { ctx.moveTo(0, -r * 1.3); ctx.lineTo(r * 0.45, -r * 0.2); ctx.lineTo(r * 0.3, r * 0.8); ctx.lineTo(-r * 0.3, r * 0.8); ctx.lineTo(-r * 0.45, -r * 0.2); }
    else if (style === 'frond') { ctx.moveTo(0, -r * 1.6); ctx.quadraticCurveTo(r * 0.5, -r * 0.2, 0, r * 0.5); ctx.quadraticCurveTo(-r * 0.5, -r * 0.2, 0, -r * 1.6); }
    else if (style === 'petal') { ctx.moveTo(0, r); ctx.bezierCurveTo(-r * 1.25, 0, -r * 0.72, -r * 1.42, 0, -r * 0.74); ctx.bezierCurveTo(r * 0.72, -r * 1.42, r * 1.25, 0, 0, r); }
    else { ctx.moveTo(0, -r); ctx.bezierCurveTo(r * 0.9, -r * 0.6, r * 0.7, r * 0.5, 0, r); ctx.bezierCurveTo(-r * 0.7, r * 0.5, -r * 0.9, -r * 0.6, 0, -r); }
    ctx.closePath(); ctx.fill();
    if (style === 'round') { ctx.fillStyle = 'rgba(48,84,85,0.42)'; ctx.beginPath(); ctx.moveTo(0, -r); ctx.quadraticCurveTo(r * 0.18, 0, 0, r); ctx.bezierCurveTo(-r * 0.7, r * 0.5, -r * 0.9, -r * 0.6, 0, -r); ctx.fill(); }
    ctx.restore();
  };
  if (style === 'petal' || style === 'round') {
    // A single spray is still legible on a phone: five outer leaves and a shorter, brighter flush in the middle.
    for (let i = 0; i < 8; i++) {
      const outer = i < 5, a = (outer ? i / 5 : i / 3 + 0.14) * TAU + rng.range(-0.14, 0.14), r = S * (outer ? 0.235 : 0.15) * rng.range(0.89, 1.03);
      leaf(S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, r * 1.04, a + Math.PI / 2 + rng.range(-0.18, 0.18), rng.range(outer ? 0.35 : 0.8, 1));
    }
    if (style === 'petal') { ctx.fillStyle = '#ffb06c'; ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.064, 0, TAU); ctx.fill(); }
    return canvasTexture(c, { repeat: false });
  }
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
