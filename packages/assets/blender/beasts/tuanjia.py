"""团甲 — an armadillo in lacquer: shut, it is a ball, and it takes along whatever it rolls through. Reference: design/s09_zhiyuan_tuanjia.webp"""
from forge import *
RED, CREAM, DARK, GOLD = 0x9a4c42, 0xf6e2cc, 0x5e3a36, 0xf0c25a
C, R = np.array([0, .46, -.06]), np.array([.315, .345, .52])

def hoop(z0, z1, k, lip=0.0):
    """one band of its armour: over the back from side to side, wider where it ends"""
    def f(u, v): a = lerp(-1.92, 1.92, u); z = lerp(z0, z1, v); s = math.sqrt(max(.02, 1 - (z / R[2]) ** 2)); g = k * (1 + .06 * v + .035 * v * v); droop = .10 * max(0, abs(a) - 1.2) ** 1.0 * v; return (C[0] + sin(a) * R[0] * s * g, C[1] + cos(a) * R[1] * s * g + (.02 if abs(a) > 1.8 else 0), C[2] + z - droop)
    return f
BANDS = [(.40, .02, 1.10), (.08, -.17, 1.07), (-.12, -.31, 1.06), (-.26, -.42, 1.06), (-.38, -.50, 1.10)]
def make():
    m = Model('tuanjia', voxel=.028, faces=4800); m.four((.42, -.26), (.44, .14), (.44, .34), (.44, .44), .17, .20, -.28, .17, ear=(.095, .55, .42), tail=[(.36, -.52), (.27, -.68)]); F = dict(c=CREAM)
    m.ball((0, .43, -.06), (.265, .275, .44), 'root', c=0xf0d8c4).limb((0, .43, .26), (0, .44, .40), .165, .145, 'neck', 'head', **F).fuse(6)
    m.leg('F', (.16, .34, .20), (.185, .17, .22), (.195, 0, .23), (.110, .076, .082), CREAM, DARK, claws=3, claw=0xf2dcb8, long=.5, bend=.12).leg('B', (.17, .34, -.28), (.195, .17, -.27), (.200, 0, -.30), (.125, .078, .084), CREAM, DARK, claws=3, claw=0xf2dcb8, long=.5, bend=.12).fuse(3)
    m.ball((0, .455, .47), (.142, .128, .150), 'head', **F).limb((0, .435, .54), (0, .385, .74), .090, .036, 'head', **F).ball((.066, .425, .53), (.072, .070, .085), 'head', mirror=True, **F).fuse(5)
    m.put(ball_mesh('nose', (0, .392, .775), (.022, .017, .016), seg=12), 'head', c=0x8a5450, gloss=.6)
    m.put(move(ear(.235, .125, deep=.42, lean=.06, thick=.034), (.092, .545, .42), (.34, 1, -.16), (.42, 0, 1)), 'earL', mirror=True, c=CREAM, to=0xf0d2bc, name='ear')
    # the armour: each band laid over the next
    lac = dict(gloss=.4)
    for i, (a, b, k) in enumerate(BANDS): m.put(sheet(hoop(a, b, k), 40, 6, .036), 'spine' if i == 0 else 'root', c=RED, name=f'band{i}', **lac)
    for i, (z, y, r, h) in enumerate(((-.50, .375, .150, .13), (-.585, .335, .112, .12), (-.665, .29, .078, .12), (-.74, .245, .050, .15))): d = unit((0, -.52, -1)); m.put(move(lathe([(r * .78, -.02), (r, 0), (r * .92, h * .35), (r * .66, h * .80), (r * .5 if i < 3 else 0, h)], 20), (0, y, z), d), 'tail1' if i < 2 else 'tail2', c=RED, name=f'ring{i}', **lac)
    # a plate for its brow
    aim = lambda x, y: m.on(np.array([x, y, .47]) - unit((0, -.75, -1)) * 2.5, (0, -.75, -1), -.006); q = lambda x, y: aim(x, y)[0]
    m.put(sheet(lambda u, v: (lambda x, y: q(x, y) + aim(0, y)[1] * .012)((u - .5) * 2 * (.104 * max(sin(min(1, .10 + v * .93) * pi), 0) ** .7 + .003), .445 + v * .150), 10, 8, .030), 'head', c=RED, gloss=.5, name='brow')
    m.look(.098, .462, (.034, .036), (.55, 0, 0), iris=(0x8a3a06, 0xffc02e), slant=.75, lid=.18, size=1.0, lash=0x3c1e1c)
    for z, b, k in ((.12, 'spine', 1), (-.10, 'root', 1), (-.30, 'root', .85)): p = hoop(z + .06, z, 1.12)(.5, 1); m.growth(b, p, (0, 1, z * .6), k)
    p = np.array(hoop(.0, .0, 1.12)(.68, 1)); m.growth('root', p, p - C, .8, mirror=True); m.brush = brush; return m

def brush(t):
    M, P = t.M, t.P
    for i, (z0, z1, k) in enumerate(BANDS):
        q = P - C; v = np.clip((q[:, 2] - z0) / (z1 - z0), 0, 1.3); a = np.abs(np.arctan2(q[:, 0] / R[0], q[:, 1] / R[1])); w = abs(z1 - z0); e = np.minimum((1 - v) * w, (1.92 - a) * .32); n = f'band{i}'
        t.mark(e - (.058 if i == 0 else .040), c=0xf3dcc0, on=n); t.mark(np.abs(e - (.064 if i == 0 else .045)) - .0085, el=.55, on=n); t.mark(np.where(e > .075, (v - .30) * -1, 1), c=0xbc584a, on=n, k=.35, soft=.05)
    for s in (1, -1): c = np.array([s * .20, .70, .13]); nn = unit((s * .85, .75, .1)); t.mark(d_swirl(P, c, nn, .135, 1.35, .019, -s, .4), el=.74, on='band0', glow=.03)
    t.mark(d_line(M, curve([(.03, .84, .20), (.08, .83, .10), (.05, .84, .0)], 5), [.003, .015, .003]), el=.74, on='band0', glow=.03)
    for i, (z, y, r, h) in enumerate(((-.50, .375, .150, .13), (-.585, .335, .112, .12), (-.665, .29, .078, .12), (-.74, .245, .050, .15))): d = unit((0, -.52, -1)); l = (P - [0, y, z]) @ d; t.mark(l - .030, c=0xf3dcc0, on=f'ring{i}'); t.mark(np.abs(l - .036) - .006, el=.55, on=f'ring{i}')
    b = t.on('brow'); A = [t.m.on(np.array([0, y, .47]) - unit((0, -.75, -1)) * 2.5, (0, -.75, -1))[0] for y in np.linspace(.445, .595, 9)]; w = [.104 * max(sin(min(1, .10 + v * .93) * pi), 0) ** .7 for v in np.linspace(0, 1, 9)]; d, _ = d_line(P, A, w); t.mark(np.where(b, -d - .028, 1), el=.45, elTo=.62, along=((0, .45, 0), (0, .65, 0)), on='brow')
    n = t.on('ear'); c = np.array([.092, .545, .42]) + unit((.34, 1, -.16)) * .11; w = M - c; t.mark(np.where(n & (t.N[:, 2] > .05), np.linalg.norm(w / [.036, .085, .3], axis=1) - 1, 1) * .04, c=0xe8a49c, on='ear', soft=.012)
    f = lambda x, y: t.m.on((x, y, 3), (0, 0, -1))[0]; t.mark(d_line(M, curve([(0, .60, .52), f(.0, .50), f(.0, .44)], 4), [.030, .022, .004]), c=0xcf8f74, soft=.02, k=.6)
