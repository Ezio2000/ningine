// What lies on the ground, as it looks: a puddle, a skin of ice, a fire, a charge, undergrowth, a cloud. The wet, the ice, the soot and the green are laid on the ground itself (the
// engine's GroundMarks: the turf and the grass on it take them on); what stands up from it — flames, leaves, steam, sparks — is drawn here. It is told what lies where in plain numbers
// ({x, y, z, r, pts: [[x, y, z, size], …], rot, afloat, solid, amounts: {element: units}, own: what the ground there is anyway}) and knows no rule behind any of it.
import * as N from 'ningine';
const S = N.SPR, TAU = Math.PI * 2;
const COL = { fire: [1, 0.44, 0.1], fireHi: [1, 0.84, 0.4], volt: [0.76, 0.6, 1], leaf: [0.56, 0.84, 0.3], leafHi: [0.78, 0.95, 0.36], steam: [0.95, 0.97, 1], ripple: [0.86, 0.94, 1], ice: [0.86, 0.96, 1], floe: [0.7, 0.88, 0.97] };

export class SoilLook {
  /** fx: the effects library it draws with; marks: the ground's map of what has happened to it (none: nothing is laid on the ground) */
  constructor(fx, marks = null) { this.fx = fx; this.marks = marks; this.ash = []; }
  /** something has burnt out there: the ground stays black for a while */
  burnt(x, z, r, life = 20) { this.ash.push({ x, z, r, t: life, T: life }); if (this.ash.length > 40) this.ash.shift(); }
  /** once a frame. list: what lies where; t: the time */
  draw(list, dt, t) {
    const { fx, marks } = this, ps = fx.p, rng = fx.rng; if (marks) for (let i = this.ash.length - 1; i >= 0; i--) { const a = this.ash[i]; if ((a.t -= dt) <= 0) { this.ash.splice(i, 1); continue; } marks.lay(a.x, a.z, a.r, 0, 0, Math.min(1, a.t / 6), 0); }
    for (const f of list) {
      const o = f.amounts, own = f.own, lies = (el) => (el === own ? 0 : o[el] || 0), wet = Math.min(1, lies('water') * 0.75), ice = Math.min(1, (lies('ice') + lies('frozen')) * 0.9), fire = Math.min(1, lies('fire') * 0.9), volt = Math.min(1, (o.volt || 0) * 1.6), green = Math.min(1, ((o.flora || 0) + (o.quicken || 0)) * 0.9), steam = Math.min(1, (o.steam || 0) * 1.1), P = f.pts;
      if (marks && !f.afloat) marks.lay(f.x, f.z, f.r, wet, ice, fire, green);
      if (dt > 0) {
        if (fire > 0.05 && rng.chance(dt * 20 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()) * 0.9, x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; fx.flame({ pos: [x, f.y + 0.15, z], count: 1, life: [0.35, 0.7], speed: [0.6, 1.8], dir: [0, 1, 0], spread: 0.25, size: [0.4, 0.8], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); if (rng.chance(0.16)) fx.smoke(x, f.y + 0.9, z, 1, 0.7, 0x3a3238); if (rng.chance(0.3)) fx.embers(x, f.y + 0.4, z, 1, 0xffc060, 2.4); }
        if (ice > 0.05 && rng.chance(dt * 2.4)) { const a = rng.next() * TAU, r = f.r * rng.next(); ps.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.2, f.z + Math.sin(a) * r], count: 1, frame: S.star, blend: 'alpha', life: [0.4, 0.7], size: [0.1, 0.2], color: 0xffffff, spin: 3, fadeIn: 0.3 }); }
        if (volt > 0.05 && rng.chance(dt * 9)) { const x = f.x + rng.range(-f.r, f.r) * 0.6, z = f.z + rng.range(-f.r, f.r) * 0.6; if (wet > 0.1 || f.afloat) fx.crawl(x, f.y + 0.1, z, f.r * 0.8, 1, 0xb088ff, 0.08); else fx.forks(x, f.y + 0.3, z, 1, 0xb088ff, 0.8, 0.3); }
        if (steam > 0.05 && rng.chance(dt * 7 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()); fx.puff(f.x + Math.cos(a) * r, f.y + 0.5, f.z + Math.sin(a) * r, 1, 0.9, 0xffffff, 0.34, 0.7); }
      }
      for (let k = 0; k < P.length; k++) {
        const p = P[k], mid = k === 0, sz = f.r * 2 * p[3] * (mid ? 1.05 : 1.3), x = p[0], y = p[1] + 0.06, z = p[2], rot = f.rot + k * 1.3;
        if (f.afloat && ice > 0) { ps.sprite('alpha', x, y, z, sz, S.splat, COL.floe, 0.85 * ice, rot + 0.7, 1); ps.sprite('alpha', x, y + 0.02, z, sz * 0.9, S.frost, COL.ice, 0.7 * ice, rot * 1.7, 1); if (mid) ps.sprite('alpha', x, y + 0.03, z, sz * 0.9, S.crack, COL.leaf.map(() => 0.55), 0.35 * ice, f.rot, 1); }
        if (wet > 0.3) { const u = (t * 0.4 + k * 0.37 + f.x) % 1; ps.sprite('alpha', x + Math.cos(rot) * sz * 0.2, y + 0.02, z + Math.sin(rot) * sz * 0.2, sz * (0.14 + u * 0.3), S.ripple, COL.ripple, 0.34 * wet * Math.sin(u * Math.PI), rot, 1); }
        if (green > 0) for (let j = 0; j < 2; j++) { const a = rot + j * 2.6, q = sz * (0.12 + 0.18 * j), s = Math.min(1.1, 0.35 + sz * 0.2) * (0.5 + 0.5 * green), up = o.quicken > 0.05; ps.sprite('alpha', x + Math.cos(a) * q, y + s * 0.42, z + Math.sin(a) * q, s, j ? S.vine : S.sprout, up ? COL.leafHi : COL.leaf, 0.95, Math.sin(t * 1.6 + k + j) * 0.14); }
        if (fire > 0) for (let j = 0; j < 2; j++) { const q = k * 2 + j, fl = 0.7 + 0.3 * Math.sin(t * (9 + q) + q * 2.1 + f.x), s = Math.min(1.35, 0.5 + sz * 0.22) * fl * (0.55 + 0.45 * fire), fx2 = x + Math.cos(q * 2.4 + f.rot) * sz * 0.22 * j, fz2 = z + Math.sin(q * 2.4 + f.rot) * sz * 0.22 * j, sway = Math.sin(t * 6 + q) * 0.12; ps.sprite('alpha', fx2, y + s * 0.42, fz2, s, S.flame, COL.fire, 0.94, sway); ps.sprite('add', fx2, y + s * 0.3, fz2, s * 0.5, S.flame, COL.fireHi, 0.9, sway); }
        if (volt > 0 && ((Math.floor(t * 10 + k * 1.7 + f.x * 3) & 3) === 0)) ps.sprite('add', x, y + 0.06, z, sz * 0.7, S.fork, COL.volt, 0.85 * volt, Math.floor(t * 12 + k) * 1.9, 1);
        if (steam > 0) { const b = Math.sin(t * 0.9 + k * 1.9 + f.z) * 0.18; ps.sprite('alpha', x, y + 0.8 + (mid ? 0.6 : (k & 1) * 0.3) + b, z, Math.min(2.6, sz * 0.75) * (0.75 + 0.25 * steam), S.puff, COL.steam, 0.6 * steam, f.rot + k + t * 0.12 * (k & 1 ? 1 : -1)); }
      }
    }
  }
}
