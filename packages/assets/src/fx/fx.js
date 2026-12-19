// Material, motion and timing carry the reaction. Solids share one instanced batch, translucent
// marks use normal alpha, and narrow ribbons connect the actual endpoints of electrical discharges.
import * as N from 'ningine';
import { EL, ICON } from '../themes/elements.js';
import { Facets } from './facets.js';
const S = N.SPR;
const BIT = { fire: S.flame, water: S.drop, ice: S.crystal, flora: S.leaf, volt: S.fork, wind: S.gust, stone: S.chunk };
const colors = new Map();
function rgb(hex) { if (!colors.has(hex)) colors.set(hex, new N.THREE.Color(hex).toArray()); return colors.get(hex); }

export class FX {
  constructor(ctx) {
    this.ctx = ctx; this.p = ctx.particles; this.icons = ctx.iconSprites; this.rib = ctx.ribbons;
    this.rng = new N.RNG(9); this.ambT = 0; this.facets = new Facets(ctx); this.recent = [];
  }
  col(el) { return EL[el] || EL.phys; }
  update(dt) {
    this.facets.update(dt);
    for (let i = this.recent.length - 1; i >= 0; i--) if ((this.recent[i].life -= dt) <= 0) this.recent.splice(i, 1);
  }
  clear() { this.recent.length = this.facets.active.length = this.facets.mesh.count = 0; }
  dispose() { this.facets.dispose(); }
  // Coalesce overlapping effects in space and time, including the ticks of a crowd in a single puddle.
  // A suppressed burst never suppresses the actual reaction, world state or sound.
  admit(type, x, y, z) {
    if (this.recent.length >= 24) return false;
    for (const a of this.recent) if (type === a.type && Math.abs(a.y - y) < 2 && Math.hypot(a.x - x, a.z - z) < 1.8) return false;
    this.recent.push({ type, x, y, z, life: 0.18 });
    return true;
  }
  /** A small, readable material spray. These are not light sources. */
  bits(frame, x, y, z, n, color, o = {}) {
    this.p.emit({ frame, pos: [x, y, z], count: n, blend: 'alpha', color, size: [0.16, 0.33],
      life: [0.38, 0.75], dir: [0, 1, 0], speed: [1.6, 4.5], gravity: 11, spin: 5, ...o });
  }
  /** Growth along a seam and loose splinters are both faceted, depth-tested solids. */
  spikes(x, y, z, r, n, color, o = {}) {
    if (!o.frame) return this.facets.grow(this.rng, x, y, z, r, n, color, o);
    const a = this.rng.next() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const d = (2 * i / n - 1) * r, h = (o.h ?? 1) * this.rng.range(0.8, 1.3), t = (o.stagger ?? 0.16) * i / n;
      this.bits(o.frame, x + d * Math.cos(a), y + 0.46 * h, z + d * Math.sin(a), 1, color, {
        colorEnd: o.colorEnd, life: [o.life ?? 0.8, o.life ?? 0.8], size: [h * 0.2, h * 0.3], grow: 4,
        gravity: 0, speed: [0, 0], spin: 0, rot: this.rng.range(-0.32, 0.32), delay: [t, t], sEase: 1 });
    }
  }
  dust(x, y, z, n = 6, col = 0xd8ccb0, size = 0.5) { this.p.emit({ pos: [x, y + 0.15, z], count: n, frame: S.dust, blend: 'alpha', life: [0.5, 0.95], speed: [0.8, 2.2], dir: [0, 0.5, 0], spread: 1, drag: 2.5, size: [size * 0.6, size * 1.2], grow: 2.2, color: col, alpha: 0.55, fadeOut: 0.7, spin: 1 }); }
  sparks(x, y, z, n, color, speed = 6, g = 9) { this.p.emit({ pos: [x, y, z], count: n, frame: S.streak, blend: 'alpha', life: [0.25, 0.6], speed: [speed * 0.4, speed], gravity: g, drag: 1.5, size: [0.08, 0.16], stretch: 0.12, color, fadeOut: 0.5 }); }
  decal(frame, x, y, z, size, color, life = 1.6, o = {}) { this.p.emit({ pos: [x, y + (o.lift ?? 0.1), z], count: 1, frame, blend: o.blend || 'alpha', size: [size, size], grow: o.grow ?? 1, life: [life, life], color, alpha: o.alpha ?? 0.8, flat: true, rot: o.rot ?? this.rng.next() * 6, spin: o.spin ?? 0, fadeIn: o.fadeIn ?? 0.06, fadeOut: o.fadeOut ?? 0.6, sEase: 1, delay: o.delay ? [o.delay, o.delay] : undefined }); }
  whirl(x, y, z, r, n, color, o = {}) { const rng = this.rng, sp = o.speed ?? 8, dir = o.dir ?? 1; for (let i = 0; i < n; i++) { const a = rng.next() * 6.283, rr = r * rng.range(0.35, 1); this.p.emit({ pos: [x + Math.cos(a) * rr, y + rng.range(0.1, o.h ?? 1.6), z + Math.sin(a) * rr], count: 1, frame: o.frame ?? S.streak, blend: 'alpha', life: o.life ?? [0.3, 0.55], vel: [-Math.sin(a) * sp * dir - Math.cos(a) * sp * 0.25, o.rise ?? 1.2, Math.cos(a) * sp * dir - Math.sin(a) * sp * 0.25], drag: 1.2, size: o.size ?? [0.12, 0.22], stretch: o.stretch ?? 0.2, color, spin: o.spin, delay: o.delay ? [0, o.delay] : undefined }); } }
  arcs(x, y, z, r, n, color, w = 0.16, life = 0.16) { for (let i = 0; i < n; i++) { const a = this.rng.next() * 6.283, rr = r * this.rng.range(0.6, 1); this.rib.bolt([x, y, z], [x + Math.cos(a) * rr, y + this.rng.range(-0.7, 0.5), z + Math.sin(a) * rr], { width: w, color, life: life * this.rng.range(0.8, 1.3), jag: 0.35, forks: 0 }); } }
  forks(x, y, z, n, color, size = 1, spread = 0.6) { this.p.emit({ pos: [x, y, z], count: n, frame: S.fork, blend: 'alpha', radius: spread, life: [0.07, 0.16], size: [size * 0.7, size * 1.3], color, fadeIn: 0.01, fadeOut: 0.3, delay: [0, 0.22] }); }
  steam(x, y, z, n, k = 1, color = 0xffffff) { this.p.emit({ pos: [x, y, z], count: n, frame: [S.wisp, S.smoke, S.wisp], blend: 'alpha', radius: 0.5 * k, life: [0.8, 1.6], speed: [1.2, 3.2], dir: [0, 1, 0], spread: 0.45, drag: 1.3, size: [0.6 * k, 1.2 * k], grow: 2.3, color, alpha: 0.34, spin: 0.8, fadeIn: 0.12, fadeOut: 0.6, delay: [0, 0.18] }); }
  embers(x, y, z, n, color = 0xffc060, sp = 4) { this.p.emit({ pos: [x, y, z], count: n, frame: S.spark, blend: 'alpha', life: [0.5, 1.1], speed: [sp * 0.3, sp], dir: [0, 1, 0], spread: 0.9, gravity: 4, drag: 1.2, size: [0.14, 0.34], color, colorEnd: 0xff3010, spin: 3, fadeOut: 0.6 }); }
  highGround(x, y, z) { this.p.emit({ pos: [x, y + 0.5, z], count: 1, frame: S.chev, blend: 'alpha', life: [0.5, 0.5], vel: [0, -2.2, 0], drag: 3, size: [0.5, 0.5], color: 0xffe08a, rot: false, fadeIn: 0.1, fadeOut: 0.5 }); }
  iconPop(idx, x, y, z, size = 1.3) { this.icons.emit({ pos: [x, y, z], count: 1, frame: idx, blend: 'alpha', life: [1.0, 1.0], vel: [0, 1.5, 0], drag: 2.2, size: [size * 0.35, size * 0.35], grow: 1 / 0.35, sEase: 1, rot: false, fadeIn: 0.06, fadeOut: 0.3 }); }

  /** The path carries the actual element from the donor to the receiver. */
  transfer(el, a, b) {
    const c = this.col(el);
    if (el === 'volt') {
      this.rib.bolt([a.x, a.y + 0.55, a.z], [b.x, b.y + 0.55, b.z], { width: 0.13, color: c.color, life: 0.21, jag: 0.23, forks: 0 });
      return;
    }
    const t = 0.32;
    this.bits(BIT[el], a.x, a.y + 0.52, a.z, 5, c.color, {
      vel: [(b.x - a.x) / t, (b.y - a.y) / t + 2.4, (b.z - a.z) / t], gravity: 15, speed: [0, 0.35],
      colorEnd: c.hi, size: [0.24, 0.46], delay: [0, 0.13], life: [t, 0.41], fadeOut: 0.25 });
  }
  drift(el, p, r, t, life, steam, dt) {
    const c = this.col(el), k = Math.min(1, life * 5), h = p.y + k * 0.8;
    for (let i = 0; i < 5; i++) {
      const a = t * 4 + i * 2.4, d = r * (0.2 + i * 0.14);
      const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
      if (steam) this.p.sprite('alpha', x, h + Math.sin(a * 2) * 0.33, z, 1.7, S.smoke, [0.8, 0.88, 0.94], 0.52 * k, a);
      if (!steam || life < 0.55 || el !== 'water') this.p.sprite('alpha', x, h + 0.27 * Math.sin(a), z, 0.5, BIT[el], rgb(c.color), 0.9, a * 0.3);
    }
    if (dt && this.rng.chance(dt * 9)) this.bits(steam ? S.wisp : BIT[el], p.x, h, p.z, 1, c.hi, {
      radius: r * 0.65, speed: [0.1, 0.6], gravity: 0, size: steam ? [0.8, 1.3] : [0.26, 0.52], alpha: 0.55 });
  }
  fall(el, x, y, z, r) {
    this.bits(BIT[el], x, y + 1.6, z, 9, this.col(el).color, { radius: r * 0.9, flatSpawn: true,
      vel: [0, -3, 0], speed: [0, 0.6], stretch: 0.12, delay: [0, 0.14], life: [0.3, 0.48], colorEnd: this.col(el).hi });
  }
  splash(x, y, z, k = 1) {
    this.bits(S.crown, x, y + 0.18, z, 1, 0x63bceb, { size: [0.5 * k, 0.5 * k], grow: 3, life: [0.34, 0.34], speed: [0, 0], spin: 0, gravity: 0, rot: false, sEase: 1 });
    this.bits(S.drop, x, y + 0.3, z, 8 * k, 0x63baff, { colorEnd: 0xc4eaff, stretch: 0.08, speed: [2, 5 * k] });
  }
  hit(el, x, y, z, k = 1) {
    if (!this.admit('hit-' + el, x, y, z)) return;
    const c = this.col(el);
    switch (el) {
      case 'fire':
        this.bits(S.flame, x, y, z, 6 * k, c.hi, { speed: [0.6, 2.1], gravity: -2, size: [0.48, 0.94], grow: 0.2, colorEnd: c.dark, rot: 0, spin: 1 });
        this.embers(x, y, z, 4); this.decal(S.scorch, x, y - 0.5, z, 1.5 * k, 0x311b12, 2); break;
      case 'water': this.splash(x, y, z, k); break;
      case 'volt': this.forks(x, y, z, 2, c.color, k); this.arcs(x, y, z, k, 2, c.color, 0.12); break;
      case 'ice':
        this.facets.scatter(this.rng, x, y, z, 4 * k, c.color);
        this.bits(S.flake, x, y, z, 4, c.hi, { drag: 2, gravity: 2 }); break;
      case 'wind':
        this.whirl(x, y, z, k, 5, c.hi, { frame: S.gust, size: [0.4, 0.7], stretch: 0.07 });
        this.bits(S.leaf, x, y, z, 4, 0x69c69f, { gravity: 2, spin: 8 }); break;
      case 'stone':
        this.facets.scatter(this.rng, x, y, z, 6 * k, 0xb88849);
        this.decal(S.crack, x, y - 0.5, z, 1.8 * k, 0x463324); this.dust(x, y, z, 3); break;
      case 'flora':
        this.bits([S.petal, S.leaf], x, y, z, 6 * k, c.color, { colorEnd: c.hi, gravity: 4, spin: 7 });
        this.spikes(x, y - 0.4, z, k, 3, c.color, { frame: S.tuft }); break;
      default: this.sparks(x, y, z, 4, 0xe0b570, 5); this.dust(x, y - 0.2, z, 2);
    }
  }
  explosion(x, y, z, r, color = 0xff8840, hi = 0xffdc98) {
    if (!this.admit('blast', x, y, z)) return;
    this.decal(S.scorch, x, y, z, r * 1.8, 0x281b17, 2.6, { alpha: 0.72 });
    this.facets.scatter(this.rng, x, y + 0.25, z, 7, 0x74433a, 1.25);
    this.bits(S.flame, x, y + 0.3, z, 9, hi, { speed: [2, 3 * r], drag: 2.6, gravity: -1.6, size: [0.65, 1.22], grow: 0.3, rot: 0, spin: 2, colorEnd: color });
    this.bits(S.smoke, x, y + 0.55, z, 5, 0x39282e, { delay: [0.09, 0.21], life: [0.65, 1.2], speed: [1, 2.3], gravity: 0, drag: 1, alpha: 0.54, size: [0.8, 1.4], grow: 1.8 });
    this.embers(x, y + 0.5, z, 6, color, r * 2.8);
  }

  reaction(type, x, y, z, el) {
    if (!this.admit(type, x, y, z)) return;
    const h = y + 0.72, c = this.col(el), idx = ICON[type];
    if (idx !== undefined) this.iconPop(idx, x, y + 1.55, z, 1.22);
    switch (type) {
      case 'vaporize':
        this.steam(x, h, z, 8, 1, 0xd4e6f3);
        this.bits(S.drop, x, h, z, 6, 0x76b8ed, { gravity: -1, grow: 0.1, stretch: 0.15, spread: 0.45 }); break;
      case 'melt':
        this.bits(S.crystal, x, h, z, 6, 0xbbefff, { radius: 0.65, colorEnd: 0x56b6e2, grow: 0.12, speed: [0, 0.4], gravity: 6, size: [0.35, 0.68] });
        this.bits(S.drop, x, y + 0.2, z, 8, 0x54aeff, { delay: [0.16, 0.3], speed: [1, 3] });
        this.decal(S.glints, x, y, z, 1.8, 0x8edbff, 1.3); this.steam(x, h, z, 3, 0.65); break;
      case 'overload':
        this.explosion(x, y, z, 2.4, 0xe33732, 0xff9b58);
        this.arcs(x, h, z, 2.8, 4, 0x9953e2, 0.17, 0.2); this.ctx.shake(0.4); break;
      case 'superconduct':
        this.decal(S.crack, x, y, z, 3.4, 0x43356b, 1.4);
        this.spikes(x, y, z, 1.65, 7, 0x8679cd, { colorEnd: 0x88e5ff });
        this.arcs(x, h, z, 2.1, 3, 0x9872d3, 0.12);
        this.bits(S.flake, x, h, z, 5, 0xbbeaff, { gravity: 4, delay: [0.08, 0.16] }); break;
      case 'charged': case 'chargedTick':
        this.arcs(x, h, z, 1.32, type === 'charged' ? 3 : 1, 0x975be0, 0.12);
        this.bits(S.drop, x, y + 0.42, z, 4, 0x5fbce6, { colorEnd: 0x9570cc, stretch: 0.1 }); break;
      case 'frozen':
        this.spikes(x, y, z, 1.2, 7, 0x428bc2, { colorEnd: 0x7bc6ea, h: 1.85, life: 1.12 });
        this.bits(S.flake, x, h, z, 6, 0xd7f6ff, { size: [0.16, 0.42], drag: 2, gravity: 2, delay: [0.05, 0.3] }); break;
      case 'shatter':
        this.facets.scatter(this.rng, x, h, z, 12, 0x8ddefc, 1.65);
        this.bits(S.shard, x, h, z, 8, 0xcbeeff, { spin: 12, speed: [4, 8], gravity: 17 });
        this.decal(S.crack, x, y, z, 2.5, 0x4d7ca1, 1.35); this.ctx.shake(0.25); break;
      case 'swirl':
        this.whirl(x, y, z, 1.6, 5, 0xadedce, { frame: S.gust, size: [0.6, 1], stretch: 0.05, rise: 2 });
        this.whirl(x, y, z, 1.15, 8, c.color, { frame: BIT[el], speed: 6, rise: 2.8, stretch: 0, size: [0.18, 0.45], spin: 5 }); break;
      case 'crystal':
        this.spikes(x, y, z, 0.74, 5, c.color, { colorEnd: 0xe1a640, h: 1.4 });
        this.bits(S.chip, x, h, z, 5, 0xe8ad56, { colorEnd: c.color, spin: 4 }); break;
      case 'burning': case 'burnTick': {
        const big = type === 'burning';
        this.bits(S.flame, x, y + 0.35, z, big ? 7 : 2, 0xffae39, { radius: 0.45, speed: [0.4, 1.7], size: [0.4, 0.86], grow: 0.25, rot: 0, spin: 1, colorEnd: 0xbe2b0e, gravity: -3 });
        if (big) {
          this.bits(S.leaf, x, h, z, 6, 0xdba72f, { colorEnd: 0x341804, gravity: 2, spin: 7 });
          this.steam(x, h, z, 3, 0.8, 0x403431);
        }
        break; }
      case 'bloom':
        this.spikes(x, y, z, 0.85, 4, 0x649e23, { frame: S.vine });
        this.bits(S.flower, x, h, z, 1, 0xffe781, { size: [0.4, 0.4], grow: 3.4, speed: [0, 0], gravity: 0, spin: 2, sEase: 1 });
        this.bits([S.petal, S.leaf], x, h, z, 9, 0x98dc52, { colorEnd: 0xeefe9d, gravity: 6, spin: 7, delay: [0.1, 0.24] }); break;
      case 'quicken':
        this.spikes(x, y, z, 0.8, 4, 0x79c12d, { frame: S.vine });
        this.arcs(x, h, z, 1.3, 3, 0x8ec534, 0.12); this.forks(x, h, z, 2, 0x9955d9); break;
      case 'aggravate':
        this.rib.bolt([x + 0.6, y + 5, z - 1], [x, h, z], { width: 0.22, color: 0x9858e7, life: 0.22, jag: 0.5, forks: 1 });
        this.bits(S.leaf, x, h, z, 6, 0xa2d452, { speed: [2, 5], spin: 8 }); break;
      case 'spread':
        this.spikes(x, y, z, 1.8, 6, 0x559826, { frame: S.tuft, h: 1.4, colorEnd: 0xacdc41 });
        this.bits(S.leaf, x, h, z, 10, 0xb8df58, { colorEnd: 0x4c8e16, speed: [5, 8], drag: 2.6, stretch: 0.1 });
        this.forks(x, h, z, 2, 0xa9df34); break;
      case 'burgeon':
        this.explosion(x, y, z, 2, 0xff6621, 0xe8ce59);
        this.bits([S.leaf, S.petal], x, h, z, 12, 0xb7d751, { speed: [3, 7], gravity: 8, colorEnd: 0x582c12, spin: 9, life: [0.6, 1.2] });
        this.ctx.shake(0.42); break;
      case 'hyperbloom':
        this.arcs(x, h, z, 1.4, 3, 0x95cf37, 0.14); this.forks(x, h, z, 2, 0x9b67e4);
        this.bits(S.leaf, x, h, z, 6, 0x9ada42, { gravity: 3, spin: 8 }); break;
    }
  }
  /** ambient theme particles around the camera focus */
  ambient(kind, dt, f) {
    if (!kind) return; this.ambT += dt; const r = this.rng, p = this.p; const rate = { pollen: 0.07, petals: 0.06, snow: 0.02, embers: 0.035, rain: 0.008, fireflies: 0.09, motes: 0.07, leaves: 0.09 }[kind] || 0.1;
    while (this.ambT > rate) {
      this.ambT -= rate; const x = f.x + r.range(-16, 16), z = f.z + r.range(-26, 22), y = f.y + r.range(0.5, 7);
      if (kind === 'pollen') p.emit({ pos: [x, y, z], count: 1, frame: S.spark, blend: 'alpha', life: [3, 5], speed: [0.2, 0.7], dir: [0.8, 0.2, 0.5], spread: 0.8, size: [0.08, 0.18], color: 0xfff8c0, alpha: 0.7, fadeIn: 0.3, fadeOut: 0.4 });
      else if (kind === 'petals') p.emit({ pos: [x, y + 4, z], count: 1, frame: S.petal, blend: 'alpha', life: [4, 6], speed: [0.8, 1.8], dir: [0.8, -0.5, 0.5], spread: 0.5, size: [0.14, 0.26], color: r.pick([0xffc0d8, 0xffe0ea, 0xff9ec4]), spin: 3, fadeIn: 0.1, fadeOut: 0.2 });
      else if (kind === 'leaves') p.emit({ pos: [x, y + 4, z], count: 1, frame: S.leaf, blend: 'alpha', life: [3, 5], speed: [1.5, 3], dir: [1, -0.35, 0.4], spread: 0.4, size: [0.16, 0.28], color: r.pick([0xf0a030, 0xe86a20, 0xf8d050]), spin: 5, fadeIn: 0.1, fadeOut: 0.2 });
      else if (kind === 'snow') p.emit({ pos: [x, y + 8, z], count: 2, frame: S.dot, blend: 'alpha', life: [4, 6], speed: [1.2, 2.4], dir: [0.4, -1, 0.2], spread: 0.25, size: [0.07, 0.16], color: 0xffffff, alpha: 0.9, fadeIn: 0.1, fadeOut: 0.15 });
      else if (kind === 'embers') p.emit({ pos: [x, y - 0.5, z], count: 1, frame: S.dot, life: [2, 4], speed: [0.6, 1.8], dir: [0.2, 1, 0], spread: 0.5, size: [0.06, 0.14], color: 0xffa040, colorEnd: 0xff3010, fadeIn: 0.1, fadeOut: 0.5 });
      else if (kind === 'rain') p.emit({ pos: [x, y + 10, z], count: 3, frame: S.streak, life: [0.6, 0.8], speed: [22, 26], dir: [0.12, -1, 0.05], spread: 0.02, size: [0.05, 0.07], stretch: 0.05, color: 0xa8c8ff, alpha: 0.55, fadeIn: 0.05, fadeOut: 0.1, radius: 0.5 });
      else if (kind === 'fireflies') p.emit({ pos: [x, f.y + r.range(0.3, 2.5), z], count: 1, frame: S.spark, blend: 'alpha', life: [2.5, 4.5], speed: [0.2, 0.6], size: [0.14, 0.3], color: r.pick([0xc8ff70, 0x9affd8, 0xffe890]), fadeIn: 0.4, fadeOut: 0.4 });
      else if (kind === 'motes') p.emit({ pos: [x, y, z], count: 1, frame: S.star, life: [2.5, 4.5], speed: [0.1, 0.5], dir: [0, 1, 0], spread: 0.8, size: [0.1, 0.24], color: r.pick([0xc8b0ff, 0x9ad8ff, 0xffffff]), spin: 1, fadeIn: 0.4, fadeOut: 0.4 });
    }
  }
}
