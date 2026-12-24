// ningine/render/post — bloom + colour grade + vignette. The bloom is a short pyramid (down to a sixteenth and back up, five small passes); everything else is one composite.
import * as THREE from 'three';

const FS_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });

export class PostFX {
  constructor(renderer, { bloom = 0.85, threshold = 0.72, saturation = 1.12, contrast = 1.06, vignette = 0.32, msaa = 4 } = {}) {
    this.r = renderer; this.enabled = true; this.msaa = msaa;
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); tri.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.quad = new THREE.Mesh(tri, null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    // what is bright enough, a quarter of the size (each of the four reads lies between pixels, so all sixteen of them count and nothing small twinkles)
    this.mBright = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float th;
      void main(){ vec3 c = (texture2D(t, vUv + px * vec2(-1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, 1.0)).rgb) * 0.25;
        float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(th, th + 0.25, l), 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: threshold } });
    this.mDown = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D t; uniform vec2 px;
      void main(){ vec3 c = texture2D(t, vUv).rgb * 4.0 + texture2D(t, vUv + px * vec2(1.0, 1.0)).rgb + texture2D(t, vUv + px * vec2(-1.0, 1.0)).rgb + texture2D(t, vUv + px * vec2(1.0, -1.0)).rgb + texture2D(t, vUv - px).rgb; gl_FragColor = vec4(c * 0.125, 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mUp = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D t, fine; uniform vec2 px; uniform float k;
      void main(){ vec3 c = (texture2D(t, vUv + px * vec2(1.0, 0.0)).rgb + texture2D(t, vUv - px * vec2(1.0, 0.0)).rgb + texture2D(t, vUv + px * vec2(0.0, 1.0)).rgb + texture2D(t, vUv - px * vec2(0.0, 1.0)).rgb + 2.0 * (texture2D(t, vUv + px * 0.5).rgb + texture2D(t, vUv - px * 0.5).rgb + texture2D(t, vUv + px * vec2(0.5, -0.5)).rgb + texture2D(t, vUv + px * vec2(-0.5, 0.5)).rgb)) / 12.0;
        gl_FragColor = vec4(mix(texture2D(fine, vUv).rgb, c, k), 1.0); }`, { t: { value: null }, fine: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 0.6 } });
    this.mFinal = pass(/* glsl */ `varying vec2 vUv; uniform sampler2D t, b; uniform vec4 p; uniform vec3 tint, cool, warm; uniform float fade;
      void main(){ vec3 c = texture2D(t, vUv).rgb, bl = texture2D(b, vUv).rgb * p.x * 1.3;
        float bm = max(bl.r, max(bl.g, bl.b)); bl *= 0.3 * (1.0 - exp(-bm / 0.3)) / max(bm, 1e-4);   // a glow, never a veil: large bright areas saturate at 0.3
        c += bl * (1.0 - 0.45 * c); float l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, p.y);
        c += mix(cool, warm, smoothstep(0.08, 0.82, l));                                              // shade leans cool, light leans warm
        c = clamp(c, 0.0, 1.25); c = mix(c, c * 0.94 + 0.012, smoothstep(0.82, 1.25, l));             // the last step to white is a short one: white things keep their shape
        c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), (p.z - 1.0) * 3.6);               // contrast as a curve: neither end is cut off
        vec2 q = vUv - 0.5; c *= 1.0 - dot(q, q) * p.w * 1.6 * vec3(1.06, 1.0, 0.9); c *= tint; c = mix(c, vec3(0.04, 0.05, 0.09), fade);
        float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); gl_FragColor = vec4(clamp(c, 0.0, 1.0) + (n - 0.5) / 255.0, 1.0); }`,   // (half a level of noise: a slow gradient shows no steps)
      { t: { value: null }, b: { value: null }, p: { value: new THREE.Vector4(bloom, saturation, contrast, vignette) }, tint: { value: new THREE.Color(1, 1, 1) }, cool: { value: new THREE.Vector3(-0.012, -0.004, 0.016) }, warm: { value: new THREE.Vector3(0.012, 0.004, -0.012) }, fade: { value: 0 } });
    this.params = this.mFinal.uniforms.p.value; this.fade = this.mFinal.uniforms.fade; this.tint = this.mFinal.uniforms.tint.value;
  }
  setSize(w, h, pr) {
    const W = Math.max(2, Math.floor(w * pr)), H = Math.max(2, Math.floor(h * pr));
    const mk = (ww, hh, depth, samples) => new THREE.WebGLRenderTarget(Math.max(2, ww), Math.max(2, hh), { depthBuffer: depth, resolveDepthBuffer: false, samples, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace });
    for (const k of ['rtScene', 'a1', 'a2', 'b1', 'b2', 'c1']) if (this[k]) this[k].dispose();
    this.rtScene = mk(W, H, true, pr >= 1.75 ? Math.min(this.msaa, 2) : this.msaa); // dense screens need fewer samples
    this.a1 = mk(W >> 2, H >> 2, false, 0); this.a2 = mk(W >> 2, H >> 2, false, 0); this.b1 = mk(W >> 3, H >> 3, false, 0); this.b2 = mk(W >> 3, H >> 3, false, 0); this.c1 = mk(W >> 4, H >> 4, false, 0);
    this.W = W; this.H = H;
  }
  /** have its shaders ready before they are first needed */
  warm() { const r = this.r, rt = r.getRenderTarget(); r.setRenderTarget(this.a1 || null); for (const m of [this.mBright, this.mDown, this.mUp, this.mFinal]) { this.quad.material = m; r.compile(this.scene, this.cam); } r.setRenderTarget(rt); }
  /** (every pass covers its target whole and still clears it first: a phone's graphics card, which draws tile by tile, then need not fetch what was there before) */
  _draw(mat, from, target, s = 1) { const u = mat.uniforms; u.t.value = from.texture; if (u.px) u.px.value.set(s / from.width, s / from.height); this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera) {
    const r = this.r; if (!this.rtScene) return;
    r.setRenderTarget(this.rtScene); r.render(scene, camera);
    this._draw(this.mBright, this.rtScene, this.a1); this._draw(this.mDown, this.a1, this.b1); this._draw(this.mDown, this.b1, this.c1);
    this.mUp.uniforms.fine.value = this.b1.texture; this._draw(this.mUp, this.c1, this.b2, 1.5); this.mUp.uniforms.fine.value = this.a1.texture; this._draw(this.mUp, this.b2, this.a2, 1.5);
    this.mFinal.uniforms.b.value = this.a2.texture; this._draw(this.mFinal, this.rtScene, null);
  }
}
