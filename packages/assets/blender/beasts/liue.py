"""溜鹅 — a penguin shaped like an egg, with the runner of a sledge for a belly. Reference: design/s04_shuanghu_liue.webp"""
from forge import *
NAVY, WHITE, BEAK = 0x39427e, 0xf7f7fd, 0xf5a83a

def make():
    m = Model('liue', voxel=.032, faces=5200); m.two(.40, (.60, .0), (.86, .02), arm=(.335, .74, .0), elbow=(.43, .56, .02), x=.16, knee=.10, z=.05, tail=[(.26, -.36)])
    m.ball((0, .45, 0), (.405, .385, .395), 'root', c=NAVY, gloss=.15).ball((0, .66, 0), (.32, .22, .31), 'spine', c=NAVY, gloss=.15).fuse(8); m.ball((0, .43, .085), (.300, .325, .338), 'root', c=0xb9dcfb, gloss=.85, gel=.12, ck=.008).limb((0, .28, -.34), (0, .24, -.47), .09, .02, 'root', 'tail1', c=WHITE).fuse(3)
    m.ball((0, .97, .02), (.262, .222, .25), 'head', c=NAVY, gloss=.15).fuse(4)
    for s in (1, -1):
        for x, z, r in ((.0, .0, (.09, .032, .10)),): m.ball((s * (.17 + x), .034, .13 + z), r, 'footL' if s > 0 else 'footR', c=BEAK, ck=.006, gloss=.3)
        m.limb((s * .165, .15, .06), (s * .17, .04, .08), .055, .045, 'footL' if s > 0 else 'footR', c=WHITE)
    m.fuse(3).toes('footL', (.17, .044, .14), ((-.55, .17), (.02, .20), (.58, .17)), (.050, .046, .040), .62, c=BEAK, to=0xffc060, gloss=.3)
    # the collar: frost-white feathers all the way round
    rng = np.random.RandomState(3)
    for ring_, y, r, l in ((0, .835, .245, .20), (1, .80, .27, .22)):
        n = 15
        for i in range(n): a = (i + ring_ * .5) / n * TAU; d = np.array([sin(a), -.75 - .25 * ring_, cos(a)]); p = np.array([sin(a) * r, y, cos(a) * r * .97]); m.put(spike([p - d * .03, p + d * l * .5 + [0, .035, 0], p + d * l * rng.uniform(.85, 1.15) + [0, .0, 0]], .066, .036, up=(0, 1, 0), root=.7, belly=.35, blunt=1.5, seg=7, sub=4), 'spine', c=0xffffff, to=0xc9d2f0, along=((0, .86, 0), (0, .60, 0)), fuzz=.5, far=1 if ring_ else 2)
    m.put(clump([((sin(a) * .235, .845, cos(a) * .225), (.095, .07, .095)) for a in np.arange(12) / 12 * TAU], .034, 5), 'spine', c=0xffffff, to=0xdfe4f8, fuzz=.6)
    # flippers
    for k in (0,): m.put(move(leaf(.50, .20, cup=.05, curl=.10, point=3.2, belly=.55, thick=.055, nu=6, nv=10), (.30, .78, .0), (.70, -1, .12), (1, .55, .30)), 'armL', 'handL', mirror=True, c=0x46509a, elTo=.80, along=((.36, .68, 0), (.62, .34, .06)), ease=1.5, gloss=.25)
    a, n = m.on((0, .955, 3), (0, 0, -1), .02)
    m.put(move(lathe([(0, .0), (.062, .0), (.050, .05), (.026, .10), (.006, .135), (0, .14)], 14), a + [0, .010, 0], (0, -.05, 1), size=(1.25, 1, .62)), 'head', c=0xffc050, to=0xf09a2c, along=((0, 1.0, 0), (0, .93, 0)), gloss=.35).put(move(lathe([(0, .0), (.046, .0), (.036, .04), (.018, .075), (0, .09)], 12), a + [0, -.030, -.005], (0, -.55, 1), size=(1.2, 1, .5)), 'head', c=0xe98f28, gloss=.3)
    for i, (p, d, l) in enumerate((((0, 1.17, .02), (0, 1, -.62), .36), ((0, 1.165, -.05), (.05, .72, -1), .32), ((0, 1.13, -.12), (-.05, .32, -1), .27))): m.put(move(crystal(l, .052, 6, tip=.50, waist=.40, mid=.36, flat=.42, skew=.5, edge=.006), p, d, (1, 0, 0)), 'head', el=.85, elTo=.10, along=(p, np.array(p) + unit(d) * l), gloss=.7, gel=.15, edge=.6, sharp=.35)
    m.look(.112, .995, (.056, .064), (.20, .05, 0), iris=(0x1b4cae, 0x7fd6ff), size=.96, lid=.02, lash=0x1c2450)
    for p, b, d, k in (((0, .60, -2), 'root', (0, 0, 1), 1.1), ((0, .42, -2), 'root', (0, 0, 1), 1), ((.16, .68, -2), 'spine', (0, 0, 1), .8)): a, n = m.on(p, d); m.growth(b, a, unit(n + np.array([0, .6, 0])), k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; f = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]; b = lambda x, y: t.m.on((x, y, -3), (0, 0, 1))[0]
    body = P[:, 1] > .085; jag = np.abs(((P[:, 1] * 7) % 1) - .5) * .10; plate_ = d_ball(M, (0, .43, .085), (.300, .325, .338)); q = P @ unit((.62, 1, 0))
    t.mark(np.where(body & (P[:, 1] < .82), P[:, 2] * -1 - .02 + np.clip((P[:, 1] - .30) * .20, -.2, .1) + jag, 1), c=WHITE); t.mark(np.where(body, P[:, 1] - .22 - np.abs(((np.arctan2(P[:, 0], -P[:, 2]) * 2.6) % 1) - .5) * .20, 1), c=WHITE)
    # the runner: a sheet of ice, with the sky in it
    on = body & (plate_ < .007); t.mark(np.where(on, -.01, .01), c=0x9ccaf6, to=0xc6e6fd, along=((0, .12, 0), (0, .72, 0)))
    for a, w, k in ((.30, .018, .75), (.40, .050, .55), (.55, .012, .75)): t.mark(np.where(on, np.abs(q - a) - w, 1), c=0xf4fbff, k=k)
    t.mark(np.where(body & (np.abs(plate_ - .012) < .010) & (P[:, 2] > -.05), np.abs(plate_ - .012) - .005, 1), c=0x86b8ee)
    # its face
    t.mark(d_ball(M, (.120, .965, .19), (.135, .135, .16), (0, .3, .15)), c=WHITE); t.mark(d_ball(M, (0, .86, .20), (.18, .10, .17)), c=WHITE)
    # what it wears on its back: a crystal between two blades
    t.mark(d_line(M, [b(0, .60), b(0, .53), b(0, .40)], [.004, .040, .002]), el=.85, glow=.05); t.mark(d_line(M, curve([b(.115, .56), b(.07, .47), b(.03, .33)], 4), [.003, .020, .003]), el=.55, glow=.05)
