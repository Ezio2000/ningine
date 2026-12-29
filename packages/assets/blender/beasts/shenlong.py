"""蜃龙 — a dragon the colour of the inside of a shell; it is of whatever it was last struck with. At rest it lies along a straight line: how it winds is a matter of its motion. Reference: design/s14_shenlong.webp"""
from forge import *
PEARL, LILAC, GOLD, HORN = 0xf1edf8, 0xc9c0e4, 0xe2c283, 0xc79a5c
N, STEP, Z0 = 14, .46, -.30
def rad(z): k = np.clip((Z0 - z) / (N * STEP), 0, 1); return np.interp(k, [0, .05, .22, .55, .85, 1], [.150, .165, .225, .215, .110, .020])

def make():
    m = Model('shenlong', voxel=.030, size=2048, faces=5200); m.bone('root', None, (0, 0, Z0 - STEP * 2)); m.bone('neck2', 'root', (0, 0, Z0 - STEP)).bone('neck1', 'neck2', (0, 0, Z0)).bone('head', 'neck1', (0, .05, .06)).bone('jaw', 'head', (0, .0, .20))
    B = ['root'] + [f'b{i}' for i in range(3, N)]
    for i in range(3, N): m.bone(f'b{i}', B[i - 3], (0, 0, Z0 - STEP * i))
    line = ['neck1', 'neck2'] + B; body = lambda z: line[int(np.clip(round((Z0 - z) / STEP), 0, len(line) - 1))]
    for n, z in (('F', Z0 - STEP * 2.4), ('B', Z0 - STEP * 7.4)): m.pair('leg' + n, body(z), (.14, -.10, z)).pair('foot' + n, f'leg{n}L', (.34, -.30, z - .10)).pair('claw' + n, f'foot{n}L', (.36, -.48, z + .08))
    m.pair('ear', 'head', (.12, .20, -.02)).pair('beard1', 'head', (.075, .015, .40)).pair('beard2', 'beard1L', (.35, -.05, .52)).pair('beard3', 'beard2L', (.62, -.20, .42)); m.bone('mane1', 'head', (0, .18, -.10)).bone('mane2', 'mane1', (0, .16, -.46))
    # the body: pearl over gold, scale upon scale
    Z = np.linspace(Z0 + .16, Z0 - N * STEP + .02, 110); R = np.array([rad(z) for z in Z])
    def hide(P, N):
        z = P[:, 2]; r = np.array(rad(z)); a = np.arctan2(P[:, 0], P[:, 1]); v = -z / .125; u = a / TAU * 14; row = np.floor(v); s = np.abs(((u + row * .5) % 1) - .5) * 2; e = v - row; edge = e - (1 - s ** 2) * .62 - .30; tint = np.stack([.5 + .5 * np.sin(z * 2.1 + a * 1.4), .5 + .5 * np.sin(z * 2.1 + a * 1.4 + 2.1), .5 + .5 * np.sin(z * 2.1 + a * 1.4 + 4.2)], 1); c = rgb(PEARL) * (1 - .10 * (1 - tint)); c = c + (rgb(LILAC) - c) * (np.clip(.35 - np.abs(edge), 0, .35) / .35 * .75 * (edge > 0) + np.clip(.10 - np.abs(edge), 0, .1) / .1 * .55)[:, None]
        w = np.abs(P[:, 0]) / np.maximum(r, .01); bl = (P[:, 1] < 0) & (w < .60); bb = np.abs(((-z + w * .05) / .105) % 1 - .5) * 2; g = rgb(0xf0dcae) + (rgb(0xc89c5c) - rgb(0xf0dcae)) * (np.clip(bb - .72, 0, 1) / .28)[:, None]; return np.where(bl[:, None], g, c)
    m.put(tube('body', np.stack([Z * 0, Z * 0, Z], 1), R, 22), line, f=hide, gloss=.55, name='body')
    # its head: long, narrow, and calm
    F = dict(c=PEARL, gloss=.25); m.ball((0, .10, .02), (.150, .150, .190), 'head', **F).limb((0, .085, .14), (0, .020, .50), .115, .052, 'head', **F).ball((0, .035, .50), (.062, .045, .062), 'head', **F).ball((.075, .115, .14), (.070, .062, .10), 'head', mirror=True, **F).ball((.060, .02, .16), (.070, .07, .14), 'head', mirror=True, **F).fuse(5)
    m.limb((0, -.045, .14), (0, -.045, .44), .062, .032, 'jaw', c=0xe6def0, gloss=.2).fuse(1)
    T = lambda b, rows, w, h=.032, **k: m.tufts(b, rows, w, h, c=k.pop('c', 0xfaf7ff), to=k.pop('to', 0xc6bbe4), fuzz=.35, **k)
    # ears like wings
    for i, (d, l, w) in enumerate((((1, .95, -1.1), .50, .15), ((1, .55, -1.2), .42, .13), ((1, .20, -1.2), .34, .12), ((1, -.10, -1.1), .27, .10))): p = np.array([.115, .185 - i * .045, .0 - i * .01]); m.put(move(leaf(l, w, cup=.16, curl=.10, point=2.0, belly=.42, thick=.020, nu=4, nv=8), p, d, (.8, 0, 1)), 'earL', mirror=True, c=0xffffff, to=0xc4b6e4, along=(p, p + unit(d) * l), gloss=.2)
    # the mane: long locks, two to each side of one down the middle
    for i, (x, y, z, dx, dy, l, w) in enumerate(((0, .235, .10, 0, .55, .62, .085), (.06, .215, .04, .22, .50, .70, .085), (.10, .16, -.04, .42, .22, .78, .090), (.12, .08, -.06, .55, -.05, .74, .085), (.11, .0, -.04, .50, -.34, .66, .080), (.05, .18, -.12, .16, .20, .92, .095), (0, .14, -.16, 0, .05, .96, .10), (.08, -.05, .0, .34, -.62, .52, .070))): p = np.array([x, y, z]); d = unit((dx, dy, -1)); q = [p, p + d * l * .30 + [0, .06, 0], p + d * l * .62 + [dx * .10, .02, 0], p + d * l * .86 + [dx * .16, -.05, 0], p + d * l + [dx * .10, .05, 0]]; m.put(spike(q, w, w * .42, up=(dx, 1, 0), root=.7, belly=.35, blunt=1.5, seg=8, sub=5), ['head', 'mane1', 'mane2'], mirror=x > 1e-3, c=0xfdfbff, to=0xc2b6e6, fuzz=.5)
    T('head', [((.10, -.03, .12), (.7, -.7, -.5), .20), ((.075, -.05, .20), (.45, -1, -.3), .16), ((.12, .03, .06), (1, -.3, -.7), .20), ((.03, .235, .16), (.2, 1, .1), .17, (0, .5, .8)), ((0, -.07, .28), (0, -1, -.35), .14)], .050)
    # antlers
    h = dict(c=0xb98a52, to=0xe8c98c, gloss=.35); A = [(.070, .205, .04), (.125, .34, -.05), (.145, .46, -.20), (.215, .60, -.30), (.205, .74, -.44)]; m.put(spike(A, .034, .034, root=1, belly=.05, blunt=1.3, seg=9, sub=6), 'head', mirror=True, along=(A[0], A[-1]), **h).put(spike([(.128, .37, -.08), (.115, .47, -.03), (.150, .57, .0)], .022, .022, root=1, belly=.05, blunt=1.2), 'head', mirror=True, **h).put(spike([(.165, .51, -.24), (.24, .54, -.34), (.27, .62, -.42)], .022, .022, root=1, belly=.05, blunt=1.2), 'head', mirror=True, **h).put(spike([(.205, .59, -.30), (.255, .68, -.28), (.262, .78, -.31)], .018, .018, root=1, belly=.05, blunt=1.2), 'head', mirror=True, **h)
    # the pearl on its brow, in its setting
    a, n = m.on((0, 3, .165), (0, -1, -.0)); n = unit((0, .85, .55)); c = np.array(a) + n * .012; m.put(orb(c, .058, None, 20), 'head', el=.80, elTo=1.0, along=(c - [.05, .05, 0], c + [.05, .05, 0]), gloss=1.0, glow=.22, name='pearl').put(ring(c, n, .062, .011, 26, 7), 'head', c=0xe6b85c, metal=.9)
    q = lambda x, z: m.on((x, 3, z), (0, -1, 0), -.003)[0]; g = dict(c=0xe6b85c, metal=.9, far=1); m.put(spike([q(0, .22), q(0, .27), q(0, .33)], .020, .010, up=(0, 1, 0), root=.9, belly=.2), 'head', **g).put(spike([q(.045, .17), q(.085, .12) + [0, .01, 0], q(.105, .05) + [.012, .03, 0]], .015, .010, up=(0, 1, 0), root=.9, belly=.2), 'head', mirror=True, **g)
    # whiskers
    W = curve([(.055, .020, .47), (.18, .05, .58), (.36, .02, .60), (.55, -.10, .50), (.72, -.24, .34), (.80, -.34, .10), (.74, -.40, -.06)], 6); m.put(tube('beard', W, np.linspace(.013, .005, len(W)), 7), ['head', 'beard1L', 'beard2L', 'beard3L'], mirror=True, c=0xfffaff, to=0xf0d49a, along=(W[0], W[-1]))
    a, n = m.on((2, .118, .235), (-1, 0, -.12)); m.eye(a, unit(n * [1, .4, 1] + [0, .05, .45]), (.052, .030), iris=(0x9a6410, 0xffe07a), slant=.75, lid=.16, size=1.12, lash=0x6a5470, up=(0, 1, -.1))
    # fins of gauze: along its back, two at its shoulders, and a great one at the end
    gz = dict(c=0xf3ecf8, elTo=.62, gloss=.35)
    def veil(z0, L, hh, side, name, sag=.0, k=1.0):
        def f(u, v): z = z0 - u * L; r = float(rad(z)); s = sin(min(u * 1.25, 1) * pi * .62) ** .9 * (1 - .15 * (.5 + .5 * cos(u * TAU * 3))); x = side * (r * .55 + hh * s * v * .65); y = r * .80 + hh * s * v * (1 - .5 * abs(side)) + sin(u * 9 + v * 2) * .05 * v; return (x + sin(u * 7) * .05 * v, y, z - v * hh * .75 * (1 - .3 * u) - .02)
        o = sheet(f, 22, 6, .012); m.put(o, [body(z0), body(z0 - L * .5), body(z0 - L - hh * .4)] if len({body(z0), body(z0 - L * .5), body(z0 - L - hh * .4)}) == 3 else body(z0 - L * .5), along=((0, rad(z0 - L * .4), z0 - L * .4), (side * hh * .5, rad(z0 - L * .4) + hh * .7, z0 - L * .4 - hh * .6)), name='veil', **gz)
    for i in range(6): z = Z0 - .55 - i * .92; veil(z, 1.05, .50 if i < 4 else .42, 0, 'back')
    for z, hh in ((Z0 - .75, .78), (Z0 - 3.0, .62)): veil(z, .85, hh, 1, 'side'); veil(z, .85, hh, -1, 'side')
    e = Z0 - N * STEP + .30
    for i, (a, l) in enumerate(((0, .95), (.75, .85), (-.75, .85), (1.7, .72), (-1.7, .72), (3.14, .70))): d = unit((sin(a) * .55, cos(a) * .55, -1)); p = np.array([0, 0, e]); m.put(move(leaf(l, .30, cup=.18, curl=.22, point=1.6, belly=.45, thick=.012, nu=6, nv=10, wave=.03), p, d, (sin(a), cos(a), 0)), [f'b{N - 2}', f'b{N - 1}'], c=0xf3ecf8, elTo=.62, along=(p + d * .2, p + d * l), gloss=.35, name='veil')
    # its legs: short, dry, and clawed
    for n, z in (('F', Z0 - STEP * 2.4), ('B', Z0 - STEP * 7.4)):
        L = dict(c=PEARL, to=0xded6ec, gloss=.2); m.put(tube('thigh', [(.10, -.06, z), (.24, -.18, z - .03), (.34, -.30, z - .10)], [.105, .090, .055], 12), f'leg{n}L', mirror=True, **L).put(tube('shin', [(.34, -.30, z - .10), (.355, -.40, z - .01), (.36, -.50, z + .08)], [.054, .040, .038], 10), f'foot{n}L', mirror=True, **L).put(ring((.348, -.355, z - .05), unit((.02, -.10, .09)), .047, .012, 18, 6), f'foot{n}L', mirror=True, c=0xe6b85c, metal=.9, far=1)
        T(f'leg{n}L', [((.33, -.29, z - .13), (.3, .1, -1), .17), ((.36, -.33, z - .12), (.6, -.3, -1), .13)], .045, .024)
        for g_, l in ((-.55, .17), (0, .20), (.55, .17), (pi, .12)): d = np.array([sin(g_), -.35, cos(g_)]); p = np.array([.36, -.51, z + .09]); m.put(tube('toe', [p, p + d * l * .5 + [0, .03, 0], p + d * l * .85], [.030, .026, .022], 8), f'claw{n}L', mirror=True, c=0xe6def0, gloss=.2).put(spike([p + d * l * .80, p + d * l * 1.12 + [0, .005, 0], p + d * l * 1.35 - [0, .06, 0]], .021, .021, root=1, belly=.05), f'claw{n}L', mirror=True, c=0xd8a850, metal=.6, gloss=.4)
    for i in range(3, N - 1, 2): z = Z0 - STEP * i; m.growth(line[i], (0, rad(z), z), (0, 1, -.3), 1.5)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; k = t.on('veil'); t.mark(np.where(k, noise(P * [1, 1, .16], 26, 5) - .30, 1), c=0xffffff, on='veil', k=.5, soft=.06)
    t.mark(d_line(M, [t.m.on((x, y, 3), (0, 0, -1))[0] for x, y in ((0, .0), (.03, -.012), (.05, .0))], [.004, .004, .002]), c=0x8a7a9c); t.mark(d_ball(M, t.m.on((.026, .055, 3), (0, 0, -1))[0], (.009, .006, .02)), c=0x9a8aa8)
    t.mark(d_ball(M, (.13, .06, .10), (.03, .05, .09)), c=0xf4d8ea, soft=.03, k=.5)
