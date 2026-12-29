"""雨蓬 — a jellyfish under a lotus leaf, and it is always raining from the leaf. It never touches the ground: its foot (y = 0) is where its ribbons end. Reference: design/s02_paoni_yupeng.webp"""
from forge import *

TIP = .34   # (it wears the leaf back from its face)
def leaf_at(a, r):
    """the leaf: a parasol with eight slack ribs, one lip of it drooping"""
    rib = cos(a * 6 + .5); y = 1.52 - .10 * r ** 1.2 - .30 * r ** 2.6 * (1 + .10 * rib) - .05 * r ** 3 * cos(a * 2 + .6); k = r * (.60 + .035 * rib * r ** 2); p = np.array([sin(a) * k, y - 1.40, cos(a) * k]); return np.array([p[0], 1.42 + p[1] * cos(TIP) + p[2] * sin(TIP), p[2] * cos(TIP) - p[1] * sin(TIP) - .05])
def make():
    m = Model('yupeng', voxel=.026, faces=4200); J = dict(gel=.85, gloss=.5)
    m.bone('root', None, (0, 1.05, 0)).bone('head', 'root', (0, 1.10, 0)).bone('leaf', 'root', (0, 1.36, 0)).bone('stem', 'leaf', (0, 1.52, 0))
    for i in range(6): a = (i + .5) / 6 * TAU; m.bone(f'arm{i}', 'root', (sin(a) * .13, .93, cos(a) * .13)).bone(f'mid{i}', f'arm{i}', (sin(a) * .19, .62, cos(a) * .19)).bone(f'tip{i}', f'mid{i}', (sin(a) * .22, .32, cos(a) * .22))
    m.ball((0, 1.12, .06), (.29, .25, .28), 'root', c=0x8396ee, to=0xcfeefc, along=((0, 1.34, 0), (0, .90, 0)), **J).ball((0, .98, .05), (.245, .115, .24), 'root', c=0xbfe6fb, **J).fuse(6)
    # the leaf, above and below: two sheets, for it has two colours
    top = lambda u, v: leaf_at(u * TAU, .02 + .98 * v); low = lambda u, v: leaf_at(u * TAU, .02 + .97 * v) - [0, .024 + .02 * sin(v * pi), 0]
    m.put(sheet(top, 48, 9, .02), 'leaf', el=.44, elTo=.04, along=((0, 1.45, .35), (0, 1.25, -.60)), gloss=.25, gel=.12, name='leaf').put(sheet(low, 48, 7, .012), 'leaf', el=.02, gel=.3, name='under')
    m.put(tube('rim', [leaf_at(a, 1.0) for a in np.linspace(0, TAU, 73)], np.full(73, .0125), 6), 'leaf', c=0xf4d488, metal=.7)
    m.put(tube('stem', curve([(0, 1.50, -.09), (0, 1.60, -.12), (.05, 1.70, -.14), (.15, 1.725, -.14), (.205, 1.66, -.13)], 6), np.interp(np.linspace(0, 1, 25), [0, .15, .7, 1], [.050, .026, .024, .016]), 9), 'stem', c=0xf4d488, metal=.7).put(move(lathe([(0, 0), (.040, .035), (.047, .065), (.036, .10), (.012, .145), (0, .165)], 14), (.205, 1.52, -.13)), 'stem', el=.55, elTo=1.0, gel=.9, gloss=.9)
    for i in range(9):   # drops that hang from its rim
        a = (i + .25) / 9 * TAU; p = leaf_at(a, 1.0); s = .75 + .4 * ((i * 5) % 3) / 2; m.put(move(lathe([(0, 0), (.026, .024), (.030, .044), (.022, .07), (.006, .105), (0, .115)], 10), p - [0, .125 * s, 0], size=s), 'leaf', el=.55, elTo=1.0, gel=.9, gloss=.9, far=1)
    # ribbons: they twist as they fall
    for i in range(6):
        a = (i + .5) / 6 * TAU; w = .062 + .012 * (i % 2); L = .86 + .08 * ((i * 2) % 3); o = np.array([sin(a), 0, cos(a)]); t = np.array([cos(a), 0, -sin(a)])
        def rib(u, v, a=a, w=w, L=L, o=o, t=t, i=i): r = .12 + .13 * sin(v * 2.6 + i) * v + .10 * v; g = 1.5 * sin(v * 3.6 + i * 1.7) * min(1, v * 2); k = w * (.75 + .5 * sin(v * pi * .9)) * (1 - max(0, v - .72) / .28) ** .8; c = o * r + [0, .95 - L * v, 0] + t * .10 * sin(v * 4 + i * 2) * v; return c + (t * cos(g) + o * sin(g)) * (u - .5) * 2 * k
        m.put(sheet(rib, 4, 16, .014), [f'arm{i}', f'mid{i}', f'tip{i}'], f=lambda P, N: rgb(0x9f9cf2) + (rgb(0xbaf7e4) - rgb(0x9f9cf2)) * smooth(.85, .15, P[:, 1:2]), gel=.85, gloss=.4)
    m.look(.120, 1.105, (.054, .068), (.05, 0, 0), iris=(0x1a3488, 0x5a9cff), bead=True, lash=0x22305c)
    for a, k in ((0, 1), (2.1, .9), (4.2, .9)): p = leaf_at(a, .45); m.growth('leaf', p, (sin(a) * .5, 1, cos(a) * .5), k)
    m.brush = brush; return m

def brush(t):
    P, M = t.P, t.M; on = t.m.on; f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; a = np.arctan2(P[:, 0], P[:, 2] + .08); r = np.hypot(P[:, 0], P[:, 2] + .08) / .6
    # veins of gold: from the stem to the rim, parting once on the way
    q = (a * 7 / TAU) % 1 - .5; d = np.abs(q) * TAU / 7 * r * .6; fork = np.abs(np.abs(q) - np.clip((r - .42) * .42, 0, .5)) * TAU / 7 * r * .6; w = .0105 - .005 * r; t.mark(np.minimum(d - w, np.where(r > .42, fork - w * .8, 1)), c=0xf4d488, on='leaf'); t.mark(np.abs(r - .02) * .6 - .03, c=0xf4d488, on='leaf')
    t.mark(np.where(np.abs(((a * 10 / TAU) % 1) - .5) * 2 < smooth(.92, 1.02, P[:, 1]) * 1.4 - .12, 1, -1) * .008 + np.where(P[:, 1] < 1.04, 0, 1), c=0xe4faff, k=.8)   # a scalloped hem of light on its bell
    t.mark(d_line(M, curve([f(0, 1.02), f(.02, 1.017), f(.036, 1.028)], 4), [.004, .004, .002]), c=0x4a5cb0); t.mark(d_ball(M, f(.17, 1.03), (.026, .015, .03)), c=0xf0a8d0, soft=.012, k=.55)
