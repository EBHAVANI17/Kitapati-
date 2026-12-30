"""Refines the supplied people and animals, rigs each one as a single skinned mesh, exports chars.glb"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
H = os.path.dirname(os.path.abspath(__file__))
open_source(H + '/mitti-models.blend')
D = bpy.data; S = bpy.context.scene
GROUP = dict(dhoti=1, turban=2, towel=3, sash=4, flowers=5)   # 6 = pallu (sari end over the head)
RATIO = {1: .5, 5: .36, 8: .24, 0: .28, 9: .2, 2: .5, 3: .42, 4: .4}

def lum(c): return c[:, :3] @ np.array([.3, .59, .11])
def sstep(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def refine_head(o, kid):
    me = o.data; co = coords(me); cl = colors(me); sl = vert_slots(me); pid = parts(me)
    info = {}
    # dark rings around the eyes: lift them back to healthy, blushed skin
    ey = [k for k in np.unique(pid) if (sl[pid == k] == 6).all()]
    irises = []
    for k in ey:
        m = pid == k; b0, b1 = co[m].min(0), co[m].max(0)
        w, h = b1[0] - b0[0], b1[2] - b0[2]
        if abs((b0[0] + b1[0]) / 2) < .004: info['teeth'] = m; q = cl[m]; q[:, 2] = np.maximum(q[:, 2], .07); cl[m] = q; continue
        if m.sum() == 393 or (b1[1] - b0[1]) < .03: irises.append(m)
        else:
            c = cl[m]; c[:, :3] = np.maximum(c[:, :3], [.80, .72, .66]); cl[m] = c
    for m in irises:
        b0, b1 = co[m].min(0), co[m].max(0); c0 = (b0 + b1) / 2; R = max(b1[0] - b0[0], b1[2] - b0[2]) / 2
        # iris verts store their own disc coordinates; the shader paints a crisp iris, pupil and highlights
        c = np.stack([(co[m, 0] - c0[0]) / R * .4 + .5, (co[m, 2] - c0[2]) / R * .4 + .5, np.zeros(m.sum())], 1)
        q = cl[m]; q[:, :3] = c; cl[m] = q; co[m, 0] = c0[0] + (co[m, 0] - c0[0]) * 1.05; co[m, 2] = c0[2] + (co[m, 2] - c0[2]) * 1.05; co[m, 1] -= .0012
    face = np.zeros(len(co), bool)
    if irises:
        for m in irises:
            c0 = co[m].mean(0); d = np.linalg.norm((co - c0) * [1, .6, 1], axis=1)
            w = np.clip(1.6 - d / .05, 0, 1) * (sl == 1)
            cl[:, :3] = cl[:, :3] * (1 - w[:, None]) + np.maximum(cl[:, :3], [.93, .80, .74]) * w[:, None]
    # soft blush on the cheeks
    sk = sl == 1
    # lips: slimmer, softer colour
    lips = np.zeros(len(co), bool)
    for k in np.unique(pid):
        m = pid == k
        if m.sum() == 261 and (sl[m] == 1).all(): lips |= m
        elif sl[m][0] == 1 and 100 < m.sum() < 600 and abs(co[m, 0].mean()) < .004 and co[m, 2].max() < -.05 and co[m,2].min() > -.16: lips |= m
    f = .55 if kid else .72
    for k in np.unique(pid[lips]):
        m = np.where(pid == k)[0]; x = co[m, 0]; bins = np.round(x / .004)
        for b in np.unique(bins):
            q = m[bins == b]; mid = co[q].mean(0); co[q, 1:] = mid[1:] + (co[q, 1:] - mid[1:]) * f
    c = cl[lips]; c[:, :3] = c[:, :3] * .45 + np.array([.95, .50, .46] if kid else [.86, .36, .34]) * .55; cl[lips] = c
    info['mouth'] = lips | info.get('teeth', np.zeros(len(co), bool))
    # fine sheen in the hair
    h = sl == 5
    if lum(cl[h]).mean() < .15: c = cl[h]; c[:, :3] = c[:, :3] * .8 + np.array([.02, .012, .009]); cl[h] = c
    set_coords(me, co); set_colors(me, cl); info['pid'] = pid; info['sl'] = sl; info['lips'] = lips
    return info

def turban(hs, seed):
    nu, nv = 72, 26; V = []; C = []
    for j in range(nv):
        t = j / (nv - 1)
        for i in range(nu):
            a = 2 * math.pi * i / nu
            prof = math.sin(math.pi * (.30 + .70 * t)) ** .55 if t < 1 else 0
            fold = math.sin((t * 5.2 + .55 * math.sin(a + .6)) * 2 * math.pi)
            r = .182 * prof * (1 + .055 * fold * (1 - t ** 3)) ; z = .035 + .185 * t ** .85 + .012 * math.sin(a * 2 + 1) * (1 - t)
            V.append((r * math.sin(a), -r * 1.04 * math.cos(a) + .012, z)); s = .80 + .2 * fold; C.append((s, s, s * .98))
    F = grid_faces(nu, nv)
    # pleated tail that opens at the side
    b = len(V); n = 15
    for j in range(8):
        for i in range(n):
            u = i / (n - 1) - .5; k = j / 7
            V.append((.12 + .10 * k + .01 * math.cos(i * math.pi), .06 + u * .16 * (.25 + k), .20 + .10 * k - .06 * k * k * abs(u) * 2 + .006 * math.cos(i * math.pi)))
            s = .85 + .15 * (i % 2); C.append((s, s, s))
    F += [tuple(b + x for x in q) for q in grid_faces(n, 8, False)]
    V = np.array(V) * hs
    return mesh_obj('turban', V, F, np.array(C), 4, 2, cyl_cloth(V))

def pallu(hs, drop):
    path = [(-.105, .175), (-.05, .197), (.03, .205), (.11, .175), (.17, .10), (.195, -.02), (.20, -.15), (.205, -.28), (.20, -.28 - drop)]
    P = []
    for i in range(len(path) - 1):
        for k in range(3): t = k / 3; P.append([path[i][q] * (1 - t) + path[i + 1][q] * t for q in (0, 1)])
    P.append(path[-1]); P = np.array(P); T = np.gradient(P, axis=0); T /= np.linalg.norm(T, axis=1)[:, None]; N = np.stack([-T[:, 1], T[:, 0]], 1)
    nv = len(P); nu = 33; V = []; C = []
    for j in range(nv):
        d = j / (nv - 1); Hh = .19 if j < 10 else .19 - .05 * min(1, (j - 10) / 6); W = .172 + .05 * d
        c = P[j] - N[j] * Hh
        for i in range(nu):
            th = math.radians(-104 + 208 * i / (nu - 1)); rip = .006 * math.sin(i * 1.55 + d * 3) * (.3 + d)
            r = 1 + rip * 6; V.append((W * r * math.sin(th), c[0] + N[j][0] * Hh * r * math.cos(th), c[1] + N[j][1] * Hh * r * math.cos(th)))
            s = .88 + rip * 16; C.append((s, s, s))
    V = np.array(V) * hs; F = grid_faces(nu, nv, False)
    sl = [4 if (f[0] // nu) < 1 or (f[0] % nu) in (0, nu - 2) else 3 for f in F]
    cl = np.stack([np.array([(i % nu) * .012 for i in range(len(V))]), V[:, 2]], 1).astype(np.float32)
    return mesh_obj('pallu', V, F, np.array(C), sl, 6, cl)

def add_groups(o, W):
    for b, w in W.items():
        g = o.vertex_groups.new(name=b)
        for q in np.unique(np.round(w, 3)):
            if q > 0: g.add([int(i) for i in np.where(np.round(w, 3) == q)[0]], float(q), 'REPLACE')

def rig(name, objs, bones):
    arm = D.armatures.new(name + '_rig'); ao = D.objects.new(name, arm); S.collection.objects.link(ao)
    select([ao]); bpy.ops.object.mode_set(mode='EDIT')
    for b, (par, p) in bones.items():
        e = arm.edit_bones.new(b); e.head = p; e.tail = (p[0], p[1], p[2] + .06); e.roll = 0
        if par: e.parent = arm.edit_bones[par]
    bpy.ops.object.mode_set(mode='OBJECT')
    one_material(objs); m = join(objs, name + '_mesh'); m.parent = ao
    m.data.validate(); mod = m.modifiers.new('rig', 'ARMATURE'); mod.object = ao
    m.data.color_attributes.active_color = m.data.color_attributes['Col']
    m.data.polygons.foreach_set('use_smooth', [True] * len(m.data.polygons))
    print('RIG', name, 'tris', tris(m), 'verts', len(m.data.vertices), 'bones', len(bones)); return [ao, m]

def split_decimate(o, scale=1):
    select([o]); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    out = list(bpy.context.selected_objects)
    for p in out:
        s = SLOT.get(p.data.materials[p.data.polygons[0].material_index].name, 0) if len(p.data.polygons) else 0
        r = RATIO.get(s, 1)
        if '_lids' in p.name or 'lowlids' in p.name: r = 1
        decimate(p, min(1, r * scale))
    return out

def person(n):
    root = D.objects[n]; root.name = n + '_src'; R = root.matrix_world.inverted(); kid = n in ('boy', 'girl')
    ch = [o for o in D.objects if o.type == 'MESH' and o.name.startswith(n + '_') and not o.name.endswith('_src')]
    MX = {o.name: (R @ o.matrix_world).copy() for o in ch}
    J = {o.name[len(n) + 1:]: (R @ o.matrix_world).translation.copy() for o in ch}
    hz = J['head']; bones = dict(hips=(None, (0, 0, J['legL'].z)), spine=('hips', (0, 0, J['legL'].z + .04)), head=('spine', tuple(hz)))
    for s in 'LR':
        bones['arm' + s] = ('spine', tuple(J['arm' + s])); bones['fore' + s] = ('arm' + s, tuple(J['fore' + s]))
        bones['leg' + s] = ('hips', tuple(J['leg' + s])); bones['shin' + s] = ('leg' + s, tuple(J['shin' + s]))
    bones['lids'] = ('head', tuple(J['lids']))
    done = []; hs = 1.0
    for o in ch:
        key = o.name[len(n) + 1:]
        if key == 'turban': continue
        if o.data.users > 1: o.data = o.data.copy()
        info = refine_head(o, kid) if key == 'head' else None
        M = MX[o.name]; loc = coords(o.data)
        if key == 'head':
            sk = info['sl'] == 1; hs = float(loc[sk, 0].max()) / .147
            mc = loc[info['mouth']].mean(0); bones['mouth'] = ('head', (0, hz.y + float(mc[1]), hz.z + float(mc[2])))
        o.parent = None; o.data.transform(M); o.matrix_world = Matrix(); co = coords(o.data); N = len(co); W = {}
        if key == 'head':
            W['mouth'] = info['mouth'].astype(float); W['head'] = 1 - W['mouth']
            if n == 'girl':
                pl = (np.abs(loc[:, 0]) > .105) & (loc[:, 2] < -.02) & np.isin(info['sl'], (5, 4))
                for k in np.unique(info['pid']):      # whole parts only
                    m = info['pid'] == k
                    if loc[m, 2].min() > -.30: pl[m] = False
                    elif np.isin(info['sl'][m][0], (5, 4)): pl[m] = True
                for s, sg in (('L', 1), ('R', -1)):
                    zt = hz.z - .04; xb = float(np.abs(loc[pl & (loc[:, 2] > -.1), 0]).mean()); yb = float(co[pl & (loc[:, 2] > -.1), 1].mean())
                    bones['plait%s1' % s] = ('head', (sg * xb, yb, zt)); bones['plait%s2' % s] = ('plait%s1' % s, (sg * (xb + .02), yb, zt - .2))
                    m = pl & (co[:, 0] * sg > 0); t = sstep(-.12, -.32, loc[:, 2]); a = sstep(-.02, -.08, loc[:, 2])
                    W['plait%s1' % s] = m * a * (1 - t); W['plait%s2' % s] = m * a * t
                    W['head'] = np.where(m, 1 - a, W['head'])
        elif key == 'lowlids':
            c = colors(o.data); c[:, :3] = c[:, :3] * .25 + np.array([.98, .88, .82]) * .75; set_colors(o.data, c); W['head'] = np.ones(N)
        elif key == 'lids': W['lids'] = np.ones(N)
        elif key in ('lowlids', 'flowers'): W['head'] = np.ones(N)
        elif key in ('skirt', 'dhoti'):
            zt, zb = bones['legL'][1][2] - .02, co[:, 2].min(); kz = bones['shinL'][1][2]
            t = sstep(zt, (zt + kz) / 2 - .02, co[:, 2]) * .86; k = sstep(kz + .09, kz - .09, co[:, 2]); s = sstep(-.075, .075, co[:, 0]) if kid else sstep(-.10, .10, co[:, 0])
            W['hips'] = 1 - t; W['legL'] = t * s * (1 - k); W['legR'] = t * (1 - s) * (1 - k); W['shinL'] = t * s * k; W['shinR'] = t * (1 - s) * k
        elif key in ('body', 'sash', 'towel'):
            z0 = bones['hips'][1][2]; t = sstep(z0 - .06, z0 + .08, co[:, 2]); W['spine'] = t; W['hips'] = 1 - t
        elif key in bones: W[key] = np.ones(N)
        else: W['hips'] = np.ones(N); print('?', key)
        add_groups(o, W)
        for p in split_decimate(o, 1 if kid else .8):
            me = p.data; c2 = coords(me); sf = [SLOT.get(me.materials[f.material_index].name, 0) for f in me.polygons]
            cx, cy = (bones[key][1][0], bones[key][1][1]) if key[:3] in ('arm', 'for', 'leg', 'shi') else (0, 0)
            write_meta(me, sf, GROUP.get(key, 0), cyl_cloth(c2, cx, cy)); done.append(p)
    up = Matrix.Translation(hz)
    if n in ('boy', 'gpa'):
        t = turban(hs, 1); t.data.transform(up); add_groups(t, {'head': np.ones(len(t.data.vertices))}); done.append(t)
    if n in ('amma', 'granny'):
        t = pallu(hs, .10); t.data.transform(up); z = coords(t.data)[:, 2] - hz.z; w = sstep(-.05, -.28, z); add_groups(t, {'head': 1 - w, 'spine': w}); done.append(t)
    return rig(n, done, bones)

def animal(n):
    root = D.objects[n]; root.name = n + '_src'; R = root.matrix_world.inverted(); ch = [o for o in D.objects if o.type == 'MESH' and o.name.startswith(n + '_') and not o.name.endswith('_src')]
    MX = {o.name: (R @ o.matrix_world).copy() for o in ch}
    bones = {'body': (None, (0, 0, .5 if n == 'cow' else .3))}; done = []
    for o in ch:
        k = o.name[len(n) + 1:]; M = MX[o.name]
        if k != 'body': bones[k] = ('body', tuple(M.translation))
        o.parent = None; o.data = o.data.copy(); o.data.transform(M); o.matrix_world = Matrix(); add_groups(o, {k: np.ones(len(o.data.vertices))})
        write_meta(o.data, [0] * len(o.data.polygons)); done.append(o)
    if n == 'cow':   # tail with a tuft
        V = []; F = []; C = []
        for j in range(12):
            t = j / 11; r = .03 * (1 - .5 * t) if t < .75 else .045 * math.sin(math.pi * (t - .72) / .3) + .008
            for i in range(8):
                a = i / 8 * 2 * math.pi; V.append((r * math.cos(a), .90 + .10 * math.sin(t * 1.6) + r * math.sin(a), 1.22 - .78 * t)); C.append((.75, .7, .65) if t < .75 else (.03, .02, .018))
        F = grid_faces(8, 12); o = mesh_obj('tail', V, F, np.array(C), 0); add_groups(o, {'tail': np.ones(len(V))}); bones['tail'] = ('body', (0, .9, 1.22)); done.append(o)
    return rig(n, done, bones)

out = []
for n in ('boy', 'girl', 'amma', 'granny', 'gpa'): out += person(n)
for n in ('cow', 'dog'): out += animal(n)
export(H + '/../web/public/assets/chars.glb', out)
bpy.ops.wm.save_as_mainfile(filepath=H + '/mitti-characters-rigged.blend', compress=True)
