"""Shared helpers for the Mitti asset pipeline (run with the `bpy` module)."""
import bpy, math
import numpy as np
from mathutils import Vector, Matrix

# Slot = what a vertex is made of. The game tints and shades by slot.
SLOT = dict(vc=0, skin=1, skin2=1, top=2, bottom=3, trim=4, hair=5, eye=6, glint=7, gold=8, gloss=9,
            leaf=10, grass=11, wall=12, water=13)

def open_source(path):
    bpy.ops.wm.open_mainfile(filepath=path, use_scripts=False, load_ui=False)

def parts(me):
    """Loose-part id for every vertex."""
    par = list(range(len(me.vertices)))
    def f(a):
        while par[a] != a:
            par[a] = par[par[a]]; a = par[a]
        return a
    for e in me.edges:
        a, b = f(e.vertices[0]), f(e.vertices[1])
        if a != b: par[a] = b
    return np.array([f(i) for i in range(len(par))])

def coords(me):
    a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3)

def set_coords(me, a):
    me.vertices.foreach_set('co', np.asarray(a, np.float32).ravel()); me.update()

def colors(me):
    ca = me.color_attributes['Col']; a = np.empty(len(ca.data) * 4, np.float32); ca.data.foreach_get('color', a); return a.reshape(-1, 4)

def set_colors(me, a):
    if 'Col' not in me.color_attributes: me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    me.color_attributes['Col'].data.foreach_set('color', np.asarray(a, np.float32).ravel())

def vert_slots(me, override=None):
    s = np.zeros(len(me.vertices), int)
    for p in me.polygons:
        n = me.materials[p.material_index].name if me.materials else 'vc'
        for v in p.vertices: s[v] = SLOT.get(n.split('.')[0], 0)
    return s

def write_meta(me, slots_per_face, group=0, cloth=None):
    """UVMap = cloth coordinates in metres, Meta = (slot, optional-part group)."""
    for n in [u.name for u in me.uv_layers]: me.uv_layers.remove(me.uv_layers[n])
    me.uv_layers.new(name='UVMap'); me.uv_layers.new(name='Meta')
    nl = len(me.loops); uv = np.zeros((nl, 2), np.float32); mt = np.zeros((nl, 2), np.float32)
    for p in me.polygons:
        r = range(p.loop_start, p.loop_start + p.loop_total)
        mt[r, 0] = slots_per_face[p.index]; mt[r, 1] = group
        if cloth is not None:
            c = cloth[list(p.vertices)].copy(); per = cloth_period(cloth)
            c[:, 0] = np.where(c[0, 0] - c[:, 0] > per / 2, c[:, 0] + per, np.where(c[:, 0] - c[0, 0] > per / 2, c[:, 0] - per, c[:, 0]))
            uv[r] = c
    me.uv_layers['UVMap'].data.foreach_set('uv', uv.ravel()); me.uv_layers['Meta'].data.foreach_set('uv', mt.ravel())

_per = {}
def cloth_period(c): return _per.get(id(c), 1.0)

def cyl_cloth(co, cx=0., cy=0.):
    r = max(.03, float(np.percentile(np.hypot(co[:, 0] - cx, co[:, 1] - cy), 80)))
    per = max(1, round(2 * math.pi * r / .12)) * .12
    c = np.stack([(np.arctan2(co[:, 0] - cx, -(co[:, 1] - cy)) / (2 * math.pi) + .5) * per, co[:, 2]], 1).astype(np.float32)
    _per[id(c)] = per; return c

def mesh_obj(name, verts, faces, cols, slots, group=0, cloth=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(int(i) for i in f) for f in faces]); me.update()
    c = np.ones((len(verts), 4), np.float32); c[:, :3] = cols; set_colors(me, c)
    s = np.full(len(me.polygons), slots) if np.isscalar(slots) else np.asarray(slots)
    write_meta(me, s, group, cloth)
    me.polygons.foreach_set('use_smooth', [smooth] * len(me.polygons))
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o

def select(objs):
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def join(objs, name):
    select(objs)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    return o

def decimate(o, ratio):
    if ratio >= .99 or len(o.data.polygons) < 30: return
    select([o]); m = o.modifiers.new('d', 'DECIMATE'); m.ratio = ratio; bpy.ops.object.modifier_apply(modifier='d')

def one_material(objs):
    m = bpy.data.materials.get('mitti') or bpy.data.materials.new('mitti'); m.use_nodes = True
    nt = m.node_tree
    if not any(n.type == 'VERTEX_COLOR' for n in nt.nodes):
        v = nt.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'
        nt.links.new(v.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color'])
    for o in objs:
        o.data.materials.clear(); o.data.materials.append(m)
        o.data.polygons.foreach_set('material_index', [0] * len(o.data.polygons))

def grid_faces(nu, nv, wrap=True):
    F = []
    for j in range(nv - 1):
        for i in range(nu if wrap else nu - 1):
            a = j * nu + i; b = j * nu + (i + 1) % nu
            F.append((a, b, b + nu, a + nu))
    return F

def export(path, objs):
    select(objs)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_animations=False,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_texcoords=True, export_normals=True, export_skins=True,
        export_unused_textures=True, export_materials='EXPORT', export_influence_nb=4, export_def_bones=False, export_rest_position_armature=True)

def tris(o):
    return sum(len(p.vertices) - 2 for p in o.data.polygons)
