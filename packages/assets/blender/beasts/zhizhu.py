"""织蛛 — a jumping spider all of wool, with a ball of yarn for a belly; the thread it spins is a wire. Reference: design/s11_cixie_zhizhu.webp"""
from forge import *
CREAM, LILAC, GOLD, YARN = 0xfcf0e4, 0xc4a4ec, 0xf6cf72, 0xf6eef8
B, RB = np.array([0, .44, -.36]), .335

def make():
    m = Model('zhizhu', voxel=.030, faces=3800); m.bone('root', None, (0, .30, 0)).bone('head', 'root', (0, .36, .14)).bone('yarn', 'root', (0, .36, -.12)).bone('lock', 'head', (0, .60, .16)); F = dict(fuzz=.7)
    for i, (az, r) in enumerate(((.62, .30), (1.15, .30), (1.70, .29), (2.25, .28))): d = np.array([sin(az), 0, cos(az)]); m.pair(f'leg{i + 1}', 'root', (d[0] * .17, .24, .06 + d[2] * .17)).pair(f'tip{i + 1}', f'leg{i + 1}L', (d[0] * .32, .24, .06 + d[2] * .32))
    m.ball((0, .43, .16), (.270, .225, .225), 'head', c=CREAM, to=LILAC, ease=1.3, **F).ball((0, .27, .03), (.215, .145, .20), 'root', c=LILAC, **F).fuse(5); m.ball((.082, .285, .345), (.098, .098, .080), 'head', mirror=True, c=0xfff8f0, ck=.012, **F).fuse(2)
    m.put(ball_mesh('yarn', B, (RB, RB * .97, RB), seg=30), 'yarn', c=YARN, fuzz=.5, name='yarn')
    rng = np.random.RandomState(3); hoops = [(0, 1, 0.2), (.7, .7, .1), (-.7, .65, .3), (.2, .3, 1), (.9, .1, .5), (-.9, .2, .4), (.5, -.4, .8)]
    for i, ax in enumerate(hoops):
        x, y, z = basis(ax)
        for j in range(-2, 3): h = j * .030; r = math.sqrt(max(.01, RB ** 2 - h * h)) * 1.004; m.put(ring(B + z * h, z, r, .0145, 26, 4), 'yarn', c=0xffffff if (i + j) % 3 else 0xe9dcf0, fuzz=.5, far=0)
    g = dict(el=.55, gloss=.5, far=1); top = B + np.array([0, RB * .97, 0]) * 1.03; m.put(move(crystal(.055, .040, 4, tip=.5, waist=.6, edge=.004), top - [0, .005, 0], (0, 1, 0)), 'yarn', el=.6, gloss=.6)
    for k in range(5):
        a = k / 5 * TAU + .3; P0 = [B + unit(np.array([sin(a + s * .30) * sin(q), cos(q), cos(a + s * .30) * sin(q)])) * RB * 1.035 for s, q in ((0, .05), (1, .42), (.8, .80), (0, 1.15), (-.8, .80), (-1, .42), (0, .05))]; m.put(tube('gold', curve(P0, 5), np.full(31, .0095), 5), 'yarn', **g)
    m.put(tube('thread', curve([B + [.10, .20, -.27], B + [.20, .02, -.36], B + [.24, -.22, -.40], B + [.14, -.36, -.52], B + [.22, -.42, -.70], B + [.10, -.425, -.86]], 6), np.linspace(.012, .008, 31), 6), 'yarn', c=0xfffaf0, elTo=.9, fuzz=.4)
    # fur, in points, all about its face
    T = lambda b, rows, w=.075, **k: m.tufts(b, rows, w, .045, c=k.pop('c', CREAM), to=k.pop('to', LILAC), fuzz=.7, **k)
    T('head', [((.25, .47, .14), (1, .1, -.35), .15), ((.25, .40, .16), (1, -.35, -.25), .16), ((.22, .33, .20), (.9, -.8, .1), .15), ((.23, .54, .10), (.9, .5, -.5), .14), ((.17, .60, .08), (.6, .8, -.7), .14), ((.20, .50, .0), (.8, .15, -1), .16), ((.14, .60, .0), (.45, .6, -1), .16), ((0, .62, .02), (0, .6, -1), .16), ((.20, .40, -.02), (.8, -.3, -1), .16)]); T('head', [((.12, .225, .37), (.55, -1, .25), .13), ((.065, .21, .385), (.1, -1, .3), .13), ((.15, .28, .37), (1, -.6, .3), .10)], .060, to=0xf2e2d8)
    for i, (az, r) in enumerate(((.62, .30), (1.15, .30), (1.70, .29), (2.25, .28))):
        d = np.array([sin(az), 0, cos(az)]); at = lambda k, y: np.array([0, y, .06]) + d * k; m.put(clump([(at(.20, .25), .085), (at(.29, .29), .098), (at(.36, .24), .092), (at(.40, .165), .075)], .026, 4, .03), [f'leg{i + 1}L', f'tip{i + 1}L'], mirror=True, f=lambda P, N: rgb(CREAM) + (rgb(LILAC) - rgb(CREAM)) * smooth(.34, .19, P[:, 1] + (fbm(P, 22, 2) - .5) * .10)[:, None], fuzz=.7)
        m.put(spike([at(.375, .20), at(.425, .11), at(.435, .0)], .066, .062, root=1, belly=.05, blunt=1.7, seg=10), f'tip{i + 1}L', mirror=True, c=LILAC, elTo=.62, ease=.7, along=(at(.40, .16), at(.43, .02)), fuzz=.3); x = np.cross(d, [0, 1, 0]); T(f'tip{i + 1}L', [(at(.41, .17) + x * .05, d * .4 + x * .5 - [0, 1, 0], .10), (at(.44, .17), d * .8 - [0, 1, 0], .11), (at(.41, .17) - x * .05, d * .4 - x * .5 - [0, 1, 0], .10)], .050, c=LILAC, to=0xe6b8c0)
    m.put(spike([(0, .60, .20), (.0, .74, .20), (-.03, .87, .12), (-.10, .95, .05)], .062, .040, up=(0, 0, 1), root=.8, belly=.3, blunt=1.2), 'lock', c=CREAM, elTo=None, to=LILAC, fuzz=.5).put(spike([(.03, .60, .19), (.07, .69, .18), (.12, .74, .10)], .042, .028, up=(0, 0, 1), root=.8, belly=.3), 'lock', c=CREAM, to=LILAC, fuzz=.5).put(spike([(-.03, .61, .19), (-.08, .67, .19), (-.11, .73, .13)], .038, .026, up=(0, 0, 1), root=.8, belly=.3), 'lock', c=CREAM, to=LILAC, fuzz=.5)
    m.look(.100, .425, (.082, .086), (.08, -.02, 0), iris=(0x2c1458, 0xa86ae0), bead=True, lid=.0, size=1.0, lash=0x3a2450); m.look(.205, .555, (.036, .036), (.3, .2, 0), iris=(0x2c1458, 0xa86ae0), bead=True, lid=.0, size=1.0, lash=0x3a2450)
    for d, k in (((0, 1, -.5), 1), ((.7, .6, -.4), .9), ((0, .4, -1), .9)): m.growth('yarn', B + unit(d) * RB * 1.03, d, k, mirror=d[0] > 0)
    m.brush = brush; return m

def brush(t):
    P, M = t.P, t.M; q = P - B; k = t.on('yarn'); a = np.arctan2(q @ unit((.6, .5, .6)), q @ unit((-.6, .8, -.1))); s = np.abs(((np.arcsin(np.clip(q @ unit((.3, .2, -.9)) / RB, -1, 1)) * 14) % 1) - .5); t.mark(np.where(k, s * .05 - .006, 1), c=0xdccbe6, on='yarn', k=.7)
    f = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]; t.mark(d_line(M, [f(0, .335), f(.016, .322), f(.034, .330)], [.004, .004, .002]), c=0x8a6a94)
