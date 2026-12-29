// Shots — where the camera is. It looks low over the field, as one would stand at its edge, so that the country beyond is in the picture: a wide screen looks from +z (one's own herd to the left), a tall
// one from −x (one's own nearest). What has to be seen is given as points, and it stands exactly as far off as those need: near when two are left fighting, far when it is a crowd.
import { THREE, clamp, lerp, smoothstep, Ease } from 'ningine';
import { BALANCE } from '../balance.js';
const F = BALANCE.field, RAD = Math.PI / 180, _r = new THREE.Vector3(), _u = new THREE.Vector3(), _f = new THREE.Vector3();
/** how each kind of picture is taken: pitch in degrees (wide screen, tall one), how near it may come to anything of what it looks at and how far off it may stand, how quickly it follows (1/s), what share of the screen is spoken for: [above, below, at either side] */
const SETUPS = {
  camp: { pitch: [25, 40], dist: [12, 60], follow: 3, room: [0.18, 0.25, 0.03] }, fight: { pitch: [23, 36], dist: [9.5, 56], follow: 1.5, room: [0.20, 0.12, 0.10] },
  end: { pitch: [17, 24], dist: [9.5, 30], follow: 2.2, room: [0.52, 0.07, 0.16] }, close: { pitch: [15, 22], dist: [8, 18], follow: 2.4, room: [0.2, 0.2, 0.2] }, arrive: { pitch: [7, 11], dist: [8, 34], follow: 3, room: [0.3, 0.1, 0.0] },
};
export class Shots {
  constructor(app) { this.app = app; this.rig = app.rig; this.kind = 'camp'; this.free = 0; this.drift = 0; app.atm.uniforms.uLens.value.set(2.6, 5.2); }   // (whoever is thrown right up to the lens is seen through)
  get tall() { return this.app.eng.width < this.app.eng.height; }
  get yaw() { return this.tall ? -Math.PI / 2 : 0; }
  /** the corners of the field, a little above the ground */
  get field() { const x = F.w / 2, z = F.d / 2; return this._field || (this._field = [[-x, 0, -z], [x, 0, -z], [-x, 0, z], [x, 0, z], [-x, 2, -z], [x, 2, -z]].map((p) => new THREE.Vector3(...p))); }
  /** where the camera has to stand to have all of these in the picture → {x, z, dist, pitch, yaw} */
  frame(points, kind) {
    const S = SETUPS[kind], cam = this.rig.camera, pitch = S.pitch[this.tall ? 1 : 0] * RAD, yaw = this.yaw + this.drift, cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw); _f.set(-sy * cp, -sp, -cy * cp); _r.set(cy, 0, -sy); _u.crossVectors(_r, _f);
    const [top, low, side] = S.room, v = Math.tan((cam.fov * RAD) / 2), h = v * cam.aspect, half = 1 - top - low, wide = 1 - side * 2; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (const p of points) { const a = p.x * cy - p.z * sy, b = p.x * sy + p.z * cy; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    let a = (a0 + a1) / 2, b = (b0 + b1) / 2, dist = 20; const t = _t;
    for (let i = 0; i < 5; i++) {   // (what is near looks larger than what is far: the middle of the picture is found by trying)
      t.set(a * cy + b * sy, 0, -a * sy + b * cy); let need = 0; for (const p of points) { _p.copy(p).sub(t); const z = _p.dot(_f); need = Math.max(need, S.dist[0] - z, Math.abs(_p.dot(_r)) / (h * wide) - z, Math.abs(_p.dot(_u)) / (v * half) - z); } dist = Math.min(need, S.dist[1]);
      let y0 = 1e9, y1 = -1e9, x0 = 1e9, x1 = -1e9; for (const p of points) { _p.copy(p).sub(t); const z = dist + _p.dot(_f), y = _p.dot(_u) / (z * v), x = _p.dot(_r) / (z * h); y0 = Math.min(y0, y); y1 = Math.max(y1, y); x0 = Math.min(x0, x); x1 = Math.max(x1, x); } const off = (y0 + y1) / 2 - (low - top); b -= (off * dist * v) / sp * 0.8; a += ((x0 + x1) / 2) * dist * h * 0.8;
    }
    t.set(a * cy + b * sy, 0, -a * sy + b * cy); return { x: t.x, z: t.z, dist, pitch, yaw };
  }
  /** turn a little to that side from which the least stands before a point: things: [{pos, radius}, …] */
  clear(at, things) {
    let best = 0, least = 1e9; const pitch = SETUPS[this.kind].pitch[this.tall ? 1 : 0] * RAD, far = 12; for (const d of [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05]) { const y = this.yaw + d, ux = Math.sin(y), uz = Math.cos(y); let bad = Math.abs(d) * 0.35 + Math.abs(d - this.drift) * 0.25; for (const o of things) { const dx = o.pos.x - at.x, dz = o.pos.z - at.z, along = dx * ux + dz * uz; if (along < 0.8 || along > far) continue; const off = Math.abs(dx * uz - dz * ux) - o.radius - 0.5, over = along * Math.tan(pitch) - o.pos.y - (o.height || 1); if (off < 0.6 && over < 0.4) bad += 1 + Math.min(1, along / 6); } if (bad < least) { least = bad; best = d; } }
    this.drift = best;
  }
  /** take a kind of picture of these points from now on (points: a list, or a function that gives one); snap: at once */
  show(kind, points = this.field, snap = false) { this.kind = kind; this.points = points; this.drift = 0; this.stop(); this.rig.stiff = SETUPS[kind].follow * 2; if (snap) { this.aim(0, true); this.rig.snap(); } }
  aim(dt, now = false) {
    const pts = typeof this.points === 'function' ? this.points() : this.points; if (!pts || !pts.length) return; const q = this.frame(pts, this.kind), R = this.rig, k = now ? 1 : 1 - Math.exp(-SETUPS[this.kind].follow * dt); R.goal.x = lerp(R.goal.x, q.x, k); R.goal.z = lerp(R.goal.z, q.z, k); R.goal.y = lerp(R.goal.y, 0, k); R.goalDist = lerp(R.goalDist, q.dist, k); R.goalPitch = lerp(R.goalPitch, q.pitch, k); R.goalYaw = lerp(R.goalYaw, q.yaw, k);
  }
  update(dt) { if (!this.app.view) return; if (this.move || this.free > 0) { this.free -= dt; return; } this.aim(dt); }   // (between two lands there is nothing to look at)
  stop() { if (this.move) { this.app.eng.uiTweens.kill(this.move); this.move = null; } }
  /** one comes over the last rise and sees it: from low down, looking out into the country, up to where the field is looked over from. then(): it is there */
  arrive(then, dur = 3.4) {
    this.kind = 'camp'; this.points = this.field; this.stop(); const R = this.rig, b = this.frame(this.field, 'camp'), a = this.frame(this.field, 'arrive'); a.yaw -= this.tall ? 0.10 : 0.16; const y0 = this.tall ? 2.6 : 2.0;
    const set = (u) => { const e = Ease.cubicInOut(u), d = smoothstep(0, 1, u); R.goal.set(lerp(a.x, b.x, e), y0 * (1 - e), lerp(a.z, b.z, e)); R.goalDist = lerp(a.dist, b.dist, e); R.goalPitch = lerp(a.pitch, b.pitch, e); R.goalYaw = lerp(a.yaw, b.yaw, d); R.snap(); }; set(0);
    this.move = this.app.eng.uiTweens.run(dur, set, { ease: (u) => u, delay: 0.5, onDone: () => { this.move = null; if (then) then(); } });
  }
  /** a hand takes hold of the picture: for a while it goes where it is pulled */
  pull(dx, dy) { this.stop(); this.free = 3.5; this.rig.panScreen(dx, dy, this.app.eng.height); const X = F.w * 0.6, Z = F.d * 0.7; this.rig.goal.x = clamp(this.rig.goal.x, -X, X); this.rig.goal.z = clamp(this.rig.goal.z, -Z, Z); }
  zoom(f) { this.stop(); this.free = 3.5; this.rig.goalDist = clamp(this.rig.goalDist * f, 7, 60); }
}
const _t = new THREE.Vector3(), _p = new THREE.Vector3();
