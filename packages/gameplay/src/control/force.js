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
