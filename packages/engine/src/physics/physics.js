// ningine/physics — self-made 3D rigid body dynamics: boxes & spheres, heightfield ground (multi-surface),
// SAT + face clipping manifolds, sequential-impulse solver with warm starting, sleeping, fluids, queries.
import * as THREE from 'three';

let _id = 1;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion();

export class Body {
  /** opts: shape 'box'|'sphere', half:[x,y,z] | radius, mass (0 = static), pos, quat, friction, restitution, density-ish 'buoyancy' */
  constructor(o) {
    this.id = _id++; this.shape = o.shape || 'box';
    this.half = o.half ? o.half.slice() : [o.radius, o.radius, o.radius]; this.radius = o.radius ?? Math.hypot(...this.half);
    this.pos = new THREE.Vector3(...(o.pos || [0, 0, 0])); this.quat = o.quat ? o.quat.clone() : new THREE.Quaternion();
    this.vel = new THREE.Vector3(); this.ang = new THREE.Vector3();
    this.friction = o.friction ?? 0.7; this.restitution = o.restitution ?? 0.1; this.linDamp = o.linDamp ?? 0.05; this.angDamp = o.angDamp ?? 0.2; this.rollDamp = o.rollDamp ?? 0;
    this.buoyancy = o.buoyancy ?? 0.5; this.gravityScale = o.gravityScale ?? 1;
    this.setMass(o.mass ?? 1);
    this.sleeping = false; this.sleepT = 0; this.canSleep = o.canSleep ?? true; this.user = o.user || null; this.group = o.group ?? 1; this.mask = o.mask ?? 0xffff;
    this.R = new Float32Array(9); this.inFluid = 0; this.wetDepth = 0; this.grounded = false; this.removed = false; this.sensor = !!o.sensor; this.maxImpact = 0;
    this._samples = null; this.updateRot();
  }
  setMass(m) {
    this.mass = m; this.invMass = m > 0 ? 1 / m : 0; const [x, y, z] = this.half;
    if (m <= 0) this.invI = [0, 0, 0];
    else if (this.shape === 'sphere') { const i = 1 / (0.4 * m * this.radius * this.radius); this.invI = [i, i, i]; }
    else this.invI = [3 / (m * (y * y + z * z)), 3 / (m * (x * x + z * z)), 3 / (m * (x * x + y * y))];
  }
  updateRot() {
    const q = this.quat, x = q.x, y = q.y, z = q.z, w = q.w, R = this.R;
    R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y - z * w); R[2] = 2 * (x * z + y * w);
    R[3] = 2 * (x * y + z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z - x * w);
    R[6] = 2 * (x * z - y * w); R[7] = 2 * (y * z + x * w); R[8] = 1 - 2 * (x * x + y * y);
  }
  /** world-space inverse inertia applied to vector (x,y,z) → out array */
  applyInvI(x, y, z, out) {
    const R = this.R, I = this.invI, lx = (R[0] * x + R[3] * y + R[6] * z) * I[0], ly = (R[1] * x + R[4] * y + R[7] * z) * I[1], lz = (R[2] * x + R[5] * y + R[8] * z) * I[2];
    out[0] = R[0] * lx + R[1] * ly + R[2] * lz; out[1] = R[3] * lx + R[4] * ly + R[5] * lz; out[2] = R[6] * lx + R[7] * ly + R[8] * lz;
  }
  wake() { this.sleeping = false; this.sleepT = 0; }
  applyImpulse(ix, iy, iz, px, py, pz) {
    if (this.invMass === 0) return; this.wake();
    this.vel.x += ix * this.invMass; this.vel.y += iy * this.invMass; this.vel.z += iz * this.invMass;
    if (px !== undefined) { const rx = px - this.pos.x, ry = py - this.pos.y, rz = pz - this.pos.z; this.applyInvI(ry * iz - rz * iy, rz * ix - rx * iz, rx * iy - ry * ix, _t3); this.ang.x += _t3[0]; this.ang.y += _t3[1]; this.ang.z += _t3[2]; }
  }
  velAt(px, py, pz, out) { const rx = px - this.pos.x, ry = py - this.pos.y, rz = pz - this.pos.z, a = this.ang; out[0] = this.vel.x + a.y * rz - a.z * ry; out[1] = this.vel.y + a.z * rx - a.x * rz; out[2] = this.vel.z + a.x * ry - a.y * rx; return out; }
  /** local sample points used against the heightfield */
  samples() {
    if (this._samples) return this._samples; const [x, y, z] = this.half, s = [];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) s.push([sx * x, sy * y, sz * z]);
    const long = Math.max(x, y, z);
    if (long > 0.9) { const ax = x === long ? 0 : y === long ? 1 : 2, n = Math.ceil(long / 0.7); for (let i = 1; i < n; i++) { const t = -long + (2 * long * i) / n; for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = [0, 0, 0]; p[ax] = t; p[(ax + 1) % 3] = a * this.half[(ax + 1) % 3]; p[(ax + 2) % 3] = b * this.half[(ax + 2) % 3]; s.push(p); } } }
    return (this._samples = s);
  }
  toWorld(l, out) { const R = this.R, p = this.pos; out[0] = p.x + R[0] * l[0] + R[1] * l[1] + R[2] * l[2]; out[1] = p.y + R[3] * l[0] + R[4] * l[1] + R[5] * l[2]; out[2] = p.z + R[6] * l[0] + R[7] * l[1] + R[8] * l[2]; return out; }
  toLocal(x, y, z, out) { const R = this.R, dx = x - this.pos.x, dy = y - this.pos.y, dz = z - this.pos.z; out[0] = R[0] * dx + R[3] * dy + R[6] * dz; out[1] = R[1] * dx + R[4] * dy + R[7] * dz; out[2] = R[2] * dx + R[5] * dy + R[8] * dz; return out; }
  get speed() { return this.vel.length(); }
  /** top y of the body's world AABB */
  topY() { const R = this.R, h = this.half; return this.pos.y + (this.shape === 'sphere' ? this.radius : Math.abs(R[3]) * h[0] + Math.abs(R[4]) * h[1] + Math.abs(R[5]) * h[2]); }
}
const _t3 = [0, 0, 0], _t3b = [0, 0, 0], _w = [0, 0, 0], _w2 = [0, 0, 0];

export class PhysicsWorld {
  constructor({ ground = null, gravity = -22 } = {}) {
    this.bodies = []; this.ground = ground; this.gravity = gravity; this.contacts = []; this.cache = new Map(); this.iterations = 8;
    this.fluid = null; // {levelFn(x,z), flowFn(x,z,out[2]), drag}
    this.killY = -60; this.onImpact = null; this.onKill = null; this.windFn = null; this._pool = []; this.stats = { contacts: 0, awake: 0 };
  }
  add(b) { this.bodies.push(b); return b; }
  remove(b) { b.removed = true; const i = this.bodies.indexOf(b); if (i >= 0) this.bodies.splice(i, 1); }
  clear() { this.bodies.length = 0; this.cache.clear(); }

  step(h) {
    const B = this.bodies, g = this.gravity; let awake = 0;
    // integrate forces
    for (let i = 0; i < B.length; i++) {
      const b = B[i]; if (b.invMass === 0 || b.sleeping) continue; awake++;
      b.vel.y += g * b.gravityScale * h;
      if (this.fluid) this._fluid(b, h);
      if (this.windFn) this.windFn(b, h);
      const ld = Math.exp(-b.linDamp * h), ad = Math.exp(-(b.angDamp + (b.grounded ? b.rollDamp : 0)) * h); b.vel.multiplyScalar(ld); b.ang.multiplyScalar(ad);
      b.grounded = false; b.maxImpact = 0;
    }
    this.stats.awake = awake;
    // contacts
    const C = this.contacts; for (let i = 0; i < C.length; i++) this._pool.push(C[i]); C.length = 0;
    for (let i = 0; i < B.length; i++) {
      const a = B[i]; if (a.sensor) continue;
      if (a.invMass > 0 && !a.sleeping && this.ground) this._groundContacts(a);
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j]; if (b.sensor) continue;
        if ((a.invMass === 0 || a.sleeping) && (b.invMass === 0 || b.sleeping)) continue;
        if (!(a.mask & b.group) || !(b.mask & a.group)) continue;
        const rr = a.radius + b.radius, dx = a.pos.x - b.pos.x, dy = a.pos.y - b.pos.y, dz = a.pos.z - b.pos.z;
        if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
        const n0 = C.length;
        if (a.shape === 'sphere') { if (b.shape === 'sphere') this._sphereSphere(a, b); else this._sphereBox(a, b, false); }
        else if (b.shape === 'sphere') this._sphereBox(b, a, true); else this._boxBox(a, b);
        if (C.length > n0) { // wake sleepers hit by something moving
          if (a.sleeping && b.invMass > 0 && b.vel.lengthSq() + b.ang.lengthSq() > 0.25) a.wake(); if (b.sleeping && a.invMass > 0 && a.vel.lengthSq() + a.ang.lengthSq() > 0.25) b.wake();
        }
      }
    }
    this.stats.contacts = C.length;
    this._prepare(h);
    for (let it = 0; it < this.iterations; it++) for (let i = 0; i < C.length; i++) this._solve(C[i]);
    // store impulses for warm start + impact report
    this.cache.clear();
    for (let i = 0; i < C.length; i++) {
      const c = C[i]; let arr = this.cache.get(c.key); if (!arr) this.cache.set(c.key, (arr = []));
      arr.push(c.la[0], c.la[1], c.la[2], c.jn, c.jt1, c.jt2);
      if (c.jn > 0) { if (c.a.maxImpact < c.jn) c.a.maxImpact = c.jn; if (c.b && c.b.maxImpact < c.jn) c.b.maxImpact = c.jn; if (this.onImpact && c.jn > c.impactTh) this.onImpact(c.a, c.b, c.jn, c.p, c.n, c.vn0); }
    }
    // integrate positions + sleep
    for (let i = B.length - 1; i >= 0; i--) {
      const b = B[i]; if (b.invMass === 0 || b.sleeping) continue;
      b.pos.addScaledVector(b.vel, h);
      const a = b.ang, al = a.length();
      if (al > 1e-6) { _q.setFromAxisAngle(_v1.copy(a).multiplyScalar(1 / al), Math.min(al, 25) * h); b.quat.premultiply(_q).normalize(); }
      b.updateRot();
      const e = b.vel.lengthSq() + a.lengthSq() * 0.3;
      if (b.canSleep && e < 0.06 && (b.grounded || b.inFluid > 0.3)) { b.sleepT += h; if (b.sleepT > 0.7) { b.sleeping = true; b.vel.set(0, 0, 0); b.ang.set(0, 0, 0); } } else b.sleepT = 0;
      if (b.pos.y < this.killY) { if (this.onKill) this.onKill(b); else this.remove(b); }
    }
  }
  _fluid(b, h) {
    const f = this.fluid, lv = f.levelFn(b.pos.x, b.pos.z); b.inFluid = 0; b.wetDepth = 0; if (lv < -1e8) return;
    const r = b.shape === 'sphere' ? b.radius : Math.min(b.radius, Math.max(b.half[1], 0.3)), sub = Math.min(1, Math.max(0, (lv - (b.pos.y - r)) / (2 * r))); if (sub <= 0) return;
    b.inFluid = sub; b.wetDepth = Math.min(2 * r, lv - (b.pos.y - r));   // how far up it stands in the liquid, in metres
    b.vel.y += -this.gravity * b.buoyancy * 2 * sub * h; const dr = Math.exp(-(f.drag ?? 2.2) * sub * h); b.vel.multiplyScalar(dr); b.ang.multiplyScalar(dr);
    if (f.flowFn) { f.flowFn(b.pos.x, b.pos.z, _t3); const k = Math.min(1, 1.5 * sub * h); b.vel.x += (_t3[0] - b.vel.x) * k; b.vel.z += (_t3[1] - b.vel.z) * k; }
  }
  _contact(a, b, px, py, pz, nx, ny, nz, depth) {
    // normal points from b (or ground) into a
    const c = this._pool.pop() || { p: [0, 0, 0], n: [0, 0, 0], la: [0, 0, 0], ra: [0, 0, 0], rb: [0, 0, 0], t1: [0, 0, 0], t2: [0, 0, 0] };
    c.a = a; c.b = b; c.p[0] = px; c.p[1] = py; c.p[2] = pz; c.n[0] = nx; c.n[1] = ny; c.n[2] = nz; c.depth = depth; c.jn = c.jt1 = c.jt2 = 0;
    c.key = b ? a.id * 100003 + b.id : a.id; a.toLocal(px, py, pz, c.la);
    this.contacts.push(c); return c;
  }
  _groundContacts(a) {
    const G = this.ground, p = a.pos;
    if (a.shape === 'sphere') {
      const s = G.below(p.x, p.y, p.z, a.radius * 0.9); if (!s) return; const hgt = G.y; s.normalAt(p.x, p.z, _n);
      const d = (p.y - hgt) * _n.y, pen = a.radius - d; if (pen > -0.02) { const c = this._contact(a, null, p.x - _n.x * a.radius, p.y - _n.y * a.radius, p.z - _n.z * a.radius, _n.x, _n.y, _n.z, pen); c.surf = s; a.grounded = true; }
      return;
    }
    const S = a.samples(); let found = 0;
    for (let i = 0; i < S.length; i++) {
      a.toWorld(S[i], _w); const s = G.below(_w[0], Math.max(_w[1], p.y - 0.2), _w[2], 0.9); if (!s) continue; const hgt = G.y;
      if (_w[1] > hgt + 0.03) continue; s.normalAt(_w[0], _w[2], _n);
      const pen = (hgt - _w[1]) * _n.y; if (pen > (s.thickness < 1e8 ? s.thickness : 3)) continue;
      const c = this._contact(a, null, _w[0], _w[1], _w[2], _n.x, _n.y, _n.z, pen); c.surf = s; found++;
    }
    if (found) a.grounded = true;
  }
  _sphereSphere(a, b) {
    const dx = a.pos.x - b.pos.x, dy = a.pos.y - b.pos.y, dz = a.pos.z - b.pos.z, d = Math.hypot(dx, dy, dz), pen = a.radius + b.radius - d; if (pen <= 0) return;
    const far = d > 1e-6, nx = far ? dx / d : 0, ny = far ? dy / d : 1, nz = far ? dz / d : 0;   // (two spheres in the very same place have no line between them: one is pushed up out of the other)
    this._contact(a, b, a.pos.x - nx * a.radius, a.pos.y - ny * a.radius, a.pos.z - nz * a.radius, nx, ny, nz, pen); if (ny > 0.5) a.grounded = true; if (ny < -0.5) b.grounded = true;
  }
  _sphereBox(s, bx, flip) {
    bx.toLocal(s.pos.x, s.pos.y, s.pos.z, _t3); const h = bx.half;
    const cx = Math.max(-h[0], Math.min(h[0], _t3[0])), cy = Math.max(-h[1], Math.min(h[1], _t3[1])), cz = Math.max(-h[2], Math.min(h[2], _t3[2]));
    let lx = _t3[0] - cx, ly = _t3[1] - cy, lz = _t3[2] - cz, d = Math.hypot(lx, ly, lz), pen;
    if (d > 1e-6) { pen = s.radius - d; if (pen <= 0) return; lx /= d; ly /= d; lz /= d; }
    else { // centre inside: push out through nearest face
      const ex = h[0] - Math.abs(_t3[0]), ey = h[1] - Math.abs(_t3[1]), ez = h[2] - Math.abs(_t3[2]); lx = ly = lz = 0;
      if (ex < ey && ex < ez) { lx = Math.sign(_t3[0]) || 1; pen = ex + s.radius; } else if (ey < ez) { ly = Math.sign(_t3[1]) || 1; pen = ey + s.radius; } else { lz = Math.sign(_t3[2]) || 1; pen = ez + s.radius; }
    }
    const R = bx.R, nx = R[0] * lx + R[1] * ly + R[2] * lz, ny = R[3] * lx + R[4] * ly + R[5] * lz, nz = R[6] * lx + R[7] * ly + R[8] * lz; // from box to sphere
    const px = s.pos.x - nx * s.radius, py = s.pos.y - ny * s.radius, pz = s.pos.z - nz * s.radius;
    // contact convention: (a,b) with normal from b into a. choose a = sphere
    this._contact(s, bx, px, py, pz, nx, ny, nz, pen); if (ny > 0.5) s.grounded = true; if (ny < -0.5) bx.grounded = true;
  }
  _boxBox(A, B) {
    const RA = A.R, RB = B.R, ha = A.half, hb = B.half, tx = B.pos.x - A.pos.x, ty = B.pos.y - A.pos.y, tz = B.pos.z - A.pos.z;
    // axes as columns
    const ax = (R, i) => [R[i], R[3 + i], R[6 + i]];
    const AA = [ax(RA, 0), ax(RA, 1), ax(RA, 2)], BB = [ax(RB, 0), ax(RB, 1), ax(RB, 2)];
    const Cm = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], Ab = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { Cm[i][j] = AA[i][0] * BB[j][0] + AA[i][1] * BB[j][1] + AA[i][2] * BB[j][2]; Ab[i][j] = Math.abs(Cm[i][j]) + 1e-6; }
    const tA = [tx * AA[0][0] + ty * AA[0][1] + tz * AA[0][2], tx * AA[1][0] + ty * AA[1][1] + tz * AA[1][2], tx * AA[2][0] + ty * AA[2][1] + tz * AA[2][2]];
    let bestS = -1e9, bestAxis = -1, bestN = null, sgn = 1;
    for (let i = 0; i < 3; i++) { const s = Math.abs(tA[i]) - (ha[i] + hb[0] * Ab[i][0] + hb[1] * Ab[i][1] + hb[2] * Ab[i][2]); if (s > 0) return; if (s > bestS) { bestS = s; bestAxis = i; } }
    for (let j = 0; j < 3; j++) { const tb = tA[0] * Cm[0][j] + tA[1] * Cm[1][j] + tA[2] * Cm[2][j], s = Math.abs(tb) - (hb[j] + ha[0] * Ab[0][j] + ha[1] * Ab[1][j] + ha[2] * Ab[2][j]); if (s > 0) return; if (s > bestS + 0.003) { bestS = s; bestAxis = 3 + j; } }
    let edgeS = -1e9, ei = -1, ej = -1, en = null;
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      let lx = AA[i][1] * BB[j][2] - AA[i][2] * BB[j][1], ly = AA[i][2] * BB[j][0] - AA[i][0] * BB[j][2], lz = AA[i][0] * BB[j][1] - AA[i][1] * BB[j][0]; const ll = Math.hypot(lx, ly, lz); if (ll < 0.05) continue; lx /= ll; ly /= ll; lz /= ll;
      const ra = ha[0] * Math.abs(lx * AA[0][0] + ly * AA[0][1] + lz * AA[0][2]) + ha[1] * Math.abs(lx * AA[1][0] + ly * AA[1][1] + lz * AA[1][2]) + ha[2] * Math.abs(lx * AA[2][0] + ly * AA[2][1] + lz * AA[2][2]);
      const rb = hb[0] * Math.abs(lx * BB[0][0] + ly * BB[0][1] + lz * BB[0][2]) + hb[1] * Math.abs(lx * BB[1][0] + ly * BB[1][1] + lz * BB[1][2]) + hb[2] * Math.abs(lx * BB[2][0] + ly * BB[2][1] + lz * BB[2][2]);
      const td = tx * lx + ty * ly + tz * lz, s = Math.abs(td) - (ra + rb); if (s > 0) return;
      if (s > edgeS) { edgeS = s; ei = i; ej = j; en = td < 0 ? [-lx, -ly, -lz] : [lx, ly, lz]; }
    }
    if (ei >= 0 && edgeS > bestS * 0.92 + 0.012) {
      // edge–edge: closest points of the two supporting edges. en points A→B
      const pa = [A.pos.x, A.pos.y, A.pos.z], pb = [B.pos.x, B.pos.y, B.pos.z];
      for (let k = 0; k < 3; k++) { if (k !== ei) { const s = (en[0] * AA[k][0] + en[1] * AA[k][1] + en[2] * AA[k][2]) > 0 ? ha[k] : -ha[k]; pa[0] += AA[k][0] * s; pa[1] += AA[k][1] * s; pa[2] += AA[k][2] * s; } if (k !== ej) { const s = (en[0] * BB[k][0] + en[1] * BB[k][1] + en[2] * BB[k][2]) > 0 ? -hb[k] : hb[k]; pb[0] += BB[k][0] * s; pb[1] += BB[k][1] * s; pb[2] += BB[k][2] * s; } }
      const u = AA[ei], v = BB[ej], wx = pa[0] - pb[0], wy = pa[1] - pb[1], wz = pa[2] - pb[2], b = u[0] * v[0] + u[1] * v[1] + u[2] * v[2], d = u[0] * wx + u[1] * wy + u[2] * wz, e = v[0] * wx + v[1] * wy + v[2] * wz, den = 1 - b * b || 1e-6;
      const sc = Math.max(-ha[ei], Math.min(ha[ei], (b * e - d) / den)), tc = Math.max(-hb[ej], Math.min(hb[ej], (e - b * d) / den));
      const px = (pa[0] + u[0] * sc + pb[0] + v[0] * tc) / 2, py = (pa[1] + u[1] * sc + pb[1] + v[1] * tc) / 2, pz = (pa[2] + u[2] * sc + pb[2] + v[2] * tc) / 2;
      this._contact(A, B, px, py, pz, -en[0], -en[1], -en[2], -edgeS); return;
    }
    // face contact: reference box Rf, incident box If
    const refA = bestAxis < 3, Rf = refA ? A : B, If = refA ? B : A, RR = refA ? AA : BB, II = refA ? BB : AA, hr = refA ? ha : hb, hi = refA ? hb : ha, ri = refA ? bestAxis : bestAxis - 3;
    const dirx = refA ? tx : -tx, diry = refA ? ty : -ty, dirz = refA ? tz : -tz;
    const sg = dirx * RR[ri][0] + diry * RR[ri][1] + dirz * RR[ri][2] > 0 ? 1 : -1, nx = RR[ri][0] * sg, ny = RR[ri][1] * sg, nz = RR[ri][2] * sg; // ref → incident
    // incident face: most anti-parallel
    let ii = 0, mind = 1e9, isg = 1; for (let k = 0; k < 3; k++) { const d = nx * II[k][0] + ny * II[k][1] + nz * II[k][2]; if (-Math.abs(d) < mind) { mind = -Math.abs(d); ii = k; isg = d > 0 ? -1 : 1; } }
    const i1 = (ii + 1) % 3, i2 = (ii + 2) % 3, icx = If.pos.x + II[ii][0] * hi[ii] * isg, icy = If.pos.y + II[ii][1] * hi[ii] * isg, icz = If.pos.z + II[ii][2] * hi[ii] * isg;
    let poly = [];
    for (const [s1, s2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) poly.push([icx + II[i1][0] * hi[i1] * s1 + II[i2][0] * hi[i2] * s2, icy + II[i1][1] * hi[i1] * s1 + II[i2][1] * hi[i2] * s2, icz + II[i1][2] * hi[i1] * s1 + II[i2][2] * hi[i2] * s2]);
    // clip against reference side planes
    const r1 = (ri + 1) % 3, r2 = (ri + 2) % 3, rc = Rf.pos;
    for (const [axis, hh] of [[RR[r1], hr[r1]], [RR[r2], hr[r2]]]) for (const s of [1, -1]) {
      const out = [], n = poly.length; if (!n) break;
      for (let k = 0; k < n; k++) {
        const p = poly[k], q = poly[(k + 1) % n];
        const dp = ((p[0] - rc.x) * axis[0] + (p[1] - rc.y) * axis[1] + (p[2] - rc.z) * axis[2]) * s - hh, dq = ((q[0] - rc.x) * axis[0] + (q[1] - rc.y) * axis[1] + (q[2] - rc.z) * axis[2]) * s - hh;
        if (dp <= 0) out.push(p);
        if (dp * dq < 0) { const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]); }
      }
      poly = out;
    }
    // keep points below reference face
    const pts = [];
    for (const p of poly) { const d = (p[0] - rc.x) * nx + (p[1] - rc.y) * ny + (p[2] - rc.z) * nz - hr[ri]; if (d <= 0.01) pts.push([p[0], p[1], p[2], -d]); }
    let keep = pts;
    if (pts.length > 4) { // manifold reduction
      let d0 = 0; for (let k = 1; k < pts.length; k++) if (pts[k][3] > pts[d0][3]) d0 = k; const P0 = pts[d0];
      let d1 = -1, far = -1; for (let k = 0; k < pts.length; k++) { const d = (pts[k][0] - P0[0]) ** 2 + (pts[k][1] - P0[1]) ** 2 + (pts[k][2] - P0[2]) ** 2; if (d > far) { far = d; d1 = k; } } const P1 = pts[d1];
      let d2 = -1, d3 = -1, mx = 0, mn = 0; const ex = P1[0] - P0[0], ey = P1[1] - P0[1], ez = P1[2] - P0[2];
      for (let k = 0; k < pts.length; k++) { if (k === d0 || k === d1) continue; const fx = pts[k][0] - P0[0], fy = pts[k][1] - P0[1], fz = pts[k][2] - P0[2]; const ar = (ey * fz - ez * fy) * nx + (ez * fx - ex * fz) * ny + (ex * fy - ey * fx) * nz; if (ar > mx) { mx = ar; d2 = k; } if (ar < mn) { mn = ar; d3 = k; } }
      keep = [P0, P1]; if (d2 >= 0) keep.push(pts[d2]); if (d3 >= 0) keep.push(pts[d3]);
    }
    // contact normal must point from b into a (b=B, a=A): if ref is A, n points A→B so flip
    const fx = refA ? -nx : nx, fy = refA ? -ny : ny, fz = refA ? -nz : nz;
    for (const p of keep) this._contact(A, B, p[0], p[1], p[2], fx, fy, fz, p[3]);
    if (fy > 0.5) A.grounded = true; else if (fy < -0.5) B.grounded = true;
  }
  _prepare(h) {
    const C = this.contacts;
    for (let i = 0; i < C.length; i++) {
      const c = C[i], a = c.a, b = c.b, n = c.n, p = c.p;
      c.ra[0] = p[0] - a.pos.x; c.ra[1] = p[1] - a.pos.y; c.ra[2] = p[2] - a.pos.z;
      const bs = b && !b.sleeping && b.invMass > 0; c.bDyn = bs; const as = !a.sleeping && a.invMass > 0; c.aDyn = as;
      if (b) { c.rb[0] = p[0] - b.pos.x; c.rb[1] = p[1] - b.pos.y; c.rb[2] = p[2] - b.pos.z; }
      // tangents
      const t1 = c.t1, t2 = c.t2; if (Math.abs(n[1]) < 0.9) { const l = Math.hypot(n[2], n[0]); t1[0] = n[2] / l; t1[1] = 0; t1[2] = -n[0] / l; } else { const l = Math.hypot(n[1], n[2]); t1[0] = 0; t1[1] = n[2] / l; t1[2] = -n[1] / l; }
      t2[0] = n[1] * t1[2] - n[2] * t1[1]; t2[1] = n[2] * t1[0] - n[0] * t1[2]; t2[2] = n[0] * t1[1] - n[1] * t1[0];
      c.mn = this._effMass(c, n); c.mt1 = this._effMass(c, t1); c.mt2 = this._effMass(c, t2);
      c.mu = b ? Math.sqrt(a.friction * b.friction) : a.friction * (c.surf && c.surf.friction !== undefined ? c.surf.friction : 1);
      const vn = this._relVel(c, n); c.vn0 = vn; const e = b ? Math.max(a.restitution, b.restitution) : a.restitution;
      c.bias = Math.min(4, (0.2 / h) * Math.max(c.depth - 0.012, 0)) + (vn < -1.5 ? -e * vn : 0);
      c.impactTh = 0.6 * (a.mass || 1);
      // warm start
      const arr = this.cache.get(c.key);
      if (arr) { let best = 0.03, bi = -1; for (let k = 0; k < arr.length; k += 6) { const d = (arr[k] - c.la[0]) ** 2 + (arr[k + 1] - c.la[1]) ** 2 + (arr[k + 2] - c.la[2]) ** 2; if (d < best) { best = d; bi = k; } }
        if (bi >= 0) { c.jn = arr[bi + 3] * 0.85; c.jt1 = arr[bi + 4] * 0.85; c.jt2 = arr[bi + 5] * 0.85; this._apply(c, n[0] * c.jn + t1[0] * c.jt1 + t2[0] * c.jt2, n[1] * c.jn + t1[1] * c.jt1 + t2[1] * c.jt2, n[2] * c.jn + t1[2] * c.jt1 + t2[2] * c.jt2); } }
    }
  }
  _effMass(c, d) {
    const a = c.a, b = c.b; let k = 0;
    if (c.aDyn) { const r = c.ra, cx = r[1] * d[2] - r[2] * d[1], cy = r[2] * d[0] - r[0] * d[2], cz = r[0] * d[1] - r[1] * d[0]; a.applyInvI(cx, cy, cz, _t3); k += a.invMass + (_t3[0] * cx + _t3[1] * cy + _t3[2] * cz); }
    if (c.bDyn) { const r = c.rb, cx = r[1] * d[2] - r[2] * d[1], cy = r[2] * d[0] - r[0] * d[2], cz = r[0] * d[1] - r[1] * d[0]; b.applyInvI(cx, cy, cz, _t3); k += b.invMass + (_t3[0] * cx + _t3[1] * cy + _t3[2] * cz); }
    return k > 0 ? 1 / k : 0;
  }
  _relVel(c, d) {
    const a = c.a, b = c.b, ra = c.ra; let vx = a.vel.x + a.ang.y * ra[2] - a.ang.z * ra[1], vy = a.vel.y + a.ang.z * ra[0] - a.ang.x * ra[2], vz = a.vel.z + a.ang.x * ra[1] - a.ang.y * ra[0];
    if (b) { const rb = c.rb; vx -= b.vel.x + b.ang.y * rb[2] - b.ang.z * rb[1]; vy -= b.vel.y + b.ang.z * rb[0] - b.ang.x * rb[2]; vz -= b.vel.z + b.ang.x * rb[1] - b.ang.y * rb[0]; }
    return vx * d[0] + vy * d[1] + vz * d[2];
  }
  _apply(c, ix, iy, iz) {
    const a = c.a, b = c.b;
    if (c.aDyn) { a.vel.x += ix * a.invMass; a.vel.y += iy * a.invMass; a.vel.z += iz * a.invMass; const r = c.ra; a.applyInvI(r[1] * iz - r[2] * iy, r[2] * ix - r[0] * iz, r[0] * iy - r[1] * ix, _t3); a.ang.x += _t3[0]; a.ang.y += _t3[1]; a.ang.z += _t3[2]; }
    if (c.bDyn) { b.vel.x -= ix * b.invMass; b.vel.y -= iy * b.invMass; b.vel.z -= iz * b.invMass; const r = c.rb; b.applyInvI(r[1] * iz - r[2] * iy, r[2] * ix - r[0] * iz, r[0] * iy - r[1] * ix, _t3); b.ang.x -= _t3[0]; b.ang.y -= _t3[1]; b.ang.z -= _t3[2]; }
  }
  _solve(c) {
    const n = c.n;
    let dj = (-this._relVel(c, n) + c.bias) * c.mn; const j0 = c.jn; c.jn = Math.max(0, j0 + dj); dj = c.jn - j0; if (dj !== 0) this._apply(c, n[0] * dj, n[1] * dj, n[2] * dj);
    const mx = c.mu * c.jn;
    let d1 = -this._relVel(c, c.t1) * c.mt1; const o1 = c.jt1; c.jt1 = Math.max(-mx, Math.min(mx, o1 + d1)); d1 = c.jt1 - o1; if (d1 !== 0) this._apply(c, c.t1[0] * d1, c.t1[1] * d1, c.t1[2] * d1);
    let d2 = -this._relVel(c, c.t2) * c.mt2; const o2 = c.jt2; c.jt2 = Math.max(-mx, Math.min(mx, o2 + d2)); d2 = c.jt2 - o2; if (d2 !== 0) this._apply(c, c.t2[0] * d2, c.t2[1] * d2, c.t2[2] * d2);
  }
  // ── queries & helpers ──
  /** radial impulse (explosions, gusts). strength = impulse at centre for mass 1 */
  explode(x, y, z, radius, strength, lift = 0.5) {
    for (const b of this.bodies) {
      if (b.invMass === 0) continue; const dx = b.pos.x - x, dy = b.pos.y - y, dz = b.pos.z - z, d = Math.hypot(dx, dy, dz); if (d > radius + b.radius) continue;
      const k = strength * Math.max(0, 1 - d / (radius + b.radius)) * Math.min(b.mass, 3), il = 1 / (d || 1);
      b.applyImpulse(dx * il * k, (dy * il + lift) * k, dz * il * k, b.pos.x - dx * 0.2, b.pos.y - 0.2, b.pos.z - dz * 0.2);
    }
  }
  overlapSphere(x, y, z, r, cb) { for (let i = 0; i < this.bodies.length; i++) { const b = this.bodies[i], rr = r + b.radius, dx = b.pos.x - x, dy = b.pos.y - y, dz = b.pos.z - z; if (dx * dx + dy * dy + dz * dz < rr * rr) cb(b); } }
  /** exact-ish closest distance from point to body surface (negative inside); writes outward normal to out */
  pointDist(b, x, y, z, out) {
    if (b.shape === 'sphere') { const dx = x - b.pos.x, dy = y - b.pos.y, dz = z - b.pos.z, d = Math.hypot(dx, dy, dz) || 1e-6; out[0] = dx / d; out[1] = dy / d; out[2] = dz / d; return d - b.radius; }
    b.toLocal(x, y, z, _t3b); const h = b.half, cx = Math.max(-h[0], Math.min(h[0], _t3b[0])), cy = Math.max(-h[1], Math.min(h[1], _t3b[1])), cz = Math.max(-h[2], Math.min(h[2], _t3b[2]));
    let lx = _t3b[0] - cx, ly = _t3b[1] - cy, lz = _t3b[2] - cz, d = Math.hypot(lx, ly, lz), res;
    if (d > 1e-6) { lx /= d; ly /= d; lz /= d; res = d; }
    else { const ex = h[0] - Math.abs(_t3b[0]), ey = h[1] - Math.abs(_t3b[1]), ez = h[2] - Math.abs(_t3b[2]); lx = ly = lz = 0; if (ex < ey && ex < ez) { lx = Math.sign(_t3b[0]) || 1; res = -ex; } else if (ey < ez) { ly = Math.sign(_t3b[1]) || 1; res = -ey; } else { lz = Math.sign(_t3b[2]) || 1; res = -ez; } }
    const R = b.R; out[0] = R[0] * lx + R[1] * ly + R[2] * lz; out[1] = R[3] * lx + R[4] * ly + R[5] * lz; out[2] = R[6] * lx + R[7] * ly + R[8] * lz; return res;
  }
  /** ray vs bodies. returns {body, t, point} or null. filter(body) optional */
  raycast(o, d, maxT = 500, filter = null, grow = 0) {
    let best = null, bt = maxT;
    for (const b of this.bodies) {
      if (filter && !filter(b)) continue; let t = -1;
      if (b.shape === 'sphere') { const ox = o.x - b.pos.x, oy = o.y - b.pos.y, oz = o.z - b.pos.z, bq = ox * d.x + oy * d.y + oz * d.z, r = b.radius + grow, cq = ox * ox + oy * oy + oz * oz - r * r, disc = bq * bq - cq; if (disc >= 0) { t = -bq - Math.sqrt(disc); if (t < 0) t = -1; } }
      else {
        b.toLocal(o.x, o.y, o.z, _w); const R = b.R, lx = R[0] * d.x + R[3] * d.y + R[6] * d.z, ly = R[1] * d.x + R[4] * d.y + R[7] * d.z, lz = R[2] * d.x + R[5] * d.y + R[8] * d.z, ld = [lx, ly, lz];
        let t0 = 0, t1 = bt, ok = true;
        for (let k = 0; k < 3 && ok; k++) { const hh = b.half[k] + grow; if (Math.abs(ld[k]) < 1e-8) { if (Math.abs(_w[k]) > hh) ok = false; } else { let ta = (-hh - _w[k]) / ld[k], tb = (hh - _w[k]) / ld[k]; if (ta > tb) { const s = ta; ta = tb; tb = s; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) ok = false; } }
        if (ok) t = t0;
      }
      if (t >= 0 && t < bt) { bt = t; best = b; }
    }
    return best ? { body: best, t: bt, point: new THREE.Vector3(o.x + d.x * bt, o.y + d.y * bt, o.z + d.z * bt) } : null;
  }
}
