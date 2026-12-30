"""石狮 — a guardian lion, still a cub: stone that has got up, its mane in coils round hearts of amber. Reference: design/s06_shishi_sunxiong.webp"""
from forge import *
ROCK, LOW, LINE = 0xcdbfb0, 0x7a6a66, 0x8a7a76

def coil(c, n, r, turns=1.7):
    """a curl of the mane: how its groove runs"""
    return lambda P, N: np.where((d_swirl(P, c, n, r * 1.05, turns, r * .055, 1) < 0)[:, None], rgb(LINE), rgb(ROCK) * (1.04 - .16 * np.clip(np.linalg.norm(P - c, axis=1) / r, 0, 1)[:, None]))
def make():
    m = Model('shishi', voxel=.032, faces=6200); m.four((.58, -.38), (.60, .24), (.72, .36), (.88, .40), .20, .32, -.42, .26, tail=[(.66, -.56), (.78, -.66), (1.0, -.70)]); m.bone('jaw', 'head', (0, .77, .42)); R = dict(c=ROCK, gloss=.10)
    m.ball((0, .54, .28), (.265, .245, .22), 'spine', **R).ball((0, .56, -.38), (.245, .225, .23), 'root', **R).limb((0, .57, .24), (0, .58, -.34), .215, .195, 'spine', 'root', **R).fuse(9)
    m.leg('F', (.20, .50, .30), (.225, .26, .33), (.235, 0, .35), (.155, .120, .145), ROCK, LOW, bend=.35, long=.42, foot=(1.06, .70, 1.22), gloss=.1).leg('B', (.19, .52, -.40), (.225, .27, -.37), (.235, 0, -.44), (.175, .118, .140), ROCK, LOW, bend=.35, long=.42, foot=(1.06, .70, 1.22), gloss=.1).fuse(4)
    m.ball((0, 1.02, .42), (.285, .245, .25), 'head', **R).ball((0, .965, .60), (.215, .105, .17), 'head', **R).ball((.125, .955, .655), (.100, .088, .10), 'head', mirror=True, **R).ball((.21, .86, .46), (.075, .13, .12), 'head', mirror=True, **R).fuse(6)
    m.ball((0, .685, .53), (.200, .080, .185), 'jaw', turn=(.10, 0, 0), **R).ball((0, .665, .655), (.135, .062, .075), 'jaw', **R).ball((0, 1.005, .735), (.088, .052, .058), 'head', c=0xa39ba4).fuse(2)
    for s in (1, -1): m.chain([(s * .030, 1.120, .695), (s * .105, 1.175, .665), (s * .195, 1.175, .580), (s * .235, 1.135, .52)], [.034, .056, .056, .024], 'head', **R)
    m.fuse(1); m.ball((0, .805, .68), (.150, .050, .17), 'head', cut=True).ball((.09, .812, .63), (.085, .040, .13), 'head', mirror=True, cut=True).fuse(0)   # (a grin, not a gape)
    m.put(ball_mesh('maw', (0, .800, .54), (.160, .060, .135), seg=16), 'head', c=0x8a4a50); m.put(ball_mesh('tongue', (0, .742, .585), (.105, .030, .125), seg=14), 'jaw', c=0xb8606a, gloss=.4)
    for x, z, h, y, b in ((.135, .690, .078, .885, 'head'), (.055, .745, .036, .882, 'head'), (.125, .660, -.072, .735, 'jaw'), (.045, .705, -.036, .728, 'jaw')): m.put(spike([(x, y, z), (x, y - h * .5, z + .003), (x, y - h, z)], .026, .026, up=(0, 0, 1), root=1, belly=.02, seg=6), b, mirror=True, c=0xf6efe2, gloss=.4, far=1)
    m.put(move(ear(.17, .17, deep=.42, lean=.05, thick=.05), (.235, 1.17, .42), (.72, 1, -.1), (.35, 0, 1)), 'head', mirror=True, c=0xb4a6a4, to=0xc6bab6, gloss=.1)
    # the mane
    C = np.array([0, .99, .30]); rows = []
    for i in range(9): a = lerp(-2.55, 2.55, i / 8); rows.append((C + [sin(a) * .335, cos(a) * .30 - .02, .06], unit((sin(a), cos(a) * .9, .62)), .125 if i % 2 else .140, i % 2 == 0))
    for i in range(7): a = lerp(-2.2, 2.2, i / 6); rows.append((C + [sin(a) * .285, cos(a) * .27 + .0, -.13], unit((sin(a), cos(a), -.45)), .140, i % 2 == 1))
    rows += [(C + [.12, .05, -.25], unit((.35, .15, -1)), .135, True), (C + [-.12, .05, -.25], unit((-.35, .15, -1)), .135, True), (C + [0, -.12, -.24], unit((0, -.2, -1)), .13, False), (C + [0, .24, -.13], unit((0, 1, -.5)), .13, True)]
    for p, n, r, gem in rows: x, y, z = basis(n); o = orb((0, 0, 0), (r, r * .62, r), None, 16); m.put(move(o, p, n), 'head', f=coil(p + n * r * .2, n, r), gloss=.12); gem and m.put(orb(p + n * r * .52, r * .40, None, 12), 'head', el=.45, elTo=.80, gloss=.75, glow=.08, far=1)
    for s in (1, -1): p, n = np.array([s * .20, .62, .44]), unit((s * .5, -.35, 1)); m.put(move(orb((0, 0, 0), (.10, .065, .10), None, 14), p, n), 'spine', f=coil(p + n * .02, n, .10), gloss=.12)
    b = np.array([0, .505, .555]); m.put(ball_mesh('bell', b, .098, seg=20), 'spine', c=0xf0bd45, metal=.9, name='bell').put(ring(b, (0, 1, 0), .100, .010, 24, 6), 'spine', c=0xf6cf66, metal=.9, far=1)
    # the tail: a cloud that turns into a flame
    q = np.array([0, .84, -.68]); m.put(clump([(q + v, r) for v, r in (((0, 0, 0), .155), ((0, .06, -.13), .13), ((0, -.10, -.09), .12), ((0, .10, .09), .105), ((0, -.10, .08), .09), ((0, .19, -.06), .11))], .030, 5), 'tail2', f=lambda P, N: np.where(((d_swirl(P, q + [.10, .0, -.02], (1, 0, 0), .16, 1.6, .009, 1) < 0) | (d_swirl(P, q + [-.10, .0, -.02], (-1, 0, 0), .16, 1.6, .009, -1) < 0))[:, None], rgb(LINE), rgb(0xc4b7b2)), gloss=.1)
    m.put(spike([(0, .98, -.70), (0, 1.10, -.80), (0, 1.22, -.76), (0, 1.36, -.86)], .105, .085, up=(0, 0, 1), root=1, belly=.1, blunt=1.3, seg=9), 'tail3', c=0xc4b7b2, elTo=.95, along=((0, 1.04, 0), (0, 1.34, 0)), ease=1.4, glow=0, glowTo=.15, gloss=.1).put(spike([(0, .66, -.52), (0, .70, -.60), (0, .76, -.66)], .085, .085, root=1, belly=.02, blunt=4), 'tail1', **R)
    for n, z in (('F', .35), ('B', -.44)):
        for i in (-1, 0, 1): g = i * .55; m.put(orb((.235 + sin(g) * .130, .060, z + .055 + cos(g) * .165), (.040, .052, .034), (0, g, 0), 10), f'foot{n}L', mirror=True, c=0xa99aa0, gloss=.3, far=1)
    m.look(.128, 1.085, (.076, .054), (.18, 0, 0), iris=(0x98420a, 0xffcc3c), slant=.65, lid=.22, size=.98, lash=0x3a2428, white=0xfff0c0)
    for p, bn, k in (((0, 2, .02), 'spine', 1), ((0, 2, -.26), 'root', 1), ((.14, 2, -.12), 'root', .8)): a, n = m.on((p[0], .85, p[2]), (0, -1, 0)); m.growth(bn, a, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; s = lambda y, z: on((2, y, z), (-1, 0, 0))[0]; o = lambda x, z: on((x, .85, z), (0, -1, 0))[0]
    # where one stone meets the next
    J = dict(c=LINE, k=.85)
    for pts in ([s(.50, .10), s(.42, .20), s(.52, .42)], [s(.44, .18), s(.36, .24), s(.40, .46)], [s(.56, -.18), s(.42, -.22), s(.36, -.32), s(.42, -.56)], [s(.24, .22), s(.21, .34), s(.25, .46)], [s(.26, -.54), s(.22, -.42), s(.26, -.30)]): t.mark(d_line(M, pts, .0055), **J)
    # and where it is cracked there is gold in it
    G = dict(el=.75, glow=.35)
    for pts, r in (([o(.02, .08), o(.06, -.06), o(.02, -.16), o(.09, -.28), o(.05, -.44)], [.008, .014, .012, .012, .002]), ([o(.06, -.06), s(.66, -.08), s(.60, -.02)], [.011, .008, .001]), ([o(.09, -.28), s(.68, -.30), s(.62, -.26), s(.56, -.30)], [.011, .010, .006, .001]), ([o(.02, -.16), o(-.06, -.24), o(-.05, -.32)], [.010, .006, .001])): t.mark(d_line(P, pts, r), **G); t.mark(d_line(P * [-1, 1, 1], pts, r), **G)
    b = np.array([0, .505, .555]); q = P - b; t.mark(np.where(t.on('bell') & (P[:, 2] > .56), np.minimum(np.maximum(np.abs(q[:, 0]) - .009, np.abs(q[:, 1] + .035) - .04), np.hypot(q[:, 0], q[:, 1] - .005) - .018), 1), c=0x4a2c1c, on='bell')
    f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; t.mark(d_ball(M, f(.034, .995), (.014, .010, .03)), c=0x6a565c); t.mark(d_line(M, [f(0, .965), f(0, .905)], .004), **J)
