"""Small things that live in a land and take no part in anything: a butterfly, a small bird, a fish. Each is made in pieces that are moved by whoever draws them (assets: nature/fauna.js) — a body, and one
wing, which is the right one: it lies flat, its hinge at the origin, and reaches out along +x; the left one is the same, turned over. Reference: games/lingye/design/b9_fauna.webp"""
from forge import *
from lands import _new

def _flat(l, w, way, y=0, **k): return move(leaf(l, w, cup=.02, curl=.02, point=.75, belly=.58, thick=.008, nu=8, nv=10), (0, y, 0), (1, 0, way), (0, 1, 0))
def make_moth_wing():
    """pale, to be tinted; its edge is dark whatever colour it is given"""
    m = _new('moth_wing', 128, .3, (200, 60))
    m.put(_flat(.25, .22, .42), c=0xfff2d8, to=0xffffff, along=((0, 0, 0), (.22, 0, .1))); m.put(_flat(.19, .19, -.62), c=0xfff2d8, to=0xffffff, along=((0, 0, 0), (.16, 0, -.1)))
    m.put(_flat(.268, .245, .42, -.006), c=0x6a4a40, to=0x6a4a40); m.put(_flat(.205, .212, -.62, -.006), c=0x6a4a40, to=0x6a4a40)
    m.put(orb((.185, .008, .085), (.022, .004, .022), None, 6), c=0xffffff, to=0xffffff, glow=.2); return m
def make_moth_body():
    m = _new('moth_body', 64, .3, (120, 40)); m.put(tube('b', [(0, 0, -.10), (0, .004, -.02), (0, .006, .07)], [.012, .024, .020], 6), c=0x5a4034, to=0x8a6a54, along=((0, 0, -.1), (0, 0, .08))); m.put(orb((0, .008, .095), (.024, .022, .024), None, 6), c=0x4a342c, to=0x6a5044)
    for s in (-1, 1): m.put(tube('a', [(s * .01, .02, .11), (s * .03, .05, .16), (s * .05, .055, .19)], [.004, .003, .005], 4), c=0x3a2620, to=0x3a2620)
    return m
def make_bird_body():
    """as round as an apple: brown above, cream below"""
    m = _new('bird_body', 256, .4, (520, 160)); B = dict(c=0xf6e6cc, to=0x9a6238, along=((0, .02, 0), (0, .20, -.02)))
    m.put(orb((0, .115, 0), (.105, .10, .125), None, 12), **B); m.put(orb((0, .185, .085), (.078, .074, .078), None, 10), c=0xf2dcc0, to=0x8a5630, along=((0, .13, .09), (0, .24, .06)))
    m.put(tube('k', [(0, .178, .15), (0, .172, .205)], [.022, .004], 6), c=0xf09a30, to=0xffc050); m.put(move(leaf(.15, .11, cup=.06, curl=.1, point=1.1, belly=.6, thick=.012, nu=4, nv=4), (0, .12, -.10), (0, .35, -1), (0, 1, 0)), c=0x7a4c2c, to=0x5a3824)
    for s in (-1, 1): m.put(orb((s * .050, .20, .135), (.012, .013, .010), None, 5), c=0x20181c, to=0x20181c); m.put(tube('l', [(s * .035, .04, .01), (s * .038, 0, .02), (s * .04, 0, .05)], [.008, .007, .006], 4), c=0xd88a3c, to=0xd88a3c)
    return m
def make_bird_wing():
    m = _new('bird_wing', 128, .3, (160, 50)); m.put(move(leaf(.27, .15, cup=.05, curl=.06, point=1.25, belly=.42, thick=.012, nu=4, nv=6), (0, 0, 0), (1, 0, -.22), (0, 1, 0)), c=0x9a6238, to=0x5e3a26, along=((0, 0, 0), (.26, 0, -.05))); return m
def make_minnow():
    """a small fat fish, its head toward +z: silver, with an orange saddle"""
    m = _new('minnow', 256, .4, (420, 130)); m.put(orb((0, 0, .02), (.062, .085, .19), None, 12), c=0xdcd6d0, to=0xffffff, along=((0, -.08, 0), (0, .08, 0))); m.put(orb((0, .035, .05), (.058, .062, .12), None, 10), c=0xf08030, to=0xffa850, along=((0, 0, 0), (0, .09, 0)))
    m.put(move(fan(.17, -.62, .62, folds=4, deep=.01, ragged=.2, inner=.02, thick=.01, nv=4), (0, 0, -.15), (0, 0, -1), (1, 0, 0)), c=0xf08a38, to=0xffe0c0, along=((0, 0, -.15), (0, 0, -.32)))
    m.put(move(leaf(.09, .10, cup=0, curl=.2, point=1.2, belly=.5, thick=.008, nu=3, nv=3), (0, .075, .0), (0, 1, -.6), (1, 0, 0)), c=0xf08a38, to=0xffd0a0)
    for s in (-1, 1): m.put(orb((s * .045, .02, .15), (.012, .014, .012), None, 5), c=0x20181c, to=0x20181c); m.put(move(leaf(.08, .06, cup=0, curl=.2, point=1.2, belly=.5, thick=.006, nu=2, nv=3), (s * .055, -.03, .06), (s, -.5, -.5), (0, 1, 0)), c=0xffffff, to=0xffe8d8)
    return m
