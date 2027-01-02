from lib import *
def ac(m, x, y, z, k=1, rz=0): q = m.at(x, y, z, rz, k); q.box(0, 0, 0, .11, .08, .08, 'stone'); q.cyl(0, 0, .08, .03, .012, 'glass', 8)
def pipe(m, pts, w=.02, role='stone'): [m.beam(a, b, w, role) for a, b in zip(pts, pts[1:])]
def rail(m, w, d, z, h=.05):
    for a in range(4): q = m.at(rz=a * TAU / 4); L, D = (w, d) if a % 2 == 0 else (d, w); q.box(0, -D / 2, z, L, .018, h, 'stone')
def sign(m, x, y, z, w, h, role='glowA', bars=3, side=False):
    """霓虹招牌：外框 + 發光字塊"""
    m.box(x, y, z, w, .035, h, 'timber'); n = bars
    for i in range(n): c = z + h * (i + .5) / n; m.box(x, y - .02, c - h / n * .32, w * .66, .012, h / n * .64, role)
    m.box(x, y - .02, z + .006, w * .95, .008, .01, role); m.box(x, y - .02, z + h - .016, w * .95, .008, .01, role)
def ring(m, w, d, z, role='glowA', h=.018, o=.012): [q.box(0, -D / 2 - o / 2, z, L + o * 2, o, h, role) for a in range(4) for q, L, D in [(m.at(rz=a * TAU / 4), *((w, d) if a % 2 == 0 else (d, w)))]]
def mast(m, x, y, z, h, role='glowB'): m.cyl(x, y, z, .012, h, 'stone', 5, .005); [m.box(x, y, z + h * t, .09 * (1 - t) + .02, .01, .01, 'stone') for t in (.3, .5, .7)]; m.ball(x, y, z + h, .018, role, 6)
def dish(m, x, y, z, r=.09, rz=.5): q = m.at(x, y, z, rz); q.cyl(0, 0, 0, .012, .08, 'stone', 5); q.lathe(0, -.02, [(.01, .09), (r * .7, .11), (r, .16)], 10, 'white'); q.beam((0, -.02, .1), (0, -.02, .2), .01, 'stone')
def shopfront(m, w, y, z=0, h=.2, role='glowA'): m.box(0, y, z, w, .03, h, 'glass'); m.box(-w * .2, y - .018, z + .02, w * .42, .01, h * .7, 'lit'); m.box(w * .28, y - .018, z, w * .26, .012, h * .8, 'timber'); m.box(0, y - .06, z + h, w * 1.03, .15, .025, 'timber'); m.box(0, y - .137, z + h, w, .01, .03, role)
def ramen():
    m = Model('ramen'); w, d = .84, .76; m.box(0, 0, 0, w, d, .26, 'timber'); shopfront(m, w * .96, -d / 2 - .01); m.box(0, .03, .26, w * .96, d * .92, .62, 'facade', top_role='stone'); m.box(-.05, .05, .88, w * .7, d * .66, .36, 'facade', top_role='stone'); rail(m.at(0, .03), w * .96, d * .92, .88, .045)
    sign(m, .34, -d / 2 - .035, .36, .13, .5, 'glowB', 4); sign(m, -.16, -d / 2 + .0, .36, .42, .13, 'glowA', 1); ac(m, .3, .2, .88); ac(m, -.3, .28, .5 + .74); ac(m, .1, .0, 1.24); mast(m, -.25, .16, 1.24, .5); pipe(m, [(.43, .1, .1), (.43, .1, .8), (.36, .1, .92)], .025); m.ball(-.3, -d / 2 - .1, .16, .035, 'red', 8, 1.2); m.ball(-.2, -d / 2 - .1, .16, .035, 'red', 8, 1.2); [ac(m.at(rz=TAU / 4), y, -.44, z, .8) for y, z in ((.1, .4), (-.15, .62))]; return m
def pods():
    m = Model('pods'); m.box(0, .05, 0, .3, .34, 1.35, 'stone'); m.box(0, 0, 0, .86, .8, .1, 'timber'); rnd = random.Random(4); roles = ['wall', 'wall2', 'facade', 'wall']
    for k in range(5):
        for i, (x, y, w, d) in enumerate(((-.26, -.1, .36, .5), (.27, .02, .38, .52))):
            dx, dy = rnd.uniform(-.06, .06), rnd.uniform(-.1, .1); z = .12 + k * .25 + i * .1; m.box(x + dx, y + dy, z, w, d, .215, roles[(k + i) % 4]); m.box(x + dx, y + dy - d / 2 - .006, z + .05, w * .68, .012, .12, 'lit' if (k * 2 + i) % 3 else 'glowB'); m.box(x + dx, y + dy, z + .2, w + .012, d + .012, .018, 'timber')
            if rnd.random() < .5: m.box(x + dx + (w / 2 + .01) * (1 if i else -1), y + dy, z + .06, .02, d * .5, .1, 'lit')
    mast(m, .03, .1, 1.35, .55, 'glowA'); ac(m, 0, -.02, 1.35); dish(m, -.1, .14, 1.35); m.box(0, -.37, .1, .5, .02, .1, 'glowA'); return m
def block():
    m = Model('block'); w, d = .8, .74; m.box(0, 0, 0, w + .06, d + .06, .2, 'timber'); ring(m, w + .06, d + .06, .185, 'glowA'); m.box(0, 0, .2, w, d, .95, 'facade', top_role='stone')
    for k in range(4): m.box(0, -d / 2 - .05, .3 + k * .22, w * .5, .1, .02, 'stone'); m.box(0, -d / 2 - .1, .32 + k * .22, w * .5, .01, .045, 'timber')
    for x in (-w / 2, w / 2): [m.box(x, y, .2, .04, .04, .98, 'stone') for y in (-d / 2, d / 2)]
    rail(m, w, d, 1.15); m.box(.14, .1, 1.15, .3, .3, .22, 'facade', top_role='stone'); m.cyl(-.22, .16, 1.24, .12, .2, 'timber', 10); m.cyl(-.22, .16, 1.44, .125, .06, 'stone', 10, .02); [m.box(-.22 + a, .16 + b, 1.15, .02, .02, .1, 'stone') for a in (-.07, .07) for b in (-.07, .07)]; ac(m, .05, -.22, 1.15); ac(m, .2, -.22, 1.15); sign(m, 0, -.3, 1.17, .5, .2, 'glowB', 1); [m.box(x, -.28, 1.15, .015, .015, .05, 'stone') for x in (-.2, .2)]; mast(m, .22, .16, 1.37, .4); return m
def slant():
    m = Model('slant'); w, d = .8, .76; V = [(-w / 2, -d / 2, 0), (w / 2, -d / 2, 0), (w / 2, d / 2, 0), (-w / 2, d / 2, 0), (-w / 2, -d * .12, 1.05), (w / 2, -d * .12, 1.05), (w / 2, d / 2, 1.38), (-w / 2, d / 2, 1.38)]; m.mesh(V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], ['wall', 'facade', 'facade', 'facade', 'stone'])
    for k in range(6): t = (k + .5) / 6; y = -d / 2 + (d * .38) * t; m.box(0, y - .012, 1.05 * t - .05, w * .86, .05, .085, 'lit' if k % 2 else 'glass'); m.box(0, y - .03, 1.05 * t + .045, w * .92, .07, .014, 'timber')
    for x in (-w / 2 - .005, w / 2 + .005): m.beam((x, -d / 2, .0), (x, -d * .12, 1.05), .02, 'glowA'); m.beam((x, -d * .12, 1.05), (x, d / 2, 1.38), .02, 'glowA')
    m.box(0, -d / 2 - .02, 0, .22, .08, .2, 'timber'); m.box(0, -d / 2 - .062, .02, .16, .01, .15, 'glowB'); dish(m, .18, .16, 1.22, .1); ac(m, -.18, .18, 1.22); return m
def market():
    m = Model('market'); m.box(0, .1, 0, .94, .66, .34, 'wall', top_role='stone'); shopfront(m, .88, -.24, 0, .2, 'glowB'); m.box(-.2, .16, .34, .5, .5, .5, 'facade', top_role='stone'); m.box(.28, .2, .34, .3, .36, .26, 'wall2', top_role='stone')
    sign(m, -.2, -.1, .5, .38, .24, 'glowA', 2); m.cyl(.3, .18, .6, .1, .02, 'stone', 12); q = m.at(.3, .18, .72); [q.beam((math.cos(a) * .13, math.sin(a) * .13, .05 * math.sin(a * 2)), (math.cos(b) * .13, math.sin(b) * .13, .05 * math.sin(b * 2)), .018, 'glowB') for a, b in [(i / 12 * TAU, (i + 1) / 12 * TAU) for i in range(12)]]; q.ball(0, 0, 0, .05, 'glowA', 8)
    for i, c in enumerate(('red', 'wall2', 'red', 'wall2', 'red', 'wall2')): m.mesh([(-.44 + i * .147, -.25, .31), (-.293 + i * .147, -.25, .31), (-.293 + i * .147, -.45, .22), (-.44 + i * .147, -.45, .22)], [(0, 1, 2, 3), (3, 2, 1, 0)], c)
    [m.box(x, -.44, 0, .014, .014, .22, 'stone') for x in (-.43, .43)]; [m.box(-.35 + .15 * i, -.36, 0, .1, .1, .09, 'timber' if i % 2 else 'green') for i in range(5)]; ac(m, -.3, .2, .84); mast(m, -.05, .3, .84, .5); return m
def stack():
    m = Model('stack'); m.box(0, 0, 0, .9, .84, .3, 'facade', top_role='stone'); m.box(.06, .03, .3, .7, .68, .5, 'facade', top_role='stone'); m.box(-.08, -.04, .8, .74, .66, .1, 'timber'); ring(m.at(-.08, -.04), .74, .66, .84, 'glowA'); m.box(-.08, -.04, .9, .66, .58, .52, 'facade', top_role='stone'); m.box(.05, .08, 1.42, .36, .34, .3, 'facade', top_role='stone'); rail(m, .9, .84, .3); rail(m.at(-.08, -.04), .66, .58, 1.42, .04)
    for x in (-.3, -.18): m.ball(x, -.33, .36, .07, 'green', 7); m.ball(.3, -.32, .36, .08, 'green', 7)
    sign(m, .29, -.34, .86, .14, .6, 'glowB', 5); pipe(m, [(-.44, .2, .3), (-.44, .2, 1.1), (-.36, .2, 1.18)], .03); pipe(m, [(-.44, .28, .3), (-.44, .28, .9)], .022, 'timber'); dish(m, -.24, .1, 1.42); ac(m, -.25, -.16, 1.42); mast(m, .1, .1, 1.72, .5, 'glowA'); return m
def spirex():
    m = Model('spirex', 'tower'); z = 0; m.box(0, 0, 0, 1, 1, .22, 'timber'); ring(m, 1, 1, .2, 'glowA', .02)
    for k, (w, h) in enumerate(((.82, 1.5), (.66, 1.1), (.48, .75))):
        z0 = .22 if k == 0 else z; m.box(0, 0, z0, w, w, h, 'facade', top_role='stone')
        for a in range(4):
            q = m.at(rz=a * TAU / 4); [q.box(x * w, -w / 2 - .025, z0, .035, .05, h + .07, 'timber') for x in (-.5, -.17, .17, .5)]
            q.box(0, -w / 2 - .012, z0 + h * .1, .02, .02, h * .8, 'glowA' if a % 2 == 0 else 'glowB')
        z = z0 + h; ring(m, w + .05, w + .05, z - .03, 'glowB' if k % 2 else 'glowA', .028); rail(m, w, w, z, .05)
    m.box(0, 0, z, .3, .3, .2, 'timber'); m.box(0, 0, z + .2, .2, .2, .55, 'stone', top=.1); m.cyl(0, 0, z + .7, .014, .6, 'stone', 5); m.ball(0, 0, z + 1.3, .03, 'glowB', 8)
    sign(m, 0, -.47, .5, .5, .8, 'glowB', 4); m.box(.36, -.36, 1.74, .16, .16, .03, 'stone'); ac(m, -.34, .2, 1.72); ac(m, -.34, .05, 1.72); ac(m, .33, .1, 1.72); return m
def skybridge():
    m = Model('skybridge', 'tower'); m.box(0, 0, 0, 1.05, .9, .26, 'timber'); ring(m, 1.05, .9, .235, 'glowB', .02); shopfront(m, .9, -.455, 0, .18, 'glowA')
    for x, H in ((-.28, 3.0), (.28, 2.5)):
        m.box(x, 0, .26, .42, .6, H - .26, 'facade', top_role='stone')
        for e in (-1, 1): [m.box(x + e * .21, y, .26, .035, .035, H - .2, 'timber') for y in (-.3, .3)]
        m.box(x, -.31, .4, .025, .02, H - .6, 'glowA'); m.mesh([(x - .21, -.3, H), (x + .21, -.3, H), (x + .21, .3, H), (x - .21, .3, H), (x - .21, .3, H + .34), (x + .21, .3, H + .34)], [(0, 1, 5, 4), (1, 2, 5), (3, 0, 4), (2, 3, 4, 5)], ['glass', 'wall', 'wall', 'wall']); m.beam((x - .21, -.3, H), (x - .21, .3, H + .34), .02, 'glowB'); m.beam((x + .21, -.3, H), (x + .21, .3, H + .34), .02, 'glowB')
    for z in (1.1, 1.95): m.box(0, 0, z, .18, .36, .16, 'glass'); m.box(0, 0, z + .16, .2, .4, .02, 'timber'); m.box(0, 0, z - .02, .2, .4, .02, 'timber'); m.box(0, -.205, z + .0, .18, .01, .015, 'glowA')
    sign(m, -.28, -.33, 1.3, .3, .62, 'glowB', 3); sign(m, .52, -.1, .6, .06, .9, 'glowA', 6); mast(m, -.28, .24, 3.3, .6); mast(m, .28, .24, 2.8, .4, 'glowA'); return m
def helix():
    m = Model('helix', 'tower'); m.cyl(0, 0, 0, .52, .2, 'timber', 6, smooth=False); n = 15; h = .19; S = [.45 * (1 - .32 * math.sin(i / n * math.pi * .9) + .04) for i in range(n + 1)]
    for i in range(n):
        q = m.at(rz=i * .105); r = S[i]; q.cyl(0, 0, .2 + i * h, r, h * .74, 'facade', 6, smooth=False); q.cyl(0, 0, .2 + i * h + h * .74, r + .035, h * .26, 'timber' if i % 5 != 4 else 'glowA', 6, smooth=False)
    z = .2 + n * h; m.cyl(0, 0, z, .3, .12, 'stone', 6, smooth=False); m.lathe(0, 0, [(.1, z), (.05, z + .5), (.004, z + 1.0)], 6, 'stone', False)
    for zz, r in ((1.9, .62), (z + .32, .34)):
        c = 20
        for i in range(c): a, b = i / c * TAU, (i + 1) / c * TAU; m.beam((math.cos(a) * r, math.sin(a) * r, zz + .06 * math.cos(a)), (math.cos(b) * r, math.sin(b) * r, zz + .06 * math.cos(b)), .03, 'glowB')
    m.ball(0, 0, z + 1.0, .03, 'glowA', 7); return m
MODELS = [ramen(), pods(), block(), slant(), market(), stack(), spirex(), skybridge(), helix()]
