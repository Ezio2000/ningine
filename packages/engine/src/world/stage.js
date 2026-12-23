// ningine/world/stage — turns a world definition into a living place: surfaces, terrain and island meshes, water, sky, navigation, physics,
// plus the helpers a definition's `decorate` uses to dress it (scatter, grass, props, instanced copies).
// A definition is plain data and functions: {size, seed, theme, height(x,z,ctx), splat(…), islands?, water?, decorate?(stage, ctx), …}.
// The stage knows nothing about what is planted or which game runs on it: looks come in through `opts` and through whoever extends it.
import * as THREE from 'three';
import { Noise, RNG, sat, TAU } from '../core/math.js';
import { toon } from '../render/toon.js';
import { buildSky, buildCloudLayer } from '../render/sky.js';
import { Surface, Ground, terrainMaterial, gridAxis, buildTerrainMesh, buildIslandMesh } from './terrain.js';
import { buildWater } from './water.js';
import { buildGrass, instanced, scatter } from './vegetation.js';
import { NavField } from '../navigation/nav.js';
import { Body, PhysicsWorld } from '../physics/physics.js';
import { surfAt } from './span.js';
import { cullInstances } from './vegetation.js';
import { lerp } from '../core/math.js';

/** what a level's height, splat and mask functions are given */
export const levelCtx = (def, noise) => { const [W, D] = def.size; return { noise, W, D, def, border: (x, z) => Math.hypot(Math.max(Math.abs(x) - W / 2, 0), Math.max(Math.abs(z) - D / 2, 0)) }; };
export class Stage {
  /**
   * host: whoever owns the stage, at least {eng, atm}. opts.groundTexture(kind, palette, seed) → texture, for the four terrain layers of `def.theme.tex`.
   */
  constructor(host, def, opts = {}) {
    this.host = host; this.def = def; this.opts = opts; this.eng = host.eng; this.atm = host.atm; this.root = new THREE.Group(); this.root.name = 'stage';
    this.noise = new Noise(def.seed || 1); this.rng = new RNG((def.seed || 1) * 7919);
    this.W = def.size[0]; this.D = def.size[1]; this.blockers = []; this.staticBodies = []; this.updaters = []; this.grassBenders = [];
    this.turf = [];   // where grass was sown (see grassAt)
    this.build();
  }
  build() {
    const def = this.def, th = def.theme, atm = this.atm, W = this.W, D = this.D, self = this;
    atm.apply(th.atm);
    const ctx = (this.ctx = levelCtx(def, this.noise));
    this.heightFn = (x, z) => def.height(x, z, ctx);
    // ── surfaces ──
    this.surfaces = []; this.walkSurfaces = [];
    const pad = 6;
    this.groundSurf = new Surface({ id: 0, x0: -W / 2 - pad, z0: -D / 2 - pad, w: W + pad * 2, d: D + pad * 2, res: def.meshRes ?? 0.6, heightFn: this.heightFn });   // same sampling as the terrain mesh, so things sit exactly on the drawn ground
    this.groundSurf.friction = def.groundFriction ?? 1;
    if (def.ground !== false) { this.surfaces.push(this.groundSurf); this.walkSurfaces.push(this.groundSurf); }
    this.islands = [];
    for (const isl of def.islands || []) {
      const mask = isl.mask(ctx), hf = (x, z) => isl.height(x, z, ctx);
      const s = new Surface({ id: this.surfaces.length + 1, x0: isl.rect[0], z0: isl.rect[1], w: isl.rect[2], d: isl.rect[3], res: 1, heightFn: hf, maskFn: mask, thickness: isl.thickness ?? 3 });
      s.isl = isl; this.surfaces.push(s); this.walkSurfaces.push(s); this.islands.push(s);
    }
    this.ground = new Ground(this.surfaces, this.groundSurf);
    // ── terrain meshes ──
    const T = th.tex, tex = this.opts.groundTexture, texs = [tex(T[0][0], T[0][1], 1), tex(T[1][0], T[1][1], 2), tex(T[2][0], T[2][1], 3), tex(T[3][0], T[3][1], 4)];
    this.texs = texs;
    this.terrainMat = terrainMaterial(atm, { textures: texs, scales: th.texScales || [0.16, 0.11, 0.18, 0.17], strata: th.strata || [1.5, 0.55], glow: th.glow || [0, 0, 0, 0] });
    const splat = (x, z, y, ny, o) => def.splat(x, z, y, ny, o, ctx), tint = def.tint ? (x, z, y, o) => def.tint(x, z, y, o, ctx) : (x, z, y, o) => { const v = 0.92 + this.noise.n2(x * 0.03, z * 0.03) * 0.12; o[0] = v * 1.02; o[1] = v; o[2] = v * 0.97; };
    if (def.groundMesh !== false) {
      const ext = def.vista ?? 260;
      const tr = def.meshRes ?? 0.6; this.terrain = buildTerrainMesh(this.terrainMat, gridAxis(-W / 2 - pad, W / 2 + pad, tr, ext, 1.2), gridAxis(-D / 2 - pad, D / 2 + pad, tr, ext, 1.2), this.heightFn, splat, tint);
      this.root.add(this.terrain);
    }
    for (const s of this.islands) {
      const isl = s.isl, m = buildIslandMesh(this.terrainMat, s, { depth: isl.depth ?? 12, skirt: isl.skirt ?? 5, flatBottom: isl.flatBottom ?? 0, noise: this.noise, splatFn: (x, z, y, ny, o) => (isl.splat || def.splat)(x, z, y, ny, o, ctx), tintFn: isl.tint ? (x, z, y, o) => { tint(x, z, y, o); o[0] *= isl.tint[0]; o[1] *= isl.tint[1]; o[2] *= isl.tint[2]; } : tint });
      this.root.add(m); s.mesh = m;
    }
    // ── water / lava ──
    this.waters = [];
    for (const w of def.water || []) {
      const base = typeof w.level === 'function' ? (x, z) => w.level(x, z, ctx) : () => w.level;
      const wo = { def: w, kind: w.kind || 'water', offset: 0, frozen: !!w.frozen, holed: null };
      wo.levelFn = (x, z) => base(x, z) + wo.offset;
      const r = w.rect || [-W / 2 - 80, -D / 2 - 80, W + 160, D + 160];
      wo.mesh = buildWater(atm, { x0: r[0], z0: r[1], w: r[2], d: r[3], res: w.res ?? 1.1, levelFn: base, groundFn: this.heightFn, flowFn: w.flow ? (x, z, o) => w.flow(x, z, o, ctx) : null, style: w.style, rise: w.rise ?? 0, frozen: wo.frozen });
      this.root.add(wo.mesh); this.waters.push(wo);
      // frozen over from shore to shore: a sheet lies on all of it, but for the holes in it (`holed(x, z)`: whoever owns the stage says where those are)
      if (wo.frozen) this.ground.crusts.push((x, z) => { const lv = wo.levelFn(x, z); return lv > this.groundSurf.rawHeight(x, z) && !(wo.holed && wo.holed(x, z)) ? lv : -1e9; });
    }
    // ── sky & clouds ──
    this.sky = buildSky(atm, th.sky); this.root.add(this.sky);
    for (const c of th.cloudLayers || []) this.root.add(buildCloudLayer(atm, c));
    // ── decoration ──
    this.tmat = toon(atm, { vertexColors: true, rim: 0.2 });
    this.rockMat = toon(atm, { vertexColors: true, map: texs[1], triplanar: 0.45, rim: 0.25 });
    if (def.decorate) def.decorate(this, ctx);
    // ── navigation ──
    this.nav = new NavField(this.walkSurfaces, { cell: 1, walkFn: (s, x, z) => this.walkCost(s, x, z) });
    // ── physics ──
    this.physics = new PhysicsWorld({ ground: this.ground, gravity: -24 });
    this.physics.killY = (def.killY ?? -30);
    const fl = this.waters.find((w) => w.kind === 'water' || w.kind === 'lava');
    if (fl) this.physics.fluid = { levelFn: (x, z) => { const g = this.heightFn(x, z), lv = fl.levelFn(x, z); return lv > g ? lv : -1e9; }, flowFn: fl.def.flow ? (x, z, o) => { fl.def.flow(x, z, o, ctx); o[0] *= fl.def.flowSpeed ?? 2.5; o[1] *= fl.def.flowSpeed ?? 2.5; } : null, drag: fl.kind === 'lava' ? 5 : 2.2 };
    for (const b of this.staticBodies) this.physics.add(b);
  }
  /** the liquid over a point of the ground surface, if there is any: {depth, kind, level, frozen}. (y: measured from there, rather than from the bed) */
  liquidAt(x, z, y) {
    for (const w of this.waters) { const lv = w.levelFn(x, z); if (lv < -1e8) continue; const d = lv - (y ?? this.heightFn(x, z)); if (d > 0) return { depth: d, kind: w.kind, level: lv, frozen: w.frozen }; }
    return null;
  }
  /** does grass grow here? (asks the rules every addGrass was given: the blades themselves are only drawn) */
  grassAt(x, z) {
    const T = this.turf; if (!T.length) return false; const y = this.yAt(x, z); if (y < -1e8) return false; const surf = this._surf, sl = this.slopeAt(x, z), lq = surf === this.groundSurf ? this.liquidAt(x, z, y) : null;
    for (const t of T) { if (t.rect && (x < t.rect[0] || z < t.rect[1] || x > t.rect[0] + t.rect[2] || z > t.rect[1] + t.rect[3])) continue; if (t.where(x, z, y, sl, lq, surf)) return true; }
    return false;
  }
  walkCost(s, x, z) {
    const def = this.def, W = this.W, D = this.D;
    if (Math.abs(x) > W / 2 - 0.5 || Math.abs(z) > D / 2 - 0.5) { if (!def.walkOutside || !def.walkOutside(x, z)) return 0; }
    if (!s.inside(x, z)) return 0;
    if (s.maskFn && s.maskFn(x, z) > -0.7) return 0;
    let cost = 1; const wet = s === this.groundSurf, bed = s.rawHeight(x, z);
    if (!(wet && this.ground.crustAt(x, z) > bed)) {   // (a solid sheet over a liquid is level footing, whatever lies under it)
      const slope = s.slopeAt(x, z); if (slope > (def.maxSlope ?? 0.85)) return 0; cost += slope * 1.6;
      const lq = wet ? this.liquidAt(x, z, bed) : null; if (lq) { if (lq.depth > (lq.kind === 'lava' ? 0.05 : def.maxWade ?? 0.95)) return 0; if (lq.depth > 0.12) cost += 1.4; }
    }
    for (const b of this.blockers) if ((b.s === s || !b.s) && (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + 0.3) * (b.r + 0.3)) return 0;
    if (def.walkMod) cost = def.walkMod(s, x, z, cost);
    return cost;
  }
  /** topmost standable height at (x,z), a sheet of ice included (ground extends beyond the surface rect) */
  yAt(x, z) { let y = -1e9, surf = null; for (const s of this.islands) { const h = s.heightAt(x, z); if (h > y) { y = h; surf = s; } } if (this.def.ground !== false || this.def.groundMesh !== false) { const h = this.ground.crusts.length ? Math.max(this.heightFn(x, z), this.ground.crustAt(x, z)) : this.heightFn(x, z); if (h > y) { y = h; surf = this.groundSurf; } } this._surf = surf; return y; }
  /** the walkable surface that is topmost at (x, z) */
  surfAt(x, z) { return surfAt(this, x, z); }
  /** a walkable point within `rad` of (x, z) whose ground is within `tol` of height y (null: any height) → {surf, x, z} or null */
  navPointNear(x, z, y, rad = 1.3, tol = 1.5) {
    const nav = this.nav; for (const r of [0, 0.7, 1.4, 2.1]) { if (r > rad + 1e-3) break; for (const s of this.walkSurfaces) for (let k = 0; k < (r ? 8 : 1); k++) { const px = x + Math.cos(k * 0.785) * r, pz = z + Math.sin(k * 0.785) * r; if (nav.walkable(s, px, pz) && (y === null || Math.abs(this.ground.heightOf(s, px, pz) - y) < tol)) return { surf: s, x: px, z: pz }; } }
    return null;
  }
  /** the way from a point to the nearest goal as a line of [x, y, z, onLink] points: the grid's staircase relaxed, dropped onto the ground (`lift` above it), links followed along their own profile */
  routeLine(surf, x, z, lift = 0.62) {
    const R = this.nav.route(surf, x, z), raw = [];
    for (const p of R) { if (p.link) { const L = p.link, y0 = p.surf.heightAt(p.x, p.z), y1 = p.to.surf.heightAt(p.to.x, p.to.z); for (let k = 0; k <= 6; k++) { const t = k / 6; raw.push([lerp(p.x, p.to.x, t), (L.user && L.user.yAt ? L.user.yAt(t, y0, y1) : lerp(y0, y1, t)) + 0.5, lerp(p.z, p.to.z, t), 1]); } } else raw.push([p.x, 0, p.z, 0, p.surf]); }
    for (let it = 0; it < 3; it++) for (let i = 1; i < raw.length - 1; i++) { const a = raw[i - 1], b = raw[i], c = raw[i + 1]; if (b[3] || a[3] || c[3]) continue; b[0] = (a[0] + b[0] * 2 + c[0]) / 4; b[2] = (a[2] + b[2] * 2 + c[2]) / 4; }
    for (const p of raw) if (!p[3]) { const h = this.ground.heightOf(p[4], p[0], p[2]); p[1] = (h > -1e8 ? h : this.yAt(p[0], p[2])) + lift; }
    return raw;
  }
  /** raise or lower a liquid (`i`: which of def.water) by `off` from where it was defined: what is drawn and what is asked of it follow at once (the nav field is the caller's to rebuild) */
  setLiquidOffset(i, off) { const wo = this.waters[i]; wo.offset = off; wo.mesh.material.uniforms.uLevelOffset.value = off; }
  /** after the camera has moved: skip what it cannot see (grass cells, instanced copies) → the frustum, for whoever has more to cull */
  cull(camera) {
    const fr = (this._fr = this._fr || new THREE.Frustum()), pm = (this._pm = this._pm || new THREE.Matrix4());
    camera.updateMatrixWorld(); fr.setFromProjectionMatrix(pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const m of this.grassMeshes || []) m.visible = fr.intersectsBox(m.userData.box);
    if (!this._inst) { const L = (this._inst = []); this.root.traverse((o) => { if (o.userData.inst) L.push(o); }); }
    cullInstances(this._inst, fr); return fr;
  }
  slopeAt(x, z) { const e = 0.6, f = (a, b) => this.yAt(a, b); return Math.hypot(f(x + e, z) - f(x - e, z), f(x, z + e) - f(x, z - e)) / (2 * e); }
  inPlay(x, z, m = 0) { return Math.abs(x) < this.W / 2 - m && Math.abs(z) < this.D / 2 - m; }

  // ── decoration helpers (used by level.decorate) ──
  _scatter(count, minDist, where, rect) {
    const r = rect || [-this.W / 2 - 40, -this.D / 2 - 50, this.W + 80, this.D + 90], rng = this.rng;
    return scatter(rng, { x0: r[0], z0: r[1], w: r[2], d: r[3], count, minDist, accept: (x, z) => { const y = this.yAt(x, z); if (y < -1e8) return false; const surf = this._surf; const sl = this.slopeAt(x, z); const lq = surf === this.groundSurf ? this.liquidAt(x, z, y) : null; const res = where ? where(x, z, y, sl, lq, surf) : sl < 0.6 && !lq; if (!res) return false; return { y, surf, sl, extra: res }; } });
  }
  addGrass(count, o = {}) {
    const rng = this.rng, cols = (o.colors || [0x5fae4e, 0x6fbe55, 0x82c95a]).map((c) => new THREE.Color(c)), where = o.where ?? ((x, z, y, sl, lq) => sl < 0.55 && !lq);
    this.turf.push({ where, rect: o.rect || null });
    const pts = this._scatter(count, 0, where, o.rect || [-this.W / 2 - 8, -this.D / 2 - 10, this.W + 16, this.D + 20]);
    const tmp = new THREE.Color();
    const items = pts.map((p) => { const t = sat(this.noise.n2(p.x * 0.055 + 9, p.z * 0.055) * 0.9 + 0.5 + rng.range(-0.18, 0.18)) * (cols.length - 1), i0 = Math.min(cols.length - 2, Math.floor(t)); tmp.copy(cols[i0]).lerp(cols[i0 + 1], t - i0); const v = 0.92 + rng.next() * 0.14; return { x: p.x, y: p.y - 0.03, z: p.z, s: rng.range(0.75, 1.3) * (o.size ?? 1) * (typeof p.extra === 'number' ? p.extra : 1), rot: rng.next() * TAU, color: [tmp.r * v, tmp.g * v, tmp.b * v] }; });
    const m = buildGrass(this.atm, items, { tipColor: o.tip ?? 0xdaf58c, height: o.height ?? 0.5, width: o.width ?? 0.1 }); this.root.add(m); (this.grassMeshes = this.grassMeshes || []).push(...m.children); return m;
  }
  /** add an arbitrary static mesh with optional box collider + nav blocker */
  addProp(mesh, { x, z, y, rot = 0, collider = null, block = 0, surf = null } = {}) {
    const yy = y ?? this.yAt(x, z); mesh.position.set(x, yy, z); mesh.rotation.y = rot; mesh.updateMatrixWorld(true); this.root.add(mesh);
    mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (collider) { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot); const one = !Array.isArray(collider[0]), stand = one && mesh.userData.stand ? mesh.userData.stand : 0; for (const c0 of one ? [collider] : collider) { const c = stand ? [c0[0], stand / 2, c0[2]] : c0, off = new THREE.Vector3(c[3] || 0, c[4] ?? c[1], c[5] || 0).applyQuaternion(q); this.staticBodies.push(new Body({ shape: 'box', half: [c[0], c[1], c[2]], mass: 0, pos: [x + off.x, yy + off.y, z + off.z], quat: q, user: { kind: 'prop', stand: stand ? yy + stand : 0 } })); } }
    if (block) this.blockers.push({ x, z, r: block, s: surf });
    return mesh;
  }
  /** many copies of one crafted mesh (keeps its outline) with optional colliders / nav blockers */
  addInstanced(mesh, items, { collider = null, block = 0, surf = null, cast = true } = {}) {
    const its = items.map((it) => ({ ...it, y: it.y ?? this.yAt(it.x, it.z) }));
    this.root.add(instanced(mesh.geometry, mesh.material, its, { cast })); if (mesh.material.outlineMaterial) this.root.add(instanced(mesh.geometry, mesh.material.outlineMaterial, its, { cast: false, receive: false }));
    for (const it of its) { if (collider) this.staticBodies.push(new Body({ shape: 'box', half: [collider[0], collider[1], collider[2]], mass: 0, pos: [it.x, it.y + collider[1], it.z], user: { kind: 'prop' } })); if (block) this.blockers.push({ x: it.x, z: it.z, r: block, s: surf }); }
  }
  /** scale instance-heavy dressing with the engine's adaptive quality (0.5..1) */
  setQuality(q) { const k = sat(0.35 + 0.65 * (q - 0.5) / 0.5); for (const m of this.grassMeshes || []) m.geometry.instanceCount = Math.floor(m.userData.count * k); }
  update(dt) { for (const u of this.updaters) u(dt); }
  dispose() {
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) { o.material.dispose(); if (o.material.outlineMaterial) o.material.outlineMaterial.dispose(); } });
    this.root.removeFromParent();
  }
}
