// ningine/render/snapshot — a portrait of any object: rendered by itself under a neutral studio light into a small canvas (for cards, lists, a codex),
// with the scene's own atmosphere put back afterwards.
import * as THREE from 'three';
import { makeCanvas } from './textures.js';

const STUDIO = { sunDir: [0.5, 0.75, 0.55], sun: 0xfff6e6, sky: 0xd6e6ff, ground: 0xa89a90, shadow: 0x7a84cc, fog: 0xffffff, fog2: 0xffffff, fogParams: [900, 1800, -500, 0.0001], cloud: [0.01, 0, 0.01, 0] };
const KEEP = ['uSunDir', 'uSunColor', 'uSkyColor', 'uGroundColor', 'uShadowColor', 'uFogColor', 'uFogColor2', 'uFogParams', 'uCloudParams', 'uSunP', 'uLens'];

/** run fn with this atmosphere's light made a studio's — a neutral one, with no world to cast shadows into it, no far view, and nobody too near to be looked at. px: how wide a pixel is there at unit distance (0: ink keeps the width it was modelled with) — and put everything back */
export function inStudio(atm, light, px, fn) {
  const u = atm.uniforms, keep = {}; for (const k of KEEP) keep[k] = u[k].value.clone(); const pen = u.uPx.value; atm.apply(light || STUDIO); u.uSunP.value.w = 0; u.uLens.value.set(0, 0); u.uPx.value = px;
  try { return fn(); } finally { for (const k in keep) u[k].value.copy(keep[k]); u.uPx.value = pen; }
}

export class Snapshots {
  /** renderer: the engine's; atm: the Atmosphere the object's materials share */
  constructor(renderer, atm, { fov = 24, light = STUDIO } = {}) { this.renderer = renderer; this.atm = atm; this.light = light; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100); this.rt = null; }
  /** obj → (a promise of) a square canvas of `size` pixels, seen from `dir`, framed with `pad` to spare, the camera raised by `lift`. It is drawn at once; nobody waits for the graphics card to hand it over */
  async take(obj, size, dir, pad, lift) { const buf = new Uint8Array(size * size * 4); await this._shoot(obj, size, buf, dir, pad, lift); return this._print(buf, size); }
  _shoot(obj, size, buf, dir = [0.55, 0.5, 1], pad = 1.12, lift = 0) {
    const r = this.renderer, px = size;
    if (!this.rt || this.rt.width !== px) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: true, samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace }); }
    this.scene.add(obj); obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), rad = Math.max(s.x, s.y, s.z) * 0.5 * pad, d = rad / Math.tan((this.cam.fov * Math.PI) / 360);
    const v = new THREE.Vector3(...dir).normalize(); this.cam.position.copy(c).addScaledVector(v, d); this.cam.position.y += lift; this.cam.lookAt(c); this.cam.updateMatrixWorld();
    const prevRT = r.getRenderTarget(), col = new THREE.Color(); r.getClearColor(col); const a = r.getClearAlpha();
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(); inStudio(this.atm, this.light, 0, () => r.render(this.scene, this.cam)); r.setRenderTarget(null);
    const gl = r.getContext(), read = r.readRenderTargetPixelsAsync(this.rt, 0, 0, px, px, buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);   // (left bound while it waits, that buffer would take whatever anybody else reads in the meantime)
    r.setRenderTarget(prevRT); r.setClearColor(col, a); this.scene.remove(obj); return read;
  }
  _print(buf, px) {
    const cv = makeCanvas(px), ctx = cv.getContext('2d'), img = ctx.createImageData(px, px);
    for (let y = 0; y < px; y++) img.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    ctx.putImageData(img, 0, 0); return cv;
  }
}
