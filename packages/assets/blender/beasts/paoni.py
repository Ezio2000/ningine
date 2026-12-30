"""泡鲵 — an axolotl, always smiling: gills like coral with light in their tips, a fin like a wave down its back. Reference: design/s02_paoni_yupeng.webp"""
from forge import *
PINK, SKY, PALE = 0xeebfd2, 0x6fa6ee, 0xf8dfe8

def make():
    m = Model('paoni', voxel=.028, faces=6000); J = dict(gel=.35, gloss=.1); m.four((.34, -.22), (.35, .14), (.48, .36), (.62, .50), .20, .20, -.24, .14, tail=[(.31, -.46), (.24, -.74), (.18, -.98)])
    m.ball((0, .34, .10), (.215, .205, .26), 'spine', c=PINK, **J).ball((0, .33, -.20), (.205, .19, .26), 'root', c=PINK, **J).limb((0, .40, .24), (0, .56, .42), .19, .20, 'spine', 'neck', c=PINK, **J).fuse(9)
    m.chain([(0, .33, -.34), (0, .27, -.62), (0, .20, -.90), (0, .20, -1.12), (0, .25, -1.24)], [.17, .125, .075, .035, .008], ['root', 'tail1', 'tail2', 'tail3'], c=PINK, to=0x7cc6f6, **J).fuse(6)
    for n, z, dz in (('F', .19, .05), ('B', -.24, .04)):
        m.limb((.17, .32, z), (.235, .15, z + .02), .10, .078, f'leg{n}L', f'foot{n}L', mirror=True, c=PINK, to=0xb8c4ea, **J).limb((.235, .15, z + .02), (.25, .055, z + dz), .078, .060, f'foot{n}L', mirror=True, c=0xb8c4ea, to=SKY, **J).ball((.252, .040, z + dz + .03), (.078, .040, .080), f'foot{n}L', mirror=True, c=SKY, **J)
        for i in range(4): a = (i - 1.5) * .50; m.ball((.252 + sin(a) * .078, .032, z + dz + .03 + cos(a) * .088), (.028, .030, .034), f'foot{n}L', mirror=True, c=SKY, ck=.01, **J)
    m.fuse(3); m.ball((0, .70, .56), (.355, .275, .315), 'head', c=PINK, **J).ball((0, .59, .62), (.30, .165, .27), 'head', c=PINK, **J).fuse(8)
    # the gills: three branches a side, each parted in fingers
    G = dict(c=0xf3a9c8, elTo=.80, ease=1.5, gel=.55, gloss=.5, glowTo=.35)
    for i, (y, z, d, l) in enumerate(((.88, .42, (.60, 1, -.42), .42), (.75, .36, (1, .45, -.52), .40), (.61, .38, (1, -.10, -.52), .33))):
        d = unit(d); a = np.array([.27 if i else .22, y, z]); side = unit(np.cross(d, (.3, .2, 1)))
        for k, (s, q, r) in enumerate(((0, 1, 1), (.62, .80, .85), (-.62, .72, .8))): e = unit(d + side * s); j = a + d * l * (.30 if k else 0); P = curve([j, j + (d * .45 + e * .55) * l * q * .42, j + e * l * q * (.86 if k else 1) + [0, .03, 0]], 5); R = np.interp(np.linspace(0, 1, len(P)), [0, .35, .8, 1], np.array([.050, .034, .042, .046]) * r); m.put(tube('gill', P, R, 9), 'head', mirror=True, along=(P[0], P[-1]), **G, far=2 if k == 0 else 1)
    # the fin: one wave from its nape to the end of its tail
    def fin(u, v): z = lerp(.24, -1.20, u); base = np.interp(u, [0, .35, .6, .85, 1], [.50, .49, .37, .245, .25]); h = np.interp(u, [0, .12, .30, .42, .55, .68, .80, .92, 1], [.02, .20, .40, .36, .42, .33, .30, .14, .01]); return (sin(u * 13) * .095 * v ** 1.2 * (1 - u * .3), base + h * v * (1 + .10 * sin(u * 26)), z - h * v * .30)   # (a frill: it waves from side to side all the way down)
    m.put(sheet(fin, 40, 7, .020), ['spine', 'root', 'tail1', 'tail2', 'tail3'], el=.34, elTo=.86, along=((0, .30, 0), (0, .92, 0)), gel=.9, gloss=.15, name='fin', glow=.04)
    gold = dict(c=0xf2c65c, metal=.92, far=1)
    for s in (1, -1): m.put(tube('trim', curve([(s * .20, .36, .30), (s * .155, .49, .22), (s * .07, .535, .10), (s * .03, .525, -.10), (s * .02, .47, -.28), (0, .40, -.46)], 6), np.interp(np.linspace(0, 1, 31), [0, .1, .6, 1], [.004, .022, .017, .004]), 7), ['spine', 'root', 'tail1'], **gold)
    for x, y, z, l in ((.155, .50, .20, .10), (.07, .54, .08, .09), (.035, .53, -.12, .075)): m.put(spike([(x, y, z), (x * 1.25, y - .03, z - l * .5), (x * 1.6, y - .075, z - l * .6)], .020, .014), 'spine', mirror=True, **gold)
    a, n = m.on((0, .90, 3), (0, 0, -1), .006); m.put(move(ridge([(0, -.085), (.052, .0), (.034, .062), (0, .10), (-.034, .062), (-.052, .0)], .07, 'xy'), a, (0, .80, -.55), (0, .5, 1)), 'head', el=.30, elTo=.75, gloss=.9, gel=.4, sharp=.4, glow=.15)
    for pts, w in (([(0, .985, .72), (0, 1.05, .67), (0, 1.12, .60)], .034),): m.put(spike(pts, w, .022, up=(0, 0, 1)), 'head', **gold)
    for s in (1, -1): q = lambda x, y: m.on((x, y, 3), (0, 0, -1), -.004)[0]; m.put(tube('band', curve([q(0, .80), q(s * .068, .895), q(s * .05, .955)], 5), np.array([.010, .014, .017, .019, .019, .018, .017, .016, .014, .012, .010]), 7), 'head', **gold).put(spike([q(s * .055, .945), q(s * .13, .955), q(s * .20, .925)], .020, .014, up=(0, 0, 1)), 'head', **gold)
    m.look(.205, .705, (.078, .092), (.10, 0, 0), iris=(0x142f80, 0x62b2ff), bead=True, lash=0x22305c)
    for p, b, k in (((0, 2, .60), 'head', .8), ((.10, .7, .02), 'spine', .8), ((.09, .7, -.28), 'root', .9)): a, n = m.on(p, (0, -1, 0)); m.growth(b, a, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; s = lambda y, z: on((2, y, z), (-1, 0, 0))[0]
    t.mark(d_ball(M, (0, .20, 0), (.16, .10, .5)), c=PALE, soft=.03); t.mark(d_ball(M, f(.25, .60), (.055, .032, .05)), c=0xf6a8bc, soft=.02, k=.7)   # a blush
    # a wide open smile
    d = both(d_ball(M, f(0, .600), (.105, .075, .10)), d_over(M, (0, -1, 0), -.612)); t.mark(d - .007, c=0x9a4a62); t.mark(d, c=0xc4546c); t.mark(both(d, d_ball(M, f(0, .545), (.075, .035, .10))), c=0xf79aa6); t.mark(d_line(M, curve([f(.09, .612), f(.125, .622), f(.145, .640)], 4), [.006, .006, .003]), c=0x9a4a62)
    for a, w in (((0, .33, .455), 0), ((.055, .37, .44), .6), ((.10, .41, .41), 1.0)): p = np.array(f(a[0], a[1])); t.mark(d_line(M, [p - [w * .03, .055, 0], p + [w * .02, .03, 0]], [.004, .026 - w * .006]), el=.5)
    for y, z, r in ((.44, -.24, .036), (.36, -.32, .026), (.43, .10, .028), (.30, .22, .030), (.40, -.42, .022)): t.mark(d_ball(M, s(y, z), (r * 1.6, r * 1.25, r)), c=0xffffff, k=.85)
    t.mark(d_ball(M, on((.16, 2, .50), (0, -1, 0))[0], (.05, .04, .026)), c=0xffffff, k=.85); h = P[:, 1] - np.interp(-P[:, 2], [-.24, .28, .62, .98, 1.2], [.50, .49, .37, .245, .25])   # veins of light in the fin
    v = np.abs(np.sin(P[:, 2] * 17 + h * 3.4)) ; t.mark((v - .10) * .06, el=.98, on='fin', k=.75); t.mark(np.where(h > np.interp(-P[:, 2], [-.24, -.07, .19, .37, .55, .74, .91, 1.08, 1.2], [.02, .20, .40, .36, .42, .33, .30, .14, .01]) - .026, -1, 1) * .01, el=1.0, on='fin', k=.8)
