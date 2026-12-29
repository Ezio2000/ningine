// ningine/resources/model — models made elsewhere (Blender: packages/assets/blender) and written out as GLB (glTF 2.0). Read here into what the engine draws: one buffer with every density of the mesh in
// it (mesh/geom: useLod), a skeleton for Animator, the sheets it is painted with, and what the engine has to do by itself for it (`extras`: eyes, …). It reads what our own writer writes — one skin whose
// bones lie square to the world at rest, meshes from near to far, WebP pictures — and is no general glTF loader.
import * as THREE from 'three';
import { resources } from './resources.js';

const KIND = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, WIDE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
/** what an attribute is called there, and here */
const NAME = { POSITION: 'position', NORMAL: 'normal', TEXCOORD_0: 'uv', COLOR_0: 'color', _SURF: 'aSurf', JOINTS_0: 'skinIndex', WEIGHTS_0: 'skinWeight' };

export class Model {
  constructor(o) { Object.assign(this, o); }
  /** bones for one more of it: {root, bones, byName, skeleton}, as Animator takes them */
  makeSkeleton() {
    const byName = {}, bones = this.bones.map((b) => { const q = new THREE.Bone(), p = b.parent < 0 ? null : this.bones[b.parent]; q.name = b.name; q.position.set(b.at[0] - (p ? p.at[0] : 0), b.at[1] - (p ? p.at[1] : 0), b.at[2] - (p ? p.at[2] : 0)); q.userData.rest = q.position.clone(); if (p) byName[p.name].add(q); return (byName[b.name] = q); });
    return { root: bones[0], bones, byName, skeleton: new THREE.Skeleton(bones) };
  }
}

/** a GLB in memory → (a promise of) a Model: {name, geo, bones: [{name, parent, at}], map, mask, extras} */
export async function parseModel(data) {
  const V = new DataView(data), jl = V.getUint32(12, true), doc = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, jl))), at = 28 + jl, view = (i) => { const v = doc.bufferViews[i]; return [at + (v.byteOffset || 0), v]; };
  const read = (i) => { const a = doc.accessors[i], T = KIND[a.componentType], n = WIDE[a.type], [o, v] = view(a.bufferView), step = v.byteStride ? v.byteStride / T.BYTES_PER_ELEMENT : n; return { data: new T(data, o + (a.byteOffset || 0), a.count * step), size: step, normalized: !!a.normalized, count: a.count }; };
  const levels = doc.meshes.map((m) => { const p = m.primitives[0], q = {}; for (const k in p.attributes) if (NAME[k]) q[NAME[k]] = read(p.attributes[k]); return { q, index: read(p.indices) }; });
  // every density in one buffer, each drawn by its own stretch of the index
  const geo = new THREE.BufferGeometry(), total = levels.reduce((s, l) => s + l.q.position.count, 0), many = levels.reduce((s, l) => s + l.index.count, 0), ix = total > 65535 ? new Uint32Array(many) : new Uint16Array(many), lods = [];
  for (const k in levels[0].q) { const a = levels[0].q[k], all = new a.data.constructor(total * a.size); let o = 0; for (const l of levels) { all.set(l.q[k].data, o); o += l.q[k].data.length; } geo.setAttribute(k, new THREE.BufferAttribute(all, a.size, a.normalized)); }
  { let v = 0, o = 0; for (const l of levels) { for (let i = 0; i < l.index.count; i++) ix[o + i] = l.index.data[i] + v; lods.push({ start: o, count: l.index.count }); o += l.index.count; v += l.q.position.count; } } geo.setIndex(new THREE.BufferAttribute(ix, 1)); geo.userData.lods = lods; geo.setDrawRange(0, lods[0].count); geo.computeBoundingSphere(); geo.computeBoundingBox();
  const picture = async (i) => { if (i === undefined) return null; const t = doc.textures[i], im = doc.images[t.extensions ? t.extensions.EXT_texture_webp.source : t.source], [o, v] = view(im.bufferView), bmp = await createImageBitmap(new Blob([new Uint8Array(data, o, v.byteLength)], { type: im.mimeType }), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), x = new THREE.Texture(bmp); x.flipY = false; x.colorSpace = THREE.NoColorSpace; x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; x.needsUpdate = true; return x; };
  const M = doc.materials[0], [map, mask] = await Promise.all([picture(M.pbrMetallicRoughness.baseColorTexture?.index), picture(M.emissiveTexture?.index)]);
  const skin = doc.skins && doc.skins[0], bones = []; if (skin) { const up = new Map(); doc.nodes.forEach((n, i) => (n.children || []).forEach((c) => up.set(c, i))); for (const j of skin.joints) { const p = up.has(j) ? skin.joints.indexOf(up.get(j)) : -1, t = doc.nodes[j].translation || [0, 0, 0], b = p < 0 ? [0, 0, 0] : bones[p].at; bones.push({ name: doc.nodes[j].name, parent: p, at: t.map((x, k) => x + b[k]) }); } }
  return new Model({ name: M.name, geo, bones, map, mask, extras: doc.extras || {} });
}

/** a file that was packed (gzip) when it was put where it is fetched from is unpacked here, whatever the server knows about it */
const unpack = (data) => { const b = new Uint8Array(data, 0, 2); return b[0] === 0x1f && b[1] === 0x8b ? new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : data; };
const loading = resources.scope('model:');
/** the model at a URL (fetched once; everybody who asks for it gets the same) → a promise of it. What is there already: `modelAt(url)` */
export const loadModel = (url) => loading.get(url, () => { const p = fetch(url).then((r) => { if (!r.ok) throw new Error(`model ${url}: HTTP ${r.status}`); return r.arrayBuffer(); }).then(unpack).then(parseModel).then((m) => { urls.add(url); return (p.model = m); }); p.catch(() => loading.drop(url)); return p; });
export const modelAt = (url) => (loading.has(url) ? loading.get(url).model || null : null);
const urls = new Set();
/** the addresses of the models that are there */
export const modelsThere = () => [...urls];
/** nobody needs it for now: what it holds on the graphics card and in memory is let go of. Whoever asks for it again has it fetched again */
export function dropModel(url) { const m = modelAt(url); urls.delete(url); loading.drop(url); if (!m) return; for (const g of [m.geo, ...Object.values(m.geo.userData.views || {})]) g.dispose(); for (const t of [m.map, m.mask]) if (t) { t.dispose(); if (t.image && t.image.close) t.image.close(); } }
