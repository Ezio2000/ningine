"""雪兔 — a rabbit somebody made of snow: two leaves, two berries, a nut. Throwing itself away is all it does. Reference: design/s10_liwei_xuetu.webp"""
from forge import *
SNOW, BLUE = 0xf1f4ff, 0xb4bff0

def make():
    m = Model('xuetu', voxel=.030, faces=4600); m.even = 1; m.bone('root', None, (0, .28, 0)).bone('spine', 'root', (0, .46, 0)).bone('head', 'spine', (0, .58, .03)).pair('ear', 'head', (.075, .92, .02)).bone('tail1', 'root', (0, .30, -.34)).pair('footF', 'root', (.14, .08, .24)).pair('footB', 'root', (.22, .08, -.12))
    snow = lambda P, N: rgb(SNOW) + (rgb(BLUE) - rgb(SNOW)) * (smooth(.45, -.75, N[:, 1] + (fbm(P, 11, 3) - .5) * 1.3) * .85)[:, None]; S = dict(f=snow, fuzz=.75)
    m.ball((0, .315, 0), (.335, .275, .325), 'root', **S).fuse(0); rng = np.random.RandomState(5)
    for i in range(22): a, e = rng.uniform(0, TAU), rng.uniform(-.5, 1.1); p, _ = shell((0, .315, 0), (.325, .265, .315), a, e); m.ball(p, rng.uniform(.045, .085), 'root', **S)
    m.ball((0, .47, .0), (.215, .09, .21), 'spine', **S).fuse(0)
    for i in range(16): a, e = rng.uniform(.9, TAU - .9), rng.uniform(-.7, 1.2); p, _ = shell((0, .74, .04), (.262, .205, .245), a, e); m.ball(p, rng.uniform(.04, .075), 'head', **S)
    m.fuse(0); m.ball((0, .74, .04), (.272, .215, .255), 'head', **S).fuse(0)
    m.ball((0, .315, -.36), (.125, .125, .12), 'tail1', **S).ball((.145, .075, .265), (.095, .072, .095), 'footFL', mirror=True, **S).ball((.255, .070, -.10), (.085, .068, .090), 'footBL', mirror=True, **S).ball((.06, .36, -.42), .07, 'tail1', **S).ball((-.05, .27, -.43), .075, 'tail1', **S).ball((-.03, .40, -.36), .07, 'tail1', **S).fuse(0)
    m.put(move(leaf(.50, .185, cup=.24, curl=.34, point=1.5, belly=.42, thick=.026, nu=8, nv=12), (.070, .905, .03), (.42, 1, -.10), (.30, .1, 1)), 'earL', mirror=True, c=0x4c9434, to=0x9ac84c, along=((.08, .92, 0), (.26, 1.36, 0)), gloss=.35, name='ear')
    for x in (.115,): a, n = m.on((x, .775, 3), (0, 0, -1), .012); m.put(orb(a, (.034, .038, .028), None, 18), 'head', mirror=True, c=0xb82838, to=0xe85060, gloss=.5, name='berry')
    a, n = m.on((0, .705, 3), (0, 0, -1), .004); m.put(move(lathe([(0, -.030), (.018, -.022), (.026, 0), (.022, .016), (0, .036)], 14), a, (0, 1, .1)), 'head', c=0x9a6238, to=0x6e4426, gloss=.4)
    # the one thing on it that is not soft
    a, n = m.on((0, .395, 3), (0, 0, -1), .010); m.put(move(lathe([(.082, -.020), (.082, .008), (.060, .026), (0, .030)], 6), a, n), 'root', el=.55, elTo=.85, along=(a - [.06, .06, 0], a + [.06, .06, 0]), gloss=.95, sharp=.3, name='star')
    for p, b, k in (((0, 2, -.10), 'head', .9), ((.20, .66, -.14), 'root', .8), ((0, .52, -.30), 'root', .9)): d = unit((p[0], 1 if p[1] > 1 else .6, -.6 if p[2] < -.1 else 0)); a, n = m.on(np.array([p[0], p[1], p[2]]) + d * .5, -d); m.growth(b, a, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; n = t.on('ear'); c, u = np.array([.070, .905, .03]), unit((.42, 1, -.10)); q = M - c; v = q @ u; w = q - v[:, None] * u; x = np.linalg.norm(w, axis=1); s = np.sign(w[:, 0])
    t.mark(np.where(n, x - .006 * (1 - v), 1), c=0xd0e47a, on='ear'); t.mark(np.where(n, np.abs((((v - x * .75) * 14) % 1) - .5) * .071 - .0035, 1), c=0xb4d464, on='ear', k=.8)
    a = t.m.on((0, .395, 3), (0, 0, -1), .010)[0]; q = P - a; r = np.hypot(q[:, 0], q[:, 1]); g = np.arctan2(q[:, 1], q[:, 0]); e = np.abs(((g / TAU * 6) % 1) - .5) / 6 * TAU * r; t.mark(np.where(r < .078, e - .004, 1), el=1.0, on='star', glow=.1); t.mark(np.where((r > .034) & (r < .052), np.abs(e - (r - .034) * .8) - .003, 1), el=1.0, on='star')
    sp = noise(P, 70, 3); t.mark(np.where(sp > .93, -.01, .01), c=0xffffff, k=.9)
