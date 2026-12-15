import * as T from "three";
import * as C from "cannon-es";
export { T, C };
export const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
export const ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
export const turn = (a, b, k, dt) =>
  ease(a, a + Math.atan2(Math.sin(b - a), Math.cos(b - a)), k, dt);
export const distance = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);
export class Stage {
  constructor(canvas, width = 12) {
    this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.scene = new T.Scene();
    this.camera = new T.OrthographicCamera(-6, 6, 12, -12, 0.1, 120);
    this.width = width;
    this.camera.position.set(0, 36, 23);
    this.camera.lookAt(0, 0, 0);
    this.scene.add(new T.HemisphereLight(0xfffaff, 0xac95dd, 1.78));
    let sun = new T.DirectionalLight(0xffefce, 2.12);
    sun.position.set(-6, 10, 5);
    this.scene.add(sun);
    this.ratio = Math.min(devicePixelRatio, 2);
    this.resize = () => {
      let { clientWidth: w, clientHeight: h } = canvas;
      this.span = (width * h) / w;
      this.depth = this.span / Math.cos(Math.atan2(23, 36));
      this.camera.top = this.span / 2;
      this.camera.bottom = -this.span / 2;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(
        Math.round(w * this.ratio),
        Math.round(h * this.ratio),
        false,
      );
      this.camera.updateMatrixWorld();
    };
    this.resize();
    new ResizeObserver(this.resize).observe(canvas);
  }
  project(x, y, z) {
    let v = new T.Vector3(x, y, z).project(this.camera);
    return [(v.x + 1) / 2, (1 - v.y) / 2];
  }
  pick(u, v) {
    let ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(u * 2 - 1, 1 - v * 2), this.camera);
    return ray.intersectObject(this.land, false)[0]?.point;
  }
  terrain(height, map) {
    if (this.land) {
      this.scene.remove(this.land);
      this.land.geometry.dispose();
      this.land.material.map.dispose();
      this.land.material.dispose();
    }
    let geo = new T.PlaneGeometry(
      this.width * 1.08,
      this.depth * 1.12,
      100,
      180,
    );
    geo.rotateX(-Math.PI / 2);
    let { position: p, uv } = geo.attributes;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        z = p.getZ(i),
        y = height(x, z);
      p.setY(i, y);
      uv.setXY(
        i,
        0.5 + x / (this.width * 1.035),
        0.5 - (z - (y * 23) / 36) / (this.depth * 1.035),
      );
    }
    map.colorSpace = T.SRGBColorSpace;
    this.land = new T.Mesh(geo, new T.MeshBasicMaterial({ map }));
    this.scene.add(this.land);
  }
  run(step, draw) {
    let last = performance.now(),
      acc = 0,
      frames = 0,
      elapsed = 0;
    const loop = (now) => {
      let dt = clamp((now - last) / 1000, 0, 0.1);
      last = now;
      acc += dt;
      while (acc >= 1 / 60) {
        step(1 / 60);
        acc -= 1 / 60;
      }
      draw(dt, acc * 60);
      this.renderer.render(this.scene, this.camera);
      if ((elapsed += dt) > 2) {
        if (frames < 80 && this.ratio > 1) {
          this.ratio = Math.max(1, this.ratio - 0.25);
          this.resize();
        }
        frames = elapsed = 0;
      }
      frames++;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
export class Dynamics {
  constructor(height) {
    this.height = height;
    this.world = new C.World({
      gravity: new C.Vec3(0, -14, 0),
      allowSleep: true,
    });
    this.world.broadphase = new C.SAPBroadphase(this.world);
    this.world.defaultContactMaterial.restitution = 0.24;
    this.world.defaultContactMaterial.friction = 0.18;
  }
  body(x, z, r, mass, data, options = {}) {
    let body = new C.Body({
      mass,
      position: new C.Vec3(x, this.height(x, z) + r, z),
      shape: new C.Sphere(r),
      linearDamping: 0.35,
      ...options,
    });
    body.data = data;
    body.radius = r;
    this.world.addBody(body);
    return body;
  }
  link(a, b, length = distance(a.position, b.position), force = 40) {
    let joint = new C.DistanceConstraint(a, b, length, force);
    this.world.addConstraint(joint);
    return joint;
  }
  remove(b) {
    for (let j of [...this.world.constraints])
      if (j.bodyA === b || j.bodyB === b) this.world.removeConstraint(j);
    this.world.removeBody(b);
  }
  step(dt) {
    this.world.step(dt);
    for (let b of this.world.bodies) {
      if (!b.mass) continue;
      let p = b.position,
        h = this.height(p.x, p.z) + b.radius;
      if (p.y < h) {
        p.y = h;
        if (b.velocity.y < 0) b.velocity.y *= -0.18;
        if (!b.fixedRotation) {
          let slope = (dx, dz) =>
            (this.height(p.x + dx, p.z + dz) -
              this.height(p.x - dx, p.z - dz)) /
            0.2;
          b.velocity.x -= slope(0.1, 0) * dt * 9;
          b.velocity.z -= slope(0, 0.1) * dt * 9;
          b.angularVelocity.set(
            b.velocity.z / b.radius,
            0,
            -b.velocity.x / b.radius,
          );
        }
      }
    }
  }
}
// Continuous local steering with predictive obstacle avoidance and separation.
export function steer(p, goal, obstacles, peers, side = 1) {
  let x = goal.x - p.x,
    z = goal.z - p.z,
    len = Math.hypot(x, z) || 1;
  x /= len;
  z /= len;
  let a = x,
    b = z;
  for (let o of obstacles) {
    let dx = o.x - p.x,
      dz = o.z - p.z,
      f = dx * x + dz * z,
      c = dx * z - dz * x,
      r = o.clearance || 1.2;
    if (f > -0.25 && f < 2.6 && Math.abs(c) < r) {
      let w =
        (Math.abs(c) < 0.06 ? side : -Math.sign(c)) *
        (1 - Math.abs(c) / r) *
        Math.min(3, 3.4 - f);
      a += z * w;
      b -= x * w;
    }
  }
  for (let q of peers) {
    let d = distance(p, q);
    if (d > 0.001 && d < 1.35) {
      a += ((p.x - q.x) * (1.35 - d)) / d;
      b += ((p.z - q.z) * (1.35 - d)) / d;
    }
  }
  len = Math.hypot(a, b) || 1;
  return { x: a / len, z: b / len };
}
export function canvasMap(paint, n = 256) {
  let c = document.createElement("canvas");
  c.width = c.height = n;
  paint(c.getContext("2d"), n);
  let map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
// Sweep an arbitrary sequence of elliptical cross-sections along a spine.
// row = [height, radius, depth, lateral offset, forward offset, color, joint, blend]
export class Sculpt {
  p = [];
  rgb = [];
  idx = [];
  uv = [];
  j = [];
  w = [];
  sweep(rows, paint, n = 16, bone = 0, warp = 0) {
    let offset = this.p.length / 3;
    rows.forEach(
      (
        [y, r, d = r, x = 0, z = 0, color = paint, joint = bone, mix = 0],
        i,
      ) => {
        for (let k = 0; k <= n; k++) {
          let u = k / n,
            t = (u - 0.5) * Math.PI * 2,
            c = new T.Color(color);
          let s = 1 + warp * Math.sin(t * 5 + i * 0.57);
          this.p.push(x + r * Math.sin(t) * s, y, z + d * Math.cos(t) * s);
          this.rgb.push(c.r, c.g, c.b);
          this.uv.push(u, i / (rows.length - 1));
          this.j.push(joint, bone, 0, 0);
          this.w.push(1 - mix, mix, 0, 0);
          let a = offset + i * (n + 1) + k;
          if (i && k)
            this.idx.push(a - n - 2, a - n - 1, a, a - n - 2, a, a - 1);
        }
      },
    );
    return this;
  }
  geometry() {
    let g = new T.BufferGeometry();
    for (let [name, data, size] of [
      ["position", this.p, 3],
      ["color", this.rgb, 3],
      ["uv", this.uv, 2],
      ["skinWeight", this.w, 4],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(data, size));
    g.setAttribute("skinIndex", new T.Uint16BufferAttribute(this.j, 4));
    g.setIndex(this.idx);
    g.computeVertexNormals();
    return g;
  }
  mesh(opts = {}) {
    return new T.Mesh(
      this.geometry(),
      new T.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.48,
        ...opts,
      }),
    );
  }
}
export function rig(geometry, material, pivots) {
  let mesh = new T.SkinnedMesh(geometry, material),
    bones = [];
  for (let [parent, x, y, z] of pivots) {
    let bone = new T.Bone();
    bone.position.set(x, y, z);
    (bones[parent] || mesh).add(bone);
    bones.push(bone);
  }
  mesh.bind(new T.Skeleton(bones));
  mesh.frustumCulled = false;
  return { mesh, bones };
}
