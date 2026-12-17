// Stage — 霁野's worlds: the engine's Stage, with ground textures and dressing (trees, rocks, crystals, flowers) from the asset library.
import * as N from 'ningine';
import { groundTex, dressing } from '@ningine/assets';

export const levelCtx = N.levelCtx;
export class Stage extends N.Stage {
  constructor(game, def) { super(game, def, { groundTexture: groundTex }); }
  /** the battle this stage belongs to (levels reach their game through it) */
  get game() { return this.host; }
}
Object.assign(Stage.prototype, dressing);
