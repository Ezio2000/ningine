"""栗猬 — a hedgehog in the husk of a chestnut, a chestnut on its back; it does not care for fire. Reference: design/s10_liwei_xuetu.webp"""
from forge import *
CREAM, DARK, HUSK, TIP = 0xfbeedd, 0x56382e, 0x93a93a, 0x9c5a34
C, R = np.array([0, .41, -.10]), np.array([.335, .335, .39])

def make():
    m = Model('liwei', voxel=.028, faces=4200); m.four((.34, -.18), (.35, .14), (.38, .28), (.40, .36), .16, .20, -.24, .10, ear=(.145, .54, .33)); m.bone('husk', 'root', (0, .36, -.10)).bone('jaw', 'head', (0, .33, .44)); F = dict(c=CREAM, fuzz=.35)
    m.ball((0, .29, -.02), (.255, .195, .35), 'root', **F).ball((0, .37, .28), (.195, .185, .17), 'head', **F).fuse(6); m.ball(C, R, 'husk', c=0x7d8f34).fuse(1)
    for n, z in (('F', .19), ('B', -.25)): m.limb((.145, .24, z), (.165, .05, z + .01), .072, .050, f'leg{n}L', f'foot{n}L', mirror=True, c=CREAM).ball((.168, .036, z + .035), (.056, .036, .072), f'foot{n}L', mirror=True, c=DARK)
    m.fuse(3); m.limb((0, .385, .36), (0, .415, .535), .098, .036, 'head', c=CREAM, fuzz=.25).ball((.085, .345, .36), (.092, .080, .085), 'head', mirror=True, **F).fuse(4)
    m.put(ball_mesh('nose', (0, .430, .570), (.040, .036, .034), seg=16), 'head', c=0x33231f, gloss=.9)
    m.put(move(ear(.135, .15, deep=.34, lean=.02, round_=True, thick=.036), (.135, .515, .33), (.72, 1, -.05), (.32, 0, 1)), 'earL', mirror=True, c=0xf6dcc6, name='ear')
    m.tufts('head', [((.15, .37, .30), (1, -.25, -.4), .13), ((.15, .31, .31), (1, -.65, -.3), .13), ((.11, .26, .34), (.7, -1, .0), .13), ((.05, .235, .38), (.25, -1, .2), .13), ((0, .235, .38), (0, -1, .25), .12), ((.16, .43, .27), (1, .1, -.6), .12)], .058, .034, c=0xffffff, to=0xf2dfcc, fuzz=.4)
    # the husk: burst open over the nut
    m.put(move(ball_mesh('nut', (0, 0, 0), (.185, .215, .165), seg=22), (0, .655, -.10)), 'husk', c=0x7a2a1e, gloss=.95, name='nut'); m.put(spike([(0, .855, -.10), (0, .885, -.10), (0, .925, -.10)], .026, .026, root=1, belly=.02, blunt=1.2), 'husk', c=0x5c2018, gloss=.6)
    rng = np.random.RandomState(8); n = 330; used = 0
    for i in range(n):
        y = 1 - 2 * (i + .5) / n; a = i * 2.39996 + rng.uniform(-.12, .12); r = math.sqrt(1 - y * y); d = np.array([cos(a) * r, y, sin(a) * r]); p = C + d * R
        if p[1] < .235 or d[2] > .62 and p[1] < .60 or d[2] > .80: continue
        if abs(p[0]) < .135 + .02 * sin(p[2] * 40) and abs(p[2] + .10) < .175 and d[1] > .5: continue        # (where the nut looks out)
        g = unit(d * [1, .85, 1] + [0, .16, -.10] + rng.uniform(-.16, .16, 3)); lip = d[1] > .62; l = rng.uniform(.14, .185) * (1.12 if lip else 1); q = p - d * .02
        m.put(spike([q, q + g * l * .5 + d * .004, q + g * l], rng.uniform(.021, .027), None, root=1, belly=.04, blunt=1.05, seg=5, sub=2), 'husk', c=0xa8bc40 if i % 3 else 0xc0cc52, to=TIP if i % 4 else 0x7e4428, along=(q + g * l * .22, q + g * l), far=[2, 0, 1, 0][i % 4]); used += 1
    q = lambda x, y: m.on((x, y, 3), (0, -.35, -1), -.004)[0]; b, nn = m.on((0, .585, 3), (0, -.4, -1), .004); m.put(move(crystal(.150, .062, 4, tip=.45, waist=.35, mid=.45, flat=.45, skew=0, edge=.006), b + [0, -.045, .012], (0, 1, -.72), (0, .72, 1)), 'head', el=.52, elTo=.78, gloss=.8, sharp=.4, edge=.5)
    m.look(.098, .455, (.040, .050), (.35, .05, 0), iris=(0x3a0e08, 0xe8601e), slant=.15, lid=.08, size=1.0, lash=0x38211c)
    for p, k in (((0, .92, -.12), .9), ((.24, .66, -.12), .9), ((0, .66, -.42), 1)): m.growth('husk', p, unit(np.array(p) - C), k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; f = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]
    k = t.on('nut'); t.mark(np.where(k, P[:, 1] - .60 - np.abs(((np.arctan2(P[:, 0], P[:, 2] + .1) * 3.2) % 1) - .5) * .05, 1), c=0xe8c89c, on='nut'); t.mark(np.where(k, np.abs(((np.arctan2(P[:, 0], P[:, 2] + .1) * 5.0) % 1) - .5) * .06 - .004, 1), c=0x5c1c14, on='nut', k=.4)
    d = both(d_ball(M, f(0, .335), (.046, .026, .05)), d_over(M, (0, -1, 0), -.340)); t.mark(d - .005, c=0x5e3228); t.mark(d, c=0xe0786c)
    t.mark(d_ball(M, f(.152, .405), (.010, .015, .02)), c=0xd6ecfa)
    for z in (.20, -.24): t.mark(np.where(np.abs(P[:, 2] - z) < .10, P[:, 1] - .075 - np.abs(((np.arctan2(P[:, 0] - np.sign(P[:, 0]) * .165, P[:, 2] - z) * 1.4) % 1) - .5) * .05, 1), c=DARK)
    t.mark(np.where((P[:, 2] > .18) & (P[:, 1] > .47), .575 - .10 * np.abs(M[:, 0] / .15) ** 2 - P[:, 1] + np.abs(((M[:, 0] * 18) % 1) - .5) * .03, 1), c=0x7c4e34)
    n = t.on('ear'); c = np.array([.135, .515, .33]) + unit((.72, 1, -.05)) * .06; t.mark(np.where(n & (t.N[:, 2] > .05), np.linalg.norm(M - c, axis=1) - .046, 1), c=0xe89a92, on='ear', soft=.012)
