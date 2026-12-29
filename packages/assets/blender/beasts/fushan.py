"""负山 — a hillside that has got up: turf on its back, a tree on the turf, roots down to its fists. Reference: design/s13_fushan.webp"""
from forge import *
ROCK, LIT, LOW, ROOT = 0x857a86, 0xa79ba4, 0x5c5260, 0x7a5442

def make():
    m = Model('fushan', voxel=.055, size=1536, faces=5200); m.even = 1; m.bone('root', None, (0, 1.0, -.45)).bone('spine', 'root', (0, 1.28, .10)).bone('head', 'spine', (0, 1.42, .62)).bone('tree', 'spine', (.05, 1.86, -.10)).pair('arm', 'spine', (.72, 1.38, .22)).pair('fist', 'armL', (.96, .84, .40)).pair('leg', 'root', (.40, .88, -.58)).pair('foot', 'legL', (.46, .46, -.60)); K = dict(sharp=.5, edge=.40, gloss=.06)
    core = dict(c=LOW, to=ROCK); m.ball((0, 1.25, .12), (.66, .47, .48), 'spine', c=ROCK, to=LOW).ball((0, 1.02, -.50), (.50, .42, .42), 'root', c=ROCK, to=LOW).fuse(3)
    m.limb((.60, 1.30, .22), (.95, .84, .38), .22, .20, 'armL', 'fistL', mirror=True, c=LOW).limb((.95, .84, .38), (1.0, .40, .52), .20, .22, 'fistL', mirror=True, c=LOW).limb((.36, .90, -.56), (.44, .50, -.58), .24, .20, 'legL', 'footL', mirror=True, c=LOW).limb((.44, .50, -.58), (.45, .15, -.58), .19, .18, 'footL', mirror=True, c=LOW).fuse(1)
    rk = lambda b, p, s, sd, t_=(0, 0, 0), c=ROCK, to=LIT, mirror=True, **k: m.put(move(stone(s, sd, .34, .11, cuts=0), p, turn=t_), b, mirror=mirror, along=((p[0], p[1] - s[1], p[2]), (p[0], p[1] + s[1], p[2])), c=c, to=to, **{**K, **k})
    # breast and flanks
    rk('spine', (.24, 1.20, .50), (.25, .22, .16), 1, (.1, .25, .1)); rk('spine', (.22, .93, .40), (.22, .17, .16), 2, (.3, .2, -.1), c=LOW, to=ROCK); rk('spine', (.0, 1.02, .52), (.13, .17, .11), 3, (.2, 0, .1), mirror=False); rk('spine', (.55, 1.05, .10), (.20, .24, .27), 4, (0, .2, .2), c=LOW, to=ROCK); rk('root', (.42, 1.02, -.42), (.21, .27, .28), 5, (0, -.1, .15)); rk('root', (.24, .92, -.86), (.23, .25, .15), 6, (-.2, .2, 0)); rk('root', (0, 1.16, -.92), (.19, .19, .13), 7, (-.3, 0, .1), mirror=False)
    # arms: shoulder, upper arm, forearm, and a fist as big as the head of a horse
    rk('armL', (.80, 1.42, .22), (.27, .23, .29), 8, (.1, .2, -.25)); rk('armL', (.90, 1.10, .30), (.23, .24, .24), 9, (.2, .1, .1)); rk('fistL', (.98, .74, .42), (.275, .23, .27), 10, (.25, -.1, .1)); rk('fistL', (1.10, .60, .34), (.15, .20, .20), 11, (.1, .3, -.1), c=LOW, to=ROCK)
    f = np.array([1.0, .335, .56]); m.put(move(ball_mesh('knuckle', (0, 0, 0), (.335, .305, .325), seg=16), f), 'fistL', mirror=True, c=ROCK, to=LIT, along=(f - [0, .3, 0], f + [0, .3, 0]), gloss=.08, name='knuckle', sharp=.6)
    for i, x in enumerate((-.195, -.065, .065, .195)): rk('fistL', (f[0] + x * 1.08, .125, f[2] + .245 - abs(x) * .28), (.068, .115, .088), 20 + i, (.25, x * 1.4, 0))
    rk('fistL', (f[0] - .29, .17, f[2] + .10), (.085, .13, .12), 25, (.1, .4, .2))
    # legs
    rk('legL', (.46, .82, -.60), (.25, .25, .27), 12, (0, .1, .1)); rk('footL', (.47, .44, -.60), (.22, .20, .22), 13, (.1, 0, 0)); rk('footL', (.47, .15, -.54), (.215, .14, .25), 14, (0, .1, 0), c=LOW, to=ROCK)
    for i, x in enumerate((-.14, 0, .14)): rk('footL', (.47 + x, .085, -.27 - abs(x) * .3), (.075, .085, .085), 30 + i, (.2, x, 0))
    # its head: a boulder with two lights in it
    h = np.array([0, 1.40, .80]); m.put(move(ball_mesh('skull', (0, 0, 0), (.225, .195, .205), seg=18), h), 'head', c=0x8f838d, to=0xb0a4aa, along=(h - [0, .2, 0], h + [0, .2, 0]), gloss=.12, name='skull', sharp=.7)
    for x in (.115,): n = unit((.42, -.02, 1)); m.put(move(orb((0, 0, 0), (.040, .040, .018), None, 14), h + n * [.225, .195, .205] * .985, turn=(0, .40, 0)), 'head', mirror=True, el=.85, glow=.95, name='eye')
    # moss and turf over its back
    C, R = np.array([0, 1.20, -.16]), np.array([.90, .66, .92]); rng = np.random.RandomState(6)
    def turf(u, v): a = u * TAU; e = lerp(pi / 2, .16 + .20 * sin(a * 3 + 1) * .6 - .10 * cos(a), v); n = np.array([sin(a) * cos(e), sin(e), cos(a) * cos(e)]); p = C + n * R * (1 + .035 * sin(a * 5 + v * 7) + .02 * sin(a * 9)); return p if p[2] < .62 or v < .6 else p * [1, 1, 1] - [0, 0, (p[2] - .62) * .6]
    m.put(sheet(turf, 56, 12, .09), 'spine', f=lambda P, N: rgb(0x6d9c34) + (rgb(0xa6cc4c) - rgb(0x6d9c34)) * np.clip((P[:, 1:2] - 1.45) / .42 + (fbm(P, 9, 5) - .5)[:, None] * 1.4, 0, 1), fuzz=.9, name='turf')
    for i in range(96):
        u = i / 96; p = np.array(turf(u, 1.0)); q = np.array(turf(u, .90)); d = unit(unit(p - q) * .8 + [0, -.75, 0] + rng.uniform(-.2, .2, 3)); l = rng.uniform(.13, .25); m.put(spike([q, p + d * l * .30, p + d * l], .055, .022, up=unit(p - C), root=.9, belly=.25, blunt=1.2, seg=5, sub=3), 'spine', c=0x7dac3a, to=0x5b8a30, fuzz=.6, far=1 if i % 2 else 2)
    for i in range(120): u, v = rng.uniform(0, 1), rng.uniform(.10, .92) ** .7; p = np.array(turf(u, v)); n = unit((p - C) / R ** 2); d = unit(n + rng.uniform(-.45, .45, 3)); l = rng.uniform(.06, .13); m.put(spike([p + n * .02, p + n * .03 + d * l * .5, p + n * .03 + d * l], .022, .012, root=1, belly=.1, seg=4, sub=2), 'spine', c=0x7fae3c, to=0xb8d858, fuzz=.5, far=0)
    # the tree
    b = np.array([.05, 1.83, -.12]); wood = dict(c=0x6e4c3c, to=0x8a6450)
    trunk = curve([b - [0, .10, 0], b + [-.03, .12, .02], b + [.05, .28, .0], b + [.0, .44, -.03]], 6); m.put(tube('trunk', trunk, np.interp(np.linspace(0, 1, len(trunk)), [0, .3, 1], [.165, .095, .065]), 11), 'tree', along=(b, b + [0, .5, 0]), name='wood', **wood)
    for e_, r in (((.34, .52, .10), .048), ((-.32, .50, .06), .046), ((.06, .60, -.30), .042), ((-.05, .62, .24), .036)): m.put(tube('branch', curve([b + [0, .30, 0], b + np.array(e_) * [.45, .78, .45], b + e_], 4), np.linspace(r, r * .5, 9), 8), 'tree', name='wood', **wood)
    for a, l in ((.3, .34), (1.5, .30), (2.6, .36), (3.9, .30), (5.1, .34)): d = np.array([sin(a), 0, cos(a)]); m.put(tube('root', curve([b + [0, .06, 0], b + d * .16 + [0, -.03, 0], b + d * l + [0, -.13, 0]], 4), np.linspace(.055, .018, 9), 7), 'tree', name='wood', **wood)
    crown = lambda P, N: rgb(0x4f8434) + (rgb(0xb6d65a) - rgb(0x4f8434)) * np.clip((N[:, 1:2] * .5 + .5) * .75 + (P[:, 1:2] - (b[1] + .55)) * .9 + (fbm(P, 11, 7) - .5)[:, None] * .7, 0, 1)
    for i, (c, r) in enumerate((((0, .74, 0), (.36, .20, .32)), ((.34, .60, .10), (.26, .15, .24)), ((-.34, .58, .06), (.26, .15, .24)), ((.08, .64, -.32), (.27, .15, .22)), ((-.05, .66, .27), (.25, .14, .20)), ((.0, .88, -.02), (.22, .13, .20)))):
        bl = [(b + c + np.array(shell((0, 0, 0), r, rng.uniform(0, TAU), rng.uniform(-.5, 1.2))[0]) * .78, rng.uniform(.055, .095)) for _ in range(20)] + [(b + c, np.array(r) * .86)]; m.put(clump(bl, .035, 2, .03), 'tree', f=crown, fuzz=.35, name='crown')
    # roots, that hold it together
    rt = dict(c=0x74503f, to=0x5f4236, gloss=.05, name='wood'); O = lambda p, d: m.on(p, d, -.02)[0]
    for pts, r in (([(.16, 1.72, .30), (.34, 1.58, .56), (.44, 1.30, .66), (.34, 1.06, .64), (.42, .84, .56)], .042), ([(.30, 1.74, .20), (.66, 1.66, .46), (.84, 1.36, .56), (.74, 1.12, .54), (.92, .96, .66), (1.14, .84, .62), (1.24, .62, .52)], .052), ([(.66, 1.56, -.10), (1.02, 1.42, .04), (1.12, 1.16, .20), (1.02, .92, .16), (1.18, .74, .24)], .042), ([(.42, 1.42, -.72), (.66, 1.20, -.74), (.62, .96, -.86), (.70, .76, -.76), (.62, .58, -.82)], .042)): m.put(tube('vine', curve(pts, 6), np.interp(np.linspace(0, 1, 6 * (len(pts) - 1) + 1), [0, .15, .75, 1], [r * .8, r, r * .8, r * .3]), 8), 'spine' if pts[0][2] > .15 and pts[-1][0] < .5 else ['spine', 'armL', 'fistL'] if pts[-1][2] > 0 else ['root', 'legL', 'footL'], mirror=True, **rt)
    # a beard of leaves
    for i in range(34): x = rng.uniform(-.20, .20); k = i / 34; y = 1.29 - k * .50 * (1 - abs(x) * 2.2); p = np.array([x, y, .90 + .05 * sin(i) - k * .10]); m.put(move(leaf(.115, .080, cup=.2, curl=.3, point=1.4, belly=.35, thick=.014, nu=3, nv=4), p, (rng.uniform(-.4, .4), -1, .35), (0, .4, 1)), 'head', c=0x8cbc3c, to=0x5c942c, far=1)
    # what grows there besides
    for u, v in ((.06, .72), (.17, .60), (.30, .80), (.42, .66), (.57, .50), (.70, .78), (.83, .62), (.93, .84), (.25, .40), (.76, .36)):
        p = np.array(turf(u, v)); n = unit((p - C) / R ** 2)
        for j in range(5): a = j / 5 * TAU; x, y, z = basis(n); d = x * cos(a) + y * sin(a); m.put(move(leaf(.055, .040, cup=.1, curl=-.2, point=2.2, belly=.55, thick=.010, nu=2, nv=3), p + n * .075, d + n * .25, n), 'spine', c=0xffffff, to=0xf6eaf2, far=0)
        m.put(orb(p + n * .085, .018, None, 8), 'spine', c=0xf6c840, far=0)
    for u, v, s_ in ((.12, .34, 1.0), (.15, .46, .7), (.90, .40, .8)): p = np.array(turf(u, v)); n = unit((p - C) / R ** 2); d = unit(n + [0, .8, 0]); m.put(tube('stalk', [p, p + d * .11 * s_], [.024 * s_, .020 * s_], 8), 'spine', c=0xf2e2d2, far=1).put(move(lathe([(0, .055), (.05, .048), (.088, .012), (.085, -.006), (.03, .006), (0, .006)], 14), p + d * .10 * s_, d, size=s_), 'spine', c=0xd98c74, to=0xb86a58, far=1)
    for u, v, s_, sd in ((.60, .42, .10, 41), (.65, .50, .07, 42), (.36, .55, .085, 43)): p = np.array(turf(u, v)); m.put(move(stone((s_, s_ * .8, s_), sd, .3, .12), p + [0, .03, 0], turn=(.2, sd, .1)), 'spine', c=0x9a8f9a, to=0xb8adb2, **K)
    m.eyes = []; m.growth('spine', turf(.0, .35), (0, 1, .4), 1.6); m.growth('spine', turf(.30, .45), (.6, 1, 0), 1.5, mirror=True); m.growth('spine', turf(.5, .45), (0, 1, -.5), 1.6); m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; e = dict(el=.72, glow=.45)
    # ways through the stone of its fists, with gold in them
    f = np.array([1.0, .335, .56]); q = M - f; k = t.on('knuckle'); rng = np.random.RandomState(12); S = np.array([unit(rng.normal(size=3)) for _ in range(15)]); n = q / np.maximum(np.linalg.norm(q, axis=1, keepdims=True), 1e-6); d = np.sort(np.arccos(np.clip(n @ S.T, -1, 1)), axis=1); w = (d[:, 1] - d[:, 0]) * .30; t.mark(np.where(k, w - .040, 1), c=LOW, on='knuckle', k=.6, soft=.02); t.mark(np.where(k & (q[:, 2] > -.22), w - .016, 1), on='knuckle', **e)
    h = np.array([0, 1.40, .80]); q = P - (h + [0, .085, .185]); r = np.abs(q[:, 0]) / .052 + np.abs(q[:, 1]) / .078; t.mark(np.where(P[:, 2] > .8, np.abs(r - 1) * .045 - .008, 1), on='skull', **e); t.mark(np.where(P[:, 2] > .8, (r - .38) * .05, 1), on='skull', **e)
    for s in (.115,): c = h + unit((.42, -.02, 1)) * [.225, .195, .205]; t.mark(np.linalg.norm(M - c, axis=1) - .058, c=0x4a4050, on='skull')
    # bark: runs along what it covers
    b = t.on('wood'); g = noise(P * [1, .22, 1], 46, 4); t.mark(np.where(b, .36 - g, 1), c=0x54392e, on='wood', k=.6, soft=.05)
    # moss in the seams
    t.mark(np.where(P[:, 1] > .5, .60 - noise(P, 5, 9) * (.75 + .35 * np.clip(t.N[:, 1], 0, 1)), 1), c=0x7c9c40, k=.55, soft=.05)
