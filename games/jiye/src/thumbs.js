// Portraits — real in-game models (cores, pieces, creatures) as small canvases for cards, previews and the codex. (The picture-taking is the engine's: N.Snapshots)
import * as N from 'ningine';
import * as M from '@ningine/assets';
const { makeCreature, creatureLod, creatureSteps, EL } = M;
import { ETYPES } from './enemies.js';
import { pieceDef, pieceLook } from './pieces.js';
const { THREE } = N;
/** every portrait is taken once, this big, and drawn as large as it is asked for */
const SIZE = 192, print = (c, src) => { const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); };

export class Thumbs {
  constructor(app) { this.app = app; this.cache = new Map(); this.wait = new Map(); this.shots = new N.Snapshots(app.eng.renderer, app.atm); }
  /**
   * A fresh canvas each call (DOM nodes can't be shared), drawn from the one portrait under `key`: at once if it has been taken, else between frames, as soon as its turn comes. So a page full
   * of them opens at once and fills in. make() → what stands for it; ready: a generator of whatever has to be made first
   */
  _get(key, make, size, dir, pad, ready = null) {
    const c = N.makeCanvas(size), src = this.cache.get(key); if (src) { print(c, src); return c; }
    const w = this.wait.get(key); if (w) { w.push(c); return c; } this.wait.set(key, [c]); const self = this;
    this.app.eng.jobs.add(function* () {
      if (ready) yield* ready; const lod = creatureLod.level; creatureLod.level = 0; let shot; try { shot = self.shots.develop(make(), SIZE, dir, pad); } catch (e) { shot = Promise.reject(e); } creatureLod.level = lod;
      shot.catch(() => N.makeCanvas(SIZE)).then((src) => { self.cache.set(key, src); for (const c of self.wait.get(key)) { print(c, src); if (c.isConnected) c.animate([{ opacity: 0 }, { opacity: 1 }], 180); } self.wait.delete(key); });
    }, null, true); return c;
  }
  piece(kind, size = 192) {
    const g = { atm: this.app.atm }, D = pieceDef(kind);
    return this._get('p' + kind, () => { const o = new THREE.Group(), m = pieceLook(g, D, { id: 0 }).mesh; if (D.plant) { m.scale.setScalar(D.plant === 'thorn' ? 1.9 : 1.75); m.position.y = D.plant === 'thorn' ? 0.55 : 0.1; } else if (D.kind === 'plank') m.rotation.y = 0.5; o.add(m); return o; }, size, D.kind === 'plank' ? [0.2, 0.75, 1] : [0.5, 0.42, 1], D.turret ? 1.02 : D.radius ? 1.5 : D.kind === 'block' ? 1.4 : 1.2);
  }
  enemy(kind, size = 192, el = null) {
    const T = ETYPES[kind];
    return this._get('e' + kind + (el || ''), () => { const c = makeCreature(this.app.atm, T.rig, { scale: 1, tint: el ? EL[el].color : undefined, tintAmt: 0.5, glow: el ? EL[el].hi : undefined }); c.mat.uniforms.uDissolve.value = 0; c.anim.time = 1.3; c.anim.update(0.3, { speed: 0 }); c.group.rotation.y = 0.5; return c.group; }, size, kind === 'ray' ? [0.3, 0.8, 1] : [0.4, 0.26, 1], 1.1, creatureSteps(T.rig));
  }
}
