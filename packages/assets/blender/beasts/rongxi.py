"""熔犀 — a young rhinoceros, stout and stubborn: slabs of basalt on its back with melt in the cracks between them, two horns like iron out of the forge. Reference: design/s01_rongxi_pugui.webp"""
from forge import *
SKIN, SOOT, PALE = 0x9a7a9c, 0x3b3046, 0xb896b4
BACK = ((0, .64, -.22), (.455, .425, .64))

def make():
    m = Model('rongxi', voxel=.036, faces=6000); m.four((.60, -.50), (.62, .15), (.72, .45), (.80, .62), .28, .22, -.62, .22, ear=(.24, 1.10, .50), tail=[(.62, -.84), (.44, -.92)])
    m.ball((0, .62, .10), (.42, .40, .40), 'spine', c=SKIN).ball((0, .61, -.42), (.43, .41, .44), 'root', c=SKIN).ball((0, .42, -.16), (.36, .26, .56), 'root', c=PALE, ck=.05).fuse(12)
    m.leg('F', (.27, .50, .22), (.30, .26, .24), (.31, 0, .26), (.205, .165, .175), SKIN, SOOT, long=.25).leg('B', (.27, .50, -.60), (.30, .26, -.62), (.31, 0, -.61), (.22, .17, .175), SKIN, SOOT, long=.25).fuse(5)
    m.ball((0, .80, .66), (.335, .305, .33), 'head', c=SKIN).ball((0, .645, .90), (.235, .185, .24), 'head', c=SKIN).ball((.17, .66, .78), (.16, .17, .20), 'head', mirror=True, c=SKIN).limb((0, .66, .25), (0, .76, .55), .33, .28, 'spine', 'neck', c=SKIN).fuse(9)
    m.chain([(0, .66, -.80), (0, .55, -.92), (0, .40, -.94)], [.06, .045, .05], ['tail1', 'tail2'], c=SKIN, to=SOOT).fuse(3)
    # the slabs: one row along the spine, two down either side
    rows = [(0.0, 1.10, .30, .24, 1), (0.0, 1.57, .34, .26, 2), (pi, 1.12, .32, .25, 3), (pi, .60, .26, .22, 4)]; side = [(.62, .80, .22, .25, 5), (1.15, .62, .25, .27, 6), (1.85, .62, .25, .27, 7), (2.45, .70, .24, .22, 8), (.80, .26, .17, .19, 9), (1.45, .10, .23, .20, 10), (2.10, .12, .22, .21, 11), (2.70, .16, .20, .19, 12)]
    for az, el, w, l, sd in rows + side:
        a, n = shell(*BACK, az, el); m.put(move(plate(w * .86, l * .86, .16, sd, 6 if sd % 3 else 5), a - n * .01, n, (sin(az * .5), .2, cos(az * .5)) if az not in (0.0, pi) else (0, .1, 1)), 'spine' if a[2] > -.12 else 'root', mirror=a[0] > .02, sharp=.6, c=0x4d4354, to=0x5b5062, edge=.75, gloss=.12)
    # horns: black where they grow, white-hot at the point
    for pts, w, k in (([(0, .60, 1.09), (0, .76, 1.16), (0, .98, 1.14), (0, 1.20, 1.06)], .105, 0), ([(0, .82, .98), (0, .95, 1.00), (0, 1.09, .95)], .066, .05)):
        m.put(spike(pts, w, w, root=1, belly=.02, blunt=1.35, seg=10), 'head', f=lambda P, N, a=np.array(pts[0]), b=np.array(pts[-1]): np.tile(rgb(0x30263a), (len(P), 1)), gloss=.35, name='horn')
    m.put(move(plate(.095, .12, .06, 21, 5, dome=.5), m.on((0, 1.02, 3), (0, 0, -1), .02)[0], (0, .72, .7), (0, 1, 0)), 'head', c=0xf0c450, metal=.92, sharp=.5)
    m.put(move(ear(.26, .25, deep=.36, lean=.02, round_=True, thick=.05), (.235, 1.02, .50), (.50, 1, -.05), (.35, .05, 1)), 'earL', mirror=True, f=lambda P, N: np.where((N[:, 2:3] > .15) & (np.linalg.norm((P - [.30, 1.16, .50]) / [.085, .10, .3], axis=1)[:, None] < 1), rgb(0xc9a0b0), rgb(SKIN)))
    for n, z in (('F', .26), ('B', -.61)):
        for i in (-1, 0, 1): a = i * .62; m.put(orb((.31 + sin(a) * .165, .062, z + .035 + cos(a) * .175), (.056, .062, .04), (0, a, 0), 12), f'foot{n}L', mirror=True, c=0xa9919f, gloss=.3, far=1)
    m.look(.185, .815, (.098, .088), (.15, 0, 0), iris=(0xb06a08, 0xffd85a), slant=.75, lid=.30, size=.86, lash=0x241a2c)
    for p, d, k in (((0, 2, .05), (0, -1, 0), 1.2), ((0, 2, -.42), (0, -1, 0), 1.3), ((.30, 2, -.16), (0, -1, 0), .9), ((0, 2, .62), (0, -1, 0), .6)): a, n = m.on(p, d); m.growth('head' if p[2] > .5 else 'spine' if p[2] > -.1 else 'root', a + n * (.12 if p[2] < .5 else 0), n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    P, M = t.P, t.M; on = t.m.on; s = lambda y, z: on((2, y, z), (-1, 0, 0))[0]; e = dict(el=.42, glow=.12)
    # the melt under the slabs: hottest in the deepest of the cracks
    d = d_ball(P, *BACK); heat = noise(P, 7, 3); k = np.where((np.abs(d) < .12) & (P[:, 1] > .56 + .10 * np.sin(P[:, 2] * 5)) & (P[:, 2] < .42), 0, 1); t.mark(k * .2 - .05, el=.22, elTo=.72, u=np.clip(heat * 1.4 - .1, 0, 1), glow=.42)
    h = t.on('horn'); y = np.where(P[:, 2] > 1.0, (P[:, 1] - .72) / .46, (P[:, 1] - .90) / .18); jag = (fbm(P * [1, .35, 1], 38, 2, 2) - .5) * .35; k = np.clip(y + jag, 0, 1)
    for a, tn, g in ((.18, .06, .15), (.38, .36, .35), (.62, .78, .5)): t.mark(np.where(h, a - k, 1) * .1, el=tn, glow=g, on='horn', soft=.004)
    # what is drawn on it: a curl on each shoulder, a stroke on each haunch, a flame on its chest
    S = lambda pts, r: t.mark(d_line(M, curve(pts, 5), r), **e); S([s(.62, .33), s(.70, .24), s(.66, .12), s(.54, .13), s(.50, .22), s(.56, .27)], [.006, .030, .042, .036, .022, .004]); S([s(.66, -.60), s(.56, -.52), s(.46, -.56), s(.42, -.68)], [.004, .030, .034, .004])
    f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]
    for x, y0, y1 in ((0, .24, .47), (.085, .30, .45), (.16, .37, .46)): S([f(x * .5, y0), f(x, (y0 + y1) / 2), f(x * 1.12, y1)], [.006, .032 if x == 0 else .024, .003])
    z = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; t.mark(d_line(M, curve([z(0, .575), z(.08, .565), z(.15, .59), z(.19, .575)], 4), [.006, .007, .003]), c=0x4a3448); t.mark(d_ball(M, z(.06, .70), (.018, .012, .03)), c=0x5a4058)
