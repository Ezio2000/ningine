"""笋熊 — a panda, always half asleep, with a bamboo thicket coming up out of its back. Reference: design/s06_shishi_sunxiong.webp"""
from forge import *
CREAM, MOSSY, PAW, PATCH = 0xf8efe8, 0x435c36, 0x9cc244, 0x4d5c40

def shoot(h, r):
    """a bamboo shoot: sheath over sheath"""
    return lathe([(0, -.03), (r * .82, -.02), (r, h * .16), (r * .97, h * .34), (r * .80, h * .58), (r * .52, h * .80), (r * .22, h * .94), (0, h)], 16)
def scales(p, d, h, r):
    x, y, z = basis(d); 
    def f(P, N):
        q = P - p; v = (q @ z) / h; a = np.arctan2(q @ y, q @ x) / TAU; row = np.floor(v * 5.2 + .2); s = np.abs(((a * 4 + row * .5) % 1) - .5) * 2; e = (v * 5.2 + .2) % 1; k = np.clip(e * 1.15 + s * .55 - .2, 0, 1); c = rgb(0xcfe56a) + (rgb(0x6fa436) - rgb(0xcfe56a)) * np.clip(k, 0, 1)[:, None]; return np.where((np.abs(e - (1 - s) * .55) < .07)[:, None], rgb(0x3f7430), c * (1.05 - .35 * np.clip(v - .62, 0, 1)[:, None]))
    return f
def make():
    m = Model('sunxiong', voxel=.034, faces=5600); m.four((.60, -.38), (.62, .10), (.74, .32), (.82, .46), .24, .18, -.46, .24, ear=(.235, 1.02, .38), tail=[(.62, -.66)]); F = dict(c=CREAM, fuzz=.45)
    m.ball((0, .61, -.02), (.335, .315, .34), 'spine', **F).ball((0, .60, -.34), (.355, .325, .32), 'root', **F).fuse(10); L = dict(fuzz=.35)
    m.leg('F', (.215, .48, .16), (.245, .25, .19), (.255, 0, .20), (.175, .138, .150), MOSSY, PAW, bend=.10, long=.35, foot=(1.05, .66, 1.18), **L).leg('B', (.215, .48, -.42), (.245, .25, -.44), (.255, 0, -.44), (.185, .140, .150), MOSSY, PAW, bend=.10, long=.35, foot=(1.05, .66, 1.18), **L).fuse(4)
    m.limb((0, .68, .20), (0, .80, .40), .27, .25, 'spine', 'neck', **F).ball((0, .82, .46), (.325, .272, .275), 'head', **F).ball((0, .745, .66), (.150, .100, .110), 'head', **F).ball((.17, .735, .54), (.145, .125, .15), 'head', mirror=True, **F).fuse(8)
    m.put(clump([((0, .64, -.70), .095), ((.05, .67, -.74), .07), ((-.05, .67, -.74), .07), ((0, .60, -.76), .075), ((0, .69, -.72), .07)], .026, 4), 'tail1', c=0xfdf7f2, fuzz=.6); m.put(ball_mesh('nose', m.on((0, .785, 3), (0, 0, -1))[0], (.028, .020, .018), seg=12), 'head', c=0x33382c, gloss=.8)
    m.put(move(leaf(.27, .29, cup=.22, curl=.10, point=3.0, belly=.52, thick=.05, nu=8, nv=9), (.215, .985, .38), (.62, 1, -.05), (.30, .0, 1)), 'earL', mirror=True, c=0x4b7a3a, to=0x65993f, gloss=.12, name='ear')
    # the thicket
    for p, h, r, d in (((.07, .87, .02), .44, .125, (.05, 1, -.02)), ((-.10, .86, -.16), .42, .120, (-.12, 1, -.10)), ((.16, .82, -.24), .26, .085, (.35, 1, -.15)), ((-.17, .84, .06), .25, .080, (-.35, 1, .10)), ((.02, .84, -.36), .24, .080, (.05, 1, -.40)), ((-.02, .88, .16), .20, .070, (-.05, 1, .30))): u = unit(d); m.put(move(shoot(h, r), p, u), 'spine' if p[2] > -.1 else 'root', f=scales(np.array(p), u, h, r), gloss=.15)
    cane = dict(gloss=.2); leafs = []
    for pts, r, b in (([(.0, .84, -.06), (.03, 1.12, -.10), (.09, 1.42, -.17)], .030, 'spine'), ([(-.04, .84, -.04), (-.06, 1.10, .02), (-.11, 1.34, .06)], .021, 'spine'), ([(.10, .80, -.34), (.14, .98, -.42), (.20, 1.10, -.50)], .017, 'root')):
        Q = curve(pts, 9); n = len(Q); R = r * (1 + .28 * np.exp(-((np.arange(n) % 5) / .8) ** 2)) * np.linspace(1, .72, n); m.put(tube('cane', Q, R, 9), b, f=lambda P, N, Q=Q, n=n: np.where((np.abs(((d_line(P, Q, 0.0)[1] * (n - 1) + 2.5) % 5) - 2.5) < .42)[:, None], rgb(0x4f8a34), rgb(0x8cc444)), **cane); T = Q[-1]
        for k in range(6 if r > .025 else 4): a = k * 2.2 + r * 90; q = Q[-1 - (k % 3) * 2]; leafs.append((q, unit((cos(a), .15 - .30 * (k % 2), sin(a))), .27 if r > .02 else .19, b))
    for q, d, l, b in leafs: m.put(move(leaf(l, .062, cup=.20, curl=.42, point=1.35, belly=.3, nu=4, nv=8), q, d, (0, 1, 0)), b, c=0x4f9a34, to=0x9ad04e, along=(q, q + d * l), far=1)
    q = lambda x, y: m.on((x, y, 3), (0, 0, -1), -.004)[0]; a, n = m.on((0, 1.02, 3), (0, 0, -1), .004); m.put(move(leaf(.155, .115, cup=-.18, curl=-.10, point=1.35, belly=.4, thick=.03, fold=-.12), a + [0, .055, -.02], (0, -1, .62), (0, .5, 1)), 'head', c=0xf2bf4e, metal=.92, sharp=.5)
    for n, z in (('F', .20), ('B', -.44)):
        for i in (-1, 0, 1): g = i * .56; m.put(orb((.255 + sin(g) * .135, .055, z + .05 + cos(g) * .160), (.036, .046, .030), (0, g, 0), 10), f'foot{n}L', mirror=True, c=0xcfe48a, gloss=.3, far=1)
    m.look(.150, .845, (.066, .058), (.14, 0, 0), iris=(0x2c6418, 0xc2ee58), slant=-.10, lid=.58, size=1.0, lash=0x2c3626)
    for p, b, k in (((0, 1.25, .04), 'spine', 1), ((-.16, 1.05, -.24), 'root', .9), ((.18, 1.0, -.10), 'root', .9)): m.growth(b, p, (p[0], 1, p[2]), k)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; s = lambda y, z: on((2, y, z), (-1, 0, 0))[0]
    t.mark(d_ball(M, f(.158, .835), (.098, .112, .10), (0, 0, -.35)), c=PATCH, rough=.006); d = both(d_ball(M, f(0, .690), (.024, .026, .04)), 0 * M[:, 0] - 1); t.mark(d - .004, c=0x6a4038); t.mark(d, c=0xe48a80)
    # the legs' green runs up in points
    for z in (.18, -.44): up = .50 + .10 * np.clip(1 - np.abs(P[:, 2] - z) / .16, 0, 1) - P[:, 1]; t.mark(np.where((np.abs(P[:, 2] - z) < .19) & (M[:, 0] > .20) & (P[:, 1] > .34), -up, 1), c=MOSSY, rough=.006)
    # bamboo leaves brushed on its shoulders
    e = dict(el=.52, glow=.03); L = lambda a, b, c, w: t.mark(d_line(M, curve([s(*a), s(*b), s(*c)], 5), [.002, w, .001]), **e)
    L((.42, .24), (.56, .17), (.74, .10), .020); L((.60, .16), (.70, .02), (.76, -.16), .030); L((.66, .13), (.80, .02), (.86, -.12), .026); L((.56, .16), (.62, .02), (.56, -.14), .028); L((.52, .19), (.54, .08), (.44, -.03), .024)
    n = t.on('ear'); c = np.array([.215, .985, .38]); u = unit((.62, 1, -.05)); q = M - c; v = q @ u; x = np.linalg.norm(q - v[:, None] * u, axis=1); t.mark(np.where(n, x - .007, 1), c=0x9cc860, on='ear'); t.mark(np.where(n, np.abs(((v - x * .9) * 16) % 1 - .5) * .062 - .006, 1), c=0x86b850, on='ear', k=.8)
