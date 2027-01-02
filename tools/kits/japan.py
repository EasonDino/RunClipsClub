from lib import *
def lattice(m, x, y, z, w, h, n, back='lit', bars=True):
    """格子窗：亮底 + 直櫺，面向 -y"""
    m.box(x, y, z, w, .012, h, back)
    if bars:
        for i in range(n + 1): m.box(x - w / 2 + w * i / n, y - .01, z, .013, .016, h, 'timber')
    m.box(x, y - .012, z + h, w + .03, .025, .02, 'timber'); m.box(x, y - .012, z - .018, w + .03, .025, .018, 'timber')
def frame(m, w, d, z, h, n=4):
    """露明木柱與橫樑"""
    for a, L in ((0, w), (1, d), (2, w), (3, d)):
        q = m.at(rz=a * TAU / 4); D = (d if a % 2 == 0 else w) / 2
        for i in range(n + 1): q.box(-L / 2 + L * i / n, -D, z, .028, .028, h, 'timber')
        q.box(0, -D, z + h - .035, L, .03, .035, 'timber')
def base(m, w, d, h=.05): m.box(0, 0, 0, w, d, h, 'stone', top=.97)
def machiya(two=False):
    m = Model('machiya2' if two else 'machiya1'); base(m, .92, .84); w, d = .82, .72; h = .36
    m.box(0, 0, .05, w, d, h, 'wall'); frame(m, w, d, .05, h, 5)
    lattice(m, -.19, -d / 2 - .008, .12, .36, .2, 8); m.box(.2, -d / 2 - .01, .05, .2, .02, .27, 'timber'); m.box(.2, -d / 2 - .02, .23, .24, .01, .09, 'red')
    for i in range(3): m.box(.135 + i * .065, -d / 2 - .026, .2, .055, .006, .1, 'red')
    lattice(m.at(rz=TAU / 4), 0, -w / 2 - .008, .18, .24, .14, 5)
    if two:
        m.hip(0, 0, .05 + h, w, d, .1, over=.11, ribs=8, lift=.02, fw=w * .9, fd=d * .88, seg=2)
        z = .05 + h + .07; W, D = w * .86, d * .84; m.box(0, 0, z, W, D, .26, 'wall'); frame(m, W, D, z, .26, 4); lattice(m, 0, -D / 2 - .008, z + .07, W * .8, .12, 13); lattice(m.at(rz=TAU / 4), 0, -W / 2 - .008, z + .07, .3, .12, 6)
        m.gable(0, 0, z + .26, W, D, .28, over=.09, eave=.1, ribs=11, curve=.05, seg=3); m.box(-.2, .1, z + .4, .1, .1, .2, 'stone'); m.hip(-.2, .1, z + .6, .1, .1, .05, over=.03, seg=1, n=1)
    else:
        m.gable(0, 0, .05 + h, w, d, .3, over=.08, eave=.13, ribs=12, curve=.05, seg=3)
    m.cyl(.36, -.42, .0, .035, .07, 'wall2', 8); m.ball(.36, -.42, .1, .05, 'green', 7); m.ball(.02, -d / 2 - .07, .3, .035, 'lit', 8, 1.25); return m
def kura():
    m = Model('kura'); base(m, .8, .8, .06); w, d = .62, .66
    m.box(0, 0, .06, w, d, .2, 'timber', top=.985); m.box(0, 0, .26, w * .985, d * .985, .42, 'wall')
    for a in range(4):
        q = m.at(rz=a * TAU / 4); D = (d if a % 2 == 0 else w) / 2; L = w if a % 2 == 0 else d
        for i in range(5): q.beam((-L / 2 + L * i / 5, -D - .004, .07), (-L / 2 + L * (i + 1) / 5, -D - .004, .25), .012, 'white'); q.beam((-L / 2 + L * (i + 1) / 5, -D - .004, .07), (-L / 2 + L * i / 5, -D - .004, .25), .012, 'white')
        q.box(0, -D + .0, .26, L + .01, .025, .025, 'white')
    m.box(0, -d / 2 - .01, .06, .2, .04, .28, 'white'); m.box(0, -d / 2 - .028, .06, .15, .02, .24, 'timber'); m.box(0, -d / 2 - .01, .46, .14, .04, .13, 'white'); m.box(0, -d / 2 - .03, .48, .09, .01, .09, 'lit')
    m.at(rz=TAU / 4).gable(0, 0, .68, d, w, .26, over=.08, eave=.09, ribs=8, curve=.04, seg=2); m.box(0, -d / 2 - .01, .78, .09, .02, .06, 'timber'); return m
def hall():
    m = Model('hall'); base(m, .98, .9, .08); w, d = .68, .58
    for i in range(3): m.box(0, -.44 - i * .035, 0, .26, .05, .08 - i * .025, 'stone')
    m.box(0, 0, .08, .86, .76, .05, 'timber'); m.box(0, 0, .13, w, d, .3, 'wall'); frame(m, w, d, .13, .3, 3)
    for i in range(4): m.cyl(-.36 + .24 * i, -.33, .13, .02, .31, 'red', 7)
    for x in (-.37, .37):
        for y in (-.1, .1, .33): m.cyl(x, y, .13, .02, .31, 'red', 7)
    lattice(m, -.21, -d / 2 - .008, .17, .19, .2, 5); lattice(m, .21, -d / 2 - .008, .17, .19, .2, 5); m.box(0, -d / 2 - .01, .13, .18, .02, .26, 'timber'); m.box(0, -.34, .4, .2, .02, .07, 'gold')
    for sg in (-1, 1): m.box(0, sg * .37, .41, .82, .03, .05, 'red')
    m.irimoya(0, 0, .46, .8, .7, .52, over=.14, ribs=11, lift=.09); return m
def tea():
    m = Model('tea'); base(m, .86, .8, .04); w, d = .62, .56; m.box(0, 0, .04, w, d, .3, 'paper'); frame(m, w, d, .04, .3, 3); lattice(m, .1, -d / 2 - .008, .1, .3, .17, 4); m.box(-.2, -d / 2 - .01, .05, .12, .015, .2, 'timber')
    m.hip(0, 0, .34, w, d, .46, 'wall2', over=.15, t=.06, fw=.3, fd=.03, seg=3, sag=.05, ridge=None, soffit='timber'); m.box(0, 0, .8, .38, .09, .06, 'timber')
    for i in range(5): m.beam((-.16 + .08 * i, -.07, .8), (-.16 + .08 * i, .07, .9), .02, 'timber'); m.beam((-.16 + .08 * i, .07, .8), (-.16 + .08 * i, -.07, .9), .02, 'timber')
    m.cyl(.36, -.34, 0, .03, .1, 'stone', 6); m.cyl(.36, -.34, .1, .05, .03, 'stone', 6, .02); m.ball(-.38, -.3, .07, .08, 'green', 8, .8); m.ball(-.3, -.38, .05, .06, 'green', 8, .8); return m
def shrine():
    m = Model('shrine'); m.box(0, .05, 0, .9, .84, .04, 'stone')
    for x in (-.28, .28): m.cyl(x, -.34, .03, .036, .6, 'red', 8, .03); m.cyl(x, -.34, .03, .046, .07, 'timber', 8)
    m.box(0, -.34, .46, .68, .045, .05, 'red'); m.slab([(-.43, .655), (-.3, .62), (.3, .62), (.43, .655), (.45, .73), (.3, .69), (-.3, .69), (-.45, .73)], -.385, .09, 'red'); m.slab([(-.45, .735), (-.3, .695), (.3, .695), (.45, .735), (.47, .77), (.3, .73), (-.3, .73), (-.47, .77)], -.395, .11, 'ridge'); m.box(0, -.37, .51, .07, .03, .1, 'gold')
    m.box(0, .2, .04, .4, .36, .08, 'stone'); m.box(0, .2, .12, .32, .28, .22, 'wall'); frame(m.at(0, .2), .32, .28, .12, .22, 2); lattice(m, 0, .053, .15, .16, .15, 4); m.at(0, .2).at(rz=TAU / 4).gable(0, 0, .34, .28, .32, .22, over=.12, eave=.1, ribs=7, curve=.08, seg=3)
    for x in (-.3, .3): m.box(x, -.08, .04, .05, .05, .13, 'stone'); m.box(x, -.08, .17, .08, .08, .05, 'lit'); m.hip(x, -.08, .22, .08, .08, .05, over=.02, seg=1, n=1, role='stone', ridge=None)
    return m
def ryokan():
    m = Model('ryokan'); base(m, .98, .92, .06); z = .06
    for k, (w, d) in enumerate(((.82, .74), (.74, .66), (.6, .52))):
        m.box(0, 0, z, w, d, .29, 'wall'); frame(m, w, d, z, .29, 5); lattice(m, 0, -d / 2 - .008, z + .06, w * .84, .16, 9); lattice(m.at(rz=TAU / 4), 0, -w / 2 - .008, z + .07, d * .6, .14, 4); lattice(m.at(rz=-TAU / 4), 0, -w / 2 - .008, z + .07, d * .6, .14, 4)
        if k:
            m.box(0, 0, z, w + .13, d + .13, .02, 'timber')
            for a in range(4): q = m.at(rz=a * TAU / 4); L, D = (w, d) if a % 2 == 0 else (d, w); q.box(0, -D / 2 - .06, z + .07, L + .13, .014, .014, 'red'); [q.box(-L / 2 - .06 + (L + .12) * i / 7, -D / 2 - .06, z + .02, .012, .012, .06, 'red') for i in range(8)]
        z += .29
        if k < 2: m.hip(0, 0, z, w, d, .09, over=.12, ribs=7, lift=.05, fw=w * .88, fd=d * .86, seg=2); z += .06
    m.irimoya(0, 0, z, .6, .52, .42, over=.15, ribs=9, lift=.07); return m
def pagoda(n=5):
    m = Model(f'pagoda{n}', 'tower'); m.box(0, 0, 0, 1, 1, .07, 'stone', top=.96); m.box(0, 0, .07, .84, .84, .05, 'stone'); m.box(0, -.5, 0, .22, .14, .06, 'stone'); z = .12; w = .56
    for k in range(n):
        h = .34 if k == 0 else .25; m.box(0, 0, z, w, w, h, 'wall')
        for a in range(4):
            q = m.at(rz=a * TAU / 4)
            for i in range(4): q.box(-w / 2 + w * i / 3, -w / 2, z, .03, .03, h, 'red')
            q.box(0, -w / 2 - .008, z + .02, w * .3, .015, h * .62, 'timber'); [q.box(x * w, -w / 2 - .008, z + h * .3, w * .2, .012, h * .32, 'lit') for x in (-.33, .33)]
            q.box(0, -w / 2 - .02, z + h - .05, w + .08, .05, .03, 'red'); q.box(0, -w / 2 - .045, z + h - .02, w + .14, .06, .025, 'timber')
            if k: q.box(0, -w / 2 - .055, z + .055, w + .11, .014, .014, 'red'); [q.box(-w / 2 - .05 + (w + .1) * i / 5, -w / 2 - .055, z, .012, .012, .06, 'red') for i in range(6)]
        z += h; last = k == n - 1
        m.hip(0, 0, z, w, w, .34 if last else .13, over=.2, ribs=9, lift=.08, sag=.14, fw=.05 if last else w * .8, fd=.05 if last else w * .8, seg=3); z += .34 if last else .1; w *= .9
    m.box(0, 0, z, .1, .1, .05, 'gold'); m.cyl(0, 0, z + .05, .012, .5, 'gold', 6)
    for i in range(7): m.cyl(0, 0, z + .1 + i * .042, .05 - i * .004, .016, 'gold', 9)
    m.ball(0, 0, z + .56, .03, 'gold', 8); return m
def keep():
    m = Model('keep', 'tower'); b = .5
    prof = [(1.22, 0), (1.1, .16), (1.02, .34), (.98, .5)]
    for (w0, z0), (w1, z1) in zip(prof, prof[1:]): m.box(0, 0, z0, w0, w0 * .92, z1 - z0, 'stone', top=w1 / w0)
    rnd = random.Random(3)
    for a in range(4):
        q = m.at(rz=a * TAU / 4)
        for row in range(5):
            z = .02 + row * .092; W = 1.215 - z * .5; D = W * (.92 if a % 2 == 0 else 1); L = W * (1 if a % 2 == 0 else .92); u = -L / 2 + .03 + .05 * (row % 2)
            while u < L / 2 - .1: w = rnd.uniform(.09, .16); q.box(u + w / 2, -D / 2 + .016, z, w - .016, .034, .08, 'stone', top=.94) if rnd.random() < .8 else None; u += w
    z = .5; sizes = [(.9, .82), (.78, .7), (.62, .55), (.46, .4)]
    for k, (w, d) in enumerate(sizes):
        h = .32 if k < 3 else .28; m.box(0, 0, z, w, d, h * .42, 'timber'); m.box(0, 0, z + h * .42, w, d, h * .58, 'wall')
        for a in range(4):
            q = m.at(rz=a * TAU / 4); L, D = (w, d) if a % 2 == 0 else (d, w); c = max(2, int(L / .17))
            for i in range(c): q.box(-L / 2 + L * (i + .5) / c, -D / 2 - .004, z + h * .5, .06, .012, h * .3, 'glass'); q.box(-L / 2 + L * (i + .5) / c, -D / 2 - .01, z + h * .5, .01, .012, h * .3, 'white')
        z += h
        if k < 3:
            m.hip(0, 0, z, w, d, .15, over=.14, ribs=11 - k, lift=.07, sag=.1, fw=sizes[k + 1][0], fd=sizes[k + 1][1], seg=3)
            for sg in ((1, -1) if k != 1 else ()):  # 千鳥破風
                q = m.at(rz=0 if sg > 0 else TAU / 2); q.at(0, -d / 2 + .02, z + .0).at(rz=TAU / 4).gable(0, 0, 0, .22, .32, .2, over=.05, eave=.05, ribs=3, curve=.06, seg=2)
            if k == 1:
                for a in (1, 3): m.at(rz=a * TAU / 4).at(0, -w / 2 + .02, z).at(rz=TAU / 4).gable(0, 0, 0, .2, .3, .19, over=.05, eave=.05, ribs=3, curve=.06, seg=2)
            z += .1
    m.box(0, 0, z - .28, .56, .5, .02, 'timber')
    for a in range(4): q = m.at(rz=a * TAU / 4); L, D = (.56, .5) if a % 2 == 0 else (.5, .56); q.box(0, -D / 2, z - .2, L, .014, .014, 'red'); [q.box(-L / 2 + L * i / 6, -D / 2, z - .27, .012, .012, .08, 'red') for i in range(7)]
    m.irimoya(0, 0, z, .46, .4, .4, over=.15, ribs=8, lift=.08)
    for e in (1, -1): m.lathe(e * .19, 0, [(.02, z + .42), (.035, z + .47), (.02, z + .53), (.03, z + .57), (.002, z + .62)], 6, 'gold')
    return m
def turret():
    m = Model('turret', 'tower'); m.box(0, 0, 0, .96, .96, .34, 'stone', top=.84); z = .34
    for k, w in enumerate((.72, .6, .48)):
        m.box(0, 0, z, w, w, .34, 'wall'); frame(m, w, w, z, .34, 3)
        for a in range(4): lattice(m.at(rz=a * TAU / 4), 0, -w / 2 - .008, z + .12, w * .5, .13, 5, 'lit')
        z += .34
        if k < 2: m.hip(0, 0, z, w, w, .13, over=.14, ribs=8, lift=.06, sag=.1, fw=w * .83, fd=w * .83, seg=2); z += .09
    m.irimoya(0, 0, z, .48, .48, .4, over=.15, ribs=8, lift=.08); return m
MODELS = [machiya(), machiya(True), kura(), hall(), tea(), shrine(), ryokan(), pagoda(5), keep(), turret()]
