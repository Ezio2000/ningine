"""雷绵 — a sheep whose fleece is a thundercloud: heaped puffs, pale above and dark below, with light running in the folds. Reference: design/s03_leimian_tingyou.webp"""
from forge import *
PLUM, TOP, LOW = 0x5e4a66, 0xd4c2f2, 0x5440ae

def wool(P, N):
    k = np.clip((P[:, 1] - .28) / .92, 0, 1)[:, None]; k = k * .82 + np.clip(N[:, 1:2], -1, 1) * .16; k = np.clip(k + .02, 0, 1); a, b, c = rgb(LOW), rgb(0x9f80dc), rgb(TOP); return np.where(k < .5, a + (b - a) * k * 2, b + (c - b) * (k * 2 - 1))
def make():
    m = Model('leimian', voxel=.038, faces=7500); m.four((.66, -.30), (.70, .16), (.76, .42), (.76, .55), .22, .27, -.32, .18, tail=[(.88, -.60), (.94, -.70)]); W = dict(f=wool, fuzz=.85)
    m.even = 1; m.ball((0, .72, -.05), (.30, .31, .35), 'root', **W); rng = np.random.RandomState(7)   # (a small middle, and the puffs well out from it: a cloud is all hollows and heaps) rng = np.random.RandomState(7)
    for el, n, r, off in ((-.62, 5, .215, .2), (-.12, 6, .235, .5), (.38, 5, .245, .15), (.95, 3, .225, .5)):   # (few and large: each puff can be told from the next)
        for i in range(n):
            az = (i + off) / n * TAU
            if el < .8 and abs(math.remainder(az, TAU)) < .50: continue      # (its face looks out here)
            a, _ = shell((0, .72, -.05), (.42, .40, .49), az, el); m.ball(a, r * rng.uniform(.80, 1.22), 'spine' if a[2] > .05 else 'root', **W)
    m.ball((.03, 1.13, -.06), .20, 'spine', **W).ball((-.10, 1.08, .12), .16, 'spine', **W).fuse(0)
    m.limb((.21, .46, .26), (.215, .10, .27), .085, .062, 'legFL', 'footFL', mirror=True, c=PLUM).limb((.21, .46, -.32), (.215, .10, -.32), .085, .062, 'legBL', 'footBL', mirror=True, c=PLUM).fuse(2)
    m.limb((0, .74, .30), (0, .76, .50), .20, .20, 'spine', 'head', c=PLUM).ball((0, .77, .56), (.215, .205, .19), 'head', c=PLUM).ball((0, .69, .68), (.140, .11, .10), 'head', c=0x6a5472).fuse(5)
    for c, r in (((0, 1.03, .52), .135), ((.13, 1.00, .50), .115), ((-.13, 1.00, .51), .12), ((.075, .955, .65), .082), ((-.07, .965, .66), .085), ((.0, 1.0, .68), .075), ((.24, .95, .42), .12), ((-.24, .95, .42), .12)): m.ball(c, r, 'head', **W)
    m.fuse(0)
    m.put(clump([((0, .93, -.66), .13), ((.09, .90, -.72), .10), ((-.09, .90, -.72), .10), ((0, .86, -.76), .105), ((.05, 1.0, -.72), .095), ((-.05, .99, -.75), .095), ((0, .93, -.80), .10)], .026, 5), 'tail1', f=lambda P, N: wool(P + [0, .12, 0], N), fuzz=.85)
    # horns: two turns of gold, close against its cheeks
    pts = []; n = 52
    for i in range(n): k = i / (n - 1); a = 1.15 + k * TAU * 1.40; r = .155 * (1 - k) ** .8 + .022; pts.append((lerp(.30, .485, min(k * 4, 1)) + .075 * k, .80 + sin(a) * r, .44 - cos(a) * r * -1 * -1))
    m.put(tube('horn', pts, np.stack([np.linspace(.070, .016, n), np.linspace(.070, .016, n)], 1), 12), 'head', mirror=True, f=lambda P, N: np.where((np.sin(np.arctan2(P[:, 1:2] - .80, P[:, 2:3] - .44) * 11 + P[:, 0:1] * 60) > .72), rgb(0xc98f34), rgb(0xf6cf68)), metal=.55, gloss=.1)
    for n, z in (('F', .27), ('B', -.32)): m.put(lathe([(0, .125), (.066, .125), (.074, .10), (.083, .0), (0, 0)], 14, at=(.215, 0, z)), f'foot{n}L', mirror=True, c=0xf4c654, metal=.9, sharp=.7)
    m.look(.092, .775, (.050, .074), (.12, 0, 0), iris=(0x3c1590, 0xcf86ff), bead=True, lash=0x2a1838)
    for p, k in (((0, 2, .10), 1.2), ((0, 2, -.30), 1.2), ((.26, 2, -.08), 1), ((.20, 2, -.40), .8)): a, n = m.on(p, (0, -1, 0)); m.growth('spine' if p[2] > 0 else 'root', a, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; s = lambda y, z, x=2: on((x, y, z), (-x, 0, 0))[0]
    for pts, r in (([(.52, .40), (.42, .26), (.50, .20), (.38, .02), (.44, -.02), (.36, -.12)], .012), ([(.66, -.62), (.54, -.46), (.60, -.40), (.44, -.24), (.50, -.20), (.42, -.12)], .014), ([(.80, .12), (.70, .04), (.74, 0), (.64, -.12)], .008)):
        L = [s(y, z, sd) for sd in (2,) for y, z in pts]; d, u = d_line(M, L, [r * .4, r, r, r * .8, r * .5, r * .1]); t.mark(d - .016, el=.45, soft=.022, k=.65, glow=.25); t.mark(d, el=.97, glow=.9)
    B = [on((x, y, -3), (0, 0, 1))[0] for x, y in ((-.30, .60), (-.14, .50), (-.16, .56), (.02, .44), (.04, .49), (.16, .38))]; d, u = d_line(P, B, [.003, .012, .012, .012, .006, .001]); t.mark(d - .014, el=.45, soft=.02, k=.6, glow=.25); t.mark(d, el=.97, glow=.9)
    z = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; t.mark(d_ball(M, z(0, .655), (.018, .020, .03)), c=0x8a4a5c); t.mark(d_ball(M, z(.022, .705), (.007, .006, .03)), c=0x3a2a44)
