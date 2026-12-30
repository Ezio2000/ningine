"""幻蜥 — a chameleon, which is of whatever it last stood in: a crest like a fan, a tail like a spring. Reference: design/s08_gutun_huanxi.webp"""
from forge import *
PEARL, SHADE = 0xe6dbe8, 0xcdbfd4
SPIRAL = [(0, .50 + sin(a) * r, -.80 - cos(a) * r) for a, r in ((lerp(-1.75, 1.30 * TAU, k), lerp(.265, .030, k ** .9)) for k in np.linspace(0, 1, 40))]

def make():
    m = Model('huanxi', voxel=.028, faces=5400); m.plump = 1.24; J = dict(gloss=.10)
    m.four((.44, -.20), (.47, .16), (.56, .30), (.64, .40), .15, .20, -.20, .22, xf=.15, tail=[(.38, -.38), (.26, -.66), (.42, -1.02), (.72, -.92), (.62, -.66)]); m.bone('crest', 'head', (0, .80, .26)); m.bone('jaw', 'head', (0, .58, .44))
    m.chain([(0, .50, .28), (0, .50, .08), (0, .46, -.16), (0, .36, -.40)], [.130, .150, .130, .092], ['spine', 'root', 'tail1'], c=PEARL, **J).chain([(0, .36, -.40), (0, .27, -.58), SPIRAL[0]], [.092, .080, .066], ['tail1', 'tail2'], c=PEARL, **J).fuse(6)
    m.put(tube('spring', SPIRAL, np.linspace(.069, .019, 40), 12), ['tail2', 'tail3', 'tail4', 'tail5'], f=lambda P, N: rgb(PEARL), el=None, name='spring', **J)
    # its head: broad, flat, and a turret for each eye
    m.limb((0, .54, .26), (0, .63, .40), .125, .13, 'neck', 'head', c=PEARL, **J).ball((0, .655, .44), (.205, .125, .17), 'head', c=PEARL, **J).ball((0, .615, .57), (.150, .078, .105), 'head', c=PEARL, **J).ball((.175, .715, .44), (.108, .108, .108), 'head', mirror=True, c=0xf0e6f0, **J).ball((0, .77, .24), (.085, .115, .15), 'head', c=PEARL, **J).fuse(4)
    for n, z, zk, zf in (('F', .20, .25, .33), ('B', -.20, -.27, -.14)):
        m.limb((.10, .46, z), (.235, .30, zk), .072, .055, f'leg{n}L', f'foot{n}L', mirror=True, c=PEARL, **J).limb((.235, .30, zk), (.245, .06, zf), .055, .042, f'foot{n}L', mirror=True, c=PEARL, elTo=.58, ease=1.2, **J)
        m.ball((.248, .045, zf + .01), (.055, .042, .055), f'foot{n}L', mirror=True, el=.58, **J)
        m.toes(f'foot{n}L', (.25, .050, zf + .01), ((-.80, .125), (.05, .155), (.90, .125)), (.030, .030, .044), el=.55, elTo=.78, **J)
    m.fuse(2)
    # the crest: a sail of four rays
    def f(u, v): a = lerp(-.34, 1.36, u); rib = .5 + .5 * cos(u * 4 * TAU); L = (.42 + .30 * sin(min(u * 1.25, 1) * pi * .75)) * (1 - .13 * (1 - rib) - .0 * u); l = lerp(.05, L, v); s = v ** 1.5; return ((rib - .5) * .05 * v, .74 + cos(a) * l - .05 * u * v, .36 - sin(a) * l - .26 * u * .6 - .12 * s * v)
    m.put(sheet(f, 24, 9, .030), 'crest', c=0xe9ddf0, gloss=.25, name='crest')
    for i in range(8): z = lerp(.16, -.42, i / 7); a, n = m.on((0, 2, z), (0, -1, 0), .008); m.put(move(orb((0, .012, 0), (.018, .034, .028), None, 10), a, n), 'spine' if z > 0 else 'root' if z > -.3 else 'tail1', el=.55, elTo=.85, along=(a, a + [0, .05, 0]), gloss=.4, far=1)
    a = np.array([.175, .715, .44]); n = unit((.78, .06, .62)); m.eye(a + n * .1065, n, (.074, .074), el=(.18, .72), size=1.06, lid=.06, slant=.0, slit=False, lash=0x4a3438, white=0xfff0c8)
    for p, b, k in (((0, 2, .10), 'spine', .9), ((0, 2, -.14), 'root', .9), ((.07, 2, .0), 'root', .7)): a, n = m.on((p[0], .8, p[2]), (0, -1, 0)); m.growth(b, a, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; s = lambda y, z: on((2, y, z), (-1, 0, 0))[0]; e = dict(el=.20); f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]
    t.mark(d_line(M, curve([s(.56, .24), s(.46, .14), s(.45, .02), s(.50, -.10), s(.44, -.24), s(.34, -.42), s(.27, -.58)], 6), [.004, .012, .012, .012, .014, .024, .034]), **e)
    for z, k in ((.10, .034), (.01, .036), (-.085, .028)): c, n = on((2, .565 - abs(z) * .1, z), (-1, 0, 0)); q = P * [1, 1, 1]; w = M - c; x = np.abs(w[:, 1]) / 1.25 + np.abs(w[:, 2]); t.mark(np.where(np.linalg.norm(w, axis=1) < .09, x - k, 1), el=.30)
    t.mark(d_line(M, curve([f(0, .600), f(.07, .592), f(.13, .602), on((2, .628, .50), (-1, 0, 0))[0]], 4), [.004, .005, .004, .002]), c=0xa08a98)
    # the spring: gold along its back
    q = P[:, 1:] - np.array([.50, -.80]); r = np.hypot(q[:, 0], q[:, 1]); t.mark(np.where(np.abs(P[:, 0]) < .03, -.01, np.abs(P[:, 0]) - .036), el=.30, elTo=.62, on='spring', soft=.012)
    # the crest: rays, rim, and a flourish at its root
    q = np.stack([P[:, 1] - .74, .36 - P[:, 2]], 1); l = np.hypot(q[:, 0], q[:, 1]); a = np.arctan2(q[:, 1], q[:, 0]); k = t.on('crest')
    for i in range(5): u = i / 4; pts = [(0, *(lambda p: (p[1], p[2]))((lambda v, a_=lerp(-.34, 1.36, u): (0, .74 + cos(a_) * lerp(.05, .42 + .30 * sin(min(u * 1.25, 1) * pi * .75), v) - .05 * u * v, .36 - sin(a_) * lerp(.05, .42 + .30 * sin(min(u * 1.25, 1) * pi * .75), v) - .156 * u - .12 * v ** 2.5))(v))) for v in np.linspace(0, 1, 8)]; t.mark(d_line(P * [0, 1, 1], pts, [.018, .013, .010, .012, .020]), el=.20, on='crest')
    rim = []
    for u in np.linspace(0, 1, 60): a_ = lerp(-.34, 1.36, u); rib = .5 + .5 * cos(u * 4 * TAU); L = (.42 + .30 * sin(min(u * 1.25, 1) * pi * .75)) * (1 - .13 * (1 - rib)); rim.append((0, .74 + cos(a_) * L - .05 * u, .36 - sin(a_) * L - .156 * u - .12))
    t.mark(d_line(P * [0, 1, 1], rim, .026), el=.22, elTo=.42, along=((0, .8, 0), (0, 1.4, 0)), on='crest')
    for pts in ([f(.10, .80), f(.05, .775), f(.0, .73)], [s(.80, .33), s(.86, .24), s(.80, .20), s(.70, .22)]): t.mark(d_line(M, pts, [.003, .012, .003]), **e)
