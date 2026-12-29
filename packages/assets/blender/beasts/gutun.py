"""鼓豚 — a puffer that swims in the air; whatever is about it, it breathes in, and out again. Reference: design/s08_gutun_huanxi.webp"""
from forge import *
BACK, CREAM, BLOT, GOLD = 0xb98660, 0xfcf3e8, 0x7c5648, 0xf3cf6a
C, R = np.array([0, .62, 0]), np.array([.455, .435, .455])

def make():
    m = Model('gutun', voxel=.034, faces=4600); m.bone('root', None, (0, .62, 0)).bone('spine', 'root', (0, .62, .02)).bone('head', 'spine', (0, .70, .30)).bone('mouth', 'head', (0, .665, .45)).pair('fin', 'spine', (.42, .56, .10)).bone('dorsal', 'spine', (0, 1.03, -.10)).bone('tail1', 'spine', (0, .60, -.43))
    def skin(P, N): y = P[:, 1:2] + (fbm(P, 3, 4) - .5)[:, None] * .05; return rgb(CREAM) + (rgb(BACK) - rgb(CREAM)) * smooth(.50, .80, y) * (1 - .0 * y) + (rgb(0x9a6a4c) - rgb(BACK)) * smooth(.84, 1.06, y)
    m.ball(C, R, 'spine', f=skin, gloss=.22).ball((.215, .575, .315), (.155, .135, .13), 'head', mirror=True, c=0xfdf5ec, ck=.012, gloss=.25).fuse(3)
    m.ball((0, .670, .455), (.056, .062, .050), 'mouth', c=0xf0a898, ck=.008, gloss=.4).fuse(3); m.ball((0, .668, .510), (.024, .030, .03), 'mouth', cut=True).fuse(0)
    # what it wears for fins: thin as paper, edged in gold
    fin = lambda L, a0, a1, n, **k: fan(L, a0, a1, n, deep=.022, ragged=.10, inner=.05, thick=.020, nv=8, **k); P = dict(c=0xfaf2f0, gloss=.3)
    m.put(move(fin(lambda u: .27 + .03 * sin(u * pi), -.10, 1.55, 3), (.425, .56, .13), turn=(0, -1.0, 0)), 'finL', mirror=True, name='fin', **P)
    m.put(move(fin(lambda u: .33 * (.82 + .30 * sin(u * pi * .8)), -.18, 1.22, 3), (0, 1.00, -.05)), 'dorsal', name='dorsal', **P)
    m.put(move(fin(lambda u: .29 + .035 * cos(u * TAU), .72, 2.42, 4), (0, .60, -.40)), 'tail1', name='tail', **P)
    rng = np.random.RandomState(4); used = []
    for i in range(150):
        n = unit(rng.normal(size=3)); p = C + n * R
        if n[2] > .50 and n[1] > -.35 or abs(n[0]) < .22 and (n[1] > .55 or n[2] < -.75) or abs(n[0]) > .72 and n[1] > -.35 and n[2] > -.1 or any(np.linalg.norm(p - q) < .235 for q in used): continue
        used.append(p); d = unit(n / R); m.put(spike([p - d * .02, p + d * .04, p + d * .088], .034, .034, root=1, belly=.02, blunt=1.05, seg=8, sub=3), 'spine', c=0xf6e6d2, to=0xffffff, gloss=.35, far=1)
    a, n = m.on((.170, .775, 3), (0, 0, -1)); m.eye(a, unit(n * [1.05, .75, 1]), (.092, .098), iris=(0x5e3608, 0xffcf52), size=.92, lid=.03, slant=.0, lash=0x3a2420)
    for p, k in (((0, .72, -.40), 1), ((.25, .92, -.18), .9), ((-.25, .92, -.18), .9), ((.0, 1.03, .12), .9)): n = unit(np.array(p) - C); m.growth('spine', C + n * R, n, k)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; s = lambda az, el: shell(C, R, az, el)[0]
    for az, el, r in ((.62, .92, .070), (1.35, .70, .100), (2.30, .78, .085), (3.14, .40, .062), (2.9, 1.05, .055), (1.9, 1.12, .040)): t.mark(d_ball(M, s(az, el), (r, r * .82, r), (0, az, 0)), c=BLOT, rough=.008)
    e = dict(el=.62, elTo=.80, along=((0, .6, .4), (0, 1, -.4)), glow=.03); W = [.004, .016, .015, .003]
    for L in (((.0, 1.02), (.20, 1.10), (.28, .92), (.16, .72)), ((.98, .92), (1.28, 1.02), (1.72, .82), (2.05, .52), (2.6, .62), (3.14, .74)), ((.92, .60), (1.18, .48), (1.58, .42), (1.95, .30)), ((.86, .42), (1.0, .34), (1.16, .30))): t.mark(d_line(M, curve([s(*q) for q in L], 6), W), **e)
    for name, at, L, a0, a1, k, turn in (('fin', (.425, .56, .13), lambda u: .27 + .03 * sin(u * pi), -.10, 1.55, 3, -1.0), ('dorsal', (0, 1.00, -.05), lambda u: .33 * (.82 + .30 * sin(u * pi * .8)), -.18, 1.22, 3, 0), ('tail', (0, .60, -.40), lambda u: .29 + .035 * cos(u * TAU), .72, 2.42, 4, 0)):
        q = (M if name == 'fin' else P) - np.array(at); c, z = cos(turn), sin(turn); q = np.stack([q[:, 0] * c - q[:, 2] * z, q[:, 1], q[:, 0] * z + q[:, 2] * c], 1); a = np.arctan2(-q[:, 2], q[:, 1]); u = np.clip((a - a0) / (a1 - a0), 0, 1); l = np.hypot(q[:, 1], q[:, 2]); top = np.array([L(x) for x in u]) * (1 - .10 * (.5 - .5 * np.cos(u * k * TAU)))
        t.mark(np.abs(((u * k * 2) % 1) - .5) * (a1 - a0) / (2 * k) * l - .004, c=0xe2d2d6, on=name, k=.8); t.mark(top - .022 - l, el=.55, elTo=.72, along=((0, .4, 0), (0, 1.2, 0)), on=name); t.mark(np.minimum(u, 1 - u) * (a1 - a0) * l - .016, el=.6, on=name)
    t.mark(d_ball(P, (0, .668, .505), (.026, .032, .04)), c=0x7a3a38)
