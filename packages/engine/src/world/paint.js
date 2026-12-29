// ningine/world/paint — what has come over the ground since. Two small maps laid over the stage say, for each patch of it, how wet it is, how frosted, how burnt, how overgrown; how hot; and,
// where a liquid lies, how far what it wore has gone (a frozen sheet melted through, a melt gone cold). The ground, the grass that grows on it and the water that lies on it all read the same
// two (render/env: ninPaint), so a burnt patch has no blades standing in it, and ice closes over a river from its banks. Whoever has a say in that writes here; it eases over by itself.
import * as THREE from 'three';

/** what can come over the ground: the names `set` knows */
export const COVER = { wet: 0, rime: 1, char: 2, green: 3, heat: 4, undone: 5, charge: 6 };

export class GroundPaint {
  /** a grid of nx by nz patches, `cell` metres wide, from (x0, z0) */
  constructor(atm, { x0, z0, nx, nz, cell }) {
    this.atm = atm; this.nx = nx; this.nz = nz; const n = nx * nz; this.to = new Float32Array(n * 8); this.now = new Float32Array(n * 8); this.live = []; this.on = new Uint8Array(n);
    this.maps = [0, 1].map(() => { const t = new THREE.DataTexture(new Uint8Array(n * 4), nx, nz, THREE.RGBAFormat, THREE.UnsignedByteType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; });
    const u = atm.uniforms; u.uPaint.value = this.maps[0]; u.uPaint2.value = this.maps[1]; u.uPaintAt.value.set(x0, z0, 1 / (nx * cell), 1 / (nz * cell));
  }
  /** patch k is to be `v` (0…1) of `what` (COVER) */
  set(k, what, v) { const i = k * 8 + what; if (this.to[i] === v) return; this.to[i] = v; if (!this.on[k]) { this.on[k] = 1; this.live.push(k); } }
  /** how quickly it comes over (a share of what is left to go, a second), and how quickly it goes: things catch faster than they mend */
  update(dt, up = 6, down = 1.6) {
    const L = this.live; if (!L.length) return; const a = 1 - Math.exp(-up * dt), b = 1 - Math.exp(-down * dt), [A, B] = this.maps.map((t) => t.image.data);
    for (let q = L.length - 1; q >= 0; q--) {
      const k = L[q]; let still = true; for (let c = 0; c < 8; c++) { const i = k * 8 + c, d = this.to[i] - this.now[i]; if (d === 0) continue; if (Math.abs(d) < 0.004) this.now[i] = this.to[i]; else { this.now[i] += d * (d > 0 ? a : b); still = false; } (c < 4 ? A : B)[k * 4 + (c & 3)] = this.now[i] * 255; }
      if (still) { this.on[k] = 0; L[q] = L[L.length - 1]; L.pop(); }
    }
    this.maps[0].needsUpdate = this.maps[1].needsUpdate = true;
  }
  /** nothing has ever happened here */
  clear() { this.to.fill(0); this.now.fill(0); this.live.length = 0; this.on.fill(0); for (const t of this.maps) { t.image.data.fill(0); t.needsUpdate = true; } }
  dispose() { const u = this.atm.uniforms; if (u.uPaint.value === this.maps[0]) u.uPaintAt.value.set(0, 0, 0, 0); for (const t of this.maps) t.dispose(); }
}
