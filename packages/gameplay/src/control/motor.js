// Motor helpers for agents that walk a surface and can be thrown about: knockback, keeping apart, sliding along what cannot be walked.
// An agent is {pos, vel, mass, radius, airborne, link, dead?, fly?}.

/** gravity on agents in flight (the same pull the rigid bodies feel) */
export const GRAVITY = 24;

/** shove an agent: heavier ones move less; enough lift takes it off its feet (and off any bridge it was crossing) */
export function knock(agent, vx, vy, vz) { const k = 1 / Math.max(0.6, Math.sqrt(agent.mass)); agent.vel.x += vx * k; agent.vel.z += vz * k; if (vy > 0) { agent.vel.y = Math.max(agent.vel.y, vy * k); if (vy * k > 2.5) { agent.airborne = true; agent.link = null; } } }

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
