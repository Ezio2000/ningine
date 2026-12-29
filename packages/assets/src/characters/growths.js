// @ningine/assets/characters/growths — what an element grows where it has taken hold: flames, fins of water, crystal, plumes, plates of rock, a shoot with a flower on it. It grows on a creature whose
// nature has turned, on the places its model names for that, and it grows on the ground. All of one element is a single instanced mesh, set out anew each frame, so a burning field and a herd
// of beasts on fire cost one draw between them (and one for the ink).
import * as N from 'ningine';
import { loadProps, propMaterial, propModel } from '../props.js';
const { THREE } = N, ELS = ['fire', 'water', 'volt', 'ice', 'wind', 'stone', 'flora'], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export class Growths {
  static load() { return loadProps(ELS.map((e) => 'growth_' + e)); }
  /** cap: how many of one element there may be at once; level: () → which density they draw at */
  constructor(atm, scene, { cap = 220, level = () => 1 } = {}) {
    this.cap = cap; this.of = {}; for (const el of ELS) { const name = 'growth_' + el, mesh = new THREE.InstancedMesh(propModel(name).geo, propMaterial(atm, name), cap); mesh.frustumCulled = false; mesh.castShadow = false; mesh.count = 0; mesh.name = name; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); N.addOutline(mesh); N.useLod(mesh, level, 2); scene.add(mesh); this.of[el] = mesh; }
  }
  /** a frame begins: nothing grows anywhere until it is said again */
  begin() { for (const el in this.of) this.of[el].count = 0; }
  _put(el, m) { const M = this.of[el]; if (!M || M.count >= this.cap) return; M.setMatrixAt(M.count++, m); }
  /** a tuft of it stands at (x, y, z), `size` times as large as it was modelled, turned by yaw; tall: how much higher than that */
  at(el, x, y, z, size, yaw = 0, tall = 1) { this._put(el, _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UP, yaw), _s.set(size, size * tall, size))); }
  /** it grows on a creature (its bones as they are this frame), k: how far grown, 0…1 */
  on(c, el, k = 1) { if (k < 0.02) return; let i = 0; for (const a of c.anchors) { _m.multiplyMatrices(a.bone.matrixWorld, a.m).multiply(_turn.makeRotationY(i++ * 2.4)).scale(_s.setScalar(k)); this._put(el, _m); } }
  end() { for (const el in this.of) { const M = this.of[el]; if (M.outline) M.outline.count = M.count; M.visible = M.count > 0; if (M.count) M.instanceMatrix.needsUpdate = true; } }
  dispose() { for (const el in this.of) { this.of[el].removeFromParent(); this.of[el].dispose(); } }
}
const _turn = new THREE.Matrix4();
