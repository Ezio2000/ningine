// Fixtures — what a level sets down: kegs and braziers, boughs, currents, singing crystals, pools of the mire, prisms. The class is the framework's (evolve/fixture.js):
// matter, a vessel in the exchange, with no word of its own for what an element does to it. What each is made of is a material (evolution.js: SCENERY); what each
// does with what it holds, and how it looks, is said in levels/region.js and levels/mech.js. Here it only learns which battle it stands in.
import { profile } from 'ningine';
import { Fixture as Matter } from '@ningine/gameplay';

export class Fixture extends Matter {
  constructor(game, o) {
    super(game, o); this.game = game; if (!o.mesh) return; const f = this; game.stage.foot(o.x, o.z, Math.max(0.6, (o.reach || 0.8) * 0.85));
    game.stage.posts.push({ x: o.x, z: o.z, y: this.y, wide: profile(o.mesh), get gone() { return f.gone; } });   // (creatures are shown walking round it, as wide as it looks)
  }
}
