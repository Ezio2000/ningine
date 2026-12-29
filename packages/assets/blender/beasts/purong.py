"""蒲绒 — a seedling under a dandelion clock larger than itself; a breath would carry it off. Reference: design/s05_purong_wuhe.webp"""
from forge import *
MILK, LEAF, DEEP = 0xfdf6ec, 0x93c83c, 0x2f7a4a

def make():
    m = Model('purong', voxel=.026, faces=4200); m.two(.20, (.36, .0), (.50, .06), arm=(.10, .43, .02), elbow=(.27, .40, .04), x=.065, knee=.07); m.bone('puff', 'head', (0, .62, -.06))
    m.ball((0, .645, .115), (.205, .165, .165), 'head', c=MILK).ball((0, .60, .15), (.165, .105, .135), 'head', c=MILK).limb((0, .52, .03), (0, .42, 0), .075, .085, 'head', 'spine', c=0xf4eee0).fuse(6); m.ball((0, .26, 0), (.155, .165, .150), 'root', c=DEEP).fuse(2)
    m.limb((.076, .15, .0), (.080, .05, .01), .050, .052, 'legL', 'footL', mirror=True, c=0xf4e8d2).ball((.082, .040, .022), (.054, .040, .066), 'footL', mirror=True, c=0xf4e8d2).fuse(3)
    # the clock: down, and seventy stars of it standing out all round
    C = np.array([0, .84, -.10]); m.put(ball_mesh('down', C, (.405, .385, .385), seg=26), 'puff', f=lambda P, N: rgb(0xf4f2fb) + (rgb(0xd9e6ef) - rgb(0xf4f2fb)) * smooth(.1, .42, np.linalg.norm((P - C) * [1, 1, .6], axis=1)[:, None]), fuzz=1.0, name='down')
    rng = np.random.RandomState(2); n = 92
    for i in range(n):
        y = 1 - 2 * (i + .5) / n; a = i * 2.39996; r = math.sqrt(1 - y * y); d = np.array([cos(a) * r, y, sin(a) * r])
        if d[2] > .50 and d[1] < .10: continue                                   # (its face)
        if d[1] < -.80: continue
        k = rng.uniform(.98, 1.10); m.put(move(star(rng.uniform(.100, .135), 9, .30, .010, i), C + d * [.415, .395, .395] * k, d, (0.1, .3, 1)), 'puff', c=0xffffff, elTo=.92, along=(C + d * .40, C + d * .40 + [.0, .001, 0]) if False else None, f=(lambda P, N, q=C + d * [.415, .395, .395] * k: rgb(0xffffff) + (rgb(0xdff5ee) - rgb(0xffffff)) * smooth(.04, .12, np.linalg.norm(P - q, axis=1)[:, None])), fuzz=1, name='star', far=0 if i % 3 == 0 else 1 if i % 3 == 1 else 2)
    # a frill of down round its face, a collar of white sepals, a skirt of leaves
    for i in range(11): a = lerp(-1.95, 1.95, i / 10); p = np.array([sin(a) * .185, .665 + cos(a) * .135, .155]); d = np.array([sin(a), cos(a) * .9, .35]); m.put(spike([p - d * .04, p + d * .05, p + d * .115 + [0, .0, -.03]], .040, .022, up=(0, 0, 1), belly=.3), 'head', c=0xffffff, to=0xe6e9f6, fuzz=.5, far=1)
    for i in range(7): a = (i + .5) / 7 * TAU; m.put(move(leaf(.17, .115, cup=.10, curl=.55, point=1.5, belly=.4, nu=4, nv=6), (sin(a) * .055, .455, cos(a) * .055), (sin(a), -.42, cos(a)), (sin(a) * .4, 1, cos(a) * .4)), 'spine', c=0xffffff, to=0xe9e2f2, along=((0, .46, 0), (0, .34, 0)), far=1)
    for i in range(6): a = (i + (.5 if i % 2 else .5)) / 6 * TAU; m.put(move(leaf(.30, .215, cup=.20, curl=-.32, point=1.7, belly=.45, nu=6, nv=8), (sin(a) * .075, .41, cos(a) * .075), (sin(a) * .62, -1, cos(a) * .62), (sin(a), .4, cos(a))), 'root', c=0xa6d44c, to=0x4f9c40, along=((0, .40, 0), (0, .12, 0)), name=f'petal{i}')
    m.put(move(leaf(.36, .115, cup=.18, curl=.30, point=1.6, belly=.4), (.09, .425, .03), (1, .02, .12), (0, .4, 1)), 'armL', 'handL', mirror=True, c=0x86c63a, to=0xb9e05c, along=((.1, .4, 0), (.46, .4, 0)))
    q = lambda x, y: m.on((x, y, 3), (0, 0, -1), -.002)[0]; g = dict(c=0xf2bf50, metal=.92, far=1); m.put(spike([q(0, .735), q(0, .79) + [0, .0, .01], q(0, .80) + [0, .05, -.01]], .026, .012, up=(0, 0, 1), root=.2, belly=.4), 'head', **g).put(spike([q(.004, .745), q(.03, .785) + [0, .01, .008], q(.05, .80) + [0, .025, 0]], .016, .010, up=(0, 0, 1), root=.4, belly=.4), 'head', mirror=True, **g)
    m.look(.082, .650, (.045, .056), (.18, .02, 0), iris=(0x0d5b45, 0x86efae), size=.98, lid=.02, lash=0x2c3a34)
    for d, k in (((0, 1, .2), 1), ((.7, .7, -.2), .9), ((-.7, .7, -.2), .9), ((0, .5, -1), 1)): m.growth('puff', C + unit(d) * .42, d, k)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; f = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]
    t.mark(d_ball(M, f(.145, .600), (.034, .014, .03), (0, 0, .35)), el=.50, k=.8); d = both(d_ball(M, f(0, .588), (.030, .032, .04)), d_over(M, (0, -1, 0), -.592)); t.mark(d - .004, c=0x8a4a48); t.mark(d, c=0xe8808a)
    C = np.array([0, .84, -.10]); q = P - C; r = np.linalg.norm(q, axis=1); t.mark(np.where(t.on('down'), .33 - r + (fbm(P, 9, 2) - .5) * .16, 1), el=.95, k=.35, on='down', soft=.06); t.mark(np.where(t.on('star'), .43 - r, 1), el=.82, k=.55, on='star', soft=.03)
    # what is drawn on the leaves of its skirt
    for i in range(6): a = (i + .5) / 6 * TAU; c = np.array([sin(a) * .20, .235, cos(a) * .20]); x = np.array([cos(a), 0, -sin(a)]); L = lambda s: t.mark(d_line(P, [c + x * s[0][0] + [0, s[0][1], 0], c + x * s[1][0] + [0, s[1][1], 0]], [.012, .003]), c=0xf2fbe4, on=f'petal{i}'); L(((0, .05), (0, -.06))); L(((0, -.01), (.038, .045))); L(((0, -.01), (-.038, .045)))
