// ningine/world/camera — 2.5D top-down rig: damped pan / zoom / yaw, bounds, shake, cinematic moves
import * as THREE from 'three';
import { clamp, damp, dampAngle, Ease } from '../core/math.js';

export class TopDownRig {
  constructor(camera, { pitch = 52, yaw = 0, dist = 60, fov = 30, minDist = 30, maxDist = 90 } = {}) {
    this.camera = camera; camera.fov = fov; camera.updateProjectionMatrix();
    this.target = new THREE.Vector3(); this.goal = new THREE.Vector3();
    this.pitch = this.goalPitch = (pitch * Math.PI) / 180; this.yaw = this.goalYaw = (yaw * Math.PI) / 180; this.dist = this.goalDist = dist;
    this.minDist = minDist; this.maxDist = maxDist; this.bounds = null; // {x0,x1,z0,z1}
    this.shakeAmt = 0; this._shakeT = 0; this.stiff = 9; this.heightFn = null; this._v = new THREE.Vector3(); this.locked = false;
  }
  pan(dxWorld, dzWorld) { this.goal.x += dxWorld; this.goal.z += dzWorld; this._clamp(); }
  /** pan by screen pixels (dragging the world under the finger) */
  panScreen(dx, dy, viewH) {
    const wpp = (2 * this.dist * Math.tan((this.camera.fov * Math.PI) / 360)) / viewH, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), k = 1 / Math.max(0.35, Math.sin(this.pitch));
    const rx = -dx * wpp, rz = -dy * wpp * k;
    this.pan(rx * cy + rz * sy, -rx * sy + rz * cy);
  }
  /** orbit around the target by `da` radians (positive turns the world clockwise on screen) */
  rotate(da) { this.goalYaw += da; }
  zoom(f) { this.goalDist = clamp(this.goalDist * f, this.minDist, this.maxDist); }
  _clamp() { const b = this.bounds; if (b) { this.goal.x = clamp(this.goal.x, b.x0, b.x1); this.goal.z = clamp(this.goal.z, b.z0, b.z1); } }
  shake(a) { this.shakeAmt = Math.min(1.6, Math.max(this.shakeAmt, a)); }
  /** where the view is and where it is heading, as plain numbers; given such a pose, take it up at once */
  pose(p) {
    const K = ['pitch', 'goalPitch', 'yaw', 'goalYaw', 'dist', 'goalDist', 'minDist', 'maxDist']; if (!p) { const o = { target: this.target.toArray(), goal: this.goal.toArray() }; for (const k of K) o[k] = this[k]; return o; }
    for (const k of K) this[k] = p[k]; this.target.fromArray(p.target); this.goal.fromArray(p.goal); this.apply(0); return p;
  }
  snap() { this.target.copy(this.goal); this.pitch = this.goalPitch; this.yaw = this.goalYaw; this.dist = this.goalDist; this.apply(0); }
  update(dt) {
    const k = this.stiff;
    if (this.heightFn) { const h = this.heightFn(this.goal.x, this.goal.z); if (h > -1e8) this.goal.y = damp(this.goal.y, h, 3, dt); }
    this.target.x = damp(this.target.x, this.goal.x, k, dt); this.target.y = damp(this.target.y, this.goal.y, k * 0.5, dt); this.target.z = damp(this.target.z, this.goal.z, k, dt);
    this.pitch = damp(this.pitch, this.goalPitch, k * 0.6, dt); this.yaw = dampAngle(this.yaw, this.goalYaw, k * 0.6, dt); this.dist = damp(this.dist, this.goalDist, k * 0.7, dt);
    this.shakeAmt = damp(this.shakeAmt, 0, 6, dt); this._shakeT += dt;
    this.apply(dt);
  }
  apply() {
    const c = this.camera, cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), t = this._shakeT * 37, s = this.shakeAmt;
    c.position.set(this.target.x + Math.sin(this.yaw) * cp * this.dist, this.target.y + sp * this.dist, this.target.z + Math.cos(this.yaw) * cp * this.dist);
    this._v.copy(this.target); this._v.x += Math.sin(t * 1.3) * s * 0.35; this._v.y += Math.sin(t * 1.7 + 1) * s * 0.35; this._v.z += Math.cos(t * 1.1) * s * 0.2;
    c.lookAt(this._v); c.updateMatrixWorld();
  }
  /** eased cinematic move; props: {x,z,dist,pitch(deg),yaw(deg)} */
  fly(tweens, props, dur, ease = Ease.cubicInOut, onDone) {
    const from = { x: this.goal.x, z: this.goal.z, dist: this.goalDist, pitch: this.goalPitch, yaw: this.goalYaw };
    const to = { x: props.x ?? from.x, z: props.z ?? from.z, dist: props.dist ?? from.dist, pitch: props.pitch !== undefined ? (props.pitch * Math.PI) / 180 : from.pitch, yaw: props.yaw !== undefined ? (props.yaw * Math.PI) / 180 : from.yaw };
    return tweens.run(dur, (e) => { this.goal.x = from.x + (to.x - from.x) * e; this.goal.z = from.z + (to.z - from.z) * e; this.goalDist = from.dist + (to.dist - from.dist) * e; this.goalPitch = from.pitch + (to.pitch - from.pitch) * e; this.goalYaw = from.yaw + (to.yaw - from.yaw) * e; }, { ease, onDone });
  }
}
