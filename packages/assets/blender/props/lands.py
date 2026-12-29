"""What stands round the seven lands: trees whose leaves are leaves, rock that was hewn, and what somebody built there once. Metres; a creature is about a metre and a half long.
Reference: design/r1_fengqiyuan.webp … r7_tianque.webp"""
from forge import *

ROCK, LIT, LOW = 0x857d8c, 0xb7afba, 0x5e5666
def _new(name, size=1024, ao=1.6, least=(2400, 700)): m = Model(name, size=size); m.aoDist = ao; m.shade = .65; m.least = least; return m
def rock_of(m, p, s, sd, t=(0, 0, 0), c=ROCK, to=LIT, bevel=.30, rough=.13, **k): m.put(move(stone(s, sd, bevel, rough), p, turn=t), c=c, to=to, along=((p[0], p[1] - s[1], p[2]), (p[0], p[1] + s[1], p[2])), sharp=.5, edge=k.pop('edge', .45), name=k.pop('name', 'rock'), **k)
def wood(m, pts, r0, r1, seg=10, c=0x5f463c, to=0x8c6a56, sub=6, k=None, **kw): Q = curve(pts, sub); R = np.interp(np.linspace(0, 1, len(Q)), [0, .12, 1] if k is None else k[0], [r0 * 1.35, r0, r1] if k is None else k[1]); m.put(tube('wood', Q, R, seg), c=c, to=to, along=(Q[0], Q[-1]), name='wood', **kw); return Q
def bark(t, dark=0x43322c, light=None, f=9):
    b = t.on('wood')
    if b.any(): g = noise(t.P * [1, .16, 1], f, 4) * .7 + noise(t.P * [1, .3, 1], f * 2.6, 6) * .3; t.mark(np.where(b, .40 - g, 1), c=dark, on='wood', k=.6, soft=.06); light and t.mark(np.where(b, g - .66, 1) * -1 + 0, c=light, on='wood', k=0)
def moss(t, k=.62, f=1.6, c=0x8fb044, deep=0x64882f, on='rock', up=.55):
    s = noise(t.P, f, 3) * .50 + noise(t.P, f * 4.1, 5) * .28 + np.clip(t.N[:, 1], -.3, 1) * up; t.mark(np.where(t.on(on), k + .10 - s, 1), c=deep, on=on, soft=.06); t.mark(np.where(t.on(on), k + .20 - s, 1), c=c, on=on, soft=.06)
def snow(t, on=('rock',), k=.42, c=0xf6f9ff, low=0xcfd9f4): s = t.N[:, 1] + (noise(t.P, 2.2, 3) - .5) * .5; t.mark(np.where(t.on(*on), k - .10 - s, 1), c=low, on=list(on), soft=.05); t.mark(np.where(t.on(*on), k + .05 - s, 1), c=c, on=list(on), soft=.05)
def strata(t, f=2.2, c=LOW, on='rock', k=.35): h = t.P[:, 1] * f + fbm(t.P, .7, 4) * 1.6; t.mark(np.where(t.on(on), np.abs((h % 1) - .5) * .5 - .05, 1), c=c, on=on, k=k, soft=.04)
def tree(m, trunk, r, boughs, crowns, kind, n, size, cols, k=4, low=None, high=None, inner=.80, core=None, hang=0.0, bark_=(0x5f463c, 0x8c6a56), leafy=True):
    """trunk: its line; r: thick at the foot, at the top; boughs: lines that leave it (each: points, thickness); crowns: balls of leaves"""
    wood(m, trunk, r[0], r[1], 12, *bark_)
    for pts, q in boughs: wood(m, pts, q, q * .35, 8, *bark_, sub=4, k=([0, 1], [q, q * .35]))
    lo = low if low is not None else min(c[1] - q[1] for c, q in crowns); hi = high if high is not None else max(c[1] + q[1] for c, q in crowns)
    for c, q in crowns: m.put(orb(c, np.asarray(q, float) * (inner - .06), None, 12), c=core or cols[0], name='core')
    m.put(foliage(crowns, n, size, kind, k, 3, inner=inner, hang=hang), f=crown(*cols, lo, hi, f=.55), name='leaves'); m.extras['leafy'] = True; return m

# ── 风起原 ──
def make_oak():
    m = _new('oak', 1536, 2.4, (6500, 1500)); T = [(0, -.3, 0), (.10, 1.2, .05), (-.15, 2.6, 0), (.12, 3.9, -.10)]
    for a, l, h in ((.2, 2.6, .55), (1.4, 2.2, .45), (2.5, 2.7, .50), (3.7, 2.3, .55), (4.8, 2.5, .45), (5.6, 1.9, .40)): d = np.array([sin(a), 0, cos(a)]); wood(m, [d * .35 + [0, 1.3, 0], d * .95 + [0, .55, 0], d * l * .75 + [0, h * .35, 0], d * l + [0, -.25, 0]], .42, .10, 9, sub=4, k=([0, .4, 1], [.46, .36, .08]))
    B = [([(0, 3.0, 0), (1.5, 4.5, .4), (3.1, 5.4, .7), (4.2, 6.2, .5)], .50), ([(0, 3.2, 0), (-1.4, 4.7, -.2), (-2.9, 5.5, -.4), (-4.1, 6.0, .1)], .48), ([(0, 3.4, 0), (.2, 5.0, 1.2), (.4, 6.0, 2.6)], .40), ([(0, 3.4, 0), (-.2, 5.2, -1.3), (.3, 6.3, -2.6)], .40), ([(0, 3.6, 0), (.3, 5.6, 0), (.0, 7.4, .2)], .42), ([(2.3, 5.0, .6), (3.0, 4.6, 1.7), (3.6, 4.7, 2.4)], .16), ([(-2.2, 5.1, -.3), (-3.0, 4.6, 1.0), (-3.6, 4.8, 1.9)], .16)]
    C = [((0, 8.3, 0), (2.7, 1.8, 2.6)), ((3.2, 7.1, .5), (2.3, 1.5, 2.2)), ((-3.2, 6.9, -.1), (2.4, 1.5, 2.3)), ((.4, 7.0, 2.7), (2.4, 1.4, 2.0)), ((.3, 7.2, -2.7), (2.5, 1.5, 2.1)), ((4.9, 6.1, .2), (1.5, 1.0, 1.5)), ((-4.9, 5.9, .5), (1.5, 1.0, 1.5)), ((3.4, 5.6, 2.4), (1.4, .85, 1.3)), ((-3.3, 5.6, 2.2), (1.4, .85, 1.3)), ((1.8, 8.4, 1.4), (1.7, 1.2, 1.6)), ((-1.8, 8.3, -1.3), (1.7, 1.2, 1.6))]
    tree(m, T, (1.05, .62), B, C, 'round', 1.7, .60, (0x3f7436, 0x74ac3c, 0xd2e26c)); m.brush = lambda t: (bark(t, f=3), moss(t, .74, .9, on='wood')); return m
def make_birch():
    """a young tree, for the edge of things"""
    m = _new('birch', 1024, 1.6, (2600, 600)); C = [((0, 3.6, 0), (1.25, .95, 1.2)), ((.75, 3.0, .3), (.85, .62, .80)), ((-.75, 2.95, -.2), (.85, .62, .80)), ((.1, 2.8, .75), (.80, .55, .70)), ((0, 4.3, -.05), (.75, .60, .72))]
    tree(m, [(0, -.2, 0), (.06, .9, 0), (-.05, 1.9, .03), (.03, 3.1, 0)], (.20, .10), [([(0, 1.9, 0), (.4, 2.5, .15), (.75, 3.0, .3)], .07), ([(0, 2.0, 0), (-.4, 2.5, -.1), (-.75, 2.9, -.2)], .07)], C, 'round', 4.2, .36, (0x44793a, 0x7db440, 0xd6e472)); m.brush = lambda t: bark(t, f=8); return m
def make_windmill():
    m = _new('windmill', 1024, 1.2, (2600, 700)); 
    for i in range(9): y = i * .62; r = lerp(1.75, 1.18, i / 8); n = 11 if i < 5 else 9; [rock_of(m, (sin(a) * r * .86, y + .31, cos(a) * r * .86), (r * .315, .30, .20), 200 + i * 13 + j, (0, a, 0), 0x9a9196, 0xc8bfbd, .22, .07) for j, a in enumerate((np.arange(n) + (i % 2) * .5) / n * TAU)]
    m.put(lathe([(1.45, .1), (1.02, 5.5), (0, 5.5)], 20), c=0x6a6068)
    plank = dict(c=0x7a5a48, to=0xa88464); m.put(lathe([(1.52, 5.42), (1.56, 5.60), (1.20, 5.66), (1.12, 5.66)], 24), **plank)
    for i in range(16): a = i / 16 * TAU; m.put(move(stone((.215, .62, .07), 300 + i, .2, .03), (sin(a) * 1.10, 6.15, cos(a) * 1.10), turn=(-.06, a, 0)), sharp=.5, name='wood', **plank)
    for i in range(4): y = 6.72 + i * .40; r = lerp(1.62, .42, i / 3.4); m.put(lathe([(r * .80, y + .50), (r, y + .02), (r * 1.02, y - .06), (r * .74, y + .02)], 22), c=0xa85440, to=0xd88a64, along=((0, 6.6, 0), (0, 8.4, 0)), name='roof')
    m.put(orb((0, 8.38, 0), (.14, .22, .14), None, 10), c=0xe0b050, metal=.8); m.put(tube('axle', [(0, 6.35, .9), (0, 6.35, 1.75)], [.13, .13], 10), **plank)
    m.put(move(stone((.42, .78, .10), 330, .15, .02), (0, .78, 1.55)), sharp=.5, name='wood', c=0x6a4a3c, to=0x94705a); m.put(ring((0, 1.52, 1.52), (0, .0, 1), .46, .09, 16, 6), c=0xc8bfbd)
    for a in (1.2, -1.2, 3.14): m.put(move(stone((.22, .30, .10), 340, .2, .02), (sin(a) * 1.30, 3.6, cos(a) * 1.30), turn=(0, a, 0)), c=0x57424a, to=0xf6dc8c, sharp=.5)
    def brush(t): moss(t, .92, 1.1); bark(t, f=5); k = t.on('roof'); a = np.arctan2(t.P[:, 0], t.P[:, 2]); v = t.P[:, 1] * 4.6; q = np.abs(((a * 22 / TAU + np.floor(v) * .5) % 1) - .5); t.mark(np.where(k, np.minimum(.5 - q, ((v % 1) - .12) * .5) * .3 - .02, 1), c=0x84402f, on='roof', k=.6)
    m.brush = brush; return m
def make_windmill_sails():
    """its sails: they turn about z"""
    m = _new('windmill_sails', 512, .6, (900, 300)); m.put(orb((0, 0, 0), (.24, .24, .20), None, 14), c=0x7a5a48, to=0xa88464)
    for i in range(4):
        a = i / 4 * TAU; u = np.array([sin(a), cos(a), 0]); w = np.array([cos(a), -sin(a), 0]); m.put(tube('spar', [u * .1, u * 3.6], [.085, .050], 7), c=0x7a5a48, to=0xa88464)
        m.put(sheet(lambda p, q: u * lerp(.75, 3.5, q) + w * (p * .92 + .02) + [0, 0, .08 + .16 * sin(p * pi) * sin(q * pi) + p * .10], 4, 8, .03), c=0xf3e6cf, to=0xfffaf0, along=(u * .7, u * 3.5))
        for k in (.8, 1.7, 2.6, 3.48): m.put(tube('lath', [u * k, u * k + w * .98 + [0, 0, .10]], [.028, .022], 5), c=0x8c6a54, far=1)
    return m
def make_arch():
    """what is left of a gate"""
    m = _new('arch', 1024, 1.0, (1800, 500)); c, to = 0xa79f9e, 0xd8cfc6
    for s, top in ((1, 5), (-1, 5)):
        for i in range(top): rock_of(m, (s * 1.55, .35 + i * .66, 0), (.50 - .02 * (i % 2), .335, .46), 400 + i + (s > 0) * 20, (0, .06 * sin(i * 3), 0), c, to, .20, .06)
        rock_of(m, (s * 1.55, .02, 0), (.66, .22, .62), 420 + s, (0, 0, 0), c, to, .2, .05); rock_of(m, (s * 1.55, 3.50, 0), (.62, .14, .56), 424 + s, (0, 0, 0), c, to, .2, .04)
    for i in range(9):
        a = lerp(-pi / 2, pi / 2, i / 8)
        if i == 6: continue
        rock_of(m, (sin(a) * 1.55, 3.62 + cos(a) * 1.55, 0), (.30, .36 if i != 4 else .46, .40), 430 + i, (0, 0, -a), c, to, .18, .05)
    for p, s, t, sd in (((2.6, .20, .5), (.42, .26, .36), (.2, .5, .1), 450), ((-2.7, .16, .3), (.34, .22, .40), (.1, 1.1, .2), 451), ((.5, .10, .8), (.30, .18, .26), (.1, .3, .4), 452)): rock_of(m, p, s, sd, t, c, to, .2, .08)
    B = [((1.6, 4.5, .15), (.55, .30, .45)), ((-1.9, 3.75, .2), (.45, .35, .40)), ((1.95, 2.6, .35), (.30, .55, .30))]; m.put(foliage(B, 14, .26, 'round', 4, 6, inner=.4, hang=.5), f=crown(0x457a38, 0x7cb044, 0xcde070, 2, 5), name='leaves'); m.extras['leafy'] = True
    m.brush = lambda t: (strata(t, .9, 0x877f82, k=.25), moss(t, .66, 1.0)); return m
def make_rock():
    """a stone in a meadow, and the two that keep it company"""
    m = _new('rock', 512, .8, (700, 200))
    for p, s, sd, t in (((0, .30, 0), (.80, .52, .62), 500, (.1, .3, .05)), ((.85, .14, .30), (.38, .28, .34), 501, (.2, 1, .1)), ((-.70, .12, .42), (.34, .24, .30), 502, (0, .6, .2))): rock_of(m, p, s, sd, t, 0x8a828e, 0xbab2ba, .34, .15)
    m.brush = lambda t: (strata(t, 2.0, k=.25), moss(t, .74, 1.7)); return m
def make_cliff():
    """a shoulder of rock that comes up through the turf"""
    m = _new('cliff', 1024, 1.6, (1500, 420)); rng = np.random.RandomState(4)
    for i in range(9): x = (i - 4) * 1.05 + rng.uniform(-.2, .2); h = 1.9 * (1 - abs(i - 4) / 6.5) * rng.uniform(.75, 1.1); rock_of(m, (x, h * .42, rng.uniform(-.35, .35)), (.80, h * .62, .72), 520 + i, (rng.uniform(-.12, .12), rng.uniform(-.4, .4), rng.uniform(-.1, .1)), 0x807886, 0xb6aeb6, .24, .14)
    for i in range(6): rock_of(m, (rng.uniform(-4, 4), .10, 1.0 + rng.uniform(-.1, .4)), (.34, .22, .30), 540 + i, (0, i, .1), 0x807886, 0xb6aeb6, .3, .14)
    m.brush = lambda t: (strata(t, 1.4), moss(t, .66, .8)); return m
def make_dandelion():
    m = _new('dandelion', 512, .3, (700, 160))
    for x, z, h, r in ((0, 0, .78, .125), (.20, .10, .56, .100), (-.16, .14, .46, .085)):
        m.put(tube('stem', curve([(x, -.05, z), (x + .03, h * .5, z), (x, h, z)], 3), [.012, .011, .010, .010, .009, .009, .008], 5), c=0x5d9a40, to=0x9cc868); C = np.array([x, h + r * .5, z]); m.put(orb(C, r * .55, None, 10), c=0xf0f2ea, fuzz=1.0)
        for i in range(26): y = 1 - 2 * (i + .5) / 26; a = i * 2.39996; q = math.sqrt(1 - y * y); d = np.array([cos(a) * q, y, sin(a) * q]); m.put(move(star(r * .52, 7, .3, .004, i), C + d * r * .86, d, (.1, .3, 1)), c=0xffffff, to=0xe6eef0, fuzz=1.0, far=1 if i % 2 else 2)
    for i in range(5): a = i / 5 * TAU; m.put(move(leaf(.30, .075, cup=.2, curl=.6, point=1.2, belly=.35, thick=.008, nu=2, nv=5), (0, .0, 0), (sin(a), .5, cos(a)), (0, 1, 0)), c=0x4f8f38, to=0x8cc254)
    return m
# ── 流金谷 ──
def make_ginkgo():
    m = _new('ginkgo', 1536, 2.0, (5200, 1200)); B = [([(0, 2.3, 0), (1.1, 3.5, .3), (2.3, 4.4, .5)], .30), ([(0, 2.4, 0), (-1.2, 3.6, -.2), (-2.4, 4.3, .1)], .30), ([(0, 2.6, 0), (.2, 4.0, 1.2), (.1, 4.8, 1.9)], .24), ([(0, 2.7, 0), (.1, 4.2, -1.1), (-.2, 5.1, -1.8)], .24), ([(0, 2.8, 0), (.1, 4.6, 0), (0, 6.0, .1)], .26)]
    C = [((0, 6.7, 0), (1.7, 1.25, 1.6)), ((2.3, 5.1, .4), (1.6, 1.0, 1.5)), ((-2.4, 5.0, .1), (1.6, 1.0, 1.5)), ((.1, 5.4, 1.9), (1.6, 1.0, 1.4)), ((-.1, 5.7, -1.8), (1.6, 1.0, 1.4)), ((3.4, 4.3, .3), (.95, .65, .95)), ((-3.5, 4.3, .4), (.95, .65, .95)), ((1.2, 6.0, .9), (1.2, .85, 1.1)), ((-1.2, 6.0, -.8), (1.2, .85, 1.1))]
    tree(m, [(0, -.3, 0), (.18, .9, .05), (-.10, 1.9, 0), (.06, 3.0, 0)], (.55, .34), B, C, 'ginkgo', 3.0, .46, (0xc07a1c, 0xf0b428, 0xffe67c), core=0xb87420, bark_=(0x58443e, 0x8a6c5a)); m.brush = lambda t: bark(t, f=4); return m
def make_maplebush():
    m = _new('maplebush', 1024, .8, (2600, 620)); B = [((0, .55, 0), (.72, .55, .66)), ((.62, .42, .2), (.45, .38, .42)), ((-.6, .42, -.1), (.48, .40, .46)), ((.1, .40, .6), (.45, .34, .40))]
    for c, r in B: m.put(orb(c, np.array(r) * .62, None, 12), c=0x8a2a34, to=0xa83438, along=((0, 0, 0), (0, 1, 0)))
    m.put(foliage(B, 17, .30, 'round', 4, 5, inner=.80), f=crown(0x8a2432, 0xc43c38, 0xf28a56, .1, 1.1), name='leaves'); m.extras['leafy'] = True; return m
def make_karst():
    """a pillar of rock with a pine on its head: the far end of the valley is full of them"""
    m = _new('karst', 1024, 3.0, (1500, 420)); rng = np.random.RandomState(7)
    for i in range(6): y = i * 2.35; r = 2.2 * (1 - i * .055); [rock_of(m, (sin(a) * r * .55, y + 1.0 + rng.uniform(-.3, .3), cos(a) * r * .55), (r * .56, 1.55, r * .50), 600 + i * 7 + j, (rng.uniform(-.07, .07), a + rng.uniform(-.3, .3), rng.uniform(-.06, .06)), 0x8b7c86, 0xcab8b4, .18, .12, edge=.35) for j, a in enumerate(np.arange(4) / 4 * TAU + i * .6)]
    C = [((.3, 16.2, 0), (2.0, .55, 1.7)), ((-1.2, 15.4, .5), (1.4, .42, 1.2)), ((1.6, 15.2, -.4), (1.3, .40, 1.1)), ((2.2, 9.2, 1.2), (1.1, .35, .9))]; wood(m, [(0, 13.6, 0), (.25, 14.8, 0), (.1, 16.0, 0)], .20, .09, 7); wood(m, [(1.2, 8.4, .8), (1.9, 8.9, 1.1), (2.3, 9.1, 1.2)], .11, .05, 6)
    m.put(foliage(C, 1.6, .55, 'long', 5, 3, inner=.5), f=crown(0x3f5a34, 0x6c8a3c, 0xc0b858, 8, 17), name='leaves'); m.extras['leafy'] = True; m.brush = lambda t: (strata(t, .55, 0x73626c, k=.35), moss(t, .84, .5, 0xa89a44, 0x7c7836)); return m
def make_pavilion():
    m = _new('pavilion', 1024, 1.4, (2400, 600)); red = dict(c=0x8f3a34, to=0xb85a48)
    m.put(lathe([(0, 0), (2.7, 0), (2.7, .34), (2.4, .34), (2.4, .56), (0, .56)], 6), c=0xa69a98, to=0xd6cac0, sharp=.4, edge=.3, name='rock')
    for i in range(6): a = (i + .0) / 6 * TAU; p = np.array([sin(a) * 1.75, 0, cos(a) * 1.75]); m.put(tube('post', [p + [0, .5, 0], p + [0, 3.0, 0]], [.13, .12], 10), name='post', **red).put(lathe([(.20, 0), (.20, .12), (.14, .20)], 10, at=p + [0, .56, 0]), c=0xc8bcb2)
    for i in range(6): a, b = i / 6 * TAU, (i + 1) / 6 * TAU; p, q = (np.array([sin(x) * 1.75, 2.85, cos(x) * 1.75]) for x in (a, b)); m.put(tube('beam', [p, q], [[.07, .13]] * 2, 6), **red); i != 0 and m.put(tube('rail', [p - [0, 1.75, 0], q - [0, 1.75, 0]], [.05, .05], 6), **red)
    def roof(r0, r1, y0, y1, lift, name):
        def f(u, v): a = u * TAU; s = abs(((u * 6) % 1) - .5) * 2; r = lerp(r1, r0, v) * (1 - .10 * (1 - s) * v); return (sin(a + 0) * r, lerp(y1, y0, v ** .62) + lift * s ** 3 * v ** 2, cos(a + 0) * r)
        m.put(sheet(f, 48, 8, .10), c=0x3f6a66, to=0x8cc0a4, along=((0, y0, 0), (0, y1, 0)), name=name, gloss=.25)
        for i in range(6): a = i / 6 * TAU; m.put(tube('hip', [np.array(f(i / 6 + 1e-6, v)) + [0, .05, 0] for v in np.linspace(.03, 1.0, 8)], np.linspace(.045, .075, 8), 7), c=0xc89a4c, to=0xf0d08c)
    roof(2.65, .55, 2.95, 4.05, .38, 'roof'); roof(1.25, .02, 4.15, 5.35, .22, 'roof'); m.put(lathe([(.62, 3.95), (.60, 4.25), (.5, 4.25)], 6), **red); m.put(lathe([(0, 5.28), (.10, 5.30), (.15, 5.46), (.08, 5.60), (.11, 5.70), (0, 5.95)], 12), c=0xe8b450, metal=.8)
    for i in range(6): a = i / 6 * TAU; p = np.array([sin(a) * 2.58, 3.10, cos(a) * 2.58]); m.put(lathe([(.02, .02), (.13, -.06), (.15, -.20), (.12, -.34), (.03, -.40)], 10, at=p), c=0xe8583c, to=0xffc070, glow=.35, far=1)
    def brush(t): k = t.on('roof'); a = np.arctan2(t.P[:, 0], t.P[:, 2]); t.mark(np.where(k, np.abs(((a * 60 / TAU) % 1) - .5) * .12 - .022, 1), c=0x2e5450, on='roof', k=.6); strata(t, 2.0, 0x8a7e80, k=.3)
    m.brush = brush; return m
def make_amber():
    """crystal the colour of a late afternoon"""
    m = _new('amber', 512, .6, (700, 220))
    for x, z, h, r, d in ((0, 0, 1.3, .20, (.10, 1, .05)), (.26, .08, .90, .15, (.45, 1, .15)), (-.26, .05, .78, .14, (-.5, 1, .1)), (.05, .28, .60, .12, (.1, 1, .7)), (-.05, -.26, .66, .12, (-.1, 1, -.6))): m.put(move(crystal(h, r, 6, tip=.36, waist=.66, mid=.30, edge=.014), (x, -.05, z), d), c=0xcf7412, to=0xffe49a, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.85, gel=.3, edge=.7, glow=.10, sharp=.35)
    for i in range(7): a = i / 7 * TAU; rock_of(m, (sin(a) * .5, .06, cos(a) * .5), (.24, .17, .20), 620 + i, (.1, a, .1), 0x8c7c80, 0xc4b2ac)
    return m
# ── 鸣雷滩 ──
def make_sakura():
    m = _new('sakura', 1536, 2.0, (5600, 1300)); B = [([(.5, 2.0, 0), (1.8, 3.0, .4), (3.4, 3.5, .5), (4.6, 3.4, .3)], .30), ([(.4, 1.9, 0), (-1.0, 3.2, -.2), (-2.4, 3.9, .1)], .28), ([(.5, 2.2, 0), (.8, 3.6, 1.2), (.7, 4.2, 2.1)], .22), ([(.5, 2.3, 0), (.7, 3.8, -1.1), (.3, 4.5, -2.0)], .22), ([(.5, 2.4, 0), (.4, 4.0, 0), (.6, 5.2, .1)], .22)]
    C = [((.6, 5.6, .1), (1.6, .85, 1.5)), ((2.9, 4.4, .5), (1.6, .75, 1.4)), ((-2.2, 4.7, .0), (1.6, .80, 1.4)), ((.7, 4.8, 2.0), (1.5, .75, 1.3)), ((.3, 5.0, -2.0), (1.5, .75, 1.3)), ((4.6, 3.9, .2), (1.2, .58, 1.1)), ((-3.5, 4.1, .4), (1.05, .55, 1.0)), ((2.0, 5.2, -.9), (1.2, .65, 1.1)), ((-.9, 5.4, 1.0), (1.2, .65, 1.1)), ((3.9, 3.3, 1.2), (.8, .40, .75))]
    tree(m, [(-.2, -.3, 0), (.25, .7, .05), (-.05, 1.5, 0), (.5, 2.5, 0)], (.52, .32), B, C, 'petal', 4.2, .30, (0x9a5cb8, 0xe69ae0, 0xffe2fb), k=5, core=0xa864bc, bark_=(0x3c2f40, 0x6c5566)); m.brush = lambda t: bark(t, 0x2c2232, f=4); return m
def make_reef():
    """a slab the sea has stood on end, with violet crystal in the lee of it"""
    m = _new('reef', 1024, 1.4, (1400, 400)); k = dict(c=0x4a4360, to=0x8278a0)
    for p, s, sd, t in (((0, .95, 0), (1.05, 1.35, .75), 640, (.12, .3, .42)), ((1.25, .42, .35), (.72, .62, .60), 641, (.1, .8, .2)), ((-1.05, .40, .30), (.62, .55, .55), 642, (.2, .2, -.3)), ((.3, .22, 1.0), (.55, .34, .42), 643, (.1, 1.2, .1)), ((-.4, .25, -.9), (.75, .45, .45), 644, (0, .4, .1))): rock_of(m, p, s, sd, t, bevel=.16, rough=.14, edge=.6, **k)
    for x, z, h, r, d in ((.62, .72, .95, .13, (.35, 1, .30)), (.85, .62, .66, .10, (.8, 1, .2)), (.45, .88, .58, .095, (.0, 1, .7)), (.95, .85, .40, .075, (1, 1, .7))): m.put(move(crystal(h, r, 5, tip=.42, waist=.62, mid=.32, skew=.4, edge=.012), (x, .02, z), d), c=0x7238d8, to=0xf2ccff, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.8, gel=.3, glow=.18, glowTo=.35, edge=.8, sharp=.35)
    m.brush = lambda t: strata(t, 1.5, 0x383250, k=.4); return m
def make_jetty():
    """a bridge that used to go somewhere"""
    m = _new('jetty', 1024, 1.0, (1800, 500)); c = dict(c=0x54424e, to=0x8a7280)
    for i in range(6): x = -5 + i * 2.0; y = 1.75 + .25 * sin(i / 5 * pi); lean = .05 * sin(i * 3); [m.put(tube('post', [(x + lean, -.8, z), (x, y + (.75 if i < 5 else -.3), z)], [.13, .11], 8), name='wood', **c) for z in (-.75, .75)]; i < 5 and m.put(tube('beam', [(x - .1, y - .12, -.95), (x - .1, y - .12, .95)], [.09, .09], 6), name='wood', **c)
    for i in range(26): x = -5.2 + i * .33; y = 1.75 + .25 * sin((x + 5) / 10 * pi); i not in (19, 21) and m.put(move(stone((.14, .045, 1.0), 660 + i, .2, .05), (x, y + (.0 if i < 22 else -.12 * (i - 21)), .04 * sin(i * 5)), turn=(.03 * sin(i * 7), .05 * sin(i * 3), -.04 * (i > 21) * (i - 21))), sharp=.5, name='wood', **c)
    for z in (-.75, .75): wood(m, [(-5, 2.45, z), (-3, 2.55, z), (-1, 2.72, z), (1, 2.60, z), (2.4, 2.1, z)], .045, .04, 6, 0x6a5864, 0x9a8694, 4, k=([0, 1], [.045, .04]))
    m.brush = lambda t: bark(t, 0x3a2c38, f=5); return m
def make_stack():
    """an island that is mostly cliff, far out"""
    m = _new('stack', 1024, 4.0, (900, 260)); rng = np.random.RandomState(3)
    for i in range(16): a = rng.uniform(0, TAU); r = rng.uniform(0, 5.5); h = 9 * (1 - r / 8) * rng.uniform(.6, 1.1); m.put(move(peak(h, (rng.uniform(1.6, 2.8), rng.uniform(1.5, 2.4)), 680 + i, 7, (rng.uniform(-.1, .1), 0), waist=.82), (sin(a) * r, -.5, cos(a) * r * .7)), c=0x544c6e, to=0x9a90b8, along=((0, 0, 0), (0, 9, 0)), sharp=.5, edge=.4, name='rock')
    m.brush = lambda t: (strata(t, .7, 0x423a5c, k=.35), moss(t, .92, .35, 0x7e8aa4, 0x5c6488)); return m
# ── 蕈雨林 ──
def _shroom(name, cap, H, R, thick, gill, tilt=0.0, spots=0, glow=.0, size=1024, stalk=(0xf2e6d2, 0xd8c8b0)):
    m = _new(name, size, 1.4, (1500, 400)); n = 40; T = curve([(0, -.2, 0), (.10 * H * .3, H * .35, .03), (-.03 * H, H * .72, 0), (.02 * H, H, 0)], 5); m.put(tube('stalk', T, np.interp(np.linspace(0, 1, len(T)), [0, .12, .6, 1], [R * .26, R * .17, R * .115, R * .20]), 14), c=stalk[1], to=stalk[0], name='stalk'); top = T[-1]; prof = [(0, thick), (.28, thick * .96), (.55, thick * .80), (.80, thick * .50), (.95, thick * .16), (1.0, -.02), (.975, -.07)]; at = lambda p: move(lathe([(r * R, y * R) for r, y in p][::-1], n), top - [0, .02, 0], turn=(tilt, 0, tilt * .6))
    m.put(at(prof), c=cap[0], to=cap[1], along=(top - [0, .05 * R, 0], top + [0, thick * R, 0]), gloss=.35, gel=.15, name='cap').put(at([(.975, -.07), (.80, -.03), (.45, .02), (.18, -.02), (.14, -.05)][::-1]), c=gill[0], to=gill[1], along=(top + [R, 0, 0], top), glow=glow, name='gill'); m.put(at([(.24, -.13), (.17, -.09), (.13, -.05)][::-1]), c=stalk[0])
    def brush(t):
        q = t.P - top; r = np.hypot(q[:, 0], q[:, 2]); a = np.arctan2(q[:, 0], q[:, 2]); g = t.on('gill'); t.mark(np.where(g, np.abs(((a * 46 / TAU) % 1) - .5) * TAU / 46 * r - .012 * R, 1), c=gill[2], on='gill', k=.6)
        for i in range(spots): az, k = i * 2.4, .22 + .62 * ((i * .618) % 1); s = R * (.06 + .06 * ((i * .37) % 1)); c = np.array([sin(az) * k * R, cos(az) * k * R]); t.mark(np.where(t.on('cap'), np.hypot(q[:, 0] - c[0], q[:, 2] - c[1]) - s, 1), c=0xfff2dc, on='cap', k=.9)
        t.mark(np.where(t.on('cap'), np.abs(((a * 13 / TAU + noise(t.P, 2 / R, 2) * .5) % 1) - .5) * r * .5 - .02 * R, 1), c=cap[1], on='cap', k=.3, soft=.03 * R); moss(t, .80, 2.0 / H * 2, on='stalk')
    m.brush = brush; return m
def make_shroom_teal(): return _shroom('shroom_teal', (0x155a52, 0x4fc89a), 5.6, 2.9, .52, (0xffd98a, 0xfff2c4, 0xd89a4c), .05, 0, .30)
def make_shroom_ember(): return _shroom('shroom_ember', (0xb04c2c, 0xffb870), 4.2, 2.1, .50, (0xffc870, 0xfff0b8, 0xe0843c), -.06, 7, .35)
def make_shroom_small():
    m = _new('shroom_small', 512, .5, (900, 240))
    for x, z, h, r, c in ((0, 0, .62, .34, (0x1d6a56, 0x6cd8a4)), (.36, .12, .40, .24, (0xb8502e, 0xffb468)), (-.30, .16, .34, .20, (0x1d6a56, 0x6cd8a4)), (.10, .36, .24, .15, (0xb8502e, 0xffb468))): m.put(tube('s', [(x, -.05, z), (x + .02, h * .5, z), (x, h, z)], [r * .24, r * .17, r * .20], 8), c=0xe6d8c4, to=0xfaf0de).put(lathe([(r * .15, h - .02), (r * .9, h - .03), (r, h), (r * .85, h + r * .30), (r * .5, h + r * .52), (0, h + r * .60)], 20, at=(x, 0, z)), c=c[0], to=c[1], along=((x, h - .03, z), (x, h + r * .6, z)), gloss=.4, glow=.04)
    return m
def make_rootarch():
    """a root that crosses the path of whoever walks here, and always has"""
    m = _new('rootarch', 1024, 1.6, (2200, 500)); b = dict(c=0x4c4034, to=0x7c6a50)
    for pts, r0, r1 in (([(-6, -.8, 0), (-4.2, 1.6, .3), (-1.5, 3.4, .1), (1.6, 3.6, -.2), (4.2, 1.9, .1), (6, -.8, .2)], .75, .42), ([(-5.6, -.6, .9), (-3.6, 1.2, .8), (-1.0, 2.7, .55), (1.8, 2.8, .4), (4.6, .9, .7), (5.6, -.6, .9)], .36, .20), ([(-1.6, 3.2, .2), (-2.4, 1.6, 1.0), (-2.2, .2, 1.5), (-2.5, -.6, 1.7)], .26, .12), ([(2.0, 3.3, -.1), (2.8, 1.8, -.9), (2.6, .3, -1.4), (3.0, -.6, -1.6)], .28, .12)): wood(m, pts, r0, r1, 10, b['c'], b['to'], 5, k=([0, .5, 1], [r0, (r0 + r1) / 2, r1]))
    V = [((-.6, 3.0, .3), (.7, .8, .4)), ((1.2, 3.1, .1), (.8, .9, .4)), ((-3.0, 2.0, .5), (.5, .7, .4)), ((3.3, 2.2, .1), (.5, .7, .4))]; m.put(foliage(V, 7, .30, 'long', 4, 6, inner=.3, hang=1.4), f=crown(0x386c36, 0x64a044, 0xb8d868, 1, 4), name='leaves'); m.extras['leafy'] = True; m.brush = lambda t: (bark(t, 0x352b24, f=2.6), moss(t, .56, .9, on='wood')); return m
def make_fern():
    m = _new('fern', 512, .5, (900, 260))
    for i in range(9):
        a = i / 9 * TAU + (i % 2) * .2; d = np.array([sin(a), 0, cos(a)]); l = .95 if i % 2 else .75; S = curve([(0, 0, 0), d * l * .35 + [0, l * .50, 0], d * l * .75 + [0, l * .60, 0], d * l + [0, l * .42, 0]], 4); m.put(tube('rib', S, np.linspace(.016, .006, len(S)), 4), c=0x3f7a34, to=0x7ab848, far=1); x = np.cross(d, [0, 1, 0])
        for j in range(2, len(S)): k = j / (len(S) - 1); w = .30 * sin(min(1, .25 + k) * pi) ** .8 * l + .03; [m.put(move(leaf(w, .085, cup=.1, curl=.25, point=1.3, belly=.35, thick=.008, nu=2, nv=3), S[j], x * s + d * .45 + [0, .05, 0], (0, 1, 0)), c=0x3f8a38, to=0x90cc54, along=(S[j], S[j] + x * s * w), far=1 if j % 2 else 2) for s in (1, -1)]
    return m
def make_lotus():
    m = _new('lotus', 512, .4, (800, 240))
    for a, r, s in ((.3, .45, .46), (2.2, .55, .38), (3.9, .50, .42), (5.2, .70, .30)): p = np.array([sin(a) * r, .02, cos(a) * r]); m.put(sheet(lambda u, v, p=p, s=s: p + [sin(u * 5.8 + a) * s * v, .03 * v * v, cos(u * 5.8 + a) * s * v], 22, 4, .012), c=0x3a8a4a, to=0x7cc060, along=(p - [s, 0, 0], p + [s, 0, 0]), gloss=.45)
    for r, n, h, t in ((.02, 8, .26, 1.05), (.02, 7, .24, .60), (.01, 5, .20, .25)):
        for i in range(n): a = i / n * TAU + t; d = unit((sin(a) * t, 1, cos(a) * t)); p = np.array([sin(a) * .03, .05, cos(a) * .03]); m.put(move(leaf(h, .105, cup=.3, curl=-.15, point=1.7, belly=.5, thick=.010, nu=3, nv=5), p, d, (-sin(a), .4, -cos(a))), c=0xffffff, to=0xf58ac0, along=(p, p + d * h))
    m.put(orb((0, .12, 0), (.04, .05, .04), None, 8), c=0xf6c840, glow=.1); return m
def make_shrine():
    """a doorway the forest has nearly finished with"""
    m = _new('shrine', 1024, 1.2, (1800, 500)); c, to = 0x74786c, 0xb0b29c
    for s in (1, -1):
        for i in range(4): rock_of(m, (s * 1.35, .45 + i * .78, 0), (.46, .40, .55), 700 + i + (s > 0) * 9, (0, .05 * sin(i * 2 + s), 0), c, to, .16, .05)
        rock_of(m, (s * 2.35, .40, .2), (.55, .60, .60), 720 + s, (0, .1 * s, 0), c, to, .16, .06); rock_of(m, (s * 2.35, 1.12, .2), (.62, .13, .68), 724 + s, (0, .1 * s, 0), c, to, .16, .04)
    rock_of(m, (0, 3.62, 0), (2.15, .34, .62), 730, (0, 0, .02), c, to, .16, .04); rock_of(m, (0, 4.12, 0), (1.55, .24, .52), 731, (0, 0, 0), c, to, .16, .04); rock_of(m, (0, 4.62, .02), (.56, .42, .30), 732, (0, 0, .785), c, to, .16, .04)
    m.put(move(stone((1.0, 1.65, .10), 733, .1, .01), (0, 1.7, -.35)), c=0x1f2c30, to=0x34484a)
    for i in range(3): rock_of(m, (0, .10 - i * .10, .85 + i * .42), (1.5 + i * .22, .13, .30), 740 + i, (0, 0, 0), c, to, .14, .04)
    B = [((-1.6, 4.2, .1), (.8, .4, .5)), ((1.4, 4.4, .1), (.7, .35, .5)), ((-2.2, 2.6, .35), (.4, .9, .3)), ((2.0, 3.0, .35), (.35, .9, .3))]; m.put(foliage(B, 8, .30, 'round', 4, 6, inner=.4, hang=.9), f=crown(0x386c36, 0x68a844, 0xc0dc6c, 2, 5), name='leaves'); m.extras['leafy'] = True
    def brush(t): strata(t, .8, 0x5c6258, k=.3); p = t.P - np.array([0, 4.62, .32]); t.mark(np.where(t.on('rock') & (np.abs(p[:, 2]) < .12), np.abs(np.hypot(p[:, 0], p[:, 1]) - .20) - .035, 1), c=0x9ad86c, glow=.25, on='rock'); moss(t, .52, 1.0)
    m.brush = brush; return m
# ── 镜霜湖 ──
def make_snowpine():
    m = _new('snowpine', 1024, 1.4, (3000, 700)); wood(m, [(0, -.3, 0), (.04, 2.5, 0), (0, 6.6, 0)], .30, .05, 9, 0x4c3c3e, 0x7a625c); vs = []
    for i in range(8):
        k = i / 7; y = 1.15 + k * 5.3; r = lerp(2.15, .42, k ** .85); n = int(lerp(13, 6, k))
        def skirt(u, v, y=y, r=r, i=i, n=n): a = u * TAU + i * .7; s = .5 + .5 * cos(a * n); q = lerp(.10, r * (.80 + .20 * s), v); return (sin(a) * q, y + .62 * (1 - v) - .42 * v ** 1.6 * (r / 2.1) - (1 - s) * .16 * v * (r / 2.1) + .10, cos(a) * q)
        m.put(sheet(skirt, n * 4, 4, .10), f=lambda P, N, y=y, r=r: np.where((N[:, 1:2] + (noise(P, 2.4, 3)[:, None] - .5) * .9) > .36, rgb(0xf4f8ff), np.where(((N[:, 1:2] + (noise(P, 2.4, 3)[:, None] - .5) * .9) > .22), rgb(0xc4d2f0), rgb(0x2f5a58) + (rgb(0x4c8070) - rgb(0x2f5a58)) * np.clip((np.hypot(P[:, 0], P[:, 2])[:, None]) / r, 0, 1))), name='bough', fuzz=.3)
    m.put(orb((0, 7.0, 0), (.16, .30, .16), None, 8), c=0xf4f8ff); m.brush = lambda t: (bark(t, f=6), snow(t, ('wood',), .5)); return m
def make_brazier():
    """an altar with a fire on it that somebody keeps"""
    m = _new('brazier', 1024, .8, (1600, 460)); c = dict(c=0x8f90a4, to=0xc8cada, sharp=.4, edge=.4, name='rock')
    for r, h, y in ((1.35, .22, 0), (1.05, .20, .22), (.62, .55, .42)): m.put(lathe([(0, y), (r, y), (r, y + h), (0, y + h)], 8), **c)
    m.put(lathe([(.18, .96), (.30, 1.02), (.62, 1.18), (.80, 1.42), (.84, 1.50), (.76, 1.50), (.55, 1.30), (0, 1.22)], 20), c=0x8a6236, to=0xe0b060, metal=.75, name='bowl')
    for i in range(9): a = i * 2.4; r = .12 + .05 * i; m.put(move(stone((.16, .09, .09), 760 + i, .3, .15), (sin(a) * r, 1.38 + .04 * (i % 3), cos(a) * r), turn=(.4 * sin(i), a, .3)), c=0x3a2a2a, to=0xff7a30, glow=.0, glowTo=.5)
    for i in range(4): a = (i + .5) / 4 * TAU; rock_of(m, (sin(a) * 1.7, .45, cos(a) * 1.7), (.22, .62, .22), 770 + i, (0, a, 0), 0x8f90a4, 0xc8cada, .16, .05); rock_of(m, (sin(a) * 1.7, 1.12, cos(a) * 1.7), (.30, .10, .30), 775 + i, (0, a, 0), 0x8f90a4, 0xc8cada, .16, .04)
    def brush(t): b = t.on('bowl'); t.mark(np.where(b, np.abs(t.P[:, 1] - 1.44) - .02, 1), c=0xffe08c, on='bowl'); snow(t, ('rock',), .80); q = np.hypot(t.P[:, 0], t.P[:, 2]); t.mark(np.where(q < 1.0, -.1, q - 1.0), c=0xb8b8c8, k=.0)
    m.brush = brush; return m
def make_icespire():
    m = _new('icespire', 512, 1.2, (900, 260))
    for i, (x, z, h, r, d) in enumerate(((0, 0, 3.1, .42, (.10, 1, -.05)), (.52, .15, 2.1, .33, (.38, 1, .10)), (-.50, .12, 1.8, .31, (-.42, 1, .08)), (.10, .55, 1.3, .25, (.08, 1, .50)), (-.15, -.50, 1.6, .27, (-.10, 1, -.45)), (.85, -.35, 1.0, .20, (.8, 1, -.3)))): m.put(move(crystal(h, r, 6, tip=.32, waist=.74, mid=.26, skew=.2, edge=.03), (x, -.1, z), d), c=0x4f94e4, to=0xeefaff, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.85, gel=.45, edge=.7, sharp=.35)
    m.put(clump([((sin(a) * .8, .02, cos(a) * .7), (.55, .22, .45)) for a in np.arange(7) / 7 * TAU], .09, 4), c=0xc4d0f2, to=0xffffff, along=((0, -.1, 0), (0, .2, 0)), fuzz=.6); return m
def make_winterberry():
    m = _new('winterberry', 1024, .7, (1600, 420)); rng = np.random.RandomState(5)
    for i in range(9):
        a = i / 9 * TAU; d = np.array([sin(a), 0, cos(a)]); h = rng.uniform(.9, 1.35); S = curve([(0, -.05, 0), d * .16 + [0, h * .45, 0], d * .42 + [0, h * .80, 0], d * .62 + [0, h, 0]], 4); m.put(tube('wood', S, np.linspace(.032, .010, len(S)), 6), c=0x4a343c, to=0x7c5c60, name='wood')
        for j in range(3): p = S[4 + j * 3]; e = p + unit(d * rng.uniform(.2, 1) + rng.uniform(-.8, .8, 3) + [0, .7, 0]) * .24; m.put(tube('wood', [p, e], [.013, .007], 4), c=0x5a4048, to=0x7c5c60, name='wood', far=1)
        for q in list(S[5:]) + [S[-1] + [0, .05, 0]]: b = q + rng.uniform(-.09, .09, 3) + [0, .03, 0]; m.put(orb(b, rng.uniform(.045, .062), None, 9), c=0xa81c34, to=0xf0485a, along=(b - [0, .05, 0], b + [0, .05, 0]), gloss=.85); rng.uniform() < .5 and m.put(orb(b + [0, .040, 0], (.055, .026, .055), None, 7), c=0xffffff, far=1)
    m.brush = lambda t: snow(t, ('wood',), .62); return m
def make_snowdrift():
    m = _new('snowdrift', 256, 1.0, (420, 160)); m.put(clump([((x * .9, -.10, z * .55), (.9 - abs(x) * .22, .34 - abs(x) * .06, .60)) for x in (-1.4, -.6, .2, 1.0, 1.6) for z in (-.4, .4)], .11, 6), c=0xb9c6ee, to=0xffffff, along=((0, -.1, 0), (0, .24, 0)), fuzz=.6); return m
# ── 熔心崖 ──
def make_basalt():
    """black stone that cooled in columns"""
    m = _new('basalt', 1024, 1.4, (1400, 380)); rng = np.random.RandomState(6); c = dict(c=0x35272e, to=0x6e525a, sharp=.4, edge=.55, name='rock')
    for i in range(-3, 4):
        for j in range(-2, 3):
            x = i * .78 + (j % 2) * .39; z = j * .68; q = math.hypot(x / 2.6, z / 1.7)
            if q > 1.05: continue
            h = 2.7 * (1 - q * .62) * rng.uniform(.70, 1.12); m.put(move(lathe([(0, 0), (.45, 0), (.44, h - .05), (.38, h), (0, h)], 6), (x, -.3, z), turn=(rng.uniform(-.04, .04), .5, rng.uniform(-.04, .04))), along=((0, 0, 0), (0, 2.6, 0)), **c)
    for i in range(6): a = i * 1.1; rock_of(m, (sin(a) * 2.7, .08, cos(a) * 1.9), (.36, .26, .32), 800 + i, (.2, a, .1), 0x35272e, 0x6e525a, .2, .14)
    m.brush = lambda t: t.mark(np.where(t.on('rock') & (t.P[:, 1] < .7), np.abs(noise(t.P, 1.6, 4) - .5) * .5 - .018 * (1 - t.P[:, 1] / .7), 1), c=0xff8a2c, glow=.7, on='rock'); return m
def make_ruby():
    m = _new('ruby', 512, .8, (800, 240))
    for x, z, h, r, d in ((0, 0, 1.7, .22, (.12, 1, .05)), (.30, .08, 1.2, .17, (.45, 1, .10)), (-.30, .06, 1.05, .16, (-.5, 1, .1)), (.05, .32, .80, .13, (.1, 1, .7)), (-.05, -.30, .92, .14, (-.1, 1, -.6)), (.52, -.12, .60, .10, (1, 1, -.2))): m.put(move(crystal(h, r, 5, tip=.40, waist=.60, mid=.30, skew=.4, edge=.016), (x, -.05, z), d), c=0x7a1226, to=0xff7a5c, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.85, gel=.25, edge=.7, glow=.10, glowTo=.22, sharp=.35)
    for i in range(7): a = i / 7 * TAU; rock_of(m, (sin(a) * .58, .05, cos(a) * .58), (.26, .18, .22), 820 + i, (.1, a, .1), 0x35272e, 0x6e525a)
    return m
def make_bones():
    """ribs, and what they once belonged to"""
    m = _new('bones', 1024, 1.6, (1800, 500)); b = dict(c=0xc9b098, to=0xf4e6d2)
    m.put(tube('spine', curve([(-4.4, .5, 0), (-2, 1.0, 0), (.6, 1.0, 0), (3.0, .5, 0), (5.0, .0, .3)], 6), np.interp(np.linspace(0, 1, 25), [0, .3, 1], [.24, .30, .08]), 9), **b)
    for i in range(6): x = -3.2 + i * 1.05; h = 3.1 * sin((i + 1.6) / 7.4 * pi) + .5; [m.put(spike([(x, .95, s * .1), (x - .15, 1.2 + h * .50, s * 1.35), (x - .10, .9 + h * .62, s * 2.0), (x + .15, .15, s * 1.75)][::1] if False else [(x, .3, s * 1.9), (x - .12, 1.5 + h * .25, s * 2.05), (x - .05, 1.0 + h * .72, s * 1.35), (x + .25, .9 + h * .80, s * .35)], .19, .15, up=(1, 0, 0), root=1, belly=.1, blunt=2.2, seg=8, sub=5), **b) for s in (1, -1)]
    s = np.array([-5.9, 1.05, 0]); sk = Model('sk', voxel=.12); m.put(clump([(s, (1.0, .72, .80)), (s + [-.9, -.12, 0], (.85, .46, .55)), (s + [-1.55, -.22, 0], (.55, .34, .42)), (s + [.35, .35, .45], (.42, .30, .30)), (s + [.35, .35, -.45], (.42, .30, .30))], .11, 3), name='skull', **b)
    for z in (1, -1): m.put(orb(s + [-.30, .12, z * .62], (.30, .24, .22), None, 12), c=0x3a2428).put(spike([s + [.5, .5, z * .45], s + [1.2, 1.3, z * .85], s + [2.0, 1.5, z * .95]], .17, .17, root=1, belly=.05, blunt=1.4), c=0x8a6c58, to=0xe8d4bc); [m.put(spike([s + [-1.9 + i * .28, -.32, z * (.26 + i * .05)], s + [-1.9 + i * .28, -.66, z * (.27 + i * .05)]], .07, .07, root=1, belly=.1), c=0xf6ecdc) for i in range(5)]
    m.brush = lambda t: t.mark(.34 - noise(t.P, 2.4, 3), c=0xa88c78, on=None, k=.5, soft=.06); return m
def make_fireplant():
    m = _new('fireplant', 512, .5, (900, 260)); rng = np.random.RandomState(3)
    for i in range(26): a = i * 2.4; t = .15 + .75 * i / 26; d = unit((sin(a) * t, 1, cos(a) * t)); h = lerp(1.25, .55, i / 26) * rng.uniform(.85, 1.1); m.put(move(leaf(h, .17, cup=.3, curl=.30, point=1.2, belly=.34, thick=.014, nu=2, nv=7), (sin(a) * .06, -.03, cos(a) * .06), d, (0, 1, 0)), f=lambda P, N, h=h: np.where(P[:, 1:2] < h * .4, rgb(0x6a1826) + (rgb(0xd83a1e) - rgb(0x6a1826)) * np.clip(P[:, 1:2] / (h * .4), 0, 1), rgb(0xd83a1e) + (rgb(0xffc24c) - rgb(0xd83a1e)) * np.clip((P[:, 1:2] - h * .4) / (h * .5), 0, 1)), glow=.0, glowTo=.25, far=1 if i % 2 else 2)
    return m
# ── 天阙 ──
MARBLE, WHITE, GILT = 0xb7b2c0, 0xf6f1ec, 0xe6b858
def make_skyarch():
    m = _new('skyarch', 1024, 1.2, (2200, 600)); c = dict(c=MARBLE, to=WHITE, sharp=.45, edge=.25, name='rock')
    for s in (1, -1):
        p = np.array([s * 2.0, 0, 0]); m.put(lathe([(0, 0), (.78, 0), (.78, .34), (.60, .42), (.56, .62), (.50, .70), (.44, 3.6), (.52, 3.7), (.62, 3.92), (.62, 4.10), (0, 4.10)], 16, at=p), **c)
        for y, r in ((.66, .57), (3.66, .54), (4.02, .65)): m.put(ring(p + [0, y, 0], (0, 1, 0), r, .035, 24, 6), c=GILT, metal=.85, far=1)
    for i in range(11): a = lerp(-pi / 2, pi / 2, i / 10); rock_of(m, (sin(a) * 2.0, 4.15 + cos(a) * 2.0, 0), (.30, .40 if i != 5 else .58, .46), 850 + i, (0, 0, -a), MARBLE, WHITE, .14, .02, edge=.25)
    m.put(tube('band', [(sin(a) * 1.56, 4.15 + cos(a) * 1.56, .0) for a in np.linspace(-pi / 2, pi / 2, 25)], [[.04, .30]] * 25, 6, up=(0, 0, 1)), c=GILT, metal=.85)
    m.put(move(crystal(.80, .20, 4, tip=.5, waist=.4, mid=.5, flat=.5, edge=.02), (0, 6.05, .42)), c=0x5ab4e8, to=0xe8fbff, along=((0, 6, 0), (0, 6.9, 0)), gloss=.9, glow=.2, sharp=.35); m.put(ring((0, 6.45, .45), (0, 0, 1), .42, .04, 26, 7), c=GILT, metal=.85)
    B = [((-2.2, 5.0, .15), (.8, .5, .5)), ((-2.35, 3.4, .35), (.35, 1.0, .35)), ((1.6, 6.0, .1), (.7, .35, .45))]; m.put(foliage(B, 9, .28, 'round', 4, 6, inner=.4, hang=.9), f=crown(0x4a8240, 0x86bc4c, 0xd8e87c, 2, 6), name='leaves'); m.extras['leafy'] = True; m.brush = lambda t: (strata(t, .7, 0x9a94a6, k=.25), moss(t, 1.02, .8)); return m
def make_skycolumn():
    """two that stand, and one that thought better of it"""
    m = _new('skycolumn', 1024, 1.0, (1500, 420)); c = dict(c=MARBLE, to=WHITE, sharp=.45, edge=.25, name='rock')
    for x, z, h, k in ((0, 0, 4.4, 1), (1.9, .5, 2.4, .9)): m.put(lathe([(0, -.2), (.70 * k, -.2), (.70 * k, .30), (.54 * k, .38), (.50 * k, .60), (.44 * k, .66), (.40 * k, h - .4), *([(.48 * k, h - .3), (.60 * k, h - .05), (.60 * k, h + .16), (0, h + .16)] if k == 1 else [(.36 * k, h - .1), (.10, h + .10), (0, h)])], 14, at=(x, 0, z)), **c); m.put(ring((x, .62, z), (0, 1, 0), .51 * k, .03, 22, 6), c=GILT, metal=.85, far=1)
    m.put(ring((0, 4.12, 0), (0, 1, 0), .53, .03, 22, 6), c=GILT, metal=.85, far=1); m.put(move(lathe([(0, 0), (.38, 0), (.38, 1.3), (0, 1.36)], 14), (.9, .38, 1.5), (1, .05, .35)), **c); m.put(move(lathe([(0, 0), (.37, 0), (.40, .5), (0, .5)], 14), (2.7, .36, 1.9), (.7, .3, 1)), **c)
    for i in range(5): rock_of(m, (sin(i * 1.7) * 1.4 + .8, .06, cos(i * 1.7) * 1.1 + .6), (.24, .16, .20), 870 + i, (.2, i, .1), MARBLE, WHITE, .2, .1)
    m.brush = lambda t: (t.mark(np.where(t.on('rock') & (t.P[:, 1] > .7), np.abs(((np.arctan2(t.P[:, 0], t.P[:, 2]) * 14 / TAU) % 1) - .5) * .18 - .02, 1), c=0xa29cae, on='rock', k=.35), moss(t, .92, 1.0)); return m
def make_islet():
    """a piece of country in the sky, with what was built on it"""
    m = _new('islet', 1024, 3.0, (2200, 520)); rng = np.random.RandomState(8)
    for i in range(20): a = rng.uniform(0, TAU); r = rng.uniform(0, 4.4) ** 1.0; h = lerp(6.5, 1.6, r / 4.6) * rng.uniform(.7, 1.1); m.put(move(peak(h, (rng.uniform(1.1, 1.9), rng.uniform(1.0, 1.7)), 900 + i, 7, waist=.80), (sin(a) * r, -.35, cos(a) * r), (0, -1, 0), (0, 0, 1)), c=0xb0a6b4, to=0x6e6478, along=((0, 0, 0), (0, -6, 0)), sharp=.5, edge=.35, name='rock')
    m.put(sheet(lambda u, v: (sin(u * TAU) * 5.3 * v * (1 + .10 * sin(u * TAU * 3 + 1) + .05 * sin(u * TAU * 7)), .30 * (1 - v ** 3) + .14 * sin(v * 5 + u * 9) * (1 - v) - .30 * v ** 6, cos(u * TAU) * 5.0 * v * (1 + .10 * sin(u * TAU * 3 + 1))), 48, 8, .35), f=lambda P, N: rgb(0x6c9c3c) + (rgb(0xb8d85c) - rgb(0x6c9c3c)) * fbm(P, .8, 3)[:, None], fuzz=.4)
    for x, h in ((-1.5, 2.3), (0, 2.6), (1.5, 1.5)): m.put(lathe([(0, 0), (.36, 0), (.30, .2), (.25, h - .2), (.36, h), (0, h)], 10, at=(x, .2, -1.2)), c=MARBLE, to=WHITE, sharp=.45)
    rock_of(m, (-.75, 2.75, -1.2), (1.05, .16, .32), 930, (0, 0, .05), MARBLE, WHITE, .16, .03); B = [((2.6, 1.7, 1.0), (1.0, .7, .95)), ((3.2, 1.3, .4), (.7, .5, .65)), ((-2.9, 1.2, .9), (.8, .55, .75))]; wood(m, [(2.7, .1, 1.0), (2.65, .8, 1.0), (2.7, 1.5, 1.0)], .13, .07, 7); wood(m, [(-2.9, .1, .9), (-2.9, .9, .9)], .10, .06, 6)
    m.put(foliage(B, 3.4, .42, 'round', 4, 6, inner=.8), f=crown(0x447a3a, 0x80b844, 0xd6e678, .6, 2.4), name='leaves'); m.extras['leafy'] = True; m.brush = lambda t: strata(t, .8, 0x7c7286, k=.3); return m
