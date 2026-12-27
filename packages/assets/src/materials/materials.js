// Materials — toon material presets shared by the whole library (one instance per key: they share the atmosphere's uniforms, so they are never cloned).
// `ctx` is anything that carries the atmosphere: {atm}.
import * as N from 'ningine';
const { THREE } = N;
import { groundTex } from '../textures/textures.js';
import { INK } from '../themes/elements.js';
const mats = new Map();
export function mat(ctx, key, make) { let m = mats.get(key); if (!m) mats.set(key, (m = make())); return m; }
export const STONE = ['#77788e', '#9b9cb2', '#c4c4d6', '#f0e6d2'], WOOD = ['#7a5236', '#a67648', '#c99a62', '#e8c890'];
export function stoneMat(ctx) { return mat(ctx, 'stone', () => N.toon(ctx.atm, { vertexColors: true, map: groundTex('tile', STONE, 21), triplanar: 0.55, rim: 0.18, outline: 0.018, outlineColor: 0x2c2a3c })); }
export function woodMat(ctx) { return mat(ctx, 'wood', () => N.toon(ctx.atm, { vertexColors: true, map: groundTex('wood', WOOD, 22), triplanar: 0.7, rim: 0.25, outline: 0.016, outlineColor: 0x3a2418 })); }
export function rockMat(ctx) { return mat(ctx, 'rock', () => N.toon(ctx.atm, { vertexColors: true, map: groundTex('rock', ['#6c6a80', '#8e8ca2', '#b8b6c6', '#e8dcc8'], 23), triplanar: 0.6, rim: 0.2, outline: 0.02, outlineColor: 0x2c2a3c })); }
export function plainMat(ctx, key = 'plain', o = {}) { return mat(ctx, key, () => N.toon(ctx.atm, { vertexColors: true, rim: 0.35, outline: 0.015, ...o })); }
export function glowMat(ctx, color, key) { return mat(ctx, 'glow' + key, () => N.toon(ctx.atm, { vertexColors: true, emissive: color, rim: 0.9, rimColor: 0xffffff, spec: 0.6 })); }
export function withOutline(mesh) { N.addOutline(mesh); return mesh; }
/** stone that has just come up out of the black water */
export function drownedMat(ctx) { return mat(ctx, 'drowned', () => N.toon(ctx.atm, { vertexColors: true, color: 0x7f8bbc, map: groundTex('tile', STONE, 21), triplanar: 0.55, rim: 0.5, rimColor: INK.hi, spec: 0.4 })); }
export function lobeMaterial(atm, { sway = 0.05, rimColor = 0xf6ffd0 } = {}) { return N.toon(atm, { vertexColors: true, rim: 0.16, rimColor, sway: { amp: sway, freq: 1.5, start: 1.2 } }); }

/** foliage material (alpha-cut leaf cards, wind sway, soft sphere normals) */
export function foliageMaterial(atm, leafTex, { sway = 0.05, rim = 0.11, rimColor = 0xf6ffd0 } = {}) {
  // A spray and the solid crown it grows from must bend together, even after several minutes in the wind.
  return N.toon(atm, { map: leafTex, alphaCut: true, vertexColors: true, side: THREE.DoubleSide, soft: true, sway: { amp: sway, freq: 1.5, start: 1.2 }, rim, rimColor });
}
