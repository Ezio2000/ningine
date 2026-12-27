// Dressing — plants a stage with this library's trees, rocks, crystals and flowers. These are methods for a Stage (engine world/stage):
// mix them into its prototype and a level's `decorate` can call stage.addTrees(…) and friends. Solid things in play also block the way and get a collider.
// Nothing grows inside anything else: what is scattered takes the room that is left where it falls (stage.room) — a tree with too little stays small, one with none is not there — and is
// itself in the way of what comes after. (It has drawn its lot by then: one that is left out moves nothing else.)
import * as N from 'ningine';
const { THREE } = N;
import { leafTex as leafCard } from '../textures/textures.js';
import { foliageMaterial, lobeMaterial } from '../materials/materials.js';
import { makeTree, leafStyle } from './trees.js';
import { rockGeometry, crystalGeometry } from './rocks.js';
import { flowerGeometry } from './plants.js';
/** what is scattered is modelled once: the same tree or rock, asked for again by another stage, is there already */
const once = (key, args, make) => N.resources.get('dress:' + key + JSON.stringify(args), make);
/** how wide a tree's crown is, and how wide its foot (at scale 1): the one keeps clear of what stands there, the other is what later comers keep clear of */
const CROWN = { pine: 1.7, broadleaf: 2.2, blossom: 2.2, bush: 1.1, dead: 1.1 }, FOOT = { pine: 0.9, broadleaf: 1.2, blossom: 1.2, bush: 0.8, dead: 0.6 }, LEAST = 0.6;

export const dressing = {
  addTrees(kind, count, o = {}) {
    const variants = o.variants ?? 3, rng = this.rng, leafTex = leafCard(o.leafStyle || leafStyle(kind));
    const fmat = (this._fmat = this._fmat || new Map()).get(leafTex) || foliageMaterial(this.atm, leafTex, { rimColor: o.rimColor ?? 0xf6ffd0 }); this._fmat.set(leafTex, fmat);
    const pts = this._scatter(count, o.minDist ?? 4.5, o.where, o.rect);
    for (let v = 0; v < variants; v++) {
      const seed = (o.seed ?? 100) + v * 17, opt = { ...this.def.theme.foliage?.[kind], ...o.opt, lobeDetail: o.rect && count >= 30 ? 1 : 2 }, t = once('tree', [kind, seed, opt], () => makeTree(kind, seed, opt)), items = [], bushes = [];
      pts.forEach((p, i) => { if (i % variants !== v) return; let s = rng.range(...(o.scale || [0.9, 1.35])); const it = { x: p.x, y: p.y - 0.15, z: p.z, s, rot: rng.next() * N.TAU, color: o.tints ? rng.pick(o.tints) : 0xffffff };
        const k = this.room(p.x, p.z, (CROWN[kind] ?? 1.6) * s); if (k < LEAST) return; it.s = s *= k; this.keep(p.x, p.z, (FOOT[kind] ?? 0.9) * s); items.push(it); this.foot(p.x, p.z, kind === 'bush' ? 1.1 * s : kind === 'dead' ? 0.7 * s : 1.5 * s, kind === 'dead' ? 0.3 : 0.42);
        if (kind !== 'bush' && this.inPlay(p.x, p.z)) this.posts.push({ x: p.x, z: p.z, y: p.y - 0.15, wide: N.profile([t.trunk, t.branches ?? t.lobes], s) }); if (kind === 'bush' && this.inPlay(p.x, p.z)) bushes.push({ x: p.x, z: p.z, r: 0.75 * s, down: 0, gone: 0, held: 0, shut: 0, at: [], i: items.length - 1 });
        if (this.inPlay(p.x, p.z) && kind !== 'bush') { this.blockers.push({ x: p.x, z: p.z, r: 0.75 * s, s: p.surf }); this.staticBodies.push(new N.Body({ shape: 'box', half: [0.3 * s, 2, 0.3 * s], mass: 0, pos: [p.x, p.y + 1.6, p.z], user: { kind: 'tree' } })); } });
      if (!items.length) continue;
      const far = !!(o.rect && count >= 30), plant = (m) => { this.root.add(m); for (const b of bushes) b.at.push({ mesh: m, i: b.i }); }; this.brush.push(...bushes);
      if (t.trunk) plant(N.instanced(t.trunk, this.tmat, items.map((it) => ({ ...it, color: 0xffffff })), { cast: !far }));
      if (t.lobes) { const lm = (this._lmat = this._lmat || new Map()).get(o.rimColor ?? 0) || lobeMaterial(this.atm, { rimColor: o.rimColor ?? 0xf6ffd0 }); this._lmat.set(o.rimColor ?? 0, lm); plant(N.instanced(t.lobes, lm, items, { cast: !far })); }
      if (t.leaves) plant(N.instanced(t.leaves, fmat, items, { cast: false }));
    }
    return pts;
  },
  addRocks(count, o = {}) {
    const rng = this.rng, pts = this._scatter(count, o.minDist ?? 3, o.where ?? ((x, z, y, sl) => sl < 1.2), o.rect), variants = 3;
    const mat = o.mat || this.rockMat;
    for (let v = 0; v < variants; v++) {
      const seed = (o.seed ?? 10) + v, opt = { colors: o.colors || [0xb9b9c8, 0xffffff], squash: o.squash || [1, rng.range(0.6, 0.95), 1], faceted: o.faceted ?? true, amp: o.amp ?? 0.36, detail: o.rect ? 1 : 2, moss: o.moss ?? this.def.theme.rockMoss ?? null }, g = once('rock', [this.def.seed, seed, opt], () => rockGeometry(this.noise, seed, opt)), items = [];
      pts.forEach((p, i) => { if (i % variants !== v) return; const s = rng.range(...(o.scale || [0.5, 1.5])), it = { x: p.x, y: p.y + (o.sink ?? -0.15) * s, z: p.z, s, rot: rng.next() * N.TAU, tilt: [rng.range(-0.2, 0.2), rng.range(-0.2, 0.2)] };
        if (this.room(p.x, p.z, 0.65 * s) < 1) return; this.keep(p.x, p.z, 0.9 * s); items.push(it); if (this.inPlay(p.x, p.z)) this.posts.push({ x: p.x, z: p.z, y: it.y, wide: N.profile([g], s, 4) }); this.foot(p.x, p.z, 1.15 * s, 0.5);   // (a rock is as big as it is: where there is no room for it, it is not. It may lie under a crown, but not in the trunk)
        if (this.inPlay(p.x, p.z) && s > 0.8) { this.blockers.push({ x: p.x, z: p.z, r: 0.8 * s, s: p.surf }); this.staticBodies.push(new N.Body({ shape: 'sphere', radius: 0.8 * s, mass: 0, pos: [p.x, p.y + 0.1 * s, p.z], user: { kind: 'rock' } })); } });
      if (items.length) this.root.add(N.instanced(g, mat, items, { cast: !o.rect }));
    }
    return pts;
  },
  addCrystals(count, o = {}) {
    const rng = this.rng, pts = this._scatter(count, o.minDist ?? 4, o.where, o.rect);
    const mat = N.toon(this.atm, { vertexColors: true, emissive: o.emissive ?? 0x8a6aff, rim: 0.9, rimColor: o.rim ?? 0xffffff, spec: 0.8 });
    for (let v = 0; v < 2; v++) {
      const seed = (o.seed ?? 3) + v, opt = { colors: o.colors || [0x6a4cff, 0xd8c8ff], h: o.h ?? 1.8 }, g = once('crystal', [seed, opt], () => crystalGeometry(seed, opt)), items = [];
      pts.forEach((p, i) => { if (i % 2 !== v) return; let s = rng.range(...(o.scale || [0.7, 1.6])); const it = { x: p.x, y: p.y - 0.1, z: p.z, s, rot: rng.next() * N.TAU }; const k = this.room(p.x, p.z, 0.7 * s); if (k < LEAST) return; it.s = s *= k; this.keep(p.x, p.z, 0.7 * s); items.push(it); if (this.inPlay(p.x, p.z)) this.posts.push({ x: p.x, z: p.z, y: it.y, wide: N.profile([g], s, 8) }); this.foot(p.x, p.z, 0.8 * s, 0.35);
        if (this.inPlay(p.x, p.z) && s > 0.9) { this.blockers.push({ x: p.x, z: p.z, r: 0.6 * s, s: p.surf }); this.staticBodies.push(new N.Body({ shape: 'box', half: [0.35 * s, 0.9 * s, 0.35 * s], mass: 0, pos: [p.x, p.y + 0.8 * s, p.z], user: { kind: 'crystal' } })); } });
      if (items.length) this.root.add(N.instanced(g, mat, items));
    }
    return pts;
  },
  addFlowers(count, o = {}) {
    const rng = this.rng, pts = this._scatter(count, 0.3, o.where ?? ((x, z, y, sl, lq) => sl < 0.45 && !lq), o.rect || [-this.W / 2 - 6, -this.D / 2 - 6, this.W + 12, this.D + 12]);
    const pal = o.colors || [0xffffff, 0xffe27a, 0xff9ec4, 0xa8c8ff];
    const mat = (this._flMat = this._flMat || N.toon(this.atm, { vertexColors: true, side: THREE.DoubleSide, rim: 0, sway: { amp: 0.25, freq: 2.2, start: 0.05 }, glowAll: o.glow ?? 0.05, emissive: 0xffffff }));
    pal.forEach((c, v) => {
      const items = [];
      pts.forEach((p, i) => {
        if (i % pal.length !== v) return;
        const patch = this.noise.n2(p.x * 0.32, p.z * 0.32), s = rng.range(0.8, 1.42) * (1 + patch * 0.5) * (o.size ?? 1), rot = rng.next() * N.TAU;
        items.push({ x: p.x, y: p.y, z: p.z, s, rot });
        // Smaller blooms share a thicket and a draw call, but still stand and yield to buildings on their own. No further rolls on the stage RNG.
        if (patch > 0.14) for (const a of [rot, rot + 2.1]) {
          const x = p.x + Math.cos(a) * 0.44 * s, z = p.z + Math.sin(a) * 0.44 * s, y = this.markAt(x, z);
          if (Math.abs(y - p.y) < 0.13 && this.grassAt(x, z)) items.push({ x, y, z, s: s * 0.68, rot: a + 0.4 });
        }
      });
      if (items.length) { const look = [c, o.core ?? 0xffbf35, o.stem ?? 0x4f9a4a], m = N.instanced(once('flower', look, () => flowerGeometry(...look)), mat, items, { cast: false }); m.userData.soft = true; this.root.add(m); }
    });
  },
};
