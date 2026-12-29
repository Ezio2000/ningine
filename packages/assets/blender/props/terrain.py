"""What a land is made of where its ground breaks: the faces of its steps, and what lies about at the foot of them. Reference: design/t1_fengqi.webp … t7_tianque.webp.

A step's face (`…_a`, `_b`, `_c`: three that differ) is a piece of wall 2.2 m wide, one metre high, looking toward +z: its top is at y = 1 and reaches back into the hill to z = -1.15, its foot goes down to
y = -0.35. They are set side by side along the line where the ground steps down, as high as the step is there (engine: world/ledge), so what is on top of one has to pass for the ground it is let into."""
from forge import *
from lands import rock_of, wood, bark, moss, snow, strata, _new, MARBLE, WHITE, GILT

def courses(m, seed, rows, c, to, depth=.44, jut=.09, x0=-1.10, x1=1.10, bevel=.22, rough=.10, turn=.09, low=None, **k):
    """blocks laid in courses, their faces toward +z. rows: (from height, to height, how far back its face stands, (narrowest, widest)); low: the colour of what is lowest"""
    rng = np.random.RandomState(seed); n = 0
    for lo, hi, back, (w0, w1) in rows:
        x = x0 - rng.uniform(0, .25)
        while x < x1 - .14:
            w = min(rng.uniform(w0, w1), x1 + .22 - x); h = (hi - lo) * rng.uniform(.94, 1.12); d = depth * rng.uniform(.85, 1.2)
            rock_of(m, (x + w / 2, (lo + hi) / 2 + rng.uniform(-.02, .02), -back - d + rng.uniform(-jut, jut)), (w / 2 * 1.03, h / 2 * 1.03, d), seed * 37 + n, (rng.uniform(-.05, .05), rng.uniform(-turn, turn), rng.uniform(-.035, .035)), low if low is not None and lo < 0 else c, to, bevel, rough, **k); n += 1; x += w * .97
def fill(m, c, y=.93, z=-.50, x=1.10): m.put(move(stone((x, (y + .4) / 2, .34), 9, .1, .0), (0, (y - .4) / 2, z - .34)), c=c, to=c, name='fill', far=2)
def cap(m, seed, cols, lip=.10, drop=.14, back=-1.15, y=1.0, x=1.13, name='cap', thick=.09, fuzz=.3, wave=1.0, nu=40):
    """the ground on top of it, that comes over the edge and hangs down a little. cols: under the lip, on top, where the light is"""
    ph = np.random.RandomState(seed).uniform(0, 9, 5); a, b, c = (rgb(q) for q in cols)
    L = lambda q: lip + (.085 * sin(q * 2.3 + ph[0]) + .045 * sin(q * 5.3 + ph[1])) * wave; D = lambda q: drop * (.45 + .55 * abs(sin(q * 4.1 + ph[2])) * (.55 + .45 * sin(q * 11.7 + ph[3])))
    def f(u, v):
        q = lerp(-x, x, u)
        if v < .6: t = v / .6; return (q, y + .025 * sin(q * 3 + t * 4 + ph[4]) * sin(t * pi) - .02, lerp(back, L(q), t))
        t = (v - .6) / .4; k = min(1, t * 2.2) * pi / 2; return (q, y - .02 - .055 * (1 - cos(k)) - D(q) * max(0, t - .35) / .65, L(q) + .055 * sin(k) - .03 * max(0, t - .5))
    def paint(P, N): t = np.clip(fbm(P, 2.6, seed) * 1.5 - .25 + (noise(P * [1, .4, 1], 17, seed + 3) - .5) * .5, 0, 1)[:, None]; k = np.clip((y - .03 - P[:, 1:2]) / (.055 + drop), 0, 1) ** .8; q = b + (c - b) * t; return q + (a - q) * k * .85
    m.put(sheet(f, nu, 13, thick), f=paint, fuzz=fuzz, name=name)
def foot(m, seed, n, c, to, r=(.10, .26), z=(.02, .42), x=1.05, **k):
    """what has come down from it and lies at its foot"""
    rng = np.random.RandomState(seed + 70)
    for i in range(n): s = rng.uniform(*r); rock_of(m, (rng.uniform(-x, x), s * .30, rng.uniform(*z)), (s, s * rng.uniform(.55, .8), s * rng.uniform(.7, 1.0)), seed * 53 + i, (rng.uniform(-.3, .3), rng.uniform(0, 3), rng.uniform(-.3, .3)), c, to, .30, .15, **k)

# ── 风起原: pale stone in courses, turf over the edge of it ──
TURF = (0x4c7636, 0x7ea54c, 0xa6c460); PALE, PALER, PALEST = 0x7d7a8c, 0xc4bfca, 0x4d4a5e
def _ledge(n, seed, rows, k=3):
    m = _new('ledge_' + n, 1024, .9, (900, 260)); fill(m, 0x6c6a7c, z=-.34); courses(m, seed, rows, PALE, PALER, low=0x5f5c70); cap(m, seed, TURF); foot(m, seed, k, PALE, PALER); m.brush = lambda t: (strata(t, 2.0, PALEST, k=.30), moss(t, .86, 1.8, 0x7c9e48, 0x567836)); return m
def make_ledge_a(): return _ledge('a', 11, [(-.35, .16, .00, (.7, 1.2)), (.14, .60, .05, (.5, 1.0)), (.58, .96, .02, (.6, 1.3))])
def make_ledge_b(): return _ledge('b', 12, [(-.35, .36, -.02, (.8, 1.3)), (.34, .97, .06, (.6, 1.1))], 4)
def make_ledge_c(): return _ledge('c', 13, [(-.35, .10, -.05, (.6, 1.1)), (.08, .40, .06, (.5, .9)), (.38, .70, .00, (.7, 1.2)), (.68, .97, .08, (.5, 1.0))], 2)
def make_boulders():
    """three that have lain here since the ice went, moss on their heads"""
    m = _new('boulders', 1024, 1.2, (1100, 320))
    for p, s, sd, t in (((0, .62, 0), (1.05, .86, .92), 21, (.08, .3, .05)), ((1.25, .30, .55), (.60, .48, .55), 22, (.15, 1.1, .1)), ((-1.02, .20, .72), (.42, .34, .40), 23, (0, .6, .15)), ((.35, .10, 1.10), (.26, .20, .24), 24, (.2, .2, .1))): rock_of(m, p, s, sd, t, PALE, PALER, .55, .15, edge=.25)
    m.brush = lambda t: (strata(t, 1.1, PALEST, k=.22), moss(t, .56, 1.1, 0x84a84c, 0x5c8038)); return m
def make_boulder_low():
    """one, mostly under the turf"""
    m = _new('boulder_low', 512, .8, (420, 140)); rock_of(m, (0, .10, 0), (.78, .34, .60), 25, (.05, .4, .06), PALE, PALER, .5, .16, edge=.25); rock_of(m, (.70, .05, .35), (.34, .22, .30), 26, (.1, 1, .1), PALE, PALER, .5, .15, edge=.25); m.brush = lambda t: (strata(t, 1.4, PALEST, k=.2), moss(t, .66, 1.4, 0x84a84c, 0x5c8038)); return m
def make_bank():
    """the side of a stream, laid by the stream: flat stones on end and on top of each other. (low: half a metre; its top is level with the turf)"""
    m = _new('bank', 1024, .6, (900, 260)); courses(m, 31, [(-.30, .22, -.06, (.4, .9)), (.18, .50, .10, (.35, .8))], PALE, PALER, .26, .10, turn=.22, bevel=.30, low=0x56566a); foot(m, 31, 6, 0x6a687c, PALER, (.09, .20), (.05, .45)); m.brush = lambda t: (strata(t, 2.4, PALEST, k=.25), moss(t, .80, 2.0, 0x7c9e48, 0x567836)); return m
def make_slab():
    """a flat stone, let into the ground: one step of a path"""
    m = _new('slab', 512, .5, (260, 90)); m.put(plate(.62, .44, .15, 33, 7, .24, .90, .12, .02), c=PALE, to=PALER, along=((0, -.05, 0), (0, .15, 0)), sharp=.5, edge=.5, name='rock'); m.brush = lambda t: (strata(t, 3, PALEST, k=.15), moss(t, .98, 2.2, 0x7c9e48, 0x567836)); return m
def make_pebbles():
    """what a stream leaves where it is slow"""
    m = _new('pebbles', 512, .3, (700, 260)); rng = np.random.RandomState(35)
    for i in range(46): a = rng.uniform(0, TAU); r = .95 * math.sqrt(rng.uniform(0, 1)); s = rng.uniform(.045, .125) * (1.15 - .4 * r); q = rng.uniform(0, 1); m.put(orb((sin(a) * r, s * .22, cos(a) * r * .8), (s, s * .55, s * .8), (0, a, 0), 7), c=int(rng.choice([0x8d8a99, 0xa49fa9, 0x7a7c92, 0xb8b0ac])), to=0xd8d4d6, along=((0, 0, 0), (0, .12, 0)), far=2 if i % 2 else 1)
    return m
def make_log():
    """a tree that came down a long time ago"""
    m = _new('log', 1024, .9, (1000, 300)); wood(m, [(-1.75, .30, .05), (-.6, .30, 0), (.6, .27, .03), (1.7, .30, -.05)], .33, .27, 12, 0x5a463c, 0x8f745c, 4, k=([0, .5, 1], [.35, .30, .28]))
    for x, r in ((-1.93, .30), (1.86, .24)): m.put(move(lathe([(0, .02), (r * .55, .03), (r * .9, 0), (r, -.05)], 14), (x, .30, .05 if x < 0 else -.05), (-1 if x < 0 else 1, .02, 0)), c=0xd8b88c, to=0x9a7452, along=((x, .30, 0), (x, .30 + r, 0)), name='cut')
    wood(m, [(.5, .45, .05), (.7, .80, .22), (.72, 1.0, .40)], .10, .05, 7, 0x5a463c, 0x8f745c, 3, k=([0, 1], [.11, .05])); wood(m, [(-.7, .42, -.05), (-.95, .66, -.26)], .08, .05, 7, 0x5a463c, 0x8f745c, 3, k=([0, 1], [.09, .05]))
    for i, (x, z, s) in enumerate(((-.2, .30, .15), (.02, .33, .11), (-.38, .27, .10))): m.put(move(lathe([(0, 0), (s, .01), (s * .9, .05), (0, .07)], 14), (x, .28 + i * .06, z), (0, 1, .25)), c=0xc87a3c, to=0xf6d8a0, along=((x, .2, z - .1), (x, .4, z + .15)), gloss=.2)
    m.brush = lambda t: (bark(t, f=5), moss(t, .60, 1.3, 0x94b84a, 0x5c7e34, on='wood')); return m
def make_bush():
    m = _new('bush', 1024, .8, (2600, 620)); B = [((0, .50, 0), (.78, .52, .70)), ((.66, .36, .2), (.48, .36, .44)), ((-.62, .38, -.1), (.50, .38, .46)), ((.1, .34, .62), (.48, .33, .42))]
    for c, r in B: m.put(orb(c, np.array(r) * .62, None, 12), c=0x4a7a38, to=0x5c8c40, along=((0, 0, 0), (0, 1, 0)))
    m.put(foliage(B, 17, .30, 'round', 4, 5, inner=.80), f=crown(0x42743a, 0x76a648, 0xb6d068, .05, 1.05), name='leaves'); m.extras['leafy'] = True; return m
def make_tallgrass():
    """grass that nobody has trodden down: long blades, and some that are in seed. (pale: the land it stands in gives it its colour)"""
    m = _new('tallgrass', 512, .5, (700, 200)); rng = np.random.RandomState(41)
    for i in range(30):
        a = i * 2.39996; r = .26 * math.sqrt((i + .5) / 30); d = np.array([sin(a + rng.uniform(-.5, .5)), 0, cos(a + rng.uniform(-.5, .5))]); h = rng.uniform(.70, 1.12) * (1.1 - r); o = np.array([sin(a) * r, -.04, cos(a) * r]); bend = rng.uniform(.18, .46)
        m.put(spike([o, o + [0, h * .5, 0] + d * bend * .22, o + [0, h * .92, 0] + d * bend * .75, o + [0, h, 0] + d * bend * 1.25], .026, .006, d, .8, .2, 1.3, 4, 3), c=0x6f7a52, to=0xffffff, along=((0, 0, 0), (0, .95, 0)), far=2 if i % 3 == 0 else 1 if i % 3 == 1 else 0)
    for i in range(9):
        a = i * 2.4 + 1; d = np.array([sin(a), 0, cos(a)]); h = rng.uniform(1.05, 1.32); o = d * rng.uniform(.02, .16) + [0, -.03, 0]; t = o + [0, h, 0] + d * .34; m.put(tube('stem', curve([o, o + [0, h * .55, 0] + d * .08, t], 3), np.linspace(.010, .006, 7), 4), c=0x7c8458, to=0xf4ecc8, far=1)
        for j in range(5): q = t + d * j * .030 + [0, -.045 * j * (.4 + j * .1), 0]; m.put(orb(q, (.019 + .004 * (2 - abs(j - 2)), .036, .019), (0, a, .5), 5), c=0xe8d8a4, to=0xfff6da, far=1 if j % 2 else 2)
    return m
def make_clover():
    """broad low leaves, where the ground is damp"""
    m = _new('clover', 512, .3, (520, 160)); rng = np.random.RandomState(43)
    for i in range(15):
        a = i * 2.4; r = .36 * math.sqrt((i + .4) / 15); h = rng.uniform(.12, .24); p = np.array([sin(a) * r, h, cos(a) * r]); m.put(tube('stem', [(p[0] * .6, -.02, p[2] * .6), p], [.008, .006], 4), c=0x5f8c3a, far=1)
        for j in range(3): b = a + j / 3 * TAU; d = np.array([sin(b), .18, cos(b)]); m.put(move(leaf(.135, .125, cup=.12, curl=.2, point=2.2, belly=.55, thick=.006, nu=2, nv=3), p, d, (0, 1, 0)), c=0x4f8a38, to=0xa8d45c, along=(p, p + d * .13), far=2 if i % 2 else 1)
    return m

# ── 流金谷: what the water has built, drop by drop ──
def _tier(n, seed):
    """the lip of a pool: rounded, scalloped, and hung with what ran over it"""
    m = _new('tier_' + n, 1024, .7, (1200, 340)); rng = np.random.RandomState(seed); B = []; x = -1.12
    while x < 1.14: r = rng.uniform(.16, .26); B.append(((x, .88 + rng.uniform(-.02, .02), -.04 + .07 * sin(x * 2.6 + seed)), (r, .15, .24))); x += r * .95
    B += [((q, .84, -.42), (.36, .19, .40)) for q in (-1.0, -.5, 0, .5, 1.0)] + [((q, .84, -.86), (.38, .19, .34)) for q in (-1.0, -.5, 0, .5, 1.0)] + [((q, .30, -.42), (.40, .72, .26)) for q in (-.95, -.32, .32, .95)]
    x = -1.10
    while x < 1.12: r = rng.uniform(.045, .105); l = rng.uniform(.20, .78); z = .10 + .07 * sin(x * 2.6 + seed) - rng.uniform(.02, .10); B += [((x, .80 - l * .30, z - .05), (r * 1.25, l * .45, r * 1.15)), ((x + rng.uniform(-.02, .02), .78 - l * .72, z - .06), (r * .72, l * .34, r * .72))]; x += r * rng.uniform(1.5, 2.1)
    B += [((rng.uniform(-1.05, 1.05), rng.uniform(-.20, .02), rng.uniform(-.22, .06)), (rng.uniform(.18, .34), rng.uniform(.12, .22), .20)) for _ in range(8)]
    a, b, c, d = rgb(0x74482c), rgb(0xb87e48), rgb(0xd8b27c), rgb(0xecd2a4)
    def paint(P, N): s = noise(P * [1, .10, 1], 11, seed) * .6 + noise(P * [1, .12, 1], 27, seed + 1) * .4; t = np.clip(P[:, 1] * .95 + .02 + (s - .5) * .55 + np.clip(N[:, 1], 0, 1) * .25, 0, 1)[:, None]; return np.where(t < .4, a + (b - a) * t / .4, np.where(t < .8, b + (c - b) * (t - .4) / .4, c + (d - c) * (t - .8) / .2))
    m.put(clump(B, .052, 4, .02, keep=.24), f=paint, gloss=.18, name='lip'); foot(m, seed, 3, 0x8a6a50, 0xe6c79a, (.08, .18)); return m
def make_tier_a(): return _tier('a', 51)
def make_tier_b(): return _tier('b', 52)
def make_tier_c(): return _tier('c', 53)
def make_stairs():
    """four steps up to where the ground is a metre higher: at z = 0 it is y = 0, at z = -1.9 it is y = 1"""
    m = _new('stairs', 1024, .8, (700, 220)); rng = np.random.RandomState(55)
    for i in range(4):
        y = .25 * (i + 1); z = -.24 - i * .47; x = -.95
        while x < .9: w = min(rng.uniform(.5, 1.1), .98 - x); rock_of(m, (x + w / 2, y - .22 + rng.uniform(-.015, .01), z - .10), (w / 2 * 1.02, .23, .38), 560 + i * 5 + int((x + 1) * 3), (rng.uniform(-.02, .02), rng.uniform(-.03, .03), rng.uniform(-.02, .02)), 0x8d8088, 0xd2c5bc, .16, .05); x += w
    for s in (1, -1):
        for i, (z, y, r) in enumerate(((-.1, .14, .24), (-.8, .46, .28), (-1.5, .84, .26))): rock_of(m, (s * (1.13 + .04 * i), y, z), (r, r * .9, r * 1.2), 580 + i + (s > 0) * 5, (.1, i, .1), 0x8d8088, 0xd2c5bc, .3, .13)
    m.brush = lambda t: (strata(t, 2.0, 0x6a5f68, k=.22), moss(t, .92, 1.6, 0xa89a44, 0x7c7836)); return m

# ── 鸣雷滩: slabs the sea has cut, one on top of the other ──
SEA, SEAL, SEALOW = 0x3c3654, 0x8279a6, 0x241f38
def barnacles(m, seed, n, y=(.05, .5), x=1.0, z=.05):
    rng = np.random.RandomState(seed); c = np.array([rng.uniform(-x, x), 0, 0])
    for i in range(n):
        if i % 6 == 0: c = np.array([rng.uniform(-x, x), rng.uniform(*y), z])
        r = rng.uniform(.035, .070); m.put(move(lathe([(r, 0), (r * .62, r * 1.15), (r * .40, r * 1.10), (0, r * .5)], 7), c + [rng.uniform(-.17, .17), rng.uniform(-.13, .13), rng.uniform(-.03, .05)], (rng.uniform(-.3, .3), .5, 1)), c=0x8c84a4, to=0xeee6f2, far=1)
def _slab(n, seed, rows):
    m = _new('slab_' + n, 1024, .9, (900, 260)); fill(m, 0x544c78, .90, z=-.36); courses(m, seed, rows, SEA, SEAL, .60, .16, bevel=.14, rough=.12, turn=.16, low=0x2c2740, edge=.6); m.put(plate(1.18, .78, .16, seed, 7, .16, .94, .10, .02) and move(plate(1.20, .74, .15, seed + 3, 8, .16, .95, .10, .02), (0, .86, -.62)), c=SEA, to=SEAL, along=((0, .84, 0), (0, 1.02, 0)), sharp=.5, edge=.6, name='rock')
    barnacles(m, seed, 13); foot(m, seed, 4, SEA, SEAL, (.08, .20)); m.brush = lambda t: strata(t, 2.6, SEALOW, k=.42); return m
def make_slab_a(): return _slab('a', 61, [(-.35, .12, -.10, (.9, 1.5)), (.10, .40, .02, (.8, 1.6)), (.38, .66, -.06, (1.0, 1.7)), (.64, .92, .06, (.9, 1.6))])
def make_slab_b(): return _slab('b', 62, [(-.35, .20, -.16, (1.0, 1.6)), (.18, .58, -.02, (.8, 1.4)), (.56, .92, .04, (1.1, 1.8))])
def make_slab_c(): return _slab('c', 63, [(-.35, .06, -.02, (.8, 1.3)), (.04, .30, -.12, (1.0, 1.7)), (.28, .62, .06, (.7, 1.3)), (.60, .92, -.02, (1.0, 1.6))])
def make_earthbank_a(): return _earth('earthbank_a', 65, (0x35707a, 0x5c9e9e, 0x8cbeb6), 0x4a3648, 0x8d6c76, 6)
def make_earthbank_b(): return _earth('earthbank_b', 66, (0x35707a, 0x5c9e9e, 0x8cbeb6), 0x4a3648, 0x8d6c76, 8)
def _earth(name, seed, turf, c, to, roots, thick=.040, mossy=False, stones=5):
    """a bank of earth that is held together by what grows on it"""
    m = _new(name, 1024, .8, (1300, 360)); rng = np.random.RandomState(seed); m.put(clump([((x, .42 + rng.uniform(-.06, .06), -.44 + rng.uniform(-.05, .06)), (.34, .60, .32)) for x in np.linspace(-1.0, 1.0, 6)] + [((x, -.12, -.24 + rng.uniform(-.06, .08)), (.32, .28, .34)) for x in np.linspace(-1.0, 1.0, 6)], .05, 3, .09, keep=.22), c=c, to=to, along=((0, -.3, 0), (0, 1, 0)), fuzz=.15, name='earth')
    for i in range(stones): s = rng.uniform(.10, .22); rock_of(m, (rng.uniform(-1, 1), rng.uniform(.0, .62), -.13 + rng.uniform(-.05, .04)), (s, s * .75, s * .7), seed * 11 + i, (rng.uniform(-.3, .3), rng.uniform(0, 3), rng.uniform(-.3, .3)), 0x5e5668, 0xa69cae, .4, .14)
    for i in range(roots):
        x = lerp(-1.0, 1.0, (i + .5) / roots) + rng.uniform(-.12, .12); r = thick * rng.uniform(.7, 1.5); w = rng.uniform(-.35, .35); wood(m, [(x - w * .3, .97, -.5), (x, .95, -.10), (x + w * .3, .70, .02), (x + w * .7, .36, -.02 + rng.uniform(-.03, .06)), (x + w, -.02, .10 + rng.uniform(-.03, .16)), (x + w * 1.4, -.22, .26)], r, r * .45, 7, 0x4a3a34, 0x8a6e58, 3, k=([0, .3, 1], [r * .7, r, r * .45]))
    cap(m, seed, turf, .10, .16); foot(m, seed, 3, 0x5e5668, 0xa69cae, (.07, .16)); m.brush = (lambda t: (bark(t, 0x352b24, f=6), moss(t, .60, 1.4, 0x8cc046, 0x4f7e34, on='earth', up=.4), moss(t, .74, 1.6, 0x8cc046, 0x4f7e34), moss(t, .74, 1.6, 0x8cc046, 0x4f7e34, on='wood'))) if mossy else (lambda t: (bark(t, 0x352b2c, f=6), strata(t, 2.4, 0x3a2a3c, 'earth', .3))); return m
def make_driftwood():
    m = _new('driftwood', 512, .6, (700, 220)); c = (0x7c6e74, 0xc8bab4); wood(m, [(-1.5, .10, .2), (-.7, .16, .05), (.2, .20, -.05), (1.1, .34, .05), (1.7, .62, .12)], .13, .05, 9, *c, 4, k=([0, .3, 1], [.09, .15, .05]))
    for p in ([(.1, .24, -.05), (.45, .52, -.32), (.62, .82, -.42)], [(.7, .30, 0), (1.05, .30, .42), (1.38, .42, .66)], [(-.8, .20, .05), (-1.0, .42, -.2), (-1.22, .52, -.38)], [(-.3, .22, 0), (-.2, .16, .36), (-.36, .10, .62)]): wood(m, p, .07, .02, 7, *c, 3, k=([0, 1], [.08, .022]))
    m.brush = lambda t: bark(t, 0x5e5258, f=5); return m
def make_shells():
    """what the last tide left in a line"""
    m = _new('shells', 512, .3, (700, 240)); rng = np.random.RandomState(68)
    for i in range(38): x = rng.uniform(-1.1, 1.1); z = rng.normal(0, .20) + .16 * sin(x * 2); s = rng.uniform(.04, .115); m.put(orb((x, s * .2, z), (s, s * .5, s * .8), (0, i, 0), 6), c=int(rng.choice([0x5a5478, 0x746c94, 0x8a82a4])), to=0xc0b8d4, along=((0, 0, 0), (0, .1, 0)), far=2 if i % 2 else 1)
    for i in range(7):
        p = np.array([rng.uniform(-1, 1), .03, rng.uniform(-.3, .35)]); a = i * 1.9; q = .10 * rng.uniform(.8, 1.3); m.put(move(sheet(lambda u, v, q=q: (sin((u - .5) * 2.2) * q * v, q * .32 * math.sqrt(max(0, 1 - (v * 2 - 1) ** 2)) * (1 - .10 * cos(u * 40)), cos((u - .5) * 2.2) * q * v), 14, 5, .010), p, turn=(0, a, .1)), c=0xc890b8, to=0xfff0f6, along=(p - [0, 0, q], p + [0, 0, q]), gloss=.3, far=1)
    return m
def make_coral():
    m = _new('coral', 512, .4, (700, 200)); rng = np.random.RandomState(69)
    for i in range(6):
        a = i * 1.05; d = np.array([sin(a), 0, cos(a)]); p = [np.array([0, -.04, 0]) + d * .06, d * .14 + [0, .26, 0], d * .22 + [0, .52, 0]]; col = dict(c=0x8a34b0, to=0xffc0f0, along=((0, 0, 0), (0, .62, 0)), glow=.02, glowTo=.22, gloss=.3)
        m.put(tube('b', curve(p, 3), np.linspace(.060, .034, 7), 7), **col)
        for j in range(4): q = lerp(p[0], p[2], .35 + j * .18); e = unit(d * rng.uniform(-.2, 1) + rng.uniform(-.8, .8, 3) + [0, .9, 0]); m.put(tube('t', curve([q, q + e * .09, q + e * .16 + [0, .05, 0]], 2), [.034, .030, .028, .026, .024], 6), far=1, **col)
    return m
def make_seagate():
    """two pillars and what lies across them, out where the tide comes in: whoever built it is gone"""
    m = _new('seagate', 1024, 1.2, (1200, 340)); c = (0x4a4462, 0x968cb4)
    for s in (1, -1):
        for i in range(5): rock_of(m, (s * (2.1 - i * .035), .1 + i * .92, 0), (.36 - .02 * i, .48, .36 - .02 * i), 690 + i + (s > 0) * 9, (0, .07 * sin(i * 2 + s), 0), *c, .20, .05)
        rock_of(m, (s * 2.15, -.4, 0), (.70, .42, .66), 708 + s, (0, .2, 0), *c, .3, .1)
    rock_of(m, (0, 3.45, 0), (2.35, .17, .20), 712, (0, 0, 0), *c, .16, .03)
    m.put(sheet(lambda u, v: (lerp(-3.15, 3.15, u), 4.55 + .34 * (abs(u * 2 - 1)) ** 2.4 + (v - .5) * .02, lerp(-.42, .42, v)), 24, 3, .36), c=c[0], to=c[1], sharp=.5, edge=.4, along=((0, 4.4, 0), (0, 5.0, 0)), name='rock'); rock_of(m, (0, 4.05, 0), (.34, .52, .16), 713, (0, 0, 0), *c, .16, .03)
    m.put(ring((0, 4.02, .17), (0, 0, 1), .17, .035, 20, 6), c=0xc8a0f0, glow=.35, metal=.3); m.put(tube('rope', curve([(-1.95, 3.18, .22), (-1, 2.86, .30), (0, 2.76, .32), (1, 2.86, .30), (1.95, 3.18, .22)], 5), [.055] * 21, 7), c=0xb8a68c, to=0xe8dcc0)
    for x in (-1.05, 0, 1.05): m.put(sheet(lambda u, v, x=x: (x + (u - .5) * .20 * (1 + .3 * v), 2.80 - v * .52, .34 + .03 * sin(v * 7)), 3, 6, .012), c=0xe8e0f0, to=0xffffff, far=1)
    m.brush = lambda t: strata(t, 1.2, 0x2f2a44, k=.35); return m

# ── 蕈雨林: banks that roots hold ──
JUNGLE = (0x3a6a34, 0x6c9a4a, 0xa0c062)
def make_rootbank_a(): return _earth('rootbank_a', 71, JUNGLE, 0x3c3226, 0x73604a, 5, .070, True, 4)
def make_rootbank_b(): return _earth('rootbank_b', 72, JUNGLE, 0x3c3226, 0x73604a, 7, .052, True, 6)
def make_rootbank_c(): return _earth('rootbank_c', 73, JUNGLE, 0x3c3226, 0x73604a, 4, .095, True, 5)
def make_bigroot():
    """a root on its way somewhere, over everything that is in between"""
    m = _new('bigroot', 1024, .9, (1300, 360)); b = (0x453a2e, 0x86705a)
    for pts, r in (([(-2.8, -.25, .3), (-2.0, .12, .1), (-1.1, .30, -.12), (-.2, .16, .05), (.7, .20, .26), (1.6, .34, .05), (2.4, .10, -.2), (3.0, -.3, -.3)], (.10, .24, .13)), ([(-.4, .10, .0), (-.1, .16, .5), (.35, .12, .95), (.5, -.14, 1.3)], (.13, .11, .05)), ([(.9, .22, .2), (1.2, .22, -.35), (1.1, .06, -.8), (1.3, -.2, -1.05)], (.14, .11, .05)), ([(-1.6, .20, 0), (-1.9, .10, -.5), (-2.3, -.16, -.75)], (.12, .09, .05))): wood(m, pts, r[1], r[2], 10, *b, 4, k=([0, .5, 1], r))
    m.brush = lambda t: (bark(t, 0x332a22, f=3.4), moss(t, .56, 1.3, 0x8cc046, 0x4f7e34, on='wood')); return m
def make_carved():
    """a stone of a road that once went to the shrine"""
    m = _new('carved', 512, .5, (300, 110)); m.put(plate(.86, .62, .20, 75, 6, .18, .92, .10, .0), c=0x6c7264, to=0xb2b69c, along=((0, -.05, 0), (0, .22, 0)), sharp=.5, edge=.5, name='rock')
    def brush(t): r = np.hypot(t.P[:, 0], t.P[:, 2] * 1.2); a = np.arctan2(t.P[:, 0], t.P[:, 2]); q = t.on('rock') & (t.N[:, 1] > .7); d = np.minimum(np.abs(r - .42) - .018, np.abs(r - .16 - .07 * np.cos(a * 5)) - .020); t.mark(np.where(q, d, 1), c=0x3e463a, on='rock', k=.8); strata(t, 3, 0x565c4e, k=.15); moss(t, .84, 1.8, 0x8cc046, 0x4f7e34)
    m.brush = brush; return m
def make_bigleaf():
    m = _new('bigleaf', 512, .6, (900, 260)); rng = np.random.RandomState(77)
    for i in range(9):
        a = i * 2.4; d = np.array([sin(a), 0, cos(a)]); h = lerp(1.0, .45, i / 9) * rng.uniform(.9, 1.1); o = lerp(.30, .62, i / 9); t = d * o + [0, h, 0]; m.put(tube('stem', curve([(0, -.05, 0), d * o * .35 + [0, h * .62, 0], t], 4), np.linspace(.022, .013, 9), 5), c=0x3e7a38, to=0x86b84c, far=1); e = unit(d + [0, -.15, 0]); L = lerp(.74, .52, i / 9); m.put(move(leaf(L, L * .62, cup=.16, curl=.55, point=1.7, belly=.34, thick=.012, nu=6, nv=8, fold=.18), t - e * .06, e, (0, 1, 0)), c=0x2f7a40, to=0x8ed05a, along=(t, t + e * L), gloss=.30)
    return m
def make_greattrunk():
    """what holds the roof of the forest up. (its crown is out of sight)"""
    m = _new('greattrunk', 1536, 2.4, (2600, 620)); b = (0x40362c, 0x85705a); wood(m, [(0, -.6, 0), (.25, 3.0, .1), (-.15, 7.0, 0), (.1, 11.0, .2), (0, 15.0, 0)], 1.5, 1.05, 18, *b, 5, k=([0, .10, .28, 1], [2.1, 1.55, 1.25, 1.0]))
    for a, l, r in ((.2, 4.4, .62), (1.25, 3.6, .52), (2.2, 4.2, .60), (3.3, 3.8, .54), (4.25, 4.5, .62), (5.35, 3.6, .50)): d = np.array([sin(a), 0, cos(a)]); s = np.array([d[2], 0, -d[0]]); wood(m, [d * .7 + [0, 3.4, 0], d * 1.3 + [0, 1.9, 0], d * l * .55 + [0, .75, 0] + s * .2, d * l * .82 + [0, .22, 0] - s * .15, d * l * 1.05 + [0, -.4, 0]], r, r * .3, 10, *b, 4, k=([0, .35, 1], [r * .9, r, r * .32]))
    V = [((1.3, 6.4, .8), (.7, 1.5, .5)), ((-1.2, 5.2, .9), (.6, 1.6, .5)), ((.3, 8.4, 1.2), (.8, 1.8, .5))]; m.put(foliage(V, 7, .34, 'long', 4, 6, inner=.3, hang=1.5), f=crown(0x2f6432, 0x5c9c40, 0xb4d866, 3, 9), name='leaves'); m.extras['leafy'] = True; m.brush = lambda t: (bark(t, 0x2e261e, f=1.6), moss(t, .62, .7, 0x8cc046, 0x4f7e34, on='wood')); return m

# ── 镜霜湖: dark stone under a load of snow ──
SNOW = (0xa9bdea, 0xf2f6ff, 0xffffff); SLATE, SLATEL = 0x3a4566, 0x8290b4
def icicles(m, seed, n, y=.86, z=.06, x=1.02, l=(.12, .46)):
    rng = np.random.RandomState(seed)
    for i in range(n): p = np.array([rng.uniform(-x, x), y + rng.uniform(-.03, .03), z + rng.uniform(-.04, .05)]); h = rng.uniform(*l); m.put(move(lathe([(.045 * (h + .25) * 1.6, 0), (.034 * (h + .25) * 1.6, h * .35), (.016 * (h + .25), h * .75), (0, h)], 7), p, (rng.uniform(-.04, .04), -1, .03)), c=0xeaf8ff, to=0x74b8ee, along=(p, p - [0, h, 0]), gloss=.85, gel=.45, far=1)
def _snowledge(n, seed, rows):
    """(its snow dives into the hill behind the rim: lying level with the ground there the two would cut each other to shreds)"""
    m = _new('snowledge_' + n, 1024, .9, (1000, 280)); rng = np.random.RandomState(seed); fill(m, 0x5a678c, z=-.36); courses(m, seed, rows, SLATE, SLATEL, low=0x2e3856); B = [((x, .93 + rng.uniform(-.02, .03), -.02 + .08 * sin(x * 2.4 + seed)), (.30, .13 + rng.uniform(0, .04), .22)) for x in np.linspace(-1.05, 1.05, 8)] + [((x, y, z), (.34, .13, .30)) for x in np.linspace(-1.0, 1.0, 6) for y, z in ((.925, -.40), (.70, -.80))] + [((rng.uniform(-1, 1), -.02, .16 + rng.uniform(0, .12)), (rng.uniform(.25, .42), .13, .22)) for _ in range(4)]
    m.put(clump(B, .042, 5, keep=.20), c=SNOW[0], to=SNOW[2], along=((0, .74, 0), (0, 1.0, 0)), fuzz=.5, name='snow'); icicles(m, seed, 11); m.brush = lambda t: (strata(t, 2.0, 0x232b46, k=.35), snow(t, ('rock',), .70)); return m
def make_snowledge_a(): return _snowledge('a', 81, [(-.35, .20, -.02, (.7, 1.2)), (.18, .56, .05, (.6, 1.1)), (.54, .90, .02, (.7, 1.3))])
def make_snowledge_b(): return _snowledge('b', 82, [(-.35, .34, -.04, (.8, 1.4)), (.32, .90, .05, (.6, 1.1))])
def make_snowledge_c(): return _snowledge('c', 83, [(-.35, .10, .0, (.6, 1.1)), (.08, .46, .08, (.7, 1.2)), (.44, .90, .0, (.5, 1.0))])
def make_snowrock():
    m = _new('snowrock', 512, .9, (520, 170)); rng = np.random.RandomState(84)
    for p, s, sd, t in (((0, .34, 0), (.82, .58, .66), 85, (.1, .3, .05)), ((.92, .16, .34), (.42, .32, .38), 86, (.2, 1, .1)), ((-.76, .10, .46), (.32, .22, .30), 87, (0, .6, .2))): rock_of(m, p, s, sd, t, SLATE, SLATEL, .36, .15)
    m.put(clump([((-.10, .84, -.05), (.60, .16, .46)), ((.25, .76, .12), (.44, .15, .36)), ((.92, .44, .32), (.32, .10, .28)), ((-.76, .29, .46), (.24, .07, .22)), ((-.45, .70, .1), (.34, .14, .32))], .042, 5, keep=.25), c=SNOW[0], to=SNOW[2], along=((0, .3, 0), (0, .9, 0)), fuzz=.5); m.brush = lambda t: (strata(t, 1.8, 0x232b46, k=.3), snow(t, ('rock',), .66)); return m
def make_pressure():
    """where two sheets of ice have met, and neither gave way"""
    m = _new('pressure', 1024, .7, (900, 260)); rng = np.random.RandomState(88)
    for i in range(17): x = lerp(-1.6, 1.6, i / 16) + rng.uniform(-.1, .1); s = 1 - abs(x) / 2.4; w, l = rng.uniform(.26, .50), rng.uniform(.30, .62) * (.5 + s * .6); a = (rng.uniform(-.9, -.35) if i % 2 else rng.uniform(.35, .9)); m.put(move(plate(w, l, .11, 880 + i, 5, .14, .96, .20, .0), (x, .10 + s * .14, rng.uniform(-.12, .12)), turn=(a, rng.uniform(-.5, .5), rng.uniform(-.35, .35))), c=0x5aa4ea, to=0xf0fbff, along=((0, -.1, 0), (0, .55, 0)), gloss=.8, gel=.4, edge=.8, sharp=.4, name='ice')
    m.put(clump([((x, -.04, .10 * sin(x * 3)), (.40, .12, .34)) for x in np.linspace(-1.6, 1.6, 8)], .05, 5, keep=.25), c=SNOW[0], to=SNOW[2], along=((0, -.1, 0), (0, .1, 0)), fuzz=.5); return m
def make_icefall():
    """a fall that was caught in the act. (five metres high; its top is at y = 5, it hangs in the plane z = 0)"""
    m = _new('icefall', 1024, 1.4, (1600, 420)); rng = np.random.RandomState(89); B = []
    for i in range(30): x = rng.uniform(-2.2, 2.2); l = rng.uniform(1.4, 4.6) * (1 - abs(x) / 5); y = 5 - rng.uniform(0, .5); r = rng.uniform(.14, .30); B += [((x, y - l * k, .05 + .16 * k + rng.uniform(-.06, .10)), (r * (1.1 - k * .75), l * .20, r * (1.0 - k * .6))) for k in (.08, .30, .52, .74, .92)]
    B += [((x, 4.95, -.15), (.55, .22, .42)) for x in np.linspace(-2.1, 2.1, 7)] + [((rng.uniform(-2.3, 2.3), rng.uniform(-.1, .35), rng.uniform(.0, .7)), (rng.uniform(.35, .6), rng.uniform(.2, .5), .4)) for _ in range(10)]
    a, b, c = rgb(0x3f86d8), rgb(0x9ad8fa), rgb(0xf6fdff)
    def paint(P, N): s = noise(P * [1, .09, 1], 7, 3) * .6 + noise(P * [1, .1, 1], 19, 5) * .4; t = np.clip(.15 + s * .85 + np.clip(N[:, 1], 0, 1) * .4 - (P[:, 2] < .1) * .15, 0, 1)[:, None]; return np.where(t < .5, a + (b - a) * t * 2, b + (c - b) * (t * 2 - 1))
    m.put(clump(B, .085, 4, keep=.25), f=paint, gloss=.8, gel=.4, name='ice'); return m

# ── 熔心崖: what cooled, and cracked as it did ──
COAL, COALL, COALLOW = 0x2e2229, 0x76585e, 0x170f14
def seams(t, f=1.5, w=.020, y=1.0, c=0xff8a2c, glow=.8): t.mark(np.where(t.on('rock') & (t.P[:, 1] < y) & (t.N[:, 1] < .8), np.abs(noise(t.P, f, 4) - .5) * .5 - w * np.clip(1.1 - t.P[:, 1] / y, 0, 1), 1), c=c, glow=glow, on='rock')
def _crust(n, seed, cols):
    """the edge of a plate: columns side by side, some of them gone; the melt is still seen between them low down"""
    m = _new('crust_' + n, 1024, .9, (900, 260)); rng = np.random.RandomState(seed); fill(m, 0x3e2c38, .92, -.56); c = dict(sharp=.4, edge=.6, name='rock')
    for j in range(3):
        for i in range(-3, 4):
            x = i * .40 + (j % 2) * .20 + rng.uniform(-.02, .02); z = -.18 - j * .35; h = 1.0 - (rng.uniform(.0, .55) ** 1.6 if j == 0 else rng.uniform(0, .05)) + rng.uniform(-.02, .02); r = .235
            if j == 0 and rng.uniform() < cols: continue
            m.put(move(lathe([(0, 0), (r, 0), (r * .985, h + .35 - .035), (r * .84, h + .35), (0, h + .35)], 6), (x, -.35, z), turn=(rng.uniform(-.03, .03), .5236, rng.uniform(-.03, .03))), c=COAL, to=COALL, along=((0, -.2, 0), (0, 1.0, 0)), **c)
    foot(m, seed, 5, COAL, COALL, (.09, .22)); m.brush = lambda t: (strata(t, 1.6, COALLOW, k=.25), seams(t, 1.7, .022, .55)); return m
def make_crust_a(): return _crust('a', 91, .12)
def make_crust_b(): return _crust('b', 92, .30)
def make_crust_c():
    m = _new('crust_c', 1024, .9, (900, 260)); fill(m, 0x3e2c38, z=-.36); courses(m, 93, [(-.35, .30, -.06, (.7, 1.3)), (.26, .92, .04, (.8, 1.5))], COAL, COALL, .55, .15, bevel=.14, rough=.14, turn=.2, edge=.6); m.put(move(plate(1.2, .74, .16, 94, 7, .16, .95, .12, .0), (0, .85, -.60)), c=COAL, to=COALL, along=((0, .84, 0), (0, 1.02, 0)), sharp=.5, edge=.6, name='rock'); foot(m, 93, 4, COAL, COALL, (.09, .22)); m.brush = lambda t: (strata(t, 1.4, COALLOW, k=.3), seams(t, 1.5, .024, .6)); return m
def make_plates():
    """a crust that has been lifted, and has come down otherwise than it went up"""
    m = _new('plates', 1024, .8, (700, 220)); rng = np.random.RandomState(95)
    for x, z, w, l, a, b in ((0, 0, .95, .70, .10, .06), (1.15, .35, .62, .55, -.16, .20), (-1.05, .25, .66, .52, .12, -.22), (.25, .95, .60, .42, .26, .05), (-.35, -.85, .70, .45, -.20, .08)): m.put(move(plate(w, l, .22, int(950 + x * 9 + z * 7), 6, .14, .95, .16, .0), (x, .02, z), turn=(a, rng.uniform(0, 1), b)), c=COAL, to=COALL, along=((0, -.1, 0), (0, .35, 0)), sharp=.5, edge=.65, name='rock')
    m.brush = lambda t: (strata(t, 2, COALLOW, k=.2), seams(t, 1.9, .026, .22)); return m
def make_obsidian():
    m = _new('obsidian', 512, .6, (500, 160))
    for i, (x, z, h, r, d) in enumerate(((0, 0, 1.35, .24, (.22, 1, .06)), (.34, .10, .95, .20, (.55, 1, .15)), (-.30, .12, .80, .18, (-.5, 1, .2)), (.05, -.30, 1.0, .19, (-.12, 1, -.5)), (.12, .38, .55, .15, (.2, 1, .8)))): m.put(move(crystal(h, r, 5, tip=.50, waist=.8, mid=.30, skew=.7, flat=.62, edge=.018), (x, -.08, z), d, (sin(i * 2), 0, cos(i * 2))), c=0x120c18, to=0x5c4866, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=1.0, edge=1.2, sharp=.3)
    foot(m, 96, 4, 0x1c141f, 0x4c3c50, (.08, .16), (-.4, .5), .5); return m
def make_hotspring():
    """water that came up hot and left what it carried: one pool in the rim of another. (a = the turn from +z: its foot is 3.3 * w(a) from its middle; its lower water stands .25 high, its upper .52)"""
    m = _new('hotspring', 1024, 1.0, (4200, 1100)); w = lambda a: 1 + .075 * sin(3 * a + 1.2) + .045 * sin(7 * a + .4) + .03 * sin(11 * a + 2); R = [0, .9, 1.55, 1.74, 1.86, 1.96, 2.04, 2.12, 2.30, 2.74, 2.88, 2.97, 3.06, 3.14, 3.24, 3.40]; Y = [.28, .29, .34, .52, .60, .59, .46, .22, .14, .15, .26, .32, .31, .20, .02, -.25]
    rr = np.linspace(0, 1, 401) * 3.40; yy = np.interp(rr, R, Y); yy = np.convolve(np.pad(yy, 7, 'edge'), np.ones(15) / 15, 'valid')
    def f(u, v): a = u * TAU; q = 3.40 * v; wall = max(math.exp(-((q - 2.08) / .09) ** 2), math.exp(-((q - 3.16) / .10) ** 2)); d = wall * (.040 * sin(a * 29 + 2 * sin(a * 5)) + .025 * sin(a * 53 + 1)); r = q * w(a) + d; return (sin(a) * r, float(np.interp(q, rr, yy)) + .012 * sin(a * 9 + q * 4) * min(1, q), cos(a) * r)
    low, mid, top, bed = rgb(0x7c5a60), rgb(0xb8948c), rgb(0xf2e6e0), rgb(0x6f9a98)
    def paint(P, N):
        a = np.arctan2(P[:, 0], P[:, 2]); q = np.hypot(P[:, 0], P[:, 2]) / (1 + .075 * np.sin(3 * a + 1.2) + .045 * np.sin(7 * a + .4) + .03 * np.sin(11 * a + 2)); s = noise(np.stack([np.sin(a) * 6, P[:, 1] * .4, np.cos(a) * 6], 1), 4, 5) * .6 + fbm(P, 3, 7) * .4; h = np.where(q > 2.5, P[:, 1] / .32, np.where(q > 1.95, (P[:, 1] - .16) / .44, 1)); t = np.clip(h + (s - .5) * .5, 0, 1)[:, None]; c = np.where(t < .5, low + (mid - low) * t * 2, mid + (top - mid) * (t - .5) * 2)
        wet = np.where(q > 2.02, np.clip((.27 - P[:, 1]) / .06, 0, 1) * (q < 2.95), np.clip((.54 - P[:, 1]) / .08, 0, 1) * (q < 1.9))[:, None]; return c + (bed + (s[:, None] - .5) * .12 - c) * wet * .9
    m.put(sheet(f, 132, 46, .05), f=paint, gloss=.2, name='sinter'); return m
def make_colwall():
    """a wall of columns. (nine metres wide, up to six high)"""
    m = _new('colwall', 1024, 2.4, (1800, 480)); rng = np.random.RandomState(97)
    for j in range(3):
        for i in range(-6, 7): x = i * .74 + (j % 2) * .37; h = (5.6 - abs(i) * .36 - (2 - j) * 1.15 + rng.uniform(-.7, .5)) * (1 if j else rng.uniform(.4, 1)); h = max(h, .5); m.put(move(lathe([(0, 0), (.425, 0), (.42, h + .5 - .06), (.35, h + .5), (0, h + .5)], 6), (x, -.5, -j * .64), turn=(rng.uniform(-.02, .02), .5236, rng.uniform(-.02, .02))), c=COAL, to=COALL, along=((0, 0, 0), (0, 5.4, 0)), sharp=.4, edge=.5, name='rock')
    foot(m, 97, 9, COAL, COALL, (.25, .55), (.4, 1.5), 4.2); m.brush = lambda t: (strata(t, .8, COALLOW, k=.25), seams(t, .8, .020, 1.6)); return m
def make_ropes():
    """melt that went stiff while it was still folding"""
    m = _new('ropes', 512, .5, (700, 220))
    for i in range(9): r = .30 + i * .17; a0 = -1.05 + .03 * i; m.put(tube('r', [(sin(a) * r * 1.15, .02 + .05 * sin(a * 3 + i) + .03, cos(a) * r - .5) for a in np.linspace(a0, -a0, 15)], [.105] * 15, 7), c=0x241a20, to=0x6e525a, along=((0, -.05, 0), (0, .16, 0)), name='rock', far=2 if i % 2 else 1)
    m.brush = lambda t: seams(t, 2.2, .020, .10); return m

# ── 天阙: what was built up here ──
def _skyledge(n, seed):
    """the rim of it: dressed stone, broken off, and the green that hangs from it"""
    m = _new('skyledge_' + n, 1024, .9, (1500, 380)); fill(m, 0x6e6880, .90); courses(m, seed, [(-.35, .34, -.04, (.8, 1.5)), (.32, .95, .04, (.7, 1.3))], MARBLE, WHITE, .5, .14, bevel=.20, rough=.11, turn=.14, low=0x8c869c, edge=.35); rng = np.random.RandomState(seed)
    V = [((rng.uniform(-.9, .9), .60, .10), (rng.uniform(.26, .42), rng.uniform(.38, .62), .16)) for _ in range(2)]; m.put(foliage(V, 16, .19, 'round', 4, seed, inner=.3, hang=1.3), f=crown(0x457a38, 0x84bc4c, 0xdcec84, .1, 1.1), name='leaves'); m.extras['leafy'] = True
    for i in range(7): c = V[i % 2][0]; p = np.array(c) + [rng.uniform(-.3, .3), rng.uniform(-.1, .35), .16]; [m.put(move(leaf(.085, .07, cup=.2, curl=.1, point=1.8, belly=.5, thick=.006, nu=2, nv=3), p, unit((sin(q), cos(q), .5)), (0, 0, 1)), c=0xfff4d0, to=0xffffff, far=1) for q in np.arange(5) / 5 * TAU]
    m.brush = lambda t: (strata(t, 1.3, 0x8e889c, k=.25), moss(t, .84, 1.3, 0x9cc456, 0x6e9640)); return m
def make_skyledge_a(): return _skyledge('a', 101)
def make_skyledge_b(): return _skyledge('b', 102)
def make_skyledge_c(): return _skyledge('c', 103)
def make_plaza():
    """a floor in rings, five metres to its rim: gold was let into it once. Some of its stones have sunk, some have come up, and some are gone"""
    m = _new('plaza', 2048, .5, (2600, 900)); rng = np.random.RandomState(105); rings = [(0, .95, 1), (1.0, 1.85, 8), (1.9, 2.85, 12), (3.05, 4.0, 16), (4.05, 5.05, 20)]
    for q, (r0, r1, n) in enumerate(rings):
        for i in range(n):
            if q and rng.uniform() < (.03, .05, .06, .16)[q - 1]: continue
            a0, a1 = i / n * TAU + .5 * q, (i + 1) / n * TAU + .5 * q; g = .018 / max(r0, .3); s = 2 if n > 1 else 0; A = np.linspace(a0 + g, a1 - g, 4) if n > 1 else np.arange(16) / 16 * TAU; out = r1 * (1 + (rng.uniform(-.05, .06) if q == 4 else 0)); P = [(sin(a) * (r0 + .02), cos(a) * (r0 + .02)) for a in A] + [(sin(a) * (out - .02), cos(a) * (out - .02)) for a in A[::-1]] if n > 1 else [(sin(a) * r1, cos(a) * r1) for a in A]; c = np.mean(P, 0); y = .07 + rng.normal(0, .014) - (.05 if rng.uniform() < .08 else 0); tx, tz = rng.normal(0, .010, 2); k = len(P); top = [(x, y + (x - c[0]) * tx + (z - c[1]) * tz, z) for x, z in P]; vs = top + [(x, -.22, z) for x, z in P]; fs = [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(j, k + j, k + (j + 1) % k, (j + 1) % k) for j in range(k)]
            m.put(bake(outward(obj('flag', vs, fs)), ('BEVEL', dict(width=.022, segments=1, limit_method='ANGLE', angle_limit=.6, material=1))), c=int(rng.choice([0xb9b1b6, 0xc6bdbc, 0xaea8b4])), to=int(rng.choice([0xe9e0d8, 0xf3ebe0, 0xddd6d6])), along=((0, -.05, 0), (0, .10, 0)), sharp=.5, edge=.35, name='rock', far=2)
    def brush(t):
        r = np.hypot(t.P[:, 0], t.P[:, 2]); a = np.arctan2(t.P[:, 0], t.P[:, 2]); up = t.on('rock') & (t.N[:, 1] > .7); worn = (noise(t.P, 1.7, 8) - .52) * .14; strata(t, 3, 0x9a94a2, k=.12)
        for R, w in ((1.40, .030), (2.93, .055), (3.52, .022), (4.55, .030)): t.mark(np.where(up, np.maximum(np.abs(r - R) - w, worn), 1), c=GILT, on='rock', k=.85)
        petal = np.abs(r - .52 - .34 * np.abs(np.cos(a * 2)) ** 1.5) - .022; t.mark(np.where(up & (r < .95), np.minimum(petal, np.abs(r - .20) - .02), 1), c=GILT, on='rock', k=.9); ray = np.abs(((a * 16 / TAU) % 1) - .5) * r * TAU / 16 - .016; t.mark(np.where(up & (r > 3.12) & (r < 3.44), np.maximum(ray, worn), 1), c=GILT, on='rock', k=.8); moss(t, 1.02, 1.1, 0x9cc456, 0x6e9640)
    m.brush = brush; return m
def make_pave():
    """what is left of the paving further out"""
    m = _new('pave', 1024, .5, (600, 220)); rng = np.random.RandomState(107)
    for i in range(-2, 3):
        for j in range(-1, 2):
            if rng.uniform() < .22: continue
            x = i * .82 + (j % 2) * .41; z = j * .66; m.put(move(plate(.42, .34, .20, 1070 + i * 5 + j, 5, .12, .97, .12, .0), (x, -.10 + rng.normal(0, .02), z), turn=(rng.normal(0, .03), rng.uniform(-.2, .2), rng.normal(0, .03))), c=0xb4adb4, to=0xeae1d9, along=((0, -.1, 0), (0, .12, 0)), sharp=.5, edge=.4, name='rock')
    m.brush = lambda t: (strata(t, 3, 0x9a94a2, k=.12), moss(t, .98, 1.4, 0x9cc456, 0x6e9640)); return m
def make_balustrade():
    m = _new('balustrade', 1024, .7, (900, 260)); c = dict(c=MARBLE, to=WHITE, sharp=.45, edge=.3, name='rock'); rock_of(m, (0, .08, 0), (1.30, .14, .22), 111, (0, 0, 0), MARBLE, WHITE, .16, .03); rock_of(m, (-.10, .92, 0), (1.16, .09, .20), 112, (0, 0, .015), MARBLE, WHITE, .16, .04)
    for x in (-1.22, 1.22): rock_of(m, (x, .52, 0), (.17, .52 if x < 0 else .34, .19), 113 + (x > 0), (0, 0, 0), MARBLE, WHITE, .16, .04)
    for i in range(5):
        if i == 3: continue
        m.put(lathe([(0, .2), (.10, .2), (.10, .26), (.055, .32), (.095, .48), (.085, .60), (.045, .74), (.085, .80), (.085, .86), (0, .86)], 10, at=(-.86 + i * .43, 0, 0)), **c)
    rock_of(m, (.85, .10, .42), (.24, .12, .18), 118, (.2, .6, .1), MARBLE, WHITE, .2, .08); B = [((-1.05, .75, .12), (.30, .40, .18)), ((.4, .25, .2), (.35, .18, .16))]; m.put(foliage(B, 16, .18, 'round', 4, 6, inner=.4, hang=.8), f=crown(0x457a38, 0x84bc4c, 0xdcec84, .1, 1.1), name='leaves'); m.extras['leafy'] = True; m.brush = lambda t: (strata(t, 1.2, 0x9a94a6, k=.2), moss(t, .98, 1.4, 0x9cc456, 0x6e9640)); return m
def make_dais():
    """three steps up, all the way round: whoever stood there was listened to. (two and a half metres to its rim, half a metre high)"""
    m = _new('dais', 1024, .8, (1000, 320)); rng = np.random.RandomState(121)
    for q, (r, y) in enumerate(((2.55, .17), (2.18, .34), (1.80, .51))):
        n = (14, 12, 10)[q]
        for i in range(n):
            if rng.uniform() < .05: continue
            A = np.linspace(i / n * TAU + .02, (i + 1) / n * TAU - .02, 4); P = [(sin(a) * .4, cos(a) * .4) for a in A] + [(sin(a) * r, cos(a) * r) for a in A[::-1]]; k = len(P); h = y + rng.normal(0, .008); vs = [(x, h, z) for x, z in P] + [(x, -.35, z) for x, z in P]; fs = [tuple(range(k)), tuple(range(2 * k - 1, k - 1, -1))] + [(j, k + j, k + (j + 1) % k, (j + 1) % k) for j in range(k)]; m.put(bake(outward(obj('step', vs, fs)), ('BEVEL', dict(width=.028, segments=1, limit_method='ANGLE', angle_limit=.6, material=1))), c=0xb4adb6, to=0xf0e8de, along=((0, y - .2, 0), (0, y, 0)), sharp=.5, edge=.4, name='rock')
    m.put(lathe([(0, .50), (.42, .50), (.42, .53), (0, .53)], 20), c=0xd8cfc8, to=WHITE, name='rock')
    def brush(t): r = np.hypot(t.P[:, 0], t.P[:, 2]); a = np.arctan2(t.P[:, 0], t.P[:, 2]); up = t.on('rock') & (t.N[:, 1] > .7) & (t.P[:, 1] > .45); worn = (noise(t.P, 2, 8) - .55) * .14; t.mark(np.where(up, np.maximum(np.minimum(np.abs(r - 1.45) - .035, np.abs(r - .75 - .28 * np.cos(a * 4)) - .028), worn), 1), c=GILT, on='rock', k=.88); strata(t, 2, 0x9a94a2, k=.14); moss(t, 1.02, 1.2, 0x9cc456, 0x6e9640)
    m.brush = brush; return m
def make_basin():
    """rain stands in it, and runs over"""
    m = _new('basin', 1024, .7, (900, 280)); c = dict(c=MARBLE, to=WHITE, sharp=.45, edge=.3, name='rock'); m.put(lathe([(0, .10), (.98, .12), (1.06, .40), (1.10, .52), (1.30, .54), (1.34, .46), (1.28, .36), (1.16, .20), (1.10, -.35), (0, -.35)], 30), **c); m.put(lathe([(0, .435), (1.06, .435), (1.075, .42), (0, .42)], 26), c=0x2f9ec4, to=0x9ceaf4, along=((0, 0, 1), (0, 0, -1)), gloss=1.0, gel=.35, name='water'); m.put(ring((0, .30, 0), (0, 1, 0), 1.235, .026, 34, 6), c=GILT, metal=.85, far=1)
    B = [((-1.1, .45, .6), (.40, .30, .34)), ((1.15, .5, -.5), (.34, .34, .36))]; m.put(foliage(B, 16, .18, 'round', 4, 6, inner=.4, hang=.8), f=crown(0x457a38, 0x84bc4c, 0xdcec84, .1, .9), name='leaves'); m.extras['leafy'] = True; m.brush = lambda t: (strata(t, 1.6, 0x9a94a6, k=.2), moss(t, 1.0, 1.4, 0x9cc456, 0x6e9640)); return m
def make_drum():
    """a piece of a column, on its side"""
    m = _new('drum', 512, .7, (420, 140)); c = dict(c=MARBLE, to=WHITE, sharp=.45, edge=.3, name='rock'); m.put(move(lathe([(0, -.72), (.42, -.72), (.44, -.68), (.44, .66), (.42, .72), (0, .72)], 16), (0, .40, 0), (1, .03, .1)), **c); [m.put(ring((x, .40, x * .1), (1, .03, .1), .445, .024, 24, 6), c=GILT, metal=.85, far=1) for x in (-.56, .56)]; rock_of(m, (1.05, .10, .35), (.22, .16, .20), 131, (.2, .5, .1), MARBLE, WHITE, .2, .1)
    m.brush = lambda t: (t.mark(np.where(t.on('rock') & (np.abs(t.P[:, 0]) < .62), np.abs(((np.arctan2(t.P[:, 1] - .40, t.P[:, 2]) * 14 / TAU) % 1) - .5) * .18 - .02, 1), c=0xa29cae, on='rock', k=.4), moss(t, .92, 1.2, 0x9cc456, 0x6e9640)); return m
def make_shard():
    """a piece of the rim that broke off, and has not yet noticed"""
    m = _new('shard', 512, .9, (520, 170)); rng = np.random.RandomState(133)
    for i in range(6): a = i * 1.05; r = rng.uniform(.1, .5); m.put(move(peak(rng.uniform(.8, 1.7) * (1 - r * .7), (.42, .38), 1330 + i, 6, waist=.8), (sin(a) * r, -.02, cos(a) * r), (0, -1, 0), (0, 0, 1)), c=0xb6aebc, to=0x6e6680, along=((0, 0, 0), (0, -1.6, 0)), sharp=.5, edge=.35, name='rock')
    m.put(plate(.86, .72, .14, 134, 8, .3, .88, .14, .08), c=0x6c9c3c, to=0xbcdc62, along=((0, -.05, 0), (0, .18, 0)), fuzz=.4, name='cap'); m.brush = lambda t: strata(t, 2, 0x7c7690, k=.3); return m
