// Ground fields — elements also cling to the ground, the way they cling to the world in the game that inspired this one
// (grass that burns, water that carries current, water that freezes over). A field is a patch enemies have to walk through,
// and the next element to touch it changes what it is:
//   puddle  + ice  → ice sheet (slippery)        puddle + volt → live puddle (shocks whoever stands in it)
//   puddle  + fire → steam (scalds, slows)        puddle + flora → a seed sprouts
//   ice     + fire → puddle                       embers + water/ice → steam      embers + wind/flora → they spread
import * as N from 'ningine';
import { Seed, FIELD_EL } from './pieces.js';
const S = N.SPR, TAU = Math.PI * 2;
export const FIELD_LIFE = { puddle: 7, ice: 6, fire: 3, shock: 2.6, steam: 2.4 };
const COL = { shockDeep: [0.36, 0.3, 0.95], iceDeep: [0.35, 0.7, 0.95], puddle: [0.16, 0.5, 1], puddleHi: [0.7, 0.9, 1], ice: [0.72, 0.94, 1], iceHi: [1, 1, 1], fire: [1, 0.5, 0.16], shock: [0.72, 0.5, 1], shockHi: [0.95, 0.88, 1], steam: [0.95, 0.97, 1] };
/** patches that only a reaction can make: what they do counts as that reaction's work */
const GROUND_RX = { shock: 'charged', steam: 'vaporize' };
let NEXT = 1;

export class Fields {
  constructor(game) { this.g = game; this.list = []; }
  /** the field under a point (optionally only of one type) */
  at(x, z, y, type) { for (const f of this.list) if ((!type || f.type === type) && Math.hypot(f.x - x, f.z - z) < f.r && (y === undefined || Math.abs(f.y - y) < 1.6)) return f; return null; }
  add(type, x, y, z, r, o = {}) {
    const g = this.g, st = g.stage; if (y === undefined || y === null) y = st.yAt(x, z); if (y < -1e8) return null;
    const s = st.ground.below(x, y + 0.6, z, 1.2); if (!s) return null; y = st.ground.y;
    if (s === st.groundSurf && st.liquidAt(x, z, y)) return null;   // open water and lava are their own thing
    const life = o.life ?? FIELD_LIFE[type], max = o.max ?? 2.7;
    for (const f of this.list) { if (Math.abs(f.y - y) > 1.6) continue; const d = Math.hypot(f.x - x, f.z - z);
      if (f.type === type && d < Math.max(f.r, r) * 0.8) { f.life = Math.max(f.life, life); f.r = Math.min(max, Math.max(f.r, r) + (o.grow ?? 0.12)); this.shape(f); return f; }   // more of the same: it grows
      if (d < f.r * 0.8 && f.type !== type) return null; }                                                                                                                          // something else already holds this ground: `touch` decides what becomes of it
    if (this.list.length >= 20) { let old = this.list[0]; for (const f of this.list) if (f.life < old.life) old = f; old.life = 0; }
    const f = { id: 'fld' + NEXT++, type, x, y, z, r, life, t: 0, tk: 0, wetT: 0, seedCd: 0, surf: s, pts: [], pos: { x, y, z }, by: g.log.who }; this.shape(f); this.list.push(f); return f;
  }
  /** seven marks that follow the ground, so that a patch reads on a slope */
  shape(f) { const st = this.g.stage; f.pts.length = 0; f.pts.push([f.x, f.y, f.z, 1]); for (let k = 0; k < 6; k++) { const a = k * 1.047 + f.x, px = f.x + Math.cos(a) * f.r * 0.55, pz = f.z + Math.sin(a) * f.r * 0.55; let h = f.surf.heightAt(px, pz); if (!(h > -1e8) || Math.abs(h - f.y) > 1.2) h = f.y; f.pts.push([px, h, pz, 0.62]); } }
  /** `by`: whoever laid a patch, or last turned it into something else, answers for what it does */
  become(f, type, life) { f.type = type; f.by = this.g.log.who; f.life = life ?? FIELD_LIFE[type]; f.t = 0; f.tk = 0; }
  /** an element lands on the ground at (x,y,z) within r */
  touch(x, y, z, r, el) {
    const g = this.g, fx = g.fx, B = g.reactBase;
    for (const f of this.list) { if (f.life <= 0 || Math.abs(f.y - y) > r + 2.2 || Math.hypot(f.x - x, f.z - z) > f.r + r * 0.75) continue;
      switch (f.type) {
        case 'shock': if (el === 'volt') { f.life = FIELD_LIFE.shock; break; }   // falls through: a live puddle is still a puddle
        case 'puddle':
          if (el === 'fire') { this.steam(f); }
          else if (el === 'ice') { this.become(f, 'ice'); fx.shock(f.x, f.y, f.z, f.r * 1.2, 0xc8f2ff, 0.4); fx.spikes(f.x, f.y, f.z, f.r * 0.7, 6, 0xeaffff, { h: 0.6, colorEnd: 0x8fe6ff, life: 0.6 }); g.audio.play('shatter', 1.6, 0.4); }
          else if (el === 'volt') { f.back = f.type === 'puddle' ? f.life : f.back; this.become(f, 'shock'); fx.forks(f.x, f.y + 0.4, f.z, 4, 0xb088ff, f.r, 0.5); g.audio.play('zap', 0.8, 0.5); }
          else if (el === 'flora' && f.seedCd <= 0 && g.seeds.length < 14) { f.seedCd = 2.6; f.life = Math.min(f.life, 4); g.seeds.push(new Seed(g, f.x + g.rng.range(-0.5, 0.5), f.y + 0.2, f.z + g.rng.range(-0.5, 0.5))); fx.reaction('bloom', f.x, f.y, f.z); g.audio.play('puff', 1.3); }
          else if (el === 'water') f.life = Math.max(f.life, FIELD_LIFE.puddle * 0.7);
          break;
        case 'ice':
          if (el === 'fire') { this.become(f, 'puddle', 6); fx.p.emit({ pos: [f.x, f.y + 0.3, f.z], count: 6, frame: S.smoke, radius: f.r * 0.6, flatSpawn: true, life: [0.5, 0.9], speed: [0.5, 1.6], dir: [0, 1, 0], spread: 0.3, size: [0.7, 1.2], grow: 1.5, color: 0xffffff, alpha: 0.3 }); g.audio.play('hiss', 1.4, 0.5); }
          else if (el === 'water' || el === 'ice') f.life = Math.max(f.life, FIELD_LIFE.ice * 0.8);
          break;
        case 'fire':
          if (el === 'water' || el === 'ice') this.steam(f);
          else if (el === 'wind' || el === 'flora') { f.life = Math.min(6, f.life + 1.2); f.r = Math.min(2.8, f.r + 0.35); this.shape(f); }   // fanned, or fed
          break;
        case 'steam': if (el === 'wind') f.life = Math.min(f.life, 0.3); break;   // blown away
      } }
  }
  /** water meets fire on the ground: a scalding cloud */
  steam(f) {
    const g = this.g, fx = g.fx; this.become(f, 'steam'); g.audio.play('hiss', 0.9, 0.7); fx.shock(f.x, f.y, f.z, f.r * 1.3, 0xffffff, 0.35);
    fx.p.emit({ pos: [f.x, f.y + 0.3, f.z], count: 12, frame: S.smoke, radius: f.r * 0.7, flatSpawn: true, life: [0.7, 1.3], speed: [1, 3], dir: [0, 1, 0], spread: 0.5, size: [0.9, 1.6], grow: 1.6, color: 0xffffff, alpha: 0.4 });
    g.log.as(undefined, 'vaporize', () => { for (const e of g.enemies) if (this.inside(f, e)) e.damage(g.reactBase * 0.8, 'phys', { silent: true }); });
  }
  inside(f, e) { return !e.dead && !e.fly && !e.airborne && e.spawnT > 0.3 && Math.abs(e.pos.y - f.y) < 1.5 && Math.hypot(e.pos.x - f.x, e.pos.z - f.z) < f.r + e.radius * 0.4; }
  update(dt, realDt) {
    const g = this.g, L = this.list, ps = g.particles, fx = g.fx, rng = g.rng, B = g.reactBase, t = g.eng.realTime;
    for (let i = L.length - 1; i >= 0; i--) {
      const f = L[i];
      if (dt > 0) {
        f.life -= dt; f.t += dt; f.tk -= dt; f.wetT -= dt; f.seedCd -= dt;
        if (f.life <= 0) { if (f.type === 'shock' && f.back > 1) { g.log.as(f, undefined, () => this.become(f, 'puddle', f.back - 1)); f.back = 0; } else { L.splice(i, 1); continue; } }
        const hit = f.tk <= 0; if (hit) f.tk = f.type === 'steam' ? 0.5 : 0.6;
        g.log.as(f, GROUND_RX[f.type], () => { for (const e of g.enemies) { if (!this.inside(f, e)) continue;
          switch (f.type) {
            case 'puddle': if (f.wetT <= 0) e.applyElement('water', 1, f); break;
            case 'ice': e.slickT = 0.35; if (f.wetT <= 0) e.applyElement('ice', 1, f); break;
            case 'fire': if (hit) e.damage(B * 0.22, 'fire', { gauge: 1, src: f, silent: true }); break;
            case 'shock': if (hit) { e.damage(B * 0.2, 'volt', { gauge: 1, src: f }); if (f.wetT <= 0) e.applyElement('water', 1, f); e.stun(0.18); e.center(_c); g.ribbons.bolt([f.x, f.y + 0.2, f.z], [_c.x, _c.y, _c.z], { width: 0.14, color: 0xc8b0ff, life: 0.14, jag: 0.5, forks: 0 }); } break;
            case 'steam': if (hit) { e.damage(B * 0.22, 'phys', { silent: true }); e.hinder(0.6, 0.7); } break;
          } } });
        if (hit && f.type !== 'fire' && FIELD_EL[f.type]) g.soakAt(f.x, f.y + 0.4, f.z, f.r * 0.8, FIELD_EL[f.type]);   // a patch soaks into whatever stands in it (a fire does through areaObjects, below)
        if (f.wetT <= 0) f.wetT = 0.9;
        // what each one does to the air above it
        if (f.type === 'fire') { if (rng.chance(dt * 26 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()) * 0.9; fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.15, f.z + Math.sin(a) * r], count: 1, frame: S.flame, life: [0.35, 0.7], speed: [0.6, 1.8], dir: [0, 1, 0], spread: 0.25, size: [0.35, 0.7], grow: 0.3, color: 0xffd060, colorEnd: 0xc02800, gravity: -2.5 }); } if (hit) g.log.as(f, undefined, () => g.areaObjects(f.x, f.y + 0.4, f.z, f.r * 0.8, 'fire', true)); }
        else if (f.type === 'steam') { if (rng.chance(dt * 16 * f.r)) { const a = rng.next() * TAU, r = f.r * Math.sqrt(rng.next()); fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.3, f.z + Math.sin(a) * r], count: 1, frame: S.smoke, life: [0.8, 1.4], speed: [0.5, 1.4], dir: [0, 1, 0], spread: 0.3, size: [0.9, 1.5], grow: 1.5, color: 0xffffff, alpha: 0.32, fadeIn: 0.2 }); } }
        else if (f.type === 'ice') { if (rng.chance(dt * 4)) { const a = rng.next() * TAU, r = f.r * rng.next(); fx.p.emit({ pos: [f.x + Math.cos(a) * r, f.y + 0.2, f.z + Math.sin(a) * r], count: 1, frame: S.star, life: [0.4, 0.7], size: [0.12, 0.22], color: 0xffffff, spin: 3, fadeIn: 0.3 }); } }
        else if (f.type === 'shock') { if (rng.chance(dt * 12)) fx.forks(f.x + rng.range(-f.r, f.r) * 0.6, f.y + 0.3, f.z + rng.range(-f.r, f.r) * 0.6, 1, 0xb088ff, 0.8, 0.3); }
      }
      // the patch itself (drawn clear of the grass, like every other ground mark)
      const a = Math.min(1, f.t * 4, f.life * 1.5), ty = f.type, K = N.clamp(g.rig.dist / 60, 0.9, 1.4);
      for (const p of f.pts) { const sz = f.r * 2 * p[3] * (p[3] === 1 ? 1 : 1.25), x = p[0], y = p[1] + 0.46, z = p[2], mid = p[3] === 1;
        if (ty === 'puddle' || ty === 'shock') { ps.sprite('alpha', x, y, z, sz, S.dot, ty === 'shock' ? COL.shockDeep : COL.puddle, 0.5 * a, 0, 1); if (mid) { for (let k = 0; k < 2; k++) { const u = (t * 0.45 + f.x + k * 0.5) % 1; ps.sprite('alpha', x, y + 0.03, z, sz * (0.3 + u * 0.75), S.ripple, COL.puddleHi, 0.75 * a * (1 - u), 0, 1); } ps.sprite('alpha', x, y + 0.02, z, sz * 1.06, S.ring, COL.puddleHi, 0.7 * a, 0, 1); }
          if (ty === 'shock' && (mid || (Math.floor(t * 9 + p[0] * 3) & 3) === 0)) ps.sprite('add', x, y + 0.05, z, sz * (mid ? 0.9 : 0.7), S.fork, COL.shock, (0.3 + 0.3 * Math.abs(Math.sin(t * 23 + p[0] * 7))) * a, Math.floor(t * 12 + p[2]) * 1.9, 1); }
        else if (ty === 'ice') { ps.sprite('alpha', x, y, z, sz, S.dot, COL.ice, 0.72 * a, 0, 1); if (mid) { ps.sprite('alpha', x, y + 0.02, z, sz * 1.1, S.flake, COL.iceHi, 0.75 * a, f.x, 1); ps.sprite('alpha', x, y + 0.03, z, sz * 1.06, S.ring, COL.iceHi, 0.9 * a, 0, 1); ps.sprite('alpha', x, y + 0.04, z, sz * 0.8, S.crack, COL.iceDeep, 0.5 * a, f.z, 1); } }
        else if (ty === 'fire') { ps.sprite('alpha', x, y - 0.2, z, sz, S.scorch, [0.1, 0.05, 0.04], 0.5 * a, f.z, 1); ps.sprite('add', x, y, z, sz * 1.15, S.glow, COL.fire, (0.4 + 0.12 * Math.sin(t * 9 + p[0])) * a, 0, 1); if (mid) ps.sprite('add', x, y + 0.02, z, sz * 1.05, S.ring, COL.fire, 0.55 * a, t * 0.8, 1); }
        else if (ty === 'steam') ps.sprite('alpha', x, y, z, sz, S.dot, COL.steam, 0.22 * a, 0, 1);
      }
      if (ty === 'shock') ps.sprite('alpha', f.x, f.y + 0.52, f.z, f.r * 2.15, S.ring, COL.shockHi, 0.85 * a, t * 2, 1);
    }
  }
  clear() { this.list.length = 0; }
}
const _c = new N.THREE.Vector3();
