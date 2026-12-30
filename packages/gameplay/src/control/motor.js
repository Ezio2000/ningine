// Motor — how an agent that walks gets about: keeping apart from the crowd, a step kept on walkable ground, a stride over a surface (grip, the pull of a slope,
// being carried off an edge by a shove), a fall and a landing, the crossing of a link, and what it runs into (rigid bodies push it out, and strike it).
// (What throws it about is force.js, as for everything loose.) None of this knows what the agent is, or what a landing or a blow means to it: those come back to the caller.
// An agent is {pos, vel, mass, radius, height, surf, airborne, link, dead?, fly?}; the world is the engine's: a Ground, a NavField, a PhysicsWorld.
import { THREE, damp, dampAngle, lerp } from 'ningine';

/** gravity on agents in flight (the same pull the rigid bodies feel) */
export const GRAVITY = 24;
/** so much up or down within a hand's breadth is no step any more: whoever is shoved against it is stopped by it, whoever goes over it falls */
export const LEDGE = 0.55;
const REACH = 0.42, SHEER = 0.66;   // (how far ahead that is looked for; how level ground has to be for it to be no wall)

/** how hard the crowd pushes `self` apart from the others on the ground → out.x, out.z (lighter agents give way to heavier ones) */
export function separation(self, others, out) {
  let sx = 0, sz = 0; const P = self.pos, E = others;
  for (let i = 0; i < E.length; i++) { const o = E[i]; if (o === self || o.dead || o.fly || o.airborne) continue; const dx = P.x - o.pos.x, dz = P.z - o.pos.z, rr = self.radius + o.radius + 0.15, d2 = dx * dx + dz * dz; if (d2 < rr * rr && d2 > 1e-5) { const d = Math.sqrt(d2), k = (rr - d) / rr * (o.mass / (o.mass + self.mass)) * 2.2; sx += (dx / d) * k; sz += (dz / d) * k; } }
  out.x = sx; out.z = sz; return out;
}

/**
 * A step from P to (nx, nz) kept on walkable ground: slide along what blocks it, or stay. Whoever already stands on a bad cell may step off it.
 * nav: {walkable(surf, x, z)} → out.x, out.z
 */
export function walkStep(nav, surf, P, nx, nz, out) {
  if (!nav.walkable(surf, nx, nz) && nav.walkable(surf, P.x, P.z)) { if (nav.walkable(surf, nx, P.z)) nz = P.z; else if (nav.walkable(surf, P.x, nz)) nx = P.x; else { nx = P.x; nz = P.z; } }
  out.x = nx; out.z = nz; return out;
}

/**
 * An agent off its feet, for one step: it falls. ground: the engine's Ground. floor: the height below which it is out of the world.
 * → 1: it has come down — a.surf is what it stands on, its pace is halved, out.vy is how fast it hit and out.y where · -1: it has fallen out of the world · 0: still in the air
 */
export function fall(a, ground, dt, floor, out) {
  const P = a.pos; a.vel.y -= GRAVITY * dt; P.addScaledVector(a.vel, dt);
  const s = ground.below(P.x, P.y + 0.4, P.z, 0.5), gy = ground.y;
  if (s && P.y <= gy) { out.vy = -a.vel.y; out.y = gy; P.y = gy; a.airborne = false; a.surf = s; a.vel.y = 0; a.vel.x *= 0.5; a.vel.z *= 0.5; return 1; }
  return P.y < floor ? -1 : 0;
}

/** an agent jumps, of its own accord, for (x, y, z), `over` metres above the higher of the two places at the top of it: that is the pace it leaves the ground with → how long it is in the air */
export function leap(a, x, y, z, over = 0.5) { const P = a.pos, top = Math.max(P.y, y) + over, vy = Math.sqrt(2 * GRAVITY * (top - P.y)), t = vy / GRAVITY + Math.sqrt((2 * (top - y)) / GRAVITY); a.vel.set((x - P.x) / t, vy, (z - P.z) / t); a.airborne = true; a.link = null; return t; }

/**
 * An agent on a link (a bridge, a ramp: {a, b, user: {yAt?}}), for one step: `pace` metres a second along it (0: it is held), spread a little to one side (a.linkOff)
 * but back on the line at both ends. It steps off at the far end onto that surface; a shove harder than `loosen` takes it off the link and into the air.
 * It reads and keeps a.link, a.linkFrom, a.linkTo, a.linkT
 */
export function cross(a, dt, pace, loosen = 3.5) {
  const L = a.link, f = a.linkFrom, b = a.linkTo, P = a.pos, len = Math.hypot(b.x - f.x, b.z - f.z) || 1;
  if (pace) a.linkT += (pace * dt) / len;
  const t = Math.min(1, a.linkT), ya = f.surf.heightAt(f.x, f.z), yb = b.surf.heightAt(b.x, b.z);
  const off = a.linkOff * Math.min(1, t * len, (1 - t) * len);   // spread out on the deck, back on the line at both ends: only the end points themselves are sure to be walkable
  P.x = lerp(f.x, b.x, t) + off * (b.z - f.z) / len; P.z = lerp(f.z, b.z, t) - off * (b.x - f.x) / len; P.y = L.user && L.user.yAt ? L.user.yAt(t, ya, yb) : lerp(ya, yb, t);
  a.yaw = dampAngle(a.yaw, Math.atan2(b.x - f.x, b.z - f.z), 8, dt);
  if (t >= 1) { a.surf = b.surf; a.link = null; }
  if (Math.hypot(a.vel.x, a.vel.z) > loosen) { a.link = null; a.airborne = true; } // knocked off the bridge
  const dr = Math.exp(-5.5 * dt); a.vel.x *= dr; a.vel.z *= dr;   // a deck grips like the ground does: light shoves fade instead of adding up to a fall
}

const _n = new THREE.Vector3(), _st = { x: 0, z: 0 };
/**
 * An agent on its feet, for one step over the surface it stands on: it walks (wx, wz: the heading it wants, `pace`: how fast), and what it was shoved with carries it
 * on — into water, off cliffs, off islands: walking is kept to walkable ground, a shove is not. Nobody is at full pace at once, nor stops at once (a.goX, a.goZ: how it is going, kept here): how soon
 * is for the ground to say, by how well it holds (Ground.gripOf: ice is slick). A slope
 * pulls at whatever is sliding, and `stiff` (frozen: it cannot brace) slides freely. It may end the step in the air (a.airborne), over a drop or thrown upward.
 * ground, nav: the engine's Ground and NavField → out.x, out.z: the pace it walked at
 */
export function stride(a, ground, nav, dt, wx, wz, pace, stiff, out) {
  const P = a.pos, s = a.surf, sf = ground.gripOf(s, P.x, P.y, P.z), fr = (stiff ? 0.5 : 5.5) * sf; ground.normalOf(s, P.x, P.z, _n);   // (ice is slick: the ground says so, to a creature as to a block)
  const kv = Math.hypot(a.vel.x, a.vel.z); if (stiff || sf < 0.6 || kv > 1.2) { const sl = stiff || sf < 0.6 ? 1 : 0.25; let px = _n.x, pz = _n.z;
    const back = px * wx + pz * wz; if (back < 0) { const k = back / (wx * wx + wz * wz); px -= wx * k; pz -= wz * k; }   // a slope carries a walker aside or along, never back against its own steps: on ice that pull can equal a chilled walker's pace and hold it for good
    a.vel.x += px * GRAVITY * 0.8 * sl * dt; a.vel.z += pz * GRAVITY * 0.8 * sl * dt; }
  const dr = Math.exp(-fr * dt); a.vel.x *= dr; a.vel.z *= dr;
  const grip = 1.4 + 9.6 * Math.min(1, sf * sf), mvx = (a.goX = damp(a.goX ?? 0, wx * pace, grip, dt)), mvz = (a.goZ = damp(a.goZ ?? 0, wz * pace, grip, dt));
  // walking is constrained to walkable cells (slide along obstacles); whoever was thrown onto a bad one may step off it
  walkStep(nav, s, P, P.x + mvx * dt, P.z + mvz * dt, _st); let nx = _st.x, nz = _st.z;
  // knockback is not: it can shove them into water, off cliffs, off islands
  nx += a.vel.x * dt; nz += a.vel.z * dt;
  const hNew = ground.heightOf(s, nx, nz), gx = nx - P.x, gz = nz - P.z, gl = Math.hypot(gx, gz), off = hNew - P.y; let edge = hNew < -1e8 || off < -LEDGE, wall = off > LEDGE;
  if (!edge && !wall && gl > 1e-5 && Math.abs(off) > 0.08) { ground.normalOf(s, nx, nz, _n); if (_n.y < SHEER) { const there = ground.heightOf(s, nx + (gx / gl) * REACH, nz + (gz / gl) * REACH) - P.y; edge = off < 0 && there < -LEDGE; wall = off > 0 && there > LEDGE; } }
  if (edge) { P.x = nx; P.z = nz; a.airborne = true; a.vel.y = Math.max(a.vel.y, 0.5); a.vel.x += mvx * 0.3; a.vel.z += mvz * 0.3; }
  else if (wall) { a.vel.x *= -0.3; a.vel.z *= -0.3; a.goX = a.goZ = 0; }   // slammed into it
  else { P.x = nx; P.z = nz; P.y = damp(P.y, hNew, 22, dt); if (Math.abs(P.y - hNew) > 0.6) P.y = hNew; }
  if (a.vel.y > 2.5) a.airborne = true; else a.vel.y = 0;
  out.x = mvx; out.z = mvz; return out;
}

const _nrm = [0, 0, 0], _bv = [0, 0, 0];
/**
 * What an agent runs into, for one step: every rigid body it overlaps (measured at height cy, by its radius) pushes it out sideways — or, if the agent is heavy
 * (mass ≥ 4) and the body loose, is shouldered aside by it (o.shove) — and a loose body that closes on it faster than o.hard strikes it: o.struck(body, closing speed,
 * nrm: the unit normal from the body to the agent, d: how far its surface is). o.skip(body): bodies that are not in its way. physics, nav: the engine's
 */
export function contacts(a, physics, nav, dt, cy, o) {
  const P = a.pos, r = a.radius, B = physics.bodies, hard = o.hard ?? 2.2;
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; if (b.sensor || o.skip(b)) continue; const rr = r + b.radius, dx = P.x - b.pos.x, dy = cy - b.pos.y, dz = P.z - b.pos.z; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
    const d = physics.pointDist(b, P.x, cy, P.z, _nrm); if (d > r) continue;
    const pen = r - d; let nx = _nrm[0], nz = _nrm[2]; const nl = Math.hypot(nx, nz);
    if (b.invMass > 0 && !b.sleeping) {
      b.velAt(P.x - _nrm[0] * d, cy - _nrm[1] * d, P.z - _nrm[2] * d, _bv);
      const rvx = _bv[0] - a.vel.x, rvy = _bv[1] - a.vel.y, rvz = _bv[2] - a.vel.z, closing = rvx * _nrm[0] + rvy * _nrm[1] + rvz * _nrm[2];
      if (closing > hard) o.struck(b, closing, _nrm, d);
    }
    if (nl > 0.05 && _nrm[1] < 0.75) { nx /= nl; nz /= nl; const heavy = a.mass >= 4 && b.invMass > 0;
      if (heavy) { o.shove(b, -nx * 40 * dt, 0, -nz * 40 * dt); P.x += nx * pen * 0.3; P.z += nz * pen * 0.3; }
      else { const tx = P.x + nx * pen, tz = P.z + nz * pen; if (a.fly || nav.walkable(a.surf, tx, tz) || !nav.walkable(a.surf, P.x, P.z)) { P.x = tx; P.z = tz; } }   // (whoever has got into something gets out of it, wherever that takes it)
    }
  }
}
/**
 * An agent that is in the air, or keeps to it, comes up against what stands (bodies that do not move): it does not go through. It is stopped, and comes down along it; what it struck is told as in
 * `contacts` (o.struck: closing: how fast it ran into it). cy: the height of its middle
 */
export function bump(a, physics, cy, o) {
  const P = a.pos, V = a.vel, r = a.radius * 0.8, B = physics.bodies, hard = o.hard ?? 2.2;
  for (let i = 0; i < B.length; i++) {
    const b = B[i]; if (b.invMass > 0 || b.sensor || o.skip(b)) continue; const rr = r + b.radius, dx = P.x - b.pos.x, dy = cy - b.pos.y, dz = P.z - b.pos.z; if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
    const d = physics.pointDist(b, P.x, cy, P.z, _nrm); if (d > r) continue; let nx = _nrm[0], nz = _nrm[2], nl = Math.hypot(nx, nz), pen = r - d;
    if (nl < 0.3) { if (d > 0) continue; nx = dx; nz = dz; nl = Math.hypot(nx, nz) || 1; pen = Math.min(pen, 0.12); }   // (over it, or under it: that is not in its way — but right inside it, it makes for the nearest way out)
    nx /= nl; nz /= nl; P.x += nx * pen; P.z += nz * pen; const into = -(V.x * nx + V.z * nz); if (into > 0) { V.x += nx * into * 1.15; V.z += nz * into * 1.15; if (into > hard) o.struck(b, into, _nrm, d); }
  }
}
