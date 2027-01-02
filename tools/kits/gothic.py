from lib import *
def spire(m, x, y, z, r, h, n=8, role='roof', crock=True):
    m.lathe(x, y, [(r * 1.12, z), (r * .92, z + h * .08), (r * .45, z + h * .5), (.006, z + h)], n, role, False, math.pi / n)
    if crock:
        for k in range(1, 5):
            t = k / 5.2; q = r * (1.0 - t) * .92 + .008
            for i in range(0, n, 2): a = i / n * TAU + math.pi / n; m.box(x + math.cos(a) * q, y + math.sin(a) * q, z + h * t, .02, .02, .03, 'ridge', top=.3)
    m.box(x, y, z + h - .01, .012, .012, .1, 'gold'); m.box(x, y, z + h + .045, .05, .012, .012, 'gold')
def pinnacle(m, x, y, z, s=.06, h=.2):
    m.box(x, y, z, s, s, h * .45, 'wall'); m.box(x, y, z + h * .45, s * 1.35, s * 1.35, .016, 'stone'); m.box(x, y, z + h * .45 + .016, s * 1.1, s * 1.1, h * .6, 'roof', top=.05)
def buttress(m, x, y, z, w, d, h):
    """扶壁，往 -y 伸出"""
    m.box(x, y - d / 2, z, w, d, h * .55, 'stone'); m.mesh([(x - w / 2, y - d, z + h * .55), (x + w / 2, y - d, z + h * .55), (x + w / 2, y - d * .45, z + h * .68), (x - w / 2, y - d * .45, z + h * .68), (x - w / 2, y, z + h * .55), (x + w / 2, y, z + h * .55), (x + w / 2, y, z + h * .68), (x - w / 2, y, z + h * .68)], [(0, 1, 2, 3), (1, 5, 6, 2), (4, 0, 3, 7)], 'roof'); m.box(x, y - d * .22, z + h * .6, w * .9, d * .44, h * .4, 'stone')
def rose(m, x, y, z, r, n=10):
    P = lambda R, k: (x + math.cos(k * TAU / 20) * R, z + math.sin(k * TAU / 20) * R)
    m.slab([P(r * 1.22, k) for k in range(20)], y - .02, .02, 'stone', back=False); m.slab([P(r, k) for k in range(20)], y - .024, .01, 'lit', back=False)
    for k in range(n): a = k / n * TAU; m.beam((x, y - .03, z), (x + math.cos(a) * r, y - .03, z + math.sin(a) * r), .01, 'stone')
    m.slab([P(r * .28, k * 2) for k in range(10)], y - .04, .01, 'glowB' if False else 'stone', back=False)
def stringc(m, w, d, z, o=.02, h=.02): m.box(0, 0, z, w + o * 2, d + o * 2, h, 'stone')
def townhouse():
    m = Model('townhouse'); w, d = .74, .78; m.box(0, 0, 0, w + .06, d + .06, .05, 'stone'); m.box(0, 0, .05, w, d, .8, 'wall'); stringc(m, w, d, .36); stringc(m, w, d, .83)
    f = -d / 2; m.arch(0, f, .05, .17, .28, 'timber', frame='stone')
    for x in (-.24, .24): m.arch(x, f, .12, .1, .2, 'lit', frame='stone')
    for x in (-.24, 0, .24): m.arch(x, f, .46, .11, .3, 'lit', frame='stone')
    for a in (1, 3):
        for y in (-.2, .2): q = m.at(rz=a * TAU / 4); q.arch(y, -w / 2, .46, .1, .28, 'lit', frame='stone'); q.arch(y, -w / 2, .1, .09, .2, 'glass', frame='stone')
    m.at(rz=TAU / 4).gable(0, 0, .85, d, w, .72, over=.0, eave=.05, ribs=0, curve=0)
    for e in (-1, 1):  # 階梯式山牆
        for k in range(6): t = k / 6; W = w * (1 - t) + .05; m.box(0, e * d / 2, .85 + .72 * t, W, .06, .72 / 6 + .05, 'wall'); m.box(0, e * d / 2, .85 + .72 * (t + 1 / 6) + .05, W * 0 + .05, .075, .0 + .012, 'stone')
    pinnacle(m, 0, f, 1.6, .05, .26); m.arch(0, f - .03, .95, .1, .26, 'lit', frame='stone')
    for sg in (-1, 1): m.at(sg * .2, .05, 1.0).at(rz=0).box(0, 0, 0, .18, .16, .16, 'wall'); m.at(sg * .24, .05, 1.16).gable(0, 0, 0, .2, .16, .16, over=.02, eave=.02)
    m.box(.2, .25, 1.1, .09, .09, .42, 'stone'); return m
def corner():
    m = Model('corner'); w, d = .7, .66; m.box(0, .05, 0, w, d, .68, 'wall'); m.box(0, .05, 0, w + .05, d + .05, .05, 'stone'); m.at(0, .05).box(0, 0, .34, w + .04, d + .04, .02, 'stone')
    m.gable(0, .05, .68, w, d, .62, over=.03, eave=.06); f = -d / 2 + .05
    for x in (-.02, .2): m.arch(x, f, .42, .1, .22, 'lit', frame='stone'); m.arch(x, f, .07, .1, .22, 'lit', frame='stone')
    for x in (.0, .22): m.box(x, f + .1, .76, .13, .2, .16, 'wall'); m.at(x, f + .1, .92).at(rz=TAU / 4).gable(0, 0, 0, .22, .13, .18, over=.02, eave=.025); m.arch(x, f - .002, .78, .07, .16, 'lit')
    tx, ty = -.3, -.24; m.cyl(tx, ty, 0, .2, .98, 'wall', 8, smooth=False); m.cyl(tx, ty, .5, .22, .025, 'stone', 8, smooth=False); m.lathe(tx, ty, [(.2, .9), (.25, 1.0), (.25, 1.12)], 8, 'stone', False, math.pi / 8)
    for i in range(8):
        q = m.at(tx, ty, 0, rz=i * TAU / 8)
        if i in (0, 1, 7, 6, 2): q.arch(0, -.186, .6, .08, .26, 'lit', frame='stone', n=3); q.arch(0, -.186, .16, .07, .22, 'glass', n=3)
        q.box(0, -.235, 1.12, .07, .03, .05, 'stone')
    spire(m, tx, ty, 1.12, .22, .85); m.box(.24, .2, .9, .1, .1, .5, 'stone'); m.box(.24, .2, 1.4, .13, .13, .03, 'stone'); return m
def chapel():
    m = Model('chapel'); w, d = .46, .8; h = .62; m.box(0, .03, 0, w + .05, d + .05, .05, 'stone'); m.box(0, .03, 0, w, d, h, 'wall'); m.at(0, .03, h).at(rz=TAU / 4).gable(0, 0, 0, d, w, .52, over=.0, eave=.05); f = -d / 2 + .03
    m.slab([(-w / 2 - .02, 0), (w / 2 + .02, 0), (w / 2 + .02, h + .02), (0, h + .6), (-w / 2 - .02, h + .02)], f - .03, .06, 'wall'); m.beam((-w / 2 - .03, f, h + .02), (0, f, h + .61), .05, 'stone', .08); m.beam((w / 2 + .03, f, h + .02), (0, f, h + .61), .05, 'stone', .08)
    m.arch(0, f - .03, .0, .18, .34, 'timber', frame='stone', fw=.035); rose(m, 0, f - .03, .58, .11)
    for x in (-.17, .17): m.arch(x, f - .03, .1, .07, .24, 'lit', frame='stone', fw=.012)
    for a in (1, 3):
        q = m.at(0, .03).at(rz=a * TAU / 4)
        for i in range(4): u = -.3 + .2 * i; buttress(q, u, -w / 2, 0, .05, .13, .62); pinnacle(q, u, -w / 2 - .03, .62, .045, .2)
        for i in range(3): q.arch(-.2 + .2 * i, -w / 2, .16, .09, .36, 'lit', frame='stone', fw=.014)
    for x in (-w / 2 - .02, w / 2 + .02): pinnacle(m, x, f, h, .07, .36)
    m.box(0, .1, h + .44, .1, .1, .12, 'stone'); spire(m, 0, .1, h + .56, .06, .5, 6, crock=False); return m
def rowhouse():
    m = Model('rowhouse')
    for k, (x, w, h, rh) in enumerate(((-.3, .29, .72, .46), (0, .31, .9, .56), (.3, .29, .64, .44))):
        m.box(x, 0, 0, w, .72, h, 'wall' if k != 1 else 'wall2'); m.at(x, 0, h).at(rz=TAU / 4).gable(0, 0, 0, .72, w, rh, over=.02, eave=.015, wall='wall' if k != 1 else 'wall2'); m.box(x, 0, h - .03, w + .02, .75, .025, 'stone')
        for j in range(3):
            if .1 + j * .27 + .2 < h: [m.arch(x + e * .07, -.36, .1 + j * .27, .07, .18, 'lit' if j else 'glass', frame='stone', fw=.012, n=3) for e in (-1, 1)]
        m.arch(x, -.36, h + .06, .08, .2, 'lit', frame='stone', fw=.012); pinnacle(m, x, -.34, h + rh - .02, .035, .18)
        for z in (h * .5,): m.beam((x - w / 2 + .01, -.364, h), (x, -.364, h + rh), .018, 'timber'); m.beam((x + w / 2 - .01, -.364, h), (x, -.364, h + rh), .018, 'timber')
        m.box(x + .08, .2, h + .1, .07, .07, rh, 'stone')
    return m
def rotunda():
    m = Model('rotunda'); n = 8; m.cyl(0, 0, 0, .46, .05, 'stone', n, smooth=False); m.cyl(0, 0, .05, .4, .6, 'wall', n, smooth=False); m.cyl(0, 0, .65, .43, .03, 'stone', n, smooth=False)
    for i in range(n):
        q = m.at(rz=i * TAU / n); q.arch(0, -.37, .1, .17, .46, 'lit' if i else 'timber', frame='stone', fw=.02); k = m.at(rz=(i + .5) * TAU / n); buttress(k, 0, -.385, 0, .05, .1, .62); pinnacle(k, 0, -.42, .62, .05, .26)
    m.cyl(0, 0, .68, .42, .22, 'roof', n, .24, smooth=False); m.cyl(0, 0, .9, .22, .2, 'wall', n, smooth=False)
    for i in range(n): m.at(rz=i * TAU / n).arch(0, -.204, .92, .07, .16, 'lit', n=3)
    spire(m, 0, 0, 1.1, .22, .8, n); return m
def gate():
    m = Model('gate'); m.box(0, .05, 0, .5, .42, .74, 'wall'); m.arch(0, -.16, 0, .26, .5, 'glass', frame='stone', fw=.04); rose(m, 0, -.16, .62, .065, 8)
    for i in range(5): m.box(-.2 + .1 * i, -.14, .74, .055, .05, .07, 'stone'); m.box(-.2 + .1 * i, .24, .74, .055, .05, .07, 'stone')
    m.gable(0, .05, .74, .42, .3, .34, over=0, eave=.02)
    for x in (-.33, .33):
        m.cyl(x, .03, 0, .16, .95, 'wall', 10, .145); m.lathe(x, .03, [(.145, .88), (.19, .96), (.19, 1.06)], 10, 'stone', False)
        for i in range(10): a = i / 10 * TAU; m.at(x, .03, 0, rz=a).box(0, -.175, 1.06, .055, .035, .055, 'stone')
        for i in (0, 1, 9): m.at(x, .03, 0, rz=i * TAU / 10 * 1).arch(0, -.147, .5, .05, .2, 'lit', n=3); m.at(x, .03, 0, rz=i * TAU / 10).arch(0, -.155, .14, .04, .18, 'glass', n=3)
        spire(m, x, .03, 1.06, .17, .72, 10)
    return m
def cathedral():
    m = Model('cathedral', 'tower'); W = .36; L = 1.0; H = .98; m.box(0, .12, 0, 1.02, 1.06, .05, 'stone'); m.box(0, .12, .05, .74, L * .92, .42, 'wall')
    for sg in (-1, 1): m.mesh([(sg * .37, .12 - L * .46, .47), (sg * .37, .12 + L * .46, .47), (sg * W / 2, .12 + L * .46, .62), (sg * W / 2, .12 - L * .46, .62)], [(0, 1, 2, 3) if sg > 0 else (3, 2, 1, 0)], 'roof')
    m.box(0, .12, .05, W, L, H, 'wall'); m.at(0, .12, H + .05).at(rz=TAU / 4).gable(0, 0, 0, L, W, .42, over=0, eave=.04)
    for a in (1, 3):
        q = m.at(0, .12).at(rz=a * TAU / 4)
        for i in range(6):
            u = -.42 + .168 * i; q.box(u, -.46, 0, .05, .12, .62, 'stone'); pinnacle(q, u, -.48, .62, .055, .3); q.beam((u, -.44, .62), (u, -W / 2, .92), .03, 'stone', .045); q.beam((u, -.44, .5), (u, -W / 2, .76), .022, 'stone', .03)
            if i < 5: q.arch(u + .084, -W / 2, .66, .09, .32, 'lit', frame='stone', fw=.012, n=3); q.arch(u + .084, -.37, .12, .09, .28, 'lit', frame='stone', fw=.012, n=3); q.at(u + .084, -W / 2 - .01, 1.03).at(rz=0).slab([(-.06, 0), (.06, 0), (0, .12)], -.01, .03, 'stone')
    m.cyl(0, .62, .05, .18, .86, 'wall', 8, smooth=False); m.cyl(0, .62, .91, .2, .32, 'roof', 8, .01, smooth=False)
    f = -.42; m.box(0, f, 0, .3, .2, 1.12, 'wall'); m.arch(0, f - .1, .05, .18, .36, 'timber', frame='stone', fw=.045); rose(m, 0, f - .1, .72, .12, 12); m.slab([(-.16, 1.12), (.16, 1.12), (0, 1.42)], f - .1, .14, 'wall'); m.arch(0, f - .1, 1.14, .07, .17, 'lit')
    for i in range(6): m.arch(-.125 + .05 * i, f - .1, .47, .032, .09, 'glass', n=2)
    for x in (-.29, .29):
        t = .27; m.box(x, f, 0, t + .03, t + .03, .06, 'stone'); m.box(x, f, 0, t, t, 1.72, 'wall')
        for z in (.48, .92, 1.34, 1.7): m.box(x, f, z, t + .035, t + .035, .022, 'stone')
        for a in range(4):
            q = m.at(x, f).at(rz=a * TAU / 4); q.arch(0, -t / 2, .06 if a else .05, .12, .32, 'timber' if a == 0 else 'glass', frame='stone', fw=.022); q.arch(0, -t / 2, .55, .1, .3, 'lit', frame='stone', fw=.014)
            for e in (-1, 1): q.arch(e * .055, -t / 2, 1.0, .06, .28, 'lit', frame='stone', fw=.01, n=3); q.arch(e * .055, -t / 2, 1.4, .07, .27, 'glass', frame='stone', fw=.01, n=3)
            q.slab([(-.07, 1.72), (.07, 1.72), (0, 1.9)], -t / 2, .05, 'stone')
        for ex in (-1, 1):
            for ey in (-1, 1): m.box(x + ex * t / 2, f + ey * t / 2, 0, .05, .05, 1.74, 'stone'); pinnacle(m, x + ex * t / 2, f + ey * t / 2, 1.74, .055, .34)
        spire(m, x, f, 1.72, .15, .98)
    m.box(0, .2, 1.3, .1, .1, .16, 'stone'); spire(m, 0, .2, 1.46, .065, .66, 6, crock=False); return m
def clock():
    m = Model('clock', 'tower'); w = .52; m.box(0, 0, 0, .7, .7, .1, 'stone', top=.9); m.box(0, 0, .1, w, w, 1.7, 'wall')
    for z in (.5, .95, 1.4, 1.78): m.box(0, 0, z, w + .05, w + .05, .03, 'stone')
    for a in range(4):
        q = m.at(rz=a * TAU / 4)
        for z in (.17, .58, 1.03): [q.arch(x, -w / 2, z, .09, .3, 'lit' if z > .2 else 'glass', frame='stone', fw=.014) for x in (-.15, 0, .15)]
        P = lambda R, k: (math.cos(k * TAU / 20) * R, 1.6 + math.sin(k * TAU / 20) * R)
        q.slab([P(.17, k) for k in range(20)], -w / 2 - .03, .03, 'gold', back=False); q.slab([P(.145, k) for k in range(20)], -w / 2 - .036, .01, 'lit', back=False); q.beam((0, -w / 2 - .045, 1.6), (.03, -w / 2 - .045, 1.72), .014, 'timber'); q.beam((0, -w / 2 - .045, 1.6), (-.07, -w / 2 - .045, 1.63), .016, 'timber')
        q.slab([(-.16, 1.96), (.16, 1.96), (0, 2.22)], -w / 2 - .01, .1, 'wall'); q.arch(0, -w / 2 - .01, 1.98, .07, .15, 'lit', n=3); m.at(rz=(a + .5) * TAU / 4).box(0, -w * .707, .1, .09, .09, 1.72, 'stone')
    m.box(0, 0, 1.81, w, w, .15, 'wall')
    for ex in (-1, 1):
        for ey in (-1, 1): m.cyl(ex * w / 2, ey * w / 2, 1.8, .05, .22, 'wall', 6, smooth=False); spire(m, ex * w / 2, ey * w / 2, 2.02, .05, .36, 6, crock=False)
    m.box(0, 0, 1.96, w * .96, w * .96, .44, 'roof', top=.5); m.box(0, 0, 2.4, .22, .22, .16, 'lit'); [m.box(ex * .1, ey * .1, 2.4, .035, .035, .17, 'stone') for ex in (-1, 1) for ey in (-1, 1)]; spire(m, 0, 0, 2.56, .15, .7, 4); return m
def bastion():
    m = Model('bastion', 'tower'); m.cyl(0, 0, 0, .46, .14, 'stone', 12, .41); m.cyl(0, 0, .14, .4, 1.5, 'wall', 12, .36); m.lathe(0, 0, [(.36, 1.52), (.46, 1.68), (.46, 1.86)], 12, 'stone', False)
    for z in (.6, 1.1): m.cyl(0, 0, z, .405, .025, 'stone', 12)
    for i in range(12):
        q = m.at(rz=i * TAU / 12); q.box(0, -.44, 1.86, .1, .05, .09, 'stone'); q.box(0, -.4, 1.56, .04, .1, .12, 'stone', top=1)
        if i % 2 == 0: q.arch(0, -.378, .7, .09, .28, 'lit', frame='stone'); q.arch(0, -.37, 1.18, .08, .24, 'lit', frame='stone'); q.arch(0, -.39, .22, .07, .24, 'glass', frame='stone')
    m.cyl(0, 0, 1.86, .33, .2, 'wall', 12); spire(m, 0, 0, 2.06, .34, 1.05, 12); m.cyl(.36, .18, .9, .15, 1.3, 'wall', 8, smooth=False); m.lathe(.36, .18, [(.02, .62), (.15, .92)], 8, 'stone', False, math.pi / 8); spire(m, .36, .18, 2.2, .15, .62); [m.at(.36, .18, 0, rz=i * TAU / 8).arch(0, -.14, 1.7, .06, .24, 'lit', n=3) for i in (0, 1, 2, 7)]; return m
MODELS = [townhouse(), corner(), chapel(), rowhouse(), rotunda(), gate(), cathedral(), clock(), bastion()]
