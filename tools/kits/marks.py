"""著名地標：同類型通用造型，不是個別建築的複製"""
from lib import *
import japan, gothic
def named(m, n): m.name = n; return m
def colonnade(m, w, d, z, h, n, k, r=.022, role='red'):
    for i in range(n): x = -w / 2 + w * i / (n - 1); [m.cyl(x, sg * d / 2, z, r, h, role, 7) for sg in (-1, 1)]
    for j in range(1, k - 1): y = -d / 2 + d * j / (k - 1); [m.cyl(sg * w / 2, y, z, r, h, role, 7) for sg in (-1, 1)]
def steps(m, y, w, h, n=5, role='stone'):
    for i in range(n): m.box(0, y - .03 * (n - i) , 0, w, .035, h * (i + 1) / n, role)
def terrace(m, w, d, h, role='stone'):
    m.box(0, 0, 0, w, d, h, role, top=.98)
    for a in range(4):
        q = m.at(rz=a * TAU / 4); L, D = (w, d) if a % 2 == 0 else (d, w); n = max(4, int(L / .11))
        for i in range(n + 1): x = -L / 2 + .02 + (L - .04) * i / n; (abs(x) > .14 or a != 0) and q.box(x, -D / 2 + .025, h, .016, .016, .06, 'white')
        for sg in (-1, 1): q.box(sg * (L / 4 + .05), -D / 2 + .025, h + .045, L / 2 - .14, .012, .012, 'white') if a == 0 else None
        if a: q.box(0, -D / 2 + .025, h + .045, L - .04, .012, .012, 'white')
def swallow(m, x, y, z, w, c='red'):
    """燕尾脊"""
    n = 12; P = [(x - w / 2 + w * i / n, y, z + .13 * abs(2 * i / n - 1) ** 3.2) for i in range(n + 1)]; [m.beam(a, b, .05, c, .055) for a, b in zip(P, P[1:])]
    for e in (0, n): a = P[e]; s = -1 if e == 0 else 1; [m.beam(a, (a[0] + s * .09, y + t, a[2] + .07), .018, 'gold') for t in (-.025, .025)]
def temple():
    m = Model('temple'); terrace(m, 1.1, 1.0, .07); steps(m, -.5, .3, .07, 3)
    for x, w, h in ((0, .48, .36), (-.36, .24, .29), (.36, .24, .29)):  # 三川殿
        m.box(x, -.28, .07, w, .24, h, 'wall'); m.box(x, -.405, .07, w * .42, .02, h * .78, 'red'); m.box(x, -.418, .07 + h * .78, w * .5, .02, .05, 'gold'); [m.cyl(x + sg * w * .42, -.44, .07, .022, h, 'stone', 8) for sg in (-1, 1)]; [m.cyl(x + sg * w * .33, -.42, .07 + h * .35, .05, .01, 'lit', 8) for sg in ()]
        m.at(x, -.28).gable(0, 0, .07 + h, w + .06, .34, .2, over=.02, eave=.07, ribs=int(w * 26), curve=.1, seg=3, ridge=None, wall='red'); swallow(m, x, -.28, .07 + h + .2, w + .2)
    for sg in (-1, 1): m.box(sg * .43, .1, .07, .18, .6, .25, 'wall'); m.at(sg * .43, .1).at(rz=TAU / 4).gable(0, 0, .32, .6, .2, .12, over=.02, eave=.04, ribs=10, curve=.08, seg=2); [m.box(sg * .335, -.08 + .12 * k, .13, .012, .07, .12, 'lit') for k in range(4)]
    m.box(0, .18, .07, .62, .46, .05, 'stone'); m.box(0, .2, .12, .5, .36, .34, 'wall'); colonnade(m.at(0, .18), .58, .42, .12, .34, 5, 4); m.box(0, .01, .14, .14, .02, .26, 'timber'); [m.box(x, .012, .18, .09, .012, .18, 'lit') for x in (-.15, .15)]
    m.hip(0, .19, .46, .56, .42, .12, over=.13, ribs=10, lift=.08, sag=.12, fw=.5, fd=.34, seg=3); m.box(0, .19, .55, .48, .32, .1, 'red'); m.box(0, .02, .57, .2, .02, .06, 'gold'); m.hip(0, .19, .65, .48, .32, .24, over=.13, ribs=10, lift=.09, sag=.14, fw=.42, fd=.02, seg=3); swallow(m, 0, .19, .9, .62)
    for sg in (-1, 1): m.ball(sg * .12, .19, .98, .03, 'green', 7, 1.3)
    m.ball(0, .19, .97, .04, 'gold', 8); m.cyl(0, -.07, .07, .04, .08, 'gold', 8, .055)
    for x in (-.18, 0, .18): m.ball(x, -.43, .36, .035, 'red', 8, 1.2)
    return m
def shrine():
    m = Model('shrine'); m.box(0, .05, 0, 1.0, .95, .04, 'stone'); k = 1.15
    for x in (-.3, .3): m.cyl(x, -.4, .03, .04, .68, 'red', 9, .034); m.cyl(x, -.4, .03, .05, .07, 'timber', 9)
    m.box(0, -.4, .53, .76, .05, .055, 'red'); m.slab([(-.48, .76), (-.3, .71), (.3, .71), (.48, .76), (.5, .84), (.3, .785), (-.3, .785), (-.5, .84)], -.45, .1, 'red'); m.slab([(-.5, .845), (-.3, .79), (.3, .79), (.5, .845), (.53, .885), (.3, .83), (-.3, .83), (-.53, .885)], -.46, .12, 'ridge'); m.box(0, -.43, .59, .08, .03, .12, 'gold')
    q = m.at(0, .18); q.box(0, 0, .04, .74, .5, .1, 'stone'); steps(m.at(0, 0, .04), .0, .2, .1, 3); q.box(0, 0, .14, .56, .34, .26, 'white'); japan.frame(q, .56, .34, .14, .26, 4); colonnade(q, .68, .44, .14, .26, 5, 4, .018); japan.lattice(q, -.16, -.178, .18, .16, .16, 5); japan.lattice(q, .16, -.178, .18, .16, .16, 5); q.box(0, -.18, .14, .14, .02, .22, 'timber')
    q.gable(0, 0, .4, .66, .5, .36, over=.1, eave=.14, ribs=14, curve=.1, seg=4)
    for e in (-1, 1): [q.beam((e * .41, sg * .05, .74), (e * .41, -sg * .07, .92), .022, 'gold') for sg in (-1, 1)]
    [q.cyl(x, 0, .8, .028, .1, 'timber', 6) for x in ()]; [q.beam((-.26 + .13 * i, -.06, .81), (-.26 + .13 * i, .06, .81), .04, 'timber') for i in range(5)]; [(m.box(x, y, .04, .06, .06, .14, 'stone'), m.box(x, y, .18, .09, .09, .06, 'lit'), m.box(x, y, .24, .12, .12, .04, 'stone', top=.3)) for x in (-.36, .36) for y in (-.16,)]; return m
def mosque():
    m = Model('mosque'); terrace(m, 1.1, 1.1, .05); m.box(0, .06, .05, .74, .7, .4, 'wall'); m.box(0, .06, .45, .77, .73, .03, 'stone'); m.cyl(0, .06, .46, .3, .14, 'wall2', 16)
    for i in range(12): m.at(0, .06).at(rz=i * TAU / 12).arch(0, -.298, .48, .06, .1, 'lit', pointed=True, n=3)
    m.lathe(0, .06, [(.3, .6), (.33, .68), (.32, .78), (.26, .9), (.16, .99), (.05, 1.06), (.01, 1.12)], 18, 'roof'); m.cyl(0, .06, 1.1, .01, .12, 'gold', 5); m.ball(0, .06, 1.17, .024, 'gold', 7)
    for x, y in ((-.27, -.2), (.27, -.2), (-.27, .32), (.27, .32)): m.cyl(x, y, .46, .09, .06, 'wall2', 10); m.lathe(x, y, [(.09, .52), (.1, .56), (.07, .64), (.01, .7)], 10, 'roof'); m.cyl(x, y, .69, .006, .06, 'gold', 4)
    m.box(0, -.32, .05, .32, .1, .5, 'wall2'); m.arch(0, -.37, .05, .18, .38, 'timber', frame='gold', fw=.02); [m.arch(x, -.29, .1, .09, .24, 'lit', frame='stone', fw=.012) for x in (-.24, .24)]
    for a in (1, 3): [m.at(0, .06).at(rz=a * TAU / 4).arch(u, -.37, .12, .09, .24, 'lit', frame='stone', fw=.012) for u in (-.22, 0, .22)]
    for x in (-.46, .46):
        for y in (-.44, .46): m.cyl(x, y, .05, .05, .16, 'stone', 8); m.cyl(x, y, .2, .036, .9, 'wall', 8, .03); [(m.cyl(x, y, z, .056, .03, 'stone', 8)) for z in (.62, 1.0)]; m.cyl(x, y, 1.1, .024, .1, 'wall2', 8); m.lathe(x, y, [(.04, 1.2), (.03, 1.28), (.004, 1.42)], 8, 'roof')
    return m
def gate():
    m = Model('gate'); m.box(0, 0, 0, 1.1, .62, .5, 'stone', top=.93); m.arch(0, -.3, 0, .24, .34, 'glass', pointed=False, frame='white', fw=.03); m.arch(0, -.29, 0, .01, .01, 'glass')
    for r in range(5): [m.box(-.46 + .115 * i + (.05 if r % 2 else 0), -.312 + .0042 * r * 1.1, .03 + r * .09, .1, .016, .012, 'wall2') for i in range(9) if abs(-.46 + .115 * i) > .17 or r > 3]
    for a in range(4):
        q = m.at(rz=a * TAU / 4); L, D = (1.02, .58) if a % 2 == 0 else (.58, 1.02); n = int(L / .085); [q.box(-L / 2 + .03 + (L - .06) * i / n, -D / 2 + .02, .5, .05, .04, .07, 'stone') for i in range(n + 1)]
    m.box(0, 0, .5, .74, .38, .26, 'red'); colonnade(m, .8, .44, .5, .26, 6, 3); [m.box(x, -.196, .56, .09, .014, .14, 'lit') for x in (-.24, 0, .24)]; m.hip(0, 0, .76, .8, .46, .11, over=.1, ribs=13, lift=.06, sag=.1, fw=.66, fd=.32, seg=3); m.box(0, 0, .84, .62, .28, .15, 'red'); [m.box(-.24 + .12 * i, -.145, .87, .07, .012, .09, 'lit') for i in range(5)]
    m.irimoya(0, 0, .99, .62, .32, .28, over=.13, ribs=11, lift=.07, wall='red'); return m
def tower():
    m = Model('tower'); Z = [0, .5, 1.0, 1.5, 1.95, 2.35, 2.75]; Rr = lambda z: .44 * math.exp(-z * 1.02) + .03; m.box(0, 0, 0, 1.05, 1.05, .04, 'stone'); m.box(0, 0, .04, .4, .4, .2, 'wall'); m.box(0, 0, .24, .44, .44, .03, 'stone'); [m.at(rz=a * TAU / 4).box(0, -.2, .08, .34, .012, .1, 'lit') for a in range(4)]
    for z0, z1 in zip(Z, Z[1:]):
        n = 2
        for k in range(n):
            a0, a1 = z0 + (z1 - z0) * k / n, z0 + (z1 - z0) * (k + 1) / n; r0, r1 = Rr(a0), Rr(a1); t = .045 * (1 - a0 / 4)
            for a in range(4):
                q = m.at(rz=a * TAU / 4); q.beam((-r0, -r0, a0 + .02), (-r1, -r1, a1 + .02), t, 'red'); q.beam((-r1, -r1, a1 + .02), (r1, -r1, a1 + .02), t * .7, 'white' if k else 'red'); q.beam((-r0, -r0, a0 + .02), (r1, -r1, a1 + .02), t * .5, 'red'); q.beam((r0, -r0, a0 + .02), (-r1, -r1, a1 + .02), t * .5, 'red')
    for a in range(4): q = m.at(rz=a * TAU / 4); P = [(math.cos(t) * .36, -.44 + .0, .03 + math.sin(t) * .34) for t in [i / 8 * math.pi for i in range(9)]]; [q.beam(a, b, .03, 'red') for a, b in zip(P, P[1:])]
    for z, r, h in ((1.0, .24, .13), (1.95, .13, .1)): m.box(0, 0, z, r * 2, r * 2, h * .3, 'stone'); m.box(0, 0, z + h * .3, r * 1.9, r * 1.9, h * .5, 'lit'); m.box(0, 0, z + h * .8, r * 2.05, r * 2.05, h * .25, 'white')
    m.cyl(0, 0, 2.7, .035, .5, 'white', 6, .02); m.cyl(0, 0, 3.2, .015, .4, 'red', 5, .006); m.ball(0, 0, 3.6, .025, 'glowA', 7); return m
def memorial():
    m = Model('memorial')
    for i, (w, h) in enumerate(((1.16, .07), (1.02, .07), (.88, .07))): m.box(0, 0, i * .07, w, w * .94, h, 'white' if i == 2 else 'stone', top=.985)
    for i in range(7): m.box(0, -.43 - .022 * (6 - i), 0, .28, .03, .21 * (i + 1) / 7, 'stone')
    m.box(0, -.5, .1, .1, .02, .01, 'glowA') if False else None
    m.box(0, 0, .21, .56, .54, .36, 'wall'); m.arch(0, -.27, .21, .18, .3, 'timber', pointed=False, frame='gold', fw=.02); [m.box(x, -.275, .26, .09, .014, .22, 'lit') for x in (-.19, .19)]; [m.at(rz=a * TAU / 4).box(0, -.285, .26, .36, .014, .2, 'lit') for a in (1, 2, 3)]; colonnade(m, .74, .7, .21, .36, 7, 7, .02, 'wall2'); m.box(0, 0, .57, .78, .74, .04, 'gold'); 
    m.hip(0, 0, .61, .74, .7, .44, over=.14, ribs=13, lift=.12, sag=.16, fw=.3, fd=.05, seg=4, n=8); m.beam((-.16, 0, 1.08), (.16, 0, 1.08), .05, 'gold', .06); [m.ball(x, 0, 1.13, .035, 'gold', 7, 1.3) for x in (-.16, .16)]; m.box(0, -.4, .6, .2, .02, .07, 'timber')
    for x in (-.46, .46): m.cyl(x, -.58, 0, .012, .5, 'white', 5); m.box(x + .05, -.58, .4, .1, .008, .07, 'red')
    return m
def palace():
    m = Model('palace'); m.box(0, 0, 0, 1.24, .86, .14, 'stone', top=.98); steps(m, -.42, .3, .14, 5)
    for x, w, d, h, rh in ((0, .44, .5, .42, .3), (-.43, .32, .44, .3, .2), (.43, .32, .44, .3, .2)):
        m.box(x, 0, .14, w, d, h, 'wall'); n = int(w / .07)
        for i in range(n): u = x - w / 2 + w * (i + .5) / n; m.box(u, -d / 2 - .006, .18, .034, .014, h * .3, 'lit'); m.box(u, -d / 2 - .006, .18 + h * .46, .034, .014, h * .3, 'lit')
        [m.cyl(x - w / 2 + .02 + (w - .04) * i / 4, -d / 2 - .04, .14, .016, h, 'red', 7) for i in range(5)]; m.box(x, -d / 2 - .03, .14 + h, w + .04, .06, .03, 'green')
        q = m.at(x); q.irimoya(0, 0, .14 + h + .02, w, d, rh + .06, over=.1, ribs=max(6, int(w * 22)), lift=.06)
    m.arch(0, -.255, .14, .12, .26, 'timber', pointed=False, frame='gold', fw=.018); [m.box(x, .0, .14, .09, .3, .22, 'wall2') for x in (-.24, .24)]; return m
def stadium():
    m = Model('stadium'); n = 28; E = lambda r, t, z: (math.cos(t) * r * 1.0, math.sin(t) * r * .8, z); T = [i / n * TAU for i in range(n + 1)]
    def band(r0, z0, r1, z1, role, flip=False, two=False):
        V = [E(r0, t, z0) for t in T] + [E(r1, t, z1) for t in T]; F = [(i, i + 1, i + n + 2, i + n + 1) for i in range(n)]
        if flip or two: m.mesh(V, [tuple(reversed(f)) for f in F], role, True)
        if not flip or two: m.mesh(V, F, role, True)
    band(.56, 0, .6, .3, 'wall'); band(.6, .3, .61, .34, 'white'); band(.61, .34, .42, .44, 'white', two=True)
    for k in range(6): a, b = .33 + k * .04, .33 + (k + 1) * .04; z = .03 + k * .042; band(a, z, a, z + .042, 'red' if k % 2 else 'wall2', True); band(a, z + .042, b, z + .042, 'red' if k % 2 else 'wall2', True)
    V = [E(.33, t, .025) for t in T[:-1]]; m.mesh(V, [tuple(range(n))], 'red'); V = [E(.25, t, .032) for t in T[:-1]]; m.mesh(V, [tuple(range(n))], 'green'); m.box(0, 0, .034, .3, .004, .003, 'white'); m.box(0, 0, .034, .004, .24, .003, 'white')
    for i in range(n): t = T[i]; m.beam(E(.6, t, 0), E(.63, t, .36), .022, 'stone'); m.beam(E(.63, t, .36), E(.43, t, .455), .014, 'stone')
    for i in range(n): t = (T[i] + T[i + 1]) / 2; q = m.at(*E(.585, t, .08)); q.ball(0, 0, .04, .02, 'lit', 5)
    for t in (.7, 2.44, 3.84, 5.58): a = E(.66, t, 0); m.cyl(a[0], a[1], 0, .012, .7, 'stone', 5); m.at(a[0], a[1], .66, rz=math.atan2(a[1], a[0]) + TAU / 4 * 3).box(0, -.0, 0, .13, .025, .07, 'lit')
    return m
def dome():
    m = Model('dome'); n = 24; m.cyl(0, 0, 0, .62, .05, 'stone', n); m.cyl(0, 0, .05, .55, .2, 'wall', n, .57); [m.at(rz=i * TAU / n).box(0, -.56, .08, .09, .02, .12, 'lit' if i % 3 else 'glass') for i in range(n)]; m.cyl(0, 0, .25, .6, .035, 'white', n); R, H = .58, .42
    P = lambda t: (R * math.cos(t), .28 + H * math.sin(t)); m.lathe(0, 0, [P(i / 8 * math.pi / 2) for i in range(8)] + [(.01, .7)], n, 'white')
    for i in range(12):
        a = i / 12 * TAU; pts = [(P(k / 6 * math.pi / 2 * .97)) for k in range(7)]; [m.beam((math.cos(a) * r0 * 1.005, math.sin(a) * r0 * 1.005, z0 + .004), (math.cos(a) * r1 * 1.005, math.sin(a) * r1 * 1.005, z1 + .004), .022, 'stone') for (r0, z0), (r1, z1) in zip(pts, pts[1:])]
    for k in (2, 4): r, z = P(k / 6 * math.pi / 2); m.lathe(0, 0, [(r + .008, z - .01), (r + .002, z + .012)], n, 'stone')
    m.cyl(0, 0, .69, .07, .03, 'stone', 12); m.box(0, -.6, 0, .3, .16, .2, 'wall2'); m.box(0, -.685, .03, .22, .01, .12, 'lit'); m.box(0, -.6, .2, .36, .22, .025, 'white'); return m
def wheel():
    m = Model('wheel'); m.box(0, 0, 0, 1.0, .6, .05, 'stone'); m.box(0, .0, .05, .44, .36, .13, 'wall'); m.box(0, -.182, .07, .34, .01, .08, 'lit'); m.box(0, 0, .18, .48, .4, .025, 'red'); c = .88; R = .72; n = 16
    for y in (-.07, .07):
        for i in range(n * 2): a, b = i / (n * 2) * TAU, (i + 1) / (n * 2) * TAU; [m.beam((math.cos(a) * r, y, c + math.sin(a) * r), (math.cos(b) * r, y, c + math.sin(b) * r), .018, 'white') for r in (R, R * .88)]
        for i in range(n): a = i / n * TAU; m.beam((0, y, c), (math.cos(a) * R, y, c + math.sin(a) * R), .01, 'white')
        for sg in (-1, 1): m.beam((sg * .38, y * 2.6, .04), (0, y * 1.5, c), .045, 'red')
    for i in range(n): a = i / n * TAU; x, z = math.cos(a) * R * 1.0, c + math.sin(a) * R; m.beam((x, -.07, z), (x, .07, z), .012, 'white'); m.ball(x, 0, z - .06, .052, ('red', 'gold', 'green', 'glowB')[i % 4], 7); m.box(x, -.045, z - .075, .05, .01, .03, 'glass')
    m.at(0, 0, c).beam((0, -.12, 0), (0, .12, 0), .09, 'gold', n=6); return m
MODELS = [named(japan.keep(), 'castle'), named(japan.pagoda(5), 'pagoda'), temple(), shrine(), named(gothic.cathedral(), 'church'), mosque(), gate(), tower(), memorial(), palace(), stadium(), dome(), wheel()]
