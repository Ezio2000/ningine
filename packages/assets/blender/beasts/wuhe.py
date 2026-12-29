"""舞鹤 — a crane that is always about to dance: ink at the tips of its wings, and a tail like the sleeves of a dancer. Reference: design/s05_purong_wuhe.webp"""
from forge import *
WHITE, SHADE, INK, SHANK = 0xfaf8fd, 0xd6d2e6, 0x3c414e, 0x43565e

def make():
    m = Model('wuhe', voxel=.022, faces=4600); m.bone('root', None, (0, .98, -.06)).bone('spine', 'root', (0, 1.02, .10)).bone('neck', 'spine', (0, 1.16, .24)).bone('neck2', 'neck', (0, 1.40, .20)).bone('head', 'neck2', (0, 1.56, .22)); m.pair('wing', 'spine', (.12, 1.12, .10)).pair('tip', 'wingL', (.36, 1.24, -.02)).pair('leg', 'root', (.06, .86, -.02)).pair('foot', 'legL', (.065, .46, -.05))
    for s, k in (('A', 1), ('B', -1)): m.bone('tail' + s + '1', 'root', (.03 * k, .90, -.30)).bone('tail' + s + '2', 'tail' + s + '1', (.08 * k, .70, -.58)).bone('tail' + s + '3', 'tail' + s + '2', (.12 * k, .42, -.80))
    F = dict(c=WHITE, fuzz=.35); m.ball((0, 1.00, .02), (.155, .165, .27), 'spine', turn=(-.45, 0, 0), **F).ball((0, .93, -.18), (.115, .115, .20), 'root', turn=(-.30, 0, 0), **F).chain([(0, 1.08, .20), (0, 1.24, .27), (0, 1.40, .21), (0, 1.52, .19)], [.105, .068, .050, .048], ['spine', 'neck', 'neck2', 'head'], **F).fuse(7)
    m.ball((0, 1.575, .235), (.056, .058, .085), 'head', **F).fuse(4)
    for y, ln in ((.86, 0),): m.limb((.06, .88, -.04), (.062, .72, -.03), .060, .026, 'legL', mirror=True, c=WHITE, to=SHADE)
    m.fuse(3); shank = dict(c=SHANK, gloss=.2)
    m.put(tube('shank', [(.062, .76, -.03), (.064, .62, -.045), (.066, .49, -.07)], [.018, .015, .020], 8), 'legL', mirror=True, **shank).put(tube('shin', [(.066, .49, -.07), (.066, .28, -.045), (.067, .06, -.02), (.067, .025, -.01)], [.020, .014, .015, .020], 8), 'footL', mirror=True, **shank)
    for a, l in ((0, .17), (.62, .14), (-.62, .14), (pi, .08)): m.put(spike([(.067, .030, -.01), (.067 + sin(a) * l * .5, .034, -.01 + cos(a) * l * .5), (.067 + sin(a) * l, .006, -.01 + cos(a) * l)], .016, .013, belly=.1), 'footL', mirror=True, **shank)
    m.put(spike([(0, 1.560, .29), (0, 1.535, .40), (0, 1.475, .54)], .021, .021, root=1, belly=.02, blunt=1.2, seg=8), 'head', c=0x3a4650, to=0x76868c, along=((0, 0, .3), (0, 0, .54)), gloss=.4)
    # its breast: feathers laid over one another
    rows = [((x, y, z), (x * .9, -1, .32 - 2 * abs(x)), .185, .115) for x, y, z in ((0, 1.14, .30), (.07, 1.11, .27), (0, 1.03, .29), (.08, 1.00, .25), (.13, 1.02, .16), (0, .93, .24), (.08, .90, .19), (.13, .92, .08), (.045, .84, .12), (.11, .84, -.02), (.04, 1.09, .30), (.105, 1.07, .22), (.04, .97, .27), (.12, .96, .13), (.05, .88, .19))]; m.feathers('spine', rows, face=(0, .2, 1), c=0xffffff, to=SHADE, fuzz=.2, far=1); m.feathers('root', [((.10, .88, -.14), (.35, -1, -.7), .20, .10), ((.04, .84, -.12), (.1, -1, -.5), .20, .10), ((.12, .97, -.16), (.5, -.75, -1), .22, .10), ((.05, 1.0, -.22), (.2, -.45, -1), .24, .11)], face=(.6, .5, -.4), c=0xffffff, to=SHADE, fuzz=.2, far=1)
    # wings, half open: ink in the long feathers, which end in light; over them two rows of white; gold along the bone
    arm = curve([(.11, 1.13, .12), (.22, 1.25, .08), (.36, 1.29, .0), (.50, 1.22, -.06), (.60, 1.12, -.10)], 8); at = lambda k: arm[int(round(k * (len(arm) - 1)))]
    for i in range(11): k = i / 10; p = at(.16 + k * .84); d = unit((lerp(.06, .62, k ** 1.2), -1, lerp(-.95, -.55, k))); l = lerp(.36, .66, min(1, k * 1.25)); m.put(move(leaf(l, .092, cup=.10, curl=.14, point=3, belly=.6, thick=.018, nu=4, nv=8), p - [0, .01, .0], d, (.8, .25, -.2)), 'tipL' if k > .42 else 'wingL', mirror=True, name='quill', c=INK, elTo=.62, along=(p + d * l * .40, p + d * l * .98), ease=1.1, gloss=.15)
    for row, (n, l0, l1, off) in enumerate(((10, .26, .34, .025), (9, .17, .22, .045))):
        for i in range(n): k = (i + .3) / n; p = at(.10 + k * .88); d = unit((lerp(.05, .55, k), -1, lerp(-.85, -.45, k))); l = lerp(l0, l1, k); m.put(move(leaf(l, .090, cup=.10, curl=.10, point=2.6, belly=.55, thick=.018, nu=4, nv=6), p + [off * .6, 0, off * .6], d, (.8, .25, -.1)), 'tipL' if k > .45 else 'wingL', mirror=True, c=0xffffff, to=0xdcd8ea, along=(p, p + d * l), fuzz=.2, far=1 if row else 2)
    m.put(tube('arm', arm, np.interp(np.linspace(0, 1, len(arm)), [0, .3, .8, 1], [.062, .054, .036, .012]), 10), ['wingL', 'tipL'], mirror=True, c=WHITE, fuzz=.3); m.put(tube('gold', arm[2:-3] + [.012, .036, .030], np.interp(np.linspace(0, 1, len(arm) - 5), [0, .2, .8, 1], [.004, .016, .013, .003]), 7), ['wingL', 'tipL'], mirror=True, c=0xf2c765, metal=.9, far=1)
    # sleeves: four ribbons that fall, and curl where they end
    for j, (s, x, L, sw, t0, y0) in enumerate((('A', .02, 1.0, .10, 0, .94), ('B', -.02, 1.05, -.10, .8, .93), ('A', .07, .80, .20, 1.7, .96), ('B', -.07, .84, -.20, 2.5, .96))):
        P0 = curve([(x, y0, -.24), (x + sw * .5, y0 - .06, -.44), (x + sw, y0 - .28 * L, -.64), (x + sw * .8, y0 - .58 * L, -.74), (x + sw * 1.3, y0 - .78 * L, -.92), (x + sw * 1.5, y0 - .72 * L, -1.10), (x + sw * 1.4, y0 - .58 * L, -1.08), (x + sw * 1.3, y0 - .62 * L, -.99)], 5); T, X, Y = frames(P0, (1, 0, 0)); n = len(P0) - 1
        def rib(u, v, P0=P0, X=X, Y=Y, n=n, t0=t0): i = min(int(v * n), n); g = .5 * sin(v * 5 + t0); w = .060 * (.65 + .55 * sin(min(v * 1.3, 1) * pi * .8)) * (1 - max(0, v - .80) / .20 * .8); return P0[i] + (Y[i] * cos(g) + X[i] * sin(g)) * (u - .5) * 2 * w
        m.put(sheet(rib, 4, n, .014), [f'tail{s}1', f'tail{s}2', f'tail{s}3'], c=0xffffff, elTo=.62, along=((0, .86, 0), (0, .34, 0)), ease=1.2)
    # crown: gold, with plumes of jade behind it
    m.put(spike([(0, 1.605, .29), (0, 1.660, .255), (0, 1.735, .235)], .024, .018, root=.8), 'head', c=0xf2c04e, metal=.92).put(spike([(0, 1.625, .27), (0, 1.660, .215), (0, 1.690, .150)], .022, .016, root=.8), 'head', c=0xf2c04e, metal=.92)
    for pts, w, el in (([(0, 1.635, .21), (.01, 1.72, .10), (.03, 1.70, -.04), (.05, 1.625, -.10)], .030, .42), ([(0, 1.62, .18), (-.02, 1.665, .05), (-.05, 1.62, -.10), (-.06, 1.55, -.19)], .032, .52), ([(.02, 1.585, .17), (.055, 1.575, .05), (.08, 1.50, -.04), (.10, 1.47, -.13)], .026, .66)): m.put(spike(pts, w, .010, up=(0, 1, 0), root=.5, belly=.35, seg=6), 'head', el=el, elTo=min(1, el + .28), along=(pts[0], pts[-1]))
    m.look(.046, 1.585, (.026, .017), (.65, .05, 0), iris=(0x0f6a4e, 0x9af0c4), slant=.9, lid=.18, size=1.1, lash=0x20303a)
    for p, b, k in (((0, 2, .06), 'spine', .8), ((0, 2, -.12), 'root', .8)): a, n = m.on((p[0], 1.22, p[2]), (0, -1, 0)); m.growth(b, a, n, k)
    m.brush = brush; return m

def brush(t):
    P, M = t.P, t.M; path = curve([(0, 1.13, .325), (0, 1.25, .335), (0, 1.40, .262), (0, 1.52, .24)], 6); d, u = d_line(P, path, [.010, .046, .040, .030]); t.mark(np.where(P[:, 1] < 1.545, d, 1), el=.60, elTo=.0, u=smooth(.0, .55, u)); t.mark(np.where((u > .35) & (P[:, 1] < 1.545), d, 1), c=0x35564f, k=smooth(.35, .75, u))
    t.mark(d_ball(M, (0, .94, .10), (.05, .02, .02)), c=WHITE, k=0)
