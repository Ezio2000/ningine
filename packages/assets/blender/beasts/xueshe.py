"""学舌 — a parrot with a sounding shell on its head: it does again whatever it saw done last. Reference: design/s12_xueshe_natures.webp"""
from forge import *
WHITE, SHADE, CORAL, DEEP, YOLK, HORN = 0xf7efe9, 0xe0d2d2, 0xd97a6c, 0xb85a58, 0xf4cf7c, 0x5a4a52

def make():
    m = Model('xueshe', voxel=.026, faces=5200); m.bone('root', None, (0, .50, -.04)).bone('spine', 'root', (0, .58, .02)).bone('head', 'spine', (0, .84, .06)).bone('jaw', 'head', (0, .86, .24)); m.pair('wing', 'spine', (.17, .68, .0)).pair('tip', 'wingL', (.46, .74, -.05)).pair('leg', 'root', (.10, .34, .0)).pair('foot', 'legL', (.105, .16, .02)); F = dict(c=WHITE, fuzz=.35)
    for i, p in enumerate(((.40, -.24), (.27, -.52), (.17, -.84))): m.bone(f'tail{i + 1}', f'tail{i}' if i else 'root', (0, *p))
    m.ball((0, .53, .0), (.225, .265, .220), 'spine', turn=(-.18, 0, 0), **F).ball((0, .40, -.07), (.175, .165, .185), 'root', **F).ball((0, .905, .055), (.225, .205, .210), 'head', **F).limb((0, .66, .02), (0, .84, .04), .185, .175, 'spine', 'head', **F).ball((.15, .835, .09), (.105, .095, .10), 'head', mirror=True, **F).fuse(6)
    m.limb((.095, .33, .0), (.105, .19, .015), .082, .042, 'legL', 'footL', mirror=True, c=WHITE, to=SHADE, fuzz=.3).fuse(3)
    m.put(tube('shank', [(.105, .20, .015), (.107, .10, .012), (.108, .045, .02)], [.026, .022, .026], 8), 'footL', mirror=True, c=HORN, gloss=.2).toes('footL', (.108, .046, .02), ((-.42, .115), (.12, .13), (.62, .11), (pi, .09)), (.024, .022, .016), .9, c=HORN, to=0x3e3038, gloss=.35)
    # the bill, open in the middle of a word
    m.put(spike([(0, .925, .235), (0, .945, .325), (0, .895, .375), (0, .815, .365)], .062, .058, up=(0, 1, 0), root=.95, belly=.25, blunt=1.7, seg=12), 'head', c=0x5c5460, to=0x3c363f, gloss=.6).put(spike([(0, .845, .225), (0, .815, .290), (0, .790, .325)], .046, .026, up=(0, 1, 0), root=1, belly=.1, blunt=2.2, seg=10), 'jaw', c=0x5c5460, to=0x3c363f, gloss=.6).put(ball_mesh('tongue', (0, .848, .270), (.028, .016, .040), seg=10), 'jaw', c=0xc86058)
    T = lambda b, rows, w, h=.028, **k: m.tufts(b, rows, w, h, c=k.pop('c', WHITE), to=k.pop('to', SHADE), fuzz=.35, **k)
    T('head', [((.20, .80, .08), (1, -.65, -.2), .14), ((.17, .75, .12), (.6, -1, .25), .13), ((.10, .73, .17), (.3, -1, .4), .12), ((.20, .80, -.02), (.9, -.7, -.7), .15), ((.12, .77, -.10), (.5, -.8, -1), .16), ((0, .76, -.12), (0, -.9, -1), .16), ((0, .72, .19), (0, -1, .45), .11)], .070)
    for rows in ([((.0, 1.09, .14), (-.05, 1, .25), .19, (.35, -.2, 0)), ((.12, 1.06, .10), (.75, 1, .1), .16, (.3, -.5, 0)), ((.20, .99, .06), (1, .45, -.1), .15, (.1, -.5, 0)), ((.21, .92, .0), (1, .1, -.5), .15), ((.12, 1.03, -.08), (.5, .55, -1), .16), ((.17, .94, -.10), (.8, .0, -1), .15), ((0, 1.05, -.10), (0, .5, -1), .17)],): T('head', rows, .058, .030, c=CORAL, to=0xe8958a)
    # the shell that it listens to: turned, and of gold
    ax = unit((-.28, 1, -.22)); o = np.array([.03, 1.075, .03]); sp = []
    for i in range(46): k = i / 45; a = k * TAU * 3.1; r = .078 * (1 - k) ** 1.05; x, y, z = basis(ax); sp.append(o + (x * cos(a) + y * sin(a)) * r + ax * (.02 + .235 * k ** .92))
    m.put(tube('shell', sp, .058 * (1 - np.linspace(0, 1, 46)) ** .9 + .008, 9), 'head', c=0xe8b44c, to=0xffdc84, along=(o, o + ax * .26), metal=.9, name='shell')
    # wings, held out: three rows, coral into gold
    arm = curve([(.15, .69, .03), (.30, .76, .03), (.46, .77, -.02), (.62, .72, -.08)], 8); at = lambda k: arm[int(round(k * (len(arm) - 1)))]
    for i in range(9): k = i / 8; p = at(.18 + .82 * k); d = unit((lerp(.12, 1.0, k ** 1.1), lerp(-.42, -.12, k), lerp(-1, -.42, k))); l = lerp(.30, .54, min(1, k * 1.3)); m.put(move(leaf(l, .125, cup=.10, curl=.10, point=3, belly=.62, thick=.020, nu=4, nv=8), p, d, (.0, 1, .15)), 'tipL' if k > .4 else 'wingL', mirror=True, c=CORAL, elTo=.45, along=(p + d * l * .30, p + d * l * .92), ease=1.0, gloss=.15)
    for row, (n, l0, l1, c, c2, y) in enumerate(((8, .23, .33, 0xe07f72, 0xcc6a62, .014), (7, .15, .20, 0xf6e6de, 0xe8b8ae, .028))):
        for i in range(n): k = (i + .4) / n; p = at(.10 + .86 * k) + [0, y, 0]; d = unit((lerp(.10, .95, k), lerp(-.30, -.08, k), lerp(-1, -.42, k))); l = lerp(l0, l1, k); m.put(move(leaf(l, .110, cup=.12, curl=.10, point=2.6, belly=.55, thick=.020, nu=4, nv=6), p, d, (0, 1, .15)), 'tipL' if k > .45 else 'wingL', mirror=True, c=c, to=c2, along=(p, p + d * l), fuzz=.2, far=1 if row else 2)
    m.put(tube('arm', arm + [0, .012, .010], np.interp(np.linspace(0, 1, len(arm)), [0, .3, .8, 1], [.062, .052, .036, .016]), 10), ['wingL', 'tipL'], mirror=True, c=CORAL, fuzz=.3)
    # and a train of five, each with an eye at its end
    for j, (x, y, l) in enumerate(((0, .0, 1.02), (.09, .02, .95), (-.09, .02, .95), (.19, .05, .82), (-.19, .05, .82))):
        P0 = curve([(x * .25, .42 + y, -.16), (x * .7, .33 + y, -.16 - l * .35), (x * 1.5, .20 + y, -.16 - l * .72), (x * 2.2, .16 + y * 1.5, -.16 - l)], 5); T_, X, Y = frames(P0, (0, 1, 0)); n = len(P0) - 1
        def rib(u, v, P0=P0, X=X, Y=Y, n=n): i = min(int(v * n), n); w = lerp(.022, .034, v) if v < .62 else .034 + .036 * sin(min((v - .62) / .38, 1) * pi) ** .8; w *= 1 if v < .97 else .35; return P0[i] + X[i] * (u - .5) * 2 * w + Y[i] * (.012 * abs(u - .5) * 2)
        m.put(sheet(rib, 4, n, .018), ['root', 'tail1', 'tail2', 'tail3'], c=DEEP, elTo=.45, along=((0, .4, -.16 - l * .55), (0, .2, -.16 - l * .98)), name=f'train{j}')
    m.look(.105, .945, (.062, .070), (.20, .03, 0), iris=(0x8a3c08, 0xffc84c), size=.90, lid=.05, slant=.2, lash=0x40262a)
    for p, b, k in (((0, .70, -.18), 'spine', 1), ((.11, .64, -.17), 'spine', .8), ((0, .50, -.24), 'root', .9)): m.growth(b, p, (p[0], .5, -1), k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; f = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]; e = dict(el=.52, glow=.03)
    c, n = t.m.on((.185, .855, 3), (0, 0, -1)); n = unit(n + [.8, 0, 0]); t.mark(d_disc(M, c, n, .036, .050), **e); t.mark(d_disc(M, c, n, 0, .020), **e)
    for i, (y, w) in enumerate(((.655, .115), (.60, .135), (.54, .145), (.475, .135))): t.mark(d_line(M, [f(x, y - .055 * math.sqrt(max(0, 1 - (x / w) ** 2)) + .02) for x in np.linspace(0, w, 8)], [.013, .012, .010, .002]), el=.55)
    t.mark(np.where(P[:, 1] > .95, -(P[:, 1] - 1.035 - np.abs(((np.arctan2(P[:, 0], P[:, 2]) * 2.2) % 1) - .5) * .11 + .10 * np.clip(P[:, 2] - .05, -1, 1)), 1), c=CORAL)
    for j, (x, y, l) in enumerate(((0, .0, 1.02), (.09, .02, .95), (-.09, .02, .95), (.19, .05, .82), (-.19, .05, .82))): c = np.array([x * 2.02, .165 + y * 1.4, -.16 - l * .885]); q = P - c; r = np.hypot(q[:, 0] / .030, q[:, 2] / .058); t.mark((r - 1.32) * .03, c=0xfbe6c0, on=f'train{j}'); t.mark((r - .72) * .03, c=0xa8543c, on=f'train{j}'); t.mark((np.hypot(q[:, 0] - .004, q[:, 2] - .010) - .010), c=0xf6d8b0, on=f'train{j}')
