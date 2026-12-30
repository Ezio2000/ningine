"""Things that lie about in the wild and take part in what happens there: they burn, freeze, conduct, roll, and are thrown. Reference: design/r1…r7"""
from forge import *

def _new(name, size=512, ao=.5, least=(900, 300)): m = Model(name, size=size); m.aoDist = ao; m.shade = .6; m.least = least; return m
ROCK, LIT, MOSS = 0x8d8592, 0xb9b0b8, 0x86a83c
def _moss(k=.62, f=6, on='rock', c=MOSS):
    """moss, where a stone lies open to the sky"""
    def b(t): s = noise(t.P, f, 3) * .55 + noise(t.P, f * 3.1, 5) * .25 + np.clip(t.N[:, 1], -.3, 1) * .55; t.mark(np.where(t.on(on), k + .12 - s, 1), c=0x5f8630, on=on, soft=.05); t.mark(np.where(t.on(on), k + .20 - s, 1), c=c, on=on, soft=.06)
    return b
def make_seed():
    """草种: a pod, swollen and ready"""
    m = _new('seed'); m.put(lathe([(0, 0), (.10, .012), (.185, .075), (.205, .16), (.165, .255), (.085, .325), (.03, .36), (0, .365)], 18), c=0x3f8f3a, to=0xb6e65a, along=((0, 0, 0), (0, .36, 0)), gloss=.75, gel=.3, glow=.12, name='pod')
    for i in range(5): a = i / 5 * TAU; p = np.array([sin(a) * .10, .02, cos(a) * .10]); m.put(move(leaf(.32, .17, cup=.30, curl=-.35, point=1.5, belly=.42, thick=.022), p, (sin(a) * .72, 1, cos(a) * .72), (-sin(a), .3, -cos(a))), c=0x2f7a3c, to=0x86c848, along=((0, 0, 0), (0, .30, 0)), gloss=.3)
    m.put(spike([(0, .35, 0), (.015, .44, 0), (.07, .49, .01), (.10, .46, .015)], .022, .020, root=1, belly=.05), c=0x6fb440, to=0xd8f07a)
    m.brush = lambda t: t.mark(np.where(t.on('pod'), np.abs(((np.arctan2(t.P[:, 0], t.P[:, 2]) * 5 / TAU) % 1) - .5) * .25 - .012, 1), c=0xe6fa9a, on='pod', glow=.25, k=.8); return m
def make_gem():
    """晶石: an element that has set, in a bed of rock"""
    m = _new('gem'); m.put(move(crystal(.46, .165, 6, tip=.40, waist=.60, mid=.34, skew=.15, edge=.012), (0, .02, 0), (.12, 1, .05)), el=.25, elTo=.92, along=((0, .02, 0), (.05, .46, 0)), gloss=.85, gel=.35, glow=.10, edge=.7, sharp=.35)
    for x, z, h, r, d in ((.13, .03, .25, .078, (.7, 1, .2)), (-.13, .02, .22, .070, (-.8, 1, .1)), (.02, .14, .19, .060, (.1, 1, .9)), (-.02, -.13, .21, .062, (-.1, 1, -.8))): m.put(move(crystal(h, r, 6, tip=.40, waist=.62, mid=.34, edge=.008), (x, .0, z), d), el=.20, elTo=.85, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.85, gel=.35, glow=.08, edge=.7, sharp=.35)
    for i in range(7): a = i / 7 * TAU; m.put(move(stone((.075, .055, .065), 40 + i, .4, .14), (sin(a) * .165, .03, cos(a) * .165), turn=(.2, a, .1)), c=0x877d86, to=0xb0a6aa, edge=.4, sharp=.5)
    return m
def make_bamboo():
    """竹丛: a clump of bamboo, taller than anybody"""
    m = _new('bamboo', 1024, .8, (2600, 700)); rng = np.random.RandomState(4)
    for i, (x, z, h, r, lx, lz) in enumerate(((0, 0, 2.7, .062, .10, .0), (.24, .10, 2.3, .055, .34, .12), (-.24, .06, 2.45, .056, -.30, .05), (.08, -.25, 2.1, .052, .05, -.35), (-.10, .27, 1.9, .050, -.12, .34), (.30, -.16, 1.55, .044, .45, -.2))):
        n = int(h / .30); Q = curve([(x, -.05, z), (x + lx * .2, h * .4, z + lz * .2), (x + lx, h, z + lz)], 5 * n // 2); k = np.linspace(0, n, len(Q)); R = r * np.linspace(1, .55, len(Q)) * (1 + .22 * np.exp(-((((k + .5) % 1) - .5) / .06) ** 2)); m.put(tube('cane', Q, R, 9), f=lambda P, N, Q=Q, n=n: np.where((np.abs(((d_line(P, Q, 0.0)[1] * n + .5) % 1) - .5) < .055)[:, None], rgb(0x4a8436), rgb(0x86bc48) + (rgb(0xb4d864) - rgb(0x86bc48)) * np.clip(P[:, 1:2] / 2.4, 0, 1)), gloss=.35)
        for j in range(9 if h > 2 else 6): q = Q[int(len(Q) * rng.uniform(.52, .99))]; a = rng.uniform(0, TAU); d = unit((sin(a), rng.uniform(-.15, .45), cos(a))); l = rng.uniform(.34, .50); m.put(move(leaf(l, .075, cup=.2, curl=.42, point=1.3, belly=.28, thick=.012, nu=3, nv=6), q, d, (0, 1, 0)), c=0x4c9434, to=0xa4d452, along=(q, q + d * l), far=[2, 1, 0][j % 3])
    for x, z, h, r in ((.16, .30, .42, .10), (-.32, -.16, .34, .09), (.38, .06, .28, .08)): m.put(move(lathe([(0, -.03), (r * .85, -.02), (r, h * .2), (r * .85, h * .55), (r * .45, h * .85), (0, h)], 12), (x, 0, z), (x * .4, 1, z * .4)), c=0x9cc24c, to=0x4c8a34, far=1)
    return m
def make_pillar():
    """石柱: what a stone lion calls out of the ground: six-sided, banded, with amber in its seams"""
    m = _new('pillar', 512, .6); hexa = lambda r, h, y: move(lathe([(0, 0), (r * 1.0, 0), (r * 1.0, h * .06), (r, h * .94), (r * .93, h), (0, h)], 6), (0, y, 0))
    for r, h, y in ((.52, .50, -.10), (.44, 1.25, .38), (.52, .26, 1.60), (.40, .42, 1.84), (.46, .16, 2.22)): m.put(hexa(r, h, y), c=0x857a84, to=0xb0a6aa, along=((0, 0, 0), (0, 2.4, 0)), sharp=.4, name='rock')
    for i in range(6): a = (i + .5) / 6 * TAU; m.put(move(crystal(.30, .045, 4, waist=.4, mid=.5, flat=.5, edge=.006), (sin(a) * .385, .62, cos(a) * .385), (0, 1, 0), (sin(a), 0, cos(a))), c=0xe8981c, to=0xffe28a, along=((0, .6, 0), (0, .95, 0)), glow=.35, gloss=.7, sharp=.35, far=1)
    for i in range(8): a = i / 8 * TAU + .2; m.put(move(peak(.36, .15, 60 + i, 6, (sin(a) * .5, cos(a) * .5)), (sin(a) * .52, -.03, cos(a) * .52)), c=0x7c7078, to=0xa69ca2, edge=.4, sharp=.5)
    def brush(t):
        k = t.on('rock'); a = np.arctan2(t.P[:, 0], t.P[:, 2]); 
        for y in (.44, 1.56, 2.24): t.mark(np.where(k, np.abs(t.P[:, 1] - y) - .018, 1), c=0xf2b83c, glow=.35, on='rock')
        q = np.abs(((a * 6 / TAU) % 1) - .5) * TAU / 6 * .42; w = np.maximum(np.abs(q - .10) - .010, np.abs(t.P[:, 1] - 1.18) - .22); t.mark(np.where(k, w, 1), c=0x6a5f6a, on='rock'); t.mark(np.where(k, np.maximum(np.maximum(q - .11, np.abs(np.abs(t.P[:, 1] - 1.18) - .21) - .010), np.abs(t.P[:, 1] - 1.18) - .23), 1), c=0x6a5f6a, on='rock')
    m.brush = brush; return m
def make_snowball():
    m = _new('snowball', 256); rng = np.random.RandomState(2); m.put(clump([((0, .24, 0), .225)] + [(np.array([0, .24, 0]) + unit(rng.normal(size=3)) * .19, rng.uniform(.05, .09)) for _ in range(22)], .030, 2), f=lambda P, N: rgb(0xc2ccf4) + (rgb(0xffffff) - rgb(0xc2ccf4)) * smooth(-.7, .4, N[:, 1:2]), fuzz=.7); return m
def make_quill():
    """one spine of a chestnut's husk, flying"""
    m = _new('quill', 256); m.put(spike([(0, 0, -.22), (0, 0, .0), (0, 0, .30)], .032, .032, root=.4, belly=.25, blunt=1.1, seg=7), c=0xb4c44c, to=0x8c4e2c, along=((0, 0, -.2), (0, 0, .3))); return m
def make_firebloom():
    """焰花: a flower that has never been out"""
    m = _new('firebloom', 512); S = curve([(0, -.05, 0), (.03, .22, .0), (-.02, .42, .02), (0, .58, 0)], 5); m.put(tube('stem', S, np.linspace(.050, .034, len(S)), 8), c=0x4a2a24, to=0x8a3a26)
    for i in range(5): a = i / 5 * TAU + .3; d = unit((sin(a), .30, cos(a))); m.put(move(leaf(.44, .15, cup=.25, curl=.55, point=1.35, belly=.35, thick=.020), (sin(a) * .03, .06, cos(a) * .03), d, (0, 1, 0)), c=0x5a2c26, to=0xc8482a, along=((0, 0, 0), d * .44))
    for r, n, h, w, t, c, c2 in ((.02, 6, .44, .23, .85, 0xc4281a, 0xff7a2a), (.01, 5, .38, .19, .45, 0xe8501e, 0xffb648)):
        for i in range(n): a = i / n * TAU + r * 30; d = unit((sin(a) * t, 1, cos(a) * t)); p = np.array([sin(a) * .04, .54, cos(a) * .04]); m.put(move(leaf(h, w, cup=.22, curl=.30, point=1.4, belly=.42, thick=.020), p, d, (-sin(a) * .3, .3, -cos(a) * .3) if t < .6 else (0, 1, 0)), c=c, to=c2, along=(p, p + d * h), glow=.10, glowTo=.40, gloss=.3)
    m.put(orb((0, .70, 0), (.085, .11, .085), None, 14), c=0xffd24a, to=0xfff3b0, glow=.8)
    for i in range(6): a = i / 6 * TAU; m.put(spike([(sin(a) * .03, .74, cos(a) * .03), (sin(a) * .06, .86, cos(a) * .06), (sin(a) * .11, .93, cos(a) * .11)], .010, .010, root=1, belly=.8, blunt=6, seg=5), c=0xffe27a, glow=.6, far=0)
    for i in range(6): a = i / 6 * TAU + .4; m.put(move(stone((.12, .07, .10), 70 + i, .4, .14), (sin(a) * .22, .0, cos(a) * .22), turn=(.1, a, .1)), c=0x6a5a60, to=0x94868c, edge=.3, sharp=.5)
    return m
def make_spring():
    """泉眼: a ring of wet stones; the water in it stands a little higher than it should"""
    m = _new('spring', 512, .5)
    for i in range(11): a = i / 11 * TAU; k = 1 + .10 * sin(i * 2.7); m.put(move(stone((.21 * k, .15 * k, .17), 80 + i, .45, .13), (sin(a) * .72, .06, cos(a) * .72), turn=(.12 * sin(i), a, .1 * cos(i * 2))), c=0x7c8290, to=0xaeb2ba, edge=.3, sharp=.5, gloss=.25, name='rock')
    m.put(lathe([(.66, .02), (.60, .10), (.42, .16), (.20, .23), (.07, .30), (0, .315)], 28), c=0x2f8fe0, to=0xc8f6ff, along=((0, .02, 0), (0, .32, 0)), gel=.55, gloss=.9, name='water')
    for a, r, s in ((.6, .50, .20), (2.6, .46, .16), (4.4, .52, .18)): p = np.array([sin(a) * r, .150, cos(a) * r]); m.put(sheet(lambda u, v, p=p, s=s: p + [sin(u * 5.6 + a) * s * v, .02 * v * v, cos(u * 5.6 + a) * s * v], 18, 3, .016), c=0x3f8f4a, to=0x86c45a, along=(p, p + [s, 0, 0]), gloss=.4, far=1)
    m.brush = _moss(.72, 5); return m
def make_frostbloom():
    """霜晶: ice, growing out of a stone that will not get warm"""
    m = _new('frostbloom', 512, .5)
    for i, (x, z, h, r, d) in enumerate(((0, 0, 1.15, .17, (.05, 1, -.05)), (.20, .06, .80, .13, (.40, 1, .10)), (-.20, .05, .72, .125, (-.45, 1, .10)), (.05, .22, .56, .105, (.10, 1, .55)), (-.06, -.20, .66, .115, (-.10, 1, -.50)), (.30, -.14, .42, .080, (.8, 1, -.4)), (-.30, -.10, .38, .076, (-.9, 1, -.3)))): m.put(move(crystal(h, r, 6, tip=.34, waist=.70, mid=.28, skew=.2, edge=.012), (x, -.05, z), d), c=0x5f9ce8, to=0xf2fcff, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.85, gel=.40, edge=.7, glow=.05, sharp=.35, far=2 if i < 5 else 1)
    for i in range(8): a = i / 8 * TAU; m.put(move(stone((.17, .12, .14), 90 + i, .4, .14), (sin(a) * .42, .02, cos(a) * .42), turn=(.1, a, .1)), c=0x8f98b0, to=0xe4ecfb, along=((0, -.05, 0), (0, .16, 0)), edge=.3, sharp=.5)
    return m
def make_voltbloom():
    """雷晶: violet, and never quite still"""
    m = _new('voltbloom', 512, .5)
    for i, (x, z, h, r, d) in enumerate(((0, 0, 1.0, .15, (-.12, 1, .05)), (.19, .04, .76, .12, (.50, 1, .05)), (-.18, .08, .62, .11, (-.60, 1, .20)), (.03, .20, .50, .095, (.12, 1, .75)), (-.04, -.20, .58, .10, (-.05, 1, -.60)), (.28, -.16, .36, .07, (1, 1, -.5)))): m.put(move(crystal(h, r, 5, tip=.42, waist=.62, mid=.32, skew=.5, edge=.012), (x, -.05, z), d), c=0x5a2cc0, to=0xecc8ff, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.8, gel=.30, edge=.8, glow=.10, glowTo=.30, sharp=.35)
    for i in range(9): a = i / 9 * TAU; m.put(move(stone((.18, .13, .15), 100 + i, .35, .16), (sin(a) * .40, .02, cos(a) * .40), turn=(.15, a, .1)), c=0x3f3850, to=0x6c6284, edge=.5, sharp=.5)
    return m
def make_windseed():
    """风种: a clock of down on a bent stalk, turning all the while"""
    m = _new('windseed', 1024, .4, (1800, 500)); S = curve([(0, -.05, 0), (.06, .35, .02), (-.03, .70, 0), (.02, .98, 0)], 5); m.put(tube('stem', S, np.linspace(.040, .024, len(S)), 8), c=0x3f8a5c, to=0x8ed0a0); C = np.array([.02, 1.28, 0])
    for i in range(4): a = i / 4 * TAU; d = unit((sin(a), .45, cos(a))); m.put(move(leaf(.40, .13, cup=.2, curl=.5, point=1.4, belly=.35, thick=.016), (0, .02, 0), d, (0, 1, 0)), c=0x2f8a62, to=0x9ae0b0, along=((0, 0, 0), d * .4))
    m.put(orb(C, .20, None, 20), c=0xdff6ee, to=0xffffff, fuzz=1.0)
    for i in range(46): y = 1 - 2 * (i + .5) / 46; a = i * 2.39996; r = math.sqrt(1 - y * y); d = np.array([cos(a) * r, y, sin(a) * r]); m.put(move(star(.115, 8, .30, .010, i), C + d * .30, d, (.1, .3, 1)), c=0xffffff, to=0xbff2e0, fuzz=1.0, far=0 if i % 2 else 2); i % 3 == 0 and m.put(tube('hair', [C + d * .18, C + d * .30], [.005, .004], 4), c=0xe6f6ee, far=0)
    return m
def make_boulder():
    """滚石: round enough"""
    m = _new('boulder', 512, .6); rng = np.random.RandomState(9); S = np.array([unit(rng.normal(size=3)) for _ in range(34)]); o = ball_mesh('b', (0, 0, 0), 1.0, seg=36)
    for v in o.data.vertices: p = np.array(v.co); d = S @ unit(p); k = np.sort(d)[::-1]; v.co = Vector(unit(p) * .80 * min(1.0, .965 / max(k[0], .5)) * (.97 + .05 * noise(p[None] * 1.7, 1.0, 3)[0]))
    o.data.update(); m.put(move(o, (0, .80, 0)), c=0x7f7684, to=0xb6adb4, along=((0, 0, 0), (0, 1.6, 0)), sharp=.45, name='rock')
    def brush(t): P = t.P - np.array([0, .8, 0]); n = P / np.linalg.norm(P, axis=1, keepdims=True); d = np.sort(np.arccos(np.clip(n @ np.array([unit(q) for q in np.random.RandomState(5).normal(size=(11, 3))]).T, -1, 1)), 1); t.mark((d[:, 1] - d[:, 0]) * .7 - .020 - noise(P, 9, 2) * .02, c=0x5c5362, on='rock', k=.8, soft=.01); _moss(.98, 3)(t)
    m.brush = brush; return m
def make_bouncer():
    """弹菇: broad, low, and springy"""
    m = _new('bouncer', 1024, .7, (1400, 420)); n = 44; prof = [(0, .60), (.30, .59), (.62, .545), (.92, .455), (1.10, .345), (1.16, .27), (1.12, .225)]
    m.put(lathe([(1.12, .225), (.95, .20), (.55, .17), (.30, .10)], n), c=0xffe2b4, to=0xf0b878, along=((0, .1, 0), (0, .25, 0)), name='gill', glow=.10).put(lathe(prof[::-1], n), c=0xc23a1c, to=0xe2622c, along=((0, .22, 0), (0, .60, 0)), gloss=.40, gel=.1, name='cap').put(lathe([(.42, -.08), (.36, .05), (.33, .14), (.36, .20)], 20), c=0xf4e2cc, to=0xffe8c8)
    for a, r, s in ((.4, 1.15, .30), (2.3, 1.25, .24), (3.9, 1.10, .27)): p = np.array([sin(a) * r, .0, cos(a) * r]); m.put(move(lathe([(s * .95, .26 * s), (s, .32 * s), (s * .8, .50 * s), (s * .4, .60 * s), (0, .62 * s)], 16), p + [0, .10, 0]), c=0xd8582e, to=0xffb458, gloss=.4, far=1).put(tube('s', [p - [0, .05, 0], p + [0, .16, 0]], [s * .34, s * .26], 9), c=0xf4e2cc, far=1)
    def brush(t):
        a = np.arctan2(t.P[:, 0], t.P[:, 2]); r = np.hypot(t.P[:, 0], t.P[:, 2]); k = t.on('cap'); t.mark(np.where(k, np.abs(((a * 7 / TAU) % 1) - .5) * TAU / 7 * r - .055 * (1 - np.abs(r - .55) / .52), 1), c=0xf08a48, on='cap', k=.75, soft=.015); t.mark(np.where(k, r - .17, 1), c=0xffb060, on='cap', k=.8, soft=.02); [t.mark(np.where(k, np.hypot(t.P[:, 0] - sin(q) * d, t.P[:, 2] - cos(q) * d) - w, 1), c=0xffeccc, on='cap', k=.92, soft=.02) for q, d, w in ((.3, .52, .10), (1.5, .66, .13), (2.5, .44, .08), (3.4, .72, .12), (4.4, .50, .11), (5.3, .70, .09), (.95, .90, .07), (2.95, .94, .07), (4.9, .95, .06))]; t.mark(np.where(k, (1.16 - r) - .040, 1), c=0xffd8a0, on='cap', k=.8, soft=.02)
        g = t.on('gill'); t.mark(np.where(g, np.abs(((a * 40 / TAU) % 1) - .5) * TAU / 40 * r - .018, 1), c=0xd8965c, on='gill', k=.6)
    m.brush = brush; return m
def make_berrybush():
    """爆浆果: a bush with more in its berries than they can well hold"""
    m = _new('berrybush', 1024, .6, (2200, 600)); B = [((0, .42, 0), (.52, .40, .50)), ((.40, .34, .14), (.32, .28, .30)), ((-.38, .34, -.06), (.34, .30, .32))]
    for c, r in B: m.put(orb(c, np.array(r) * .80, None, 14), c=0x2f6a34, to=0x4c8c3c)
    m.put(foliage(B, 11, .26, 'round', 4, 3, inner=.86), f=crown(0x3c7c38, 0x6cac44, 0xc0dc6a, .1, .85), gloss=.1); rng = np.random.RandomState(3)
    for i, (az, el, s) in enumerate(((.4, .55, 1.1), (1.7, .35, .95), (2.9, .70, 1.0), (4.1, .30, 1.05), (5.2, .60, .9), (.9, 1.25, 1.0), (3.6, 1.1, .85))): p, n = shell((0, .40, 0), (.56, .44, .54), az, el); r = .105 * s; m.put(orb(p, r, None, 16), c=0xb01c2c, to=0xff5a4c, along=(p - [0, r, 0], p + [0, r, 0]), gloss=.95, gel=.25, name='berry').put(spike([p + n * r * .9, p + n * (r + .05), p + n * (r + .09) + [.02, .03, 0]], .014, .014, root=1, belly=.1), c=0x5a7a2c, far=1)
    m.extras['leafy'] = True; return m
