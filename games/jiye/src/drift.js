// Matter in flight. Boiling lifts water, wind lifts a dose of whatever is on the ground. Both use the same
// vessel as the ground: a passing shot can change the cargo before it falls. Only the wind changes its route.
import { material, Vessel } from '@ningine/gameplay';

const MIST = material('mist', { only: ['fire', 'water', 'ice', 'volt', 'flora'], hold: 4, fade: 0 });
const LIFE = 2.4, FLIGHT = 0.85;
export const CAP = 20;

export function trajectory(w, dx, dz, src, remaining = FLIGHT) {
  if (src?.D?.dev === 'bellows') { dx = Math.sin(src.aim); dz = Math.cos(src.aim); }
  if (Math.hypot(dx, dz) < 0.2) { dx = w.x; dz = w.z; }
  const k = 5 / (Math.hypot(dx, dz) || 1), vx = dx * k, vz = dz * k, time = Math.min(FLIGHT, remaining);
  return { vx, vz, dx: (vx + 2 * w.x) * time, dz: (vz + 2 * w.z) * time };
}

export class Drift {
  constructor(g, x, y, z, r, hot) {
    this.g = g; this.pos = { x, y: y + 0.8, z }; this.reach = this.r = r; this.type = hot ? 'steam' : 'gust';
    this.id = 'air' + g.nextId++; this.by = g.log.who; this.v = new Vessel(this, MIST);
    this.t = 0; this.tick = 0; this.life = hot ? LIFE : FLIGHT; this.vx = this.vz = 0;
    g.exchange.add(this);
  }
  get x() { return this.pos.x; }
  get y() { return this.pos.y - 0.8; }
  get z() { return this.pos.z; }
  // A gust can be aimed by placing its centre behind the patch. With no bias it follows the prevailing wind.
  push(x, z, src) {
    const v = trajectory(this.g.exchange.wind, this.x - x, this.z - z, src);
    this.vx = v.vx; this.vz = v.vz; this.life = Math.min(this.life, FLIGHT);
  }
  take(el, u, src, how, at) {
    if (how !== 'release' || this._out || this.life <= 0 || this.v.empty) return 0;
    // Heat can evaporate the remaining droplets, but cannot turn steam into a second fireball.
    if (this.type === 'steam' && el === 'fire') u = Math.min(u, this.v.on('water') + this.v.on('ice') / 2);
    if (el === 'wind') { this.push(at.x, at.z, src); return u; }
    // Settle on the next update, outside the release that hit us. Nothing can discharge recursively.
    if (el === 'stone') { this.life = 0; return u; }
    return this.g.log.as(src, undefined, () => this.v.take(el, u));
  }
  onReact(rx, d) {
    if (rx === 'frozen') this.life = Math.min(this.life, 0.25);
    // Water that boiled again in midair escapes. It cannot make another cloud here.
    if (d.product === 'steam') this.g.fx.steam(this.x, this.pos.y, this.z, 2);
    else this.g.product(this, rx, d);
  }
  step(dt) {
    const g = this.g, w = g.exchange.wind, p = this.pos;
    dt = Math.min(dt, this.life); this.life -= dt; this.t += dt;
    p.x += (w.x * 2 + this.vx) * dt; p.z += (w.z * 2 + this.vz) * dt;
    if (this.v.empty) return false;
    if (this.life <= 0) {
      g.exchange.remove(this);
      const floor = g.stage.ground;
      if (!floor.below(p.x, p.y + 0.6, p.z, 1.2)) return false;
      const y = floor.y;
      // Like an orb, the carried dose reaches the world once, including creatures. Falling matter cannot refill another cloud.
      for (const el in this.v.out) {
        const u = this.v.on(el); if (!(u > 0)) continue;
        g.fx.fall(el, p.x, y, p.z, this.r);
        g.exchange.release(p.x, y, p.z, this.r, el, u, this, { skip: (n) => n instanceof Drift });
      }
      return false;
    }
    if (this.type === 'steam' && (this.tick -= dt) <= 0) {
      this.tick = 0.5;
      for (const e of g.enemies) if (g.ground.inside(this, e)) {
        e.damage(g.reactBase * 0.22, 'phys', { silent: true }); e.hinder(0.6, 0.7);
      }
    }
    return true;
  }
  draw(dt) {
    const fx = this.g.fx, el = this.v.wears;
    if (!el) return;
    fx.drift(el, this.pos, this.r, this.t, this.life, this.type === 'steam', dt);
    if (el !== 'volt' && this.v.on('volt')) fx.drift('volt', this.pos, this.r * 0.72, this.t, this.life, false, dt);
  }
}

/** Steam condenses only part of what boiled. Nearby plumes share a bounded store and one lifetime. */
export function steam(ground, x, y, z, r, amount) {
  const g = ground.g, clouds = ground.clouds;
  let c = clouds.find((a) => a.type === 'steam' && !a._out && a.v.on('water') && Math.abs(a.y - y) < 1.5 && Math.hypot(a.x - x, a.z - z) < Math.max(a.r, r) * 0.8);
  if (!c && clouds.length < CAP) { c = new Drift(g, x, y, z, r, true); clouds.push(c); }
  if (c) c.v.take('water', amount * 0.5);
}

/** Lift the surface, never copy it. A live puddle carries both the water and the current. */
export function lift(ground, f, x, z, units, src) {
  if (!f.type || f.floe || ground.clouds.length >= CAP) return;
  const g = ground.g, c = new Drift(g, f.x, f.y, f.z, f.r, false);
  for (const el in f.v.out) c.v.take(el, f.v.draw(el, units));
  c.push(x, z, src); ground.clouds.push(c);
  g.log.reaction('swirl', f.x, f.z);
  g.fx.reaction('swirl', f.x, f.y, f.z, c.v.wears);
}
