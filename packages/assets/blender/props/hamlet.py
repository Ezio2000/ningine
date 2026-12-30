"""What somebody has built out there who is not much taller than a creature is (a creature is two metres tall here, a house three and a half): what tells which way the wind blows, a sluice, a hut, a boat, lanterns, a
tent; and what a creature makes for itself, a nest. Reference: games/lingye/design/b1_fengqi.webp … b7_tianque.webp"""
from forge import *
from lands import rock_of, wood, bark, moss, snow, strata, _new, MARBLE, WHITE, GILT, ROCK, LIT

PALE, PALER, DEEP = 0x8a8792, 0xd2cdd0, 0x56526a
WOOD = dict(c=0x6c4e3c, to=0xa88060); WOODY = dict(c=0x5a4238, to=0x8e6c56)
WARM = dict(c=0xffb040, to=0xfff0b0, glow=.55, glowTo=.8)
def box(m, h, p, sd=1, bevel=.14, rough=.03, turn=(0, 0, 0), name='wood', **k): m.put(move(stone(h, sd, bevel, rough), p, turn=turn), **{'along': ((p[0], p[1] - h[1], p[2]), (p[0], p[1] + h[1], p[2])), 'sharp': .5, 'name': name, **k}); return m
def pole(m, a, b, r0, r1=None, seg=9, name='wood', **k): m.put(tube('pole', [a, b], [r0, r1 or r0], seg), name=name, **{**WOOD, **k}); return m

# ── everywhere ──
def make_nest():
    """草窝: a thick ring of straw somebody has plaited and turned round in, deep in the middle and lined with down; a leaf, a twig and a daisy have come along with it. Reference: b8_nest.webp"""
    m = _new('nest', 512, .5, (1600, 420)); R = np.random.RandomState(5)
    def on(a, q, k=1.0): q = np.radians(q); r = .745 + cos(q) * .185 * k; return np.array([sin(a) * r, .225 + sin(q) * .215 * k, cos(a) * r])   # a: how far round, q: how far over the rim (0 its outside, 90 the top of it, 180 its inside)
    m.put(lathe([(.80, -.12), (.89, .05), (.925, .22), (.87, .36), (.745, .42), (.62, .36), (.54, .22), (.42, .10), (.26, .065), (0, .055)], 30), c=0x74481f, to=0xcf9434, along=((0, .04, 0), (0, .42, 0)), name='bed')
    for k in range(24):
        s = 1 if k % 2 else -1; a = k / 24 * TAU + R.rand() * .06; l = .85 + R.rand() * .30; n = k % 3
        for j in (-1, 1): P = [on(a + s * l * (u - .5) + j * .050, -46 + 208 * u, 1.02 + .13 * sin(u * pi) + .02 * j) for u in np.linspace(0, 1, 6)]; m.put(tube('s', P, [.024, .060, .068, .068, .058, .018], 5), c=(0xb87828, 0xc98a30, 0xa86c24)[n], to=(0xf4cc62, 0xfce08a, 0xeabc52)[n], along=((0, .02, 0), (0, .46, 0)), sharp=2.4, far=2 if j > 0 else 1)
    for k in range(12): a = R.rand() * TAU; q = R.uniform(-15, 125); p = on(a, q, 1.05); d = unit(np.array([sin(a) * cos(np.radians(q)) + R.uniform(-.6, .6), .55 + R.rand() * .5, cos(a) * cos(np.radians(q)) + R.uniform(-.6, .6)])); l = R.uniform(.13, .24); m.put(tube('s', [p, p + d * l * .55, p + d * l + np.array([0, -.02, 0])], [.022, .022, .008], 4), c=0xd8a03c, to=0xffe694, sharp=2.4, far=1)
    for k in range(12): a = R.rand() * TAU; r = R.rand() ** .6 * .44; q = R.rand() * TAU; h = .085 + r * .12; m.put(tube('s', [[sin(a) * r, h, cos(a) * r], [sin(a) * r + sin(q) * .12, h + .03, cos(a) * r + cos(q) * .12], [sin(a) * r + sin(q) * .24, h, cos(a) * r + cos(q) * .24]], [.018, .022, .010], 3), c=0x9a6c2c, to=0xd8ac54, far=1)
    for k in range(15): a = k / 15 * TAU + R.uniform(-.1, .1); r = .40 + R.uniform(-.04, .02); o = np.array([sin(a), 0, cos(a)]); m.put(move(leaf(R.uniform(.30, .40), R.uniform(.24, .30), cup=.40, curl=.30, point=1.2, belly=.5, thick=.05, nu=3, nv=4), o * r + [0, .07, 0], o * .75 + [R.uniform(-.25, .25), 1, R.uniform(-.25, .25)], -o), c=0xc4a896, to=0xfffaf2, sharp=2.4, along=(o * r + [0, .07, 0], o * (r + .16) + [0, .36, 0]))
    for a, q, t, l in ((.55, 22, .55, .44), (2.25, 34, -.5, .40), (3.95, 20, .6, .44), (5.35, 30, -.55, .42)): o = np.array([sin(a), .35, cos(a)]); g = np.array([cos(a), 0, -sin(a)]); m.put(move(leaf(l, l * .62, cup=.12, curl=.30, point=1.5, belly=.42, thick=.02, nu=4, nv=5), on(a, q, 1.42), g * np.sign(t) + [0, abs(t), 0], o), c=0x3c8a34, to=0x92d45c, sharp=2.0, along=(on(a, q, 1.4), on(a, q, 1.4) + (g * np.sign(t) + [0, abs(t), 0]) * l))
    for a, l in ((1.45, .62), (3.25, -.55), (4.85, .58)): P = [on(a + l * u, -30 + 150 * u, 1.22 + .20 * u) for u in (0, .35, .7, 1)]; m.put(tube('t', P, [.026, .026, .022, .012], 6), c=0x46302a, to=0x86624c); m.put(tube('t', [P[2], P[2] + unit(P[3] - P[1]) * .10 + [0, .09, 0]], [.017, .009], 5), c=0x46302a, to=0x86624c)
    for a, q in ((6.05, 18), (6.24, 46), (2.95, 26)):
        p = on(a, q, 1.34); n = unit(on(a, q, 1.6) - on(a, q, .4)); x, y, z = basis(n); m.put(orb(p + n * .022, (.028, .028, .028), None, 6), c=0xf0a828, to=0xffe06a)
        for j in range(5): b = j / 5 * TAU; d = x * cos(b) + y * sin(b); m.put(move(leaf(.078, .060, cup=.1, curl=-.12, point=1.6, belly=.6, thick=.012, nu=2, nv=2), p + n * .012 + d * .012, d + n * .20, n), c=0xf2e6ee, to=0xffffff, far=1)
    return m
# ── 风起原: what tells which way it blows ──
def make_vanepole():
    """the stick of a pinwheel: its wheel turns at (0, 1.75, .14)"""
    m = _new('vanepole', 256, .4, (140, 50)); pole(m, (0, -.2, 0), (0, 1.86, 0), .055, .040); m.put(tube('pin', [(0, 1.75, -.02), (0, 1.75, .15)], [.03, .03], 7), c=0xd8a850, metal=.7); return m
def _vanes(name, a, b):
    m = _new(name, 512, .3, (620, 200)); m.put(orb((0, 0, .05), (.085, .085, .06), None, 10), c=0xe8b850, to=0xfff0b0, metal=.6)
    for i in range(6):
        q = i / 6 * TAU; u = np.array([sin(q), cos(q), 0]); w = np.array([cos(q), -sin(q), 0])
        def f(p, v, u=u, w=w): r = v * .74; s = sin(min(1, v * 1.15) * pi) ** .7; return u * r + w * (p * .44 * s) + np.array([0, 0, .15 * p * p * s + .02])
        m.put(sheet(f, 5, 7, .018), c=a if i % 2 else b, to=0xfffdf6 if i % 2 == 0 else a, along=(u * .05, u * .8), ease=.5)
    return m
def make_vanes_red(): return _vanes('vanes_red', 0xd8584a, 0xf4e8d8)
def make_vanes_blue(): return _vanes('vanes_blue', 0x4a86c8, 0xf4e8d8)
def make_streamer():
    """a pole with two long cloths that fly toward +x"""
    m = _new('streamer', 512, .6, (520, 170)); pole(m, (0, -.3, 0), (0, 3.7, 0), .075, .055); m.put(orb((0, 3.78, 0), (.10, .13, .10), None, 10), c=0xe8b850, metal=.8); pole(m, (0, 3.5, 0), (.34, 3.42, 0), .03, .025, 6)
    for y, l, wd, c, to in ((3.30, 2.7, .52, 0xe0604a, 0xffa878), (2.55, 2.0, .40, 0xf2e2c4, 0xffffff)): m.put(sheet(lambda p, q, y=y, l=l, wd=wd: (.05 + q * l, y + wd * (.5 - p) * (1 - .55 * q) - .26 * q * q + .10 * sin(q * 7), .20 * sin(q * 5.5 + p) * q), 4, 14, .02), c=c, to=to, along=((0, y, 0), (l, y, 0)), ease=.6)
    m.extras['leafy'] = True; return m
def make_fence():
    """two metres of it, along x: whoever made it had an axe and nothing else"""
    m = _new('fence', 512, .5, (300, 100)); [pole(m, (x, -.2, 0), (x + .02, .98, .01), .10, .085, 8) for x in (-1, 0)]; [m.put(tube('rail', [(-1.12, y, z), (-.3, y + .03, z), (1.12, y - .02, z)], [.055, .06, .05], 7), name='wood', **WOOD) for y, z in ((.42, .10), (.76, .10))]; m.brush = lambda t: bark(t, 0x4a342a, f=6); return m
def make_wheat():
    """tall and dry and in seed, as wide as a creature: it burns like tinder"""
    m = _new('wheat', 512, .6, (1500, 420)); rng = np.random.RandomState(51)
    for i in range(76):
        a = i * 2.39996; r = .74 * math.sqrt((i + .5) / 76); d = unit([sin(a) * .6 + .55, 0, cos(a) * .6]); h = rng.uniform(.72, 1.05) * (1.12 - .22 * r); o = np.array([sin(a) * r, -.05, cos(a) * r]); b = rng.uniform(.22, .42)
        m.put(spike([o, o + [0, h * .55, 0] + d * b * .25, o + [0, h, 0] + d * b], .040, .010, d, .8, .2, 1.3, 4, 3), c=0x7e8a3c, to=0xe6cf6e, along=((0, 0, 0), (0, 1.0, 0)), far=2 if i % 3 == 0 else 1 if i % 3 == 1 else 0)
    for i in range(26):
        a = i * 2.4 + 1; r = .64 * math.sqrt((i + .5) / 26); d = unit([sin(a) * .5 + .7, 0, cos(a) * .5]); h = rng.uniform(1.10, 1.36) * (1.06 - .16 * r); o = np.array([sin(a) * r, -.03, cos(a) * r]); t = o + [0, h, 0] + d * .36; m.put(tube('stem', curve([o, o + [0, h * .6, 0] + d * .09, t], 3), np.linspace(.014, .009, 7), 4), c=0x93903c, to=0xf0d880, far=1)
        m.put(spike([t - d * .02, t + d * .12 + [0, .00, 0], t + d * .27 + [0, -.07, 0]], .058, .050, (0, 1, 0), .55, .5, 1.2, 6, 3), c=0xd8a83c, to=0xfff0a8, along=(t, t + d * .3), far=2 if i % 2 else 1)
    m.extras['leafy'] = True; return m

# ── 流金谷: a sluice, and what goes with it ──
def make_sluice():
    """the gate the water is let out of: it comes out toward +z, under the board, two metres wide; its wheel (waterwheel) turns at (-2.0, 1.55, .1) about z"""
    m = _new('sluice', 1024, 1.0, (1700, 500)); t = dict(c=0x3f6a62, to=0x92c4a4)
    for x in (-1.25, 1.25): box(m, (.17, 1.75, .17), (x, 1.55, 0), 3, .1, .02, **WOODY); box(m, (.15, 1.2, .15), (x, 1.0, -1.1), 4, .1, .02, **WOODY); rock_of(m, (x * 1.12, .22, .05), (.42, .42, .62), 61 + int(x), (0, .1, 0), PALE, PALER, .3, .1)
    for y in (3.05, 2.25): box(m, (1.62, .13, .13), (0, y, .02), 5, .1, .02, **WOODY)
    for i in range(5): box(m, (.235, .52, .06), (-.98 + i * .49, 1.62, .10), 70 + i, .1, .02, turn=(0, 0, .01 * (i - 2)), **WOOD)
    m.put(ring((0, 2.62, .14), (0, 0, 1), .26, .045, 18, 6), **WOODY); [pole(m, (-.24 * cos(a), 2.62 - .24 * sin(a), .14), (.24 * cos(a), 2.62 + .24 * sin(a), .14), .025, seg=5, **WOODY) for a in (0, pi / 2)]
    def roof(s): return lambda u, v: (lerp(-1.95, 1.95, u), 3.95 - .72 * v ** .8 - .10 * v * (1 - v) + .10 * (abs(u - .5) * 2) ** 3, s * (.02 + 1.02 * v) - .1)
    for s in (1, -1): m.put(sheet(roof(s), 14, 6, .10), along=((0, 3.2, 0), (0, 4, 0)), name='roof', gloss=.2, **t)
    m.put(tube('ridge', [(-1.98, 4.02, -.1), (0, 3.95, -.1), (1.98, 4.02, -.1)], [.10, .09, .10], 8), c=0xc89a4c, to=0xf0d08c)
    def brush(q): bark(q, 0x3a2a24, f=5); k = q.on('roof'); q.mark(np.where(k, np.abs(((q.P[:, 0] * 3.2) % 1) - .5) * .3 - .05, 1), c=0x2e5450, on='roof', k=.6)
    m.brush = brush; return m
def make_waterwheel():
    m = _new('waterwheel', 512, .8, (1300, 380)); [m.put(ring((0, 0, z), (0, 0, 1), 1.42, .075, 30, 6), name='wood', **WOODY) for z in (-.26, .26)]; m.put(tube('axle', [(0, 0, -.55), (0, 0, .55)], [.15, .15], 10), name='wood', **WOOD); m.put(orb((0, 0, .56), (.12, .12, .07), None, 10), c=0xc89a4c, metal=.7)
    for i in range(12):
        a = i / 12 * TAU; u = np.array([sin(a), cos(a), 0]); box(m, (.24, .025, .30), u * 1.42, 80 + i, .1, .02, turn=(0, 0, -a), **WOOD)
        if i % 2 == 0: [pole(m, u * .1 + [0, 0, z], u * 1.42 + [0, 0, z], .05, .045, 6, **WOODY) for z in (-.26, .26)]
    m.brush = lambda t: bark(t, 0x3a2a24, f=6); return m
def _lantern(name, white=False):
    """a stone lantern that somebody lights at dusk"""
    m = _new(name, 512, .7, (900, 260)); c = dict(c=0x8b8894, to=0xd6d2d2, sharp=.45, edge=.4, name='rock')
    m.put(lathe([(0, -.1), (.42, -.1), (.42, .14), (.32, .22), (0, .22)], 6), **c); m.put(lathe([(.17, .2), (.14, .55), (.17, .92), (.36, 1.0), (.36, 1.10), (0, 1.10)], 6), **c)
    m.put(lathe([(.21, 1.12), (.21, 1.50), (0, 1.50)], 6), **WARM); [box(m, (.045, .21, .045), (sin(a) * .25, 1.31, cos(a) * .25), 90 + i, .1, .01, turn=(0, a, 0), **c) for i, a in enumerate(np.arange(6) / 6 * TAU)]
    m.put(lathe([(.30, 1.48), (.56, 1.54), (.50, 1.62), (.20, 1.82), (0, 1.86)], 6), **c); m.put(lathe([(0, 1.84), (.10, 1.86), (.13, 1.95), (.05, 2.08), (0, 2.12)], 8), **c)
    if white: m.put(clump([((0, 1.84, 0), (.34, .11, .34))] + [((sin(a) * .34, 1.66, cos(a) * .34), (.19, .09, .19)) for a in np.arange(6) / 6 * TAU] + [((sin(a) * .36, .14, cos(a) * .36), (.17, .09, .17)) for a in np.arange(5) / 5 * TAU], .045, 5, keep=.3), c=0xc6d2ee, to=0xffffff, along=((0, 0, 0), (0, 1.9, 0)), fuzz=.5, name='snow')
    m.brush = lambda t: strata(t, 3, DEEP, k=.15) if white else (strata(t, 3, DEEP, k=.15), moss(t, .90, 2.2)); return m
def make_lantern(): return _lantern('lantern')
def make_lantern_snow(): return _lantern('lantern_snow', True)
def make_spout():
    """a pipe of bamboo that water runs out of, toward +x"""
    m = _new('spout', 256, .5, (420, 140)); g = dict(c=0x6f8a3a, to=0xc8d878)
    for a, b, r in (((-.95, 1.24, 0), (.62, 1.02, 0), .085), ((-.55, -.2, .16), (-.55, 1.42, .16), .06), ((-.55, -.2, -.16), (-.55, 1.42, -.16), .06)): A, B = np.array(a), np.array(b); m.put(tube('cane', [A, B], [r, r], 9), name='cane', **g); [m.put(ring(lerp(A, B, k), unit(B - A), r * 1.05, .014, 12, 5), c=0x8a9a4a, far=1) for k in (.12, .38, .64, .9)]
    m.put(tube('tie', [(-.55, 1.14, -.20), (-.55, 1.20, .20)], [.05, .05], 7), c=0xb08c58, to=0xe8cc90); m.put(orb((.63, 1.02, 0), (.01, .066, .066), None, 8), c=0x3a4a20); return m

# ── 鸣雷滩 ──
def make_menhir():
    """it has stood here longer than the gate has, and somebody ties it a new rope every year. The lightning knows it"""
    m = _new('menhir', 1024, 1.0, (1000, 300)); m.put(move(peak(3.5, .72, 5, 7, (.10, .04), .84, .12), (0, -.35, 0)), c=0x4c4664, to=0x9a94b4, along=((0, 0, 0), (0, 3.2, 0)), sharp=.5, edge=.6, name='rock')
    for i, (x, z, s) in enumerate(((.7, .4, .30), (-.6, .55, .24), (-.75, -.3, .34), (.5, -.65, .26))): rock_of(m, (x, .08, z), (s, s * .8, s), 110 + i, (0, i, 0), 0x4c4664, 0x9a94b4, .3, .12)
    r = lambda a: np.array([sin(a) * .69, 1.46 + .05 * sin(a * 2), cos(a) * .66]); A = np.linspace(0, TAU, 33)
    for ph in (0, pi): m.put(tube('rope', [r(a) + np.array([sin(a), 0, cos(a)]) * .05 * cos(a * 14 + ph) + [0, .055 * sin(a * 14 + ph), 0] for a in A], [.062] * 33, 7), c=0xb89a62, to=0xf0dcA8, name='rope')
    for a in (-.75, 0, .75, 2.4, 3.6): p = r(a) * [1.12, 1, 1.12]; m.put(sheet(lambda u, v, p=p, a=a: p + np.array([cos(a), 0, -sin(a)]) * ((u - .5) * .20 + (.07 if int(v * 3.99) % 2 else -.07)) + [0, -.10 - v * .52, 0], 2, 12, .014), c=0xe8e4f0, to=0xffffff, far=1); [m.put(spike([p * [1.02, 1, 1.02] + [0, .02, 0], p * [1.03, 1, 1.03] + [0, -.34, 0]], .05, .05, root=.6, belly=.4, blunt=1.2, seg=6, sub=2), c=0xb89a62, to=0xf0dca8, far=1)]
    m.brush = lambda t: (strata(t, 1.6, 0x342e4a, k=.4), moss(t, .92, 1.6, 0x6c9a8c, 0x3e6a66)); return m
def make_boat():
    """somebody will be back for it. Its bow is toward +x"""
    m = _new('boat', 1024, .9, (1500, 440)); w = dict(c=0x54404a, to=0x96767c)
    hull = lambda u, v: (lerp(-1.7, 1.9, u) * (1 - .06 * v), .05 + .62 * (1 - v) ** 1.0 * 1 + .34 * (abs(u - .45) * 1.9) ** 2.4 * (1 - .5 * v), 0)
    for s in (1, -1):
        def f(u, v, s=s): b = .72 * (sin(np.clip(.06 + .90 * u, 0, 1) * pi) ** .55); x, y, _ = hull(u, v); return (x, y, s * b * (1 - v ** 2.2))
        m.put(sheet(f, 20, 7, .06), name='wood', along=((0, 0, 0), (0, .9, 0)), **w); m.put(tube('gunwale', [np.array(f(u, 0)) + [0, .03, 0] for u in np.linspace(0, 1, 16)], [.055] * 16, 6), name='wood', **WOOD)
    for x in (-.9, .0, .85): box(m, (.13, .035, .60 if x < .5 else .46), (x, .56, 0), 120, .1, .02, **WOOD)
    pole(m, (.25, .1, 0), (.25, 2.9, 0), .06, .045, 8, **WOODY); pole(m, (.25, 2.35, -.62), (.25, 2.35, .62), .035, .03, 6, **WOODY); m.put(sheet(lambda u, v: (.29 + .22 * sin(v * pi) * (1 - abs(u - .5)), 2.33 - 1.15 * v - .10 * sin(u * 9) * v, lerp(-.58, .58, u)), 8, 7, .02), c=0xb0a0b8, to=0xf0e8f0)
    m.put(lathe([(.02, 1.18), (.13, 1.12), (.15, .98), (.12, .84), (.02, .80)], 8, at=(-1.35, .30, 0)), far=1, **WARM); pole(m, (-1.35, .5, 0), (-1.35, 1.75, 0), .03, .025, 6, **WOODY); m.brush = lambda t: bark(t, 0x342630, f=4); return m
def _hut(name, wall, thatch, cold=False):
    """one room and a lamp. Its door is toward +z"""
    m = _new(name, 1024, 1.1, (2000, 560)); rock_of(m, (0, .06, 0), (1.72, .26, 1.42), 130, (0, 0, 0), PALE, PALER, .18, .06)
    for i in range(6): y = .42 + i * .27; [pole(m, (-1.36, y, z), (1.36, y, z), .145, seg=8, **wall) for z in (1.05, -1.05)]; [pole(m, (x, y + .02, -1.20), (x, y + .02, 1.20), .145, seg=8, **wall) for x in (1.22, -1.22)]
    for s in (1, -1): m.put(tube('gable', [(-1.18 * 0, 0, 0), (0, .01, 0)], [.01, .01], 5), c=0x3a2a24, far=2); m.put(sheet(lambda u, v, s=s: (s * 1.24, lerp(2.0, 2.95, v), lerp(-1.1, 1.1, u) * (1 - v)), 4, 4, .10), name='wood', **wall)
    for s in (1, -1): m.put(sheet(lambda u, v, s=s: (lerp(-1.72, 1.72, u), 3.10 - 1.36 * v - .10 * sin(v * pi) - .05 * sin(u * 23) * v, s * 1.62 * v ** .92), 18, 8, .20 if not cold else .12), along=((0, 1.7, 0), (0, 3.2, 0)), name='thatch', **thatch)
    if cold: m.put(clump([((x, 3.05 - .02 * abs(x), 0), (.46, .20, .34)) for x in (-1.3, -.65, 0, .65, 1.3)] + [((x, 2.52, s * .72), (.44, .16, .44)) for x in (-1.4, -.7, 0, .7, 1.4) for s in (1, -1)] + [((x, 1.96, s * 1.34), (.42, .15, .32)) for x in (-1.45, -.72, 0, .72, 1.45) for s in (1, -1)], .06, 5, keep=.26), c=0xc6d2ee, to=0xffffff, along=((0, 1.8, 0), (0, 3.2, 0)), fuzz=.5, name='snow'); box(m, (.24, .62, .24), (-.75, 3.2, -.45), 131, .15, .05, name='rock', c=0x7a7888, to=0xb8b4bc); m.put(clump([((-.75, 3.84, -.45), (.30, .10, .30))], .05, 4), c=0xe4ecfa, to=0xffffff)
    box(m, (.34, .66, .06), (.42, .96, 1.20), 132, .08, .02, c=0x4a342c, to=0x84604a); m.put(orb((.66, .95, 1.27), .035, None, 6), c=0xe0b050, metal=.8, far=1); box(m, (.30, .28, .05), (-.56, 1.28, 1.19), 133, .08, .01, name='lamp', **WARM); [pole(m, a, b, .035, seg=5, **WOODY) for a, b in (((-.56, 1.0, 1.25), (-.56, 1.56, 1.25)), ((-.86, 1.28, 1.25), (-.26, 1.28, 1.25)))]
    m.brush = lambda t: bark(t, 0x3a2a24, f=5); return m
def make_hut(): return _hut('hut', dict(c=0x5a4650, to=0x927a80), dict(c=0x6e5c58, to=0xc8ac8c, fuzz=.4))
def make_hut_snow(): return _hut('hut_snow', dict(c=0x6a4c3c, to=0xa88064), dict(c=0x5a463e, to=0x8a6c58), True)

# ── 镜霜湖 ──
def make_sledge():
    m = _new('sledge', 512, .5, (700, 210))
    for z in (-.42, .42): wood(m, [(-1.1, .06, z), (-.2, .05, z), (.75, .06, z), (1.12, .30, z), (1.02, .58, z)], .055, .05, 7, 0x6c4e3c, 0xa88060, 5, k=([0, 1], [.055, .05])); [pole(m, (x, .06, z), (x, .36, z), .04, seg=6) for x in (-.7, .0, .6)]
    for i in range(5): box(m, (.84, .03, .085), (-.05, .40, -.40 + i * .20), 140 + i, .1, .02, **WOOD)
    m.put(clump([((-.5, .48, .1), (.42, .11, .34)), ((.2, .46, -.15), (.36, .08, .26))], .04, 5, keep=.4), c=0xc6d2ee, to=0xffffff, fuzz=.5); m.put(tube('cord', curve([(1.05, .5, -.4), (1.5, .30, -.1), (1.62, .08, .3), (1.3, .03, .55)], 4), [.018] * 13, 5), c=0xc89a5c, far=1); m.brush = lambda t: bark(t, 0x4a342a, f=6); return m
# ── 熔心崖 ──
def make_skull():
    """what looks out at the field from here has been doing so for a long time. It looks toward +x"""
    m = _new('skull', 1024, 1.0, (2200, 620)); b = dict(c=0xb89c84, to=0xf8ead6)
    m.put(clump([((0, 1.15, 0), (1.05, .82, .86)), ((.95, 1.00, 0), (.90, .50, .60)), ((1.75, .86, 0), (.62, .36, .44)), ((2.25, .80, 0), (.36, .30, .34)), ((-.35, 1.55, .42), (.44, .32, .30)), ((-.35, 1.55, -.42), (.44, .32, .30)), ((.35, 1.55, .50), (.46, .15, .22)), ((.35, 1.55, -.50), (.46, .15, .22))], .075, 4), along=((0, .4, 0), (0, 1.9, 0)), name='bone', **b)
    m.put(clump([((-.2, .42, .62), (.55, .22, .16)), ((-.2, .42, -.62), (.55, .22, .16)), ((.6, .22, .50), (.62, .17, .15)), ((.6, .22, -.50), (.62, .17, .15)), ((1.4, .14, .34), (.52, .15, .16)), ((1.4, .14, -.34), (.52, .15, .16)), ((1.95, .12, 0), (.34, .16, .32))], .065, 4), along=((0, 0, 0), (0, .6, 0)), name='bone', **b)
    for s in (1, -1):
        m.put(orb((.42, 1.22, s * .62), (.32, .25, .20), (0, 0, .25), 12), c=0x2c1a20); m.put(orb((2.28, .98, s * .15), (.12, .09, .07), None, 8), c=0x2c1a20); m.put(spike([(-.6, 1.65, s * .45), (-1.4, 2.25, s * .72), (-2.3, 2.45, s * .66), (-3.0, 2.25, s * .45)], .22, .22, root=1, belly=.08, blunt=1.4, seg=8, sub=5), c=0x8a6e5c, to=0xecd8c0); m.put(spike([(-.75, 1.2, s * .7), (-1.4, 1.35, s * 1.1), (-1.9, 1.2, s * 1.35)], .13, .13, root=1, belly=.05, blunt=1.4), c=0x8a6e5c, to=0xecd8c0)
        for i in range(6): x = .75 + i * .29; z = s * (.50 - .045 * i); m.put(spike([(x, .66, z), (x + .02, .34 + .03 * (i % 2), z * 1.02)], .075, .06, root=1, belly=.1, blunt=1.3, seg=6, sub=2), c=0xf0e0c8, to=0xffffff, far=1); i < 5 and m.put(spike([(x + .14, .26, z * .92), (x + .15, .56, z * .94)], .065, .055, root=1, belly=.1, blunt=1.3, seg=6, sub=2), c=0xf0e0c8, to=0xffffff, far=1)
    m.brush = lambda t: (t.mark(np.where(t.on('bone'), .34 - noise(t.P, 2.4, 3), 1), c=0xa08468, on='bone', k=.5, soft=.06), t.mark(np.where(t.on('bone'), np.abs(fbm(t.P, 1.6, 8) - .5) - .012, 1), c=0x7a5e4c, on='bone', k=.5, soft=.02)); return m
def make_tent():
    """round, of red cloth over poles, with a fire inside. Its door is toward +z"""
    m = _new('tent', 1024, 1.0, (1600, 460)); r = dict(c=0x9c3c34, to=0xe88464); n = 10
    for i in range(n): a = (i + .5) / n * TAU; pole(m, (sin(a) * 1.42, -.1, cos(a) * 1.42), (sin(a) * 1.36, 1.42, cos(a) * 1.36), .07, seg=7, **WOODY)
    m.put(lathe([(1.34, .05), (1.30, 1.35)], 20), c=0xb89474, to=0xf0dcb8, name='wall'); m.put(lathe([(1.40, .30), (1.40, .42)], 20), **WOOD); m.put(lathe([(1.37, 1.18), (1.37, 1.28)], 20), **WOOD)
    m.put(sheet(lambda u, v: (sin(u * TAU) * lerp(.16, 1.86, v) * (1 + .03 * abs(sin(u * TAU * n / 2)) * v), 2.80 - 1.35 * v ** .82 - .12 * v * abs(sin(u * TAU * n / 2)), cos(u * TAU) * lerp(.16, 1.86, v) * (1 + .03 * abs(sin(u * TAU * n / 2)) * v)), 60, 9, .05), along=((0, 1.3, 0), (0, 2.9, 0)), name='cloth', **r); [m.put(spike([(sin(a) * 1.85, 1.36, cos(a) * 1.85), (sin(a) * 1.88, 1.12, cos(a) * 1.88)], .12, .03, (0, 0, 1), root=1, belly=0, blunt=1.2, seg=5, sub=2), c=0xe8b050, far=1) for a in np.arange(n) / n * TAU]
    for i in range(5): a = i / 5 * TAU; pole(m, (sin(a) * .25, 2.62, cos(a) * .25), (-sin(a) * .16, 3.25, -cos(a) * .16), .035, seg=5, **WOODY)
    box(m, (.40, .58, .05), (0, .60, 1.34), 160, .1, .02, name='lamp', **WARM); [box(m, (.25, .60, .05), (s * .42, .62, 1.42), 161, .1, .03, turn=(0, s * .5, 0), **r) for s in (1, -1)]
    def brush(t): k = t.on('cloth'); a = np.arctan2(t.P[:, 0], t.P[:, 2]); q = np.abs(((a * n / TAU / 1) % 1) - .5); t.mark(np.where(k, (q - .22) * .6, 1), c=0xf0dcc0, on='cloth', k=.10, soft=.03); bark(t, 0x3a2a24, f=6)
    m.brush = brush; return m
def make_cart():
    """what they dig for here"""
    m = _new('cart', 512, .7, (1100, 330)); [box(m, (.72, .06, .46), (0, .62, 0), 170, .1, .02, **WOOD), [box(m, (.74, .20, .04), (0, .84, z), 171, .1, .02, **WOOD) for z in (.46, -.46)], [box(m, (.04, .20, .46), (x, .84, 0), 172, .1, .02, **WOOD) for x in (.74, -.74)]]
    for z in (.60, -.60): m.put(ring((-.05, .42, z), (0, 0, 1), .40, .06, 20, 6), name='wood', **WOODY); [pole(m, (-.05 - .38 * cos(a), .42 - .38 * sin(a), z), (-.05 + .38 * cos(a), .42 + .38 * sin(a), z), .028, seg=5, **WOODY) for a in (0, pi / 3, 2 * pi / 3)]; pole(m, (.7, .62, z * .7), (1.65, .50, z * .7), .045, seg=6)
    for i, (x, z, h, tx, tz) in enumerate(((-.35, .1, .95, .15, .1), (.05, -.15, 1.15, -.05, -.12), (.4, .12, .85, -.2, .15), (-.1, .22, .6, .1, .35), (.3, -.25, .65, -.15, -.35), (-.5, -.22, .6, .35, -.2))): m.put(move(crystal(h, .17, 6), (x, .72, z), (tx, 1, tz)), c=0xb02840, to=0xffa0a0, along=((x, .7, z), (x, 1.7, z)), gloss=.9, glow=.15, sharp=.4, edge=1.0, name='gem')
    m.brush = lambda t: bark(t, 0x3a2a24, f=6); return m

# ── 天阙 ──
def make_banner():
    m = _new('banner', 512, .5, (420, 140)); g = dict(c=GILT, to=0xfff0b8, metal=.8); m.put(tube('pole', [(0, -.2, 0), (0, 3.3, 0)], [.06, .05], 9), **g); m.put(orb((0, 3.42, 0), (.10, .15, .10), None, 10), **g); m.put(tube('bar', [(-.62, 3.0, .06), (.62, 3.0, .06)], [.035, .035], 7), **g); [m.put(orb((x, 3.0, .06), .07, None, 8), far=1, **g) for x in (-.64, .64)]
    cl = lambda u, v: ((u - .5) * 1.06, 2.97 - 1.62 * v - (.22 * (1 - abs(u - .5) * 2) * max(0, v - .8) / .2 if v > .8 else 0), .08 + .10 * sin(v * 5 + u * 2) * v); m.put(sheet(cl, 8, 12, .018), c=0x3f8a94, to=0x9ce0d8, along=((0, 1.3, 0), (0, 3, 0)), name='cloth')
    for s in (.04, .96): m.put(tube('hem', [np.array(cl(s, v)) + [0, 0, .012] for v in np.linspace(0, .98, 9)], [[.028, .012]] * 9, 5), far=1, **g)
    for i in range(3): p = np.array(cl(.5, .40)) + [0, .12 - .02 * i, .03]; m.put(move(leaf(.42 - .06 * (i != 1), .13, .1, .1), p + [0, -.16, 0], ((i - 1) * .75, 1, 0), (0, 0, 1)), far=1, **g)
    m.extras['leafy'] = True; return m
def make_gazebo():
    """round, with a dome the colour the sky is over it"""
    m = _new('gazebo', 1024, 1.0, (1700, 480)); w = dict(c=MARBLE, to=WHITE, sharp=.45, edge=.25, name='rock'); g = dict(c=GILT, to=0xfff0b8, metal=.85)
    for r, y in ((1.62, 0), (1.42, .16)): m.put(lathe([(0, y - .1), (r, y - .1), (r, y + .16), (0, y + .16)], 18), **w)
    for i in range(6): a = i / 6 * TAU; m.put(lathe([(.16, .30), (.17, .40), (.12, .46), (.105, 2.0), (.16, 2.10), (.17, 2.2)], 10, at=(sin(a) * 1.16, 0, cos(a) * 1.16)), **w)
    m.put(lathe([(.95, 2.18), (1.36, 2.18), (1.40, 2.34), (1.36, 2.46), (.9, 2.46)], 22), **w); m.put(ring((0, 2.34, 0), (0, 1, 0), 1.40, .035, 28, 6), **g); m.put(lathe([(1.28, 2.44), (1.22, 2.75), (.98, 3.12), (.60, 3.38), (.16, 3.50), (0, 3.52)], 22), c=0x3c8ca0, to=0xa4e4e0, name='dome', gloss=.35)
    for i in range(8): a = i / 8 * TAU; m.put(tube('rib', [(sin(a) * r, y, cos(a) * r) for r, y in ((1.29, 2.46), (1.23, 2.76), (.99, 3.13), (.61, 3.39), (.17, 3.51))], [.026] * 5, 5), far=1, **g)
    m.put(lathe([(0, 3.48), (.13, 3.52), (.10, 3.66), (.16, 3.78), (.05, 3.92), (0, 4.1)], 10), **g); return m
