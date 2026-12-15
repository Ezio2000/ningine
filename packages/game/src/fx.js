// VFX recipes — elemental hits, reactions, explosions, ambience. Everything goes through ningine's pooled particles & ribbons.
import * as N from 'ningine';
import { EL, ICON } from './elements.js';
const S = N.SPR;

export class FX {
  constructor(game) { this.game = game; this.p = game.particles; this.icons = game.iconSprites; this.rib = game.ribbons; this.rng = new N.RNG(9); this.ambT = 0; }
  col(el) { return EL[el] || EL.phys; }
  ring(x, y, z, r, color, life = 0.45, w = 1) { this.p.emit({ pos: [x, y + 0.12, z], count: 1, frame: S.ring, size: [r * 0.3, r * 0.3], grow: 2 / 0.3 * w, life: [life, life], color, flat: true, rot: this.rng.next() * 6, fadeOut: 0.7, sEase: 1 }); }
  rune(x, y, z, r, color, life = 0.8) { this.p.emit({ pos: [x, y + 0.14, z], count: 1, frame: S.rune, size: [r * 1.6, r * 1.6], grow: 1.25, life: [life, life], color, flat: true, spin: 1.5, fadeIn: 0.2, fadeOut: 0.5, sEase: 1 }); }
  glow(x, y, z, size, color, life = 0.25) { this.p.emit({ pos: [x, y, z], count: 1, frame: S.glow, size: [size, size], grow: 1.5, life: [life, life], color, alpha: 0.5, fadeIn: 0.05, fadeOut: 0.8 }); }
  flare(x, y, z, size, color, life = 0.3) { this.p.emit({ pos: [x, y, z], count: 1, frame: S.flare, size: [size, size], grow: 1.4, life: [life, life], color, alpha: 0.7, rot: this.rng.range(-0.4, 0.4), fadeIn: 0.05, fadeOut: 0.7 }); }
  dust(x, y, z, n = 6, col = 0xd8ccb0, size = 0.5) { this.p.emit({ pos: [x, y + 0.15, z], count: n, frame: S.dust, blend: 'alpha', life: [0.5, 0.95], speed: [0.8, 2.2], ringOut: 0.5, drag: 2.5, size: [size * 0.6, size * 1.2], grow: 2.2, color: col, alpha: 0.55, fadeOut: 0.7, spin: 1 }); }
  sparks(x, y, z, n, color, speed = 6, g = 9) { this.p.emit({ pos: [x, y, z], count: n, frame: S.streak, life: [0.25, 0.6], speed: [speed * 0.4, speed], gravity: g, drag: 1.5, size: [0.08, 0.16], stretch: 0.12, color, fadeOut: 0.5 }); }
  /** small element-flavoured impact */
  hit(el, x, y, z, k = 1) {
    const c = this.col(el), p = this.p;
    this.glow(x, y, z, 1.1 * k, c.color, 0.22);
    if (el === 'fire') { p.emit({ pos: [x, y, z], count: 6 * k, frame: S.flame, life: [0.3, 0.6], speed: [0.5, 2.5], dir: [0, 1, 0], spread: 0.9, size: [0.35, 0.7], grow: 0.3, color: c.hi, colorEnd: c.dark, gravity: -3, drag: 1 }); p.emit({ pos: [x, y + 0.3, z], count: 2, frame: S.smoke, blend: 'alpha', life: [0.6, 1], speed: [0.3, 1], dir: [0, 1, 0], spread: 0.5, size: [0.5, 0.9], grow: 2, color: 0x3a3038, alpha: 0.4 }); }
    else if (el === 'water') { p.emit({ pos: [x, y, z], count: 8 * k, frame: S.drop, life: [0.35, 0.7], speed: [1.5, 4.5], dir: [0, 1, 0], spread: 0.9, gravity: 12, size: [0.14, 0.3], color: c.hi, stretch: 0.06 }); p.emit({ pos: [x, y, z], count: 3, frame: S.bubble, life: [0.4, 0.8], speed: [0.3, 1.2], size: [0.2, 0.45], color: c.hi, gravity: -1.5 }); }
    else if (el === 'volt') { this.sparks(x, y, z, 7 * k, c.hi, 7, 2); this.flare(x, y, z, 1.6 * k, c.color, 0.18); }
    else if (el === 'ice') { p.emit({ pos: [x, y, z], count: 6 * k, frame: [S.flake, S.shard], life: [0.5, 0.9], speed: [0.8, 3], gravity: 3, drag: 2, size: [0.16, 0.36], color: c.hi, spin: 4 }); p.emit({ pos: [x, y, z], count: 2, frame: S.smoke, life: [0.5, 0.8], speed: [0.2, 0.8], size: [0.6, 1], grow: 1.8, color: 0x9fd8f0, alpha: 0.25 }); }
    else if (el === 'wind') { p.emit({ pos: [x, y, z], count: 5 * k, frame: S.streak, life: [0.3, 0.55], speed: [3, 6], ringOut: 0.3, size: [0.12, 0.2], stretch: 0.25, color: c.hi, drag: 3 }); p.emit({ pos: [x, y, z], count: 3, frame: S.leaf, blend: 'alpha', life: [0.6, 1], speed: [1.5, 3.5], ringOut: 0.8, gravity: 2, drag: 1.5, size: [0.14, 0.24], color: 0x8fe0a0, spin: 8 }); }
    else if (el === 'stone') { p.emit({ pos: [x, y, z], count: 6 * k, frame: S.shard, blend: 'alpha', life: [0.5, 0.9], speed: [2, 5], dir: [0, 1, 0], spread: 1, gravity: 16, size: [0.14, 0.32], color: 0xc8a868, spin: 9 }); this.dust(x, y - 0.2, z, 3); }
    else if (el === 'flora') { p.emit({ pos: [x, y, z], count: 6 * k, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.6, 1.1], speed: [1, 3.5], gravity: 3, drag: 1.5, size: [0.16, 0.3], color: c.color, colorEnd: c.hi, spin: 7 }); p.emit({ pos: [x, y, z], count: 4, frame: S.dot, life: [0.4, 0.8], speed: [0.5, 2], size: [0.06, 0.12], color: c.hi, gravity: -1 }); }
    else { this.sparks(x, y, z, 5 * k, 0xfff0d0, 5); this.dust(x, y - 0.2, z, 2); }
  }
  explosion(x, y, z, r, color = 0xff8840, hi = 0xfff0b0) {
    const p = this.p; this.glow(x, y + 0.4, z, r * 2.6, color, 0.3); this.flare(x, y + 0.4, z, r * 3.4, hi, 0.22); this.ring(x, y, z, r * 1.25, hi, 0.4);
    p.emit({ pos: [x, y + 0.3, z], count: 14, frame: S.flame, life: [0.35, 0.75], speed: [1.5, r * 3.4], dir: [0, 0.6, 0], spread: 1, drag: 2.5, size: [0.6, 1.3], grow: 0.4, color: hi, colorEnd: color, gravity: -2 });
    p.emit({ pos: [x, y + 0.5, z], count: 7, frame: S.smoke, blend: 'alpha', life: [0.9, 1.6], speed: [0.6, 2.4], dir: [0, 1, 0], spread: 0.9, drag: 1.4, size: [0.9, 1.6], grow: 2.2, color: 0x3a3440, alpha: 0.5, delay: [0, 0.12] });
    this.sparks(x, y + 0.3, z, 16, hi, r * 5.5, 14); this.dust(x, y, z, 8, 0xc8b8a0, 0.8);
  }
  iconPop(idx, x, y, z, size = 1.3) { this.icons.emit({ pos: [x, y, z], count: 1, frame: idx, blend: 'alpha', life: [1.0, 1.0], vel: [0, 1.5, 0], drag: 2.2, size: [size * 0.35, size * 0.35], grow: 1 / 0.35, sEase: 1, rot: false, fadeIn: 0.06, fadeOut: 0.3 }); }
  /** reaction flourish */
  reaction(type, x, y, z, el) {
    const p = this.p, idx = ICON[type]; if (idx !== undefined) this.iconPop(idx, x, y + 1.6, z);
    switch (type) {
      case 'vaporize': p.emit({ pos: [x, y + 0.4, z], count: 9, frame: S.smoke, life: [0.6, 1.2], speed: [0.8, 2.6], dir: [0, 1, 0], spread: 0.7, drag: 1.5, size: [0.7, 1.3], grow: 2.2, color: 0xfff0e0, alpha: 0.45 }); this.ring(x, y, z, 1.8, 0xffd0a0, 0.4); break;
      case 'melt': p.emit({ pos: [x, y + 0.5, z], count: 10, frame: S.drop, life: [0.4, 0.8], speed: [1.5, 4], dir: [0, 1, 0], spread: 1, gravity: 12, size: [0.15, 0.3], color: 0xd0f4ff, stretch: 0.06 }); this.glow(x, y + 0.5, z, 2.4, 0xffb080, 0.3); this.ring(x, y, z, 1.8, 0xa8e8ff, 0.4); break;
      case 'overload': this.explosion(x, y, z, 2.3, 0xff5a50, 0xffc0f0); this.game.shake(0.5); break;
      case 'superconduct': this.ring(x, y, z, 3, 0xc8d8ff, 0.5); this.ring(x, y, z, 2, 0xb884ff, 0.35); p.emit({ pos: [x, y + 0.5, z], count: 12, frame: [S.flake, S.shard], life: [0.5, 1], speed: [2, 6], ringOut: 0.4, drag: 2.5, size: [0.18, 0.4], color: 0xdcd0ff, spin: 5 }); break;
      case 'charged': case 'chargedTick': this.sparks(x, y + 0.6, z, 8, 0xd8c0ff, 6, 3); this.flare(x, y + 0.6, z, 1.8, 0x9ab0ff, 0.2); for (let i = 0; i < 2; i++) { const a = this.rng.next() * 6.28; this.rib.bolt([x, y + 0.9, z], [x + Math.cos(a) * 1.2, y + 0.1, z + Math.sin(a) * 1.2], { width: 0.14, color: 0xc8b0ff, life: 0.16, jag: 0.3, forks: 0 }); } break;
      case 'frozen': this.ring(x, y, z, 1.6, 0xd0f6ff, 0.45); p.emit({ pos: [x, y + 0.6, z], count: 12, frame: [S.flake, S.star], life: [0.5, 1], speed: [0.5, 2.5], drag: 2, size: [0.18, 0.42], color: 0xeaffff, spin: 3 }); this.glow(x, y + 0.6, z, 2.4, 0x8fe6ff, 0.35); break;
      case 'shatter': p.emit({ pos: [x, y + 0.6, z], count: 18, frame: S.shard, life: [0.5, 1], speed: [3, 8], dir: [0, 0.6, 0], spread: 1, gravity: 18, size: [0.2, 0.5], color: 0xdaf6ff, spin: 10 }); this.flare(x, y + 0.6, z, 3, 0xeaffff, 0.25); this.ring(x, y, z, 2.2, 0xd0f6ff, 0.35); this.game.shake(0.3); break;
      case 'swirl': { const c = this.col(el); this.ring(x, y, z, 3.2, c.hi, 0.55); p.emit({ pos: [x, y + 0.4, z], count: 16, frame: S.streak, life: [0.4, 0.8], speed: [4, 8], ringOut: 0.15, drag: 2.5, size: [0.12, 0.22], stretch: 0.22, color: c.color }); p.emit({ pos: [x, y + 0.4, z], count: 4, frame: S.smoke, blend: 'alpha', life: [0.5, 0.9], speed: [1, 3], ringOut: 0.2, size: [0.6, 1.1], grow: 1.8, color: c.hi, alpha: 0.22 }); break; }
      case 'crystal': { const c = this.col(el); p.emit({ pos: [x, y + 0.6, z], count: 8, frame: S.shard, life: [0.5, 0.9], speed: [1.5, 4.5], dir: [0, 1, 0], spread: 0.9, gravity: 12, size: [0.16, 0.34], color: c.hi, spin: 8 }); this.flare(x, y + 0.7, z, 2, 0xffe090, 0.25); break; }
      case 'burning': case 'burnTick': p.emit({ pos: [x, y + 0.3, z], count: type === 'burning' ? 12 : 4, frame: S.flame, life: [0.4, 0.8], speed: [0.5, 2], dir: [0, 1, 0], spread: 0.5, radius: 0.4, size: [0.4, 0.8], grow: 0.3, color: 0xffd060, colorEnd: 0xd02800, gravity: -3 }); break;
      case 'bloom': p.emit({ pos: [x, y + 0.5, z], count: 10, frame: [S.leaf, S.petal], blend: 'alpha', life: [0.6, 1.1], speed: [1.5, 4], dir: [0, 1, 0], spread: 1, gravity: 5, size: [0.18, 0.34], color: 0xa8e850, spin: 6 }); this.glow(x, y + 0.5, z, 2, 0x96d838, 0.3); break;
      case 'quicken': this.rune(x, y, z, 1.4, 0xb8e860, 0.7); this.sparks(x, y + 0.6, z, 8, 0xd8ff90, 5, 2); break;
      case 'aggravate': this.flare(x, y + 0.7, z, 2.6, 0xd0a8ff, 0.22); this.sparks(x, y + 0.6, z, 10, 0xe8d0ff, 8, 2); break;
      case 'spread': this.flare(x, y + 0.7, z, 2.6, 0xc8ff70, 0.22); p.emit({ pos: [x, y + 0.6, z], count: 8, frame: S.leaf, blend: 'alpha', life: [0.4, 0.8], speed: [3, 7], drag: 3, size: [0.2, 0.36], color: 0xb8f050, spin: 9 }); break;
      case 'burgeon': this.explosion(x, y, z, 2.8, 0xffa030, 0xe0ff80); this.game.shake(0.6); break;
      case 'hyperbloom': this.flare(x, y + 0.5, z, 2.4, 0xd0ffb0, 0.25); this.sparks(x, y + 0.5, z, 10, 0xc8a8ff, 7, 2); break;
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
