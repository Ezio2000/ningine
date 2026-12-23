// ningine/render/gizmos — the in-world interface, drawn in ink: dotted rounds on the ground, a reach laid over the terrain, rows of pips, small dials.
// All of it is one-frame sprites (Particles.sprite) — marks, not light — that keep their size on screen as the camera pulls back.
import { clamp, TAU } from '../core/math.js';
import { SPR } from './particles.js';

export class Gizmos {
  /**
   * o: {marks: the Particles pool the lines are drawn in, pins: the pool drawn over every effect (pips), rig: the camera rig (its `dist` scales the marks),
   * heightAt(x, z): the standable height there (−1e9: none), ink: the outline colour [r, g, b], off: the colour of an unlit pip}
   */
  constructor(o) { this.marks = o.marks; this.pins = o.pins || o.marks; this.rig = o.rig; this.heightAt = o.heightAt || (() => -1e9); this.ink = o.ink || [0.08, 0.06, 0.2]; this.off = o.off || [0.28, 0.26, 0.4]; this.right = { x: 1, z: 0 }; }
  /** how much bigger a mark is drawn for the camera's distance: 1 up close, at most `max` */
  scale(per = 40, max = 2.2) { return clamp(this.rig.dist / per, 1, max); }
  /** call once a frame with the camera, so that rows of pips run across the screen */
  face(camera) { const e = camera.matrixWorld.elements; this.right.x = e[0]; this.right.z = e[2]; return this.right; }
  /** a dotted round mark at one height: where something stands, what is chosen, what an orb will reach */
  hoop(x, y, z, r, col, a = 1, spin = 0, n = 0) { const ps = this.marks, K2 = this.scale(40, 2.2); n = n || Math.max(8, Math.round(r * 7)); for (let i = 0; i < n; i++) { const an = (i / n) * TAU + spin, px = x + Math.cos(an) * r, pz = z + Math.sin(an) * r; ps.sprite('alpha', px, y, pz, 0.2 * K2, SPR.dot, this.ink, 0.5 * a, 0, 1); ps.sprite('alpha', px, y + 0.01, pz, 0.12 * K2, SPR.dot, col, a, 0, 1); } }
  /** a circle of marks laid on the terrain, so that it reads on slopes and beside cliffs */
  ring(x, z, r, col, a, t = 0) { const ps = this.marks, n = Math.round(r * 5.5), K = this.scale(40, 2.4); for (let i = 0; i < n; i++) { const ang = (i / n) * TAU + t, px = x + Math.cos(ang) * r, pz = z + Math.sin(ang) * r, h = this.heightAt(px, pz); if (h < -1e8) continue; ps.sprite('alpha', px, h + 0.5, pz, 0.36 * K, SPR.dot, this.ink, 0.5 * a); ps.sprite('alpha', px, h + 0.5, pz, 0.24 * K, SPR.dot, col, a); } }
  /**
   * A reach of r0 round a point at height y, drawn on the terrain. bulge(dy) → how much further (or less far) it reaches to ground dy below (above) it: the ring
   * bulges downhill and pinches uphill by that. strong: the one in hand; else one of many
   */
  reach(x, y, z, r0, col, t, strong = true, bulge = null) {
    const ps = this.marks, n = Math.round(r0 * (strong ? 5 : 3)), K = this.scale(34, 2.8);
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * (strong ? 0.22 : 0.1), ca = Math.cos(a), sa = Math.sin(a); let r = r0; if (bulge) for (let k = 0; k < 2; k++) { const h = this.heightAt(x + ca * r, z + sa * r); r = r0 + (h > -1e8 ? bulge(y - h) : 0); } const px = x + ca * r, pz = z + sa * r, h = this.heightAt(px, pz), py = (h > -1e8 ? h : y) + 0.6;
      if (strong) { ps.sprite('alpha', px, py, pz, 0.5 * K, SPR.dot, this.ink, 0.55); ps.sprite('alpha', px, py, pz, 0.32 * K, SPR.dot, col, 1); } else { ps.sprite('alpha', px, py, pz, 0.34 * K, SPR.dot, this.ink, 0.4); ps.sprite('alpha', px, py, pz, 0.22 * K, SPR.dot, col, 0.95); } }
  }
  /** a row of n pips over a point, the first k·n of them lit (K: the scale to draw them at; a: how solid) */
  pips(x, y, z, n, k, col, K = 1, a = 1, ceil = false) { const w = 0.24 * K, R = this.right, full = ceil ? Math.ceil(k * n - 1e-6) : Math.floor(k * n + 1e-6); for (let i = 0; i < n; i++) { const off = (i - (n - 1) / 2) * w; this.pins.sprite('alpha', x + R.x * off, y, z + R.z * off, 0.27 * K, SPR.dot, this.ink, 0.7 * a); this.pins.sprite('alpha', x + R.x * off, y, z + R.z * off, 0.19 * K, SPR.dot, i < full ? col : this.off, a); } }
  /** a small round of eight dots, the first k of them lit: how far something is along */
  dial(x, y, z, r, k, col, off = [0.2, 0.14, 0.3], size = 0.14) { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU - Math.PI / 2; this.marks.sprite('alpha', x + Math.cos(a) * r, y - Math.sin(a) * r, z, size, SPR.dot, i / 8 < k ? col : off, 0.85); } }
}
