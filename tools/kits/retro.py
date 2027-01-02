"""點陣像素組：以體素繪製，再合併相鄰同色面"""
from lib import *
import numpy as np
C = {'.': None, 'w': 'wall', 'v': 'wall2', 'r': 'roof', 'd': 'ridge', 't': 'timber', 'g': 'glass', 'l': 'lit', 's': 'stone', 'R': 'red', 'y': 'gold', 'G': 'green', 'W': 'white', 'p': 'paper', 'A': 'glowA', 'B': 'glowB'}
K = list(C); U = 1 / 16
class Vox:
    def __init__(s, n=18, h=70): s.a = np.zeros((n, n, h), np.uint8); s.n = n
    def box(s, x, y, z, w, d, h, c): s.a[max(0, x):x + w, max(0, y):y + d, z:z + h] = K.index(c); return s
    def front(s, x, z, rows, y): # 由上到下的字元畫，貼在 y 層
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c != '.': s.a[x + i, y, z + len(rows) - 1 - j] = K.index(c)
    def side(s, x, y, z, rows):
        for j, row in enumerate(rows):
            for i, c in enumerate(row):
                if c != '.': s.a[x, y + i, z + len(rows) - 1 - j] = K.index(c)
    def wins(s, x0, x1, y, z0, z1, step=(4, 5), w=2, h=3, seed=1, sides=None):
        rnd = random.Random(seed)
        for z in range(z0, z1 - h + 1, step[1]):
            for x in range(x0, x1 - w + 1, step[0]): s.a[x:x + w, y, z:z + h] = K.index('l' if rnd.random() < .45 else 'g')
    def winsx(s, y0, y1, x, z0, z1, step=(4, 5), w=2, h=3, seed=2):
        rnd = random.Random(seed)
        for z in range(z0, z1 - h + 1, step[1]):
            for y in range(y0, y1 - w + 1, step[0]): s.a[x, y:y + w, z:z + h] = K.index('l' if rnd.random() < .45 else 'g')
    def roof(s, x, y, z, w, d, c='r', along='x', step=1, edge='d'):
        k = 0
        while (d if along == 'x' else w) - 2 * k > 0:
            if along == 'x': s.box(x, y + k, z + k * step, w, d - 2 * k, step, c); s.box(x, y + k, z + k * step, 1, d - 2 * k, step, edge); s.box(x + w - 1, y + k, z + k * step, 1, d - 2 * k, step, edge)
            else: s.box(x + k, y, z + k * step, w - 2 * k, d, step, c); s.box(x + k, y, z + k * step, w - 2 * k, 1, step, edge); s.box(x + k, y + d - 1, z + k * step, w - 2 * k, 1, step, edge)
            k += 1
        return z + k * step
    def pyr(s, x, y, z, n, c='r', step=1):
        k = 0
        while n - 2 * k > 0: s.box(x + k, y + k, z + k * step, n - 2 * k, n - 2 * k, step, c); k += 1
        return z + k * step
    def model(s, name, kind='house'):
        m = Model(name, kind); a = s.a; N = s.n
        for ax in range(3):
            for sg in (1, -1):
                b = np.zeros_like(a); sl = [slice(None)] * 3; sh = [slice(None)] * 3
                if sg > 0: sl[ax] = slice(None, -1); sh[ax] = slice(1, None)
                else: sl[ax] = slice(1, None); sh[ax] = slice(None, -1)
                b[tuple(sl)] = a[tuple(sh)]; f = np.where(b == 0, a, 0)
                if ax == 2 and sg < 0: f[:, :, 0] = 0
                u, v = [(1, 2), (0, 2), (0, 1)][ax]
                for k in range(a.shape[ax]):
                    g = np.take(f, k, axis=ax).copy(); H, W = g.shape
                    for i in range(H):
                        j = 0
                        while j < W:
                            c = g[i, j]
                            if not c: j += 1; continue
                            e = j
                            while e < W and g[i, e] == c: e += 1
                            q = i + 1
                            while q < H and (g[q, j:e] == c).all(): q += 1
                            g[i:q, j:e] = 0; P = []
                            for p, r in ((i, j), (q, j), (q, e), (i, e)): t = [0, 0, 0]; t[ax] = k + (1 if sg > 0 else 0); t[u] = p; t[v] = r; P.append(((t[0] - N / 2) * U, (t[1] - N / 2) * U, t[2] * U))
                            flip = (sg > 0) == (ax == 1); m.mesh(P, [(3, 2, 1, 0) if flip else (0, 1, 2, 3)], C[K[c]]); j = e
        return m
def home():
    s = Vox(); s.box(1, 1, 0, 16, 16, 1, 'G').box(3, 4, 1, 12, 11, 8, 'w').box(3, 4, 1, 12, 11, 1, 's'); s.front(7, 1, ['tttt', 'tRRt', 'tRRt', 'tRyt', 'tRRt'], 3); s.front(4, 4, ['WWW', 'lWl', 'lWl', 'WWW'][:4], 3); s.front(11, 4, ['WWW', 'lWl', 'lWl', 'WWW'], 3); s.winsx(6, 14, 15 - 1, 4, 8, (4, 5)); s.winsx(6, 14, 3, 4, 8, (4, 5)); s.roof(2, 3, 9, 14, 13, 'r', 'x'); s.box(12, 11, 12, 2, 2, 6, 's'); s.box(12, 11, 18, 2, 2, 1, 't'); s.box(2, 1, 1, 2, 2, 2, 'G'); s.box(14, 1, 1, 2, 2, 2, 'G'); s.box(8, 0, 0, 2, 4, 1, 's'); s.box(5, 2, 1, 1, 1, 1, 'R'); s.box(12, 2, 1, 1, 1, 1, 'y'); return s.model('home')
def shop():
    s = Vox(); s.box(1, 2, 0, 16, 15, 1, 's').box(2, 4, 1, 14, 12, 11, 'w'); s.front(3, 2, ['tttttttttttt', 'tllltllltllt', 'tllltllltggt', 'tllltllltggt', 'tttttttttggt'][:5], 3)
    for i in range(14): c = 'R' if (i // 2) % 2 == 0 else 'W'; s.box(2 + i, 2, 7, 1, 2, 1, c); s.box(2 + i, 1, 6, 1, 1, 1, c)
    s.box(2, 3, 9, 14, 1, 3, 'd'); s.front(4, 10, ['yy.yyy.yyy'], 2) ; s.box(1, 3, 12, 16, 14, 1, 'r'); s.box(2, 4, 13, 14, 12, 1, 'd'); s.box(3, 5, 13, 12, 10, 1, 's'); s.box(4, 10, 14, 4, 3, 3, 'v'); s.box(11, 9, 14, 3, 3, 2, 'W'); s.winsx(6, 15, 15, 5, 11, (4, 6)); s.winsx(6, 15, 2, 5, 11, (4, 6)); s.box(8, 7, 14, 1, 1, 5, 's'); s.box(6, 6, 18, 5, 3, 3, 'R'); s.box(7, 5, 19, 3, 1, 1, 'y'); return s.model('shop')
def flats():
    s = Vox(h=80); H = 25; s.box(1, 2, 0, 16, 15, 1, 's').box(3, 4, 1, 12, 11, H, 'w'); s.wins(4, 14, 4, 8, H, (4, 6), 2, 3, 3); s.winsx(5, 14, 14, 8, H, (4, 6), 2, 3, 5); s.winsx(5, 14, 3, 8, H, (4, 6), 2, 3, 6)
    for z in (7, 13, 19): s.box(3, 3, z, 12, 1, 1, 'v'); s.box(2, 4, z, 1, 11, 1, 'v'); s.box(15, 4, z, 1, 11, 1, 'v')
    s.front(7, 1, ['tttt', 'tllt', 'tllt', 'tllt', 'tllt'], 3); s.box(6, 2, 6, 6, 2, 1, 'R'); s.box(2, 3, H + 1, 14, 13, 2, 'r'); s.box(3, 4, H + 2, 12, 11, 1, 's'); s.box(4, 9, H + 2, 4, 4, 1, 't'); s.box(4, 9, H + 3, 4, 4, 4, 'v'); s.box(5, 10, H + 7, 2, 2, 1, 'd'); s.box(10, 6, H + 2, 3, 3, 2, 'W'); s.box(12, 12, H + 2, 1, 1, 6, 't'); s.box(11, 12, H + 6, 3, 1, 1, 't'); return s.model('flats')
def arcade():
    s = Vox(h=60); s.box(1, 2, 0, 16, 15, 1, 's').box(2, 4, 1, 14, 12, 15, 'v'); s.box(2, 3, 1, 14, 1, 6, 't'); s.front(3, 1, ['AAAA.BBBB.AA', 'AggA.BllB.gg', 'AggA.BllB.gg', 'AAAA.BBBB.gg'], 2); s.box(1, 2, 7, 16, 2, 1, 'y')
    s.box(4, 3, 9, 10, 1, 6, 't'); s.front(5, 9, ['...yy...', '...yy...', 'yyyyyyyy', '.yyyyyy.', '.yyyyyy.', '.yy..yy.'], 2); s.box(1, 3, 16, 16, 14, 1, 'r'); s.box(2, 4, 17, 14, 12, 1, 's'); s.box(3, 9, 17, 5, 5, 4, 'w'); s.box(10, 10, 17, 3, 3, 2, 'W'); s.winsx(6, 15, 15, 4, 15, (4, 5)); s.winsx(6, 15, 2, 4, 15, (4, 5)); return s.model('arcade')
def castle():
    s = Vox(h=60); s.box(1, 1, 0, 16, 16, 1, 'G').box(3, 4, 1, 12, 11, 10, 'w'); s.front(7, 1, ['.tt.', 'tttt', 'tttt', 'tttt', 'tttt'], 3); [s.box(x, 4, 11, 2, 1, 2, 'w') for x in (5, 9, 12)]; [s.box(x, 14, 11, 2, 1, 2, 'w') for x in (5, 9, 12)]; s.wins(5, 14, 4, 7, 10, (6, 5), 2, 2, 1)
    for x, y, h in ((1, 2, 14), (12, 2, 14), (1, 11, 16), (12, 11, 16)): s.box(x, y, 1, 5, 5, h, 'v'); s.box(x + 2, y, h - 5, 1, 1, 3, 'l'); s.pyr(x - 0, y, h + 1, 5, 'r', 2); s.box(x + 2, y + 2, h + 7, 1, 1, 3, 't'); s.box(x + 3, y + 2, h + 8, 2, 1, 2, 'R')
    s.box(6, 7, 11, 6, 6, 9, 'w'); s.wins(8, 11, 7, 14, 18, (4, 5), 2, 3, 7); s.pyr(5, 6, 20, 8, 'r', 2); s.box(8, 9, 28, 2, 2, 2, 'y'); return s.model('castle')
def temple():
    s = Vox(h=50); s.box(1, 2, 0, 16, 15, 1, 's').box(2, 3, 1, 14, 13, 1, 's').box(4, 6, 2, 10, 8, 6, 'w'); [s.box(x, 4, 2, 1, 1, 6, 'R') for x in (4, 7, 10, 13)]; s.front(8, 2, ['tt', 'tt', 'tt', 'tt'], 5); s.front(5, 3, ['ll', 'll', 'll'], 6); s.front(11, 3, ['ll', 'll', 'll'], 6); s.box(1, 3, 8, 16, 13, 1, 'r'); s.box(0, 2, 9, 2, 2, 1, 'd'); s.box(16, 2, 9, 2, 2, 1, 'd'); s.box(2, 4, 9, 14, 11, 1, 'r'); s.box(3, 5, 10, 12, 9, 1, 'r'); s.box(5, 7, 11, 8, 5, 3, 'w'); s.front(7, 11, ['yyyy'], 6); s.roof(3, 5, 14, 12, 9, 'r', 'x'); s.box(3, 9, 19, 12, 1, 1, 'd'); s.box(7, 0, 0, 4, 3, 1, 's'); return s.model('temple')
def scraper():
    s = Vox(h=90); s.box(0, 0, 0, 18, 18, 2, 's'); z = 2
    for k, (o, h) in enumerate(((1, 24), (3, 18), (5, 13), (7, 6))):
        n = 18 - 2 * o; s.box(o, o, z, n, n, h, 'w'); s.wins(o + 1, o + n - 1, o, z + 2, z + h - 1, (3, 5), 2, 3, k + 1); s.wins(o + 1, o + n - 1, o + n - 1, z + 2, z + h - 1, (3, 5), 2, 3, k + 9); s.winsx(o + 1, o + n - 1, o, z + 2, z + h - 1, (3, 5), 2, 3, k + 4); s.winsx(o + 1, o + n - 1, o + n - 1, z + 2, z + h - 1, (3, 5), 2, 3, k + 6); z += h; s.box(o, o, z - 1, n, n, 1, 'r'); [s.box(x, y, z, 1, 1, 1, 'r') for x in (o, o + n - 1) for y in (o, o + n - 1)]
    s.pyr(7, 7, z, 4, 'd', 2); s.box(8, 8, z + 3, 2, 2, 8, 'y'); s.front(7, 2, ['tttt', 'tllt', 'tllt', 'tllt'], 1); return s.model('scraper', 'tower')
def clockt():
    s = Vox(h=90); s.box(2, 2, 0, 14, 14, 3, 's').box(4, 4, 3, 10, 10, 34, 'w'); [s.box(x, y, 3, 1, 1, 40, 'v') for x in (3, 14) for y in (3, 14)]; s.wins(5, 13, 4, 7, 26, (3, 6), 2, 4, 4); s.winsx(5, 13, 13, 7, 26, (3, 6), 2, 4, 8); s.winsx(5, 13, 4, 7, 26, (3, 6), 2, 4, 3); s.box(3, 3, 26, 12, 12, 1, 'r'); s.box(3, 3, 27, 12, 12, 11, 'v')
    face = ['..tttt..', '.tWWWWt.', 'tWWtWWWt', 'tWWtWWWt', 'tWWttttt'.replace('ttttt', 'tttWt'), 'tWWWWWWt', '.tWWWWt.', '..tttt..']; s.front(5, 28, face, 2); s.side(15, 5, 28, face); s.side(2, 5, 28, face); s.box(2, 2, 38, 14, 14, 1, 'd'); z = s.pyr(2, 2, 39, 14, 'r', 2); s.box(8, 8, z, 2, 2, 5, 'y'); s.front(8, 3, ['tt', 'tt', 'tt', 'tt'], 3); return s.model('clockt', 'tower')
def ptower():
    s = Vox(h=90); s.box(1, 1, 0, 16, 16, 1, 's')
    for z in range(1, 58): o = int(1 + 6.2 * (z / 58) ** .55); n = 18 - 2 * o; c = 'R' if (z // 9) % 2 == 0 else 'W'; w = 2 if z < 30 else 1; [s.box(x, y, z, w, w, 1, c) for x in (o, o + n - w) for y in (o, o + n - w)]; (z % 5 == 0) and [s.box(o, y, z, n, 1, 1, c) for y in (o, o + n - 1)] and [s.box(x, o, z, 1, n, 1, c) for x in (o, o + n - 1)]
    s.box(3, 3, 22, 12, 12, 1, 's'); s.box(4, 4, 23, 10, 10, 3, 'l'); s.box(3, 3, 26, 12, 12, 1, 'R'); s.box(5, 5, 44, 8, 8, 3, 'l'); s.box(5, 5, 47, 8, 8, 1, 'R'); s.box(8, 8, 58, 2, 2, 8, 'W'); s.box(8, 8, 66, 1, 1, 7, 'R'); s.box(5, 5, 1, 8, 8, 5, 'v'); s.front(7, 1, ['tttt', 'tllt', 'tllt'], 5); return s.model('ptower', 'tower')
MODELS = [home(), shop(), flats(), arcade(), castle(), temple(), scraper(), clockt(), ptower()]
