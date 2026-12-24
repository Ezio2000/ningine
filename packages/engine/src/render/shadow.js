// ningine/render/shadow — the sun's shadows. The light looks through a window laid over just that part of the world that is on screen, turned the way the camera is turned:
// the nearer the camera, the smaller the window and the finer the shadow. What stands still is drawn once and kept; each frame only what moves is drawn, over a copy of it.
// So the ground itself can cast (cliffs and islands: tens of thousands of triangles, drawn when the window moves), and what moves has a shadow that keeps up with it.
// Shaders read it through the hardware's depth comparison (render/env: ninSun, ninStill), four soft taps instead of a kernel of unpacked ones.
import * as THREE from 'three';

/** layers the light's camera looks at: what stands still, what moves (bit 0, what the eye's camera looks at, is everybody's) */
const STILL = 2, MOVING = 4;
/** frames a thing has to stay put to count as standing still, and how far along the view the window reaches at most (metres) */
const SETTLED = 20, REACH = 130;
/** the light's camera: how far up the sun's ray from the ground it sits, and how deep it looks */
const BACK = 130, DEEP = 270;

const CAST_VERT = /* glsl */ `
#include <common>
#include <skinning_pars_vertex>
void main(){
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  #include <project_vertex>
}`;

const _p = new THREE.Vector3(), _d = new THREE.Vector3(), _r = new THREE.Vector3(), _bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);

export class SunShadow {
  /** uniforms: the Atmosphere's (uSunDir is read; uSunMap, uStillMap, uSunMat, uSunP are written) */
  constructor(uniforms, size = 1024) {
    this.u = uniforms; this.size = size; this.enabled = true; this.groundY = 0;
    const depth = () => { const t = new THREE.DepthTexture(size, size, THREE.UnsignedIntType); t.compareFunction = THREE.LessEqualCompare; t.minFilter = t.magFilter = THREE.LinearFilter; return t; };
    const target = () => new THREE.WebGLRenderTarget(size, size, { depthTexture: depth(), format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });   // (nothing is ever written to its colour)
    this.still = target(); this.live = target(); uniforms.uSunMap.value = this.live.depthTexture; uniforms.uStillMap.value = this.still.depthTexture;
    // only faces turned away from the sun are drawn: a lit face is never in its own shadow, and a cliff casts with the side it hides
    this.mat = new THREE.ShaderMaterial({ vertexShader: CAST_VERT, fragmentShader: 'void main(){}', colorWrite: false, side: THREE.BackSide }); this.mat.isCaster = true;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, DEEP); this.cam.matrixAutoUpdate = false; this.cam.matrixWorldAutoUpdate = false;
    this.X = new THREE.Vector3(1, 0, 0); this.Y = new THREE.Vector3(0, 0, -1); this.Z = new THREE.Vector3(0, 1, 0); this.win = { x: 0, y: 0, rx: 0, ry: 0, turn: 0 }; this.sun = new THREE.Vector3(); this.sig = 0; this.movers = 0; this.was = 0;
    this.stats = { still: 0, moving: 0, redrawn: 0 };
  }
  /** have its shader ready for every kind of thing that may cast, before the first of them does */
  warm(r) {
    const s = new THREE.Scene(), g = new THREE.BufferGeometry(), at = (n) => new THREE.BufferAttribute(new Float32Array(3 * n), n); g.setAttribute('position', at(3)); g.setAttribute('skinIndex', at(4)); g.setAttribute('skinWeight', at(4));
    const one = new THREE.InstancedMesh(g, this.mat, 1), tinted = new THREE.InstancedMesh(g, this.mat, 1), skin = new THREE.SkinnedMesh(g, this.mat); tinted.setColorAt(0, new THREE.Color()); skin.bind(new THREE.Skeleton([new THREE.Bone()])); s.add(new THREE.Mesh(g, this.mat), one, tinted, skin);
    const rt = r.getRenderTarget(); r.setRenderTarget(this.live); r.compile(s, this.cam); r.setRenderTarget(rt);
  }
  /** everything is drawn afresh next time (another world is on stage) */
  reset() { this.win.rx = 0; this.sig = 0; }
  /** lay the window over what `camera` sees of the ground, between a little below and a little above groundY. It keeps its place while that stays inside it → did it move? */
  _fit(camera) {
    const W = this.win, S = this.u.uSunDir.value, e = camera.matrixWorld.elements, yaw = Math.atan2(-e[2], e[0]); let turned = !W.rx || this.sun.distanceToSquared(S) > 1e-8;
    if (turned || Math.abs(Math.atan2(Math.sin(yaw - W.turn), Math.cos(yaw - W.turn))) > 0.14) {   // (the window follows the camera's heading in steps: small turns are taken up by its margin)
      W.turn = Math.round(yaw / 0.2) * 0.2; turned = true; this.sun.copy(S); this.Z.copy(S); _r.set(Math.cos(W.turn), 0, -Math.sin(W.turn)); this.Y.crossVectors(this.Z, _r).normalize(); this.X.crossVectors(this.Y, this.Z);
    }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const o = camera.position;
    for (let i = 0; i < 4; i++) { _d.set(i & 1 ? 1 : -1, i & 2 ? 1 : -1, 0.5).unproject(camera).sub(o).normalize();
      for (const h of [-6, 7]) { const t = _d.y < -0.05 ? Math.min((this.groundY + h - o.y) / _d.y, REACH) : REACH; _p.copy(o).addScaledVector(_d, Math.max(t, 0)); const a = _p.dot(this.X), b = _p.dot(this.Y); if (a < x0) x0 = a; if (a > x1) x1 = a; if (b < y0) y0 = b; if (b > y1) y1 = b; } }
    const hx = (x1 - x0) / 2, hy = (y1 - y0) / 2;
    if (!turned && x0 >= W.x - W.rx && x1 <= W.x + W.rx && y0 >= W.y - W.ry && y1 <= W.y + W.ry && hx > W.rx * 0.62 && hy > W.ry * 0.62) return false;
    const step = (h) => 8 * Math.pow(1.12, Math.ceil(Math.log((h * 1.07) / 8) / Math.log(1.12)));   // sizes come in steps, so that a slow zoom does not make every edge swim
    W.rx = Math.max(8, step(hx)); W.ry = Math.max(8, step(hy)); const tx = (2 * W.rx) / this.size, ty = (2 * W.ry) / this.size; W.x = Math.round((x0 + x1) / 2 / tx) * tx; W.y = Math.round((y0 + y1) / 2 / ty) * ty;
    const c = this.cam; c.left = -W.rx; c.right = W.rx; c.top = W.ry; c.bottom = -W.ry; c.updateProjectionMatrix(); _p.copy(this.X).multiplyScalar(W.x).addScaledVector(this.Y, W.y).addScaledVector(this.Z, this.groundY * this.Z.y + BACK);
    c.matrixWorld.makeBasis(this.X, this.Y, this.Z).setPosition(_p); c.matrixWorldInverse.copy(c.matrixWorld).invert();
    this.u.uSunMat.value.copy(_bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); const tex = Math.max(tx, ty); this.u.uSunP.value.set(1 / this.size, 0.02 + tex * 0.7, (0.03 + tex * 0.5) / (DEEP - 1), this.u.uSunP.value.w); return true;
  }
  /** who casts, and which of them stand still → a number that changes when what stands still does */
  _sort(o) {
    if (!o.visible) return;
    if (o.castShadow && o.isMesh) {
      let s = o._sun; const m = o.matrixWorld.elements; if (!s) s = o._sun = { a: 0, b: 0, c: 0, d: 0, e: 0, f: 0, n: o.matrixAutoUpdate ? 0 : SETTLED };
      if (o.isSkinnedMesh || s.a !== m[12] || s.b !== m[13] || s.c !== m[14] || s.d !== m[0] || s.e !== m[5] || s.f !== m[8]) { s.a = m[12]; s.b = m[13]; s.c = m[14]; s.d = m[0]; s.e = m[5]; s.f = m[8]; if (o.matrixAutoUpdate) s.n = 0; } else if (s.n < SETTLED) s.n++;
      if (s.n >= SETTLED) { o.layers.mask = 1 | STILL; this.stats.still++; this._h = (Math.imul(this._h, 31) + o.id * 7 + (o.isInstancedMesh ? o.instanceMatrix.version * 13 + o.count : 0)) | 0; } else { o.layers.mask = 1 | MOVING; this.stats.moving++; this.movers++; }
    } else if (o.layers.mask & 6) o.layers.mask = 1;
    const c = o.children; for (let i = 0; i < c.length; i++) this._sort(c[i]);
  }
  /** before the scene is drawn (its world matrices up to date): bring the map up to date */
  render(r, scene, camera) {
    if (!this.enabled) return; this._h = 17; this.movers = 0; this.stats.still = this.stats.moving = 0; this._sort(scene);
    const moved = this._fit(camera), fresh = moved || this._h !== this.sig; if (!fresh && !this.movers && !this.was) return;
    const rt = r.getRenderTarget(), auto = r.autoClear, over = scene.overrideMaterial, bg = scene.background; scene.overrideMaterial = this.mat; scene.background = null;
    if (fresh) { this.sig = this._h; this.stats.redrawn++; r.autoClear = true; r.setRenderTarget(this.still); this.cam.layers.mask = STILL; r.render(scene, this.cam); }
    // the kept part is copied over whole, then what moves is drawn into the copy
    r.initRenderTarget(this.live); const gl = r.getContext(), st = r.state, f = (t) => r.properties.get(t).__webglFramebuffer, n = this.size; st.bindFramebuffer(gl.READ_FRAMEBUFFER, f(this.still)); st.bindFramebuffer(gl.DRAW_FRAMEBUFFER, f(this.live)); gl.blitFramebuffer(0, 0, n, n, 0, 0, n, n, gl.DEPTH_BUFFER_BIT, gl.NEAREST); st.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    if (this.movers) { r.autoClear = false; r.setRenderTarget(this.live); this.cam.layers.mask = MOVING; r.render(scene, this.cam); }
    this.was = this.movers; r.setRenderTarget(rt); r.autoClear = auto; scene.overrideMaterial = over; scene.background = bg;
  }
}
