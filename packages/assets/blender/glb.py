"""glb — writes a model as a GLB (glTF 2.0, KHR_mesh_quantization): one mesh for each distance, a skeleton whose bones all lie square to the world at rest, two sheets (what it looks like; which of it is an
element's: how much, which tone, how bright), and in `extras` what the engine paints by itself. Read by the engine's resources/model.js, and by any viewer of glTF"""
import json, struct, io, numpy as np
from PIL import Image

def mesh_arrays(o, bones):
    """an object → arrays with one entry for each corner that differs (place, normal, sheet)"""
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles); tl = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); game = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = game(co.reshape(-1, 3)); cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = game(cn.reshape(-1, 3)); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2).copy(); uv[:, 1] = 1 - uv[:, 1]
    surf = np.zeros((len(me.vertices), 4), np.float32)
    if 'surf' in me.attributes: a = np.empty(len(me.vertices) * 4, np.float32); me.attributes['surf'].data.foreach_get('color', a); surf = a.reshape(-1, 4)
    if 'puff' in me.attributes: a = np.empty(len(me.vertices) * 3, np.float32); me.attributes['puff'].data.foreach_get('vector', a); a = game(a.reshape(-1, 3)); l = np.linalg.norm(a, axis=1); k = l > 0.5; cn = np.where(k[lv][:, None], (a / np.maximum(l, 1e-6)[:, None])[lv], cn)   # (a leaf is lit as the mass it belongs to)
    key = np.concatenate([lv[:, None], np.round(cn * 100).astype(np.int32), np.round(uv * 4096).astype(np.int32)], 1); _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); vi = lv[first]
    out = dict(position=co[vi], normal=cn[first], uv=np.clip(uv[first], 0, 1), surf=surf[vi], index=inv[tl])
    if bones:
        ids = {g.index: bones.index(g.name) for g in o.vertex_groups if g.name in bones}; J = np.zeros((len(me.vertices), 4), np.uint8); W = np.zeros((len(me.vertices), 4), np.float32)
        for i, v in enumerate(me.vertices):
            gs = sorted(((g.weight, ids[g.group]) for g in v.groups if g.group in ids), reverse=True)[:4]
            for k, (w, j) in enumerate(gs): J[i, k] = j; W[i, k] = w
        W[W.sum(1) < 1e-6, 0] = 1; W /= W.sum(1, keepdims=True); out['joints'] = J[vi]; out['weights'] = W[vi]
    return out

PICTURES = 0
def write(path, name, levels, bones, color, mask=None, extras=None, alpha=None):
    """→ how many bytes it comes to"""
    global PICTURES; PICTURES = 0; blob = bytearray(); views = []; acc = []; meshes = []; nodes = []
    def view(b, target=None):
        while len(blob) % 4: blob.append(0)
        views.append({k: v for k, v in dict(buffer=0, byteOffset=len(blob), byteLength=len(b), target=target).items() if v is not None}); blob.extend(b); return len(views) - 1
    def accessor(a, comp, kind, norm=False, target=34962, **k): acc.append(dict(bufferView=view(a.tobytes(), target), componentType=comp, count=len(a), type=kind, **({'normalized': True} if norm else {}), **k)); return len(acc) - 1
    pad = lambda a, v=0: np.concatenate([a, np.full((len(a), 1), v, a.dtype)], 1)
    for i, L in enumerate(levels):
        P = L['position'].astype(np.float32); at = dict(POSITION=accessor(P, 5126, 'VEC3', min=P.min(0).tolist(), max=P.max(0).tolist())); nq = pad(np.round(np.clip(L['normal'], -1, 1) * 127).astype(np.int8)); acc.append(dict(bufferView=view(nq.tobytes(), 34962), componentType=5120, count=len(nq), type='VEC3', normalized=True)); views[-1]['byteStride'] = 4; at['NORMAL'] = len(acc) - 1
        at['TEXCOORD_0'] = accessor(np.round(L['uv'] * 65535).astype(np.uint16), 5123, 'VEC2', True); at['_SURF'] = accessor(np.round(np.clip(L['surf'], 0, 1) * 255).astype(np.uint8), 5121, 'VEC4', True)
        if 'joints' in L: at['JOINTS_0'] = accessor(L['joints'], 5121, 'VEC4'); w = np.round(L['weights'] * 255).astype(np.int32); w[:, 0] += 255 - w.sum(1); at['WEIGHTS_0'] = accessor(np.clip(w, 0, 255).astype(np.uint8), 5121, 'VEC4', True)
        ix = L['index']; big = len(P) > 65535; meshes.append(dict(name=f'{name}.{i}', primitives=[dict(attributes=at, indices=accessor(ix.astype(np.uint32 if big else np.uint16), 5125 if big else 5123, 'SCALAR', target=34963), material=0)])); nodes.append({**dict(name=f'{name}.{i}', mesh=i), **({'skin': 0} if bones else {})})
    def picture(a, **k): global PICTURES; f = io.BytesIO(); Image.fromarray(a).save(f, 'WEBP', **k); PICTURES += len(f.getvalue()); return view(f.getvalue())
    img = color if alpha is None else np.dstack([color, alpha]); images = [dict(bufferView=picture(img, quality=86, method=6), mimeType='image/webp')]; mat = dict(name=name, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=0.9)); tex = [dict(extensions=dict(EXT_texture_webp=dict(source=0)))]
    if mask is not None: images.append(dict(bufferView=picture(mask, quality=84, method=6), mimeType='image/webp')); tex.append(dict(extensions=dict(EXT_texture_webp=dict(source=1)))); mat['emissiveTexture'] = dict(index=1); mat['emissiveFactor'] = [0, 0, 0]
    doc = dict(asset=dict(version='2.0', generator='ningine forge (Blender)'), extensionsUsed=['KHR_mesh_quantization', 'EXT_texture_webp'], extensionsRequired=['KHR_mesh_quantization', 'EXT_texture_webp'], scene=0, meshes=meshes, materials=[mat], textures=tex, images=images)
    if bones:
        base = len(nodes); kids = {}; [kids.setdefault(b['parent'], []).append(base + i) for i, b in enumerate(bones)]
        for i, b in enumerate(bones): p = bones[b['parent']]['at'] if b['parent'] >= 0 else [0, 0, 0]; nodes.append({**dict(name=b['name'], translation=[float(x - y) for x, y in zip(b['at'], p)]), **({'children': kids[i]} if i in kids else {})})
        inv = np.tile(np.eye(4, dtype=np.float32), (len(bones), 1, 1))
        for i, b in enumerate(bones): inv[i, 3, :3] = [-v for v in b['at']]
        acc.append(dict(bufferView=view(inv.tobytes()), componentType=5126, count=len(bones), type='MAT4')); doc['skins'] = [dict(joints=[base + i for i in range(len(bones))], inverseBindMatrices=len(acc) - 1, skeleton=base)]; roots = kids[-1]
    else: roots = []
    doc.update(nodes=nodes, scenes=[dict(nodes=[0] + roots)], accessors=acc, bufferViews=views, buffers=[dict(byteLength=len(blob))]); extras and doc.update(extras=extras)
    js = json.dumps(doc, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); blob += b'\0' * (-len(blob) % 4); data = struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(blob)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob); open(path, 'wb').write(data); return len(data)   # (about a third of it each: corners, what it looks like, what is an element's)
