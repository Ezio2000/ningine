// Damage rules shared by anything that shoots or gets shot: the high-ground rule, elemental shields, and area damage.

/** high ground: every metre a shooter stands above its target adds reach and damage; shooting uphill costs both */
export const heightReach = (dh) => Math.max(-3, Math.min(5, dh * (dh > 0 ? 0.6 : 0.5)));
export const heightDamage = (dh) => Math.max(0.8, Math.min(1.3, 1 + dh * (dh > 0 ? 0.05 : 0.04)));

/** how well each element wears down a shield of a given element (anything missing: 0.3) */
export const SHIELD_EFF = { fire: { water: 2, ice: 1, volt: 1, stone: 0.5, wind: 0.5, flora: 0.25, fire: 0 }, water: { flora: 2, ice: 1.5, volt: 1.5, fire: 1, stone: 0.5, wind: 0.5, water: 0 }, volt: { ice: 2, fire: 1.5, flora: 1, stone: 0.5, wind: 0.5, water: 0.5, volt: 0 }, ice: { fire: 2, volt: 1.5, stone: 1, wind: 0.5, water: 0.25, flora: 0.25, ice: 0 }, flora: { fire: 2, volt: 1, ice: 1, stone: 0.5, wind: 0.5, water: 0.25, flora: 0 }, stone: { stone: 1.5, fire: 0.5, water: 0.5, volt: 0.5, ice: 0.5, wind: 0.25, flora: 0.5 } };
/** how much a blow takes off a shield of `shieldEl`: an element by the table and its gauge, a kinetic blow by its weight (brittle shields break easier) */
export const shieldWear = (shieldEl, el, amount, kinetic, gauge) => (kinetic ? (shieldEl === 'ice' || shieldEl === 'stone' ? 1.6 : 0.5) * Math.min(2, amount / 40) : (SHIELD_EFF[shieldEl]?.[el] ?? 0.3) * (gauge ?? 1));

/**
 * Elemental damage to every target in a radius. A target is {dead, pos, radius, height, damage(amount, el, opts)}.
 * o: {gauge, src, source, flat} — flat keeps the blast to one storey instead of a sphere. (gauge, src and source are handed on to each target as they are.)
 */
export function areaDamage(targets, x, y, z, r, el, dmg, o = {}) {
  const E = targets;
  for (let i = 0; i < E.length; i++) { const e = E[i]; if (e.dead) continue; const dx = e.pos.x - x, dz = e.pos.z - z, rr = r + e.radius; if (dx * dx + dz * dz > rr * rr) continue; const dy = e.pos.y + e.height * 0.5 - y; if (Math.abs(dy) > (o.flat ? 3.6 : r + 2.2)) continue; e.damage(dmg, el, { gauge: o.gauge ?? 1, src: o.src, source: o.source, dx, dz }); }
}
