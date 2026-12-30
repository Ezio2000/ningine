// VFX recipes — elemental hits, reactions, explosions, ambience. Everything goes through ningine's pooled particles & ribbons.
//
// One rule for all of it: an effect is made of matter, and matter moves. Water is drops and a wet mark, ice is crystals and rime, fire is flames
// and soot, stone is rubble and dust, wind is the things it carries, lightning is a thin line that is gone at once. Nothing here is a bare light:
// no halo, no ring, no flare, no glow laid over the scene. A blast is read from what it throws and what it leaves on the ground, not from how
// bright it is — so twenty of them at once still leave the battlefield legible. What burns is drawn additively (flame, spark, lightning) and is
// only ever as big as the thing that burns; everything else is alpha-blended and takes the scene's light.
import * as N from 'ningine';
import { EL, ICON, INK } from '../themes/elements.js';
const S = N.SPR, TAU = Math.PI * 2;
/** the bit of matter each element is made of, for anything that throws "some of that element" about */
const BIT = { fire: S.flame, water: S.drop, volt: S.fork, ice: S.flake, wind: S.gust, stone: S.chunk, flora: S.leaf, steam: S.puff };
/** which of those burn (drawn additively) */
const LIT = { fire: 1, volt: 1 };
/** what comes up when something falls into a liquid: the crown it throws up, its drops, the rings that run out over it */
const SPLASH = { water: [0xdff2ff, 0xe8f8ff, 0xffffff], lava: [0xffa038, 0xffc458, 0xffd070] };

export class FX {
  /** ctx: {particles, iconSprites, ribbons, shake(a)}. Set `wetAt(x, z, y) → 'water' | 'lava' | null` to tell it where something liquid lies, and what: nothing leaves a mark there, and what splashes up is that */
  constructor(ctx) { this.ctx = ctx; this.p = ctx.particles; this.icons = ctx.iconSprites; this.rib = ctx.ribbons; this.rng = new N.RNG(9); this.ambT = {}; this.wetAt = null; this.icyAt = null; }
  col(el) { return EL[el] || EL.phys; }
  bit(el) { return BIT[el] ?? S.dot; }
  /** matter: alpha-blended unless it says otherwise */
  m(o) { if (!o.blend) o.blend = 'alpha'; this.p.emit(o); }
  // ── building blocks ──
  dust(x, y, z, n = 6, col = 0xd8ccb0, size = 0.5) { this.m({ pos: [x, y + 0.15, z], count: n, frame: S.dust, life: [0.5, 0.95], speed: [0.8, 2.2], ringOut: 0.5, drag: 2.5, size: [size * 0.6, size * 1.2], grow: 2.2, color: col, alpha: 0.55, fadeOut: 0.7, spin: 1 }); }
  sparks(x, y, z, n, color, speed = 6, g = 9) { this.p.emit({ pos: [x, y, z], count: n, frame: S.streak, life: [0.25, 0.6], speed: [speed * 0.4, speed], gravity: g, drag: 1.5, size: [0.07, 0.14], stretch: 0.12, color, fadeOut: 0.5 }); }
  embers(x, y, z, n, color = 0xffc060, sp = 4) { this.p.emit({ pos: [x, y, z], count: n, frame: S.spark, life: [0.5, 1.1], speed: [sp * 0.3, sp], dir: [0, 1, 0], spread: 0.9, gravity: 4, drag: 1.2, size: [0.12, 0.28], color, colorEnd: 0xff3010, spin: 3, fadeOut: 0.6 }); }
  /** billows that rise and thin out (steam, frost mist, smoke: the colour says which) */
  puff(x, y, z, n, k = 1, color = 0xffffff, alpha = 0.5, rise = 1) { this.m({ pos: [x, y, z], count: n, frame: [S.puff, S.puff, S.wisp], radius: 0.45 * k, life: [0.9, 1.7], speed: [0.8 * rise, 2.4 * rise], dir: [0, 1, 0], spread: 0.5, drag: 1.2, size: [0.5 * k, 1.0 * k], grow: 2.1, color, alpha, spin: 0.7, fadeIn: 0.12, fadeOut: 0.65, delay: [0, 0.2] }); }
  steam(x, y, z, n, k = 1, color = 0xffffff) { this.puff(x, y, z, n, k, color, 0.46, 1.3); }
  smoke(x, y, z, n, k = 1, color = 0x2e2830) { this.m({ pos: [x, y, z], count: n, frame: [S.smoke, S.puff], radius: 0.3 * k, life: [1.0, 1.9], speed: [0.6, 2.2], dir: [0, 1, 0], spread: 0.6, drag: 1.3, size: [0.6 * k, 1.2 * k], grow: 2.3, color, alpha: 0.5, spin: 0.6, fadeIn: 0.1, fadeOut: 0.6, delay: [0, 0.15] }); }
  /** the push of a blast, read from what it moves: dust and grit thrown flat along the ground, coming to rest about r out */
  kick(x, y, z, r, col = 0xd8ccb0, n = 0) {
    n = n || Math.round(6 + r * 4); const d = 3.2;
    this.m({ pos: [x, y + 0.18, z], count: n, frame: S.dust, life: [0.45, 0.7], speed: [r * d * 0.75, r * d * 1.1], ringOut: 0.06, drag: d, size: [0.3, 0.6], grow: 2.4, color: col, alpha: 0.5, fadeIn: 0.04, fadeOut: 0.7, spin: 1 });
    this.m({ pos: [x, y + 0.25, z], count: Math.ceil(n * 0.6), frame: S.streak, life: [0.3, 0.45], speed: [r * d * 0.9, r * d * 1.3], ringOut: 0.02, drag: d, size: [0.1, 0.18], stretch: 0.1, color: col, alpha: 0.6, fadeOut: 0.6 });
  }
  /** matter drawn in to a point from a circle around it: something is being made here */
  gather(x, y, z, r, n, frame, color, o = {}) {
    const rng = this.rng, life = o.life ?? 0.42, lit = o.lit; for (let i = 0; i < n; i++) { const a = rng.next() * TAU, rr = r * rng.range(0.75, 1.1), h = rng.range(0, o.h ?? 1.2), d = rng.range(0, o.stagger ?? 0.12);
      this.p.emit({ pos: [x + Math.cos(a) * rr, y + h, z + Math.sin(a) * rr], count: 1, frame, blend: lit ? 'add' : 'alpha', life: [life, life], vel: [(-Math.cos(a) * rr) / life, ((o.lift ?? 0.6) - h) / life, (-Math.sin(a) * rr) / life], size: o.size ?? [0.16, 0.3], grow: 0.5, color, colorEnd: o.colorEnd, spin: o.spin ?? 4, stretch: o.stretch ?? 0, fadeIn: 0.2, fadeOut: 0.2, delay: [d, d] }); }
  }
  /** matter thrown up and out, to fall back under its own weight */
  spray(x, y, z, n, frame, color, o = {}) { this.p.emit({ pos: [x, y, z], count: n, frame, blend: o.lit ? 'add' : 'alpha', radius: o.radius ?? 0.2, life: o.life ?? [0.45, 0.85], speed: o.speed ?? [1.5, 4.5], dir: [0, o.up ?? 1, 0], spread: o.spread ?? 0.9, gravity: o.gravity ?? 13, drag: o.drag ?? 0.6, size: o.size ?? [0.14, 0.3], grow: o.grow ?? 1, color, colorEnd: o.colorEnd, spin: o.spin ?? 7, stretch: o.stretch ?? 0, alpha: o.alpha ?? 1, delay: o.delay }); }
  /** a mark left on the ground (scorch, frost, a wet blot, cracks) */
  decal(frame, x, y, z, size, color, life = 1.6, o = {}) { if ((frame === S.crack || frame === S.scorch) && this.icyAt && this.icyAt(x, z)) color = frame === S.crack ? 0xf4fbff : 0xa8cfe6; this.p.emit({ pos: [x, y + (o.lift ?? 0.1), z], count: 1, frame, blend: 'alpha', size: [size, size], grow: o.grow ?? 1, life: [life, life], color, alpha: o.alpha ?? 0.8, flat: true, rot: o.rot ?? this.rng.next() * 6, spin: o.spin ?? 0, fadeIn: o.fadeIn ?? 0.06, fadeOut: o.fadeOut ?? 0.6, sEase: 1, delay: o.delay ? [o.delay, o.delay] : undefined }); }
  /** what an element leaves where it struck: the same ground, changed */
  stain(el, x, y, z, k = 1, life = 2.6) {
    const lq = this.wetAt && this.wetAt(x, z, y); if (lq) { this.decal(S.ripple, x, y, z, 0.5 * k, SPLASH[lq][2], 0.6, { grow: 2.4, alpha: 0.4 }); return; }   // what is liquid keeps no mark: it only stirs
    if (el === 'fire') this.decal(S.scorch, x, y, z, 1.6 * k, 0x1a1210, life, { alpha: 0.55 });
    else if (el === 'water') this.decal(S.splat, x, y, z, 1.5 * k, 0x1c3f66, life * 0.8, { alpha: 0.42, grow: 1.15 });
    else if (el === 'ice') { this.decal(S.frost, x, y, z, 1.9 * k, 0xeaf8ff, life, { alpha: 0.8, grow: 1.25 }); this.decal(S.splat, x, y, z, 1.3 * k, 0xbfe6f4, life, { alpha: 0.35 }); }
    else if (el === 'volt') this.decal(S.crack, x, y, z, 1.7 * k, 0x2a1c40, life, { alpha: 0.6 });
    else if (el === 'stone') this.decal(S.crack, x, y, z, 1.7 * k, 0x2a1c10, life, { alpha: 0.55 });
    else if (el === 'flora') this.decal(S.splat, x, y, z, 1.3 * k, 0x3f7a1c, life, { alpha: 0.4 });
  }
  /** upright shapes that shoot out of the ground in a ring (ice spikes, crystals, thorns, sprouts) */
  spikes(x, y, z, r, n, color, o = {}) { const rng = this.rng, h = o.h ?? 1.1, a0 = rng.next() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283 + rng.range(-0.2, 0.2), rr = r * rng.range(0.82, 1.08), hh = h * rng.range(0.7, 1.25), d = (o.delay ?? 0) + rng.range(0, o.stagger ?? 0.08); this.p.emit({ pos: [x + Math.cos(a) * rr, y + hh * 0.42, z + Math.sin(a) * rr], count: 1, frame: o.frame ?? S.crystal, blend: 'alpha', size: [hh * 0.25, hh * 0.25], grow: 4, life: [o.life ?? 0.9, (o.life ?? 0.9) * 1.25], color, colorEnd: o.colorEnd, rot: rng.range(-0.38, 0.38), fadeIn: 0.03, fadeOut: 0.28, sEase: 1, delay: [d, d] }); } }
  /** particles thrown along a circle's tangent: reads as a spin */
  whirl(x, y, z, r, n, color, o = {}) { const rng = this.rng, sp = o.speed ?? 8, dir = o.dir ?? 1; for (let i = 0; i < n; i++) { const a = rng.next() * 6.283, rr = r * rng.range(0.35, 1); this.p.emit({ pos: [x + Math.cos(a) * rr, y + rng.range(0.1, o.h ?? 1.6), z + Math.sin(a) * rr], count: 1, frame: o.frame ?? S.streak, blend: o.lit ? 'add' : 'alpha', life: o.life ?? [0.3, 0.55], vel: [-Math.sin(a) * sp * dir - Math.cos(a) * sp * 0.25, o.rise ?? 1.2, Math.cos(a) * sp * dir - Math.sin(a) * sp * 0.25], drag: 1.2, size: o.size ?? [0.12, 0.22], stretch: o.stretch ?? 0.2, color, alpha: o.alpha ?? 0.8, spin: o.spin, delay: o.delay ? [0, o.delay] : undefined }); } }
  /** short lightning arcs jumping out of a point */
  arcs(x, y, z, r, n, color, w = 0.12, life = 0.14) { for (let i = 0; i < n; i++) { const a = this.rng.next() * 6.283, rr = r * this.rng.range(0.6, 1); this.rib.bolt([x, y, z], [x + Math.cos(a) * rr, y + this.rng.range(-0.7, 0.5), z + Math.sin(a) * rr], { width: w, color, life: life * this.rng.range(0.8, 1.3), jag: 0.35, forks: 0 }); } }
  /** lightning that crawls over the ground outward from a point, and is gone */
  crawl(x, y, z, r, n, color, w = 0.1) { const rng = this.rng; for (let i = 0; i < n; i++) { const a = rng.next() * TAU, r0 = r * rng.range(0, 0.4), r1 = r * rng.range(0.7, 1); this.rib.bolt([x + Math.cos(a) * r0, y + 0.2, z + Math.sin(a) * r0], [x + Math.cos(a + 0.3) * r1, y + 0.2, z + Math.sin(a + 0.3) * r1], { width: w, color, life: rng.range(0.1, 0.18), jag: 0.3, forks: 1 }); } }
  /** lightning glyphs flickering around a point */
  forks(x, y, z, n, color, size = 1, spread = 0.6) { this.p.emit({ pos: [x, y, z], count: n, frame: S.fork, radius: spread, life: [0.07, 0.16], size: [size * 0.6, size * 1.1], color, alpha: 0.9, fadeIn: 0.01, fadeOut: 0.3, delay: [0, 0.22] }); }
  /**
   * Fire. Every flame is a body of colour with a small bright heart: it reads as fire against any ground and lights nothing but itself.
   * Takes what particles.emit takes; `color` / `colorEnd` are the heart and what the body cools to (default: yellow, deep red)
   */
  flame(o) {
    const size = o.size ?? [0.3, 0.6], n = o.count ?? 1;
    this.p.emit({ grow: 0.3, gravity: -2.5, ...o, frame: S.flame, blend: 'alpha', color: o.body ?? 0xff7a1c, colorEnd: o.colorEnd ?? 0x9a1c08, alpha: 0.92 });
    this.p.emit({ grow: 0.3, gravity: -2.5, ...o, frame: S.flame, blend: 'add', count: Math.max(1, Math.round(n * 0.6)), size: [size[0] * 0.5, size[1] * 0.55], color: o.color ?? 0xffd060, colorEnd: 0xff8a20 });
  }
  flames(x, y, z, n, k = 1, hi = 0xffd060, dark = 0x9a1c08, o = {}) { this.flame({ pos: [x, y, z], count: n, radius: o.radius ?? 0.2 * k, flatSpawn: o.flat, life: o.life ?? [0.35, 0.75], speed: [0.5, 2.4 * k], dir: [0, 1, 0], spread: o.spread ?? 0.6, size: [0.35 * k, 0.8 * k], color: hi, colorEnd: dark, gravity: -3, drag: 1, delay: o.delay }); }
  /**
   * What clings to a thing shows as that matter coming off it: one mote of `el` at a point — a drip, a flake of rime, a lick of flame, a spark, a leaf, a wisp of
   * moving air, a crumb of stone. Whoever carries it — a piece, a creature — says where and how often. o: {quick: the green is quickened, hot: it is properly alight}
   */
  cling(el, x, y, z, o = {}) {
    const rng = this.rng, pos = [x, y, z];
    if (el === 'water') this.p.emit({ pos, count: 1, frame: S.drop, blend: 'alpha', life: [0.4, 0.6], vel: [0, -0.5, 0], gravity: 9, size: [0.1, 0.18], stretch: 0.06, color: 0x7cc4ff });
    else if (el === 'ice' || el === 'frozen') this.p.emit({ pos, count: 1, frame: rng.chance(0.5) ? S.flake : S.crystal, blend: 'alpha', life: [0.7, 1.2], vel: [0, -0.3, 0], gravity: 0.6, size: [0.12, 0.24], color: 0xeaffff, spin: 2, fadeIn: 0.2 });
    else if (el === 'fire') { this.flame({ pos, count: 1, life: [0.3, 0.6], speed: [0.4, 1.4], dir: [0, 1, 0], spread: 0.3, size: [0.3, 0.6], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); if (o.hot && rng.chance(0.2)) this.smoke(x, y, z, 1, 0.6, 0x2a2428); }
    else if (el === 'volt') this.forks(x, y, z, 1, 0xb088ff, 0.65, 0.1);
    else if (el === 'flora' || el === 'quicken') this.p.emit({ pos, count: 1, frame: o.quick || el === 'quicken' ? S.sprout : S.leaf, blend: 'alpha', life: [0.7, 1.2], speed: [0.3, 1], gravity: 2, size: [0.12, 0.2], color: o.quick || el === 'quicken' ? 0xb8f030 : 0x96d838, spin: 5 });
    else if (el === 'wind') this.p.emit({ pos, count: 1, frame: S.gust, blend: 'alpha', life: [0.4, 0.6], speed: [1, 2.5], size: [0.4, 0.7], color: 0xd8fff0, alpha: 0.6, fadeIn: 0.2 });
    else if (el === 'stone') this.p.emit({ pos, count: 1, frame: S.chunk, blend: 'alpha', life: [0.5, 0.8], vel: [0, 0.6, 0], gravity: 9, size: [0.08, 0.16], color: 0xd8b070, spin: 6 });
  }
  drops(x, y, z, n, k = 1, color = 0x58b4ff) { this.spray(x, y, z, n, S.drop, color, { speed: [1.6 * k, 4.6 * k], size: [0.12, 0.26], stretch: 0.06, spin: 0 }); }

  /** element-flavoured impact: each element has its own silhouette, not just its own colour */
  hit(el, x, y, z, k = 1) {
    const c = this.col(el), gy = y - 0.6;
    if (el === 'fire') { // a lick of flame, embers, soot, a scorch
      this.flames(x, y, z, 9 * k, 1.2, c.hi, c.dark, { spread: 0.9 }); this.embers(x, y, z, 5 * k); this.smoke(x, y + 0.4, z, 2, 0.8, 0x2a2228); this.stain('fire', x, gy, z, k);
    } else if (el === 'water') { // a crown, drops, a wet blot
      this.m({ pos: [x, y - 0.1, z], count: 1, frame: S.crown, life: [0.34, 0.34], size: [0.5 * k, 0.5 * k], grow: 3.4, color: 0x8ad0ff, sEase: 1, fadeIn: 0.02, fadeOut: 0.6 });
      this.drops(x, y, z, 10 * k, 1); this.m({ pos: [x, y, z], count: 3, frame: S.bubble, life: [0.5, 0.9], speed: [0.3, 1.2], size: [0.2, 0.42], color: c.hi, gravity: -1.5, alpha: 0.8 }); this.stain('water', x, gy, z, k);
    } else if (el === 'volt') { // forked flashes, sparks, a burnt figure on the ground
      this.forks(x, y, z, 3 * k, 0xa070ff, 1.1 * k); this.sparks(x, y, z, 8 * k, 0xc098ff, 8, 2); this.arcs(x, y, z, 1.3 * k, 2, 0x9a60ff, 0.1, 0.12); this.stain('volt', x, gy, z, 0.8 * k, 1.6);
    } else if (el === 'ice') { // crystals, snow, breath of mist, rime
      this.spray(x, y, z, 5 * k, S.crystal, 0xd0f4ff, { speed: [1.2, 3.6], up: 0.7, spread: 1, gravity: 9, size: [0.22, 0.44], colorEnd: 0x58b8f0, spin: 6 });
      this.m({ pos: [x, y, z], count: 5 * k, frame: S.flake, life: [0.6, 1], speed: [0.5, 2], drag: 2, gravity: 1, size: [0.14, 0.28], color: 0xffffff, spin: 3 }); this.puff(x, y, z, 2, 0.8, 0xbfe6f4, 0.3, 0.3); this.stain('ice', x, gy, z, 0.85 * k, 1.8);
    } else if (el === 'wind') { // slashing crescents, a curl of air, what it tore loose
      this.m({ pos: [x, y, z], count: 3 * k, frame: S.arc, radius: 0.3, life: [0.22, 0.34], size: [0.5, 0.8], grow: 2.4, color: 0xd8fff0, alpha: 0.85, sEase: 1, spin: 5, fadeIn: 0.02, fadeOut: 0.6 });
      this.whirl(x, gy, z, 0.9 * k, 6 * k, c.hi, { speed: 7, h: 1.2 }); this.spray(x, y, z, 4, S.leaf, 0x8fe0a0, { speed: [1.5, 3.5], gravity: 2, drag: 1.5, size: [0.14, 0.24], spin: 8 }); this.dust(x, gy, z, 3, 0xdfe8d8, 0.5);
    } else if (el === 'stone') { // rubble, dust, cracked ground
      this.spray(x, y, z, 7 * k, S.chunk, 0xc8a868, { speed: [2, 5.5], gravity: 17, size: [0.16, 0.36], colorEnd: 0x8a6a40, spin: 9 }); this.dust(x, y - 0.2, z, 5, 0xd8c090, 0.6); this.stain('stone', x, gy, z, k);
    } else if (el === 'flora') { // a blossom, leaves, drifting pollen
      this.m({ pos: [x, y, z], count: 1, frame: S.flower, life: [0.5, 0.5], size: [0.3 * k, 0.3 * k], grow: 3.6, color: 0xf0ff9a, colorEnd: 0x7ac828, sEase: 1, spin: 2, fadeOut: 0.5 });
      this.spray(x, y, z, 7 * k, [S.leaf, S.petal], c.color, { speed: [1, 3.5], gravity: 3, drag: 1.5, size: [0.16, 0.3], colorEnd: c.hi });
      this.m({ pos: [x, y, z], count: 5, frame: S.dot, radius: 0.5, life: [0.8, 1.5], speed: [0.2, 0.9], size: [0.05, 0.1], color: 0xf4ff9a, gravity: -0.6, fadeIn: 0.2 });
    } else if (el === 'steam') { this.steam(x, y, z, 5 * k, 0.9 * k); }
    else { this.sparks(x, y, z, 5 * k, 0xfff0d0, 5); this.dust(x, y - 0.2, z, 2); this.m({ pos: [x, y, z], count: 1, frame: S.arc, life: [0.18, 0.18], size: [0.5, 0.5], grow: 2.2, color: 0xffffff, sEase: 1, fadeOut: 0.6 }); }
  }
  /** a blast: fire for a moment, then what it threw — rubble, soot, a pall of smoke — and the ground it left */
  explosion(x, y, z, r, color = 0xff8840, hi = 0xfff0b0) {
    this.flames(x, y + 0.3, z, 14, 1.2 + r * 0.25, hi, color, { radius: r * 0.25, spread: 1, life: [0.25, 0.6] });
    this.smoke(x, y + 0.5, z, 4, 0.9 + r * 0.25, 0x7c6e76); this.spray(x, y + 0.3, z, 10, S.chunk, 0x5a4a40, { speed: [r * 2, r * 5], gravity: 18, size: [0.14, 0.34], spin: 10 });
    this.sparks(x, y + 0.3, z, 12, hi, r * 5.5, 14); this.embers(x, y + 0.4, z, 8, hi, r * 3.2); this.kick(x, y, z, r * 1.5, 0xc8b8a0);
    this.decal(S.scorch, x, y, z, r * 1.7, 0x2a201c, 2.4, { alpha: 0.42 }); this.decal(S.crack, x, y, z, r * 1.5, 0x2c201c, 2.2, { alpha: 0.42, lift: 0.12 });
  }
  /** a small gold chevron over a target struck from above */
  highGround(x, y, z) { this.p.emit({ pos: [x, y + 0.5, z], count: 1, frame: S.chev, blend: 'alpha', life: [0.5, 0.5], vel: [0, -2.2, 0], drag: 3, size: [0.5, 0.5], color: 0xffe08a, rot: false, fadeIn: 0.1, fadeOut: 0.5 }); }
  iconPop(idx, x, y, z, size = 1.3) { this.icons.emit({ pos: [x, y, z], count: 1, frame: idx, blend: 'alpha', life: [1.0, 1.0], vel: [0, 1.5, 0], drag: 2.2, size: [size * 0.35, size * 0.35], grow: 1 / 0.35, sEase: 1, rot: false, fadeIn: 0.06, fadeOut: 0.3 }); }
  /** the same meetings, where it is only the ground they happen on, and many of them: a stir of what met, no more */
  stir(type, x, y, z, el) {
    switch (type) {
      case 'frozen': case 'melt': this.stain('ice', x, y, z, 0.8, 1.6); this.m({ pos: [x, y + 0.2, z], count: 3, frame: S.flake, radius: 0.5, life: [0.5, 0.9], speed: [0.4, 1.4], drag: 2, size: [0.12, 0.22], color: 0xf4fbff, spin: 3 }); break;
      case 'vaporize': case 'condense': this.steam(x, y + 0.2, z, 3, 0.8); break;
      case 'charged': case 'superconduct': case 'quicken': case 'aggravate': this.crawl(x, y, z, 0.9, 2, 0x9a68ff, 0.07); this.sparks(x, y + 0.3, z, 3, 0xc0a0ff, 4, 3); break;
      case 'burning': this.flames(x, y + 0.1, z, 3, 0.7, 0xffd060, 0xb02808, { spread: 0.7 }); this.embers(x, y + 0.2, z, 2); break;
      case 'bloom': case 'burst': this.spray(x, y + 0.2, z, 4, [S.leaf, S.petal], 0xb4e060, { speed: [0.8, 2.2], gravity: 3, drag: 1.5, size: [0.12, 0.24], spin: 6, colorEnd: 0x6aa830 }); break;
      default: this.m({ pos: [x, y + 0.3, z], count: 4, frame: this.bit(el), radius: 0.4, life: [0.4, 0.7], speed: [1.2, 3], drag: 2, size: [0.12, 0.22], color: this.col(el).color, spin: 5 });
    }
  }
  /**
   * Reaction flourish — built from the two things that met, turning into what they leave: the cause can be read off the picture.
   * `el`: the other element, for the reactions that take one (swirl, crystal)
   */
  reaction(type, x, y, z, el) {
    const idx = ICON[type], g = this.ctx, my = y + 0.7; if (idx !== undefined) this.iconPop(idx, x, y + 1.6, z);
    switch (type) {
      case 'vaporize': // fire meets water: the flame goes out in a column of steam, and what is left of the water spits
        this.flames(x, y + 0.2, z, 4, 0.8, 0xffd060, 0xc02800, { life: [0.15, 0.3] }); this.steam(x, y + 0.3, z, 14, 1.2); this.spray(x, y + 0.4, z, 10, S.drop, 0xd8f2ff, { speed: [2, 5], up: 1, spread: 0.5, drag: 2, size: [0.08, 0.16], stretch: 0.08, spin: 0 });
        this.stain('water', x, y, z, 0.9, 1.2); break;
      case 'melt': // fire meets ice: the crystals slump and run
        this.spray(x, my, z, 7, S.crystal, 0xeaffff, { speed: [0.5, 2.2], up: 0.4, spread: 1, gravity: 10, size: [0.28, 0.5], grow: 0.15, colorEnd: 0x9ad4ff, spin: 4 }); this.drops(x, my, z, 14, 0.85);
        this.steam(x, y + 0.5, z, 5, 0.8); this.stain('water', x, y, z, 1.3, 3); break;
      case 'overload': // fire meets lightning: a blast that throws everything outward
        this.explosion(x, y, z, 2.4, 0xff3050, 0xff9ad8); this.arcs(x, my, z, 3.2, 5, 0xa050ff, 0.16, 0.18); this.forks(x, my, z, 4, 0xc080ff, 1.4, 1.3); this.kick(x, y, z, 3.6, 0xb8a8b8);
        this.smoke(x, y + 0.6, z, 2, 1.4, 0x8a7480); g.shake(0.55); break;
      case 'superconduct': // ice meets lightning: the current runs through the frost and leaves it brittle
        this.spikes(x, y, z, 1.1, 5, 0xd8d0ff, { h: 0.9, colorEnd: 0x7a58ff }); this.spikes(x, y, z, 2.1, 6, 0xc8ecff, { h: 0.55, delay: 0.1, colorEnd: 0x8a68ff });
        this.crawl(x, y, z, 3, 5, 0x9070ff); this.forks(x, my, z, 3, 0xa880ff, 1.1, 1.2);
        this.m({ pos: [x, y + 0.5, z], count: 10, frame: S.flake, life: [0.6, 1.1], speed: [2, 6], ringOut: 0.3, drag: 2.5, size: [0.18, 0.34], color: 0xe8e0ff, spin: 5 }); this.decal(S.frost, x, y, z, 3.6, 0xdcd4ff, 1.8, { alpha: 0.7, grow: 1.2 }); break;
      case 'charged': // water carries the current: with each beat arcs crawl over the wet thing and jump off it
        this.arcs(x, my, z, 1.05, 4, 0x9a68ff, 0.12, 0.15); this.forks(x, my, z, 3, 0xb088ff, 0.63, 0.7); this.sparks(x, my, z, 6, 0xc0a0ff, 6, 3);
        this.crawl(x, y, z, 1, 2, 0x9a68ff, 0.08); this.drops(x, my, z, 5, 0.7, 0xb8dcff); break;
      case 'frozen': // water meets ice: the target is locked in a crown of ice
        this.spikes(x, y, z, 0.85, 7, 0xe8fbff, { h: 1.7, life: 1.5, colorEnd: 0x58b8f0, stagger: 0.12 }); this.spikes(x, y, z, 1.35, 6, 0xc8f2ff, { h: 0.9, life: 1.2, delay: 0.08, colorEnd: 0x58b8f0 });
        this.stain('ice', x, y, z, 1.5, 2.4); this.m({ pos: [x, my, z], count: 10, frame: [S.flake, S.star], life: [0.6, 1.1], speed: [0.5, 2.5], drag: 2, size: [0.16, 0.34], color: 0xffffff, spin: 3 }); this.puff(x, y + 0.3, z, 4, 1.1, 0xbfe6f4, 0.28, 0.25); break;
      case 'shatter': // a heavy blow breaks the ice apart
        this.spray(x, my, z, 12, S.crystal, 0xe0f8ff, { speed: [3, 8.5], up: 0.6, spread: 1, gravity: 19, size: [0.3, 0.6], colorEnd: 0x58b8f0, spin: 11 });
        this.m({ pos: [x, my, z], count: 12, frame: S.shard, life: [0.4, 0.9], speed: [4, 9], ringOut: 0.5, gravity: 14, size: [0.14, 0.3], color: 0xdaf6ff, spin: 12 });
        this.kick(x, y, z, 2.4, 0xd8f0f8); this.decal(S.crack, x, y, z, 2.6, 0xd0eef8, 1.6, { alpha: 0.75 }); this.puff(x, my, z, 3, 1, 0xdff4fa, 0.3, 0.4); g.shake(0.3); break;
      case 'swirl': { // wind picks the other element up and throws it wider
        const c = this.col(el), bit = this.bit(el), lit = !!LIT[el];
        this.decal(S.spiral, x, y, z, 1.4, c.color, 0.6, { grow: 2.4, spin: 10, alpha: 0.7, lift: 0.16 });
        this.whirl(x, y, z, 2.2, 14, 0xe8fff4, { speed: 11, h: 2.2, rise: 2 }); this.whirl(x, y, z, 1.8, 10, lit ? c.hi : c.color, { frame: bit, lit, speed: 8, h: 2, rise: 2.4, stretch: 0, size: [0.13, 0.26], life: [0.45, 0.8], spin: 6, alpha: 1 });
        this.m({ pos: [x, y + 0.5, z], count: 10, frame: bit, blend: lit ? 'add' : 'alpha', life: [0.4, 0.7], speed: [5, 9], ringOut: 0.25, drag: 2.2, size: [0.12, 0.24], color: c.color, spin: 6 }); this.kick(x, y, z, 3, 0xdfeedd, 8); break; }
      case 'crystal': { // stone binds the other element: a gem grows around it, and rubble falls away
        const c = this.col(el);
        this.gather(x, my, z, 1.4, 8, S.chunk, 0xd8b070, { lift: 0.2, life: 0.3, size: [0.14, 0.26] }); this.gather(x, my, z, 1.2, 6, this.bit(el), c.color, { lit: !!LIT[el], lift: 0.2, life: 0.3, size: [0.2, 0.32] });
        this.m({ pos: [x, my + 0.2, z], count: 1, frame: S.facet, life: [0.7, 0.7], size: [0.3, 0.3], grow: 3.2, color: c.hi, colorEnd: 0xffb428, sEase: 1, rot: 0, fadeIn: 0.25, fadeOut: 0.35, delay: [0.22, 0.22] });
        this.spikes(x, y, z, 0.9, 5, c.color, { h: 0.9, life: 0.8, colorEnd: 0xffb428, delay: 0.2 }); this.stain('stone', x, y, z, 1, 2); break; }
      case 'burning': // fire eats what is green: with each beat it flares, and sparks fly off
        this.flames(x, y + 0.3, z, 4, 1.1, 0xffd060, 0xd02800, { radius: 0.45, spread: 0.5 }); this.embers(x, y + 0.5, z, 2, 0xffc050, 3.5); break;
      case 'bloom': // water feeds what is green: a bud bursts open
        this.m({ pos: [x, my, z], count: 1, frame: S.flower, life: [0.65, 0.65], size: [0.4, 0.4], grow: 4.2, color: 0xf4ffa0, colorEnd: 0x6ac020, sEase: 1, spin: 2.5, fadeOut: 0.45 });
        this.spikes(x, y, z, 0.7, 5, 0x6ab828, { frame: S.sprout, h: 1.0, life: 0.9, stagger: 0.2 }); this.spray(x, my, z, 9, [S.leaf, S.petal], 0xa8e850, { speed: [1.5, 4], gravity: 5, size: [0.18, 0.34], spin: 6 });
        this.drops(x, my, z, 7, 0.8); break;
      case 'quicken': // lightning charges what is green: the sap runs with it
        this.spikes(x, y, z, 0.9, 6, 0x8ad020, { frame: S.vine, h: 1.2, life: 0.8, stagger: 0.15 }); this.forks(x, my, z, 4, 0xa8f020, 1.0, 0.8); this.arcs(x, my, z, 1.4, 3, 0x9ae020, 0.1, 0.16); this.sparks(x, my, z, 8, 0xe0ffa0, 5, 2); break;
      case 'aggravate': // more lightning into a quickened target: a strike from above
        this.rib.bolt([x + this.rng.range(-1, 1), y + 6.5, z + this.rng.range(-1, 1)], [x, y + 0.3, z], { width: 0.3, color: 0x9a50ff, life: 0.2, jag: 0.6, forks: 2 }); this.rib.bolt([x, y + 6.5, z], [x, y + 0.3, z], { width: 0.09, color: 0xffffff, life: 0.12, jag: 0.4, forks: 0 });
        this.forks(x, my, z, 4, 0xb880ff, 1.2, 0.9); this.sparks(x, my, z, 10, 0xb8f060, 8, 2); this.stain('volt', x, y, z, 1, 1.8); this.kick(x, y, z, 1.6, 0xc8c0d8, 6); break;
      case 'spread': // more green into a quickened target: blades of leaf fly out
        this.m({ pos: [x, my, z], count: 14, frame: S.leaf, life: [0.3, 0.55], speed: [6, 11], ringOut: 0.25, drag: 2.6, size: [0.22, 0.38], stretch: 0.1, color: 0xb8f030, colorEnd: 0x4a9a18 });
        this.m({ pos: [x, my, z], count: 1, frame: S.flower, life: [0.42, 0.42], size: [0.4, 0.4], grow: 4.4, color: 0xd8ff60, sEase: 1, spin: 4, fadeOut: 0.6 }); this.spikes(x, y, z, 1.4, 6, 0x6ab828, { frame: S.vine, h: 1.1, life: 0.7 }); this.forks(x, my, z, 2, 0xa8f020, 0.9, 0.6); break;
      case 'burgeon': // fire sets a seed off: a burning green blast
        this.explosion(x, y, z, 2.0, 0xff8020, 0xd0ff60); this.spray(x, y + 0.6, z, 16, [S.leaf, S.petal], 0xb8f050, { speed: [3, 8], up: 0.7, spread: 1, gravity: 6, drag: 1, size: [0.2, 0.36], colorEnd: 0x301808, spin: 9, life: [0.8, 1.4] }); this.kick(x, y, z, 3.6, 0xb8c8a0); g.shake(0.6); break;
      case 'hyperbloom': // lightning sets a seed off: it becomes a homing bolt
        this.forks(x, my, z, 4, 0xa870ff, 1.2, 0.8); this.arcs(x, my, z, 1.6, 3, 0x8ad020, 0.12, 0.16); this.spray(x, my, z, 8, S.leaf, 0xa8e850, { speed: [2, 5], gravity: 4, size: [0.14, 0.26], spin: 8 }); this.sparks(x, my, z, 6, 0xe0ffa0, 6, 3); break;
      case 'condense': // cold wrings the water out of steam: the cloud sinks and rains
        this.puff(x, y + 1.2, z, 5, 1.1, 0xdfeef4, 0.4, -0.5); this.m({ pos: [x, y + 1.6, z], count: 14, frame: S.drop, radius: 0.9, flatSpawn: true, life: [0.35, 0.55], vel: [0, -5, 0], gravity: 9, size: [0.08, 0.16], stretch: 0.08, color: 0x8ac8ff });
        this.stain('water', x, y, z, 1.2, 2); break;
    }
  }
  /** 质变: a thing becomes another — its element is drawn into it from all round, then it throws off what it was */
  turn(el, x, y, z, r = 1.6, by = y - 0.8) {
    const c = this.col(el), lit = !!LIT[el];
    this.gather(x, by, z, r * 1.5, 16, this.bit(el), lit ? c.hi : c.color, { lit, lift: y - by, h: 1.8, life: 0.38, size: [0.18, 0.34] });
    this.m({ pos: [x, y, z], count: 12, frame: this.bit(el), blend: lit ? 'add' : 'alpha', life: [0.45, 0.8], speed: [2, 5], dir: [0, 1, 0], spread: 0.8, gravity: 6, size: [0.16, 0.3], color: c.hi, colorEnd: c.color, spin: 6, delay: [0.36, 0.42] });
    this.dust(x, by, z, 8, 0xd8d0c4, 0.7); this.stain(el, x, by, z, r * 0.7, 2.2);
  }
  /** a thing falls back to what it was: its element leaves it */
  spent(el, x, y, z, by = y - 0.8) { const c = this.col(el); this.puff(x, y, z, 5, 0.9, 0xc8c4d0, 0.4, 0.8); this.m({ pos: [x, y, z], count: 8, frame: this.bit(el), blend: LIT[el] ? 'add' : 'alpha', life: [0.5, 0.9], speed: [1, 3], ringOut: 0.6, drag: 1.5, gravity: 5, size: [0.14, 0.26], color: c.color, colorEnd: 0x6a6878, spin: 5 }); this.dust(x, by, z, 8, 0xc8c4d0, 0.8); }
  /** a level gained (motes climb it) or lost (they drain away) */
  level(el, x, y, z, up, by = y - 0.8) {
    const c = this.col(el), rng = this.rng, lit = !!LIT[el];
    if (up) for (let i = 0; i < 14; i++) { const a = rng.next() * TAU, rr = rng.range(0.5, 0.9), d = rng.range(0, 0.25); this.p.emit({ pos: [x + Math.cos(a) * rr, by + rng.range(0, 0.4), z + Math.sin(a) * rr], count: 1, frame: this.bit(el), blend: lit ? 'add' : 'alpha', life: [0.6, 0.9], vel: [-Math.sin(a) * 2.4, rng.range(2.6, 4.2), Math.cos(a) * 2.4], drag: 1.4, size: [0.16, 0.3], grow: 0.4, color: c.hi, colorEnd: c.color, spin: 5, delay: [d, d] }); }
    else { this.puff(x, y, z, 4, 0.8, 0xc8c4d0, 0.35, 0.6); this.m({ pos: [x, y + 0.6, z], count: 8, frame: this.bit(el), blend: lit ? 'add' : 'alpha', life: [0.5, 0.8], speed: [0.5, 1.5], gravity: 7, size: [0.14, 0.26], color: c.color, colorEnd: 0x6a6878, spin: 4 }); }
  }
  /** an orb comes down and lets go: a streak of its element out of the sky, then that element thrown out as far as it reaches */
  orb(el, x, y, z, r) {
    const c = this.col(el), bit = this.bit(el), lit = !!LIT[el];
    for (let i = 0; i < 8; i++) { const h = 2 + i * 1.6; this.p.emit({ pos: [x + h * 0.09, y + h, z - h * 0.18], count: 1, frame: bit, blend: lit ? 'add' : 'alpha', life: [0.2, 0.3], vel: [-0.09 * 30, -30, 0.18 * 30], size: [0.3, 0.5], stretch: 0.03, color: c.hi, colorEnd: c.color, alpha: 0.9 }); }
    this.hit(el, x, y + 0.5, z, 1.6);
    this.m({ pos: [x, y + 0.35, z], count: 20, frame: bit, blend: lit ? 'add' : 'alpha', life: [0.4, 0.7], speed: [r * 2.2, r * 3.4], ringOut: 0.12, drag: 3.2, size: [0.18, 0.34], color: lit ? c.hi : c.color, colorEnd: c.color, spin: 5, alpha: 0.95 });
    this.kick(x, y, z, r, el === 'stone' ? 0xd8c090 : 0xd8d4c8);
  }
  /** something comes up out of the black water: a crown of it goes up, drops fall back, rings run out over it */
  emerge(x, y, z, r) {
    this.m({ pos: [x, y + 0.1, z], count: 2, frame: S.crown, radius: 0.2 * r, flatSpawn: true, life: [0.4, 0.55], size: [0.75 * r, 1.05 * r], grow: 2.1, color: INK.color, alpha: 0.95, sEase: 1, fadeOut: 0.5 }); this.drops(x, y + 0.15, z, Math.round(6 + 8 * r), 0.8 + 0.35 * r, INK.color);
    for (let i = 0; i < 2; i++) this.decal(S.ripple, x, y, z, 0.7 * r, INK.hi, 0.9, { grow: 2.3, alpha: 0.6, delay: i * 0.22 });
  }
  /** something falls in, or breaks through: what is thrown up is what lies there (nothing liquid: it was water that came down) */
  splash(x, y, z, k = 1) { const [crown, drop, ring] = SPLASH[(this.wetAt && this.wetAt(x, z, y)) || 'water']; this.m({ pos: [x, y + 0.05, z], count: 1, frame: S.crown, life: [0.3, 0.3], size: [0.4 * k, 0.4 * k], grow: 3, color: crown, alpha: 0.9, sEase: 1, fadeOut: 0.6 }); this.drops(x, y + 0.1, z, 10 * k, k, drop); this.decal(S.ripple, x, y - 0.05, z, 0.6 * k, ring, 0.6, { grow: 2.6, alpha: 0.5 }); }
  /** what a place gives off all the time, so much of it for dt seconds: 'spray' at the foot of a fall, 'steam' over a hot spring, 'embers' over melt, 'smoke' out of a mountain. k: how wide it is */
  vent(kind, x, y, z, k, dt) {
    const r = this.rng, q = { spray: 9, steam: 2.2, embers: 5, smoke: 0.5 }[kind] * (kind === 'smoke' ? 1 : k) * dt, n = Math.floor(q) + (r.next() < q % 1 ? 1 : 0), a = () => r.range(-0.5, 0.5) * k; for (let i = 0; i < n; i++) {
      if (kind === 'spray') { this.m({ pos: [x + a(), y + 0.05, z + a() * 0.5], count: 1, frame: [S.puff, S.wisp], life: [0.7, 1.3], vel: [r.range(-0.3, 0.3), r.range(0.4, 1.0), r.range(0, 0.6)], size: [0.35, 0.75], grow: 1.8, color: 0xffffff, alpha: 0.30, spin: 0.6, fadeIn: 0.15, fadeOut: 0.7 }); if (r.next() < 0.5) this.drops(x + a(), y + 0.1, z + a() * 0.4, 2, 0.4); }
      else if (kind === 'steam') this.m({ pos: [x + a() * 1.4, y + 0.1, z + a() * 1.4], count: 1, frame: [S.puff, S.wisp], life: [1.8, 3.2], vel: [r.range(-0.1, 0.25), r.range(0.5, 0.9), 0], size: [0.5, 1.0], grow: 2.2, color: 0xfff4f0, alpha: 0.26, spin: 0.5, fadeIn: 0.25, fadeOut: 0.7 });
      else if (kind === 'embers') this.p.emit({ pos: [x + a(), y + 0.1, z + a() * 0.5], count: 1, frame: S.dot, life: [0.8, 1.8], vel: [r.range(-0.4, 0.4), r.range(0.8, 2.2), r.range(-0.2, 0.4)], size: [0.05, 0.12], color: 0xffa040, colorEnd: 0xff3010, fadeIn: 0.1, fadeOut: 0.5 });
      else this.m({ pos: [x + a(), y, z + a()], count: 1, frame: [S.smoke, S.puff], life: [9, 14], vel: [r.range(0.6, 1.4), r.range(1.6, 2.6), 0], size: [k * 0.5, k * 0.9], grow: 2.6, color: 0x5a3c4c, alpha: 0.55, spin: 0.15, fadeIn: 0.15, fadeOut: 0.6 });
    }
  }
  /** what is in the air around where the camera looks: so much of it for `dt` seconds (several kinds may be about at once) */
  ambient(kind, dt, f) {
    if (!kind) return; const T = this.ambT; T[kind] = (T[kind] || 0) + dt; const r = this.rng, p = this.p; const rate = { pollen: 0.07, petals: 0.06, snow: 0.02, embers: 0.035, rain: 0.008, fireflies: 0.09, motes: 0.07, leaves: 0.09 }[kind] || 0.1;
    while (T[kind] > rate) {
      T[kind] -= rate; const x = f.x + r.range(-16, 16), z = f.z + r.range(-26, 9), y = f.y + r.range(0.5, 7);   // (not right before the lens: a petal there is as large as a tree)
     
      if (kind === 'pollen') p.emit({ pos: [x, y, z], count: 1, frame: S.dot, blend: 'alpha', life: [3, 5], speed: [0.2, 0.7], dir: [0.8, 0.2, 0.5], spread: 0.8, size: [0.05, 0.1], color: 0xfff8c0, alpha: 0.8, fadeIn: 0.3, fadeOut: 0.4 });
      else if (kind === 'petals') p.emit({ pos: [x, y + 4, z], count: 1, frame: S.petal, blend: 'alpha', life: [4, 6], speed: [0.8, 1.8], dir: [0.8, -0.5, 0.5], spread: 0.5, size: [0.14, 0.26], color: r.pick([0xffc0d8, 0xffe0ea, 0xff9ec4]), spin: 3, fadeIn: 0.1, fadeOut: 0.2 });
      else if (kind === 'leaves') p.emit({ pos: [x, y + 4, z], count: 1, frame: S.leaf, blend: 'alpha', life: [3, 5], speed: [1.5, 3], dir: [1, -0.35, 0.4], spread: 0.4, size: [0.16, 0.28], color: r.pick([0xf0a030, 0xe86a20, 0xf8d050]), spin: 5, fadeIn: 0.1, fadeOut: 0.2 });
      else if (kind === 'snow') p.emit({ pos: [x, y + 8, z], count: 2, frame: S.dot, blend: 'alpha', life: [4, 6], speed: [1.2, 2.4], dir: [0.4, -1, 0.2], spread: 0.25, size: [0.07, 0.16], color: 0xffffff, alpha: 0.9, fadeIn: 0.1, fadeOut: 0.15 });
      else if (kind === 'embers') p.emit({ pos: [x, y - 0.5, z], count: 1, frame: S.dot, life: [2, 4], speed: [0.6, 1.8], dir: [0.2, 1, 0], spread: 0.5, size: [0.05, 0.11], color: 0xffa040, colorEnd: 0xff3010, fadeIn: 0.1, fadeOut: 0.5 });
      else if (kind === 'rain') p.emit({ pos: [x, y + 10, z], count: 5, frame: S.streak, blend: 'alpha', life: [0.6, 0.8], speed: [22, 26], dir: [0.12, -1, 0.05], spread: 0.02, size: [0.10, 0.15], stretch: 0.26, color: 0xe2ecff, alpha: 0.75, fadeIn: 0.05, fadeOut: 0.1, radius: 0.5 });
      else if (kind === 'fireflies') p.emit({ pos: [x, f.y + r.range(0.3, 2.5), z], count: 1, frame: S.dot, life: [2.5, 4.5], speed: [0.2, 0.6], size: [0.06, 0.12], color: r.pick([0xc8ff70, 0x9affd8, 0xffe890]), fadeIn: 0.4, fadeOut: 0.4 });
      else if (kind === 'motes') p.emit({ pos: [x, y, z], count: 1, frame: S.star, blend: 'alpha', life: [2.5, 4.5], speed: [0.1, 0.5], dir: [0, 1, 0], spread: 0.8, size: [0.1, 0.22], color: r.pick([0xc8b0ff, 0x9ad8ff, 0xffffff]), spin: 1, fadeIn: 0.4, fadeOut: 0.4 });
    }
  }
}
