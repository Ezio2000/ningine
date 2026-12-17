// Target choice — who a shooter at (x, z) should aim at.
import { heightReach } from './damage.js';

/**
 * Of the targets within reach R, the one closest to `goal` ({x, z}: what they are heading for). A target is {dead, spawnT, pos, radius, innate?, shield?, shieldEl?}.
 * y (the shooter's base height): reach follows the high-ground rule. el (what the shooter deals): targets that are made of it, or shielded by it, come last.
 */
export function pickTarget(targets, x, z, R, goal, el, y) {
  let best = null, bs = 1e9; const g = goal;
  for (const e of targets) { if (e.dead || e.spawnT < 0.3) continue; const d = Math.hypot(e.pos.x - x, e.pos.z - z); if (d > R + e.radius + (y === undefined ? 0 : heightReach(y - e.pos.y))) continue; let s = Math.hypot(e.pos.x - g.x, e.pos.z - g.z); if (el && e.innate === el) s += 500; if (el && e.shield > 0 && e.shieldEl === el) s += 300; if (s < bs) { bs = s; best = e; } }
  return best;
}
