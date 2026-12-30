"""Village set: re-slots the supplied houses and props for regional tinting, remodels foliage, haystack,
and adds pond, lotus pads, terrain, grass, birds, butterflies, lamp and small props. Exports world.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import random
H = os.path.dirname(os.path.abspath(__file__))
open_source(H + '/mitti-models.blend'); D = bpy.data; S = bpy.context.scene
rnd = random.Random(7); out = []

def finish(o, name):
    o.name = name; o.data.name = name; o.location = (0, 0, 0); one_material([o]); o.data.validate()
    o.data.color_attributes.active_color = o.data.color_attributes['Col']; out.append(o); print(name, tris(o)); return o

def take(name, slotf=None, ratio=1, smooth=None):
    o = D.objects[name]; o.data = o.data.copy(); decimate(o, ratio); me = o.data; co = coords(me); cl = colors(me); c0 = cl.copy(); globals()['c0G'] = c0
    names = [m.name for m in me.materials]; sf = []
    for p in me.polygons:
        s = SLOT.get(names[p.material_index], 0)
        if slotf:
            v = list(p.vertices); s = slotf(co[v], c0[v, :3].mean(0), s, v, cl)
        sf.append(s)
    set_colors(me, cl); write_meta(me, sf, 0, np.stack([co[:, 0] + co[:, 1], co[:, 2]], 1))
    return finish(o, name)

def house(c, col, s, v, cl):
    if s == 12: cl[v, :3] = np.clip(c0G[v, :3] * 2.0, 0, 1); return 12
    r, g, b = col; z = c[:, 2]; mx = z.max()
    if g > r * 1.3 and mx < 2.6:                       # teal door -> accent
        cl[v, :3] = np.clip(col.mean() / .10, .55, 1.1); return 3
    if r > .22 and g < r * .22 and mx < 1.45 and np.abs(c[:, 1]).min() < 9: # painted plinth band
        cl[v, :3] = 1; return 4
    return 0
take('house_tile', house, .8); take('house_thatch', house)
def school(c, col, s, v, cl): return 0
take('school', school)
for n in ('well', 'pot', 'pots', 'bundle', 'cart', 'cot', 'platform', 'fence', 'diya', 'line', 'gilli', 'danda', 'lotus', 'hen', 'palm', 'banana'):
    take(n, (lambda c, col, s, v, cl: 10 if col[1] > col[0] * 1.15 else 0) if n in ('palm', 'banana') else None)
take('marigold', None, .35)
def kite(c, col, s, v, cl): return 0
take('kite', kite)

# ---------- foliage: soft leaf clusters lit as rounded volumes ----------
TILE = dict(mango=0, neem=1, banyan=2, bush=3, grass=4, rice=5, pads=6, hedge=7)
def card(V, F, C, N, U, p, u, v, tile, col, nrm, y0=-1):
    """One textured quad. u and v are half-size vectors; corners map onto one tile of leaves.webp."""
    b = len(V); c, r = TILE[tile] % 4, TILE[tile] // 4; e = .004
    for x, y in ((-1, y0), (1, y0), (1, 1), (-1, 1)):
        V.append(p + u * x + v * (y if y0 < 0 else y)); U.append((c / 4 + e + (x + 1) / 2 * (.25 - 2 * e), 1 - (r / 2 + e + (1 - (y - y0) / (1 - y0)) * (.5 - 2 * e)))); C.append(np.array(col) * (.93 + .07 * y)); N.append(nrm)
    F.append((b, b + 1, b + 2, b + 3))

def canopy(blobs, n, size, tile, lo, V, F, C, N, U):
    cen = sum(b[0] for b in blobs) / len(blobs); zlo = min(b[0][2] - b[1][2] for b in blobs); zhi = max(b[0][2] + b[1][2] for b in blobs); tot = sum(b[1][0] * b[1][1] for b in blobs)
    for c, r in blobs:
        m = max(4, int(n * r[0] * r[1] / tot))
        for k in range(m):
            z = 1 - 2 * (k + .5) / m; a = k * 2.39996 + rnd.random() * .6; q = math.sqrt(max(0, 1 - z * z)); d = np.array([q * math.cos(a), q * math.sin(a), z]); sh = rnd.uniform(.55, .98); p = c + d * r * sh
            f = d * .8 + np.array([rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.5, .8)]) * .75; f /= np.linalg.norm(f); u = np.cross(f, [rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)]); u /= np.linalg.norm(u); v = np.cross(f, u); s = size * rnd.uniform(.75, 1.2) / 2
            nn = (p - cen) * np.array([1, 1, 1.1]); nn /= np.linalg.norm(nn) + 1e-6; nn = nn * .75 + d * .45 + np.array([0, 0, .25]); h = (p[2] - zlo) / (zhi - zlo); ao = (lo + (1.12 - lo) * h) * (.62 + .42 * (sh - .55) / .43) * rnd.uniform(.86, 1.14)
            card(V, F, C, N, U, p, u * s, v * s, tile, (ao, ao, ao * .95), nn)

def normals(o, N):
    me = o.data; n = np.array(N, float); n /= np.linalg.norm(n, axis=1)[:, None] + 1e-9; me.normals_split_custom_set_from_vertices([tuple(x) for x in n])

def bar(V, F, C, a, b, r, col, n=8, r2=None):
    a, b = np.array(a, float), np.array(b, float); d = (b - a) / np.linalg.norm(b - a); u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); k = len(V); r2 = r if r2 is None else r2
    for p, s, q0 in ((a, 1, r), ((a + b) / 2, 1.04, (r + r2) / 2), (b, 1, r2)):
        for i in range(n): q = i / n * 6.2832; V.append(tuple(p + (u * math.cos(q) + w * math.sin(q)) * q0)); C.append(np.array(col) * s)
    F += [tuple(k + x for x in q) for q in grid_faces(n, 3)]; F.append(tuple(k + i for i in range(n))[::-1]); F.append(tuple(k + 2 * n + i for i in range(n)))

def tree(name, n, size, lo, grow=1.0, fruit=0, trunkc=(1, 1, 1), extra=()):
    """Keeps the supplied trunk, and fills the crown with sprigs of real leaves."""
    o = D.objects[name]; me = o.data = o.data.copy(); co = coords(me); cl = colors(me); pid = parts(me); blobs = []; trunk = np.zeros(len(co), bool)
    for k in np.unique(pid):
        m = pid == k; c = cl[m, :3].mean(0)
        if c[0] >= c[1] * 1.05 and m.sum() > 6: trunk |= m
        elif m.sum() > 30: blobs.append(((co[m].min(0) + co[m].max(0)) / 2, (co[m].max(0) - co[m].min(0)) / 2 * grow))
    blobs += [(np.array(a, float), np.array(b, float)) for a, b in extra]
    idx = np.where(trunk)[0]; mp = {int(v): i for i, v in enumerate(idx)}; TF = [[mp[v] for v in p.vertices] for p in me.polygons if all(int(v) in mp for v in p.vertices)]; tv = co[idx]; tc = cl[idx, :3] * np.array(trunkc)
    t = mesh_obj(name + 'T', tv, TF, tc, 0); decimate(t, .6); V, F, C, N, U = [], [], [], [], []; canopy(blobs, n, size, name, lo, V, F, C, N, U)
    f = mesh_obj(name + 'F', V, F, np.array(C), 13, cloth=np.array(U, np.float32)); normals(f, N); L = [f, t]
    if fruit:
        V, F, C = [], [], []
        for _ in range(fruit):
            c, r = rnd.choice(blobs); a = rnd.random() * 6.28; d = np.array([math.cos(a), math.sin(a), rnd.uniform(-.8, .0)]); p = c + d * r * 1.02; b = len(V)
            for j in range(5):
                for i in range(6): ph = math.pi * j / 4; q = i / 6 * 6.283; e = np.array([math.sin(ph) * math.cos(q), math.sin(ph) * math.sin(q), math.cos(ph)]); V.append(p + e * [.06, .06, .085] - [0, 0, .12]); C.append(np.array((.86, .50, .07) if _ % 3 else (.42, .50, .08)) * (1 + .3 * e[2]))
            F += [tuple(b + x for x in z[::-1]) for z in grid_faces(6, 5)]
        L.append(mesh_obj(name + 'M', V, F, np.array(C), 10))
    print(name, 'blobs', len(blobs), 'cards', n); D.objects.remove(o); return finish(join(L, name), name)

tree('banyan', 620, 1.75, .42, 1.16, 0, (.58, .74, .92))
tree('mango', 230, 1.45, .45, 1.22, 22, (.72, .74, .72))
tree('neem', 230, 1.45, .55, 1.22, 0, (.72, .74, .72))
# tall roadside tree: straight pale trunk, high oval crown
V, F, C = [], [], []; pts = [(0, 0, -.1), (.05, .02, 1.4), (-.02, .05, 2.8), (.06, 0, 4.3)]
for j in range(13):                               # one unbroken trunk with uneven bark
    y = -.1 + j * .37; p = [np.interp(y, [q[2] for q in pts], [q[a] for q in pts]) for a in (0, 1)]; rr = .20 * math.exp(-j * .6) + .135 - .006 * j
    for i in range(10): a = i / 10 * 6.2832; q = 1 + .07 * math.sin(i * 3.1 + j * 1.3); V.append((p[0] + math.cos(a) * rr * q, p[1] + math.sin(a) * rr * q, y)); C.append(np.array((.27, .215, .165)) * (.82 + .30 * ((i * 7 + j * 5) % 6) / 6))
F += grid_faces(10, 13)
for a, z, L in ((.4, 2.5, 1.2), (2.3, 2.8, 1.2), (4.2, 3.0, 1.1), (5.4, 3.5, .9), (1.4, 3.7, .8)): bar(V, F, C, (0, 0, z), (math.cos(a) * L, math.sin(a) * L, z + L * .95), .06, (.25, .20, .15), 6, .025)
t = mesh_obj('tallT', V, F, np.array(C), 0); V, F, C, N, U = [], [], [], [], []
canopy([(np.array((0, 0, 4.6)), np.array((1.75, 1.75, 1.8))), (np.array((.5, .3, 3.5)), np.array((1.6, 1.5, 1.1))), (np.array((-.5, -.3, 3.6)), np.array((1.5, 1.5, 1.1))), (np.array((.1, 0, 5.9)), np.array((1.1, 1.1, 1.1)))], 210, 1.45, 'mango', .42, V, F, C, N, U)
f = mesh_obj('tallF', V, F, np.array(C), 13, cloth=np.array(U, np.float32)); normals(f, N); finish(join([f, t], 'tall'), 'tall')
for nm, tl in (('bush', 'bush'), ('hedge', 'hedge')):
    V, F, C, N, U = [], [], [], [], []; canopy([(np.array(c), np.array(r)) for c, r in (((0, 0, .36), (.68, .56, .44)), ((.52, .1, .26), (.46, .42, .34)), ((-.52, -.05, .26), (.46, .46, .32)))], 46, .80, tl, .5, V, F, C, N, U)
    if nm in D.objects: D.objects.remove(D.objects[nm])
    f = mesh_obj(nm + '_', V, F, np.array(C), 13, cloth=np.array(U, np.float32)); normals(f, N); finish(f, nm)
V, F, C, N, U = [], [], [], [], []      # distant tree line
canopy([(np.array([(k - 2) * 1.7, rnd.uniform(-.6, .6), 2.0 + rnd.random() * 1.5]), np.array([1.6, 1.2, 1.7 + rnd.random()])) for k in range(5)], 62, 2.9, 'banyan', .45, V, F, C, N, U)
f = mesh_obj('far', V, F, np.array(C) * [1.0, 1.0, 1.0], 13, cloth=np.array(U, np.float32)); normals(f, N); finish(f, 'fartree')

# ---------- haystack ----------
V, F, C = [], [], []; nu, nv = 40, 16
def hayr(t): return 1.55 * (1 - .10 * (1 - t) ** 2) * (1 if t < .35 else math.cos((t - .35) / .65 * math.pi / 2) ** .62 + .02)
for j in range(nv):
    t = j / (nv - 1)
    for i in range(nu):
        a = 2 * math.pi * i / nu; r = hayr(t) * (1 + .03 * math.sin(a * 9 + j) + .02 * math.sin(a * 5 - j * 1.7)); s = .72 + .28 * math.sin(a * 17 + j * 2.1) * .5 + .14 * t
        V.append((r * math.sin(a), -r * math.cos(a), 2.7 * t)); C.append((.80 * s, .54 * s, .17 * s))
F = grid_faces(nu, nv); SL = [0] * len(F)
for k in range(620):
    t = rnd.random() ** .8 * .97; a = rnd.random() * 6.283; r = hayr(t) * 1.0; p = np.array([r * math.sin(a), -r * math.cos(a), 2.7 * t]); o_ = np.array([math.sin(a), -math.cos(a), .25])
    d = np.array([rnd.uniform(-.35, .35), rnd.uniform(-.35, .35), -1.]) + o_ * rnd.uniform(.12, .5); d /= np.linalg.norm(d); w = np.cross(d, o_); w /= np.linalg.norm(w); L = rnd.uniform(.22, .5); b = len(V); s = rnd.uniform(.75, 1.25)
    V += [p - w * .011 + o_ * .02, p + w * .011 + o_ * .02, p + d * L]; C += [(.78 * s, .55 * s, .19 * s)] * 3; F.append((b, b + 1, b + 2))
D.objects.remove(D.objects['hay']); finish(mesh_obj('hay_', V, F, np.array(C), 0), 'hay')

# ---------- grass, paddy, floating pads: sprig cards ----------
def tuft(name, tile, n, w, h, col):
    if name in D.objects: D.objects.remove(D.objects[name])
    V, F, C, N, U = [], [], [], [], []
    for k in range(n): a = k / n * math.pi + .3; u = np.array([math.cos(a), math.sin(a), 0]) * w / 2; card(V, F, C, N, U, np.array([0, 0, -.02]) + np.array([-u[1], u[0], 0]) * rnd.uniform(-.3, .3), u, np.array([rnd.uniform(-.05, .05), 0, h]), tile, col, (0, 0, 1), 0)
    f = mesh_obj(name + '_', V, F, np.array(C), 14, cloth=np.array(U, np.float32)); normals(f, N); finish(f, name)
tuft('grass', 'grass', 3, .62, .42, (1, 1, 1)); tuft('rice', 'rice', 3, .74, .78, (1, 1, 1))
V, F, C, N, U = [], [], [], [], []; card(V, F, C, N, U, np.array([0, 0, 0.]), np.array([1., 0, 0]), np.array([0, 1., 0]), 'pads', (1, 1, 1), (0, 0, 1)); f = mesh_obj('padset_', V, F, np.array(C), 13, cloth=np.array(U, np.float32)); normals(f, N); finish(f, 'padset')

# ---------- pond: lily pads, stone steps ----------
V, F, C = [(0, 0, .02)], [], [(.20, .42, .12)]
for i in range(23): a = .16 + i / 22 * (6.283 - .32); r = .36 * (1 + .03 * math.sin(a * 7)); V.append((r * math.cos(a), r * math.sin(a), .03 + .008 * math.sin(a * 5))); C.append((.12, .34, .09) if i % 2 else (.18, .42, .11))
F = [(0, i, i + 1) for i in range(1, 23)]; finish(mesh_obj('pad_', V, F, np.array(C), 0), 'pad')
def box(V, F, C, c, s, col, bev=.03):
    b = len(V); x, y, z = s; pts = []
    for sz, ins in ((-1, 0), (1 - 2 * bev / z, 0), (1, bev)):
        for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1)): V.append((c[0] + sx * (x / 2 - ins), c[1] + sy * (y / 2 - ins), c[2] + sz * z / 2)); C.append(np.array(col) * (.75 + .25 * (sz + 1) / 2))
    for l in range(2):
        for i in range(4): F.append((b + l * 4 + i, b + l * 4 + (i + 1) % 4, b + l * 4 + 4 + (i + 1) % 4, b + l * 4 + 4 + i))
    F.append((b + 8, b + 9, b + 10, b + 11))
V, F, C = [], [], []
for k in range(4):
    for i in range(5): s = rnd.uniform(.85, 1.1); box(V, F, C, (-1.6 + i * .8, k * .42, .02 - k * .17), (.77, .5, .24), (.50 * s, .40 * s, .30 * s))
finish(mesh_obj('ghat_', V, F, np.array(C), 0, smooth=False), 'ghat')

# ---------- lantern post, bucket, marble, bird, butterfly, petal, stone ----------
def lathe(V, F, C, prof, nu, col, c=(0, 0, 0)):
    b = len(V)
    for r, z, s in prof:
        for i in range(nu): a = i / nu * 6.2832; V.append((c[0] + r * math.sin(a), c[1] - r * math.cos(a), c[2] + z)); C.append(np.array(col) * s)
    F += [tuple(b + x for x in q) for q in grid_faces(nu, len(prof))]
V, F, C = [], [], []; lathe(V, F, C, [(.05, 0, .7), (.045, 1.0, 1), (.04, 2.1, 1), (0, 2.12, 1)], 8, (.22, .12, .06)); box(V, F, C, (.2, 0, 2.0), (.44, .05, .05), (.22, .12, .06))
lathe(V, F, C, [(0, 0, 1), (.075, .0, 1), (.075, .03, 1), (.05, .04, 1)], 10, (.10, .09, .08), (.38, 0, 1.55)); n0 = len(F)
lathe(V, F, C, [(.05, .04, 1), (.065, .11, 1), (.05, .19, 1)], 10, (1, .62, .22), (.38, 0, 1.55)); n1 = len(F)
lathe(V, F, C, [(.055, .19, 1), (.07, .20, 1), (.02, .27, 1), (0, .28, 1)], 10, (.10, .09, .08), (.38, 0, 1.55))
o = mesh_obj('lamp_', V, F, np.array(C), [7 if n0 <= i < n1 else 0 for i in range(len(F))]); finish(o, 'lamp')
V, F, C = [], [], []; lathe(V, F, C, [(0, 0, .6), (.10, 0, .7), (.14, .22, 1), (.15, .23, 1.2), (.135, .22, .7), (.10, .06, .3), (0, .05, .2)], 16, (.42, .43, .45)); finish(mesh_obj('bucket_', V, F, np.array(C), 9), 'bucket')
V, F, C = [], [], []; lathe(V, F, C, [(math.sin(math.pi * j / 8) * .06, .06 - math.cos(math.pi * j / 8) * .06, 1) for j in range(9)], 14, (1, 1, 1))
C = [((1, 1, 1) if math.sin(math.atan2(v[1], v[0]) * 2 + v[2] * 60) > .2 else (.45, .5, .6)) for v in V]; finish(mesh_obj('marble_', V, F, np.array(C), 9), 'marble')
# parakeet: body + two wings (wing vertices carry weight in the cloth coordinate for flapping in the shader)
V, F, C = [], [], []
for j in range(9):
    t = j / 8; r = [.0, .030, .045, .05, .045, .035, .02, .012, .004][j]; y = -.12 + t * .40; z = .02 if j < 3 else 0
    for i in range(8): a = i / 8 * 6.283; V.append((r * math.cos(a), y, z + r * math.sin(a))); C.append((.85, .12, .06) if j < 1 else (.95, .30, .30) if j == 2 and i > 4 else (.12, .48, .10) if j < 6 else (.08, .32, .40))
F = grid_faces(8, 9)
for s in (1, -1):
    b = len(V); V += [(s * .03, -.05, .02), (s * .03, .06, .02), (s * .20, .05, .03), (s * .20, -.03, .03), (s * .34, .07, .02)]; C += [(.12, .50, .10)] * 2 + [(.16, .55, .12)] * 2 + [(.05, .22, .10)]; F += [(b, b + 1, b + 2, b + 3), (b + 3, b + 2, b + 4)]
finish(mesh_obj('bird_', V, F, np.array(C), 0), 'bird')
V, F, C = [], [], []
for s in (1, -1):
    b = len(V); V += [(0, -.02, 0), (s * .035, -.05, 0), (s * .065, -.035, 0), (s * .055, .0, 0), (s * .045, .04, 0), (s * .015, .035, 0), (0, .015, 0)]; C += [(.5, .4, .4), (1, 1, 1), (.25, .2, .2), (1, 1, 1), (.35, .3, .3), (1, 1, 1), (.5, .4, .4)]; F.append(tuple(range(b, b + 7)))
finish(mesh_obj('butterfly_', V, F, np.array(C), 2), 'butterfly')
V = [(0, -.05, 0), (.03, 0, .012), (0, .05, 0), (-.03, 0, .012)]; finish(mesh_obj('petal_', V, [(0, 1, 2, 3)], np.ones((4, 3)), 2), 'petal')
V, F, C = [], [], []; lathe(V, F, C, [(.0, -.05, .6), (.22, -.02, .7), (.25, .07, 1), (.15, .16, 1.1), (0, .18, 1.1)], 9, (.42, .36, .30)); V = [(v[0] * (1 + .15 * math.sin(i * 7)), v[1], v[2]) for i, v in enumerate(V)]; finish(mesh_obj('stone_', V, F, np.array(C), 0), 'stone')

# ---------- mango, basket, swing ----------
V, F, C = [], [], []; pf = [(0, 0), (.028, .006), (.046, .028), (.050, .055), (.043, .085), (.024, .108), (.006, .116), (0, .118)]
lathe(V, F, C, [(r, z, 1) for r, z in pf], 12, (1, 1, 1)); C = [np.array((.95, .50, .06)) * (1 - v[2] / .118 * .5) + np.array((.42, .52, .06)) * (v[2] / .118 * .5) + np.array((.10, -.08, 0)) * (v[0] > .015) for v in V]
V = [(v[0] * (1 + .10 * v[2] / .118), v[1] * .86, v[2]) for v in V]; lathe(V, F, C, [(.005, .112, .6), (.004, .150, .8), (0, .151, .8)], 5, (.24, .14, .06)); finish(mesh_obj('mangofruit_', V, F, np.array(C), 9), 'mangofruit')
V, F, C = [], [], []; pf = [(0, 0, .6), (.15, 0, .7)] + [(.15 + .09 * j / 6 + (.008 if j % 2 else -.004), .02 + j * .027, .8 if j % 2 else 1.1) for j in range(1, 7)] + [(.265, .19, 1.25), (.262, .21, 1.25), (.225, .19, .7), (.15, .05, .4), (0, .04, .35)]
lathe(V, F, C, pf, 22, (.56, .36, .15)); C = [c * (1.12 if (i % 22) % 2 else .9) for i, c in enumerate(C)]; finish(mesh_obj('basket_', V, F, np.array(C), 0), 'basket')
V, F, C = [], [], []; W = (.34, .19, .09)
for s in (-1, 1):
    for t in (-1, 1): bar(V, F, C, (s * 1.12, t * .72, 0), (s * .98, t * .03, 2.62), .055, W)
    bar(V, F, C, (s * 1.075, -.50, .85), (s * 1.075, .50, .85), .035, (.42, .25, .12))
bar(V, F, C, (-1.22, 0, 2.60), (1.22, 0, 2.60), .062, (.40, .23, .11))
for s in (-1, 1): bar(V, F, C, (s * .30, -.0, 2.60), (s * .36, 0, 2.60), .078, (.72, .60, .38), 10)
finish(mesh_obj('swing_', V, F, np.array(C), 0), 'swing')
V, F, C = [], [], []
for s in (-1, 1): bar(V, F, C, (s * .33, 0, -2.10), (s * .33, 0, 0), .014, (.74, .62, .40), 6)
box(V, F, C, (0, 0, -2.12), (.80, .28, .045), (.62, .20, .10), .008); finish(mesh_obj('swingseat_', V, F, np.array(C), 0), 'swingseat')

# ---------- dry palm frond ----------
V, F, C = [], [], []; ST = (.60, .35, .12)
def rib(t): return np.array([.02 * math.sin(t * 5), .15 + 2.75 * t, .62 * (1 - t) ** 2.2 + .035 + .03 * math.sin(t * 6)])
for i in range(12): bar(V, F, C, rib(i / 12), rib((i + 1) / 12), .012 + .020 * i / 12, (.50, .36, .19), 6, .012 + .020 * (i + 1) / 12)
for k in range(74):                               # leaflets sweep past the hands, over the holder's sides
    t = rnd.uniform(0, .62); sd = 1 if k % 2 else -1; p = rib(t); L = rnd.uniform(.65, 1.15) * (1 - t * .35); d = np.array([sd * rnd.uniform(.25, .85), -rnd.uniform(.2, .9), rnd.uniform(-.1, .22)]); d /= np.linalg.norm(d); col = np.array(ST) * rnd.uniform(.65, 1.3) * (1, rnd.uniform(.9, 1.04), rnd.uniform(.8, 1.1)); b = len(V); w = np.cross(d, (0, 0, 1)); w /= np.linalg.norm(w)
    for j in range(5): q = j / 4; c = p + d * L * q - np.array([0, 0, 1]) * L * .42 * q * q; c[2] = max(c[2], .015 + .01 * (k % 3)); h = .017 * math.sin(math.pi * (q * .85 + .12)); V += [c - w * h, c + w * h]; C += [col * (.85 + .3 * q)] * 2
    F += [(b + 2 * j, b + 2 * j + 1, b + 2 * j + 3, b + 2 * j + 2) for j in range(4)]
b = len(V)                                        # sheath: a shallow leathery trough
for j in range(11):
    t = j / 10; y = 2.05 + t * 1.45; hw = .05 + .30 * math.sin(min(1, t * 1.5) * math.pi / 2) * (1 - max(0, t - .85) * 1.5)
    for i in range(9): q = i / 8 * 2 - 1; V.append((q * hw, y, .035 + .10 * abs(q) ** 2.4 + .05 * max(0, t - .8) * 4 * .3)); C.append(np.array((.47, .33, .18)) * (.82 + .3 * abs(math.sin(i * 2.3 + j * .4)) * .6 + .1 * t))
F += [tuple(b + x for x in q) for q in grid_faces(9, 11, False)]; finish(mesh_obj('frond_', V, F, np.array(C), 0), 'frond')

# ---------- terrain: flat village green, pond basin, soft hills far away ----------
POND = (-20., 13., 6.4)      # x, z (game axes), radius. Kept in step with src/layout.js
n = 112; V = []; C = []
for j in range(n):
    for i in range(n):
        u, v = i / (n - 1) * 2 - 1, j / (n - 1) * 2 - 1; x = (abs(u) ** 1.7) * math.copysign(1, u) * 150; z = (abs(v) ** 1.7) * math.copysign(1, v) * 150
        d = math.hypot(x - POND[0], z - POND[1]) + .5 * math.sin(math.atan2(z - POND[1], x - POND[0]) * 3); h = 0
        if d < POND[2] + 1: t = min(1, max(0, (POND[2] + .6 - d) / 1.8)); h = -1.1 * t * t * (3 - 2 * t)
        R = math.hypot(x, z); t = min(1, max(0, (R - 62) / 80)); h += t * t * (9 + 7 * math.sin(x * .045 + 1) * math.cos(z * .05) + 4 * math.sin(x * .1 + z * .07))
        V.append((x, -z, h)); C.append((1, 1, 1))
o = mesh_obj('ground_', V, grid_faces(n, n, False), np.array(C), 0)
if o.data.polygons[0].normal.z < 0: o.data.flip_normals()
finish(o, 'ground')
export(H + '/../web/public/assets/world.glb', out)
bpy.ops.wm.save_as_mainfile(filepath=H + '/mitti-village.blend', compress=True)
