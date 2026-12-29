// The line over a head: how much of it is left, and — by its colour, and by nothing else on screen — whose it is. One instanced strip for everybody.
import { THREE } from 'ningine';
const MAX = 48;
export class Bars {
  /** each is so many pixels wide, however far off it is, and as thin as a line */
  constructor(scene, atm) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); this.a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); this.b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); for (const q of [this.a, this.b]) q.setUsage(THREE.DynamicDrawUsage); g.setAttribute('a', this.a); g.setAttribute('b', this.b); g.instanceCount = 0;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uPx: atm.uniforms.uPx }, transparent: true, depthTest: false, depthWrite: false, vertexShader: 'attribute vec4 a, b; uniform float uPx; varying vec2 u; varying vec4 c; void main(){ u = position.xy + 0.5; c = b; vec4 v = viewMatrix * vec4(a.xyz, 1.0); v.xy += position.xy * vec2(a.w, 6.0) * uPx * -v.z; gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 u; varying vec4 c; void main(){ float e = min(u.y, 1.0 - u.y), x = min(u.x, 1.0 - u.x); float in_ = step(0.20, e), lit = step(u.x, c.w); vec3 k = mix(vec3(0.10, 0.08, 0.16), mix(vec3(0.24, 0.20, 0.32), c.rgb, lit), in_); gl_FragColor = vec4(k, mix(0.55, 0.95, in_) * smoothstep(0.0, 0.02, x)); }' })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; scene.add(this.mesh); this.n = 0;
  }
  begin() { this.n = 0; }
  put(x, y, z, k, col, wide) { if (this.n >= MAX) return; const i = this.n++; this.a.setXYZW(i, x, y, z, wide); this.b.setXYZW(i, col[0], col[1], col[2], Math.max(0, k)); }
  end() { this.mesh.geometry.instanceCount = this.n; this.a.needsUpdate = this.b.needsUpdate = true; }
  clear() { this.n = 0; this.end(); }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
