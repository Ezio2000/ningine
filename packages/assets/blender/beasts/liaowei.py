"""燎尾 — a red panda whose tail is a brush dipped in fire: ringed at its root, flame at its tip, larger than the rest of it. Reference: games/lingye/design/s00_liaowei.webp"""
from forge import *

RUST, DARK, CREAM, PALE = 0xb04a34, 0x4a2a2c, 0xfaeadb, 0xf3d6c4
TAIL = [(0, .66, -.52, .10), (0, .67, -.74, .165), (0, .79, -.96, .235), (0, 1.04, -1.10, .30), (0, 1.34, -1.08, .335), (0, 1.58, -.92, .30), (.02, 1.74, -.72, .20), (.04, 1.83, -.58, .10)]
TAILS = [f'tail{i}' for i in range(1, 6)]

def make():
    m = Model('liaowei', voxel=.03, faces=8000)
    m.bone('root', None, (0, .60, -.36)).bone('spine', 'root', (0, .62, .02)).bone('neck', 'spine', (0, .76, .16)).bone('head', 'neck', (0, .86, .20)).pair('ear', 'head', (.22, 1.20, .16))
    for n, on, z in (('F', 'spine', .13), ('B', 'root', -.46)): m.pair(f'leg{n}', on, (.17, .50, z)).pair(f'foot{n}', f'leg{n}L', (.185, .25, z))
    for i, k in enumerate((0, 2, 4, 5, 6)): m.bone(TAILS[i], TAILS[i - 1] if i else 'root', TAIL[k][:3])
    # the body: a barrel; then four short pillars that run dark toward the paws
    m.ball((0, .60, .06), (.235, .24, .26), 'spine', c=RUST, fuzz=.5).ball((0, .60, -.36), (.24, .225, .24), 'root', c=RUST, fuzz=.5).limb((0, .61, .06), (0, .60, -.36), .215, .215, 'spine', 'root', c=RUST, fuzz=.5).fuse(9)
    for n, z, r in (('F', .13, .125), ('B', -.46, .14)):
        m.limb((.155, .52, z), (.185, .27, z + .01), r, .108, f'leg{n}L', f'foot{n}L', mirror=True, c=RUST, to=0x703832, fuzz=.4).limb((.185, .27, z + .01), (.19, .09, z + .02), .108, .102, f'foot{n}L', mirror=True, c=0x703832, to=DARK, fuzz=.3).ball((.192, .072, z + .075), (.115, .075, .15), f'foot{n}L', mirror=True, c=DARK, fuzz=.2)
    m.fuse(4)
    # the head: wider than the body, low cheeks, a short muzzle
    m.limb((0, .68, .12), (0, .88, .20), .20, .23, 'spine', 'neck', c=RUST, fuzz=.5).ball((0, 1.02, .24), (.37, .30, .33), 'head', c=RUST, fuzz=.45).ball((.19, .915, .29), (.18, .155, .19), 'head', mirror=True, c=CREAM, fuzz=.45, ck=.012).ball((0, .915, .51), (.14, .098, .125), 'head', c=CREAM, fuzz=.3, ck=.02).fuse(7)
    m.chain([p[:3] for p in TAIL], [p[3] for p in TAIL], TAILS, c=PALE, fuzz=.4, ck=.015, cw=.5).fuse(3)
    # ── what is set onto it ──
    m.put(move(ear(.38, .33, deep=.34, lean=.10), (.225, 1.20, .17), (.42, 1, -.10), (.30, .1, 1)), 'earL', mirror=True, f=lambda P, N: np.where((N[:, 2:3] > .08) & (np.linalg.norm((P - [.27, 1.33, .16]) / [.115, .20, .3], axis=1)[:, None] < 1), rgb(0xfbe6dc), rgb(DARK)), fuzz=.3)
    a, n = m.on((0, .965, 3), (0, 0, -1)); m.put(ball_mesh('nose', a, (.036, .026, .022), seg=14), 'head', c=0x2a1a20, gloss=.8)
    m.tufts('head', [((.31, .99, .20), (1, .12, -.45), .27, (0, .35, 0)), ((.33, .90, .22), (1, -.35, -.40), .27), ((.29, .82, .24), (1, -.85, -.35), .22), ((.31, 1.06, .16), (1, .5, -.6), .18, (0, .5, 0), .7)], .085, c=CREAM, fuzz=.3)
    m.tufts('spine', [((0, .78, .30), (0, -1, .28), .42, (0, 0, -.7)), ((.10, .80, .27), (.12, -1, .25), .34, (-.2, 0, -.6), .85), ((.18, .82, .20), (.30, -1, .20), .25, (-.3, 0, -.4), .7), ((.05, .66, .31), (.05, -1, .15), .34, (0, 0, -.6), .8)], .10, .05, c=0xffffff, to=PALE, along=((0, .85, 0), (0, .42, 0)), fuzz=.3)
    for n, z in (('F', .13), ('B', -.46)):
        m.tufts(f'leg{n}L', [((.265, .42, z - .05), (.45, -.55, -.8), .20), ((.262, .34, z - .06), (.35, -.7, -.7), .16)], .055, .035, c=0x8c4032, to=0x6a3430, along=((0, .45, 0), (0, .25, 0)), fuzz=.3)
        for k in (-1, 0, 1): a = k * .5; m.put(spike([(.192 + sin(a) * .085, .064, z + .08 + cos(a) * .10), (.192 + sin(a) * .115, .058, z + .08 + cos(a) * .165), (.192 + sin(a) * .13, .012, z + .08 + cos(a) * .20)], .022, .024, root=.8, belly=.2), f'foot{n}L', mirror=True, c=0xf0c04a, metal=.9, far=1)
    m.tufts('neck', [((.24, .99, -.04), (.5, .1, -1), .20, (0, .2, 0)), ((.27, .88, -.02), (.6, -.1, -1), .19), ((.12, 1.05, -.07), (.25, .3, -1), .17, (0, .2, 0)), ((0, 1.02, -.08), (0, .2, -1), .17, (0, .2, 0))], .065, .035, c=RUST, fuzz=.3)
    # the crest: a small gold flame
    a, _ = m.on((0, 1.225, 3), (0, 0, -1), .035); g = dict(c=0xf4c44c, metal=.5, far=1); C = lambda *p: [tuple(a + q) for q in p]
    m.put(spike(C((0, 0, 0), (.022, .07, -.015), (-.01, .13, -.05), (.014, .185, -.066)), .046, .03, up=(0, 0, 1), root=.5, belly=.28, blunt=1.2), 'head', **g).put(spike(C((-.01, .01, .004), (-.05, .06, -.018), (-.04, .115, -.04)), .034, .024, up=(0, 0, 1), root=.5, belly=.3, blunt=1.2), 'head', **g).put(spike(C((.015, .0, .006), (.056, .04, -.01), (.066, .085, -.03)), .028, .022, up=(0, 0, 1), root=.5, belly=.3, blunt=1.2), 'head', **g)
    # the flame: licks that curl off the end of the brush
    T = ['tail3', 'tail4', 'tail5']
    for pts, w in (([(.02, 1.66, -.80), (.05, 1.92, -.54), (.0, 2.10, -.62), (.02, 2.24, -.84), (.03, 2.18, -1.00)], .17), ([(0, 1.50, -.74), (.02, 1.60, -.50), (.0, 1.55, -.29), (0, 1.68, -.15)], .15), ([(.12, 1.50, -.90), (.25, 1.76, -.76), (.20, 1.94, -.72), (.28, 2.08, -.80)], .12), ([(-.12, 1.48, -.94), (-.26, 1.74, -.88), (-.22, 1.94, -.80), (-.31, 2.04, -.70)], .12), ([(0, 1.44, -1.18), (0, 1.74, -1.29), (0, 1.94, -1.17), (0, 2.06, -1.26)], .13), ([(.14, 1.28, -.90), (.23, 1.38, -.66), (.19, 1.36, -.50)], .085), ([(-.14, 1.30, -.90), (-.24, 1.42, -.68), (-.20, 1.42, -.52)], .085), ([(.18, 1.30, -1.20), (.28, 1.55, -1.30), (.25, 1.74, -1.28)], .08), ([(-.18, 1.30, -1.20), (-.28, 1.52, -1.29), (-.25, 1.70, -1.28)], .08)):
        m.put(spike(pts, w * 1.18, w * .95, root=.85, belly=.36, blunt=2.3, seg=10), T, el=.30, elTo=.88, along=(pts[0], pts[-1]), ease=1.15, glow=.05, glowTo=.28, gel=.12)
    m.look(.155, 1.02, (.098, .088), (.10, 0, 0), iris=(0xa82414, 0xffb234), slant=.42, size=.92, lid=.14, lash=0x2c161c)
    for b, p, d, k in (('spine', (0, 2, .04), (0, -1, 0), 1), ('root', (0, 2, -.22), (0, -1, 0), 1.1), ('spine', (.15, 2, .10), (0, -1, 0), .8), ('root', (.15, 2, -.34), (0, -1, 0), .8)): a, n = m.on((p[0], .9, p[2]), d); m.growth(b, a, n, k, mirror=a[0] > .01)
    m.brush = brush; return m

def brush(t):
    P, M = t.P, t.M; path = curve(TAIL, 5); d, u = d_line(P, path[:, :3], path[:, 3]); L = np.linalg.norm(np.diff(path[:, :3], axis=0), axis=1).sum(); tail = (d < .06) & (P[:, 2] < -.5); ang = np.arctan2(P[:, 0], (P[:, 1] - 1.35) * .6 + (P[:, 2] + .75) * -.8)
    comb = lambda f, s: (np.abs(((ang * f + s) % 1) - .5) * 2)   # a fringe of points round the tail, as fur ends
    # the root of the tail is ringed; then it is flame, painted in licks, one tone over another
    t.mark(np.where(d < .06, 1, 0) * 0 + np.where((P[:, 2] < -.44) & (P[:, 2] > -.66), (u - .035) * L, 1), c=RUST, soft=.02)
    for a, h in ((.125, .045), (.265, .058), (.415, .066)): t.mark(np.where(tail, np.abs(u - a + comb(2.6, a * 7) * .016) * L - h, 1), c=0x9c3c2c, rough=.005)
    for a, tone, f, s, k, g in ((.545, .10, 1.6, 0, .11, .05), (.625, .34, 1.3, .3, .13, .1), (.74, .58, 1.1, .55, .14, .2), (.86, .74, .9, .1, .12, .2)): t.mark(np.where(tail, (a + comb(f, s) ** 1.4 * k - u) * L, 1), el=tone, glow=g, soft=.004)
    # the face: a mask of cream, a stroke of rust under each eye, a brow
    t.mark(d_ball(M, (0, .905, .52), (.165, .112, .17)), c=CREAM, rough=.006); t.mark(d_ball(M, (.25, .935, .36), (.14, .14, .20), (0, .5, .25)), c=CREAM, rough=.012); t.mark(d_ball(M, (.15, 1.165, .47), (.085, .036, .12), (.2, .3, .35)), c=CREAM, rough=.006)
    t.mark(d_line(M, [(.105, .965, .57), (.165, .905, .53), (.235, .84, .45)], [.012, .038, .02]), c=0x9c3c2c, rough=.006); t.mark(d_line(M, [(.0, 1.13, .57), (.0, 1.0, .62)], [.055, .018]), c=RUST, soft=.02)
    z = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]; t.mark(d_line(M, [z(0, .94), z(0, .905)], .005), c=0x5a2c2c); t.mark(d_line(M, [z(0, .903), z(.035, .885), z(.068, .898), z(.082, .914)], [.0065, .0065, .003]), c=0x5a2c2c)
    # fire drawn on it: at its brow and over its shoulders
    e = dict(el=.5, glow=.12); S = lambda pts, r: t.mark(d_line(M, curve([z(*p) for p in pts], 4), r), **e); S([(.035, 1.225), (.08, 1.205), (.105, 1.235), (.16, 1.245)], [.012, .028, .003]); S([(.05, 1.175), (.10, 1.155), (.13, 1.14)], [.016, .018, .003])
    s = lambda y, zz: t.m.on((1.5, y, zz), (-1, 0, 0))[0]; o = lambda x, zz: t.m.on((x, 1.2 if zz < -.12 else .84, zz), (0, -1, 0))[0]; Q = lambda pts, r: t.mark(d_line(M, curve(pts, 5), r), **e)
    Q([s(.585, .11), s(.62, .20), s(.70, .20), s(.72, .12), s(.665, .08)], [.005, .030, .042, .034, .008]); Q([s(.72, .17), s(.75, .04), s(.72, -.10), s(.755, -.24), s(.77, -.42)], [.036, .048, .042, .032, .003]); Q([s(.79, .08), o(.10, -.14), o(.12, -.26), o(.05, -.40)], [.004, .026, .022, .003])
    t.mark(d_ball(M, (0, .56, .30), (.12, .16, .12)), c=0xf6ddd0, soft=.02)
