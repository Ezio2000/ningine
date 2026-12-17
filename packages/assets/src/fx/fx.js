// VFX recipes — elemental hits, reactions, explosions, ambience. Everything goes through ningine's pooled particles & ribbons.
import * as N from 'ningine';
import { EL, ICON } from '../themes/elements.js';
const S = N.SPR;

export class FX {
  constructor(ctx) { this.ctx = ctx; this.p = ctx.particles; this.icons = ctx.iconSprites; this.rib = ctx.ribbons; this.rng = new N.RNG(9); this.ambT = 0; }
  col(el) { return EL[el] || EL.phys; }
  ring(x, y, z, r, color, life = 0.45, w = 1) { this.p.emit({ pos: [x, y + 0.12, z], count: 1, frame: S.ring, size: [r * 0.3, r * 0.3], grow: 2 / 0.3 * w, life: [life, life], color, flat: true, rot: this.rng.next() * 6, fadeOut: 0.7, sEase: 1 }); }
  rune(x, y, z, r, color, life = 0.8) { this.p.emit({ pos: [x, y + 0.14, z], count: 1, frame: S.rune, size: [r * 1.6, r * 1.6], grow: 1.25, life: [life, life], color, flat: true, spin: 1.5, fadeIn: 0.2, fadeOut: 0.5, sEase: 1 }); }
  glow(x, y, z, size, color, life = 0.25) { this.p.emit({ pos: [x, y, z], count: 1, frame: S.glow, size: [size, size], grow: 1.5, life: [life, life], color, alpha: 0.5, fadeIn: 0.05, fadeOut: 0.8 }); }
  flare(x, y, z, size, color, life = 0.3) { this.p.emit({ pos: [x, y, z], count: 1, frame: S.flare, size: [size, size], grow: 1.4, life: [life, life], color, alpha: 0.7, rot: this.rng.range(-0.4, 0.4), fadeIn: 0.05, fadeOut: 0.7 }); }
  dust(x, y, z, n = 6, col = 0xd8ccb0, size = 0.5) { this.p.emit({ pos: [x, y + 0.15, z], count: n, frame: S.dust, blend: 'alpha', life: [0.5, 0.95], speed: [0.8, 2.2], ringOut: 0.5, drag: 2.5, size: [size * 0.6, size * 1.2], grow: 2.2, color: col, alpha: 0.55, fadeOut: 0.7, spin: 1 }); }
  sparks(x, y, z, n, color, speed = 6, g = 9) { this.p.emit({ pos: [x, y, z], count: n, frame: S.streak, life: [0.25, 0.6], speed: [speed * 0.4, speed], gravity: g, drag: 1.5, size: [0.08, 0.16], stretch: 0.12, color, fadeOut: 0.5 }); }
  // ── building blocks ──
  /** crisp expanding shockwave on the ground */
  shock(x, y, z, r, color, life = 0.4, alpha = 1) { for (const add of [0, 1]) this.p.emit({ pos: [x, y + 0.14 + add * 0.02, z], count: 1, frame: S.shock, blend: add ? 'add' : 'alpha', size: [r * 0.5, r * 0.5], grow: 4, life: [life, life], color, alpha: alpha * (add ? 0.45 : 0.95), flat: true, rot: this.rng.next() * 6, fadeIn: 0.02, fadeOut: 0.75, sEase: 1 }); }
  /** a mark left on the ground (scorch, frost, cracks, ripples) */
  decal(frame, x, y, z, size, color, life = 1.6, o = {}) { this.p.emit({ pos: [x, y + (o.lift ?? 0.1), z], count: 1, frame, blend: o.blend || 'alpha', size: [size, size], grow: o.grow ?? 1, life: [life, life], color, alpha: o.alpha ?? 0.8, flat: true, rot: o.rot ?? this.rng.next() * 6, spin: o.spin ?? 0, fadeIn: o.fadeIn ?? 0.06, fadeOut: o.fadeOut ?? 0.6, sEase: 1, delay: o.delay ? [o.delay, o.delay] : undefined }); }
  /** upright shapes that shoot out of the ground in a ring (ice spikes, crystals, thorns) */
  spikes(x, y, z, r, n, color, o = {}) { const rng = this.rng, h = o.h ?? 1.1, a0 = rng.next() * 6.28; for (let i = 0; i < n; i++) { const a = a0 + (i / n) * 6.283 + rng.range(-0.2, 0.2), rr = r * rng.range(0.82, 1.08), hh = h * rng.range(0.7, 1.25), d = (o.delay ?? 0) + rng.range(0, o.stagger ?? 0.08); this.p.emit({ pos: [x + Math.cos(a) * rr, y + hh * 0.42, z + Math.sin(a) * rr], count: 1, frame: o.frame ?? S.crystal, blend: o.blend || 'alpha', size: [hh * 0.25, hh * 0.25], grow: 4, life: [o.life ?? 0.9, (o.life ?? 0.9) * 1.25], color, colorEnd: o.colorEnd, rot: rng.range(-0.38, 0.38), fadeIn: 0.03, fadeOut: 0.28, sEase: 1, delay: [d, d] }); } }
  /** particles thrown along a circle's tangent: reads as a spin */
  whirl(x, y, z, r, n, color, o = {}) { const rng = this.rng, sp = o.speed ?? 8, dir = o.dir ?? 1; for (let i = 0; i < n; i++) { const a = rng.next() * 6.283, rr = r * rng.range(0.35, 1); this.p.emit({ pos: [x + Math.cos(a) * rr, y + rng.range(0.1, o.h ?? 1.6), z + Math.sin(a) * rr], count: 1, frame: o.frame ?? S.streak, blend: o.blend, life: o.life ?? [0.3, 0.55], vel: [-Math.sin(a) * sp * dir - Math.cos(a) * sp * 0.25, o.rise ?? 1.2, Math.cos(a) * sp * dir - Math.sin(a) * sp * 0.25], drag: 1.2, size: o.size ?? [0.12, 0.22], stretch: o.stretch ?? 0.2, color, spin: o.spin, delay: o.delay ? [0, o.delay] : undefined }); } }
  /** short lightning arcs jumping out of a point */
  arcs(x, y, z, r, n, color, w = 0.16, life = 0.16) { for (let i = 0; i < n; i++) { const a = this.rng.next() * 6.283, rr = r * this.rng.range(0.6, 1); this.rib.bolt([x, y, z], [x + Math.cos(a) * rr, y + this.rng.range(-0.7, 0.5), z + Math.sin(a) * rr], { width: w, color, life: life * this.rng.range(0.8, 1.3), jag: 0.35, forks: 0 }); } }
  /** lightning glyphs flickering around a point */
  forks(x, y, z, n, color, size = 1, spread = 0.6) { this.p.emit({ pos: [x, y, z], count: n, frame: S.fork, radius: spread, life: [0.07, 0.16], size: [size * 0.7, size * 1.3], color, fadeIn: 0.01, fadeOut: 0.3, delay: [0, 0.22] }); }
  steam(x, y, z, n, k = 1, color = 0xffffff) { this.p.emit({ pos: [x, y, z], count: n, frame: [S.wisp, S.smoke, S.wisp], blend: 'alpha', radius: 0.5 * k, life: [0.8, 1.6], speed: [1.2, 3.2], dir: [0, 1, 0], spread: 0.45, drag: 1.3, size: [0.6 * k, 1.2 * k], grow: 2.3, color, alpha: 0.34, spin: 0.8, fadeIn: 0.12, fadeOut: 0.6, delay: [0, 0.18] }); }
  embers(x, y, z, n, color = 0xffc060, sp = 4) { this.p.emit({ pos: [x, y, z], count: n, frame: S.spark, life: [0.5, 1.1], speed: [sp * 0.3, sp], dir: [0, 1, 0], spread: 0.9, gravity: 4, drag: 1.2, size: [0.14, 0.34], color, colorEnd: 0xff3010, spin: 3, fadeOut: 0.6 }); }

  /** element-flavoured impact: each element has its own silhouette, not just its own colour */
  hit(el, x, y, z, k = 1) {
    const c = this.col(el), p = this.p, gy = y - 0.6;
    this.glow(x, y, z, 1.2 * k, c.color, 0.22);
    if (el === 'fire') { // a lick of flame, embers, a scorch
      p.emit({ pos: [x, y, z], count: 9 * k, frame: S.flame, life: [0.35, 0.7], speed: [0.6, 3], dir: [0, 1, 0], spread: 0.9, size: [0.55, 1.05], grow: 0.3, color: c.hi, colorEnd: c.dark, gravity: -3.5, drag: 1 });
      this.embers(x, y, z, 5 * k); this.shock(x, gy, z, 1 * k, 0xff6a20, 0.3, 0.7); p.emit({ pos: [x, y + 0.4, z], count: 2, frame: S.smoke, blend: 'alpha', life: [0.7, 1.1], speed: [0.4, 1.1], dir: [0, 1, 0], spread: 0.5, size: [0.5, 0.9], grow: 2.2, color: 0x2a2228, alpha: 0.42 });
      this.decal(S.scorch, x, gy, z, 1.5 * k, 0x1a1210, 2.4, { blend: 'alpha', alpha: 0.5 });
    } else if (el === 'water') { // splash crown, droplets, ripples
      p.emit({ pos: [x, y - 0.1, z], count: 1, frame: S.crown, blend: 'alpha', life: [0.34, 0.34], size: [0.5 * k, 0.5 * k], grow: 3.4, color: 0x6cc4ff, sEase: 1, fadeIn: 0.02, fadeOut: 0.6 });
      p.emit({ pos: [x, y, z], count: 9 * k, frame: S.drop, blend: 'alpha', life: [0.4, 0.75], speed: [1.8, 5], dir: [0, 1, 0], spread: 0.85, gravity: 13, size: [0.14, 0.3], color: 0x58b4ff, stretch: 0.06 });
      p.emit({ pos: [x, y, z], count: 3, frame: S.bubble, life: [0.5, 0.9], speed: [0.3, 1.2], size: [0.2, 0.45], color: c.hi, gravity: -1.5 });
      this.decal(S.ripple, x, gy, z, 0.7 * k, 0x2a90f0, 0.7, { grow: 3.4, alpha: 0.9 }); this.decal(S.ripple, x, gy, z, 0.5 * k, 0xd8f2ff, 0.7, { grow: 3, alpha: 0.7, delay: 0.16 });
    } else if (el === 'volt') { // forked flashes and a crackling ring
      this.forks(x, y, z, 3 * k, 0xa070ff, 1.2 * k); this.flare(x, y, z, 2 * k, 0x8a50ff, 0.16); this.sparks(x, y, z, 7 * k, 0xc098ff, 8, 2); this.arcs(x, y, z, 1.3 * k, 2, 0x9a60ff, 0.12, 0.12);
      this.shock(x, gy, z, 1.1 * k, 0x8a50ff, 0.28, 0.8);
    } else if (el === 'ice') { // crystals, snow, a patch of frost
      p.emit({ pos: [x, y, z], count: 5 * k, frame: S.crystal, blend: 'alpha', life: [0.5, 0.9], speed: [1.2, 3.6], dir: [0, 0.7, 0], spread: 1, gravity: 9, drag: 1, size: [0.22, 0.46], color: 0xd0f4ff, colorEnd: 0x58b8f0, spin: 6 });
      p.emit({ pos: [x, y, z], count: 5 * k, frame: S.flake, life: [0.6, 1], speed: [0.5, 2], drag: 2, gravity: 1, size: [0.14, 0.3], color: 0xffffff, spin: 3 });
      p.emit({ pos: [x, y, z], count: 2, frame: S.smoke, life: [0.6, 0.9], speed: [0.2, 0.8], size: [0.7, 1.1], grow: 1.8, color: 0x9fd8f0, alpha: 0.22 });
      this.decal(S.flake, x, gy, z, 1.6 * k, 0xe8fbff, 1.8, { alpha: 0.75 });
    } else if (el === 'wind') { // slashing crescents and a curl of air
      p.emit({ pos: [x, y, z], count: 3 * k, frame: S.arc, blend: 'alpha', radius: 0.3, life: [0.22, 0.34], size: [0.5, 0.8], grow: 2.4, color: 0xb8ffe4, sEase: 1, spin: 5, fadeIn: 0.02, fadeOut: 0.6 });
      this.decal(S.spiral, x, gy, z, 0.9 * k, 0x30d8a0, 0.45, { grow: 2.6, spin: 9, alpha: 0.95 }); this.whirl(x, gy, z, 0.9 * k, 6 * k, c.hi, { speed: 7, h: 1.2 });
      p.emit({ pos: [x, y, z], count: 3, frame: S.leaf, blend: 'alpha', life: [0.6, 1], speed: [1.5, 3.5], ringOut: 0.8, gravity: 2, drag: 1.5, size: [0.14, 0.24], color: 0x8fe0a0, spin: 8 });
    } else if (el === 'stone') { // rubble, dust, cracked ground
      p.emit({ pos: [x, y, z], count: 6 * k, frame: S.chunk, blend: 'alpha', life: [0.55, 0.95], speed: [2, 5.5], dir: [0, 1, 0], spread: 1, gravity: 17, size: [0.16, 0.38], color: 0xc8a868, colorEnd: 0x8a6a40, spin: 9 });
      this.dust(x, y - 0.2, z, 4, 0xd8c090, 0.6); this.decal(S.crack, x, gy, z, 1.6 * k, 0xffb020, 1.3, { alpha: 0.8, blend: 'add' }); this.decal(S.crack, x, gy, z, 1.6 * k, 0x2a1c10, 2.6, { blend: 'alpha', alpha: 0.5, lift: 0.08 });
      p.emit({ pos: [x, y, z], count: 1, frame: S.hex, blend: 'alpha', life: [0.3, 0.3], size: [0.5 * k, 0.5 * k], grow: 3, color: 0xffb428, sEase: 1, fadeOut: 0.7 });
    } else if (el === 'flora') { // a blossom, leaves, drifting pollen
      p.emit({ pos: [x, y, z], count: 1, frame: S.flower, blend: 'alpha', life: [0.5, 0.5], size: [0.3 * k, 0.3 * k], grow: 3.6, color: 0xf0ff9a, colorEnd: 0x7ac828, sEase: 1, spin: 2, fadeOut: 0.5 });
      p.emit({ pos: [x, y, z], count: 6 * k, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.6, 1.1], speed: [1, 3.5], gravity: 3, drag: 1.5, size: [0.16, 0.3], color: c.color, colorEnd: c.hi, spin: 7 });
      p.emit({ pos: [x, y, z], count: 5, frame: S.dot, radius: 0.5, life: [0.8, 1.5], speed: [0.2, 0.9], size: [0.05, 0.11], color: 0xf4ff9a, gravity: -0.6, fadeIn: 0.2 });
    } else { this.sparks(x, y, z, 5 * k, 0xfff0d0, 5); this.dust(x, y - 0.2, z, 2); p.emit({ pos: [x, y, z], count: 1, frame: S.arc, life: [0.18, 0.18], size: [0.5, 0.5], grow: 2.2, color: 0xffffff, sEase: 1, fadeOut: 0.6 }); }
  }
  explosion(x, y, z, r, color = 0xff8840, hi = 0xfff0b0) {
    const p = this.p; this.glow(x, y + 0.4, z, r * 2.8, color, 0.3); this.flare(x, y + 0.4, z, r * 3.6, hi, 0.2); this.shock(x, y, z, r * 1.5, hi, 0.42); this.ring(x, y, z, r * 1.1, color, 0.5);
    p.emit({ pos: [x, y + 0.3, z], count: 16, frame: S.flame, life: [0.35, 0.8], speed: [1.5, r * 3.6], dir: [0, 0.6, 0], spread: 1, drag: 2.5, size: [0.6, 1.4], grow: 0.4, color: hi, colorEnd: color, gravity: -2 });
    p.emit({ pos: [x, y + 0.5, z], count: 7, frame: S.smoke, blend: 'alpha', life: [0.9, 1.7], speed: [0.6, 2.4], dir: [0, 1, 0], spread: 0.9, drag: 1.4, size: [0.9, 1.6], grow: 2.2, color: 0x2e2830, alpha: 0.5, delay: [0, 0.12] });
    this.sparks(x, y + 0.3, z, 14, hi, r * 5.5, 14); this.embers(x, y + 0.4, z, 10, hi, r * 3.2); this.dust(x, y, z, 8, 0xc8b8a0, 0.8);
    this.decal(S.scorch, x, y, z, r * 2.1, 0x140e0c, 3.2, { blend: 'alpha', alpha: 0.6 }); this.decal(S.crack, x, y, z, r * 1.7, color, 1.1, { alpha: 0.8, blend: 'add' });
  }
  /** a small gold chevron over a target struck from above */
  highGround(x, y, z) { this.p.emit({ pos: [x, y + 0.5, z], count: 1, frame: S.chev, life: [0.5, 0.5], vel: [0, -2.2, 0], drag: 3, size: [0.5, 0.5], color: 0xffe08a, rot: false, fadeIn: 0.1, fadeOut: 0.5 }); }
  iconPop(idx, x, y, z, size = 1.3) { this.icons.emit({ pos: [x, y, z], count: 1, frame: idx, blend: 'alpha', life: [1.0, 1.0], vel: [0, 1.5, 0], drag: 2.2, size: [size * 0.35, size * 0.35], grow: 1 / 0.35, sEase: 1, rot: false, fadeIn: 0.06, fadeOut: 0.3 }); }
  /** reaction flourish — built from the two elements that made it, so the cause is readable */
  reaction(type, x, y, z, el) {
    const p = this.p, idx = ICON[type], g = this.ctx, my = y + 0.7; if (idx !== undefined) this.iconPop(idx, x, y + 1.6, z);
    switch (type) {
      case 'vaporize': // fire meets water: a hiss of white steam
        this.steam(x, y + 0.3, z, 14, 1.15); this.glow(x, my, z, 2.6, 0xffc890, 0.22); this.shock(x, y, z, 1.7, 0xffffff, 0.4, 0.8);
        p.emit({ pos: [x, y + 0.4, z], count: 10, frame: S.drop, radius: 0.5, life: [0.35, 0.7], speed: [2, 5], dir: [0, 1, 0], spread: 0.5, drag: 2, size: [0.08, 0.18], grow: 0.2, color: 0xd8f2ff, stretch: 0.08 });
        this.decal(S.ripple, x, y, z, 0.8, 0x2a90f0, 0.6, { grow: 3, alpha: 0.8 }); break;
      case 'melt': // fire meets ice: crystals slump into meltwater
        this.glow(x, my, z, 2.6, 0xffa060, 0.3); this.shock(x, y, z, 1.7, 0xff8a40, 0.38, 0.8);
        p.emit({ pos: [x, my, z], count: 7, frame: S.crystal, blend: 'alpha', radius: 0.4, life: [0.45, 0.8], speed: [0.5, 2.2], dir: [0, 0.4, 0], spread: 1, gravity: 10, size: [0.28, 0.5], grow: 0.15, color: 0xeaffff, colorEnd: 0xffb070, spin: 4 });
        p.emit({ pos: [x, my, z], count: 12, frame: S.drop, life: [0.4, 0.8], speed: [1.2, 3.6], dir: [0, 0.6, 0], spread: 1, gravity: 13, size: [0.14, 0.28], color: 0x58b4ff, stretch: 0.06, blend: 'alpha' });
        this.steam(x, y + 0.5, z, 5, 0.8); this.decal(S.ripple, x, y, z, 0.7, 0x2a90f0, 0.9, { grow: 3.2, alpha: 0.85 }); break;
      case 'overload': // fire meets lightning: a violet-cored blast
        this.explosion(x, y, z, 2.4, 0xff3050, 0xff9ad8); this.shock(x, y, z, 3.4, 0xb050ff, 0.5, 0.95); this.arcs(x, my, z, 3.4, 6, 0xa050ff, 0.22, 0.22); this.forks(x, my, z, 5, 0xc080ff, 1.6, 1.4);
        p.emit({ pos: [x, y + 0.6, z], count: 3, frame: S.smoke, blend: 'alpha', life: [1.2, 1.9], speed: [1.5, 3], dir: [0, 1, 0], spread: 0.25, size: [1.2, 1.8], grow: 2, color: 0x3a2838, alpha: 0.5, delay: [0.1, 0.3] }); g.shake(0.55); break;
      case 'superconduct': // ice meets lightning: a cold violet pulse that leaves brittle crystals
        this.shock(x, y, z, 3.2, 0x8a6cff, 0.5); this.shock(x, y, z, 2, 0x58c8ff, 0.36, 0.9); this.spikes(x, y, z, 1.5, 7, 0xd8d0ff, { h: 1.0, colorEnd: 0x7a58ff }); this.spikes(x, y, z, 2.7, 10, 0xc8ecff, { h: 0.7, delay: 0.1, colorEnd: 0x8a68ff });
        this.forks(x, my, z, 4, 0xa880ff, 1.2, 1.2); this.arcs(x, my, z, 2.6, 3, 0x9070ff, 0.14, 0.16);
        p.emit({ pos: [x, y + 0.5, z], count: 10, frame: S.flake, life: [0.6, 1.1], speed: [2, 6], ringOut: 0.3, drag: 2.5, size: [0.18, 0.36], color: 0xe8e0ff, spin: 5 }); this.decal(S.flake, x, y, z, 3.4, 0xd8d0ff, 1.6, { alpha: 0.7 }); break;
      case 'charged': case 'chargedTick': { // water carries the current: arcs crawl over the wet target and the puddle under it
        const k = type === 'charged' ? 1 : 0.7; this.arcs(x, my, z, 1.5 * k, 4, 0x9a68ff, 0.15, 0.17); this.forks(x, my, z, 3, 0xb088ff, 0.9 * k, 0.7); this.sparks(x, my, z, 6, 0xc0a0ff, 6, 3);
        this.decal(S.ripple, x, y, z, 0.8, 0x2a90f0, 0.5, { grow: 2.8, alpha: 0.9 }); this.shock(x, y, z, 1.3 * k, 0x8a58ff, 0.3, 0.8);
        p.emit({ pos: [x, my, z], count: 4, frame: S.drop, life: [0.3, 0.6], speed: [1.5, 3.5], dir: [0, 1, 0], spread: 0.9, gravity: 12, size: [0.1, 0.2], color: 0xb8dcff, stretch: 0.06 }); break; }
      case 'frozen': // water meets ice: the target is locked in a crown of ice
        this.spikes(x, y, z, 0.85, 7, 0xe8fbff, { h: 1.7, life: 1.5, colorEnd: 0x58b8f0, stagger: 0.12 }); this.spikes(x, y, z, 1.35, 6, 0xc8f2ff, { h: 0.9, life: 1.2, delay: 0.08, colorEnd: 0x58b8f0 });
        this.shock(x, y, z, 1.7, 0x70d0ff, 0.4); this.decal(S.flake, x, y, z, 2.8, 0xeafcff, 2.2, { alpha: 0.8 }); this.glow(x, my, z, 2.4, 0x8fe6ff, 0.35);
        p.emit({ pos: [x, my, z], count: 10, frame: [S.flake, S.star], life: [0.6, 1.1], speed: [0.5, 2.5], drag: 2, size: [0.16, 0.36], color: 0xffffff, spin: 3 });
        p.emit({ pos: [x, y + 0.3, z], count: 4, frame: S.smoke, radius: 0.8, life: [0.9, 1.5], speed: [0.1, 0.5], size: [0.9, 1.4], grow: 1.6, color: 0x9fd8f0, alpha: 0.2 }); break;
      case 'shatter': // a heavy blow breaks the ice apart
        p.emit({ pos: [x, my, z], count: 12, frame: S.crystal, blend: 'alpha', life: [0.6, 1.1], speed: [3, 8.5], dir: [0, 0.6, 0], spread: 1, gravity: 19, size: [0.3, 0.6], color: 0xe0f8ff, colorEnd: 0x58b8f0, spin: 11 });
        p.emit({ pos: [x, my, z], count: 12, frame: S.shard, life: [0.4, 0.9], speed: [4, 9], ringOut: 0.5, gravity: 14, size: [0.14, 0.3], color: 0xdaf6ff, spin: 12 });
        this.flare(x, my, z, 3.4, 0xeaffff, 0.22); this.shock(x, y, z, 2.4, 0x70d0ff, 0.36); this.decal(S.crack, x, y, z, 2.6, 0xe8fbff, 1.4, { alpha: 0.85 }); g.shake(0.3); break;
      case 'swirl': { // wind picks the other element up and spins it outward
        const c = this.col(el), bit = { fire: S.flame, water: S.drop, volt: S.fork, ice: S.flake }[el] ?? S.dot;
        this.decal(S.spiral, x, y, z, 1.6, c.color, 0.7, { grow: 2.6, spin: 11, alpha: 1, lift: 0.16 }); this.decal(S.spiral, x, y, z, 1.6, c.color, 0.7, { grow: 2.6, spin: 11, alpha: 0.5, lift: 0.18, blend: 'add' }); this.decal(S.spiral, x, y, z, 1.0, 0x30d8a0, 0.6, { grow: 3, spin: -8, alpha: 0.8, lift: 0.2 });
        this.whirl(x, y, z, 2.2, 16, c.color, { speed: 11, h: 2.2, rise: 2 }); this.whirl(x, y, z, 1.8, 9, c.hi, { frame: bit, speed: 8, h: 2, rise: 2.4, stretch: 0, size: [0.22, 0.4], life: [0.45, 0.8], spin: 6 });
        this.shock(x, y, z, 3.1, c.color, 0.5, 0.9); p.emit({ pos: [x, my, z], count: 3, frame: S.arc, blend: 'alpha', life: [0.3, 0.4], size: [0.8, 1.1], grow: 2.6, color: 0xb8ffe4, sEase: 1, spin: 6, fadeOut: 0.6 }); break; }
      case 'crystal': { // stone catches the other element in a shard of amber
        const c = this.col(el);
        p.emit({ pos: [x, my + 0.2, z], count: 1, frame: S.hex, blend: 'alpha', life: [0.6, 0.6], size: [0.5, 0.5], grow: 4, color: 0xffb428, colorEnd: c.color, sEase: 1, fadeIn: 0.03, fadeOut: 0.5 });
        p.emit({ pos: [x, my + 0.2, z], count: 1, frame: S.hex, life: [0.4, 0.4], size: [0.3, 0.3], grow: 3.4, color: c.hi, sEase: 1, rot: 0.52, fadeOut: 0.6, delay: [0.08, 0.08] });
        this.spikes(x, y, z, 0.9, 5, c.color, { h: 0.9, life: 0.8, colorEnd: 0xffb428 }); p.emit({ pos: [x, my, z], count: 6, frame: S.chunk, blend: 'alpha', life: [0.5, 0.9], speed: [1.5, 4.5], dir: [0, 1, 0], spread: 0.9, gravity: 14, size: [0.14, 0.3], color: 0xd8b070, spin: 8 });
        this.flare(x, my, z, 2.2, 0xffe090, 0.22); this.decal(S.crack, x, y, z, 1.6, 0xffb020, 1, { alpha: 0.8, blend: 'add' }); break; }
      case 'burning': case 'burnTick': { // fire catches on plants and keeps eating
        const big = type === 'burning'; p.emit({ pos: [x, y + 0.3, z], count: big ? 14 : 4, frame: S.flame, life: [0.4, 0.85], speed: [0.5, 2.2], dir: [0, 1, 0], spread: 0.5, radius: 0.45, size: [0.4, 0.85], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -3 });
        this.embers(x, y + 0.5, z, big ? 8 : 2, 0xffc050, 3.5); if (big) { this.decal(S.scorch, x, y, z, 2, 0x16100c, 3, { blend: 'alpha', alpha: 0.55 }); p.emit({ pos: [x, y + 0.6, z], count: 5, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.7, 1.2], speed: [1, 3], dir: [0, 1, 0], spread: 0.9, gravity: 2, size: [0.16, 0.28], color: 0xffa030, colorEnd: 0x201008, spin: 7 }); this.steam(x, y + 0.6, z, 3, 0.8, 0x3a3030); } break; }
      case 'bloom': // water feeds the plant: a bud bursts open
        p.emit({ pos: [x, my, z], count: 1, frame: S.flower, blend: 'alpha', life: [0.65, 0.65], size: [0.4, 0.4], grow: 4.2, color: 0xf4ffa0, colorEnd: 0x6ac020, sEase: 1, spin: 2.5, fadeOut: 0.45 });
        p.emit({ pos: [x, y + 0.4, z], count: 3, frame: S.vine, blend: 'alpha', radius: 0.6, life: [0.6, 0.9], size: [0.4, 0.6], grow: 2.2, color: 0x4a9a18, sEase: 1, rot: false, fadeOut: 0.4, delay: [0, 0.12] });
        p.emit({ pos: [x, my, z], count: 9, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.6, 1.1], speed: [1.5, 4], dir: [0, 1, 0], spread: 1, gravity: 5, size: [0.18, 0.34], color: 0xa8e850, spin: 6 });
        p.emit({ pos: [x, my, z], count: 7, frame: S.drop, life: [0.4, 0.7], speed: [1.5, 3.8], dir: [0, 1, 0], spread: 0.9, gravity: 12, size: [0.1, 0.2], color: 0x58b4ff, stretch: 0.06, blend: 'alpha' }); this.glow(x, my, z, 2.2, 0x96d838, 0.3); this.shock(x, y, z, 1.5, 0x6ac020, 0.36, 0.8); break;
      case 'quicken': // lightning charges the plant: green current
        this.rune(x, y, z, 1.5, 0xb8e860, 0.8); this.shock(x, y, z, 1.4, 0x8ad020, 0.34, 0.8); this.forks(x, my, z, 4, 0xa8f020, 1.1, 0.8); this.arcs(x, my, z, 1.4, 3, 0x9ae020, 0.14, 0.18); this.sparks(x, my, z, 8, 0xe0ffa0, 5, 2);
        p.emit({ pos: [x, y + 0.4, z], count: 2, frame: S.vine, blend: 'alpha', radius: 0.5, life: [0.6, 0.8], size: [0.4, 0.5], grow: 2, color: 0x4a9a18, sEase: 1, rot: false, fadeOut: 0.4 }); break;
      case 'aggravate': // more lightning into a quickened target: a violet strike from above
        this.rib.bolt([x + this.rng.range(-1, 1), y + 6.5, z + this.rng.range(-1, 1)], [x, y + 0.3, z], { width: 0.4, color: 0x9a50ff, life: 0.22, jag: 0.6, forks: 2 }); this.rib.bolt([x, y + 6.5, z], [x, y + 0.3, z], { width: 0.12, color: 0xffffff, life: 0.14, jag: 0.4, forks: 0 });
        this.flare(x, my, z, 3, 0x9a50ff, 0.2); this.shock(x, y, z, 1.8, 0x9a50ff, 0.32); this.forks(x, my, z, 4, 0xb880ff, 1.2, 0.9); this.sparks(x, my, z, 10, 0xb8f060, 8, 2); this.decal(S.crack, x, y, z, 1.6, 0xa060ff, 0.9, { alpha: 0.8, blend: 'add' }); break;
      case 'spread': // more plant into a quickened target: blades of leaf fly out
        p.emit({ pos: [x, my, z], count: 14, frame: S.leaf, blend: 'alpha', life: [0.3, 0.55], speed: [6, 11], ringOut: 0.25, drag: 2.6, size: [0.22, 0.38], stretch: 0.1, color: 0xb8f030, colorEnd: 0x4a9a18 });
        p.emit({ pos: [x, my, z], count: 1, frame: S.flower, blend: 'alpha', life: [0.42, 0.42], size: [0.4, 0.4], grow: 4.4, color: 0xd8ff60, sEase: 1, spin: 4, fadeOut: 0.6 }); this.shock(x, y, z, 2.2, 0x6ac020, 0.36); this.forks(x, my, z, 2, 0xa8f020, 0.9, 0.6); break;
      case 'burgeon': // fire sets a seed off: a burning green blast
        this.explosion(x, y, z, 2.0, 0xff8020, 0xd0ff60); this.shock(x, y, z, 3.8, 0x6ac020, 0.5, 0.9);
        p.emit({ pos: [x, y + 0.6, z], count: 14, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.8, 1.4], speed: [3, 8], dir: [0, 0.7, 0], spread: 1, gravity: 6, drag: 1, size: [0.2, 0.36], color: 0xb8f050, colorEnd: 0x301808, spin: 9 }); g.shake(0.6); break;
      case 'hyperbloom': // lightning sets a seed off: it becomes a homing bolt
        this.flare(x, my, z, 2.8, 0xb8ff80, 0.22); this.forks(x, my, z, 4, 0xa870ff, 1.2, 0.8); this.arcs(x, my, z, 1.6, 3, 0x8ad020, 0.14, 0.16); this.shock(x, y, z, 1.8, 0x9a60ff, 0.32, 0.9);
        p.emit({ pos: [x, my, z], count: 6, frame: S.leaf, blend: 'alpha', life: [0.4, 0.8], speed: [2, 5], gravity: 4, size: [0.14, 0.26], color: 0xa8e850, spin: 8 }); break;
    }
  }
  splash(x, y, z, k = 1) { this.p.emit({ pos: [x, y + 0.1, z], count: 10 * k, frame: S.drop, life: [0.4, 0.8], speed: [1.5, 4.5 * k], dir: [0, 1, 0], spread: 0.7, gravity: 13, size: [0.14, 0.3], color: 0xe8f8ff, stretch: 0.07 }); this.ring(x, y - 0.05, z, 1.2 * k, 0xffffff, 0.6); }
  /** ambient theme particles around the camera focus */
  ambient(kind, dt, f) {
    if (!kind) return; this.ambT += dt; const r = this.rng, p = this.p; const rate = { pollen: 0.07, petals: 0.06, snow: 0.02, embers: 0.035, rain: 0.008, fireflies: 0.09, motes: 0.07, leaves: 0.09 }[kind] || 0.1;
    while (this.ambT > rate) {
      this.ambT -= rate; const x = f.x + r.range(-16, 16), z = f.z + r.range(-26, 22), y = f.y + r.range(0.5, 7);
      if (kind === 'pollen') p.emit({ pos: [x, y, z], count: 1, frame: S.glow, life: [3, 5], speed: [0.2, 0.7], dir: [0.8, 0.2, 0.5], spread: 0.8, size: [0.08, 0.18], color: 0xfff8c0, alpha: 0.7, fadeIn: 0.3, fadeOut: 0.4 });
      else if (kind === 'petals') p.emit({ pos: [x, y + 4, z], count: 1, frame: S.petal, blend: 'alpha', life: [4, 6], speed: [0.8, 1.8], dir: [0.8, -0.5, 0.5], spread: 0.5, size: [0.14, 0.26], color: r.pick([0xffc0d8, 0xffe0ea, 0xff9ec4]), spin: 3, fadeIn: 0.1, fadeOut: 0.2 });
      else if (kind === 'leaves') p.emit({ pos: [x, y + 4, z], count: 1, frame: S.leaf, blend: 'alpha', life: [3, 5], speed: [1.5, 3], dir: [1, -0.35, 0.4], spread: 0.4, size: [0.16, 0.28], color: r.pick([0xf0a030, 0xe86a20, 0xf8d050]), spin: 5, fadeIn: 0.1, fadeOut: 0.2 });
      else if (kind === 'snow') p.emit({ pos: [x, y + 8, z], count: 2, frame: S.dot, blend: 'alpha', life: [4, 6], speed: [1.2, 2.4], dir: [0.4, -1, 0.2], spread: 0.25, size: [0.07, 0.16], color: 0xffffff, alpha: 0.9, fadeIn: 0.1, fadeOut: 0.15 });
      else if (kind === 'embers') p.emit({ pos: [x, y - 0.5, z], count: 1, frame: S.dot, life: [2, 4], speed: [0.6, 1.8], dir: [0.2, 1, 0], spread: 0.5, size: [0.06, 0.14], color: 0xffa040, colorEnd: 0xff3010, fadeIn: 0.1, fadeOut: 0.5 });
      else if (kind === 'rain') p.emit({ pos: [x, y + 10, z], count: 3, frame: S.streak, life: [0.6, 0.8], speed: [22, 26], dir: [0.12, -1, 0.05], spread: 0.02, size: [0.05, 0.07], stretch: 0.05, color: 0xa8c8ff, alpha: 0.55, fadeIn: 0.05, fadeOut: 0.1, radius: 0.5 });
      else if (kind === 'fireflies') p.emit({ pos: [x, f.y + r.range(0.3, 2.5), z], count: 1, frame: S.glow, life: [2.5, 4.5], speed: [0.2, 0.6], size: [0.14, 0.3], color: r.pick([0xc8ff70, 0x9affd8, 0xffe890]), fadeIn: 0.4, fadeOut: 0.4 });
      else if (kind === 'motes') p.emit({ pos: [x, y, z], count: 1, frame: S.star, life: [2.5, 4.5], speed: [0.1, 0.5], dir: [0, 1, 0], spread: 0.8, size: [0.1, 0.24], color: r.pick([0xc8b0ff, 0x9ad8ff, 0xffffff]), spin: 1, fadeIn: 0.4, fadeOut: 0.4 });
    }
  }
}
