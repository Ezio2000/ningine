"""蕈灵 — a shy toadstool: a cap that would take a jump, and somebody hiding under it. Reference: design/s07_xunling_hewa.webp"""
from forge import *
MILK, SHADE = 0xfaf2e4, 0xe2d3c8
C0, TILT = np.array([0, .81, -.07]), -.44

def cap_pt(a, k, y):
    p = np.array([sin(a) * k, y, cos(a) * k]); return C0 + [p[0], p[1] * cos(TILT) - p[2] * sin(TILT), p[1] * sin(TILT) + p[2] * cos(TILT)]
def make():
    m = Model('xunling', voxel=.028, faces=3600); m.two(.24, (.42, .0), (.56, .02), arm=(.13, .44, .10), elbow=(.10, .42, .19), x=.085, knee=.07); m.bone('cap', 'head', (0, .74, -.02)).pair('bud', 'head', (.17, .58, -.02))
    m.ball((0, .27, 0), (.225, .200, .215), 'root', c=MILK).ball((0, .44, .0), (.165, .13, .155), 'spine', c=MILK).fuse(7); m.ball((0, .625, .025), (.205, .175, .190), 'head', c=MILK).ball((0, .585, .06), (.190, .115, .165), 'head', c=MILK).limb((0, .68, -.01), (0, .82, -.04), .15, .17, 'head', 'cap', c=SHADE).fuse(6)
    m.limb((.085, .14, .0), (.095, .045, .012), .075, .066, 'legL', 'footL', mirror=True, c=MILK, elTo=.55, ease=1.6).ball((.096, .038, .022), (.072, .038, .080), 'footL', mirror=True, el=.55).fuse(4); m.limb((.15, .43, .06), (.085, .425, .185), .050, .060, 'armL', 'handL', mirror=True, c=MILK).ball((.066, .43, .205), (.062, .052, .058), 'handL', mirror=True, c=MILK).fuse(3)
    # the cap
    prof = [(0, .400), (.12, .392), (.26, .345), (.40, .255), (.50, .135), (.545, .02), (.555, -.055), (.535, -.090)]; rim = [(.535, -.090), (.515, -.075), (.40, -.005), (.24, .045), (.10, .06), (0, .06)]; n = 40
    top = lambda u, v: cap_pt(u * TAU, *[np.interp(v * (len(prof) - 1), range(len(prof)), [p[i] for p in prof]) for i in (0, 1)]); low = lambda u, v: cap_pt(-u * TAU, *[np.interp(v * (len(rim) - 1), range(len(rim)), [p[i] for p in rim]) for i in (0, 1)])
    def skin(f, nv, name): vs = [f(i / n, j / nv) for j in range(nv + 1) for i in range(n)]; o = obj(name, vs, [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(nv) for i in range(n)]); return o
    def close(a, b):
        bpy.ops.object.select_all(action='DESELECT'); a.select_set(True); b.select_set(True); bpy.context.view_layer.objects.active = a; bpy.ops.object.join(); import bmesh; q = bmesh.new(); q.from_mesh(a.data); bmesh.ops.remove_doubles(q, verts=q.verts, dist=2e-3); q.to_mesh(a.data); q.free(); return outward(a)
    m.put(close(skin(top, 12, 'cap'), skin(low, 7, 'low')), 'cap', el=.66, elTo=.0, along=(C0 + [0, .40, -.1], C0 + [0, .02, .1]), ease=.8, gloss=.35, name='cap', sharp=1.2)
    # the ring on its stalk, scalloped like a skirt
    m.put(sheet(lambda u, v: (sin(u * TAU) * (.13 + .15 * v ** .8), .545 - .11 * v ** 1.6 - .025 * abs(sin(u * TAU * 4)) * v, cos(u * TAU) * (.125 + .145 * v ** .8)), 40, 5, .03), 'spine', c=MILK, to=0xeadccb, along=((0, .55, 0), (0, .41, 0)))
    # two small ones at its temples
    for p, d, k in (((.165, .575, -.01), (1, .55, .05), 1.0),): 
        d = unit(d); e = np.array(p) + d * .115; m.put(tube('stalk', curve([p, np.array(p) + [.07, .0, 0], e], 5), np.linspace(.030, .024, 11), 8), 'budL', mirror=True, c=MILK); m.put(move(lathe([(0, .080), (.040, .072), (.074, .040), (.088, .0), (.082, -.014), (.045, -.004), (0, .0)], 16), e - [0, .005, 0], (.55, 1, .0)), 'budL', mirror=True, el=.55, elTo=.12, along=((0, .72, 0), (0, .60, 0)), gloss=.3, name='bud', sharp=1.2)
    m.look(.083, .630, (.047, .060), (.15, 0, 0), iris=(0x12582c, 0x9aee62), size=.98, slant=-.45, lid=.06, lash=0x3c3a30)
    for a, k, y, s in ((0, .16, .37, 1), (2.2, .30, .30, .9), (4.1, .30, .30, .9), (3.1, .42, .20, .9)): p = cap_pt(a, k, y); m.growth('cap', p, p - C0, s)
    m.brush = brush; return m

def brush(t):
    P, M = t.P, t.M; f = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]; cap = t.on('cap'); q = P - C0; loc = np.stack([q[:, 0], q[:, 1] * cos(TILT) + q[:, 2] * sin(TILT), -q[:, 1] * sin(TILT) + q[:, 2] * cos(TILT)], 1); r = np.hypot(loc[:, 0], loc[:, 2]); a = np.arctan2(loc[:, 0], loc[:, 2]); under = cap & (loc[:, 1] < .075) & (r < .528) & (t.N @ np.array([0, cos(TILT), sin(TILT)]) < .1)
    t.mark(np.where(cap & ~under & (loc[:, 1] < -.035), -1, 1) * .01, el=.90, on='cap'); t.mark(np.where(under, -1, 1) * .01, c=0xf1e6d8, on='cap'); g = np.abs(((a * 44 / TAU) % 1) - .5) * TAU / 44 * r; t.mark(np.where(under, g - .0055 - .004 * r, 1), c=0xc4b2b0, on='cap', k=.8)
    for az, el, s in ((.35, 1.02, .085), (-1.05, .62, .105), (1.25, .55, .090), (2.35, .80, .10), (-2.45, .55, .110), (3.6, .42, .070), (.15, .42, .055), (-.35, .62, .030), (1.9, .32, .045), (-1.75, .30, .050), (.75, .28, .032), (2.9, 1.15, .06), (-.95, .22, .028)):
        d = np.array([sin(az) * cos(el), sin(el), cos(az) * cos(el)]); c = d * [.52, .40, .52]; w = loc - c; w = w - (w @ d)[:, None] * d * .8; t.mark(np.where(cap & ~under & (loc[:, 1] > -.03), np.linalg.norm(w, axis=1) - s, 1), c=0xf8efdc, on='cap')
    b = t.on('bud'); e = np.array([.165, .575, -.01]) + unit((1, .55, .05)) * .115; n = unit((.55, 1, 0)); h = (M - e) @ n; t.mark(np.where(b & (h < .004), -1, 1) * .01, c=0xf1e6d8, on='bud'); t.mark(np.where(b & (h < .016) & (h > -.004), -1, 1) * .01, el=.9, on='bud')
    for d in ((.2, .9, .6), (.9, .6, .2), (.1, .7, -.8), (.7, .9, -.4), (.6, .5, .8)): d = unit(d); t.mark(np.linalg.norm(M - (e + d * .078), axis=1) - .021, c=0xf8efdc, on='bud')
    t.mark(d_ball(M, f(.135, .572), (.030, .016, .03)), c=0xf6a894, soft=.012, k=.7); o = d_ball(M, f(0, .562), (.014, .015, .03)); t.mark(o - .0035, c=0x7a4a40); t.mark(o, c=0xd87a72); t.mark(d_line(M, [f(.055, .715), f(.105, .700)], [.004, .002]), c=0x6a5a4a)
