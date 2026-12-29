// ningine/render/dock — a ledge along the bottom of the view, for things that are really there: whatever is set on it is drawn by itself over the finished picture, in a studio's light, at a place
// and a size given in pixels. So a list of creatures is the creatures, and an interface needs no pictures of them and nothing to stand them on.
import * as THREE from 'three';
import { inStudio } from './snapshot.js';

const UNIT = 100;   // so many pixels are a metre of its little world
export class Dock {
  /** eng: it draws after every frame of this engine's; atm: the Atmosphere the things' materials share; band: how many pixels from the bottom it reaches up; light: a palette (Atmosphere.apply), if not the studio's */
  constructor(eng, atm, { band = 240, fov = 15, light = null } = {}) {
    this.eng = eng; this.atm = atm; this.band = band; this.light = light; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(fov, 1, 1, 200); this.rt = null; this.items = new Map(); this.shown = true;
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri, new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 v; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, v); }', depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.quad.frustumCulled = false; this.over = new THREE.Scene(); this.over.add(this.quad); this.flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(24,20,48,.42)'); g.addColorStop(0.6, 'rgba(24,20,48,.22)'); g.addColorStop(1, 'rgba(24,20,48,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    this.blot = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); this.plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); eng.over.push(this);
  }
  /** set something on it (wide: how far it extends to either side, in its own metres: the shade under it). It stands where `put` says */
  add(obj, wide = 0.5) { const holder = new THREE.Group(), shade = new THREE.Mesh(this.plane, this.blot); shade.scale.set(wide * 2.7, 1, wide * 2.2); shade.position.y = 0.01; shade.renderOrder = -1; holder.add(shade, obj); this.scene.add(holder); const it = { obj, holder, shade, x: 0, y: 0 }; this.items.set(obj, it); return it; }
  remove(obj) { const it = this.items.get(obj); if (!it) return; it.holder.remove(obj); this.scene.remove(it.holder); this.items.delete(obj); }
  has(obj) { return this.items.has(obj); }
  /** its foot is at pixel (x, y) of the view, a metre of it is k pixels tall; yaw: which way it faces (0: at whoever looks), tilt: how far it leans toward the eye; up: how high it is off its shade, metres */
  put(obj, x, y, k, yaw = 0, tilt = 0.2, up = 0) { const it = this.items.get(obj); if (!it) return; it.x = x; it.y = y; it.k = k; const W = this.eng.width, H = this.eng.height, h = it.holder; h.position.set((x - W / 2) / UNIT, (H / 2 - y) / UNIT, 0); h.scale.setScalar(k / UNIT); h.rotation.set(tilt, 0, 0); obj.rotation.y = yaw; obj.position.y = up; it.shade.material.opacity = 1; it.shade.scale.y = 1; }
  render(r) {
    if (!this.shown || !this.items.size) return; const { width: W, height: H, pixelRatio: pr } = this.eng, band = Math.min(this.band, H), w = Math.max(2, Math.floor(W * pr)), h = Math.max(2, Math.floor(band * pr));
    if (!this.rt || this.rt.width !== w || this.rt.height !== h) { if (this.rt) this.rt.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { depthBuffer: true, samples: pr >= 1.75 ? 2 : 4, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace }); }
    const c = this.cam; c.aspect = W / H; c.position.z = (H / UNIT / 2) / Math.tan((c.fov * Math.PI) / 360); c.setViewOffset(W, H, 0, H - band, W, band); c.updateMatrixWorld();
    const col = new THREE.Color(), a = r.getClearAlpha(), auto = r.autoClear; r.getClearColor(col); r.setRenderTarget(this.rt); r.setClearColor(0x000000, 0); r.clear(); inStudio(this.atm, this.light, (2 * Math.tan((c.fov * Math.PI) / 360)) / H, () => r.render(this.scene, c));
    r.setRenderTarget(null); r.setClearColor(col, a); r.autoClear = false; this.quad.material.uniforms.t.value = this.rt.texture; r.setViewport(0, 0, W, band); r.render(this.over, this.flat); r.setViewport(0, 0, W, H); r.autoClear = auto;
  }
  dispose() { const i = this.eng.over.indexOf(this); if (i >= 0) this.eng.over.splice(i, 1); if (this.rt) this.rt.dispose(); this.plane.dispose(); this.blot.map.dispose(); this.blot.dispose(); this.quad.geometry.dispose(); this.quad.material.dispose(); }
}
