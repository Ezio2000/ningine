// ningine/render/post — bloom + colour grade + vignette (single composite, quarter-res blur chain)
import * as THREE from 'three';

const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

export class PostFX {
  constructor(renderer, { bloom = 0.85, threshold = 0.72, saturation = 1.12, contrast = 1.06, vignette = 0.32, msaa = 4 } = {}) {
    this.r = renderer; this.enabled = true; this.msaa = msaa;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri, null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    this.mBright = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th;
      void main(){ vec3 c = (texture2D(t, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, 1.0)).rgb) * 0.25;
        float l = max(c.r, max(c.g, c.b)); float k = smoothstep(th, th + 0.25, l); gl_FragColor = vec4(c * k, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: threshold } });
    this.mBlur = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 dir;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227027; c += (texture2D(t, vUv + dir * 1.3846).rgb + texture2D(t, vUv - dir * 1.3846).rgb) * 0.316216; c += (texture2D(t, vUv + dir * 3.2308).rgb + texture2D(t, vUv - dir * 3.2308).rgb) * 0.070270; gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, dir: { value: new THREE.Vector2() } });
    this.mFinal = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D t, b1, b2; uniform vec4 p; uniform vec3 tint; uniform float fade;
      void main(){ vec3 c = texture2D(t, vUv).rgb; vec3 bl = texture2D(b1, vUv).rgb * 0.6 + texture2D(b2, vUv).rgb * 0.7;
        bl *= p.x; float bm = max(bl.r, max(bl.g, bl.b)); bl *= 0.3 * (1.0 - exp(-bm / 0.3)) / max(bm, 1e-4);   // a glow, never a veil: large bright areas saturate at 0.3
        c += bl; float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, p.y); c = (c - 0.5) * p.z + 0.5;
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * p.w * 1.6; c *= tint; c = mix(c, vec3(0.04, 0.05, 0.09), fade);
        gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0); }`, { t: { value: null }, b1: { value: null }, b2: { value: null }, p: { value: new THREE.Vector4(bloom, saturation, contrast, vignette) }, tint: { value: new THREE.Color(1, 1, 1) }, fade: { value: 0 } });
    this.params = this.mFinal.uniforms.p.value; this.fade = this.mFinal.uniforms.fade; this.tint = this.mFinal.uniforms.tint.value;
  }
  setSize(w, h, pr) {
    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    const mk = (ww, hh, depth, samples) => new THREE.WebGLRenderTarget(ww, hh, { depthBuffer: depth, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace });
    for (const k of ['rtScene', 'a1', 'a2', 'b1', 'b2']) if (this[k]) this[k].dispose();
    this.rtScene = mk(W, H, true, pr >= 1.75 ? Math.min(this.msaa, 2) : this.msaa); // dense screens need fewer samples
    const w4 = Math.max(2, W >> 2), h4 = Math.max(2, H >> 2), w8 = Math.max(2, W >> 3), h8 = Math.max(2, H >> 3);
    this.a1 = mk(w4, h4, false, 0); this.a2 = mk(w4, h4, false, 0); this.b1 = mk(w8, h8, false, 0); this.b2 = mk(w8, h8, false, 0);
    this.W = W; this.H = H;
  }
  _draw(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const r = this.r; if (!this.rtScene) return;
    r.setRenderTarget(this.rtScene); r.render(scene, camera);
    this.mBright.uniforms.t.value = this.rtScene.texture; this.mBright.uniforms.px.value.set(1 / this.W, 1 / this.H); this._draw(this.mBright, this.a1);
    const bu = this.mBlur.uniforms;
    bu.t.value = this.a1.texture; bu.dir.value.set(1 / this.a1.width, 0); this._draw(this.mBlur, this.a2);
    bu.t.value = this.a2.texture; bu.dir.value.set(0, 1 / this.a1.height); this._draw(this.mBlur, this.a1);
    bu.t.value = this.a1.texture; bu.dir.value.set(1 / this.b1.width, 0); this._draw(this.mBlur, this.b1);
    bu.t.value = this.b1.texture; bu.dir.value.set(0, 1 / this.b1.height); this._draw(this.mBlur, this.b2);
    bu.t.value = this.b2.texture; bu.dir.value.set(1.6 / this.b1.width, 0); this._draw(this.mBlur, this.b1);
    bu.t.value = this.b1.texture; bu.dir.value.set(0, 1.6 / this.b1.height); this._draw(this.mBlur, this.b2);
    const fu = this.mFinal.uniforms; fu.t.value = this.rtScene.texture; fu.b1.value = this.a1.texture; fu.b2.value = this.b2.texture;
    this._draw(this.mFinal, null);
  }
}
