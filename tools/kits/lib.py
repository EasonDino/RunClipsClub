"""建築組的 Blender 建模工具：基本形、屋頂、陰影烘焙與輸出。座標：z 朝上，正面朝 -y，基地約 1×1。"""
import os, bpy, bmesh, math, struct, base64, json, random, gzip
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree

ROLES = ['wall', 'wall2', 'roof', 'timber', 'glass', 'lit', 'glowA', 'glowB', 'stone', 'red', 'gold', 'green', 'facade', 'ridge', 'white', 'paper']
R = {n: i for i, n in enumerate(ROLES)}
TAU = math.tau

class Model:
    def __init__(s, name, kind='house'):
        s.name, s.kind, s.bm, s.m, s.part = name, kind, bmesh.new(), Matrix(), 0
        s.role = s.bm.faces.layers.int.new('role'); s.pid = s.bm.faces.layers.int.new('part'); s.sm = s.bm.faces.layers.int.new('smooth')
    def at(s, x=0, y=0, z=0, rz=0, k=1):
        c = Model.__new__(Model); c.__dict__ = s.__dict__.copy(); c.root = getattr(s, 'root', s); c.m = s.m @ Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(k, 4); return c
    def mesh(s, V, F, role, smooth=False):
        r = getattr(s, 'root', s); r.part = (r.part + 1) % 251; flip = s.m.to_3x3().determinant() < 0
        vs = [s.bm.verts.new(s.m @ Vector(v)) for v in V]
        for i, f in enumerate(F):
            f = list(dict.fromkeys(f))
            if len(f) < 3: continue
            try: q = s.bm.faces.new([vs[k] for k in (reversed(f) if flip else f)])
            except ValueError: continue
            q[s.role] = R[role[i] if isinstance(role, list) else role]; q[s.pid] = r.part; q[s.sm] = int(smooth)
    # ---- 基本形 ----
    def box(s, x, y, z, w, d, h, role='wall', top=1, top_role=None, tx=None, ty=None):
        a, b = w / 2, d / 2; p, q = a * (tx if tx is not None else top), b * (ty if ty is not None else top)
        V = [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z), (x - p, y - q, z + h), (x + p, y - q, z + h), (x + p, y + q, z + h), (x - p, y + q, z + h)]
        F = [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]
        if z > .02: F.append((3, 2, 1, 0))
        s.mesh(V, F, [role] * 4 + [top_role or role] + [role]); return s
    def lathe(s, x, y, prof, n, role, smooth=True, turn=0, twist=0, off=None):
        """prof = [(半徑, 高)]；off(i) 可讓中心偏移，做彎曲尖頂"""
        V, F = [], []
        for i, (r, z) in enumerate(prof):
            ox, oy = off(i) if off else (0, 0)
            for k in range(n): a = k / n * TAU + turn + twist * i; V.append((x + ox + math.cos(a) * r, y + oy + math.sin(a) * r, z))
        for i in range(len(prof) - 1):
            for k in range(n): a, b = i * n + k, i * n + (k + 1) % n; F.append((a, b, b + n, a + n))
        if prof[-1][0] > .004: F.append(tuple((len(prof) - 1) * n + k for k in range(n)))
        if prof[0][0] > .004 and prof[0][1] > .02: F.append(tuple(reversed(range(n))))
        s.mesh(V, F, role, smooth); return s
    def cyl(s, x, y, z, r, h, role, n=10, r2=None, smooth=True): return s.lathe(x, y, [(r, z), (r if r2 is None else r2, z + h)], n, role, smooth, math.pi / n)
    def ball(s, x, y, z, r, role, n=10, k=1, half=False):
        m = max(4, n // 2); a0 = 0 if half else -math.pi / 2
        return s.lathe(x, y, [(max(.0, math.cos(a0 + (math.pi / 2 - a0) * i / m)) * r, z + math.sin(a0 + (math.pi / 2 - a0) * i / m) * r * k) for i in range(m + 1)], n, role)
    def beam(s, a, b, w, role, h=None, n=4):
        a, b = Vector(a), Vector(b); f = (b - a).normalized(); up = Vector((0, 0, 1)) if abs(f.z) < .95 else Vector((0, 1, 0)); r = f.cross(up).normalized(); u = r.cross(f); h = h or w
        V = [p + r * w / 2 * i + u * h / 2 * j for p in (a, b) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        s.mesh(V, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (3, 2, 1, 0)], role); return s
    def slab(s, pts, y, t, role, back=True):
        """xz 平面上的多邊形（逆時針，從正面看），往 +y 擠出 t"""
        n = len(pts); V = [(p[0], y, p[1]) for p in pts] + [(p[0], y + t, p[1]) for p in pts]
        F = [tuple(range(n))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
        if back: F.append(tuple(range(2 * n - 1, n - 1, -1)))
        s.mesh(V, F, role); return s
    def arch(s, x, y, z, w, h, role, t=.012, pointed=True, frame=None, fw=.02, n=4):
        """尖拱或圓拱窗，貼在 y 平面、面向 -y"""
        def pts(w, h, x, z):
            a = w / 2; H = h - (w * .85 if pointed else a); P = [(x - a, z), (x + a, z), (x + a, z + H)]
            if pointed: P += [(x + a * (1 - (i / n) ** 1.7), z + H + (h - H) * math.sin(i / n * math.pi / 2) ** .95) for i in range(1, n)] + [(x, z + h)] + [(x - a * (1 - (i / n) ** 1.7), z + H + (h - H) * math.sin(i / n * math.pi / 2) ** .95) for i in range(n - 1, 0, -1)]
            else: P += [(x + a * math.cos(i / (2 * n) * math.pi), z + H + a * math.sin(i / (2 * n) * math.pi)) for i in range(1, 2 * n)]
            return P + [(x - a, z + H)]
        if frame: s.slab(pts(w + fw * 2, h + fw * 1.6, x, z - fw * .6), y - t * .6, t, frame, back=False)
        s.slab(pts(w, h, x, z), y - t, t, role, back=False); return s
    def sides(s, fn, n=4):
        for i in range(n): fn(s.at(rz=i * TAU / n), i)
        return s
    # ---- 屋頂 ----
    def gable(s, x, y, z, w, d, h, role='roof', over=.05, eave=.05, t=.03, wall='wall', ridge='ridge', ribs=0, curve=0, seg=1, ends=True):
        """脊沿 x；curve > 0 時屋面內凹"""
        L = w / 2 + over; D = d / 2; slope = h / D; prof = []
        for i in range(seg + 1):
            k = i / seg; yy = (D + eave) * (1 - k); zz = h * (1 - (yy / D)) - curve * math.sin(math.pi * k) * h; prof.append((yy, z + zz))
        for sg in (1, -1):
            for i in range(seg):
                (y0, z0), (y1, z1) = prof[i], prof[i + 1]; V = [(x - L, y - sg * y0, z0), (x + L, y - sg * y0, z0), (x + L, y - sg * y1, z1), (x - L, y - sg * y1, z1)]; V += [(a, b, c + t) for a, b, c in V]
                F = [(4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (3, 2, 1, 0)]
                s.mesh(V, F if sg > 0 else [tuple(reversed(f)) for f in F], role)
            for r in range(ribs):
                X = x - L + (r + .5) * 2 * L / ribs; b = .3 * 2 * L / ribs
                for i in range(seg):
                    (y0, z0), (y1, z1) = prof[i], prof[i + 1]; V = [(X - b, y - sg * y0, z0 + t), (X + b, y - sg * y0, z0 + t), (X, y - sg * y0, z0 + t + b * .9), (X - b, y - sg * y1, z1 + t), (X + b, y - sg * y1, z1 + t), (X, y - sg * y1, z1 + t + b * .9)]
                    F = [(0, 2, 5, 3), (2, 1, 4, 5), (0, 1, 2)]; s.mesh(V, F if sg > 0 else [tuple(reversed(f)) for f in F], role)
        if ends:
            for e in (1, -1):
                X = x + e * w / 2; V = [(X, y - D, z), (X, y + D, z), (X, y, z + h)]; s.mesh(V, [(0, 1, 2) if e > 0 else (2, 1, 0)], wall)
        if ridge: s.box(x, y, z + h - .005, 2 * L + .02, .05, .05 + t, ridge)
        return s
    def hip(s, x, y, z, w, d, h, role='roof', over=.08, t=.025, k=0, ribs=0, lift=0, sag=0, seg=3, n=6, ridge='ridge', fw=None, fd=None, soffit='timber'):
        """四坡屋面，從外簷到內框 (w*k, d*k)；lift 屋角上翹、sag 屋面內凹。k=0 收成尖頂"""
        W, D = w / 2 + over, d / 2 + over; iw = (fw if fw is not None else w * k) / 2; idp = (fd if fd is not None else d * k) / 2
        def P(side, u, v):  # u -1..1 沿簷，v 0..1 往上
            c = [((-1, -1), (1, -1)), ((1, -1), (1, 1)), ((1, 1), (-1, 1)), ((-1, 1), (-1, -1))][side]; f = (u + 1) / 2
            sx, sy = c[0][0] + (c[1][0] - c[0][0]) * f, c[0][1] + (c[1][1] - c[0][1]) * f
            zz = z - over * .35 + (h + over * .35) * (v - sag * math.sin(math.pi * v)) + lift * abs(u) ** 3.2 * (1 - v) ** 2
            return Vector((x + sx * (W + (iw - W) * v), y + sy * (D + (idp - D) * v), zz))
        for sd in range(4):
            us = [-1 + 2 * i / n for i in range(n + 1)]; V = [P(sd, u, j / seg) + Vector((0, 0, t)) for j in range(seg + 1) for u in us]; N = n + 1
            F = [(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(seg) for i in range(n)]; s.mesh(V, F, role, smooth=True)
            lo = [P(sd, u, 0) for u in us]; V = lo + [p + Vector((0, 0, t)) for p in lo]; s.mesh(V, [(i, i + 1, i + 1 + N, i + N) for i in range(n)], ridge or role)
            inn = [P(sd, u, .55) - Vector((0, 0, .0)) for u in us]; s.mesh(lo + inn, [(i + N, i + 1 + N, i + 1, i) for i in range(n)], soffit)
            for r in range(ribs):
                u = -1 + (r + .5) * 2 / ribs; b = .28 * 2 * (W if sd % 2 == 0 else D) / ribs; tx = (P(sd, .1, 0) - P(sd, -.1, 0)); tx.z = 0; tx.normalize(); V = []; F = []
                for j in range(seg + 1): p = P(sd, u, j / seg) + Vector((0, 0, t)); q = b * (1 - j / seg * (1 - (iw if sd % 2 == 0 else idp) / (W if sd % 2 == 0 else D))); V += [p - tx * q, p + tx * q, p + Vector((0, 0, max(q, .006) * .95))]
                for j in range(seg): a = j * 3; F += [(a, a + 2, a + 5, a + 3), (a + 2, a + 1, a + 4, a + 5)]
                s.mesh(V, F + [(0, 1, 2)], role)
            if ridge:
                pts = [P(sd, -1, j / seg) + Vector((0, 0, t)) for j in range(seg + 1)]
                for a, b in zip(pts, pts[1:]): s.beam(a, b, .032, ridge, .04)
        return s
    def irimoya(s, x, y, z, w, d, h, over=.13, ribs=9, lift=.07, wall='wall', role='roof'):
        """歇山頂：下段四坡、上段山牆，脊沿 x"""
        iw, idp = w * .74, d * .52; h1 = h * .4
        s.hip(x, y, z, w, d, h1, role, over, k=0, ribs=ribs, lift=lift, sag=.12, fw=iw, fd=idp)
        s.gable(x, y, z + h1, iw - .04, idp, h * .6, role, over=.07, eave=.02, ribs=max(3, ribs - 2), curve=.06, seg=2, wall=wall)
        for e in (1, -1):
            X = x + e * (iw / 2 + .055)
            for sg in (1, -1): s.beam((X, y - sg * idp * .52, z + h1 + .01), (X, y, z + h + .03), .025, 'timber', .045)
            s.box(X, y, z + h + .0, .05, .09, .1, 'ridge')
        return s

def export(models, path):
    metas, blob = [], b''
    for m in models:
        bm = m.bm; bmesh.ops.triangulate(bm, faces=bm.faces[:]); bm.normal_update(); bm.verts.ensure_lookup_table(); bm.faces.ensure_lookup_table()
        zs = [v.co.z for v in bm.verts]; H = max(zs)
        g = bmesh.new(); vs = [g.verts.new(p) for p in ((-3, -3, -.001), (3, -3, -.001), (3, 3, -.001), (-3, 3, -.001))]; g.faces.new(vs)
        tree = BVHTree.FromBMesh(bm); ground = BVHTree.FromBMesh(g); rnd = random.Random(7); dirs = []
        for i in range(40): u, a = (i + .5) / 40, i * 2.399963; r = math.sqrt(u); dirs.append((r * math.cos(a), r * math.sin(a), math.sqrt(1 - u)))
        def occ(p, n):
            t = n.orthogonal().normalized(); b = n.cross(t); o = p + n * .004; hit = 0
            for d in dirs:
                q = t * d[0] + b * d[1] + n * d[2]; h = tree.ray_cast(o, q, .6)
                if h[0] is not None: hit += 1 - h[3] / .6 * .7
                elif q.z < 0 and p.z < .3: hit += .45
            return max(0, 1 - hit / len(dirs))
        # 同一零件內的平滑法線
        acc = {}
        for f in bm.faces:
            if f[m.sm]:
                for v in f.verts: k = (f[m.pid], tuple(round(c, 4) for c in v.co)); acc[k] = acc.get(k, Vector()) + f.normal * f.calc_area()
        idx, verts, P, N, K = [], {}, [], [], []; lo = min(min(v.co[i] for v in bm.verts) for i in range(3)); ext = max(max(abs(c) for c in v.co) for v in bm.verts); q = 32000 / ext
        for f in bm.faces:
            if f.calc_area() < 1e-7: continue
            c = f.calc_center_median()
            for v in f.verts:
                n = f.normal
                if f[m.sm]: a = acc[(f[m.pid], tuple(round(e, 4) for e in v.co))]; n = a.normalized() if a.length > 0 and a.normalized().dot(f.normal) > .35 else n
                key = (tuple(round(e * q) for e in (v.co.x, v.co.z, -v.co.y)), tuple(round(e * 127) for e in (n.x, n.z, -n.y)), f[m.role], f[m.pid])
                if key not in verts:
                    p = v.co.lerp(c, .28); verts[key] = len(verts); P.extend(key[0]); N.extend(key[1]); K.extend((key[2], round(51 * occ(p, f.normal)) * 5, key[3]))
                idx.append(verts[key])
        assert len(verts) < 65536
        n = len(verts); data = struct.pack('<%dh' % (3 * n), *P) + b''.join(struct.pack('<%db' % n, *N[i::3]) for i in range(3)) + b''.join(bytes(K[i::3]) for i in range(3)); data += b'\0' * (len(data) % 2)
        metas.append(dict(name=m.name, kind=m.kind, h=round(H, 3), q=round(1 / q, 9), v=[len(blob), len(verts)], i=[len(blob) + len(data), len(idx)], r=round(max(max(abs(v.co.x), abs(v.co.y)) for v in bm.verts), 3)))
        blob += data + struct.pack('<%dH' % len(idx), *idx); blob += b'\0' * (-len(blob) % 4)
        print(f'  {m.name:10s} {len(idx)//3:5d} tris {len(verts):5d} verts h={H:.2f}')
    open(path, 'w').write('// 由 tools/kits/build.py 以 Blender 產生，請勿手改\nexport default ' + json.dumps(dict(models=metas, data=base64.b64encode(gzip.compress(blob, 9, mtime=0)).decode())) + ';\n'); print(path.split('/')[-1], len(blob) // 1024, 'KB ->', os.path.getsize(path) // 1024, 'KB')
