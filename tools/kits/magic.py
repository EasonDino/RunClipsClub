from lib import *
def hat(m, x, y, z, r, h, bend=(.15, 0), n=12, role='roof', brim=1.18, segs=7, trim=True):
    """彎彎的巫師帽屋頂"""
    P = [(r * brim, z - .03)] + [(r * (1 - i / segs) ** 1.25 * (1 + .05 * math.sin(i * 2.2)) + .004, z + h * i / segs) for i in range(segs + 1)]
    off = lambda i: (bend[0] * max(0, (i - 1) / segs) ** 2.2, bend[1] * max(0, (i - 1) / segs) ** 2.2)
    m.lathe(x, y, P, n, role, True, off=off); m.lathe(x, y, [(r * .7, z + .0), (r * brim, z - .031)], n, 'timber', False)
    if trim: m.lathe(x, y, [(r * brim + .006, z - .045), (r * brim + .012, z - .02), (r * brim - .01, z - .01)], n, 'gold')
    m.ball(x + bend[0], y + bend[1], z + h + .015, .028, 'gold', 7)
def rwin(m, y, z, w=.1, h=.16, x=0): m.arch(x, y, z, w, h, 'lit', pointed=False, frame='timber', fw=.018, n=3); m.box(x, y - .02, z, .01, .01, h * .95, 'timber'); m.box(x, y - .02, z + h * .45, w, .01, .01, 'timber')
def door(m, x, y, z=0, w=.15, h=.26): m.arch(x, y, z, w, h, 'timber', pointed=False, frame='stone', fw=.028, n=3); m.box(x + w * .28, y - .03, z + h * .4, .018, .018, .018, 'gold')
def mush(m, x, y, z, r, h, role='roof', spots=7, seed=1):
    rnd = random.Random(seed); m.lathe(x, y, [(r * .5, z), (r * .36, z + h * .35), (r * .32, z + h)], 10, 'paper'); c = z + h
    m.lathe(x, y, [(r * .3, c - .0), (r * .98, c - .02)], 14, 'wall2', False); m.lathe(x, y, [(r * math.cos(t) * (1 if t else 1), c - .02 + r * .82 * math.sin(t)) for t in [i / 6 * math.pi / 2 for i in range(7)]], 14, role)
    for i in range(spots): a = i / spots * TAU + rnd.random(); t = rnd.uniform(.25, 1.1); s = r * rnd.uniform(.1, .2); p = Vector((math.cos(a) * math.cos(t), math.sin(a) * math.cos(t), math.sin(t) * .82)) * r; m.ball(x + p.x * .97, y + p.y * .97, c - .02 + p.z * .97, s, 'white', 7, .7)
def crystal(m, x, y, z, r, h, role='glowA', tilt=(0, 0), turn=0):
    V = []; n = 6
    for k, (rr, t) in enumerate(((.7, 0), (1, .62))):
        for i in range(n): a = i / n * TAU + turn; V.append((x + math.cos(a) * r * rr + tilt[0] * t * h, y + math.sin(a) * r * rr + tilt[1] * t * h, z + h * t))
    V.append((x + tilt[0] * h, y + tilt[1] * h, z + h)); m.mesh(V, [(i, (i + 1) % n, (i + 1) % n + n, i + n) for i in range(n)] + [(i + n, (i + 1) % n + n, 12) for i in range(n)], role)
def rocks(m, x, y, r, n=6, seed=2):
    rnd = random.Random(seed)
    for i in range(n): a = i / n * TAU + rnd.random(); s = rnd.uniform(.05, .11); m.ball(x + math.cos(a) * r, y + math.sin(a) * r, .0, s, 'stone', 6, .9)
def garden(m, seed=1, n=5, r=.43):
    rnd = random.Random(seed)
    for i in range(n): a = rnd.uniform(.2, TAU - .2) - TAU / 4; m.ball(math.cos(a) * r, math.sin(a) * r, .03, rnd.uniform(.04, .08), 'green', 7, .9)
def cottage():
    m = Model('cottage'); m.cyl(0, 0, 0, .5, .035, 'green', 14); m.box(0, .02, .03, .62, .56, .1, 'stone', top=1.02); m.box(0, .02, .13, .6, .54, .36, 'wall', top=1.16)
    for sx in (-1, 1):
        for sy in (-1, 1): m.beam((sx * .3, .02 + sy * .27, .13), (sx * .35, .02 + sy * .315, .49), .04, 'timber')
    m.beam((-.33, -.27, .3), (.33, -.27, .3), .03, 'timber')
    # 兩側屋面高聳、屋脊下垂的歪屋頂
    V = []; N = 7
    for sg in (-1, 1):
        V = []
        for j in range(5):
            v = j / 4
            for i in range(N): u = -1 + 2 * i / (N - 1); rz = .98 + .12 * u * u + .05 * u; yy = (.42 * (1 - v)) * (1 + .1 * abs(u)); zz = .42 + (rz - .42) * (v ** 1.5 * .55 + v * .45) + .05 * abs(u) ** 2 * (1 - v); V.append((u * .46 + v * .05, .02 + sg * yy, zz))
        F = [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(4) for i in range(N - 1)]; m.mesh(V, F if sg < 0 else [tuple(reversed(f)) for f in F], 'roof', True); m.mesh([(a, b, c - .03) for a, b, c in V], [tuple(reversed(f)) for f in F] if sg < 0 else F, 'timber')
        for i in range(N - 1): m.beam(V[i], V[i + 1], .035, 'ridge')
        for e in (0, N - 1): [m.beam(V[j * N + e], V[(j + 1) * N + e], .04, 'ridge') for j in range(4)]
    for e in (-1, 1): m.mesh([(e * .35, -.3, .47), (e * .35, .34, .47), (e * .38, .02, 1.03)], [(0, 1, 2) if e > 0 else (2, 1, 0)], 'wall2')
    door(m, -.14, -.275, .03, .16, .3); rwin(m, -.29, .24, .15, .17, .14)
    for a in (1, 3): rwin(m.at(0, .02).at(rz=a * TAU / 4), -.325, .25, .14, .17); rwin(m.at(0, .02).at(rz=a * TAU / 4), -.375, .6, .11, .15)
    m.beam((.24, .16, .6), (.29, .16, 1.2), .1, 'stone'); m.box(.29, .16, 1.2, .14, .14, .04, 'stone'); garden(m, 3, 6); m.ball(-.3, -.36, .14, .04, 'lit', 7); m.box(-.3, -.36, 0, .02, .02, .12, 'timber'); return m
def mushroom():
    m = Model('mushroom'); m.cyl(0, 0, 0, .5, .03, 'green', 14); mush(m, 0, .04, .03, .5, .42, spots=10, seed=4); m.lathe(0, .04, [(.3, .03), (.24, .2), (.2, .46)], 12, 'wall')
    door(m, 0, -.235, .03, .15, .26); [rwin(m.at(0, .04).at(rz=a), -.215, .22, .09, .13) for a in (1.1, -1.1, 2.4, -2.4)]; mush(m, .36, -.24, .02, .16, .16, 'red', 5, 5); mush(m, -.38, -.2, .02, .11, .12, 'roof', 4, 6); m.beam((.16, .1, .82), (.2, .1, 1.02), .07, 'stone'); return m
def potion():
    m = Model('potion'); m.cyl(0, 0, 0, .46, .05, 'stone', 12); m.lathe(0, 0, [(.34, .05), (.28, .3), (.25, .62), (.3, .78)], 12, 'wall'); m.lathe(0, 0, [(.3, .78), (.37, .84), (.37, 1.02)], 12, 'wall2'); [m.at(rz=i * TAU / 12).beam((0, -.28, .68), (0, -.36, .84), .03, 'timber') for i in range(12)]
    for i in range(6): rwin(m.at(rz=i * TAU / 6), -.36, .87, .09, .13)
    door(m, 0, -.315, .05, .15, .27); rwin(m.at(rz=.9), -.265, .42); rwin(m.at(rz=-1.1), -.27, .36); hat(m, 0, 0, 1.03, .4, .95, (.24, -.05)); m.cyl(.36, .1, .0, .13, .5, 'wall', 9); hat(m, .36, .1, .5, .14, .42, (.07, 0), 9); rwin(m.at(.36, .1, 0, rz=.3), -.125, .26, .06, .1); rocks(m, 0, 0, .44, 7); return m
def burrow():
    m = Model('burrow'); m.ball(0, .06, .0, .5, 'green', 18, .86, True); m.lathe(0, 0, [(.5, 0), (.5, .03)], 18, 'green')
    m.cyl(0, -.3, 0, .0, .0, 'stone', 6); q = m.at(0, -.36); P = [(math.cos(t) * .24, .22 + math.sin(t) * .24) for t in [i / 16 * TAU for i in range(16)]]; P = [(x, max(z, .0)) for x, z in P]; q.slab(P, -.06, .3, 'stone'); q.slab([(x * .84, .22 + (z - .22) * .84) for x, z in P], -.075, .03, 'timber', back=False); q.slab([(x * .74, .22 + (z - .22) * .74) for x, z in P], -.085, .02, 'red', back=False); q.ball(0, -.095, .22, .025, 'gold', 7)
    for x in (-.36, .36): k = m.at(0, .06).at(rz=x * 2.6); rwin(k, -.47, .1, .15, .17); k.box(0, -.45, .08, .2, .12, .03, 'timber')
    m.cyl(.2, .2, .36, .06, .24, 'stone', 8, .05); m.cyl(.2, .2, .6, .075, .03, 'timber', 8); m.cyl(-.16, .16, .36, .05, .18, 'timber', 7); [m.ball(-.16 + dx, .16 + dy, .6 + dz, .15, 'green', 8) for dx, dy, dz in ((0, 0, .06), (.1, .03, 0), (-.1, -.02, .0))]; mush(m, -.36, -.3, 0, .1, .1, 'red', 4, 2); mush(m, .1, .1, .4, .07, .08, 'roof', 4, 3); return m
def grove():
    m = Model('grove'); m.cyl(0, 0, 0, .48, .04, 'green', 12); rocks(m, 0, 0, .34, 8, 5)
    for x, y, r, h, t, g in ((0, .05, .13, 1.05, (.05, 0), 'glowA'), (.2, -.05, .085, .68, (.28, -.05), 'glowA'), (-.18, -.02, .1, .78, (-.22, 0), 'glowB'), (.06, -.2, .065, .44, (.08, -.3), 'glowB'), (-.08, .24, .07, .55, (-.1, .25), 'glowA'), (.26, .18, .05, .4, (.35, .1), 'glowB'), (-.3, -.2, .045, .3, (-.3, -.3), 'glowA')): crystal(m, x, y, .02, r, h, g, t, x * 9)
    mush(m, .34, -.28, .03, .09, .1, 'roof', 4, 8); return m
def treehouse():
    m = Model('treehouse'); m.cyl(0, 0, 0, .48, .03, 'green', 14); m.lathe(0, 0, [(.24, .02), (.13, .18), (.1, .5), (.13, .8)], 9, 'timber'); [m.beam((math.cos(a) * .3, math.sin(a) * .3, .0), (math.cos(a) * .08, math.sin(a) * .08, .22), .07, 'timber') for a in (0.4, 1.7, 2.9, 4.1, 5.3)]
    m.cyl(0, -.06, .56, .3, .035, 'timber', 12); [m.at(0, -.06).at(rz=i * TAU / 12).box(0, -.285, .59, .016, .016, .1, 'timber') for i in range(12)]; m.lathe(0, -.06, [(.285, .68), (.3, .68), (.3, .7), (.285, .7)], 12, 'timber')
    m.cyl(0, -.06, .59, .19, .26, 'wall', 9); rwin(m.at(0, -.06).at(rz=.5), -.18, .67, .08, .12); rwin(m.at(0, -.06).at(rz=-1.6), -.18, .67, .08, .12); door(m, -.03, -.235, .59, .09, .18); hat(m, 0, -.06, .85, .24, .46, (-.1, 0), 10)
    for x, y, z, r in ((.26, .2, .98, .26), (-.28, .2, .92, .25), (0, .32, 1.16, .28), (.36, -.02, .82, .16), (-.38, -.02, .76, .15)): m.ball(x, y, z, r, 'green', 10, .85)
    for i in range(7): m.beam((.2, -.34 + .01 * i, .05 + i * .075), (.32, -.34 + .01 * i, .05 + i * .075), .014, 'timber')
    m.beam((.2, -.35, 0), (.2, -.28, .58), .018, 'timber'); m.beam((.32, -.35, 0), (.32, -.28, .58), .018, 'timber'); m.ball(-.26, -.2, .5, .035, 'lit', 7); m.ball(.22, .0, .52, .03, 'lit', 7); return m
def wizard():
    m = Model('wizard', 'tower'); rocks(m, 0, 0, .44, 10, 9); m.lathe(0, 0, [(.48, 0), (.4, .14)], 12, 'stone', False); N = 12
    m.lathe(0, 0, [(.36 - .12 * math.sin(min(1, i / 9) * math.pi / 2) + (.0), .14 + i * .165) for i in range(11)], 10, 'wall', False, twist=.16)
    for i in range(34): a = i * .36; z = .16 + i * .045; r = .36 - .12 * math.sin(min(1, (z - .14) / 1.5) * math.pi / 2) + .045; m.at(rz=a).box(0, -r, z, .09, .1, .025, 'stone')  # 外旋階梯
    m.lathe(0, 0, [(.24, 1.72), (.4, 1.92), (.42, 1.96), (.42, 2.0)], 12, 'timber', False); [m.at(rz=i * TAU / 12).beam((0, -.25, 1.72), (0, -.4, 1.95), .03, 'gold') for i in range(12)]
    m.cyl(0, 0, 2.0, .32, .36, 'wall2', 12); [rwin(m.at(rz=i * TAU / 6), -.31, 2.06, .12, .22) for i in range(6)]; [m.at(rz=i * TAU / 14).box(0, -.405, 2.0, .016, .016, .1, 'gold') for i in range(14)]
    for i, (z, a) in enumerate(((.5, .2), (.95, -.5), (1.3, .7), (.7, 2.4), (1.15, 3.6))): r = .36 - .12 * math.sin(min(1, (z - .14) / 1.5) * math.pi / 2); rwin(m.at(rz=a), -r, z, .09, .17)
    door(m.at(rz=-.9), 0, -.37, .14, .16, .3); hat(m, 0, 0, 2.38, .38, 1.15, (.3, -.06), 14); m.cyl(-.38, .12, 1.18, .13, .5, 'wall', 9); m.lathe(-.38, .12, [(.01, .92), (.13, 1.2)], 9, 'stone'); hat(m, -.38, .12, 1.68, .15, .55, (-.1, 0), 10); rwin(m.at(-.38, .12).at(rz=-.4), -.125, 1.36, .07, .12)
    for i in range(6): a = i / 6 * TAU; crystal(m, math.cos(a) * .6, math.sin(a) * .6, 1.45 + .07 * math.sin(i * 2), .035, .22, 'glowA' if i % 2 else 'glowB')
    return m
def island():
    m = Model('island', 'tower'); rnd = random.Random(5); m.lathe(0, 0, [(.42, 0), (.3, .06), (.0, .1)], 10, 'stone', False); [crystal(m, math.cos(a) * .22, math.sin(a) * .22, .03, .06, .42, 'glowA', (math.cos(a) * .3, math.sin(a) * .3)) for a in (.3, 1.9, 3.4, 4.9)]
    # 倒錐形浮岩
    prof = [(.0, .62), (.1, .72), (.16, .86), (.3, 1.02), (.42, 1.2), (.5, 1.36), (.52, 1.42)]; m.lathe(0, 0, prof, 11, 'stone', False, twist=.25); m.lathe(0, 0, [(.52, 1.42), (.5, 1.47), (.0, 1.48)], 14, 'green'); [crystal(m, x, y, z, .04, -.22, 'glowB') for x, y, z in ()]
    for x, y, r, h, hh, b in ((0, .08, .17, .72, .62, .12), (-.24, -.04, .11, .42, .42, -.08), (.25, -.02, .12, .5, .46, .1), (.06, -.26, .09, .24, .32, .04)):
        m.cyl(x, y, 1.46, r, h, 'wall', 10, r * .92); m.lathe(x, y, [(r * .9, 1.46 + h * .86), (r * 1.15, 1.46 + h)], 10, 'wall2'); hat(m, x, y, 1.46 + h, r * 1.12, hh, (b, 0), 10); [rwin(m.at(x, y).at(rz=a), -r * .96, 1.46 + h * .5, .06, .1) for a in (.2, -1, 1.3)]
    m.box(-.12, .0, 1.46, .24, .12, .26, 'wall'); m.box(.13, .02, 1.46, .24, .12, .3, 'wall'); [m.ball(math.cos(a) * .42, math.sin(a) * .42, 1.5, .07, 'green', 7) for a in (.6, 1.6, 2.6, 3.7, 5.6)]; m.slab([(-.05, .95), (.05, .95), (.045, 1.47), (-.045, 1.47)], -.5, .02, 'glowB'); return m
def twins():
    m = Model('twins', 'tower'); m.cyl(0, 0, 0, .5, .06, 'stone', 12)
    for x, H, r, b in ((-.25, 1.75, .19, -.16), (.26, 1.25, .17, .14)):
        m.lathe(x, 0, [(r * 1.25, .06), (r, .3), (r * .86, H * .7), (r * 1.0, H * .84), (r * 1.3, H * .9), (r * 1.3, H)], 11, 'wall'); m.lathe(x, 0, [(r * 1.34, H * .89), (r * 1.38, H * .92), (r * 1.34, H * .94)], 11, 'gold'); hat(m, x, 0, H, r * 1.38, .85, (b, -.04), 12)
        for i, (z, a) in enumerate(((.42, .1), (.7, -1.2), (.72, 1.2), (.95, .15))):
            if z < H * .7: rwin(m.at(x, 0).at(rz=a), -r * .94, z, .09, .16)
        for i in range(5): rwin(m.at(x, 0).at(rz=i * TAU / 5 + .1), -r * 1.28, H * .925, .065, .09)
    pts = [(-.12 + .05 * i, 0, .98 + .07 * math.sin(i / 5 * math.pi)) for i in range(6)]
    for a, b in zip(pts, pts[1:]): m.beam(a, b, .15, 'timber', .03); m.beam((a[0], -.075, a[2] + .07), (b[0], -.075, b[2] + .07), .015, 'gold'); m.beam((a[0], .075, a[2] + .07), (b[0], .075, b[2] + .07), .015, 'gold'); m.box(a[0], -.075, a[2], .013, .013, .07, 'gold')
    m.box(0, 0, .06, .3, .3, .34, 'wall2'); m.at(0, 0, .4).at(rz=TAU / 4).gable(0, 0, 0, .3, .3, .26, over=.03, eave=.03); door(m, 0, -.155, .06, .14, .24); rocks(m, 0, 0, .48, 9, 4); garden(m, 8, 5, .46); return m
MODELS = [cottage(), mushroom(), potion(), burrow(), grove(), treehouse(), wizard(), island(), twins()]
