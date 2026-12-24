// Portraits — real in-game models (cores, pieces, creatures) as small canvases for cards, previews and the codex. (The picture-taking is the engine's: N.Snapshots)
import * as N from 'ningine';
import * as M from '@ningine/assets';
const { makeCreature, creatureLod, EL } = M;
import { ETYPES } from './enemies.js';
import { pieceDef, pieceLook } from './pieces.js';
const { THREE } = N;

export class Thumbs {
  constructor(app) { this.app = app; this.cache = new Map(); this.shots = new N.Snapshots(app.eng.renderer, app.atm); }
  _snap(obj, size, dir, pad, lift) { return this.shots.take(obj, size, dir, pad, lift); }
  /** a fresh canvas each call (DOM nodes can't be shared), drawn from one cached render */
  _get(key, make, size, dir, pad) { let src = this.cache.get(key); if (!src) { const lod = creatureLod.level; creatureLod.level = 0; try { src = this._snap(make(), size, dir, pad); creatureLod.level = lod; } catch (e) { creatureLod.level = lod; src = N.makeCanvas(size); } this.cache.set(key, src); } const c = N.makeCanvas(src.width); c.getContext('2d').drawImage(src, 0, 0); return c; }
  piece(kind, size = 192) {
    const g = { atm: this.app.atm }, D = pieceDef(kind);
    return this._get('p' + kind + size, () => { const o = new THREE.Group(), m = pieceLook(g, D, { id: 0 }).mesh; if (D.plant) { m.scale.setScalar(D.plant === 'thorn' ? 1.9 : 1.75); m.position.y = D.plant === 'thorn' ? 0.55 : 0.1; } else if (D.kind === 'plank') m.rotation.y = 0.5; o.add(m); return o; }, size, D.kind === 'plank' ? [0.2, 0.75, 1] : [0.5, 0.42, 1], D.turret ? 1.02 : D.radius ? 1.5 : D.kind === 'block' ? 1.4 : 1.2);
  }
  enemy(kind, size = 192, el = null) {
    const T = ETYPES[kind];
    return this._get('e' + kind + (el || '') + size, () => { const c = makeCreature(this.app.atm, T.rig, { scale: 1, tint: el ? EL[el].color : undefined, tintAmt: 0.5, glow: el ? EL[el].hi : undefined }); c.mat.uniforms.uDissolve.value = 0; c.anim.time = 1.3; c.anim.update(0.3, { speed: 0 }); c.group.rotation.y = 0.5; return c.group; }, size, kind === 'ray' ? [0.3, 0.8, 1] : [0.4, 0.26, 1], 1.1);
  }
}
