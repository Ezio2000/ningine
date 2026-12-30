"""荷蛙 — a great cheerful frog, all thigh and mouth, with a lotus leaf for a hat. Reference: design/s07_xunling_hewa.webp"""
from forge import *
SKIN, BACK, CREAM, TOE = 0xa8c687, 0x3f7d68, 0xfaf0e0, 0xd9e29a

def hat(a, r):
    w = cos(a * 5 + .8) * .055 * r ** 3 + cos(a * 3) * .03 * r ** 3; k = r * (.47 + .03 * cos(a * 5 + .8)); p = np.array([sin(a) * k, .045 * (1 - r ** 2) + w - .10 * r ** 4, cos(a) * k]); t = -.30; return np.array([p[0], 1.105 + p[1] * cos(t) - p[2] * sin(t), -.04 + p[1] * sin(t) + p[2] * cos(t)])
def make():
    m = Model('hewa', voxel=.029, faces=6400); J = dict(gloss=.10)
    m.bone('root', None, (0, .36, -.18)).bone('spine', 'root', (0, .52, .08)).bone('head', 'spine', (0, .74, .20)).bone('jaw', 'head', (0, .70, .24)).bone('hat', 'head', (0, 1.02, -.02)); m.pair('legF', 'spine', (.20, .54, .20)).pair('footF', 'legFL', (.26, .26, .28)).pair('legB', 'root', (.26, .36, -.20)).pair('shin', 'legBL', (.40, .30, .10)).pair('footB', 'shinL', (.38, .08, -.22))
    m.ball((0, .40, -.12), (.325, .325, .40), 'root', turn=(-.55, 0, 0), c=SKIN, **J).ball((0, .53, .10), (.315, .27, .30), 'spine', c=SKIN, **J).ball((0, .40, .06), (.255, .315, .275), 'spine', c=CREAM, ck=.02, **J).fuse(10)
    # forelegs: straight down, its weight on them
    m.limb((.20, .56, .20), (.265, .28, .29), .088, .070, 'legFL', 'footFL', mirror=True, c=SKIN, **J).limb((.265, .28, .29), (.27, .05, .34), .068, .052, 'footFL', mirror=True, c=SKIN, to=TOE, **J).ball((.272, .034, .37), (.066, .034, .075), 'footFL', mirror=True, c=TOE, **J)
    m.toes('footFL', (.272, .045, .37), ((-.75, .17), (-.05, .21), (.70, .17)), (.030, .022, .040), c=TOE, to=0xeef0b8, **J)
    # hind legs: folded, and ready to be anything but
    m.ball((.315, .33, -.10), (.155, .215, .275), 'legBL', turn=(-.25, .12, 0), mirror=True, c=BACK, **J).limb((.39, .26, .10), (.385, .10, -.22), .110, .066, 'shinL', 'footBL', mirror=True, c=0x5f9676, to=SKIN, **J).limb((.385, .075, -.22), (.42, .036, .06), .062, .050, 'footBL', mirror=True, c=SKIN, to=TOE, **J)
    m.toes('footBL', (.42, .045, .04), ((-.35, .22), (.18, .27), (.75, .22)), (.036, .025, .044), c=TOE, to=0xeef0b8, **J)
    m.fuse(2)
    m.ball((0, .875, .22), (.350, .170, .280), 'head', c=SKIN, **J).ball((0, .850, .40), (.285, .105, .175), 'head', c=SKIN, **J).ball((.225, .985, .30), (.125, .125, .125), 'head', mirror=True, c=SKIN, **J).fuse(5); m.ball((0, .690, .25), (.325, .125, .265), 'jaw', turn=(.10, 0, 0), c=CREAM, ck=.012, **J).fuse(2)
    m.ball((0, .765, .52), (.268, .052, .235), 'head', turn=(.10, 0, 0), cut=True).fuse(0)
    m.put(ball_mesh('tongue', (0, .724, .37), (.135, .022, .115), seg=14), 'jaw', c=0xf09aa0, gloss=.1)
    top = lambda u, v: hat(u * TAU, .02 + .98 * v); low = lambda u, v: hat(u * TAU, .02 + .97 * v) - [0, .026 + .015 * sin(v * pi), 0]
    m.put(sheet(top, 50, 9, .02), 'hat', c=0x3e8246, to=0x6cae54, along=((0, 1.2, -.3), (0, 1.1, .4)), gloss=.08, name='hat').put(sheet(low, 50, 6, .014), 'hat', c=0x2f6440).put(tube('rim', [hat(a, 1.0) for a in np.linspace(0, TAU, 81)], np.full(81, .013), 6), 'hat', c=0xa4d052)
    m.put(tube('stem', curve([(0, 1.11, -.04), (.01, 1.18, -.07), (.045, 1.26, -.10)], 5), [.030, .026, .025, .024, .024, .024, .024, .025, .027, .031, .034], 10), 'hat', c=0x5c9c48, to=0x86bc56)
    a = np.array([.225, .992, .30]); n = unit((.34, .10, 1)); m.eye(a + n * .1235, n, (.088, .088), iris=(0x6a4204, 0xffdc58), size=.98, lid=.02, slant=0, lash=0x2c3a26, white=0xfff2b0)
    for p, b, k in (((0, 2, -.30), 'root', 1), ((.12, 2, -.22), 'root', .9), ((0, 2, -.12), 'spine', 1)): q, n = m.on((p[0], .80, p[2] - .04), (0, -1, -.1)); m.growth(b, q, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; b = lambda x, y: on((x, y, -3), (0, 0, 1))[0]; s = lambda y, z: on((2, y, z), (-1, 0, 0))[0]
    back = np.where((P[:, 1] < .80) & (P[:, 1] > .10), P[:, 2] + .02 - (.62 - P[:, 1]) * -.35 - np.clip(M[:, 0] - .26, 0, 1) * 2.4 * (P[:, 2] > -.1), 1); t.mark(np.where(M[:, 0] < .36, back, 1), c=BACK, soft=.045)
    q = P - np.array([0, .765, .52]); q = np.stack([q[:, 0], q[:, 1] * cos(.10) + q[:, 2] * sin(.10), q[:, 2] * cos(.10) - q[:, 1] * sin(.10)], 1); mouth = d_ball(q, (0, 0, 0), (.268, .052, .235)); t.mark(np.where(q[:, 2] > -.24, mouth - .007, 1), c=0xb4505e); t.mark(np.where((q[:, 1] > .004) & (q[:, 2] > -.24), mouth - .007, 1), c=0x86353f)
    e = dict(el=.80, glow=.02)
    for y0, a in ((.60, .055), (.47, .06)): pts = [b(x, y0 + a * sin(x * 13 + 1.2) - abs(x) * .22) for x in np.linspace(0, .27, 9)]; t.mark(d_line(M, pts, [.020, .020, .017, .003]), **e)
    t.mark(d_line(M, curve([s(.50, -.22), s(.46, -.10), s(.50, .0), s(.42, .08)], 5), [.003, .018, .016, .003]), **e)
    h = t.on('hat'); q = P - np.array([0, 1.10, -.04]); a = np.arctan2(q[:, 0], q[:, 2] * 1.05); r = np.hypot(q[:, 0], q[:, 2]); f = np.abs(((a * 9 / TAU) % 1) - .5) * TAU / 9 * r; t.mark(np.where(h, f - (.0095 - .010 * r), 1), el=.74, on='hat'); t.mark(np.where(h, np.abs(np.abs(((a * 9 / TAU) % 1) - .5) - np.clip((r - .28) * 1.1, 0, .5)) * TAU / 9 * r - np.where(r > .28, .005, -1), 1), el=.74, on='hat')
    f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; t.mark(d_ball(M, f(.045, .915), (.012, .008, .03)), c=0x5c7c54)
