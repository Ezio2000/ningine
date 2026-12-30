// The mark — where somebody would stand if one let go now: a thin ring on the ground under whoever is held, as wide as it is, lying on the grass as the grass lies. And how far one's own half reaches: a row of
// dots across the country. Both are there while there is somebody in the hand, and at no other time. They are a part of the interface that happens to lie on the ground.
import { THREE, damp } from 'ningine';
import { BALANCE } from '../balance.js';
const F = BALANCE.field, N = 15, SEG = 140;
const VERT = /* glsl */ `attribute vec2 aAt; varying vec2 vAt; void main(){ vAt = aAt; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const RING = /* glsl */ `varying vec2 vAt; uniform vec4 uOn;   // how much of it is there, how wide it is (metres), how far it has swollen, what it says (0 here, 1 they change places, 2 there is no room, 3 a nest)
void main(){ float d = length(vAt) - uOn.y * (0.92 + 0.10 * uOn.z), w = fwidth(d), a = atan(vAt.y, vAt.x), line = 1.0 - smoothstep(0.0, w * 1.4, abs(d) - 0.028), fill = (1.0 - smoothstep(-w, w, d)) * (0.06 + 0.20 * smoothstep(-0.55 * uOn.y, 0.0, d)); if (uOn.w > 0.5 && uOn.w < 1.5) line *= smoothstep(0.10, 0.20, abs(fract(a / 3.14159265 + 0.25) - 0.5));
  vec3 ink = uOn.w > 2.5 ? vec3(1.0, 0.93, 0.74) : uOn.w > 1.5 ? vec3(1.0, 0.62, 0.55) : uOn.w > 0.5 ? vec3(0.74, 0.94, 1.0) : vec3(1.0, 0.99, 0.94); gl_FragColor = vec4(ink, max(line * 0.95, fill) * uOn.x); }`;
const DOTS = /* glsl */ `varying vec2 vAt; uniform float uOn, uWide; void main(){ vec2 p = vec2((fract(vAt.x / 0.62) - 0.5) * 0.62, vAt.y); float d = length(p) - 0.055, w = fwidth(d); gl_FragColor = vec4(1.0, 0.99, 0.94, (1.0 - smoothstep(-w, w, d)) * uOn * 0.72 * smoothstep(uWide, uWide - 3.0, abs(vAt.x))); }`;
const paint = (frag, uniforms) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: frag, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
const sheet = (nx, nz, mat, root) => { const g = new THREE.BufferGeometry(), n = nx * nz, idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aAt', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const q = j * nx + i; idx.push(q, q + nx, q + 1, q + 1, q + nx, q + nx + 1); } g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; m.userData.loose = true; root.add(m); return m; };

export class Mark {
  constructor(stage, root) {
    this.stage = stage; this.on = 0; this.to = null; this.line = 0; this.swell = 0; this.ring = sheet(N, N, paint(RING, { uOn: { value: new THREE.Vector4(0, 1, 0, 0) } }), root); this.dots = sheet(SEG, 2, paint(DOTS, { uOn: { value: 0 }, uWide: { value: F.w / 2 } }), root);
    const P = this.dots.geometry.attributes.position, A = this.dots.geometry.attributes.aAt, z = F.mine[0] - 0.75; for (let j = 0; j < 2; j++) for (let i = 0; i < SEG; i++) { const x = (i / (SEG - 1) - 0.5) * F.w, w = (j - 0.5) * 0.3, y = stage.markAt(x, z); P.setXYZ(j * SEG + i, x, (y < -1e8 ? 0 : y) + 0.08, z + w); A.setXY(j * SEG + i, x, w); }
  }
  /** somebody r wide is held */
  show(r) { this.r = r; this.line = 1; }
  /** it would stand there ({x, z}; null: nowhere). how: in, swap, full, nest */
  at(to, how = 'in') {
    if (!to) { this.to = null; return; } const U = this.ring.material.uniforms.uOn.value, k = { in: 0, swap: 1, full: 2, nest: 3 }[how]; if (!this.to || how !== this.how) this.swell = 1; this.how = how; U.w = k; if (!this.to) { this.x = to.x; this.z = to.z; } this.to = to;
  }
  hide() { this.to = null; this.line = 0; }
  frame(dt) {
    const U = this.ring.material.uniforms.uOn.value, D = this.dots.material.uniforms.uOn; D.value = damp(D.value, this.line, 9, dt); this.dots.visible = D.value > 0.01; U.x = damp(U.x, this.to ? 1 : 0, this.to ? 24 : 12, dt); this.ring.visible = U.x > 0.01; this.swell = damp(this.swell, 0, 9, dt); if (!this.ring.visible) return; U.y = this.r; U.z = this.swell; if (this.to) { this.x = damp(this.x, this.to.x, 34, dt); this.z = damp(this.z, this.to.z, 34, dt); }
    const P = this.ring.geometry.attributes.position, A = this.ring.geometry.attributes.aAt, S = this.r * 1.2 + 0.1, y0 = this.stage.markAt(this.x, this.z); for (let j = 0, k = 0; j < N; j++) for (let i = 0; i < N; i++, k++) { const a = ((i / (N - 1)) * 2 - 1) * S, b = ((j / (N - 1)) * 2 - 1) * S, y = this.stage.markAt(this.x + a, this.z + b); P.setXYZ(k, this.x + a, (y < -1e8 || Math.abs(y - y0) > 0.6 ? y0 : y) + 0.06, this.z + b); A.setXY(k, a, b); } P.needsUpdate = A.needsUpdate = true;
  }
  dispose() { for (const m of [this.ring, this.dots]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
