// Force — the one way anything is moved by something else. A shove is a change of pace, and there is one measure of what it does to a thing: its weight.
// A gust, a blast, a whirl, a stamp, a blow, the lift of an updraft are all shoves; what differs is who is shoved, which way, and how often. Nothing is let off: what
// is very heavy only moves very little. (What two things do to each other as they run into one another is no shove: that is a collision, and the physics' own affair.)

/** how readily something of this weight is moved, against something of unit weight */
export const yields = (mass) => 1 / Math.max(0.6, Math.sqrt(mass));
/** so much lift takes something that walks off its feet */
const LIFT = 2.5;

/**
 * (vx, vy, vz): the pace something of unit weight would gain. t: anything loose — {pos, vel, mass}. A rigid body is woken by it and set tumbling; something that
 * walks ({airborne, link}) loses its footing if it is lifted hard enough, and with it whatever bridge it was crossing
 */
export function shove(t, vx, vy, vz) {
  const k = yields(t.mass), v = t.vel; if (t.applyImpulse) { const j = t.invMass > 0 ? k / t.invMass : 0; t.applyImpulse(vx * j, vy * j, vz * j, t.pos.x, t.pos.y + 0.2, t.pos.z); return; }
  v.x += vx * k; v.y += vy * k; v.z += vz * k; if (v.y > LIFT) { t.airborne = true; t.link = null; }
}

/**
 * Whatever is loose within r of a point — what walks or flies (`walkers`: {dead, pos, radius, height}, measured at its middle) and what was built or rolls (`bodies`:
 * rigid bodies, those of them that can move) alike → fn(thing, dx, dy, dz: from the point to its middle, d: level distance)
 */
export function loose(walkers, bodies, x, y, z, r, fn) {
  const see = (t, mid) => { const dx = t.pos.x - x, dy = t.pos.y + mid - y, dz = t.pos.z - z, R = r + t.radius; if (dx * dx + dy * dy + dz * dz < R * R) fn(t, dx, dy, dz, Math.hypot(dx, dz)); };
  for (const e of walkers) if (!e.dead) see(e, e.height * 0.5); for (const b of bodies) if (b.invMass > 0) see(b, 0);
}
/**
 * A blast: whatever is loose round a point is thrown from it. each(fn): calls fn(thing, dx, dy, dz, d) for everything in reach (see loose). out / up: how hard, for
 * something of unit weight; an `out` below nothing draws in. o: {dir: [x, z] — it goes one way rather than all; but: whoever blows is not thrown by it;
 * rng: where what stands at the very middle of it gets its heading from; shove: the shove to use (default: the plain one)}
 */
export function blast(each, out, up = out, o = {}) {
  const dir = o.dir, but = o.but, push = o.shove || shove, TAU = Math.PI * 2;
  each((t, dx, dy, dz, d) => {
    if (t === but) return; let ux = dx / d, uz = dz / d; if (dir) { ux = dir[0]; uz = dir[1]; } else if (!(d > 1e-3)) { const a = o.rng.next() * TAU; ux = out > 0 ? Math.cos(a) : 0; uz = out > 0 ? Math.sin(a) : 0; }   // (what stands at the very middle of it goes some way or other)
    push(t, ux * out, up, uz * out);
  });
}
