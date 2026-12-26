// Stage — 霁野's worlds: the engine's Stage, with ground textures and dressing (trees, rocks, crystals, flowers) from the asset library.
import * as N from 'ningine';
import { groundTex, dressing, hangIvy } from '@ningine/assets';

export const levelCtx = N.levelCtx;
/** what a battle will set down here once the land is made: the lamp's court, the dead courts they come from, the ley blossoms (and the core one will bear), whatever large thing the level's `init` puts out (its `keep`) → [x, z, how wide] */
const spoken = (def) => [[def.goal.x, def.goal.z, 3.2], ...def.spawns.map((s) => [s.x, s.z, 3]), ...(def.nodes || []).map(([x, z]) => [x, z, 1.5]), ...(def.keep || [])];
export class Stage extends N.Stage {
  constructor(game, def) { super(game, def, { groundTexture: groundTex, keep: spoken(def) }); if (def.theme.ivy) hangIvy(this, def.theme.ivy); }
  /** the battle this stage belongs to (levels reach their game through it) */
  get game() { return this.host; }
}
Object.assign(Stage.prototype, dressing);
