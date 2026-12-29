"""磁蟹 — a crab of lodestone, with a magnet for each claw. Reference: design/s11_cixie_zhizhu.webp"""
from forge import *
NAVY, NIGHT, BONE, STEEL = 0x3c4066, 0x2c2e4c, 0xeadfd8, 0xd8d6e2

def make():
    m = Model('cixie', voxel=.026, faces=3000); m.bone('root', None, (0, .34, 0)).bone('spine', 'root', (0, .42, 0)).bone('head', 'spine', (0, .44, .26)).pair('eye', 'head', (.085, .44, .30)).pair('arm', 'spine', (.22, .36, .22)).pair('claw', 'armL', (.30, .33, .42))
    for i, z in enumerate((.13, -.04, -.21)): m.pair(f'leg{i + 1}', 'root', (.27, .34, z)).pair(f'tip{i + 1}', f'leg{i + 1}L', (.42, .36, z - .01 - i * .03))
    m.ball((0, .345, .0), (.335, .125, .265), 'spine', c=BONE).ball((0, .36, .20), (.20, .095, .11), 'spine', c=BONE).fuse(3)
    m.limb((.20, .345, .20), (.330, .325, .44), .066, .056, 'armL', 'clawL', mirror=True, el=.45, gloss=.5).fuse(2)
    # the shell
    n = 44
    def top(u, v): a = u * TAU; k = v; rx, rz = .475, .355; r = k * (1 + .035 * cos(a * 2) - .02 * cos(a * 5)); return (sin(a) * rx * r, .405 + .235 * (1 - k ** 2.3) - .018 * k * cos(a * 6) * k ** 3, cos(a) * rz * r - .02 + .02 * k)
    prof = lambda u, v: top(u, min(v / .92, 1)) if v < .92 else (np.array(top(u, 1)) * [.90, 1, .90] + [0, -.045, 0]); vs = [prof(i / n, j / 13) for j in range(14) for i in range(n)]; o = obj('shell', vs + [(0, .37, 0)], [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(13) for i in range(n)] + [(13 * n + i, 13 * n + (i + 1) % n, 14 * n) for i in range(n)])
    import bmesh; b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-3); b.to_mesh(o.data); b.free(); m.put(outward(o), 'spine', c=NAVY, gloss=.7, name='shell', sharp=1.1)
    m.put(tube('rim', [np.array(top(a, 1)) + [0, -.008, 0] for a in np.linspace(0, 1, 61)], np.full(61, .019), 8), 'spine', el=.48, gloss=.6)
    for p, s, t_, sd in (((.02, .635, -.07), (.062, .105, .062), (.12, .5, .10), 1), ((-.15, .60, -.02), (.052, .052, .052), (.5, .2, .5), 2), ((.17, .585, -.05), (.048, .048, .048), (.3, .9, -.5), 3), ((-.05, .625, .06), (.042, .038, .042), (.4, .4, .2), 4), ((.12, .575, -.19), (.036, .036, .036), (.7, .1, .3), 5), ((-.16, .565, -.18), (.040, .040, .040), (.2, .7, .6), 6)): m.put(move(stone(s, sd, .10, .03, flat=True), p, turn=t_), 'spine', c=0x3a3a58, el=None, gloss=.55, edge=1.0, sharp=.3)
    # magnets: a horseshoe each
    c = np.array([.385, .285, .63]); H = .150; path = [(c[0] - .02, c[1] + H, c[2] + .22), (c[0] - .02, c[1] + H, c[2] + .10)] + [(c[0] - .02, c[1] + cos(a) * H, c[2] - sin(a) * H) for a in np.linspace(0, pi, 11)] + [(c[0] - .02, c[1] - H, c[2] + .10), (c[0] - .02, c[1] - H, c[2] + .22)]
    def bar(pts, w, h, name):
        P = np.array(pts, float); T, X, Y = frames(P, (1, 0, 0)); vs = []
        for p, x, y in zip(P, X, Y):
            for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): vs.append(p + x * sx * h + y * sy * w)
        k = len(P); fs = [(i * 4 + j, i * 4 + (j + 1) % 4, i * 4 + 4 + (j + 1) % 4, i * 4 + 4 + j) for i in range(k - 1) for j in range(4)] + [(3, 2, 1, 0), (4 * k - 4, 4 * k - 3, 4 * k - 2, 4 * k - 1)]; return bake(outward(obj(name, vs, fs)), ('BEVEL', dict(width=.012, segments=2, limit_method='ANGLE', angle_limit=.9, material=1)))
    m.put(bar(path, .076, .064, 'magnet'), 'clawL', mirror=True, c=NAVY, gloss=.55, edge=.3, sharp=.6, name='magnet')
    # legs like claws of glass
    for i, z in enumerate((.13, -.04, -.21)): a, b, e = np.array([.29, .335, z]), np.array([.455 - i * .01, .40, z - .02 - i * .035]), np.array([.57 - i * .025, .0, z - .01 - i * .065]); m.put(orb(a, .052, None, 12), f'leg{i + 1}L', mirror=True, c=NIGHT, gloss=.5).put(spike([a, lerp(a, b, .6) + [0, .03, 0], b], .050, .048, root=.8, belly=.6, blunt=8, seg=10), f'leg{i + 1}L', mirror=True, c=NAVY, gloss=.7).put(spike([b + [-.03, .02, 0], b + (e - b) * .35 + [.045, .02, 0], b + (e - b) * .72 + [.03, 0, 0], e], .062, .056, root=.65, belly=.28, blunt=1.25, seg=10), f'tip{i + 1}L', mirror=True, c=NAVY, elTo=.62, ease=1.8, gloss=.75)
    # eyes on stalks
    m.put(tube('stalk', [(.075, .415, .275), (.088, .475, .315), (.092, .52, .325)], [.024, .021, .022], 10), 'eyeL', mirror=True, c=BONE).put(ball_mesh('eye', (.098, .580, .33), (.060, .084, .056), seg=20), 'eyeL', mirror=True, c=0x2a1a10, gloss=.6)
    m.eye((.101, .580, .386), (.10, .02, 1), (.057, .080), iris=(0x1c1008, 0xffc83e), bead=True, lid=.0, size=1.0, lash=0x2c2030)
    for p, k in (((0, .64, .10), .8), ((.24, .56, .02), .8), ((0, .60, -.24), .9)): m.growth('spine', p, (p[0], .6, p[2]), k, mirror=p[0] > 0)
    m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P; e = dict(el=.60, glow=.05)
    # lines of force on the shell: rings about each pole
    for c, R in (((0, .52, .40), (.17, .27, .37, .47)), ((0, .52, -.44), (.13, .23, .33)), ((.52, .45, -.02), (.16, .27))): d = np.linalg.norm(M - np.array(c), axis=1); [t.mark(np.abs(d - r) - .0085, on='shell', **e) for r in R]
    c = np.array([.385, .285, .63]); k = t.on('magnet'); t.mark(np.where(k & (P[:, 2] > c[2] + .095), -1, 1) * .01, c=STEEL, on='magnet'); t.mark(np.where(k & (P[:, 2] > c[2] + .095), .11 + c[2] - P[:, 2], 1), c=0xf2f0f6, on='magnet', k=.5); q = np.hypot(P[:, 1] - c[1], P[:, 2] - c[2]); t.mark(np.where(k & (P[:, 2] < c[2] + .02) & (np.abs(M[:, 0] - c[0] + .02) > .056), np.abs(q - .172) - .010, 1), on='magnet', **e)
