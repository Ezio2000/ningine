// Damage rules shared by anything that shoots or gets shot: the high-ground rule and area damage.
// (There is no table for shields: a shield is a coat of an element — a Vessel like anything else — and what wears it is elements/reactions.js.)

/** high ground: every metre a shooter stands above its target adds reach and damage; shooting uphill costs both */
export const heightReach = (dh) => Math.max(-3, Math.min(5, dh * (dh > 0 ? 0.6 : 0.5)));
export const heightDamage = (dh) => Math.max(0.8, Math.min(1.3, 1 + dh * (dh > 0 ? 0.05 : 0.04)));

/**
 * Elemental damage to every target in a radius. A target is {dead, pos, radius, height, damage(amount, el, opts)}.
 * o: {gauge, src, source, silent, flat} — flat keeps the blast to one storey instead of a sphere. (The rest is handed on to each target as it is.)
 */
export function areaDamage(targets, x, y, z, r, el, dmg, o = {}) {
  const E = targets;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead) continue; const dx = e.pos.x - x, dz = e.pos.z - z, rr = r + e.radius; if (dx * dx + dz * dz > rr * rr) continue; const dy = e.pos.y + e.height * 0.5 - y; if (Math.abs(dy) > (o.flat ? 3.6 : r + 2.2)) continue; e.damage(dmg, el, { gauge: o.gauge ?? 1, src: o.src, source: o.source, silent: o.silent, dx, dz }); }
}
