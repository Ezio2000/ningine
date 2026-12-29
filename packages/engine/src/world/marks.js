// ningine/world/marks — what has happened to the ground shows on it: a small map laid over the stage that says, point by point, how wet it is, how much ice lies there, how burnt it is and
// how overgrown. The ground and the grass on it read it (render: uMarks), so a puddle has a shore, a fire leaves black earth without a blade on it, and frost creeps in along its own
// edge. It knows no element and no rule: whoever does says each frame what lies where (`lay`), and the map follows — quickly when something comes, slowly when it goes.
import * as THREE from 'three';

const UP = [7, 5, 5, 3], DOWN = [1.6, 1.4, 0.05, 0.8];   // how fast each comes and goes, 1/s: wet, ice, burnt, green
export class GroundMarks {
  /** a map over the rect x0, z0, w, d (metres), a texel every `res` */
  constructor(atm, { x0, z0, w, d, res = 0.2, noise = null }) {
    const nx = (this.nx = Math.round(w / res)), nz = (this.nz = Math.round(d / res)), n = nx * nz * 4; Object.assign(this, { atm, x0, z0, w, d, res }); this.now = new Float32Array(n); this.goal = new Float32Array(n); this.bytes = new Uint8Array(n); this.busy = false;
    this.edge = new Float32Array(nx * nz); if (noise) for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) this.edge[k] = noise.n2(i * res * 0.9, j * res * 0.9) * 0.16 + noise.n2(i * res * 2.7 + 9, j * res * 2.7) * 0.07;
    const t = (this.tex = new THREE.DataTexture(this.bytes, nx, nz, THREE.RGBAFormat, THREE.UnsignedByteType)); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; atm.uniforms.uMarks.value = t; atm.uniforms.uMarksAt.value.set(x0, z0, 1 / w, 1 / d);
  }
  /** something lies on the ground round (x, z), r wide: how wet, icy, burnt, green it is there, each 0..1 */
  lay(x, z, r, wet, ice, burnt, green) {
    const { nx, nz, res, goal, edge } = this, R = r * 1.25, i0 = Math.max(0, Math.floor((x - R - this.x0) / res)), i1 = Math.min(nx - 1, Math.ceil((x + R - this.x0) / res)), j0 = Math.max(0, Math.floor((z - R - this.z0) / res)), j1 = Math.min(nz - 1, Math.ceil((z + R - this.z0) / res)), v = [wet, ice, burnt, green]; this.busy = true;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = this.x0 + (i + 0.5) * res - x, dz = this.z0 + (j + 0.5) * res - z, q = Math.sqrt(dx * dx + dz * dz) / r + edge[j * nx + i] * 1.6; if (q >= 1.12) continue; const f = q < 0.7 ? 1 : 1 - (q - 0.7) / 0.42, k = (j * nx + i) * 4; for (let c = 0; c < 4; c++) { const a = v[c] * f; if (a > goal[k + c]) goal[k + c] = a; } }
  }
  /** once a frame, after everything has been laid */
  update(dt) {
    if (!this.busy && !this.fading) return; const { now, goal, bytes } = this, up = UP.map((v) => 1 - Math.exp(-v * dt)), down = DOWN.map((v) => 1 - Math.exp(-v * dt)); let any = false;
    for (let k = 0; k < now.length; k += 4) for (let c = 0; c < 4; c++) { const i = k + c, g = goal[i], a = now[i]; if (a === 0 && g === 0) continue; let b = a + (g - a) * (g > a ? up[c] : down[c]); if (b < 0.004 && g === 0) b = 0; else any = true; now[i] = b; bytes[i] = b * 255; goal[i] = 0; }
    this.fading = any; this.busy = false; this.tex.needsUpdate = true;
  }
  clear() { this.now.fill(0); this.goal.fill(0); this.bytes.fill(0); this.tex.needsUpdate = true; this.fading = this.busy = false; }
  dispose() { this.tex.dispose(); if (this.atm.uniforms.uMarks.value === this.tex) { this.atm.uniforms.uMarks.value = null; this.atm.uniforms.uMarksAt.value.set(0, 0, 0, 0); } }
}
