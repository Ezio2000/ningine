"""霆鼬 — a marten drawn in one long line: a bolt of lightning down its back, and for a tail. Reference: design/s03_leimian_tingyou.webp"""
from forge import *
FUR, CREAM, DARK, DEEP = 0xaf90dc, 0xf8eddc, 0x58408e, 0x7a44c8

def make():
    m = Model('tingyou', voxel=.026, faces=6500); m.four((.60, -.30), (.60, .14), (.80, .40), (1.04, .44), .125, .38, -.30, .30, ear=(.17, 1.22, .36), tail=[(.62, -.46), (.72, -.72), (1.05, -.72)])
    F = dict(c=FUR, fuzz=.45); m.ball((0, .56, .34), (.165, .205, .20), 'spine', **F).ball((0, .59, -.28), (.155, .165, .20), 'root', **F).limb((0, .58, .30), (0, .61, -.26), .150, .130, 'spine', 'root', **F).limb((0, .62, .40), (0, .98, .42), .165, .125, 'spine', 'neck', **F).ball((0, .60, .47), (.115, .19, .10), 'spine', c=CREAM, fuzz=.45, ck=.015).fuse(9)
    m.leg('F', (.11, .52, .36), (.125, .28, .37), (.13, 0, .42), (.088, .054, .064), FUR, DARK, bend=.12, fuzz=.4); m.limb((.105, .58, -.30), (.135, .36, -.24), .145, .085, 'legBL', 'footBL', mirror=True, **F).limb((.135, .36, -.24), (.13, .20, -.44), .078, .052, 'footBL', mirror=True, c=FUR, to=0x8468b8, fuzz=.4).limb((.13, .20, -.44), (.13, .05, -.42), .050, .050, 'footBL', mirror=True, c=0x8468b8, to=DARK, fuzz=.4).ball((.13, .046, -.37), (.068, .046, .098), 'footBL', mirror=True, c=DARK).fuse(4)
    m.ball((0, 1.10, .45), (.215, .185, .20), 'head', **F).limb((0, 1.06, .56), (0, 1.03, .72), .125, .066, 'head', c=CREAM, fuzz=.3, ck=.015).ball((.13, 1.03, .50), (.11, .095, .13), 'head', mirror=True, c=CREAM, fuzz=.4, ck=.012).fuse(6)
    m.put(ball_mesh('nose', m.on((0, 1.055, 3), (0, 0, -1))[0], (.026, .020, .018), seg=12), 'head', c=0x33203c, gloss=.8)
    m.put(move(ear(.20, .20, deep=.34, lean=.0, round_=True, thick=.04), (.165, 1.20, .38), (.55, 1, -.1), (.45, .05, 1)), 'earL', mirror=True, f=lambda P, N: np.where((N[:, 2:3] > .12) & (np.linalg.norm((P - [.215, 1.305, .38]) / [.066, .078, .3], axis=1)[:, None] < 1), rgb(0xf3e2ea), rgb(FUR)), fuzz=.3)
    # what stands back from behind its ears: a bolt of gold
    for k, (dx, l) in enumerate(((0, 1), (.0, .62))): m.put(spike([(.12 + k * .05, 1.24 - k * .04, .28), (.16 + k * .05, 1.31 - k * .06, .10), (.155 + k * .05, 1.29 - k * .06, .04), (.20 + k * .05, 1.38 - k * .07, -.24 * l)], .042, .022, root=.7, belly=.2, blunt=1.1), 'head', mirror=True, c=0xf4c64e, metal=.9)
    m.put(ridge([(-.44, .70), (-.40, .565), (-.70, .60), (-.715, .86), (-1.03, 1.005), (-.77, 1.18), (-1.07, 1.44), (-.66, 1.335), (-.385, 1.18), (-.635, 1.03), (-.375, .905), (-.52, .73)], .15, 'zy'), ['tail1', 'tail2', 'tail3'], f=lambda P, N: np.where((k := np.clip((P[:, 1:2] - .60) / .72 + (P[:, 2:3] + .7) * -.12, 0, 1)) < .5, rgb(DEEP) + (rgb(0xd888b8) - rgb(DEEP)) * smooth(.12, .5, k), rgb(0xd888b8) + (rgb(0xffe872) - rgb(0xd888b8)) * smooth(.5, .78, k)), edge=.35, sharp=.35, gloss=.2, name='bolt')
    m.tufts('head', [((.19, 1.05, .46), (1, .10, -.35), .20, (0, .3, 0)), ((.185, .99, .48), (1, -.45, -.3), .17), ((.15, .95, .50), (.6, -1, -.2), .13)], .048, c=CREAM, fuzz=.3)
    m.tufts('spine', [((0, .84, .51), (0, -.75, .8), .17, (0, .1, 0)), ((.07, .80, .50), (.35, -.8, .6), .17), ((0, .72, .56), (0, -.9, .7), .19), ((.08, .67, .54), (.35, -1, .5), .18), ((0, .58, .57), (0, -1, .45), .18), ((.055, .52, .54), (.2, -1, .2), .15)], .058, .036, c=0xffffff, to=0xf0ddc8, along=((0, .85, 0), (0, .35, 0)), fuzz=.3)
    m.tufts('neck', [((.10, 1.00, .28), (.4, -.5, -1), .15), ((.12, .90, .28), (.4, -.5, -1), .14), ((0, 1.02, .26), (0, -.4, -1), .15)], .045, c=FUR, fuzz=.3).tufts('footBL', [((.145, .24, -.46), (.3, .1, -1), .12), ((.14, .19, -.47), (.2, -.2, -1), .10)], .032, c=0xc8b0ec, fuzz=.3)
    m.look(.118, 1.105, (.074, .056), (.28, 0, 0), iris=(0x6a2cb8, 0xffd24e), slant=.85, lid=.26, size=1.0, slit=True, lash=0x2a1838)
    for p, b, k in (((0, 2, .16), 'spine', .9), ((0, 2, -.14), 'root', 1), ((0, 2, -.36), 'root', .8), ((.10, 2, .30), 'spine', .6)): a, n = m.on((p[0], .95 if p[2] < .2 else .74, p[2]), (0, -1, 0)); m.growth(b, a, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; o = lambda x, z: on((x, 1.0, z), (0, -1, 0))[0]; f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; b = lambda x, y: on((x, y, -3), (0, 0, 1))[0]; s = lambda y, z: on((2, y, z), (-1, 0, 0))[0]
    # the bolt down its back: cream, edged with its own violet
    Z = [b(.03, .98), s(.86, .235), s(.76, .255), s(.70, .13), s(.735, .08), s(.645, -.04), s(.685, -.10), s(.655, -.26), s(.60, -.40)]; d, _ = d_line(M, Z, [.02, .05, .046, .05, .044, .046, .040, .034, .004]); t.mark(d - .024, el=.22, glow=.06); t.mark(d, c=CREAM); t.mark(both(d_slab(M, (1, 0, 0), 0, .035), np.where((P[:, 2] < .22) & (P[:, 2] > -.42) & (P[:, 1] > .62), 0, 1)), el=.22)
    H = [f(.045, 1.29), f(-.03, 1.225), f(.035, 1.205), f(-.012, 1.125)]; d, _ = d_line(P, H, [.022, .030, .026, .002]); t.mark(d - .018, el=.22); t.mark(d, c=CREAM); t.mark(d_line(M, [f(.15, 1.24), f(.17, 1.17)], [.022, .004]), el=.22)
    t.mark(d_ball(M, (0, .985, .62), (.10, .055, .16)), c=CREAM); t.mark(d_ball(M, (0, .44, .05), (.10, .08, .40)), c=CREAM, soft=.01, rough=.01)
    z = f; t.mark(d_line(M, curve([z(0, 1.02), z(0, 1.0), z(.03, .985), z(.058, 1.0)], 4), [.004, .005, .005, .002]), c=0x5a3050); t.mark(d_ball(M, z(0, .985), (.022, .016, .03)), c=0xc86a7a)
