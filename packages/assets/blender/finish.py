"""Finish — from the parts of a Model (forge.py) to one mesh that can be drawn: fused, weighted, unwrapped, painted, shaded, thinned out, written."""
import bpy, math, time, os, numpy as np
from scipy import ndimage
import forge as F
from forge import V, rgb, lerp, smooth, noise, fbm
import glb

def game(co): return np.stack([co[:, 0], co[:, 2], -co[:, 1]], 1)
def verts(me): a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return game(a.reshape(-1, 3).astype(float))
def select(*os_):
    bpy.ops.object.select_all(action='DESELECT')
    for o in os_: o.hide_set(False); o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]

def fuse(m):
    """the soft parts, each an object of its own in the collection `parts`, and over them one skin: union and fillet of their volumes, group by group (geometry nodes).
    What comes in pairs is fused to the body one side at a time and the two sides are laid over each other at the end, so that no web grows between a left leg and a right one"""
    coll = bpy.data.collections.new('parts'); bpy.context.scene.collection.children.link(coll); ng = bpy.data.node_groups.new('fuse', 'GeometryNodeTree'); ng.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry'); N, L = ng.nodes, ng.links
    def solid(p, name):
        o = F.ball_mesh(name, *p.a) if p.kind == 'ball' else F.tube(name, p.a[0], p.a[1], 20)
        for c in list(o.users_collection): c.objects.unlink(o)
        coll.objects.link(o); o.hide_render = True; o.hide_set(True); return o
    def side(p):   # 1: its left, -1: its right, 0: of the middle (or a pair that meets there)
        x, r = (np.array([p.a[0][0]]), np.array([max(p.a[1])])) if p.kind == 'ball' else (np.asarray(p.a[0], float)[:, 0], np.asarray(p.a[1], float)); return 1 if np.all(x - r > 0) else -1 if np.all(x + r < 0) else 0
    band = max(3, max(g[2] for g in m.groups) // 6 + 3); made = {}
    def volume(p, name):
        if id(p) not in made:
            i = N.new('GeometryNodeObjectInfo'); i.inputs['Object'].default_value = solid(p, name); i.transform_space = 'RELATIVE'; s = N.new('GeometryNodeMeshToSDFGrid'); s.inputs['Voxel Size'].default_value = m.voxel; s.inputs['Band Width'].default_value = band; L.new(i.outputs['Geometry'], s.inputs['Mesh']); made[id(p)] = s.outputs[0]
        return made[id(p)]
    sides = {side(p) for soft, _, _ in m.groups for p in soft} - {0}; grids = {}
    for sd in sorted(sides) or [0]:
        grid = None
        for soft, cuts, fillet in m.groups:
            soft = [p for p in soft if side(p) in (0, sd)]
            if soft:
                u = N.new('GeometryNodeSDFGridBoolean'); u.operation = 'UNION'
                for p in soft: L.new(volume(p, f'{(p.bone if isinstance(p.bone, str) else p.bone[0]) if p.bone else "part"}.{len(made)}'), u.inputs[1])
                if grid: L.new(grid, u.inputs[1])
                grid = u.outputs[0]
            if cuts:
                d = N.new('GeometryNodeSDFGridBoolean'); d.operation = 'DIFFERENCE'; L.new(grid, d.inputs[0])
                for p in cuts: L.new(volume(p, f'cut.{len(made)}'), d.inputs[1])
                grid = d.outputs[0]
            if fillet: f = N.new('GeometryNodeSDFGridFillet'); f.inputs['Iterations'].default_value = fillet; L.new(grid, f.inputs['Grid']); grid = f.outputs[0]
        grids[sd] = grid
    if len(grids) > 1:
        u = N.new('GeometryNodeSDFGridBoolean'); u.operation = 'UNION'; [L.new(g, u.inputs[1]) for g in grids.values()]; grid = u.outputs[0]
    g = N.new('GeometryNodeGridToMesh'); g.inputs['Threshold'].default_value = 0.0; g.inputs['Adaptivity'].default_value = 0.0; L.new(grid, g.inputs['Grid']); out = N.new('NodeGroupOutput'); L.new(g.outputs[0], out.inputs[0])
    o = bpy.data.objects.new('skin', bpy.data.meshes.new('skin')); bpy.context.scene.collection.objects.link(o); o.modifiers.new('fuse', 'NODES').node_group = ng; o.modifiers.new('smooth', 'SMOOTH').iterations = m.even; o.modifiers['smooth'].factor = 0.35; F.bake(o); thin(o, m.faces); F.outward(o); o.data.shade_smooth(); return o

def thin(o, goal):
    n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if n > goal: d = o.modifiers.new('thin', 'DECIMATE'); d.ratio = goal / n; d.use_collapse_triangulate = True; F.bake(o)
    return o
def weigh(m, o, P):
    """how much each bone has of each corner of the skin: read off the parts, then evened out along the skin"""
    if not m.bones: return None
    B = {b[0]: i for i, b in enumerate(m.bones)}; W = np.zeros((len(P), len(m.bones)))
    for p in m.soft:
        if p.bone is None: continue
        d, u = p.dist(P); w = np.exp(-np.maximum(d, 0) / (m.voxel * 1.7))
        if isinstance(p.bone, (list, tuple)): W += w[:, None] * along(m, p.bone, P); continue
        if p.bone2: s = smooth(0, 1, u); W[:, B[p.bone]] += w * (1 - s); W[:, B[p.bone2]] += w * s
        else: W[:, B[p.bone]] += w
    W /= np.maximum(W.sum(1, keepdims=True), 1e-12); E = np.empty(len(o.data.edges) * 2, np.int32); o.data.edges.foreach_get('vertices', E); E = E.reshape(-1, 2); n = np.bincount(E.ravel(), minlength=len(P))[:, None]
    for _ in range(4): S = np.zeros_like(W); np.add.at(S, E[:, 0], W[E[:, 1]]); np.add.at(S, E[:, 1], W[E[:, 0]]); W = W * 0.5 + 0.5 * S / np.maximum(n, 1)
    return W
def hang(m, h, P):
    """the same for a hard part: all of it on one bone, or handed on from bone to bone"""
    if not m.bones: return None
    return along(m, h['bone'] if isinstance(h['bone'], (list, tuple)) else [h['bone']] + ([h['bone2']] if h['bone2'] else []), P)
def along(m, names, P):
    """handed on from bone to bone along the line they make"""
    B = {b[0]: i for i, b in enumerate(m.bones)}; at = {b[0]: np.array(b[2]) for b in m.bones}; W = np.zeros((len(P), len(m.bones)))
    if len(names) == 1: W[:, B[names[0]] if names[0] else 0] = 1; return W
    Q = np.array([at[n] for n in names]); _, u = F.d_line(P, Q, 0.0); L = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(Q, axis=0), axis=1))]); L /= L[-1]
    for i in range(len(names) - 1): t = (u - L[i]) / (L[i + 1] - L[i]); k = (t >= 0) & (t <= 1) if i == 0 else (t > 0) & (t <= 1); s = smooth(0, 1, t[k]); W[k, B[names[i]]] += 1 - s; W[k, B[names[i + 1]]] += s
    return W
def groups(o, m, W):
    if not m.bones: return
    for i, b in enumerate(m.bones):
        g = o.vertex_groups.new(name=b[0]); w = W[:, i]
        for v in np.nonzero(w > 1e-3)[0]: g.add([int(v)], float(w[v]), 'REPLACE')

class Texels:
    """every texel of the model's sheet, where it lies on the model at rest: P (its place), M (the same with x ≥ 0), N (outward), part (0: the skin, i: the i-th hard part). `mark` paints on it"""
    def __init__(t, m, P, N, part): t.m = m; t.P = P; t.M = P * [1, 1, 1]; t.M[:, 0] = np.abs(t.M[:, 0]); t.N = N; t.part = part; n = len(P); t.c = np.ones((n, 3)); t.tw = np.zeros(n); t.tv = np.full(n, 0.5); t.glow = np.zeros(n); t.px = 0.004
    def on(t, *names): k = np.zeros(len(t.P), bool); [np.logical_or(k, t.part == (0 if n == 'skin' else i + 1), out=k) for n in names for i, h in enumerate(t.m.hard if n != 'skin' else [None]) if n == 'skin' or h['name'] == n]; return k
    def mark(t, d, c=None, to=None, el=None, elTo=None, along=None, k=1.0, soft=0.0, on='skin', rough=0.0, glow=None, mul=None, u=None):
        """paint where d < 0 (one distance for each texel). c → to, el → elTo: as for a part; k: how much; soft: how far its edge runs; rough: how unsteady the hand is; mul: only darken / tint by that"""
        d = d[0] if isinstance(d, tuple) else d
        if rough: d = d + (fbm(t.P, 26, 5, 2) - 0.5) * rough * 2
        w = t.px * 0.8 + soft; a = (1 - smooth(-w, w, d)) * k
        if on is not None: a = a * t.on(*(on if isinstance(on, (list, tuple)) else [on]))
        q = a > 1e-3
        if not q.any(): return t
        a = a[q]; f = np.zeros(len(a)) if along is None else np.clip((t.P[q] - np.asarray(along[0], float)) @ (np.asarray(along[1], float) - along[0]) / np.sum((np.asarray(along[1], float) - along[0]) ** 2), 0, 1)
        if along is not None and len(along) > 2: f = np.clip((t.M[q] - np.asarray(along[0], float)) @ (np.asarray(along[1], float) - along[0]) / np.sum((np.asarray(along[1], float) - along[0]) ** 2), 0, 1)
        if u is not None: f = u[q]
        if mul is not None: t.c[q] *= lerp(1, rgb(mul), a[:, None]); t.tv[q] = lerp(t.tv[q], t.tv[q] * 0.7, a * (t.tw[q] > 0.5)); return t
        tw0 = 1.0 if el is not None else 0.0; tw1 = 1.0 if elTo is not None else (0.0 if to is not None else tw0); tw = lerp(tw0, tw1, f); tv = lerp(el if el is not None else elTo or 0.5, elTo if elTo is not None else (el or 0.5), f)
        if c is not None or to is not None: col = rgb(c if c is not None else to) * (1 - f[:, None]) + rgb(to if to is not None else c) * f[:, None]; t.c[q] = lerp(t.c[q], col, a[:, None])
        if el is not None or elTo is not None or c is not None: nw = lerp(t.tw[q], tw, a); t.tv[q] = np.where(tw > 0.01, lerp(np.where(t.tw[q] < 0.02, tv, t.tv[q]), tv, a), t.tv[q]); t.tw[q] = nw
        if glow is not None: t.glow[q] = lerp(t.glow[q], glow, a)
        return t

def rasterize(uv, tri, S):
    """which triangle each texel of an S×S sheet belongs to (-1: none), and where in it"""
    T = np.full((S, S), -1, np.int32); bc = np.zeros((S, S, 3), np.float32); A = uv[tri] * S - 0.5
    for i, (a, b, c) in enumerate(A):
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int); x0 = max(x0, 0); y0 = max(y0, 0); x1 = min(x1, S - 1); y1 = min(y1, S - 1)
        if x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(den) < 1e-9: continue
        u = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / den; v = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / den; w = 1 - u - v; e = -0.02; k = (u >= e) & (v >= e) & (w >= e)
        if k.any(): s = T[y0:y1 + 1, x0:x1 + 1]; s[k] = i; q = bc[y0:y1 + 1, x0:x1 + 1]; q[k] = np.stack([u, v, w], 2)[k]
    return T, bc
def spread(img, known, n=12):
    """colours run a little way out over the edge of every island, so that no seam shows when the sheet is seen from afar"""
    d, (iy, ix) = ndimage.distance_transform_edt(~known, return_indices=True); return img[iy, ix]

def occlusion(o, S, dist, samples=24):
    """how open the sky is over each texel (Cycles)"""
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = samples; w = sc.world or bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = dist; img = bpy.data.images.new('ao', S, S, float_buffer=False); mt = bpy.data.materials.new('bake'); mt.use_nodes = True; n = mt.node_tree.nodes.new('ShaderNodeTexImage'); n.image = img; mt.node_tree.nodes.active = n
    o.data.materials.clear(); o.data.materials.append(mt); select(o); bpy.ops.object.bake(type='AO', margin=4, use_clear=True); a = np.empty(S * S * 4, np.float32); img.pixels.foreach_get(a); bpy.data.images.remove(img); return a.reshape(S, S, 4)[..., 0]

def finish(m, out, save=None, verbose=True):
    t0 = time.time(); say = lambda *a: verbose and print(f'  {m.name}', *a, f'{time.time() - t0:.1f}s', flush=True)
    if len(m.soft) > m._from: m.fuse(8)
    objs = []; surf = []
    if m.soft:
        skin = fuse(m); P = verts(skin.data); groups(skin, m, weigh(m, skin, P)); W = np.zeros(len(P)); S4 = np.zeros((len(P), 4))
        for p in m.soft: d, u = p.dist(P); w = np.exp(-np.maximum(d, 0) / p.paint.ck) * p.paint.cw; W += w; S4 += w[:, None] * p.paint.surf
        objs.append((skin, S4 / np.maximum(W, 1e-12)[:, None])); say('fused', len(skin.data.polygons))
    for h in m.hard:
        o = h['o']; me = o.data; P = verts(me); groups(o, m, hang(m, h, P)); me.shade_smooth(); h['sharp'] is not None and me.set_sharp_from_angle(angle=h['sharp']); objs.append((o, np.tile(h['paint'].surf, (len(P), 1)))); h['box'] = (P.min(0), P.max(0))
    for i, (o, s) in enumerate(objs):
        e = np.zeros(len(o.data.polygons), np.int32); o.data.polygons.foreach_get('material_index', e); q = o.data.attributes.new('edge', 'INT', 'FACE'); q.data.foreach_set('value', np.minimum(e, 1).astype(np.int32)); a = o.data.attributes.new('part', 'INT', 'FACE'); a.data.foreach_set('value', np.full(len(o.data.polygons), i if m.soft else i + 1, np.int32)); b = o.data.attributes.new('surf', 'FLOAT_COLOR', 'POINT'); b.data.foreach_set('color', s.astype(np.float32).ravel())
    select(*[o for o, _ in objs]); len(objs) > 1 and bpy.ops.object.join(); o = bpy.context.object; o.name = m.name; me = o.data; say('joined', len(me.polygons))
    # unwrapped
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.quads_convert_to_tris(); bpy.ops.uv.smart_project(angle_limit=1.5, island_margin=0.0, area_weight=0.5); bpy.ops.uv.pack_islands(margin=2.5 / m.size, margin_method='FRACTION', rotate=True, shape_method='AABB'); bpy.ops.object.mode_set(mode='OBJECT'); me = o.data; say('unwrapped')
    # painted
    S = m.size; me.calc_loop_triangles(); n = len(me.loop_triangles); tl = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', tl); tl = tl.reshape(-1, 3); tp = np.empty(n, np.int32); me.loop_triangles.foreach_get('polygon_index', tp); uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv); cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = game(cn.reshape(-1, 3)); part = np.empty(len(me.polygons), np.int32); me.attributes['part'].data.foreach_get('value', part); edge = np.empty(len(me.polygons), np.int32); me.attributes['edge'].data.foreach_get('value', edge); co = verts(me)
    T, bc = rasterize(uv, tl, S); K = T >= 0; ti = T[K]; b = bc[K]; Pt = (co[lv[tl[ti]]] * b[..., None]).sum(1); Nt = (cn[tl[ti]] * b[..., None]).sum(1); Nt /= np.maximum(np.linalg.norm(Nt, axis=1, keepdims=True), 1e-9); t = Texels(m, Pt, Nt, part[tp[ti]]); area = np.linalg.norm(np.cross(co[lv[tl[:, 1]]] - co[lv[tl[:, 0]]], co[lv[tl[:, 2]]] - co[lv[tl[:, 0]]]), axis=1).sum() / 2; t.px = math.sqrt(area / max(K.sum(), 1)); say(f'sheet {K.mean():.0%} full, a texel is {t.px * 1000:.1f} mm')
    sk = t.part == 0
    if m.soft and sk.any():
        Q = t.P[sk]; NQ = t.N[sk]; W = np.full(len(Q), 1e-30); C = np.zeros((len(Q), 3)); A = np.zeros(len(Q)); B = np.zeros(len(Q)); G = np.zeros(len(Q))
        for p in m.soft:
            lo, hi = (np.array(p.a[0]) - max(p.a[1]), np.array(p.a[0]) + max(p.a[1])) if p.kind == 'ball' else (np.min(p.a[0], 0) - np.max(p.a[1]), np.max(p.a[0], 0) + np.max(p.a[1])); r = p.paint.ck * 16; k = np.all((Q > lo - r) & (Q < hi + r), 1)
            if not k.any(): continue
            d, u = p.dist(Q[k]); w = np.exp(-np.maximum(d, 0) / p.paint.ck) * p.paint.cw; c, tw, tv, g = p.paint.at(Q[k], NQ[k], u); W[k] += w; C[k] += c * w[:, None]; A[k] += tw * w; B[k] += tv * tw * w; G[k] += g * w
        t.c[sk] = C / W[:, None]; t.tw[sk] = A / W; t.tv[sk] = np.where(A > 1e-9, B / np.maximum(A, 1e-12), 0.5); t.glow[sk] = G / W
    for i, h in enumerate(m.hard):
        k = t.part == i + 1
        if not k.any(): continue
        p = h['paint']; Q = t.P[k]; lo, hi = h['box']; u = np.clip((Q[:, 1] - lo[1]) / max(hi[1] - lo[1], 1e-6), 0, 1); t.c[k], t.tw[k], t.tv[k], t.glow[k] = p.at(Q, t.N[k], u)
        if p.edge: w = p.edge * edge[tp[ti]][k] * (0.55 + 0.45 * np.clip(t.N[k][:, 1] + .3, 0, 1)); t.c[k] = t.c[k] + (t.c[k] * 0.75 + 0.10) * w[:, None]; t.tv[k] = np.clip(t.tv[k] + w * 0.35, 0, 1)
    fur = np.zeros(len(t.P)); s4 = np.empty(len(me.vertices) * 4, np.float32); me.attributes['surf'].data.foreach_get('color', s4); s4 = s4.reshape(-1, 4); fur = (s4[lv[tl[ti]], 3] * b).sum(1)
    if m.brush: m.brush(t)
    # what the hand does everywhere: broad strokes, a little warmer here and cooler there; and in fur, fine ones that lie the way it grows
    n1 = fbm(t.P, 3.2, 3) - 0.5; flow = np.array([0, -0.45, -1.0]) - t.N * (t.N @ np.array([0, -0.45, -1.0]))[:, None]; flow /= np.maximum(np.linalg.norm(flow, axis=1, keepdims=True), 1e-6); lay = t.P - flow * (np.einsum('ij,ij->i', t.P, flow))[:, None] * 0.86; n2 = fbm(lay, 30, 9, 2) - 0.5; t.c *= (1 + n1[:, None] * np.array([0.13, 0.10, 0.06]) + (n2 * fur * 0.24)[:, None]); t.tv = np.clip(t.tv + n1 * 0.12 + n2 * fur * 0.2, 0, 1)
    ao = occlusion(o, S // 2, m.aoDist); ao = ndimage.gaussian_filter(ndimage.zoom(ao, 2, order=1), 0.8)[K]; shut = (1 - np.clip(ao, 0, 1)) ** 1.5 * m.shade; t.c *= 1 - shut[:, None] * np.array([0.50, 0.56, 0.38]); t.tv = t.tv * (1 - shut * 0.4); say('painted')
    img = np.zeros((S, S, 3)); img[K] = np.clip(t.c, 0, 1); img = spread(img, K); mask = np.zeros((S, S, 3)); mask[K] = np.clip(np.stack([t.tw, t.tv, t.glow], 1), 0, 1); mask = spread(mask, K); color = (img * 255 + 0.5).astype(np.uint8)[::-1]; mask = (mask * 255 + 0.5).astype(np.uint8)[::-1]
    # thinned out for the distance
    levels = []; part_far = [2] + [h['far'] for h in m.hard]; total = len(me.polygons)
    for i, goal in enumerate((total, max(total * 0.4, min(m.least[0], total)), min(m.least[1], total))):
        q = o.copy(); q.data = o.data.copy(); bpy.context.scene.collection.objects.link(q)
        if any(f < i for f in part_far):
            import bmesh; bm = bmesh.new(); bm.from_mesh(q.data); L = bm.faces.layers.int['part']; bmesh.ops.delete(bm, geom=[f for f in bm.faces if part_far[f[L]] < i], context='FACES'); bm.to_mesh(q.data); bm.free()
        thin(q, goal)
        levels.append(glb.mesh_arrays(q, [b[0] for b in m.bones])); bpy.data.objects.remove(q)
    names = {b[0]: i for i, b in enumerate(m.bones)}; bones = [dict(name=b[0], parent=names[b[1]] if b[1] else -1, at=list(b[2])) for b in m.bones]; extras = dict(eyes=m.eyes, growth=m.grow, **m.extras); size = glb.write(out, m.name, levels, bones, color, mask[::2, ::2], extras); say('written', [len(l['index']) // 3 for l in levels], [len(l['position']) for l in levels], f'{size // 1024} KB, sheets {glb.PICTURES // 1024} KB')
    if save: keep(m, o, color, save)
    return out

def keep(m, o, color, path):
    """the .blend: the finished model on its skeleton with its sheet, and the parts it was fused from"""
    arm = bpy.data.armatures.new('skeleton'); a = bpy.data.objects.new('skeleton', arm); bpy.context.scene.collection.objects.link(a); select(a); bpy.ops.object.mode_set(mode='EDIT'); kids = {}; [kids.setdefault(b[1], []).append(b) for b in m.bones]
    for n, p, at in m.bones: e = arm.edit_bones.new(n); e.head = V(at); k = kids.get(n); e.tail = V(k[0][2]) if k and np.linalg.norm(np.array(k[0][2]) - at) > 0.02 else V((at[0], at[1] + 0.12, at[2])); e.parent = arm.edit_bones[p] if p else None
    bpy.ops.object.mode_set(mode='OBJECT'); o.parent = a; o.modifiers.new('skeleton', 'ARMATURE').object = a; S = color.shape[0]; img = bpy.data.images.new(m.name, S, S); px = np.ones((S, S, 4), np.float32); px[..., :3] = color[::-1] / 255; img.pixels.foreach_set(px.ravel()); img.pack(); mt = bpy.data.materials.new(m.name); mt.use_nodes = True; nt = mt.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = img; nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.8; o.data.materials.clear(); o.data.materials.append(mt); os.makedirs(os.path.dirname(path), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(path), compress=True)
