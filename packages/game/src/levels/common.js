// shared helpers for level terrain authoring
import * as N from 'ningine';
export const ss = N.smoothstep, lerp = N.lerp, clamp = N.clamp;
/** smooth radial bump 0..1 */
export const bump = (x, z, cx, cz, r) => { const d = ((x - cx) ** 2 + (z - cz) ** 2) / (r * r); return d >= 1 ? 0 : (1 - d) * (1 - d); };
/** plateau mask with noisy edge: 1 inside radius r, falling to 0 over `edge` */
export const mesa = (c, x, z, cx, cz, r, edge = 2.5, wob = 2.5, f = 0.09) => ss(r + edge, r, Math.hypot(x - cx, z - cz) + c.noise.n2(x * f + cx, z * f - cz) * wob);
const _pd = {};
/** distance to polyline (shared scratch result) */
export const pdist = (pts, x, z) => N.polyDist(pts, x, z, _pd);
/** carve a channel along a polyline: returns blend factor 0..1 (1 at centre) */
export const channel = (pts, x, z, half, bank) => 1 - ss(half, half + bank, pdist(pts, x, z).d);
/** distant mountains outside the play rect */
export const vista = (c, x, z, { start = 3, rise = 8, peak = 46, f = 0.011, base = 0, ridge = 1 } = {}) => { const b = c.border(x, z); if (b <= start) return 0; const k = ss(start, start + 55, b); return k * (rise + (ridge ? c.noise.ridge2(x * f, z * f, 4) : c.noise.fbm2(x * f, z * f, 4) * 0.5 + 0.5) * peak * ss(10, 120, b)) + base * k; };
/** blob mask sdf (negative inside) for islands: union of circles with noisy rim */
export const blobMask = (circles, wob = 1.6, f = 0.12) => (c) => (x, z) => { let d = 1e9; for (const [cx, cz, r] of circles) d = N.smin(d, Math.hypot(x - cx, z - cz) - r, 3.5); return d + c.noise.n2(x * f, z * f) * wob; };
export const rectOf = (circles, pad = 3) => { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [cx, cz, r] of circles) { x0 = Math.min(x0, cx - r); z0 = Math.min(z0, cz - r); x1 = Math.max(x1, cx + r); z1 = Math.max(z1, cz + r); } return [Math.floor(x0 - pad), Math.floor(z0 - pad), Math.ceil(x1 - x0 + pad * 2), Math.ceil(z1 - z0 + pad * 2)]; };

/** floating island definition from circles: gentle domed top with noise */
export const isle = (circles, y, { wob = 1.4, amp = 0.5, dome = 0.6, depth = 12, skirt = 5, thickness = 4, flatBottom = 0, splat = null } = {}) => ({
  circles, y, mask: blobMask(circles, wob), rect: rectOf(circles, 4), thickness, depth, skirt, flatBottom, splat,
  height: (x, z, c) => { let d = 1e9; for (const [cx, cz, r] of circles) d = Math.min(d, (Math.hypot(x - cx, z - cz) - r) / r); return y + c.noise.fbm2(x * 0.09 + y, z * 0.09, 3) * amp + N.sat(-d) * dome; },
});
/** rounded-box mask (for built platforms) with a chipped edge */
export const boxMask = (cx, cz, hx, hz, wob = 0.35, r = 1.2) => (c) => (x, z) => { const dx = Math.abs(x - cx) - hx + r, dz = Math.abs(z - cz) - hz + r; return Math.min(Math.max(dx, dz), 0) + Math.hypot(Math.max(dx, 0), Math.max(dz, 0)) - r + c.noise.n2(x * 0.6, z * 0.6) * wob; };
export const inPlay = (S, m = 0) => [-S.W / 2 + m, -S.D / 2 + m, S.W - m * 2, S.D - m * 2];

// wave shorthand: w('nib', count, gap, spawnIndex, delay, extra)
export const w = (t, n, gap = 1, sp = 0, delay = 0, extra = {}) => ({ t, n, gap, sp, delay, ...extra });

// ── themes ──
const T = (o) => o;
export const THEMES = {
  meadow: T({
    atm: { sunDir: [0.45, 0.78, 0.42], sun: 0xfff6e0, sky: 0xcfe2ff, ground: 0x9a8f7a, shadow: 0x6c78c8, fog: 0xc6e2f5, fog2: 0xfff0d2, fogParams: [70, 300, -4, 0.03], wind: [0.8, 0.6, 1, 1], cloud: [0.011, 0.32, 0.018, 0] },
    sky: { zenith: 0x3f86e0, horizon: 0xc4e6ff, cloud: 0xffffff, cloudShade: 0xb4c4ee, cover: 0.5 },
    tex: [['grass', ['#4a9a4c', '#66b955', '#92d660', '#cdee80']], ['rock', ['#6a6884', '#8c8aa4', '#b8b4c8', '#eadcc6']], ['dirt', ['#96785a', '#b4946c', '#d0b288', '#e6d0a2']], ['sand', ['#bfa67c', '#d4c094', '#e4d4ac', '#f0e6c6']]],
    post: { bloom: 0.7, threshold: 0.84, saturation: 1.14, contrast: 1.06, vignette: 0.3 },
    water: { shallow: 0x62dccf, deep: 0x2b86c8, foam: 0xffffff, spark: 0xffffff, depthRange: 1.5, foamWidth: 0.32 },
    grass: { colors: [0x58a94c, 0x66b852, 0x7cc658], tip: 0xdaf58c },
    ambient: 'pollen', music: { root: 196, scale: [0, 2, 4, 7, 9], tempo: 0.52 },
  }),
  blossom: T({
    atm: { sunDir: [-0.5, 0.74, 0.44], sun: 0xfff0dc, sky: 0xf2d8ec, ground: 0xa8908a, shadow: 0x8468c0, fog: 0xf4d6e6, fog2: 0xfff0d8, fogParams: [65, 280, -8, 0.03], wind: [0.9, 0.3, 1, 1], cloud: [0.012, 0.28, 0.016, 0] },
    sky: { zenith: 0x5a8ee8, horizon: 0xffd8e8, cloud: 0xfff4f8, cloudShade: 0xd0b0e0, cover: 0.45 },
    tex: [['grass', ['#4f9a5c', '#6cb86a', '#9ad682', '#d8f0a0']], ['rock', ['#746072', '#948092', '#bca8b4', '#ecd8d0']], ['dirt', ['#a07c66', '#bc9678', '#d6b290', '#ecd2ac']], ['sand', ['#d09cb0', '#e2b4c4', '#f0ccd8', '#fbe4ea']]],
    post: { bloom: 0.75, threshold: 0.84, saturation: 1.12, contrast: 1.05, vignette: 0.3 },
    water: { shallow: 0x86e8d4, deep: 0x2a8ab4, foam: 0xffffff, spark: 0xffffff, depthRange: 1.8, foamWidth: 0.3 },
    grass: { colors: [0x5cab66, 0x74bf70, 0x92d27e], tip: 0xf0ffb8 },
    ambient: 'petals', music: { root: 220, scale: [0, 2, 4, 7, 9], tempo: 0.5 },
  }),
  highland: T({
    atm: { sunDir: [0.62, 0.56, 0.36], sun: 0xffe8b8, sky: 0xbfd8ff, ground: 0x9a8a60, shadow: 0x6468b8, fog: 0xdce8f2, fog2: 0xffe2b0, fogParams: [70, 300, -4, 0.028], wind: [1, 0.15, 1.5, 1.4], cloud: [0.01, 0.36, 0.03, 0] },
    sky: { zenith: 0x3c80dc, horizon: 0xcfe6ff, cloud: 0xfff8ea, cloudShade: 0xb8bfe6, cover: 0.62 },
    tex: [['grass', ['#6c9a3c', '#8cb44a', '#b4cc5c', '#e8e088']], ['rock', ['#6e6a78', '#928c96', '#beb6b4', '#ecdcc0']], ['dirt', ['#9c7c50', '#b89662', '#d4b47c', '#ecd4a0']], ['sand', ['#b8a070', '#ccb888', '#e0d0a0', '#f0e4c0']]],
    post: { bloom: 0.72, threshold: 0.84, saturation: 1.14, contrast: 1.06, vignette: 0.3 },
    water: { shallow: 0x6cdcd8, deep: 0x2c80c8, foam: 0xffffff, spark: 0xffffff, depthRange: 1.5, foamWidth: 0.3 },
    grass: { colors: [0x86ac46, 0x9cbc4e, 0xbccc5c], tip: 0xfff2a0 },
    ambient: 'pollen', music: { root: 174.6, scale: [0, 2, 4, 7, 9], tempo: 0.46 },
  }),
  marsh: T({
    atm: { sunDir: [0.3, 0.8, -0.42], sun: 0xb4c8ff, sky: 0x55679c, ground: 0x2a3c4c, shadow: 0x34407a, fog: 0x33466c, fog2: 0x6072a8, fogParams: [48, 210, -2, 0.05], wind: [0.6, 0.8, 1.2, 1.6], cloud: [0.014, 0.45, 0.05, 0] },
    sky: { zenith: 0x1c2450, horizon: 0x4a5c8c, cloud: 0x7884b0, cloudShade: 0x2c345c, cover: 0.85 },
    tex: [['grass', ['#245848', '#2f7058', '#44906c', '#8ad0a0']], ['rock', ['#3a3c50', '#55586c', '#7c8094', '#b0b8c8']], ['dirt', ['#3c3430', '#544840', '#6c5c50', '#8c7c68']], ['sand', ['#46483f', '#5c5e52', '#787866', '#9c9a84']]],
    post: { bloom: 0.95, threshold: 0.7, saturation: 1.12, contrast: 1.08, vignette: 0.42 },
    water: { shallow: 0x3f9e8e, deep: 0x153f5c, foam: 0xb8e8e0, spark: 0xa8e8ff, depthRange: 1.2, foamWidth: 0.26 },
    grass: { colors: [0x2c6c5a, 0x36826a, 0x4a9a7a], tip: 0x9af0c0 },
    ambient: 'rain', music: { root: 146.8, scale: [0, 3, 5, 7, 10], tempo: 0.6, bright: 0.8 },
  }),
  frost: T({
    atm: { sunDir: [-0.42, 0.7, 0.5], sun: 0xfff4e6, sky: 0xd0e6ff, ground: 0xa8b8d8, shadow: 0x6c92d8, fog: 0xdcecff, fog2: 0xfff0e0, fogParams: [70, 300, -10, 0.025], wind: [1, 0.4, 0.8, 1], cloud: [0.01, 0.22, 0.02, 0] },
    sky: { zenith: 0x4a90e4, horizon: 0xdcf0ff, cloud: 0xffffff, cloudShade: 0xb8ccf0, cover: 0.4 },
    tex: [['snow', ['#c6d4ec', '#d2def2', '#dfe8f5', '#eef3fa']], ['rock', ['#4c5670', '#6a7690', '#94a0b8', '#ccd6e4']], ['dirt', ['#7c8498', '#949cb0', '#b0b8c8', '#d0d8e0']], ['snow', ['#8ec0e4', '#a6d4ee', '#c0e4f6', '#def2fc']]],
    post: { bloom: 0.6, threshold: 0.93, saturation: 1.1, contrast: 1.05, vignette: 0.28 },
    water: { shallow: 0x8ad8f0, deep: 0x2a70b8, foam: 0xffffff, spark: 0xffffff, depthRange: 1.2, foamWidth: 0.3, frozen: 1 },
    grass: { colors: [0x9ab4c0, 0xb0c8d0, 0xc8dce0], tip: 0xf4fbff },
    ambient: 'snow', music: { root: 261.6, scale: [0, 2, 5, 7, 9], tempo: 0.62, bright: 0.7 },
  }),
  ember: T({
    atm: { sunDir: [0.25, 0.62, 0.5], sun: 0xffb890, sky: 0x7a4048, ground: 0x5a2014, shadow: 0x4a2848, fog: 0x3c1e28, fog2: 0xff7a40, fogParams: [45, 200, -6, 0.05], wind: [0.4, 0.9, 0.6, 1], cloud: [0.012, 0.4, 0.03, 0] },
    sky: { zenith: 0x1c1018, horizon: 0x8a3428, cloud: 0x5a3038, cloudShade: 0x24121c, cover: 0.8 },
    tex: [['rock', ['#2c2832', '#3e3844', '#544c58', '#7e7074']], ['rock', ['#1e1a24', '#342c36', '#4c4048', '#84696a']], ['dirt', ['#3a3436', '#4c4446', '#625858', '#847470']], ['lava', ['#2a0c08', '#8a2408', '#ff7a1a', '#ffd060']]],
    glow: [1.0, 0.42, 0.1, 0.9], strata: [2.2, 0.5],
    post: { bloom: 1.0, threshold: 0.72, saturation: 1.12, contrast: 1.1, vignette: 0.42 },
    water: { shallow: 0xffb030, deep: 0xe23a0a, foam: 0xfff0a0, spark: 0xffe080, depthRange: 0.9, foamWidth: 0.22, emissive: 0.4, speed: 0.35, wave: 0.02, crust: 1 },
    grass: { colors: [0x4a4048, 0x5a4c50, 0x6c5a58], tip: 0xff9a50 },
    ambient: 'embers', music: { root: 110, scale: [0, 1, 5, 7, 8], tempo: 0.55, bright: 0.8 },
  }),
  sky: T({
    atm: { sunDir: [0.5, 0.75, 0.36], sun: 0xfff8e6, sky: 0xb8dcff, ground: 0xa8b0d0, shadow: 0x6482d4, fog: 0xd6eaff, fog2: 0xfff4dc, fogParams: [95, 420, -40, 0.012], wind: [1, 0.3, 1.2, 1.2], cloud: [0.009, 0.3, 0.025, 0] },
    sky: { zenith: 0x2f78e0, horizon: 0xd4ecff, cloud: 0xffffff, cloudShade: 0xb0c4f0, cover: 0.55 },
    cloudLayers: [{ y: -34, cover: 1.7, opacity: 1, color: 0xc8daf6, shade: 0x7c9ade, scale: 0.016, speed: 0.004, seedOff: 0.4 }, { y: -20, cover: 0.58, opacity: 0.9, color: 0xdce8fa, shade: 0x94b0ea, scale: 0.024, speed: 0.008 }],
    tex: [['grass', ['#3f9a58', '#5cb866', '#8cd870', '#d0f088']], ['rock', ['#84809a', '#a6a0b6', '#ccc6d2', '#f0e8e0']], ['dirt', ['#a08868', '#b8a07c', '#d0b894', '#e8d4b0']], ['tile', ['#9c98b0', '#b6b2c8', '#d0ccdc', '#ecE8f4'.toLowerCase()]]],
    post: { bloom: 0.72, threshold: 0.86, saturation: 1.14, contrast: 1.05, vignette: 0.26 },
    water: { shallow: 0x7ae6e0, deep: 0x2e8ad0, foam: 0xffffff, spark: 0xffffff },
    grass: { colors: [0x4ea85c, 0x62bc66, 0x84d06e], tip: 0xe8ffa0 },
    ambient: 'pollen', music: { root: 233, scale: [0, 2, 4, 7, 9, 11], tempo: 0.48 },
  }),
  ruins: T({
    atm: { sunDir: [0.72, 0.44, 0.32], sun: 0xffc890, sky: 0xd0b0e0, ground: 0x94705c, shadow: 0x5c4c9c, fog: 0xeeb8a4, fog2: 0xffd890, fogParams: [60, 260, -4, 0.035], wind: [0.9, 0.3, 0.8, 1], cloud: [0.011, 0.3, 0.02, 0] },
    sky: { zenith: 0x4a5cbc, horizon: 0xffb488, cloud: 0xffd4b4, cloudShade: 0xa874a4, cover: 0.55 },
    tex: [['grass', ['#5c8440', '#789c4c', '#9cb45c', '#d8d488']], ['rock', ['#86685a', '#a48470', '#c4a48c', '#ecd4b4']], ['dirt', ['#96765a', '#b08e6c', '#cca888', '#e4c8a6']], ['tile', ['#948880', '#aea298', '#cac0b4', '#eae2d6']]],
    post: { bloom: 0.8, threshold: 0.84, saturation: 1.14, contrast: 1.07, vignette: 0.34 },
    water: { shallow: 0x7adcc8, deep: 0x2a78a8, foam: 0xfff4e0, spark: 0xffe8c0 },
    grass: { colors: [0x789a48, 0x8caa52, 0xa6b65e], tip: 0xf2e494 },
    ambient: 'leaves', music: { root: 164.8, scale: [0, 2, 3, 7, 9], tempo: 0.56 },
  }),
  cavern: T({
    atm: { sunDir: [0.12, 0.95, 0.22], sun: 0xc0c6ff, sky: 0x4a4098, ground: 0x241a44, shadow: 0x3c3484, fog: 0x140e2c, fog2: 0x3c2c78, fogParams: [42, 150, -6, 0.06], wind: [0.5, 0.5, 0.4, 0.6], cloud: [0.02, 0.0, 0.01, 0] },
    sky: { zenith: 0x05031a, horizon: 0x181040, cloud: 0x181040, cloudShade: 0x05031a, cover: 0 },
    tex: [['rock', ['#403c68', '#565284', '#726ea8', '#a8a0d8']], ['rock', ['#1c1830', '#2a2644', '#403c5c', '#6c6494']], ['dirt', ['#2c2838', '#3e3a4c', '#545064', '#787490']], ['lava', ['#180c30', '#4a2aa0', '#9a6cff', '#e0c8ff']]],
    glow: [0.55, 0.4, 1.0, 0.85], strata: [2.6, 0.45],
    post: { bloom: 1.1, threshold: 0.62, saturation: 1.16, contrast: 1.08, vignette: 0.5 },
    water: { shallow: 0x48e6d6, deep: 0x0c3468, foam: 0xc8fff4, spark: 0xa0fff0, emissive: 0.3, depthRange: 1.4, foamWidth: 0.26 },
    grass: { colors: [0x3a3c7a, 0x4a4c94, 0x5c64b0], tip: 0x9ae8ff },
    ambient: 'motes', music: { root: 138.6, scale: [0, 2, 3, 7, 8], tempo: 0.7, bright: 0.75 },
  }),
  crown: T({
    atm: { sunDir: [-0.56, 0.56, 0.42], sun: 0xffe2aa, sky: 0xf4dcc8, ground: 0x9c8a6a, shadow: 0x6c5aaa, fog: 0xffe2c0, fog2: 0xfff0b4, fogParams: [85, 400, -30, 0.012], wind: [1, 0.4, 1, 1], cloud: [0.009, 0.24, 0.02, 0] },
    sky: { zenith: 0x4878d8, horizon: 0xffd8a0, cloud: 0xfff0d4, cloudShade: 0xc898b4, cover: 0.5 },
    cloudLayers: [{ y: -36, cover: 1.7, opacity: 1, color: 0xf0cca8, shade: 0xa878ac, scale: 0.016, speed: 0.004, seedOff: 0.4 }, { y: -22, cover: 0.58, opacity: 0.9, color: 0xf6d8b8, shade: 0xbc8cb8, scale: 0.024, speed: 0.008 }],
    tex: [['grass', ['#4f9a50', '#6cb65c', '#9cd468', '#e0f088']], ['wood', ['#5a4030', '#7a5a40', '#a07c58', '#d0b080']], ['dirt', ['#8a6a48', '#a48458', '#c0a070', '#e0c898']], ['sand', ['#c89838', '#dcb04c', '#ecc868', '#f8e090']]],
    glow: [1, 0.8, 0.3, 0.3], strata: [1.2, 0.4],
    post: { bloom: 0.85, threshold: 0.82, saturation: 1.15, contrast: 1.06, vignette: 0.3 },
    water: { shallow: 0x8af0e0, deep: 0x2e90d0, foam: 0xffffff, spark: 0xffffff },
    grass: { colors: [0x58a850, 0x70bc5a, 0x94d066], tip: 0xfff0a0 },
    ambient: 'leaves', music: { root: 196, scale: [0, 2, 4, 7, 9, 11], tempo: 0.44 },
  }),
};
