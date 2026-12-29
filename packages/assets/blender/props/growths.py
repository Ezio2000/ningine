"""What grows on a creature when its nature turns: one tuft for each element, standing on the origin, about a third of a metre high. They are set on the places a creature's model names (Model.growth).
Reference: design/s12_xueshe_natures.webp"""
from forge import *

def _new(name, size=512): m = Model(name, size=size); m.aoDist = .15; m.shade = .45; m.least = (700, 240); return m
def make_growth_fire():
    """tongues of flame"""
    m = _new('growth_fire')
    for i, (x, z, h, w, a) in enumerate(((0, 0, .44, .100, 0), (.085, -.03, .30, .072, 1.0), (-.090, .02, .27, .068, -2.0), (.02, .085, .22, .060, 2.6))): c, s = cos(a), sin(a); q = lambda u, v: (x + c * u * h, v * h, z + s * u * h); m.put(spike([q(0, -.12), q(.06, .20), q(-.10, .48), q(.10, .74), q(-.03, 1.0)], w, w * .62, up=(-s, 0, c), root=.72, belly=.28, blunt=1.25, seg=9, sub=5), f=lambda P, N, h=h: np.where((P[:, 1:2] / h) < .42, rgb(0xffe27a) + (rgb(0xff9a2e) - rgb(0xffe27a)) * smooth(.02, .42, P[:, 1:2] / h), rgb(0xff9a2e) + (rgb(0xd8391c) - rgb(0xff9a2e)) * smooth(.42, .95, P[:, 1:2] / h)), glow=.55, glowTo=.25, gel=.15)
    m.put(spike([(.13, .30, .02), (.155, .36, .02), (.135, .42, .01)], .020, .016, root=.2, belly=.4), c=0xff9a2e, to=0xe04a1e, glow=.4, far=1); return m
def make_growth_water():
    """water that has got up, in the shape of fins, with a drop falling off each"""
    m = _new('growth_water'); J = dict(gel=.55, gloss=.6)
    for x, z, h, w, a in ((0, 0, .44, .105, 0), (.09, .02, .31, .080, .5), (-.09, .03, .28, .074, -.6)):
        s, c = sin(a), cos(a); q = lambda u, v: np.array([x + s * u * h + v * h * a * .25, v * h, z - c * u * h]); P0 = [q(0, -.12), q(.02, .30), q(.14, .66), q(.40, .92), q(.68, .90)]; m.put(spike(P0, w, w * .30, up=(c, 0, s), root=.75, belly=.30, blunt=1.7, seg=10, sub=5), c=0x2f86ea, to=0xb8f2ff, along=(q(0, 0), q(.4, .95)), **J); e = q(.72, .74); m.put(lathe([(0, -.022), (.016, -.012), (.014, .006), (.005, .024), (0, .034)], 10, at=e), c=0x9fe6ff, far=1, **J)
    return m
def make_growth_volt():
    """crystal grown the way lightning runs"""
    m = _new('growth_volt'); bolt = [(0, -.08), (.075, -.06), (.055, .12), (.125, .13), (.050, .30), (.105, .31), (.055, .47), (-.010, .27), (.030, .26), (-.055, .09), (-.004, .085)]
    for x, z, k, a, t in ((0, 0, .98, .3, 0), (.085, .03, .66, 1.6, -.35), (-.085, -.02, .60, -1.0, .35)): o = ridge([(p[0] * k, p[1] * k) for p in bolt], .085 * k, 'xy'); m.put(move(o, (x, 0, z), (sin(t) * .8, 1, 0), (sin(a), 0, cos(a))), c=0x6a3cd0, to=0xffe27a, along=((x, 0, z), (x, .46 * k, z)), ease=1.2, gloss=.6, gel=.2, glow=.12, glowTo=.40, edge=.5, sharp=.4)
    return m
def make_growth_ice():
    m = _new('growth_ice')
    for x, z, h, r, d in ((0, 0, .44, .066, (.10, 1, -.12)), (.085, .02, .30, .050, (.55, 1, .10)), (-.085, .01, .27, .046, (-.6, 1, .05)), (.01, .085, .21, .040, (.0, 1, .7)), (-.02, -.08, .23, .040, (-.1, 1, -.7))): m.put(move(crystal(h, r, 6, tip=.34, waist=.72, mid=.30, skew=.2, edge=.005), (x, -.03, z), d), c=0x6aa6ea, to=0xf0fbff, along=((x, 0, z), np.array([x, 0, z]) + unit(d) * h), gloss=.75, gel=.4, edge=.7, sharp=.35)
    return m
def make_growth_wind():
    """plumes that stand up in a breeze nobody else feels"""
    m = _new('growth_wind')
    for x, z, h, w, a, c in ((0, 0, .46, .120, 0, .30), (.075, .02, .37, .100, .9, .35), (-.075, .02, .35, .096, -.9, .35), (0, .07, .27, .080, 2.8, .4)): d = unit((sin(a) * .35, 1, -cos(a) * .22)); m.put(move(leaf(h, w, cup=.14, curl=c, point=2.2, belly=.55, thick=.016, nu=4, nv=9), (x, -.03, z), d, (-sin(a) if a else 0, .1, cos(a))), c=0x23a48e, to=0xeafff6, along=((x, 0, z), (x, h * .85, z)), gloss=.25, fuzz=.2, name=f'p{w}'); m.put(tube('rib', [np.array([x, -.03, z]) + d * h * k for k in (.0, .4, .75)], [.008, .006, .003], 5), c=0xd8fff0, far=0)
    return m
def make_growth_stone():
    m = _new('growth_stone')
    for i, (x, z, h, r, ln) in enumerate(((0, 0, .36, .105, (.05, -.1)), (.10, .02, .25, .080, (.35, .1)), (-.10, .02, .23, .078, (-.4, .05)), (.0, .10, .17, .066, (0, .4)))): m.put(move(peak(h, r, 11 + i, 6, ln, waist=.78), (x, -.02, z)), c=0x7d7280, to=0xada2a6, along=((0, 0, 0), (0, h, 0)), edge=.5, sharp=.5)
    for x, z, h, d in ((.05, .045, .15, (.3, 1, .4)), (-.055, .05, .12, (-.4, 1, .4))): m.put(move(crystal(h, .024, 6, edge=.003), (x, .04, z), d), c=0xe8981c, to=0xffe48a, along=((x, .04, z), (x, .19, z)), gloss=.8, glow=.12, edge=.6, sharp=.35)
    return m
def make_growth_flora():
    """a shoot, with leaves to either side, and a flower on top"""
    m = _new('growth_flora'); S = curve([(0, -.03, 0), (.02, .12, .01), (-.02, .25, 0), (.03, .37, .02)], 5); m.put(tube('stem', S, np.linspace(.017, .010, len(S)), 7), c=0x4c8c34, to=0x7ab848)
    for k, a, l in ((.22, .3, .17), (.34, 3.3, .18), (.52, 1.6, .16), (.66, 4.7, .14), (.12, 2.2, .15), (.10, 5.2, .15)): p = S[int(k * (len(S) - 1))]; d = unit((sin(a), .55, cos(a))); m.put(move(leaf(l, l * .55, cup=.2, curl=.45, point=1.5, belly=.4, thick=.012, nu=4, nv=6), p, d, (0, 1, 0)), c=0x4f9a34, to=0xa6da54, along=(p, p + d * l), gloss=.25)
    t = S[-1]
    for i in range(5): a = i / 5 * TAU; d = np.array([sin(a), .35, cos(a)]); m.put(move(leaf(.085, .066, cup=.12, curl=.2, point=2.4, belly=.55, thick=.010, nu=3, nv=4), t, d, (0, 1, 0)), c=0xffd94a, to=0xfff2a8, along=(t, t + unit(d) * .085))
    m.put(orb(t + [0, .012, 0], .020, None, 10), c=0xf0a020); return m
