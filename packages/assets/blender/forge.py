"""Forge — how this library models in Blender. A model is a Python file (beasts/, props/): it sets down parts, says what they are painted with and which bone they hang on, and the forge does the rest
in Blender: the soft parts are fused into one skin (geometry nodes: SDF volumes, union, fillet), the hard ones are made with modifiers and set onto it, all of it is unwrapped, painted texel by texel
where it lies at rest, shaded where it shuts itself in (Cycles, ambient occlusion), weighted to its bones, thinned out for the distance, and written out (glb.py) — with --blend, as a .blend file too,
in which every part is still an object of its own.

Space: as in the game. x to the creature's left, y up, z the way it faces; metres. (Blender's own is (x, -z, y): `V`.) Colours are what is seen on the screen, as everywhere in ningine."""
import bpy, math, numpy as np
from mathutils import Vector, Euler, Matrix
from math import sin, cos, pi

TAU = 2 * pi
V = lambda p: Vector((p[0], -p[2], p[1]))
lerp = lambda a, b, t: a + (b - a) * t
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def rgb(c): return np.array([(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255]) if isinstance(c, int) else np.asarray(c, float)
unit = lambda v: np.asarray(v, float) / (np.linalg.norm(v) or 1)
flip = lambda p: (-p[0], p[1], p[2])
def swap(n): return n[:-1] + ('R' if n[-1] == 'L' else 'L') if n and n[-1] in 'LR' else n
def curve(pts, sub=6):
    """a smooth line through points (Catmull-Rom); points may carry more than a place (a radius): it runs along"""
    P = np.asarray(pts, float); n = len(P)
    if n < 3: return np.array([lerp(P[0], P[-1], i / sub) for i in range(sub + 1)])
    out = []
    for i in range(n - 1):
        a, b, c, d = P[max(i - 1, 0)], P[i], P[i + 1], P[min(i + 2, n - 1)]
        for s in range(sub): t = s / sub; out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    out.append(P[-1]); return np.array(out)

# ── how far a point is from the edge of a shape (below 0: inside). P: (n, 3) ──
def rot(e): return np.array(Euler(e).to_matrix()) if e is not None else None
def d_ball(P, c, r, e=None):
    q = P - np.asarray(c, float); R = rot(e); q = q @ R if R is not None else q; r = np.broadcast_to(np.asarray(r, float), 3); a = q / r; k = np.linalg.norm(a, axis=1); return k * (k - 1) / np.maximum(np.linalg.norm(a / r, axis=1), 1e-6)
def d_line(P, pts, r):
    """a stroke along a broken line; r: its thickness, or one for each point → distance, and how far along it the nearest place is (0…1)"""
    Q = np.asarray(pts, float); n = len(Q); R = np.broadcast_to(np.asarray(r, float), n) if np.ndim(r) == 0 or len(r) == n else np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(r)), r); L = np.linalg.norm(np.diff(Q, axis=0), axis=1); S = np.concatenate([[0], np.cumsum(L)]); best = np.full(len(P), 1e9); at = np.zeros(len(P))
    for i in range(n - 1):
        w = Q[i + 1] - Q[i]; u = P - Q[i]; h = np.clip(u @ w / max(w @ w, 1e-9), 0, 1); d = np.linalg.norm(u - h[:, None] * w, axis=1) - lerp(R[i], R[i + 1], h); m = d < best; best[m] = d[m]; at[m] = (S[i] + h[m] * L[i]) / (S[-1] or 1)
    return best, at
def d_slab(P, n, at, half): return np.abs(P @ unit(n) - at) - half
def d_over(P, n, at): return at - P @ unit(n)
def d_bands(P, n, start, step, half, count): t = P @ unit(n) - start; return np.abs(t - step * np.clip(np.round(t / step), 0, count - 1)) - half
def basis(n): n = unit(n); a = np.array([0, 1, 0.]) if abs(n[1]) < 0.95 else np.array([1., 0, 0]); x = unit(np.cross(a, n)); return x, np.cross(n, x), n
def d_disc(P, c, n, r0, r1): q = P - np.asarray(c, float); n = unit(n); h = q @ n; l = np.linalg.norm(q - h[:, None] * n, axis=1); return np.maximum(np.maximum(l - r1, r0 - l), np.abs(h) - max(r1, 0.05) * 1.4)
def d_swirl(P, c, n, r, turns, half, spin=1, a0=0.0):
    x, y, z = basis(n); q = P - np.asarray(c, float); u, v = q @ x, q @ y; l = np.hypot(u, v); s = l / r * turns - spin * (np.arctan2(v, u) + a0) / TAU; f = s - np.floor(s); return np.maximum(np.maximum(np.abs(f - 0.5) * r / turns - half * (0.4 + 0.6 * l / r), l - r), np.abs(q @ z) - r * 1.2)
both = np.maximum      # inside the one and the other
def less(a, b): return np.maximum(a, -b)
either = np.minimum

# ── noise, for whatever a hand would not do evenly ──
def _hash(i, j, k, s): h = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff; h = ((h ^ (h >> 13)) * 1274126177) & 0xffffffff; return ((h ^ (h >> 16)) & 0xffff) / 65535.0
def noise(P, f=1.0, seed=1):
    q = np.asarray(P, float) * f + 1000.0; i = np.floor(q).astype(np.int64); u = q - i; u = u * u * (3 - 2 * u); o = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): o = o + _hash(i[:, 0] + a, i[:, 1] + b, i[:, 2] + c, seed) * (u[:, 0] if a else 1 - u[:, 0]) * (u[:, 1] if b else 1 - u[:, 1]) * (u[:, 2] if c else 1 - u[:, 2])
    return o
def fbm(P, f=1.0, seed=1, oct=3): s = n = 0; a = 1.0; P = np.asarray(P, float); return sum((0.5 ** o) * noise(P, f * 2.03 ** o, seed + o) for o in range(oct)) / sum(0.5 ** o for o in range(oct))

# ── Blender objects ──
def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name, verts, faces, coll=None):
    me = bpy.data.meshes.new(name); me.from_pydata([V(v) for v in verts], [], [tuple(int(i) for i in f) for f in faces]); me.validate(); me.update(); o = bpy.data.objects.new(name, me); (coll or bpy.context.scene.collection).objects.link(o); return o
def outward(o):
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(o.data); b.free(); return o
def bake(o, *mods):
    """run modifiers over an object and keep what comes of it: ('BEVEL', dict(width=…)), …"""
    for t, k in mods:
        m = o.modifiers.new(t.lower(), t)
        for a, v in k.items(): setattr(m, a, v)
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg); o.modifiers.clear(); old = o.data; o.data = me; bpy.data.meshes.remove(old); return o
def frames(P, up=None):
    """a line's own directions: along it, across it and over it, without a twist. up: the way its `over` lies, as near as may be"""
    T = np.gradient(P, axis=0); T /= np.maximum(np.linalg.norm(T, axis=1, keepdims=True), 1e-9)
    if up is not None:   # (if the line runs along `up` somewhere, another axis has to do)
        worst = lambda a: np.abs(T @ unit(a)).max(); up = up if worst(up) < 0.93 else min(((0, 0, 1), (1, 0, 0), (0, 1, 0)), key=worst); X = np.cross(np.asarray(up, float), T); bad = np.linalg.norm(X, axis=1) < 0.08
        if not bad.any(): X /= np.linalg.norm(X, axis=1, keepdims=True); return T, X, np.cross(T, X)
    x = unit(np.cross(up if up is not None and abs(np.dot(unit(up), T[0])) < 0.93 else min(((0, 0, 1), (1, 0, 0), (0, 1, 0)), key=lambda a: abs(np.dot(a, T[0]))), T[0])); X = []
    for t in T: x = unit(x - t * (x @ t)); X.append(x)
    X = np.array(X); return T, X, np.cross(T, X)
def tube(name, pts, radii, seg=16, caps=True, up=None, closed_tip=False):
    """a skin round a line: radii one for each point, or [w, h] (h lying along `up`); round at both ends, or running out in a point"""
    P = np.asarray(pts, float); n = len(P); R = np.asarray(radii, float); R = np.stack([R, R], 1) if R.ndim == 1 else R; T, X, Y = frames(P, up); a = np.arange(seg) / seg * TAU; ca, sa = np.cos(a), np.sin(a); ring = lambda c, i, k=1.0: c + np.outer(ca * R[i, 0] * k, X[i]) + np.outer(sa * R[i, 1] * k, Y[i]); vs, rows = [], []
    def add(r): vs.extend(r); rows.append(len(vs) - seg)
    if caps: [add(ring(P[0] - T[0] * math.sqrt(1 - k * k) * min(R[0]), 0, k)) for k in (0.35, 0.72, 0.94)]
    [add(ring(P[i], i)) for i in range(n - 1 if closed_tip else n)]
    if caps and not closed_tip: [add(ring(P[-1] + T[-1] * math.sqrt(1 - k * k) * min(R[-1]), n - 1, k)) for k in (0.94, 0.72, 0.35)]
    fs = [(p + j, p + (j + 1) % seg, q + (j + 1) % seg, q + j) for p, q in zip(rows, rows[1:]) for j in range(seg)]; vs.append(P[0] - T[0] * min(R[0]) if caps else P[0]); s = len(vs) - 1; vs.append(P[-1] if closed_tip or not caps else P[-1] + T[-1] * min(R[-1])); e = s + 1
    fs += [(rows[0] + (j + 1) % seg, rows[0] + j, s) for j in range(seg)] + [(rows[-1] + j, rows[-1] + (j + 1) % seg, e) for j in range(seg)]; return outward(obj(name, vs, fs))
def ball_mesh(name, c, r, e=None, seg=28):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg * 2 // 3); o = bpy.context.object; o.name = name; R = rot(e); r = np.broadcast_to(np.asarray(r, float), 3)
    for v in o.data.vertices: q = np.array([v.co.x, v.co.z, -v.co.y]) * r; q = R @ q if R is not None else q; v.co = V(q + np.asarray(c, float))
    return outward(o)

# ── parts that are hard, or thin ──
def spike(pts, w, h=None, up=(0, 1, 0), root=1.0, belly=0.12, blunt=1.5, seg=8, sub=5):
    """a tuft, a horn, a claw, a lick of flame: along a curve, ending in a point. w, h: how wide and thick; root: its width where it starts, belly: where it is widest, blunt: how full it stays"""
    P = curve(pts, sub); t = np.linspace(0, 1, len(P)); k = np.where(t < belly, lerp(root, 1, smooth(0, max(belly, 1e-3), t)), 1 - np.clip((t - belly) / (1 - belly), 0, 1) ** blunt); return tube('spike', P, np.stack([w * k, (h or w) * k], 1), seg, caps=False, up=up, closed_tip=True)
def sheet(f, nu=10, nv=12, thick=0.02):
    """a thin thing with two faces: f(u, v) → place, for u, v in 0…1. thick: a number, or (u, v) → number; it runs out toward its edge"""
    th = thick if callable(thick) else (lambda u, v: thick); G = np.array([[f(i / nu, j / nv) for i in range(nu + 1)] for j in range(nv + 1)], float); du = np.gradient(G, axis=1); dv = np.gradient(G, axis=0); N = np.cross(du, dv); l = np.linalg.norm(N, axis=2, keepdims=True); good = l[..., 0] > 1e-9; N = np.where(l > 1e-9, N / np.maximum(l, 1e-12), 0)
    for j in range(nv + 1):
        for i in range(nu + 1):
            if not good[j, i]: k = min(((abs(a - j) + abs(b - i), a, b) for a in range(nv + 1) for b in range(nu + 1) if good[a, b])); N[j, i] = N[k[1], k[2]]
    T = np.array([[th(i / nu, j / nv) * (0.18 if i in (0, nu) or j in (0, nv) else 0.5) for i in range(nu + 1)] for j in range(nv + 1)])[..., None]; vs = np.concatenate([(G + N * T).reshape(-1, 3), (G - N * T).reshape(-1, 3)]); m = nu + 1; n = m * (nv + 1); at = lambda i, j: j * m + i
    fs = [(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)) for j in range(nv) for i in range(nu)]; fs += [tuple(n + q for q in reversed(q4)) for q4 in fs]; rim = [at(i, 0) for i in range(nu)] + [at(nu, j) for j in range(nv)] + [at(i, nv) for i in range(nu, 0, -1)] + [at(0, j) for j in range(nv, 0, -1)]; fs += [(b, a, n + a, n + b) for a, b in zip(rim, rim[1:] + rim[:1])]; o = obj('sheet', vs, fs)
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-4); b.to_mesh(o.data); b.free(); return o   # (which way is outward is known here: guessing it from a shape this thin goes wrong)
def leaf(length, wid, cup=0.25, curl=0.35, point=1.4, belly=0.38, thick=0.022, nu=6, nv=10, wave=0.0, fold=0.0):
    """a leaf standing on the origin, pointing up, its face to +z: cup: its sides come forward, curl: it bends back over its length, fold: it is creased along its middle"""
    def f(u, v):
        a = u * 2 - 1; k = max(sin(min(v / belly, 1) * pi / 2), 0) ** 0.75 if v < belly else 1 - ((v - belly) / (1 - belly)) ** point; b = curl * v * v; return (a * wid * 0.5 * (k + 0.02 * (1 - v)), length * (v - 0.12 * b * v), -length * b * 0.62 + abs(a) ** 1.6 * wid * cup * k + abs(a) * fold * wid * k + sin(v * 9) * wave * a)
    return sheet(f, nu, nv, lambda u, v: thick * (0.45 + 0.55 * (1 - abs(u * 2 - 1))) * (1 - v * 0.6))
def ear(h, w, deep=0.35, lean=0.12, round_=False, thick=0.045, nu=10, nv=9):
    """an ear standing on the origin, open to +z"""
    def f(u, v):
        a = (u - 0.5) * pi * 0.94; k = math.sqrt(max(0, 1 - v ** 2.6)) * (0.8 + 0.2 * min(1, v * 4)) if round_ else (1 - v ** 1.7) * (0.92 + 0.16 * sin(min(1, v * 2.2) * pi / 2)); return (sin(a) * w * 0.5 * k, h * v, -cos(a) * w * deep * k + (1 - k) * 0.02 - lean * h * v * v)
    return sheet(f, nu, nv, lambda u, v: thick * (1 - 0.65 * v))
def fan(length, a0, a1, folds=5, deep=0.03, ragged=0.12, inner=0.06, thick=0.016, nv=7, bend=0.0):
    """a fin, a frill: rays from the origin in the plane x = 0, from angle a0 to a1 (0: up, growing toward -z), length(u) long, scalloped between them"""
    L = length if callable(length) else (lambda u: length)
    def f(u, v): a = lerp(a0, a1, u); rib = cos(u * folds * TAU) * 0.5 + 0.5; l = lerp(inner, L(u) * (1 - ragged * (1 - rib)), v); return ((rib - 0.5) * deep * 2 * v + bend * v * v, cos(a) * l, -sin(a) * l)
    return sheet(f, folds * 4, nv, thick)
def stone(h, seed=1, bevel=0.3, rough=0.08, cuts=0, flat=False):
    """a block worn round, half sizes h: a pebble more than a brick, its corners not quite where they should be (flat: hewn, for what must stay square)"""
    bpy.ops.mesh.primitive_cube_add(size=2); o = bpy.context.object; rng = np.random.RandomState(seed)
    for v in o.data.vertices: q = np.array([v.co.x, v.co.z, -v.co.y]) * (1 + rng.uniform(-1, 1, 3) * rough * 2.2) * np.asarray(h, float); v.co = V(q)
    m = min(h); bake(o, ('BEVEL', dict(width=m * (min(bevel * 2.7, .94) if not flat else bevel * 1.6), segments=4 if not flat else 1, limit_method='NONE', profile=0.5, material=1)), *([('SUBSURF', dict(levels=1, render_levels=1))] if cuts and not flat else [])); return o
def plate(w, l, h, seed=1, sides=6, bevel=0.22, taper=0.82, rough=0.16, dome=0.12):
    """a slab of rock with an uneven outline, lying in the plane y = 0 and h thick: w, l: half its width and length; its rim is hewn off"""
    rng = np.random.RandomState(seed); a = (np.arange(sides) + rng.uniform(-.25, .25, sides)) / sides * TAU; k = 1 + rng.uniform(-rough, rough, sides); ring = np.stack([np.cos(a) * w * k, np.zeros(sides), np.sin(a) * l * k], 1); lo, hi = ring * 1.0, ring * taper + rng.uniform(-1, 1, (sides, 3)) * [0, h * .10, 0]; hi[:, 1] += h; lo[:, 1] -= h * .4
    vs = [*lo, *hi, (0, -h * .4, 0), (rng.uniform(-.2, .2) * w, h * (1 + dome), rng.uniform(-.2, .2) * l)]; n = sides; fs = [(j, (j + 1) % n, n + (j + 1) % n, n + j) for j in range(n)] + [(n + j, n + (j + 1) % n, 2 * n + 1) for j in range(n)] + [((j + 1) % n, j, 2 * n) for j in range(n)]
    return bake(outward(obj('plate', vs, fs)), ('BEVEL', dict(width=min(w, l, h) * bevel, segments=2, limit_method='ANGLE', angle_limit=0.5, material=1)))
def peak(h, r, seed=1, sides=7, lean=(0, 0), waist=0.72, bevel=0.10):
    """a crag standing on the origin: steep faces that run up to a broken point"""
    rng = np.random.RandomState(seed); a = (np.arange(sides) + rng.uniform(-.28, .28, sides)) / sides * TAU; vs = []; R = np.broadcast_to(np.asarray(r, float), 2)
    for y, k, j in ((-.12, 1.02, .10), (.34, waist, .16), (.72, waist * .52, .18)):
        q = k * (1 + rng.uniform(-j, j, sides)); vs += [(cos(b) * R[0] * c + lean[0] * y * h, y * h + rng.uniform(-.06, .06) * h, sin(b) * R[1] * c + lean[1] * y * h) for b, c in zip(a, q)]
    vs += [(lean[0] * h, h, lean[1] * h), (0, -.12 * h, 0)]; n = sides; fs = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(2) for j in range(n)] + [(2 * n + j, 2 * n + (j + 1) % n, 3 * n) for j in range(n)] + [((j + 1) % n, j, 3 * n + 1) for j in range(n)]
    o = outward(obj('peak', vs, fs)); import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.triangulate(b, faces=b.faces); b.to_mesh(o.data); b.free(); return bake(o, ('BEVEL', dict(width=min(R) * bevel, segments=2, limit_method='ANGLE', angle_limit=0.45, material=1)))
def star(r, rays=9, inner=.34, thick=.012, seed=0):
    """a star lying in the plane y = 0: a tuft of down seen from its end"""
    rng = np.random.RandomState(seed); vs = [(0, thick * 1.6, 0), (0, -thick, 0)]
    for i in range(rays * 2): a = i / (rays * 2) * TAU; k = r * (inner if i % 2 else rng.uniform(.82, 1.12)); vs.append((cos(a) * k, r * .10 * (0 if i % 2 else 1), sin(a) * k))
    n = rays * 2; return obj('star', vs, [(2 + (i + 1) % n, 2 + i, 0) for i in range(n)] + [(2 + i, 2 + (i + 1) % n, 1) for i in range(n)])
def ridge(poly, thick, plane='zy', bevel=0.02):
    """a flat outline (points in the plane, going round) with a ridge along its middle: thick through there, sharp at its rim. plane: 'zy' (seen from the side) or 'xy' (from the front)"""
    P = np.asarray(poly, float); n = len(P); c = P.mean(0); lift = lambda p, x: (x, p[1], p[0]) if plane == 'zy' else (p[0], p[1], x); import mathutils; tri = mathutils.geometry.tessellate_polygon([[Vector((p[0], p[1], 0)) for p in P]]); o = obj('ridge', [lift(p, 0) for p in P], [tuple(t) for t in tri])
    bake(o, ('SOLIDIFY', dict(thickness=thick * .5, offset=0, use_rim=True)), ('BEVEL', dict(width=thick * .22, segments=2, limit_method='ANGLE', angle_limit=0.9, material=1))); return outward(o)
def clump(balls, voxel=0.03, smooth_=6, noise_=0.0, keep=0.5):
    """a heap of balls grown into one: a cloud, a tuft of wool, the crown of a small tree. balls: [(place, radius or [rx, ry, rz]), …]"""
    parts = [ball_mesh('b', c, r, seg=18) for c, r in balls]; bpy.ops.object.select_all(action='DESELECT'); [p.select_set(True) for p in parts]; bpy.context.view_layer.objects.active = parts[0]; len(parts) > 1 and bpy.ops.object.join(); o = bpy.context.object
    if noise_:
        P = np.array([v.co for v in o.data.vertices]); d = fbm(P, 7, 4, 2) - .5
        for v, k in zip(o.data.vertices, d): v.co += v.normal * k * noise_
    return bake(o, ('REMESH', dict(mode='VOXEL', voxel_size=voxel)), ('SMOOTH', dict(iterations=smooth_, factor=0.4)), ('DECIMATE', dict(ratio=keep)))
def crystal(h, r, sides=6, tip=0.34, waist=0.8, skew=0.25, flat=1.0, edge=0.012, mid=None):
    """a crystal standing on the origin: its edges taken off by a hair, so that each catches the light. mid: how high up it is widest (of h); flat: how much thinner it is than wide (a blade)"""
    vs = []; ys = [(-0.03 * h, waist), (h * (mid or (1 - tip) * 0.6), 1.0), (h * (1 - tip), 0.94 if mid is None else 0.80)]
    for y, k in ys:
        for j in range(sides): a = (j + 0.5) / sides * TAU; vs.append((cos(a) * r * k, y, sin(a) * r * k * flat))
    vs.append((r * skew, h, 0)); vs.append((0, ys[0][0], 0)); fs = [(i * sides + j, i * sides + (j + 1) % sides, (i + 1) * sides + (j + 1) % sides, (i + 1) * sides + j) for i in range(2) for j in range(sides)] + [(2 * sides + j, 2 * sides + (j + 1) % sides, len(vs) - 2) for j in range(sides)] + [((j + 1) % sides, j, len(vs) - 1) for j in range(sides)]
    return bake(outward(obj('crystal', vs, fs)), ('BEVEL', dict(width=edge, segments=1, limit_method='ANGLE', angle_limit=0.35, material=1)))
def orb(c, r, e=None, seg=16): return ball_mesh('orb', c, r, e, seg)
def ring(c, n, R, r, seg=28, cs=8):
    x, y, z = basis(n); vs = [np.asarray(c, float) + (x * cos(a) + y * sin(a)) * (R + cos(b) * r) + z * sin(b) * r for a in np.arange(seg) / seg * TAU for b in np.arange(cs) / cs * TAU]; fs = [(i * cs + j, ((i + 1) % seg) * cs + j, ((i + 1) % seg) * cs + (j + 1) % cs, i * cs + (j + 1) % cs) for i in range(seg) for j in range(cs)]; return outward(obj('ring', vs, fs))
def lathe(profile, seg=24, axis=(0, 1, 0), at=(0, 0, 0)):
    """a profile [(r, h), …] turned about an axis"""
    x, y, z = basis(axis); vs = [np.asarray(at, float) + (x * cos(a) + y * sin(a)) * max(r, 1e-4) + z * h for r, h in profile for a in np.arange(seg) / seg * TAU]; n = len(profile); fs = [(i * seg + j, i * seg + (j + 1) % seg, (i + 1) * seg + (j + 1) % seg, (i + 1) * seg + j) for i in range(n - 1) for j in range(seg)]; o = obj('lathe', vs, fs)
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=3e-4); b.to_mesh(o.data); b.free(); return outward(o)
def shell(c, r, az, el):
    """a place on an ellipsoid and which way is outward there: az round it (0: ahead, +: to the left), el up from its waist (radians)"""
    n = np.array([sin(az) * cos(el), sin(el), cos(az) * cos(el)]); r = np.asarray(r, float); return np.asarray(c, float) + n * r, unit(n / r)
def move(o, at=(0, 0, 0), dir=None, face=(0, 0, 1), turn=None, size=1.0):
    """take something that stands on the origin and points up, and set it down at `at`, pointing along dir, its front turned toward face; or simply turned (Euler, game space)"""
    s = np.broadcast_to(np.asarray(size, float), 3)
    if dir is not None: y = unit(dir); z = np.asarray(face, float); z = z - y * (z @ y); z = unit(z) if np.linalg.norm(z) > 1e-3 else basis(y)[0]; M = np.stack([np.cross(y, z), y, z], 1)
    else: M = rot(turn) if turn is not None else np.eye(3)
    for v in o.data.vertices: q = np.array([v.co.x, v.co.z, -v.co.y]) * s; v.co = V(M @ q + np.asarray(at, float))
    o.data.update(); return o

LEAF = dict(round=[(0, 0), (.36, .34), (.30, .78), (0, 1), (-.30, .78), (-.36, .34)], ginkgo=[(0, 0), (.16, .30), (.58, .66), (.44, .92), (.10, 1), (0, .74), (-.10, 1), (-.44, .92), (-.58, .66), (-.16, .30)], petal=[(0, 0), (.34, .40), (.30, .80), (.10, .92), (0, .80), (-.10, .92), (-.30, .80), (-.34, .40)], long=[(0, 0), (.16, .28), (.15, .62), (0, 1), (-.15, .62), (-.16, .28)], needle=[(0, 0), (.07, .30), (.05, .75), (0, 1), (-.05, .75), (-.07, .30)])
def foliage(balls, n, size, kind='round', k=5, seed=1, spread=1.0, inner=.72, up=.35, hang=0.0):
    """leaves over a crown: balls: [(place, (rx, ry, rz)), …], n: how many tufts for each square metre of it, k: leaves in a tuft. Every leaf is real, and lit as the mass it is part of: its normal is the crown's (`puff`)"""
    rng = np.random.RandomState(seed); vs, fs, N = [], [], []; shape = np.array(LEAF[kind], float); C = [(np.asarray(c, float), np.broadcast_to(np.asarray(r, float), 3)) for c, r in balls]
    for b, (c, r) in enumerate(C):
        m = int(n * 4 * pi * ((r[0] * r[1]) ** 1.6 / 3 + (r[0] * r[2]) ** 1.6 / 3 + (r[1] * r[2]) ** 1.6 / 3) ** (1 / 1.6))
        for i in range(m):
            d = unit(rng.normal(size=3)); p = c + d * r * rng.uniform(inner, 1.03)
            if any(j != b and np.sum(((p - q) / (s * .80)) ** 2) < 1 for j, (q, s) in enumerate(C)): continue       # (inside another ball: nobody would see it)
            out = unit(d / r); nn = unit(out + [0, up, 0]); x, y, z = basis(unit(out + rng.uniform(-.35, .35, 3))); a0 = rng.uniform(0, TAU)
            for j in range(k):
                a = a0 + j / k * TAU + rng.uniform(-.3, .3); t = rng.uniform(.35, 1.0) * spread; w = unit((x * cos(a) + y * sin(a)) * t + z * rng.uniform(.25, .8) + [0, -hang, 0]); sd = unit(np.cross(w, z) + 1e-6); l = size * rng.uniform(.75, 1.2); o = len(vs); vs += [p + sd * u * l + w * v * l + z * (.10 * l * sin(v * pi) - .22 * l * v * v) for u, v in shape]; N += [unit(nn + out * .2 + rng.uniform(-.12, .12, 3))] * len(shape); fs.append(tuple(range(o, o + len(shape))))
    o = obj('leaves', vs, fs); at = o.data.attributes.new('puff', 'FLOAT_VECTOR', 'POINT'); at.data.foreach_set('vector', np.array([V(q)[:] for q in N], np.float32).ravel()); return o
def crown(deep, mid, light, low, high, seed=3, f=.9):
    """how a crown is coloured: deep under it and inside, light where the sky reaches it"""
    a, b, c = rgb(deep), rgb(mid), rgb(light)
    def paint(P, N): h = np.clip((P[:, 1:2] - low) / (high - low), 0, 1) * .75 + (fbm(P, f, seed) - .35)[:, None] * .75 + (noise(P, f * 7, seed + 9) - .5)[:, None] * .30; t = np.clip(h, 0, 1); return np.where(t < .5, a + (b - a) * smooth(0, .5, t), b + (c - b) * smooth(.5, 1, t))
    return paint

# ── a model ──
class Paint:
    """what a part is painted with, from one end of it to the other. c: colour → to; el: a tone (0 deep … 1 light) of the element the body wears, instead of a colour → elTo; ease: how late it turns;
    along: (a, b) the way it turns, if not from the part's own beginning to its end; gloss, metal, gel, fuzz: what it is like (render/toon); glow; edge: how much lighter its hewn edges are (what a bevel took off); f(P, N) → colours: any other way of painting it"""
    def __init__(s, c=None, to=None, el=None, elTo=None, ease=1.0, along=None, gloss=0.0, metal=0.0, gel=0.0, fuzz=0.0, glow=0.0, glowTo=None, f=None, ck=0.03, cw=1.0, edge=0.0):
        s.c = rgb(c) if c is not None else np.ones(3); s.to = rgb(to) if to is not None else s.c; s.tw = 1.0 if el is not None else 0.0; s.tv = el if el is not None else (elTo if elTo is not None else 0.5); s.tw2 = 1.0 if elTo is not None else (0.0 if to is not None else s.tw); s.tv2 = elTo if elTo is not None else s.tv; s.ease = ease; s.along = along; s.surf = np.array([gloss, metal, gel, fuzz]); s.glow = glow; s.glow2 = glow if glowTo is None else glowTo; s.f = f; s.ck = ck; s.cw = cw; s.edge = edge
    def at(s, P, N, u):
        if s.along is not None: a, b = np.asarray(s.along[0], float), np.asarray(s.along[1], float); w = b - a; u = np.clip((P - a) @ w / (w @ w), 0, 1)
        u = np.clip(u, 0, 1) ** s.ease; col = s.f(P, N) if s.f else s.c + (s.to - s.c) * u[:, None]; return col, lerp(s.tw, s.tw2, u), lerp(s.tv, s.tv2, u), lerp(s.glow, s.glow2, u)
class Soft:
    def __init__(s, kind, a, bone, bone2, paint, mirror=False): s.kind = kind; s.a = a; s.bone = bone; s.bone2 = bone2; s.paint = paint
    def dist(s, P):
        """→ distance, and how far along it (0…1)"""
        if s.kind == 'ball': c, r, e = s.a; d = d_ball(P, c, r, e); return d, np.clip(((P - np.asarray(c, float)) @ np.array([0, -1, 0.])) / (2 * np.max(r)) + 0.5, 0, 1)
        return d_line(P, s.a[0], s.a[1])

PLUMP = 1.07   # everything soft is a little fuller than it was drawn at first: nothing about these creatures is lean
class Model:
    """voxel: how finely the skin is fused; size: of its sheet, in texels; faces: how many triangles the skin has close up (hard parts keep all of theirs). A model without bones is a thing that stands.
    even: how often its skin is smoothed; shade, aoDist: how much and how far it shades itself; least: how few triangles it may come down to in the middle distance, and far away"""
    def __init__(s, name, voxel=0.03, size=1024, faces=6000): s.name = name; s.voxel = voxel; s.size = size; s.faces = faces; s.bones = []; s.soft = []; s.cuts = []; s.groups = []; s._from = 0; s._cut = 0; s.hard = []; s.eyes = []; s.grow = []; s.brush = None; s.extras = {}; s.shade = 0.6; s.aoDist = 0.45; s.even = 5; s.plump = PLUMP; s.least = (4200, 1500)
    # bones: parents first; where each turns
    def bone(s, name, parent, at): s.bones.append((name, parent, tuple(at))); return s
    def pair(s, name, parent, at): s.bone(name + 'L', parent, at); s.bone(name + 'R', swap(parent) if parent and parent[-1] in 'LR' and len(parent) > 1 and parent[-1] == 'L' else parent, flip(at)); return s
    def four(s, hips, chest, neck, head, x, zf, zb, knee, xf=None, ear=None, tail=()):
        """the bones of what goes on four: hips, chest, neck and head as [y, z]; its legs x to either side (xf: the fore pair), under zf and zb, bending at height knee; tail: its joints"""
        s.bone('root', None, (0, *hips)).bone('spine', 'root', (0, *chest)).bone('neck', 'spine', (0, *neck)).bone('head', 'neck', (0, *head)); ear and s.pair('ear', 'head', ear)
        for n, on, z, y, q in (('F', 'spine', zf, chest[0], xf or x), ('B', 'root', zb, hips[0], x)): s.pair('leg' + n, on, (q, y * .86, z)).pair('foot' + n, 'leg' + n + 'L', (q * 1.04, knee, z))
        for i, p in enumerate(tail): s.bone(f'tail{i + 1}', f'tail{i}' if i else 'root', p if len(p) == 3 else (0, *p))
        return s
    def two(s, hip, chest, head, arm=None, elbow=None, x=.1, knee=None, z=0.0, ear=None, tail=()):
        """the bones of what stands on two"""
        s.bone('root', None, (0, hip, 0)).bone('spine', 'root', (0, *chest)).bone('head', 'spine', (0, *head)); ear and s.pair('ear', 'head', ear)
        if arm: s.pair('arm', 'spine', arm).pair('hand', 'armL', elbow)
        if knee is not None: s.pair('leg', 'root', (x, hip * .92, z)).pair('foot', 'legL', (x, knee, z + .01))
        for i, p in enumerate(tail): s.bone(f'tail{i + 1}', f'tail{i}' if i else 'root', p if len(p) == 3 else (0, *p))
        return s
    def leg(s, n, top, knee, end, r, c, to, foot=None, claws=0, claw=0xf0c04a, long=.5, bend=.45, side='L', **paint):
        """one leg (and the one across): from inside the body over its knee to the ground. r: [thick at the top, at the ankle, its paw]; n: 'F', 'B' or '' (of two)"""
        a, b, e = np.asarray(top, float), np.asarray(knee, float), np.asarray(end, float); up, lo = f'leg{n}{side}', f'foot{n}{side}'; r = (r[0] * 1.06, r[1] * 1.22, r[2] * 1.12);   # (a leg is a soft thing too: thick at the ankle, and its paw is round)
        mid = rgb(c) + (rgb(to) - rgb(c)) * bend; q = r[2]
        s.limb(a, b, r[0], (r[0] + r[1]) / 2, up, lo, mirror=True, c=c, to=mid, **paint).limb(b, e + [0, q * .7, 0], (r[0] + r[1]) / 2, r[1], lo, mirror=True, c=mid, to=to, **paint); f = foot or (1.12, .72, 1 + long * .55); s.ball(e + [0, q * f[1] * .96, q * long * .75], (q * f[0], q * f[1], q * f[2]), lo, mirror=True, c=to, **paint)
        for i in range(claws): g = (i - (claws - 1) / 2) * .52; d = np.array([sin(g), 0, cos(g)]); o = e + [0, q * .55, q * long * .75]; w = lambda k: o + d * [q * f[0] * k, 0, q * f[2] * k]; s.put(spike([w(.82), w(1.14) - [0, q * .08, 0], w(1.36) - [0, q * .46, 0]], q * .20, q * .22, root=.8, belly=.2, seg=6, sub=3), lo, mirror=True, c=claw, metal=.9 if claw == 0xf0c04a else 0, gloss=.4, far=1)
        return s
    # soft parts
    def _soft(s, kind, a, bone, bone2, mirror, cut, paint):
        p = Soft(kind, a, bone, bone2, Paint(**paint)); (s.cuts if cut else s.soft).append(p)
        if mirror:
            b = (flip(a[0]), a[1], None if a[2] is None else (a[2][0], -a[2][1], -a[2][2])) if kind == 'ball' else ([flip(q) for q in a[0]], a[1]); pt = dict(paint)
            if pt.get('along'): pt['along'] = tuple(flip(q) for q in pt['along'])
            if pt.get('f'): g = pt['f']; pt['f'] = lambda P, N: g(P * [-1, 1, 1], N * [-1, 1, 1])
            (s.cuts if cut else s.soft).append(Soft(kind, b, [swap(n) for n in bone] if isinstance(bone, (list, tuple)) else swap(bone), swap(bone2), Paint(**pt)))
        return s
    def ball(s, at, r, bone=None, turn=None, mirror=False, cut=False, **paint): return s._soft('ball', (tuple(at), tuple(np.broadcast_to(np.asarray(r, float), 3) * (1 if cut else s.plump)), turn), bone, None, mirror, cut, paint)
    def limb(s, a, b, ra, rb, bone=None, bone2=None, mirror=False, cut=False, **paint): k = 1 if cut else s.plump; return s._soft('line', ([tuple(a), tuple(b)], [ra * k, rb * k]), bone, bone2, mirror, cut, paint)
    def chain(s, pts, r, bone=None, bone2=None, mirror=False, cut=False, sub=5, **paint):
        """a limb through several points, r: one thickness for each of them. bone: one, or several it is handed on along"""
        Q = curve([(*p, q) for p, q in zip(pts, r)], sub); k = 1 if cut else s.plump; return s._soft('line', ([tuple(q[:3]) for q in Q], [float(q[3]) * k for q in Q]), bone, bone2, mirror, cut, paint)
    def fuse(s, fillet=8): s.groups.append((s.soft[s._from:], s.cuts[s._cut:], fillet)); s._from = len(s.soft); s._cut = len(s.cuts); return s
    # hard parts: an object in place; mirror: and its other half
    def put(s, o, bone=None, bone2=None, mirror=False, sharp=None, name=None, far=2, **paint):
        """far: the coarsest mesh it is still part of (0 near … 2 only its shadow); sharp: edges steeper than that (radians) stay edges"""
        s.hard.append(dict(o=o, bone=bone, bone2=bone2, paint=Paint(**paint), sharp=sharp, name=name, far=far))
        if mirror:
            me = o.data.copy(); q = bpy.data.objects.new(o.name + '.R', me); bpy.context.scene.collection.objects.link(q)
            for v in me.vertices: v.co.x = -v.co.x
            me.flip_normals(); pt = dict(paint)
            if pt.get('along'): pt['along'] = tuple(flip(p) for p in pt['along'])
            if pt.get('f'): g = pt['f']; pt['f'] = lambda P, N: g(P * [-1, 1, 1], N * [-1, 1, 1])
            s.hard.append(dict(o=q, bone=[swap(n) for n in bone] if isinstance(bone, (list, tuple)) else swap(bone), bone2=swap(bone2), paint=Paint(**pt), sharp=sharp, name=name, far=far))
        return s
    def eye(s, at, n, r, iris=None, el=None, white=0xffffff, lash=0x2a1c2c, up=(0, 1, 0), slant=0.0, lid=0.12, size=0.9, slit=False, bead=False, mirror=True):
        """an eye is not modelled: the engine paints it on the skin (render/eyes), so that it can look about and blink. r: half its width and height; iris: (deep, light) or el: (tone, tone)"""
        r = (r[0] * 1.14, max(r[1] * 1.14, r[0] * .92)); slant *= .4; lid = min(lid, .10)   # (they look at one openly: large, round, with nothing fierce in the set of them)
        s.eyes.append(dict(at=list(at), n=list(n), r=list(r), iris=list(iris) if iris else None, el=list(el) if el else None, white=white, lash=lash, up=list(up), slant=slant, lid=lid, size=size, slit=slit, bead=bead, mirror=mirror)); return s
    def on(s, p, d, sink=0.0):
        """where a line from p, looking along d, meets the body as it is so far (its soft parts) → the place there, and which way is outward. sink: that far under the skin"""
        d = unit(d); q = np.asarray(p, float); f = lambda P: np.min([x.dist(P)[0] for x in s.soft], 0); t = 0.0; best = (1e9, 0.0)
        while t < 6:
            h = f((q + d * t)[None])[0]; best = min(best, (h, t))
            if h < 1e-4: break
            t += max(h * 0.8, 1e-4)
        grad = lambda a, e=0.01: unit([f((a + np.eye(3)[i] * e)[None])[0] - f((a - np.eye(3)[i] * e)[None])[0] for i in range(3)]); a = q + d * best[1]
        for _ in range(3 if best[0] > 1e-3 else 0): a = a - grad(a) * f(a[None])[0]   # (a line that only passes by: the place it passes nearest to)
        n = grad(a); return a - n * sink, n
    def look(s, x, y, r, tilt=(0, 0, 0), **k):
        """a pair of eyes at height y, x to either side, where the face is: found by looking at it from the front"""
        a, n = s.on((x, y, 3), (0, 0, -1)); return s.eye(a, unit(n * [1, .5, 1] + np.asarray(tilt, float)), r, **k)
    def tufts(s, bone, roots, w, h=None, **k):
        """fur that stands out in points: roots: [(where, which way, how long, bend?), …]"""
        mir = k.pop('mirror', True); sharp = k.pop('blunt', 1.15) * 1.55; belly = k.pop('belly', .22) * 1.3; up = k.pop('up', None); root = k.pop('root', .75); w = w * 1.22; h = (h or w * .5) * 1.25   # (fur is soft: a tuft is plump, and its point is round)
        for r in roots:
            p, d, l = np.asarray(r[0], float), unit(r[1]), r[2]; b = np.asarray(r[3], float) if len(r) > 3 and r[3] is not None else np.array([0, -.25, 0]); q = r[4] if len(r) > 4 else 1; s.put(spike([p - d * l * .18, p + d * l * .45 + b * l * .12, p + d * l + b * l * .5], w * q, (h or w * .5) * q, up=up or ((0, 0, 1) if abs(d[2]) < .8 else (0, 1, 0)), root=root, belly=belly, blunt=sharp, seg=7, sub=4), bone, mirror=mir and abs(p[0]) > 1e-3, **k)
        return s
    def feathers(s, bone, rows, face=(1, 0, 0), **paint):
        """plumes laid one beside another: rows: [(where it grows, which way it points, how long, how wide), …]"""
        for p, d, l, w in rows: s.put(move(leaf(l, w, cup=.10, curl=.16, point=2.6, belly=.5, thick=.022, nu=4, nv=7), p, d, face), bone, mirror=abs(p[0]) > 1e-3, along=(p, np.asarray(p, float) + unit(d) * l), **paint)
        return s
    def toes(s, bone, at, rows, r, flat=.8, mirror=True, **paint):
        """toes or fingers, spread from one place over the ground: rows: [(how far round from straight ahead, how long), …]; r: thick at the root, in the middle, at the end"""
        a = np.asarray(at, float)
        for g, l in rows: d = np.array([sin(g), 0, cos(g)]); e = lambda k, q: np.array([a[0], 0, a[2]]) + d * l * k + [0, lerp(a[1], q, k), 0]; R = np.array([r[0], r[1], r[2] * .92, r[2]]); s.put(tube('toe', [a, e(.5, r[1] * flat * 1.2), e(.88, r[2] * flat), e(1, r[2] * flat)], np.stack([R, R * flat], 1), 10, up=(0, 1, 0)), bone, mirror=mirror, along=(a, e(1, 0)), **paint)
        return s
    def growth(s, bone, at, n, size=1.0, mirror=False): s.grow.append(dict(bone=bone, at=list(at), n=list(n), s=size)); mirror and s.grow.append(dict(bone=swap(bone), at=list(flip(at)), n=list(flip(n)), s=size)); return s
