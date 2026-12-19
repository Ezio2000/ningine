// One opaque batch for the solid parts of a reaction. Crystals grow out of the ground, debris tumbles
// under gravity. Both shrink away instead of fading through objects behind them.
import { THREE, toon } from 'ningine';

const CAP = 192;
export class Facets {
  constructor(ctx) {
    this.active = [];
    this.pose = new THREE.Object3D(); this.color = new THREE.Color();
    const geo = new THREE.OctahedronGeometry(1);
    const m = this.mesh = new THREE.InstancedMesh(geo, toon(ctx.atm, { rim: 0.15, spec: 0.2 }), CAP);
    m.count = 0; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    ctx.particles.group.add(m);
  }
  scatter(rng, x, y, z, n, color, scale = 1) {
    for (let i = 0; i < n && this.active.length < CAP; i++) {
      const a = rng.next() * Math.PI * 2, s = scale * rng.range(1.5, 4.5), h = scale * rng.range(0.1, 0.27);
      this.active.push({ x, y, z, h, w: h * rng.range(0.35, 0.8), a, tilt: rng.range(-1, 1), color,
        vx: s * Math.cos(a), vy: rng.range(2, 5), vz: s * Math.sin(a), spin: rng.range(6, 14),
        t: 0, life: rng.range(0.45, 0.8) });
    }
  }
  grow(rng, x, y, z, r, n, color, o) {
    const yaw = rng.next() * Math.PI * 2;
    for (let i = 0; i < n && this.active.length < CAP; i++) {
      // Staggered seams, not a perimeter. The tallest prisms lead, with smaller splinters behind them.
      const d = (i / n - 0.5) * 2 * r, off = rng.range(-0.35, 0.35) * r;
      const h = (o.h ?? 1.2) * rng.range(0.32, 0.68);
      this.active.push({ x: x + Math.cos(yaw) * d - Math.sin(yaw) * off, y, z: z + Math.sin(yaw) * d + Math.cos(yaw) * off,
        h, w: h * 0.34, a: -yaw, tilt: -0.55 * d / r + rng.range(-0.24, 0.24), color: i % 3 ? color : o.colorEnd ?? color,
        t: -(o.delay ?? 0) - (i / n) * (o.stagger ?? 0.12), life: (o.life ?? 0.8) * rng.range(0.8, 1.2) });
    }
  }
  update(dt) {
    const m = this.mesh, pose = this.pose, A = this.active;
    m.count = 0;
    for (let i = A.length - 1; i >= 0; i--) {
      const a = A[i], t = a.t += dt;
      if (t >= a.life) { A[i] = A[A.length - 1]; A.pop(); continue; }
      if (t <= 0) continue;
      let k = Math.min(1, (a.life - t) / 0.22);
      if (a.spin) {
        pose.position.set(a.x + a.vx * t, a.y + a.vy * t - 9 * t * t, a.z + a.vz * t);
        pose.rotation.set(t * a.spin, a.a, a.tilt + t * a.spin);
      } else {
        k *= 1 - Math.pow(1 - Math.min(1, t / 0.18), 3);
        pose.position.set(a.x, a.y + a.h * k * 0.72, a.z);
        pose.rotation.set(0, a.a, a.tilt, 'YXZ');
      }
      pose.scale.set(k * a.w, k * a.h, k * a.w);
      pose.updateMatrix(); m.setMatrixAt(m.count, pose.matrix); m.setColorAt(m.count++, this.color.set(a.color));
    }
    if (m.count) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
  }
  dispose() {
    const m = this.mesh;
    m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose();
  }
}
