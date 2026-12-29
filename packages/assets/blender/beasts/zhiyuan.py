"""掷猿 — a small ape with the hands of a large one: whatever is loose, it throws. Reference: design/s09_zhiyuan_tuanjia.webp"""
from forge import *
FUR, DARK, FACE, GOLD = 0x8c5040, 0x553634, 0xf5dfc4, 0xf4c85a

def make():
    m = Model('zhiyuan', voxel=.028, faces=6200); F = dict(c=FUR, fuzz=.4)
    m.bone('root', None, (0, .52, -.24)).bone('spine', 'root', (0, .72, .06)).bone('head', 'spine', (0, .93, .22)); m.pair('ear', 'head', (.17, 1.03, .20)).pair('arm', 'spine', (.20, .76, .10)).pair('hand', 'armL', (.33, .44, .22)).pair('leg', 'root', (.12, .48, -.24)).pair('foot', 'legL', (.17, .24, -.22))
    for i, p in enumerate(((.52, -.42), (.52, -.68), (.76, -.86), (1.02, -.74))): m.bone(f'tail{i + 1}', f'tail{i}' if i else 'root', (0, *p))
    m.ball((0, .70, .07), (.195, .175, .175), 'spine', turn=(-.35, 0, 0), **F).ball((0, .54, -.20), (.155, .165, .165), 'root', **F).limb((0, .68, .02), (0, .56, -.18), .165, .145, 'spine', 'root', **F).ball((0, .62, .12), (.115, .175, .115), 'spine', turn=(-.35, 0, 0), c=0xe6c6a4, fuzz=.4).limb((0, .78, .14), (0, .90, .20), .12, .11, 'spine', 'head', **F).fuse(6)
    m.limb((.14, .77, .09), (.29, .50, .17), .092, .078, 'armL', 'handL', mirror=True, **F).limb((.29, .50, .17), (.345, .26, .27), .080, .092, 'handL', mirror=True, c=FUR, to=0x7a4034, fuzz=.4).limb((.345, .26, .27), (.355, .15, .31), .098, .110, 'handL', mirror=True, c=DARK)
    for x, z in ((-.080, .10), (-.026, .130), (.030, .130), (.084, .10)): m.put(tube('finger', [(.355 + x, .150, .31 + z * .45), (.358 + x * 1.15, .100, .315 + z * 1.05), (.360 + x * 1.2, .040, .30 + z * 1.12)], [.044, .042, .037], 10), 'handL', mirror=True, c=DARK, to=0x7a4c44)
    m.put(tube('thumb', [(.285, .160, .30), (.240, .105, .35), (.232, .040, .355)], [.040, .038, .034], 10), 'handL', mirror=True, c=DARK, to=0x7a4c44)
    m.limb((.10, .50, -.22), (.175, .28, -.13), .110, .082, 'legL', 'footL', mirror=True, **F).limb((.175, .28, -.13), (.18, .07, -.26), .072, .054, 'footL', mirror=True, c=FUR, to=DARK, fuzz=.3).ball((.185, .042, -.20), (.066, .042, .108), 'footL', mirror=True, c=DARK).fuse(3)
    T = curve([(0, .55, -.34), (0, .47, -.52), (0, .54, -.74), (0, .78, -.88), (0, 1.02, -.80), (0, 1.09, -.62), (0, .97, -.52), (0, .90, -.61)], 4); m.chain([tuple(p) for p in T], list(np.interp(np.linspace(0, 1, len(T)), [0, .15, .6, .82, 1], [.060, .050, .058, .066, .036])), ['root', 'tail1', 'tail2', 'tail3', 'tail4'], sub=1, f=lambda P, N: np.where(((P[:, 1] > .92) & (P[:, 2] > -.86))[:, None], rgb(FUR), rgb(FUR)), fuzz=.3).fuse(2)
    m.ball((0, 1.01, .23), (.190, .175, .175), 'head', **F).ball((0, .940, .325), (.150, .100, .110), 'head', c=FACE, ck=.007).ball((.072, 1.035, .325), (.086, .084, .082), 'head', mirror=True, c=FACE, ck=.007).ball((0, .925, .395), (.098, .064, .058), 'head', c=FACE, ck=.007).fuse(4)
    m.put(move(ear(.27, .27, deep=.26, lean=.0, round_=True, thick=.044), (.160, .985, .20), (1, .62, -.12), (.18, 0, 1)), 'earL', mirror=True, c=0xf0c8b4, name='ear')
    # hair: standing up behind, and one lock of gold
    m.tufts('head', [((.12, 1.13, .16), (.75, 1, -.35), .17), ((.06, 1.17, .16), (.35, 1, -.4), .19), ((.16, 1.05, .08), (1, .35, -.9), .18), ((.10, 1.08, .06), (.55, .55, -1), .20), ((0, 1.10, .05), (0, .55, -1), .22), ((.15, .93, .12), (1, -.25, -.7), .16), ((.09, .96, .06), (.6, -.1, -1), .18)], .062, .040, c=FUR, to=0x7c3e2e, fuzz=.3)
    m.tufts('spine', [((0, .84, .27), (0, -.9, .75), .17), ((.055, .80, .25), (.35, -1, .7), .15), ((0, .74, .26), (0, -1, .5), .16)], .058, .030, c=0xf0d6b6, to=0xe0bc98, fuzz=.4); m.tufts('handL', [((.36, .34, .17), (.5, .3, -1), .13), ((.42, .32, .26), (1, .3, -.3), .12)], .05, .03, c=FUR, fuzz=.3); m.tufts('legL', [((.20, .32, -.20), (.5, .1, -1), .12)], .05, .03, c=FUR, fuzz=.3)
    for pts, w in (([(.015, 1.165, .29), (.03, 1.27, .24), (-.02, 1.39, .13), (.045, 1.50, .06)], .062), ([(-.04, 1.165, .27), (-.055, 1.255, .20), (-.02, 1.33, .09)], .050), ([(.055, 1.15, .26), (.08, 1.23, .18), (.05, 1.30, .07)], .046)): m.put(spike(pts, w, w * .72, up=(0, 0, 1), root=.75, belly=.28, blunt=1.3), 'head', el=.42, elTo=.80, along=(pts[0], pts[-1]), gloss=.25)
    # cuffs of beaten gold
    a, d = np.array([.338, .285, .255]), unit((.10, -1, .32)); n = 16
    m.put(sheet(lambda u, v: (lambda x, y, z: a + (x * cos(u * TAU) + y * sin(u * TAU)) * (.104 + .020 * v) - z * (v - .3) * (.105 + .055 * abs(((u * 6) % 1) - .5) * 2))(*basis(d)), 48, 4, .026), 'handL', mirror=True, el=.45, elTo=.72, along=(a, a - d * .12), metal=.0, gloss=.6, sharp=.6, name='cuff')
    m.put(ball_mesh('nose', m.on((0, .962, 3), (0, 0, -1))[0] - [0, 0, .004], (.018, .012, .012), seg=10), 'head', c=0x9a5a48)
    m.look(.072, 1.030, (.041, .044), (.22, .05, 0), iris=(0x8a3a06, 0xffc83e), slant=.65, lid=.16, size=.98, lash=0x3c1e1c)
    for p, b, k in (((0, .92, -.14), 'spine', 1), ((.12, .86, -.06), 'spine', .9), ((0, .72, -.34), 'root', .9)): a, n = m.on(p, (0, -1, .35)); m.growth(b, a, n, k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; on = t.m.on; f = lambda x, y: on((x, y, 3), (0, 0, -1))[0]; e = dict(el=.70, glow=.03)
    # tail: gold from where it turns over
    q = P[:, 1:]; t.mark(np.where((P[:, 2] < -.44) & (P[:, 1] > .80), -(P[:, 2] + .79) - .25 * (P[:, 1] - 1.02), 1), el=.45, elTo=.78, along=((0, 1.1, -.8), (0, .9, -.56)), soft=.02)
    # a grin
    d = both(d_ball(M, f(0, .930), (.088, .052, .08)), d_over(M, (0, -1, .0), -.930)); t.mark(d - .005, c=0x6a3a30); t.mark(d, c=0xffffff); t.mark(np.where(d < 0, np.abs(((M[:, 0] / .022) + .5) % 1 - .5) * .022 - .0018, 1), c=0xd8c4bc); t.mark(d_line(M, [f(.084, .930), f(.100, .948)], [.004, .002]), c=0x6a3a30)
    # what is painted on its shoulders, its back, its great hands
    s = on((2, .73, .09), (-1, 0, 0)); t.mark(d_swirl(M, s[0], s[1], .105, 1.2, .017, 1, 2.2), **e); b = lambda x, y: on((x, y, -3), (0, 0, 1))[0]
    for L in ((b(.03, .80), b(.075, .74), b(.055, .66), b(.10, .60)), (b(.12, .82), b(.13, .74), b(.16, .68))): t.mark(d_line(M, curve(L, 5), [.004, .020, .016, .003]), **e)
    h = on((.36, .19, 3), (0, 0, -1)); t.mark(d_swirl(M, h[0], h[1], .070, 1.15, .012, -1, .6), **e)
    n = t.on('ear'); c = np.array([.160, .985, .20]) + unit((1, .62, -.12)) * .140; t.mark(np.where(n & (t.N[:, 2] < .1), -1, 1) * .01, c=FUR, on='ear'); t.mark(np.where(n & (t.N[:, 2] > .0), np.linalg.norm(M - c, axis=1) - .092, 1), c=0xe4948c, on='ear', soft=.012)
