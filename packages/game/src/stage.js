// Stage — turns a level definition into a living world: surfaces, meshes, water, vegetation, navigation, physics.
import * as N from 'ningine';
const { THREE } = N;

const texCache = new Map();
function cached(key, make) { let t = texCache.get(key); if (!t) texCache.set(key, (t = make())); return t; }
export const Assets = {
  ground: (kind, pal, seed) => cached('g' + kind + pal.join() + seed, () => N.groundTexture(kind, pal, seed)),
  leaf: (style, seed = 5) => cached('l' + style + seed, () => N.leafTexture(style, seed)),
  noise: () => cached('noise', () => N.noiseTexture(256, 3)),
  atlas: () => cached('atlas', () => N.particleAtlas(128)),
};

/** what a level's height, splat and mask functions are given */
export const levelCtx = (def, noise) => { const [W, D] = def.size; return { noise, W, D, def, border: (x, z) => Math.hypot(Math.max(Math.abs(x) - W / 2, 0), Math.max(Math.abs(z) - D / 2, 0)) }; };
export class Stage {
  constructor(game, def) {
    this.game = game; this.def = def; this.eng = game.eng; this.atm = game.atm; this.root = new THREE.Group(); this.root.name = 'stage';
    this.noise = new N.Noise(def.seed || 1); this.rng = new N.RNG((def.seed || 1) * 7919);
    this.W = def.size[0]; this.D = def.size[1]; this.blockers = []; this.staticBodies = []; this.updaters = []; this.grassBenders = [];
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
    this.groundSurf = new N.Surface({ id: 0, x0: -W / 2 - pad, z0: -D / 2 - pad, w: W + pad * 2, d: D + pad * 2, res: def.meshRes ?? 0.6, heightFn: this.heightFn });   // same sampling as the terrain mesh, so things sit exactly on the drawn ground
    this.groundSurf.friction = def.groundFriction ?? 1;
    if (def.ground !== false) { this.surfaces.push(this.groundSurf); this.walkSurfaces.push(this.groundSurf); }
    this.islands = [];
    for (const isl of def.islands || []) {
      const mask = isl.mask(ctx), hf = (x, z) => isl.height(x, z, ctx);
      const s = new N.Surface({ id: this.surfaces.length + 1, x0: isl.rect[0], z0: isl.rect[1], w: isl.rect[2], d: isl.rect[3], res: 1, heightFn: hf, maskFn: mask, thickness: isl.thickness ?? 3 });
      s.isl = isl; this.surfaces.push(s); this.walkSurfaces.push(s); this.islands.push(s);
    }
    this.ground = new N.Ground(this.surfaces);
    // ── terrain meshes ──
    const T = th.tex, texs = [Assets.ground(T[0][0], T[0][1], 1), Assets.ground(T[1][0], T[1][1], 2), Assets.ground(T[2][0], T[2][1], 3), Assets.ground(T[3][0], T[3][1], 4)];
    this.texs = texs;
    this.terrainMat = N.terrainMaterial(atm, { textures: texs, scales: th.texScales || [0.16, 0.11, 0.18, 0.17], strata: th.strata || [1.5, 0.55], glow: th.glow || [0, 0, 0, 0] });
    const splat = (x, z, y, ny, o) => def.splat(x, z, y, ny, o, ctx), tint = def.tint ? (x, z, y, o) => def.tint(x, z, y, o, ctx) : (x, z, y, o) => { const v = 0.92 + this.noise.n2(x * 0.03, z * 0.03) * 0.12; o[0] = v * 1.02; o[1] = v; o[2] = v * 0.97; };
    if (def.groundMesh !== false) {
      const ext = def.vista ?? 260;
      const tr = def.meshRes ?? 0.6; this.terrain = N.buildTerrainMesh(this.terrainMat, N.gridAxis(-W / 2 - pad, W / 2 + pad, tr, ext, 1.2), N.gridAxis(-D / 2 - pad, D / 2 + pad, tr, ext, 1.2), this.heightFn, splat, tint);
      this.root.add(this.terrain);
    }
    for (const s of this.islands) {
      const isl = s.isl, m = N.buildIslandMesh(this.terrainMat, s, { depth: isl.depth ?? 12, skirt: isl.skirt ?? 5, flatBottom: isl.flatBottom ?? 0, noise: this.noise, splatFn: (x, z, y, ny, o) => (isl.splat || def.splat)(x, z, y, ny, o, ctx), tintFn: isl.tint ? (x, z, y, o) => { tint(x, z, y, o); o[0] *= isl.tint[0]; o[1] *= isl.tint[1]; o[2] *= isl.tint[2]; } : tint });
      this.root.add(m); s.mesh = m;
    }
    // ── water / lava ──
    this.waters = [];
    for (const w of def.water || []) {
      const base = typeof w.level === 'function' ? (x, z) => w.level(x, z, ctx) : () => w.level;
      const wo = { def: w, kind: w.kind || 'water', offset: 0, solid: !!w.solid };
      wo.levelFn = (x, z) => base(x, z) + wo.offset;
      const r = w.rect || [-W / 2 - 80, -D / 2 - 80, W + 160, D + 160];
      wo.mesh = N.buildWater(atm, { x0: r[0], z0: r[1], w: r[2], d: r[3], res: w.res ?? 1.1, levelFn: base, groundFn: this.heightFn, flowFn: w.flow ? (x, z, o) => w.flow(x, z, o, ctx) : null, style: w.style, rise: w.rise ?? 0 });
      this.root.add(wo.mesh); this.waters.push(wo);
    }
    // ── sky & clouds ──
    this.sky = N.buildSky(atm, th.sky); this.root.add(this.sky);
    for (const c of th.cloudLayers || []) this.root.add(N.buildCloudLayer(atm, c));
    // ── decoration ──
    this.tmat = N.toon(atm, { vertexColors: true, rim: 0.2 });
    this.rockMat = N.toon(atm, { vertexColors: true, map: texs[1], triplanar: 0.45, rim: 0.25 });
    if (def.decorate) def.decorate(this, ctx);
    // ── navigation ──
    this.nav = new N.NavField(this.walkSurfaces, { cell: 1, walkFn: (s, x, z) => this.walkCost(s, x, z) });
    // ── physics ──
    this.physics = new N.PhysicsWorld({ ground: this.ground, gravity: -24 });
    this.physics.killY = (def.killY ?? -30);
    const fl = this.waters.find((w) => !w.solid && (w.kind === 'water' || w.kind === 'lava'));
    if (fl) this.physics.fluid = { levelFn: (x, z) => { const g = this.heightFn(x, z), lv = fl.levelFn(x, z); return lv > g ? lv : -1e9; }, flowFn: fl.def.flow ? (x, z, o) => { fl.def.flow(x, z, o, ctx); o[0] *= fl.def.flowSpeed ?? 2.5; o[1] *= fl.def.flowSpeed ?? 2.5; } : null, drag: fl.kind === 'lava' ? 5 : 2.2 };
    for (const b of this.staticBodies) this.physics.add(b);
  }
  /** liquid depth at a point on the ground surface: {depth, kind} */
  liquidAt(x, z, y) {
    for (const w of this.waters) { if (w.solid) continue; const lv = w.levelFn(x, z); if (lv < -1e8) continue; const d = lv - (y ?? this.heightFn(x, z)); if (d > 0) return { depth: d, kind: w.kind, level: lv }; }
    return null;
  }
  walkCost(s, x, z) {
    const def = this.def, W = this.W, D = this.D;
    if (Math.abs(x) > W / 2 - 0.5 || Math.abs(z) > D / 2 - 0.5) { if (!def.walkOutside || !def.walkOutside(x, z)) return 0; }
    if (!s.inside(x, z)) return 0;
    if (s.maskFn && s.maskFn(x, z) > -0.7) return 0;
    const slope = s.slopeAt(x, z); if (slope > (def.maxSlope ?? 0.85)) return 0;
    let cost = 1 + slope * 1.6;
    if (s === this.groundSurf) { const lq = this.liquidAt(x, z, s.rawHeight(x, z)); if (lq) { if (lq.kind === 'lava') return lq.depth > 0.05 ? 0 : cost; if (lq.depth > (def.maxWade ?? 0.95)) return 0; if (lq.depth > 0.12) cost += 1.4; } }
    for (const b of this.blockers) if ((b.s === s || !b.s) && (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + 0.3) * (b.r + 0.3)) return 0;
    if (def.walkMod) cost = def.walkMod(s, x, z, cost);
    return cost;
  }
  /** topmost standable height at (x,z) for decoration (ground extends beyond the surface rect) */
  yAt(x, z) { let y = -1e9, surf = null; for (const s of this.islands) { const h = s.heightAt(x, z); if (h > y) { y = h; surf = s; } } if (this.def.ground !== false || this.def.groundMesh !== false) { const h = this.heightFn(x, z); if (h > y) { y = h; surf = this.groundSurf; } } this._surf = surf; return y; }
  slopeAt(x, z) { const e = 0.6, f = (a, b) => this.yAt(a, b); return Math.hypot(f(x + e, z) - f(x - e, z), f(x, z + e) - f(x, z - e)) / (2 * e); }
  inPlay(x, z, m = 0) { return Math.abs(x) < this.W / 2 - m && Math.abs(z) < this.D / 2 - m; }

  // ── decoration helpers (used by level.decorate) ──
  _scatter(count, minDist, where, rect) {
    const r = rect || [-this.W / 2 - 40, -this.D / 2 - 50, this.W + 80, this.D + 90], rng = this.rng;
    return N.scatter(rng, { x0: r[0], z0: r[1], w: r[2], d: r[3], count, minDist, accept: (x, z) => { const y = this.yAt(x, z); if (y < -1e8) return false; const surf = this._surf; const sl = this.slopeAt(x, z); const lq = surf === this.groundSurf ? this.liquidAt(x, z, y) : null; const res = where ? where(x, z, y, sl, lq, surf) : sl < 0.6 && !lq; if (!res) return false; return { y, surf, sl, extra: res }; } });
  }
  addTrees(kind, count, o = {}) {
    const variants = o.variants ?? 3, rng = this.rng, leafTex = Assets.leaf(o.leafStyle || (kind === 'pine' ? 'pine' : kind === 'palm' ? 'frond' : 'round'));
    const fmat = (this._fmat = this._fmat || new Map()).get(leafTex) || N.foliageMaterial(this.atm, leafTex, { rimColor: o.rimColor ?? 0xf6ffd0 }); this._fmat.set(leafTex, fmat);
    const pts = this._scatter(count, o.minDist ?? 4.5, o.where, o.rect);
    for (let v = 0; v < variants; v++) {
      const t = N.makeTree(kind, (o.seed ?? 100) + v * 17, { ...(o.opt || {}), lobeDetail: o.rect && count >= 30 ? 1 : 2 }), items = [];
      pts.forEach((p, i) => { if (i % variants !== v) return; const s = rng.range(...(o.scale || [0.9, 1.35])); items.push({ x: p.x, y: p.y - 0.15, z: p.z, s, rot: rng.next() * N.TAU, color: o.tints ? rng.pick(o.tints) : 0xffffff });
        if (this.inPlay(p.x, p.z) && kind !== 'bush') { this.blockers.push({ x: p.x, z: p.z, r: 0.75 * s, s: p.surf }); this.staticBodies.push(new N.Body({ shape: 'box', half: [0.3 * s, 2, 0.3 * s], mass: 0, pos: [p.x, p.y + 1.6, p.z], user: { kind: 'tree' } })); } });
      if (!items.length) continue;
      const far = !!(o.rect && count >= 30);
      if (t.trunk) this.root.add(N.instanced(t.trunk, this.tmat, items.map((it) => ({ ...it, color: 0xffffff })), { cast: !far }));
      if (t.lobes) { const lm = (this._lmat = this._lmat || new Map()).get(o.rimColor ?? 0) || N.lobeMaterial(this.atm, { rimColor: o.rimColor ?? 0xf6ffd0 }); this._lmat.set(o.rimColor ?? 0, lm); this.root.add(N.instanced(t.lobes, lm, items, { cast: !far })); }
      if (t.leaves) this.root.add(N.instanced(t.leaves, fmat, items, { cast: false }));
    }
    return pts;
  }
  addRocks(count, o = {}) {
    const rng = this.rng, pts = this._scatter(count, o.minDist ?? 3, o.where ?? ((x, z, y, sl) => sl < 1.2), o.rect), variants = 3;
    const mat = o.mat || this.rockMat;
    for (let v = 0; v < variants; v++) {
      const g = N.rockGeometry(this.noise, (o.seed ?? 10) + v, { colors: o.colors || [0xb9b9c8, 0xffffff], squash: o.squash || [1, rng.range(0.6, 0.95), 1], faceted: o.faceted ?? true, amp: o.amp ?? 0.36, detail: o.rect ? 1 : 2, moss: o.moss ?? this.def.theme.rockMoss ?? null }), items = [];
      pts.forEach((p, i) => { if (i % variants !== v) return; const s = rng.range(...(o.scale || [0.5, 1.5])); items.push({ x: p.x, y: p.y + (o.sink ?? -0.15) * s, z: p.z, s, rot: rng.next() * N.TAU, tilt: [rng.range(-0.2, 0.2), rng.range(-0.2, 0.2)] });
        if (this.inPlay(p.x, p.z) && s > 0.8) { this.blockers.push({ x: p.x, z: p.z, r: 0.8 * s, s: p.surf }); this.staticBodies.push(new N.Body({ shape: 'sphere', radius: 0.8 * s, mass: 0, pos: [p.x, p.y + 0.1 * s, p.z], user: { kind: 'rock' } })); } });
      if (items.length) this.root.add(N.instanced(g, mat, items, { cast: !o.rect }));
    }
    return pts;
  }
  addCrystals(count, o = {}) {
    const rng = this.rng, pts = this._scatter(count, o.minDist ?? 4, o.where, o.rect);
    const mat = N.toon(this.atm, { vertexColors: true, emissive: o.emissive ?? 0x8a6aff, rim: 0.9, rimColor: o.rim ?? 0xffffff, spec: 0.8 });
    for (let v = 0; v < 2; v++) {
      const g = N.crystalGeometry((o.seed ?? 3) + v, { colors: o.colors || [0x6a4cff, 0xd8c8ff], h: o.h ?? 1.8 }), items = [];
      pts.forEach((p, i) => { if (i % 2 !== v) return; const s = rng.range(...(o.scale || [0.7, 1.6])); items.push({ x: p.x, y: p.y - 0.1, z: p.z, s, rot: rng.next() * N.TAU });
        if (this.inPlay(p.x, p.z) && s > 0.9) { this.blockers.push({ x: p.x, z: p.z, r: 0.6 * s, s: p.surf }); this.staticBodies.push(new N.Body({ shape: 'box', half: [0.35 * s, 0.9 * s, 0.35 * s], mass: 0, pos: [p.x, p.y + 0.8 * s, p.z], user: { kind: 'crystal' } })); } });
      if (items.length) this.root.add(N.instanced(g, mat, items));
    }
    return pts;
  }
  addGrass(count, o = {}) {
    const rng = this.rng, cols = (o.colors || [0x5fae4e, 0x6fbe55, 0x82c95a]).map((c) => new THREE.Color(c));
    const pts = this._scatter(count, 0, o.where ?? ((x, z, y, sl, lq) => sl < 0.55 && !lq), o.rect || [-this.W / 2 - 8, -this.D / 2 - 10, this.W + 16, this.D + 20]);
    const tmp = new THREE.Color();
    const items = pts.map((p) => { const t = N.sat(this.noise.n2(p.x * 0.055 + 9, p.z * 0.055) * 0.9 + 0.5 + rng.range(-0.18, 0.18)) * (cols.length - 1), i0 = Math.min(cols.length - 2, Math.floor(t)); tmp.copy(cols[i0]).lerp(cols[i0 + 1], t - i0); const v = 0.92 + rng.next() * 0.14; return { x: p.x, y: p.y - 0.03, z: p.z, s: rng.range(0.75, 1.3) * (o.size ?? 1) * (typeof p.extra === 'number' ? p.extra : 1), rot: rng.next() * N.TAU, color: [tmp.r * v, tmp.g * v, tmp.b * v] }; });
    const m = N.buildGrass(this.atm, items, { tipColor: o.tip ?? 0xdaf58c, height: o.height ?? 0.5, width: o.width ?? 0.1 }); this.root.add(m); (this.grassMeshes = this.grassMeshes || []).push(...m.children); return m;
  }
  addFlowers(count, o = {}) {
    const rng = this.rng, pts = this._scatter(count, 0.3, o.where ?? ((x, z, y, sl, lq) => sl < 0.45 && !lq), o.rect || [-this.W / 2 - 6, -this.D / 2 - 6, this.W + 12, this.D + 12]);
    const pal = o.colors || [0xffffff, 0xffe27a, 0xff9ec4, 0xa8c8ff];
    const mat = (this._flMat = this._flMat || N.toon(this.atm, { vertexColors: true, side: THREE.DoubleSide, rim: 0, sway: { amp: 0.25, freq: 2.2, start: 0.05 }, glowAll: o.glow ?? 0.18, emissive: 0xffffff }));
    pal.forEach((c, v) => { const items = []; pts.forEach((p, i) => { if (i % pal.length === v) items.push({ x: p.x, y: p.y, z: p.z, s: rng.range(0.9, 1.5) * (o.size ?? 1), rot: rng.next() * 6.28 }); }); if (items.length) this.root.add(N.instanced(N.flowerGeometry(c, o.core ?? 0xffd24a, o.stem ?? 0x4f9a4a), mat, items, { cast: false })); });
  }
  /** add an arbitrary static mesh with optional box collider + nav blocker */
  addProp(mesh, { x, z, y, rot = 0, collider = null, block = 0, surf = null } = {}) {
    const yy = y ?? this.yAt(x, z); mesh.position.set(x, yy, z); mesh.rotation.y = rot; mesh.updateMatrixWorld(true); this.root.add(mesh);
    mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (collider) { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot); const one = !Array.isArray(collider[0]), stand = one && mesh.userData.stand ? mesh.userData.stand : 0; for (const c0 of one ? [collider] : collider) { const c = stand ? [c0[0], stand / 2, c0[2]] : c0, off = new THREE.Vector3(c[3] || 0, c[4] ?? c[1], c[5] || 0).applyQuaternion(q); this.staticBodies.push(new N.Body({ shape: 'box', half: [c[0], c[1], c[2]], mass: 0, pos: [x + off.x, yy + off.y, z + off.z], quat: q, user: { kind: 'prop', stand: stand ? yy + stand : 0 } })); } }
    if (block) this.blockers.push({ x, z, r: block, s: surf });
    return mesh;
  }
  /** many copies of one crafted mesh (keeps its outline) with optional colliders / nav blockers */
  addInstanced(mesh, items, { collider = null, block = 0, surf = null, cast = true } = {}) {
    const its = items.map((it) => ({ ...it, y: it.y ?? this.yAt(it.x, it.z) }));
    this.root.add(N.instanced(mesh.geometry, mesh.material, its, { cast })); if (mesh.material.outlineMaterial) this.root.add(N.instanced(mesh.geometry, mesh.material.outlineMaterial, its, { cast: false, receive: false }));
    for (const it of its) { if (collider) this.staticBodies.push(new N.Body({ shape: 'box', half: [collider[0], collider[1], collider[2]], mass: 0, pos: [it.x, it.y + collider[1], it.z], user: { kind: 'prop' } })); if (block) this.blockers.push({ x: it.x, z: it.z, r: block, s: surf }); }
  }
  /** scale instance-heavy dressing with the engine's adaptive quality (0.5..1) */
  setQuality(q) { const k = N.sat(0.35 + 0.65 * (q - 0.5) / 0.5); for (const m of this.grassMeshes || []) m.geometry.instanceCount = Math.floor(m.userData.count * k); }
  update(dt) { for (const u of this.updaters) u(dt); }
  dispose() {
    this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) { o.material.dispose(); if (o.material.outlineMaterial) o.material.outlineMaterial.dispose(); } });
    this.root.removeFromParent();
  }
}
