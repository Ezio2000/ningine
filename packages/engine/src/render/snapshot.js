// ningine/render/snapshot — a portrait of any object: rendered by itself under a neutral studio light into a small canvas (for cards, lists, a codex),
// with the scene's own atmosphere put back afterwards.
import * as THREE from 'three';
import { makeCanvas } from './textures.js';

const STUDIO = { sunDir: [0.5, 0.75, 0.55], sun: 0xfff6e6, sky: 0xd6e6ff, ground: 0xa89a90, shadow: 0x7a84cc, fog: 0xffffff, fog2: 0xffffff, fogParams: [900, 1800, -500, 0.0001], cloud: [0.01, 0, 0.01, 0] };
const KEEP = ['uSunDir', 'uSunColor', 'uSkyColor', 'uGroundColor', 'uShadowColor', 'uFogColor', 'uFogColor2', 'uFogParams', 'uCloudParams', 'uSunP'];

export class Snapshots {
  /** renderer: the engine's; atm: the Atmosphere the object's materials share */
  constructor(renderer, atm, { fov = 24, light = STUDIO } = {}) { this.renderer = renderer; this.atm = atm; this.light = light; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 100); this.rt = null; }
  /** obj → a square canvas of `size` pixels, seen from `dir`, framed with `pad` to spare, the camera raised by `lift` */
  take(obj, size, dir, pad, lift) { const buf = new Uint8Array(size * size * 4); this._shoot(obj, size, dir, pad, lift, () => this.renderer.readRenderTargetPixels(this.rt, 0, 0, size, size, buf)); return this._print(buf, size); }
  /** the same, but nobody waits for the graphics card: a promise of the canvas */
  async develop(obj, size, dir, pad, lift) { const buf = new Uint8Array(size * size * 4); let read; this._shoot(obj, size, dir, pad, lift, () => { const r = this.renderer, gl = r.getContext(); read = r.readRenderTargetPixelsAsync(this.rt, 0, 0, size, size, buf); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); }); await read;   // (left bound while it waits, that buffer would take whatever anybody else reads in the meantime)
    return this._print(buf, size); }
  _shoot(obj, size, dir = [0.55, 0.5, 1], pad = 1.12, lift = 0, read) {
    const r = this.renderer, atm = this.atm, px = size, u = atm.uniforms;
    if (!this.rt || this.rt.width !== px) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(px, px, { depthBuffer: true, samples: 4, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace }); }
    const keep = {}; for (const k of KEEP) keep[k] = u[k].value.clone();
    atm.apply(this.light); u.uSunP.value.w = 0; const pen = u.uPx.value; u.uPx.value = 0;   // a studio has no world to cast shadows into it, and no far view
    this.scene.add(obj); obj.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3()), rad = Math.max(s.x, s.y, s.z) * 0.5 * pad, d = rad / Math.tan((this.cam.fov * Math.PI) / 360);
    const v = new THREE.Vector3(...dir).normalize(); this.cam.position.copy(c).addScaledVector(v, d); this.cam.position.y += lift; this.cam.lookAt(c); this.cam.updateMatrixWorld();
    const prevRT = r.getRenderTarget(), col = new THREE.Color(); r.getClearColor(col); const a = r.getClearAlpha();
    r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(null); read();
    r.setRenderTarget(prevRT); r.setClearColor(col, a); this.scene.remove(obj);
    for (const k in keep) u[k].value.copy(keep[k]); u.uPx.value = pen;
  }
  _print(buf, px) {
    const cv = makeCanvas(px), ctx = cv.getContext('2d'), img = ctx.createImageData(px, px);
    for (let y = 0; y < px; y++) img.data.set(buf.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    ctx.putImageData(img, 0, 0); return cv;
  }
}
