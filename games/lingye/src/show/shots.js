// Shots — where the camera is. It looks down on the country from its near side, steeply and through a long lens: whoever is in it is large, and all the ground in the picture is ground somebody can be on. What has to
// be seen is given as points, and it stands exactly as far off as those need, on a wide screen and a tall one alike — but never so far that somebody is no more than a speck: a small screen shows a part of the
// country, and is pushed along it.
import { THREE, clamp, lerp, smoothstep, Ease } from 'ningine';
import { BALANCE } from '../balance.js';
const F = BALANCE.field, RAD = Math.PI / 180, _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3();
/** how each kind of picture is taken, on a wide screen and on a tall one: pitch in degrees; what share of the screen is spoken for, [above, below, at either side]; how near it may stand; how quickly it follows (1/s) */
const SETUPS = {
  camp: { pitch: [48, 52], room: [[0.085, 0.215, 0.0], [0.13, 0.255, 0.0]], near: 10, follow: 6 }, fight: { pitch: [47, 51], room: [[0.10, 0.05, 0.05], [0.14, 0.12, 0.03]], near: 14.5, follow: 1.7 },
  end: { pitch: [40, 46], room: [[0.50, 0.05, 0.14], [0.46, 0.12, 0.05]], near: 14, follow: 2.4 }, close: { pitch: [40, 46], room: [[0.2, 0.18, 0.2], [0.25, 0.25, 0.08]], near: 13, follow: 2.6 }, home: { pitch: [25, 27], room: [[0.40, 0.09, 0.09], [0.38, 0.17, 0.08]], near: 9, follow: 3 },
};
/** how many pixels a metre is at the least, on a screen so many pixels high */
const least = (h) => Math.max(25, h * 0.034);
export class Shots {
  constructor(app) { this.app = app; this.rig = app.rig; this.kind = 'camp'; this.free = 0; this.off = 0; app.atm.uniforms.uLens.value.set(2.6, 5.2); }   // (whoever is thrown right up to the lens is seen through)
  get tall() { return this.app.eng.width < this.app.eng.height; }
  /** the corners of the country, and as high as somebody at its far end reaches */
  get field() { const x = F.w / 2, z = F.d / 2; return this._field || (this._field = [[-x, 0, -z], [x, 0, -z], [-x, 0, z], [x, 0, z], [-x + 1, 2.3, -z + 1], [x - 1, 2.3, -z + 1]].map((p) => new THREE.Vector3(...p))); }
  /** what has to be seen while the herds are set out: as far as anybody stands, and the nests */
  get camp() { const x = F.w / 2 - 0.6, a = F.theirs[0] - 0.8, b = F.nests.z + 1.0; return this._camp || (this._camp = [[-x, 0, a], [x, 0, a], [-x, 0, b], [x, 0, b], [-x, 2.3, a], [x, 2.3, a]].map((p) => new THREE.Vector3(...p))); }
  /** so far off, and no further */
  get most() { return this.app.eng.height / (2 * least(this.app.eng.height) * Math.tan((this.rig.camera.fov * RAD) / 2)); }
  /** where the camera has to stand to have all of these in the picture → {x, z, dist, pitch} */
  frame(points, kind) {
    const S = SETUPS[kind], cam = this.rig.camera, w = this.tall ? 1 : 0, pitch = S.pitch[w] * RAD, cp = Math.cos(pitch), sp = Math.sin(pitch), [top, low, side] = S.room[w], v = Math.tan((cam.fov * RAD) / 2), h = v * cam.aspect, half = 1 - top - low, wide = 1 - side * 2; _f.set(0, -sp, -cp); _r.set(1, 0, 0); _u.crossVectors(_r, _f);
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const p of points) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); } let x = (x0 + x1) / 2, z = (z0 + z1) / 2, dist = 20;
    for (let i = 0; i < 6; i++) {   // (what is near looks larger than what is far: the middle of the picture is found by trying)
      _t.set(x, 0, z); let need = S.near, a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of points) { _p.copy(p).sub(_t); const q = _p.dot(_f); need = Math.max(need, Math.abs(_p.x) / (h * wide) - q, Math.abs(_p.dot(_u)) / (v * half) - q); } dist = Math.min(need, this.most);
      for (const p of points) { _p.copy(p).sub(_t); const q = dist + _p.dot(_f), a = _p.x / (q * h), b = _p.dot(_u) / (q * v); a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); } z -= (((b0 + b1) / 2) * dist * v) / sp * 0.8; x += ((a0 + a1) / 2) * dist * h * 0.8;
    }
    z += ((low - top) * dist * v) / sp; return { x, z, dist, pitch };   // (and then it is moved to where there is room for it)
  }
  /** take a kind of picture of these points from now on (points: a list, or a function that gives one); snap: at once */
  show(kind, points = kind === 'camp' ? this.camp : this.field, snap = false) { if (kind !== this.kind) this.off = 0; this.kind = kind; this.points = points; this.stop(); this.rig.stiff = SETUPS[kind].follow * 2; if (snap) { this.aim(0, true); this.rig.snap(); } }
  /** how far to either side of the middle there is still country to be seen, `dist` metres off */
  span(dist) { const cam = this.rig.camera; return Math.max(0, F.w / 2 - dist * Math.tan((cam.fov * RAD) / 2) * cam.aspect); }
  /** what is to be seen: in a battle whoever is still in it, wherever in the country that is */
  sees() {
    const L = typeof this.points === 'function' ? this.points() : this.points; if (!L || !L.length) return null; const q = this.frame(L, this.kind); if (this.kind === 'camp') { const m = this.span(q.dist); this.off = clamp(this.off, -m, m); q.x += this.off; } if (this.kind !== 'fight') return q;
    const all = this.frame(this.field, 'fight'), m = this.span(q.dist), k = smoothstep(0.72, 1, q.dist / all.dist); q.x = lerp(clamp(q.x, -m, m), clamp(q.x, all.x - m, all.x + m), k); q.z = lerp(q.z, all.z, k); q.dist = Math.min(q.dist, all.dist); return q;
  }
  aim(dt, now = false) { const q = this.sees(); if (!q) return; const R = this.rig, k = now ? 1 : 1 - Math.exp(-SETUPS[this.kind].follow * dt); R.goal.x = lerp(R.goal.x, q.x, k); R.goal.z = lerp(R.goal.z, q.z, k); R.goal.y = lerp(R.goal.y, 0, k); R.goalDist = lerp(R.goalDist, q.dist, k); R.goalPitch = lerp(R.goalPitch, q.pitch, k); R.goalYaw = lerp(R.goalYaw, 0, k); }
  update(dt) { if (!this.app.view) return; if (this.move || this.free > 0) { this.free -= dt; return; } this.aim(dt); }   // (between two lands there is nothing to look at)
  stop() { if (this.move) { this.app.eng.uiTweens.kill(this.move); this.move = null; } }
  /** one comes upon it: from a little lower and further off, to where the country is looked down on from. then(): it is there */
  arrive(then, dur = 1.7) {
    this.kind = 'camp'; this.points = this.camp; this.off = 0; this.stop(); const R = this.rig, b = this.frame(this.camp, 'camp'), a = { x: b.x, z: b.z - 1.5, dist: b.dist * 1.12, pitch: b.pitch - 19 * RAD, yaw: this.tall ? 0.10 : 0.20 };
    const set = (u) => { const e = Ease.cubicInOut(u), d = smoothstep(0, 1, u); R.goal.set(lerp(a.x, b.x, e), 1.6 * (1 - e), lerp(a.z, b.z, e)); R.goalDist = lerp(a.dist, b.dist, e); R.goalPitch = lerp(a.pitch, b.pitch, e); R.goalYaw = lerp(a.yaw, 0, d); R.snap(); }; set(0);
    this.move = this.app.eng.uiTweens.run(dur, set, { ease: (u) => u, delay: 0.25, onDone: () => { this.move = null; if (then) then(); } });
  }
  /** a hand takes hold of the picture: for a while it goes where it is pulled */
  pull(dx, dy) { this.stop(); this.free = 3; this.rig.panScreen(dx, dy, this.app.eng.height); this.rig.goal.x = clamp(this.rig.goal.x, -F.w * 0.5, F.w * 0.5); this.rig.goal.z = clamp(this.rig.goal.z, -F.d * 0.5, F.d * 0.6); }
  /** the country is pushed along: by so many metres (px: pixels) → has it moved? */
  slide(d, px = false) { const m = this.span(this.rig.goalDist); if (!(m > 0)) return false; if (px) d *= -(2 * this.rig.goalDist * Math.tan((this.rig.camera.fov * RAD) / 2)) / this.app.eng.height; const was = this.off; this.off = clamp(this.off + d, -m, m); return this.off !== was; }
  zoom(f) { this.stop(); this.free = 3; this.rig.goalDist = clamp(this.rig.goalDist * f, 11, 70); }
}
