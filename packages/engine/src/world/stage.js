// ningine/world/stage — turns a world definition into a living place: surfaces, terrain and island meshes, water, sky, navigation, physics,
// plus the helpers a definition's `decorate` uses to dress it (scatter, grass, props, instanced copies).
// A definition is plain data and functions: {size, seed, theme, height(x,z,ctx), splat(…), islands?, water?, decorate?(stage, ctx), …}.
// The stage knows nothing about what is planted or which game runs on it: looks come in through `opts` and through whoever extends it.
import * as THREE from 'three';
import { Noise, RNG, damp, lerp, sat, TAU } from '../core/math.js';
import { toon, hullNormals } from '../render/toon.js';
import { buildSky, buildCloudSea } from '../render/sky.js';
import { Surface, Ground, GroundMap, terrainMaterial, gridAxis, buildTerrainMesh, buildIslandMesh } from './terrain.js';
import { buildWater } from './water.js';
import { buildGrass, cullGrass, cullInstances, instanced, layGrass, scatter, setInstance, showInstance } from './vegetation.js';
import { Cover } from './cover.js';
import { fringe } from './ledge.js';
import { lodView } from '../mesh/geom.js';
import { NavField } from '../navigation/nav.js';
import { Body, PhysicsWorld } from '../physics/physics.js';
import { surfAt } from './span.js';

const _pv = new THREE.Matrix4(), _sixteen = new Float32Array(16), _tint = new THREE.Color();
/** what a level's height, splat and mask functions are given */
export const levelCtx = (def, noise) => { const [W, D] = def.size; return { noise, W, D, def, border: (x, z) => Math.hypot(Math.max(Math.abs(x) - W / 2, 0), Math.max(Math.abs(z) - D / 2, 0)) }; };
const NEAR = [[0.55, 0], [-0.55, 0], [0, 0.55], [0, -0.55], [0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]];   // (so far that no two places side by side on the grid, one up and one down, are both to be walked on)
/** how high a step may be that is still stepped up, or over: ground that rises more than that at once is a wall, and so is anything that stands higher than that on it (Cover) */
const STEP = 0.5;
export class Stage {
  /**
   * host: whoever owns the stage, at least {eng, atm}. opts.groundTexture(kind, palette, seed) → texture, for the four terrain layers of `def.theme.tex`.
   * opts.cloudBank(name) → the painted cloud sheet `def.theme.sky.bank` names (render/sky).
   * opts.keep: [[x, z, r], …] places that are spoken for before anything is scattered (see `keep`)
   */
  constructor(host, def, opts = {}) {
    this.host = host; this.def = def; this.opts = opts; this.eng = host.eng; this.atm = host.atm; this.root = new THREE.Group(); this.root.name = 'stage';
    this.noise = new Noise(def.seed || 1); this.rng = new RNG((def.seed || 1) * 7919);
    this.W = def.size[0]; this.D = def.size[1]; this.blockers = []; this.staticBodies = []; this.updaters = []; this.grassBenders = [];
    this.turf = [];   // where grass was sown (see grassAt)
    this.taken = [...(opts.keep || [])]; this.posts = []; this.brush = []; this.laid = new Map(); this.cover = null;   // what stands where (keep, room), what one walks round, as wide as it is drawn ({x, z, y, wide: profile(), gone?}), the bushes (press), what has been set down on the turf since (lay), what stands there from the start (_settle)
    this.build();
  }
  build() {
    const def = this.def, th = def.theme, atm = this.atm, W = this.W, D = this.D;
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
      const s = new Surface({ id: this.surfaces.length + 1, x0: isl.rect[0], z0: isl.rect[1], w: isl.rect[2], d: isl.rect[3], res: isl.res ?? 1, heightFn: hf, maskFn: mask, thickness: isl.thickness ?? 3 });
      s.isl = isl; this.surfaces.push(s); this.walkSurfaces.push(s); this.islands.push(s);
    }
    this.ground = new Ground(this.surfaces, this.groundSurf);
    // ── terrain meshes ──
    const T = th.tex, tex = this.opts.groundTexture, texs = [tex(T[0][0], T[0][1], 1), tex(T[1][0], T[1][1], 2), tex(T[2][0], T[2][1], 3), tex(T[3][0], T[3][1], 4)];
    this.texs = texs;
    const splat = (x, z, y, ny, o) => def.splat(x, z, y, ny, o, ctx), tone = def.tone ? (x, z, y) => def.tone(x, z, y, ctx) : (x, z) => 0.92 + this.noise.n2(x * 0.03, z * 0.03) * 0.12;
    // how the ground looks over the stage and a little way round it is worked out once, finer than the mesh; further off the mesh's own vertices do
    const rim = 10.2; this.map = def.groundMesh !== false ? new GroundMap({ x0: -W / 2 - rim, z0: -D / 2 - rim, w: W + rim * 2, d: D + rim * 2, res: 0.3, heightFn: this.heightFn, splatFn: splat, toneFn: tone, grid: this.groundSurf }) : null;
    atm.uniforms.uGround.value = this.map ? this.map.bed : null; if (this.map) atm.uniforms.uGroundAt.value.copy(this.map.rect); else atm.uniforms.uGroundAt.value.set(0, 0, 0, 0);
    this.terrainMat = terrainMaterial(atm, { textures: texs, scales: th.texScales || [0.16, 0.11, 0.18, 0.17], strata: th.strata || [1.5, 0.55], glow: th.glow || [0, 0, 0, 0], map: this.map });
    if (this.map) {
      const ext = def.vista ?? 260;
      const tr = def.meshRes ?? 0.6; this.terrain = buildTerrainMesh(this.terrainMat, gridAxis(-W / 2 - pad, W / 2 + pad, tr, ext, 1.2), gridAxis(-D / 2 - pad, D / 2 + pad, tr, ext, 1.2), this.heightFn, splat, tone, { map: this.map, grid: this.groundSurf });
      this.root.add(this.terrain);
    }
    for (const s of this.islands) {
      const isl = s.isl; if (isl.bare) continue;   // (what it looks like is somebody else's affair: it is laid of slabs, say)
      const m = buildIslandMesh(this.terrainMat, s, { depth: isl.depth ?? 12, skirt: isl.skirt ?? 5, flatBottom: isl.flatBottom ?? 0, noise: this.noise, splatFn: (x, z, y, ny, o) => (isl.splat || def.splat)(x, z, y, ny, o, ctx), toneFn: tone, res: isl.fine ?? 0.6 });
      this.root.add(m); s.mesh = m;
    }
    // ── water / lava ──
    this.waters = [];
    for (const w of def.water || []) {
      const base = typeof w.level === 'function' ? (x, z) => w.level(x, z, ctx) : () => w.level;
      const wo = { def: w, kind: w.kind || 'water', offset: 0, film: w.film || 0, frozen: !!w.frozen, holed: null };   // (film: how much higher than it stands it is drawn — ground exactly as high as the water shows as wet, not as two sheets fighting for one place)
      wo.levelFn = (x, z) => base(x, z) + wo.offset;
      const r = w.rect || [-W / 2 - 80, -D / 2 - 80, W + 160, D + 160];
      wo.mesh = buildWater(atm, { x0: r[0], z0: r[1], w: r[2], d: r[3], res: w.res ?? 1.1, levelFn: base, groundFn: this.heightFn, flowFn: w.flow ? (x, z, o) => w.flow(x, z, o, ctx) : null, style: w.style, rise: w.rise ?? 0, frozen: wo.frozen, map: this.map }); wo.mesh.material.uniforms.uLevelOffset.value = wo.film;
      this.root.add(wo.mesh); this.waters.push(wo);
      // frozen over from shore to shore: a sheet lies on all of it, but for the holes in it (`holed(x, z)`: whoever owns the stage says where those are)
      if (wo.frozen) this.ground.crusts.push((x, z) => { const lv = wo.levelFn(x, z); return lv > this.groundSurf.rawHeight(x, z) && !(wo.holed && wo.holed(x, z)) ? lv : -1e9; });
    }
    this._shore();
    // ── sky & clouds ──
    this.sky = buildSky(atm, { ...th.sky, bank: th.sky.bank && this.opts.cloudBank ? this.opts.cloudBank(th.sky.bank) : null }); this.root.add(this.sky);
    if (th.cloudSea) this.root.add(buildCloudSea(atm, th.cloudSea));
    // ── decoration ──
    this.tmat = toon(atm, { vertexColors: true, rim: 0.2 });
    this.rockMat = toon(atm, { vertexColors: true, map: texs[1], triplanar: 0.45, rim: 0.25 });
    this.sown = []; this.bare = []; if (def.decorate) def.decorate(this, ctx);
    // ── what stands in the way: read off all that has been set down, once. Nobody walks into it (walkCost), and whatever rolls or is thrown comes up against it (a box for each piece of it)
    this._survey(); this.cover.close(); for (const b of this.cover.boxes()) { const h = Math.max(0.3, (b.y1 - b.y0) / 2); this.staticBodies.push(new Body({ shape: 'box', half: [b.hx, h, b.hz], mass: 0, pos: [b.x, b.y0 + h, b.z], user: { kind: 'scenery' } })); }
    // ── navigation ──
    this.nav = new NavField(this.walkSurfaces, { cell: 1, walkFn: (s, x, z) => this.walkCost(s, x, z) });
    // ── physics ──
    this.physics = new PhysicsWorld({ ground: this.ground, gravity: -24 });
    this.physics.killY = (def.killY ?? -30);
    const fl = this.waters.find((w) => w.kind === 'water' || w.kind === 'lava');
    if (fl) this.physics.fluid = { levelFn: (x, z) => { const lq = this.liquidAt(x, z); return lq && !lq.frozen ? lq.level : -1e9; }, flowFn: fl.def.flow ? (x, z, o) => { fl.def.flow(x, z, o, ctx); o[0] *= fl.def.flowSpeed ?? 2.5; o[1] *= fl.def.flowSpeed ?? 2.5; } : null, drag: fl.kind === 'lava' ? 5 : 2.2 };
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
      const slope = s.slopeAt(x, z); if (slope > (def.maxSlope ?? 0.85) || this._sheer(s, x, z, bed)) return 0; cost += slope * 1.6;
      const lq = wet ? this.liquidAt(x, z, bed) : null; if (lq) { if (lq.depth > (lq.kind === 'lava' ? 0.05 : def.maxWade ?? 0.95)) return 0; if (lq.depth > 0.12) cost += 1.4; }
    }
    for (const b of this.blockers) if ((b.s === s || !b.s) && (x - b.x) ** 2 + (z - b.z) ** 2 < (b.r + 0.3) * (b.r + 0.3)) return 0;
    if (this.cover.inWay(x, z, 0.3)) return 0;
    if (def.walkMod) cost = def.walkMod(s, x, z, cost);
    return cost;
  }
  /** does the ground step up or down within half a pace of there, further than anybody steps? */
  _sheer(s, x, z, y) { for (const [a, b] of NEAR) if (Math.abs(s.rawHeight(x + a, z + b) - y) > STEP) return true; return false; }
  /** topmost standable height at (x,z), a sheet of ice included (ground extends beyond the surface rect) */
  yAt(x, z) { let y = -1e9, surf = null; for (const s of this.islands) { const h = s.heightAt(x, z); if (h > y) { y = h; surf = s; } } if (this.def.ground !== false || this.def.groundMesh !== false) { const h = this.ground.crusts.length ? Math.max(this.heightFn(x, z), this.ground.crustAt(x, z)) : this.heightFn(x, z); if (h > y) { y = h; surf = this.groundSurf; } } this._surf = surf; return y; }
  /** the same, off the sampled ground (which is the ground that is drawn): a few additions instead of the world's whole formula. For marks laid on it, many a frame; nothing a battle hangs on asks here */
  markAt(x, z) { let y = -1e9; for (const s of this.islands) y = Math.max(y, s.heightAt(x, z)); if (this.def.ground !== false || this.def.groundMesh !== false) { let h = this.groundSurf.heightAt(x, z); if (h > -1e8) { if (this.ground.crusts.length) h = Math.max(h, this.ground.crustAt(x, z)); } else h = this.yAt(x, z); y = Math.max(y, h); } return y; }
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
  setLiquidOffset(i, off) { const wo = this.waters[i]; wo.offset = off; wo.mesh.material.uniforms.uLevelOffset.value = off + wo.film; if (i === 0) this._shore(); }
  /** a liquid that runs is in spate: white with foam, the more the nearer k is to 1 */
  surge(i, k) { this.waters[i].mesh.material.uniforms.uSurge.value = k; }
  /** the ground beside a liquid knows how high it stands: a wet margin round a pool, stone lit by the melt (`wet` in its definition: how far up that is felt, in metres) */
  _shore() { const w = this.waters[0]; if (!w || typeof w.def.level === 'function') return; const lava = w.kind === 'lava'; this.terrainMat.uniforms.uShore.value.set(w.def.level + w.offset + w.film, w.def.wet ?? (lava ? 1.1 : 0.42), lava ? 2 : w.frozen ? 0 : 1, 0); if (lava && w.def.style) this.terrainMat.uniforms.uShoreCol.value.set(w.def.style.deep); }
  /** after the camera has moved: skip what it cannot see (grass cells, instanced copies) → the frustum, for whoever has more to cull */
  cull(camera) {
    const fr = (this._fr = this._fr || new THREE.Frustum()), pm = (this._pm = this._pm || new THREE.Matrix4());
    if (this.sown) this._settle(); camera.updateMatrixWorld(); _pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); if (this._fr0 && !this._stir && _pv.equals(pm)) return fr; this._fr0 = true; if (this._stir) this._stirred = true; this._stir = false; pm.copy(_pv); fr.setFromProjectionMatrix(pm);   // (a camera that has not moved sees what it saw — unless something small has come, gone or bent since)
    cullGrass(this.grassMeshes, fr, camera.position);
    // (the copies are gone through again only once the eye has really gone somewhere: each time they are, the shadows of all that stands still are drawn anew)
    const e = camera.matrixWorld.elements, w = this._from; if (!w || this._stirred || camera.projectionMatrix.elements[0] !== w[6] || Math.hypot(e[12] - w[0], e[13] - w[1], e[14] - w[2]) > 1.2 || e[8] * w[3] + e[9] * w[4] + e[10] * w[5] < 0.9993) { this._stirred = false; this._from = [e[12], e[13], e[14], e[8], e[9], e[10], camera.projectionMatrix.elements[0]]; cullInstances(this._inst, fr, camera.position); } return fr;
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
    const items = pts.map((p) => ({ x: p.x, y: p.y - 0.03, z: p.z, s: rng.range(0.75, 1.3) * (o.size ?? 1) * (typeof p.extra === 'number' ? p.extra : 1), rot: rng.next() * TAU, color: this._blade(cols, p.x, p.z) }));
    this.sown.push({ items, o });
  }
  /** the colour of a tuft there: it goes with the ground, in drifts, and no two are quite alike */
  _blade(cols, x, z) { const rng = this.rng, t = sat(this.noise.n2(x * 0.055 + 9, z * 0.055) * 0.9 + 0.5 + rng.range(-0.18, 0.18)) * (cols.length - 1), i0 = Math.min(cols.length - 2, Math.floor(t)), v = 0.92 + rng.next() * 0.14, c = _tint.copy(cols[i0]).lerp(cols[i0 + 1], t - i0); return [c.r * v, c.g * v, c.b * v]; }
  /** grass hangs over the rim of a step (world/ledge). o: as for addGrass; many: tufts to a metre; rect: where to look for the rim */
  addFringe(step, o = {}) {
    const cols = (o.colors || [0x5fae4e, 0x82c95a]).map((c) => new THREE.Color(c)), rng = this.rng, at = fringe(step, { noise: this.noise, rect: o.rect, yAt: (x, z) => this.yAt(x, z), rng, many: o.many ?? 6, where: o.where || null }); this.sown.push({ items: at.map((p) => ({ x: p.x, y: p.y, z: p.z, s: rng.range(0.8, 1.3) * (o.size ?? 1), rot: p.out, color: this._blade(cols, p.x, p.z) })), o: { ...o, hang: true } });
    const behind = fringe(step, { noise: this.noise, rect: o.rect, yAt: (x, z) => this.yAt(x, z), rng, many: (o.many ?? 6) * 0.8, where: o.where || null, band: [0.22, 1.15] }); this.sown.push({ items: behind.map((p) => ({ x: p.x, y: p.y - 0.02, z: p.z, s: rng.range(0.55, 0.9) * (o.size ?? 1), rot: rng.next() * TAU, color: this._blade(cols, p.x, p.z) })), o });   // (and stands on it, right to the edge)
  }
  // Two things do not stand in one place. What is set down by hand comes first (opts.keep, addProp); what is scattered after it takes the room that is left
  /** (x, z) is taken, r wide: whatever is scattered from here on keeps clear of it */
  keep(x, z, r) { this.taken.push([x, z, r]); }
  /** how much of something r wide there is room for at (x, z), beside all that stands there already: 1 all of it … 0 none */
  room(x, z, r) { let k = 1; for (const [a, b, q] of this.taken) { const d = Math.hypot(x - a, z - b) - q; if (d < r * k) k = Math.max(0, d / r); } return k; }
  /** nothing small is drawn growing within r of (x, z): a floor or a pit lies there. (Only drawn: `grassAt` still says what the ground is) */
  clearing(x, z, r) { this.bare.push([x, z, r]); }
  /** something lies on the turf at (x, z) — `key` names it — hx by hz to either side of its middle, turned by yaw: no blade comes up through it, as long as it is there (lay(key) alone: it is gone) */
  lay(key, x, z, hx, hz = hx, yaw = 0) {
    const was = this.laid.get(key); if (was) { this.laid.delete(key); this._relay(was); } if (x === undefined) return;
    const c = Math.cos(yaw), s = Math.sin(yaw), ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz, it = { x, z, hx, hz, c, s, box: [x - ex, z - ez, x + ex, z + ez] }; this.laid.set(key, it); this._relay(it);
  }
  /** is there a floor, or a pit, at (x, z)? */
  floored(x, z) { for (const [a, b, r] of this.bare) if ((x - a) * (x - a) + (z - b) * (z - b) < r * r) return true; return !!this.cover && this.cover.has(x, z); }
  /** … or anything that has been laid there since */
  buried(x, z) { if (this.floored(x, z)) return true; for (const q of this.laid.values()) { const dx = x - q.x, dz = z - q.z; if (Math.abs(dx * q.c - dz * q.s) < q.hx && Math.abs(dx * q.s + dz * q.c) < q.hz) return true; } return false; }
  _relay({ box }) {
    if (!this.grassMeshes) return; this._stir = true; const hid = this._hid || (this._hid = (x, z) => this.buried(x, z)); layGrass(this.grassMeshes, hid, box);
    for (const m of this._inst) if (m.userData.soft) { const c = m.userData.inst.ctr; for (let i = 0; i < c.length; i += 4) if (c[i] > box[0] && c[i] < box[2] && c[i + 2] > box[1] && c[i + 2] < box[3]) showInstance(m, i / 4, !hid(c[i], c[i + 2])); }
  }
  /**
   * Something r wide is on its way through (x, z): the bushes there are pressed flat, and come up again behind it. If it `stays`, there is no bush as long as it is there.
   * Said anew every frame by whoever moves things about → the bush that has this moment begun to give way, if one has
   */
  press(x, z, r, stays = false) { let hit = null; for (const b of this.brush) { const dx = b.x - x, dz = b.z - z, q = b.r + r; if (dx * dx + dz * dz > q * q) continue; if (!(b.held > 0) && b.down < 0.2) hit = b; b.held = 0.9; if (stays) b.shut = 0.9; } return hit; }
  _brush(dt) {
    for (const b of this.brush) {
      if (b.held > 0) b.held -= dt; else if (b.down < 0.004) continue; if (b.shut > 0) b.shut -= dt; const d = damp(b.down, b.held > 0 ? 1 : 0, b.held > 0 ? 13 : 2.6, dt), c = damp(b.gone, b.shut > 0 ? 1 : 0, b.shut > 0 ? 9 : 2.6, dt); if (b.held > 0 && d > 0.004 && Math.abs(d - b.down) < 0.002 && Math.abs(c - b.gone) < 0.002) continue; b.down = d < 0.004 ? 0 : d; b.gone = c < 0.004 ? 0 : c;
      this._stir = true; const y = (1 - 0.8 * b.down) * (1 - b.gone), w = (1 + 0.16 * b.down) * (1 - b.gone); for (const a of b.at) { if (!a.own) a.own = a.mesh.userData.inst.mats.slice(a.i * 16, a.i * 16 + 16); const o = a.own, M = _sixteen; for (let k = 0; k < 16; k++) M[k] = o[k]; for (let k = 0; k < 3; k++) { M[k] *= w; M[8 + k] *= w; M[4 + k] *= y; } setInstance(a.mesh, a.i, M); }
    }
  }
  /** a floor is laid at height y over the ground within r of (x, z): what is drawn of the ground there is kept under it. (What the ground *is* stays as it was: a floor follows it closely enough) */
  sink(x, z, r, y) { for (const m of [this.terrain, ...this.islands.map((s) => s.mesh)]) { if (!m) continue; const p = m.geometry.attributes.position; let any = false; for (let i = 0; i < p.count; i++) { const dx = p.getX(i) - x, dz = p.getZ(i) - z; if (dx * dx + dz * dz < r * r && p.getY(i) > y && p.getY(i) < y + 3) { p.setY(i, y); any = true; } } if (any) p.needsUpdate = true; } }
  /**
   * The first time it is looked at — by then whoever owns the stage has set everything down: what was sown comes up. Blades take the light their piece of ground has, and grow in
   * drifts, taller here and shorter there; nothing comes up through a floor
   */
  _settle() {
    const mean = this.texs[0].userData.mean, open = (x, z) => !this.floored(x, z), grown = []; this._inst = []; this.root.traverse((q) => { if (q.userData.inst) this._inst.push(q); });
    for (const { items, o } of this.sown) {
      const up = items.filter((it) => open(it.x, it.z)); for (const it of up) { it.s *= 0.82 + 0.34 * sat(this.noise.n2(it.x * 0.17 + 31, it.z * 0.17) * 0.9 + 0.5); if (this.map) it.light = this.map.lightAt(it.x, it.z); }
      const m = buildGrass(this.atm, up, { tipColor: o.tip ?? 0xdaf58c, root: mean, height: o.height ?? 0.5, hang: !!o.hang }); this.root.add(m); grown.push(...m.children);
    }
    this.grassMeshes = grown; for (const m of this._inst) if (m.userData.soft) { const c = m.userData.inst.ctr; for (let i = 0; i < c.length; i += 4) if (!open(c[i], c[i + 2])) showInstance(m, i / 4, false); }
    for (const it of this.laid.values()) this._relay(it); this.sown = null; if (this._q !== undefined) this.setQuality(this._q);
  }
  /** what stands on the ground by now, looked at from above (Cover) — but for whatever `loose` was said of (it is not from here, and may be gone tomorrow: see lay). What `turf` was said of is ground itself as far as its top is level with it: the face of a step */
  _survey() {
    const pad = 8, C = (this.cover = new Cover({ x0: -this.W / 2 - pad, z0: -this.D / 2 - pad, w: this.W + pad * 2, d: this.D + pad * 2, groundAt: (x, z) => this.markAt(x, z), body: [STEP + 0.05, 1.5] })), not = new Set([this.terrain, this.sky, ...this.islands.map((s) => s.mesh).filter(Boolean), ...this.waters.map((w) => w.mesh)]);
    const solid = this._solid;
    for (const c of this.root.children) { if (not.has(c) || c.userData.loose || c.userData.soft) continue; c.updateMatrixWorld(true); const I = c.userData.inst; if (I) { if (solid(c)) for (let i = 0; i < I.n; i++) C.add(c, I.mats.subarray(i * 16, i * 16 + 16), c.userData.turf ? 0.24 : undefined, c.userData.coarse ? c.userData.coarse.geo : null); continue; } c.traverseVisible((o) => { if (solid(o) && !o.isInstancedMesh) C.add(o, o.matrixWorld.elements); }); }
  }
  _solid = (o) => o.isMesh && o.geometry && o.geometry.attributes.position && !o.material.transparent && o.material.side !== THREE.BackSide && o.name !== 'outline' && !(o.material.defines && o.material.defines.ALPHA_CUT);
  /** the height of the tallest thing that stands from the start within r of (x, z), as high as it is drawn (−1e9: there is none, or nothing has been looked at yet) */
  overhead(x, z, r) { return this.cover ? this.cover.over(x, z, r) : -1e9; }
  /** something stands at (x, z), about r wide at its foot: the ground round it is a little darker */
  foot(x, z, r, k = 0.45) { if (this.map) this.map.shadeAt(x, z, r, k); }
  /** the lowest ground under feet [[x, z, r], …] — but no more than `most` below where any of them stands: something set down that low has no side of a foot in the air */
  footing(feet, most = 0.8) { let lo = 1e9, hi = -1e9; for (const [x, z, r] of feet) { const c = this.yAt(x, z); hi = Math.max(hi, c); lo = Math.min(lo, c); for (let k = 0; k < 8; k++) lo = Math.min(lo, this.yAt(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r)); } return Math.max(lo, hi - most); }
  /** set a thing whose foot is r wide down at (x, z) as it would stand on uneven ground: it leans with the slope (`lean` of it), and is in the ground as far as it takes for no side of it to hang in the air */
  settleOn(mesh, x, z, r, lean = 0.5) {
    const c = this.yAt(x, z), H = []; let gx = 0, gz = 0; for (let k = 0; k < 8; k++) { const a = k * 0.785398, h = Math.max(c - 1.5, Math.min(c + 1.5, this.yAt(x + Math.cos(a) * r, z + Math.sin(a) * r))); H.push(h); gx += (h * Math.cos(a)) / (4 * r); gz += (h * Math.sin(a)) / (4 * r); }
    gx *= lean; gz *= lean; let y = c; for (let k = 0; k < 8; k++) y = Math.min(y, H[k] - r * (gx * Math.cos(k * 0.785398) + gz * Math.sin(k * 0.785398)));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(-gx, 1, -gz).normalize()); mesh.position.set(x, Math.max(y, c - 0.6), z); mesh.quaternion.premultiply(q); return mesh;
  }
  /** add an arbitrary static mesh with optional box collider + nav blocker. feet: [[x, z, r], …] what it stands on, in its own frame, and how wide that is (else: its middle) */
  addProp(mesh, { x, z, y, rot = 0, collider = null, block = 0, surf = null, feet = null } = {}) {
    const on = feet && feet.map(([a, b, r]) => [x + a * Math.cos(rot) + b * Math.sin(rot), z - a * Math.sin(rot) + b * Math.cos(rot), r]), yy = y ?? (on ? this.footing(on) : this.yAt(x, z)); if (on) for (const [a, b, r] of on) this.keep(a, b, r); mesh.position.set(x, yy, z); mesh.rotation.y = rot; mesh.updateMatrixWorld(true); this.root.add(mesh); if (this.cover && !mesh.userData.loose) mesh.traverse((o) => { if (this._solid(o) && !o.isInstancedMesh) this.cover.add(o, o.matrixWorld.elements, 0, null, false); });   // (what comes once the stage stands keeps the turf down under it, but is in nobody's way: whoever set it down knows what it is)
    mesh.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    if (collider) { const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot); const one = !Array.isArray(collider[0]), stand = one && mesh.userData.stand ? mesh.userData.stand : 0; for (const c0 of one ? [collider] : collider) { const c = stand ? [c0[0], stand / 2, c0[2]] : c0, off = new THREE.Vector3(c[3] || 0, c[4] ?? c[1], c[5] || 0).applyQuaternion(q); this.staticBodies.push(new Body({ shape: 'box', half: [c[0], c[1], c[2]], mass: 0, pos: [x + off.x, yy + off.y, z + off.z], quat: q, user: { kind: 'prop', stand: stand ? yy + stand : 0 } })); } }
    if (block) { this.blockers.push({ x, z, r: block, s: surf }); this.foot(x, z, block * 1.15); this.keep(x, z, block * 1.15); }
    return mesh;
  }
  /** many copies of one crafted mesh (keeps its outline) with optional colliders / nav blockers */
  addInstanced(mesh, items, { collider = null, block = 0, surf = null, cast = true } = {}) {
    const its = items.map((it) => ({ ...it, y: it.y ?? this.yAt(it.x, it.z) }));
    this.root.add(instanced(mesh.geometry, mesh.material, its, { cast })); if (mesh.material.outlineMaterial) this.root.add(instanced(hullNormals(mesh.geometry), mesh.material.outlineMaterial, its, { cast: false, receive: false }));
    for (const it of its) { if (collider) this.staticBodies.push(new Body({ shape: 'box', half: [collider[0], collider[1], collider[2]], mass: 0, pos: [it.x, it.y + collider[1], it.z], user: { kind: 'prop' } })); if (block) this.blockers.push({ x: it.x, z: it.z, r: block, s: surf }); }
  }
  /** scale instance-heavy dressing with the engine's adaptive quality (0.5..1): less grass, and what stands about by the dozen (userData.coarse: {geo, lod, most}) drawn a step coarser */
  setQuality(q) { this._q = q; const k = sat(0.35 + 0.65 * (q - 0.5) / 0.5); for (const m of this.grassMeshes || []) m.geometry.instanceCount = Math.floor(m.userData.count * k); const less = q < 0.75 ? 1 : 0; this.root.traverse((m) => { const c = m.userData.coarse; if (c && c.less !== less) { c.less = less; m.geometry = lodView(c.geo, Math.min(c.most, c.lod + less)); } }); }
  update(dt) { for (const u of this.updaters) u(dt); this._brush(dt); }
  dispose() {
    if (this.map) this.map.dispose(); this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) { o.material.dispose(); if (o.material.outlineMaterial) o.material.outlineMaterial.dispose(); } });
    this.root.removeFromParent();
  }
}
