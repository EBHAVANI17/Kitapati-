"""Models leaf sprigs, grass, rice, water plants, soil and turf, renders them with Cycles and packs
assets/leaves.webp (4x2 sprig atlas), assets/soil.webp and assets/turf.webp (seamless).
Run: python build_textures.py <tile>   to render one, or   python build_textures.py pack"""
import sys, os, math, random
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); A = H + '/../web/public/assets/'; T = os.environ.get('TMPDIR', '/tmp') + '/mitti_'
NAMES = ['mango', 'neem', 'banyan', 'bush', 'grass', 'rice', 'pads', 'hedge']

def scene(res, ortho, alpha=True, sun=(.5, -.35, 2.4), sp=40):
    import bpy
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = sp; s.cycles.use_denoising = False; s.cycles.max_bounces = 4
    s.render.resolution_x = s.render.resolution_y = res; s.render.film_transparent = alpha; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.85, .93, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .85
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.type = 'ORTHO'; c.data.ortho_scale = ortho; c.location = (0, 0, 8); s.collection.objects.link(c); s.camera = c
    l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 2.6; l.data.angle = .09; l.data.color = (1, .95, .84); l.rotation_euler = (sun[1], sun[0], 0); s.collection.objects.link(l); return s

def build(V, F, C, rough=.45, trans=.35):
    import bpy
    me = bpy.data.meshes.new('m'); me.from_pydata([tuple(map(float, v)) for v in V], [], F); a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(V), 4), np.float32); c[:, :3] = C; a.data.foreach_set('color', c.ravel()); me.polygons.foreach_set('use_smooth', [True] * len(F))
    m = bpy.data.materials.new('m'); m.use_nodes = True; n = m.node_tree; v = n.nodes.new('ShaderNodeVertexColor'); v.layer_name = 'Col'; p = n.nodes['Principled BSDF']; n.links.new(v.outputs[0], p.inputs['Base Color']); p.inputs['Roughness'].default_value = rough
    if trans:
        t = n.nodes.new('ShaderNodeBsdfTranslucent'); n.links.new(v.outputs[0], t.inputs[0]); x = n.nodes.new('ShaderNodeMixShader'); x.inputs[0].default_value = trans; n.links.new(p.outputs[0], x.inputs[1]); n.links.new(t.outputs[0], x.inputs[2]); n.links.new(x.outputs[0], n.nodes['Material Output'].inputs[0])
    me.materials.append(m); o = bpy.data.objects.new('o', me); bpy.context.scene.collection.objects.link(o); return o

def leaf(V, F, C, p, d, up, L, w, col, tip=1.6, fold=.22, droop=.35, seg=6):
    """One leaf: tapered blade with a paler midrib, folded along it and drooping."""
    d = d / np.linalg.norm(d); s = np.cross(d, up); s /= np.linalg.norm(s) + 1e-9; u = np.cross(s, d); b = len(V)
    for j in range(seg + 1):
        t = j / seg; hw = w * math.sin(math.pi * min(1, t ** .8 * .98 + .02)) ** .9 * (1 - t ** (tip * 2) * .55); c = p + d * L * t - np.array([0, 0, 1]) * L * droop * t * t
        for k, x in enumerate((-1, -.12, .12, 1)): V.append(c + s * hw * x + u * hw * abs(x) * fold); C.append(np.array(col) * (.86 + .16 * math.sin(t * 40)) if k in (0, 3) else np.array(col) * 1.25 + [.03, .035, .01])
    for j in range(seg):
        for k in range(3): F.append((b + j * 4 + k, b + j * 4 + k + 1, b + j * 4 + k + 5, b + j * 4 + k + 4))

def sprig(kind, r):
    V, F, C = [], [], []; UP = np.array([0, 0, 1.]); g = lambda *c: np.array(r.choice(c)) * r.uniform(.72, 1.25)
    def flower(p, R, c, n=5):
        b = len(V); V.append(p + UP * .035); C.append((.95, .55, .06))
        for i in range(n * 4):
            a = i / (n * 4) * 6.2832; q = R * (.35 + .65 * abs(math.sin(a * n / 2)) ** .6); V.append(p + np.array([math.cos(a) * q, math.sin(a) * q, .02 + .02 * math.sin(a * n)])); C.append(np.array(c) * r.uniform(.85, 1.1))
        F.extend((b, b + 1 + i, b + 1 + (i + 1) % (n * 4)) for i in range(n * 4))
    if kind in ('mango', 'banyan', 'bush', 'hedge'):
        n, L, w, cols = dict(mango=(150, .40, .050, [(.045, .15, .018), (.08, .22, .028), (.13, .30, .035), (.24, .33, .05)]), banyan=(170, .24, .072, [(.03, .115, .02), (.055, .17, .028), (.10, .24, .035)]), bush=(200, .20, .055, [(.05, .17, .02), (.10, .27, .03), (.19, .38, .05)]), hedge=(200, .17, .058, [(.035, .13, .02), (.07, .20, .03), (.12, .28, .04)]))[kind]
        for i in range(n):                          # rosettes of leaves at several depths, denser in the middle
            rad = .74 * math.sqrt(r.random()); a = r.random() * 6.283; ctr = np.array([rad * math.cos(a), rad * math.sin(a), (1 - rad) * .7 + r.uniform(-.5, .1)])
            q = r.random() * 6.283 if rad < .3 else a + r.uniform(-1.3, 1.3); d = np.array([math.cos(q), math.sin(q), r.uniform(-.25, .45)]); leaf(V, F, C, ctr, d, UP + np.array([r.uniform(-.5, .5), r.uniform(-.5, .5), 0]), L * r.uniform(.7, 1.15), w * r.uniform(.8, 1.15), g(*cols))
        if kind in ('bush', 'hedge'):
            for _ in range(26 if kind == 'bush' else 13): rad = .8 * math.sqrt(r.random()); a = r.random() * 6.283; flower(np.array([rad * math.cos(a), rad * math.sin(a), .95]), r.uniform(.035, .06) if kind == 'bush' else r.uniform(.07, .10), r.choice([(.95, .62, .04), (.95, .34, .03), (.80, .05, .04)]) if kind == 'bush' else (.78, .02, .05))
    elif kind == 'neem':
        for i in range(62):
            rad = .62 * math.sqrt(r.random()); a = r.random() * 6.283; p = np.array([rad * math.cos(a), rad * math.sin(a), r.uniform(-.5, .6)]); q = a + r.uniform(-1.2, 1.2); d = np.array([math.cos(q), math.sin(q), r.uniform(-.1, .3)]); sd = np.cross(d, UP); L = r.uniform(.38, .55); col = g((.07, .20, .025), (.12, .29, .035), (.20, .38, .05))
            for k in range(9):
                t = k / 8; c = p + d * L * t - UP * .16 * t * t
                for s in ((-1, 1) if k < 8 else (0,)): leaf(V, F, C, c, d * (.55 if s else 1) + sd * s * .9, UP, .125 * (1 - .3 * t), .020, col * r.uniform(.85, 1.15), seg=3)
    elif kind in ('grass', 'rice'):
        for i in range(120 if kind == 'grass' else 95):   # seen from the side: y is up in the picture
            x = r.gauss(0, .38); x = max(-.8, min(.8, x)); lean = x * .5 + r.gauss(0, .22); L = r.uniform(.5, 1.75) * (1 - abs(x) * .45); col = g((.10, .23, .03), (.17, .33, .04), (.30, .40, .07)) if kind == 'grass' else g((.13, .32, .035), (.22, .45, .05), (.34, .50, .07)); b = len(V); sg = 6; w = r.uniform(.011, .020); z = r.uniform(-1, 1)
            for j in range(sg + 1): t = j / sg; c = np.array([x + lean * L * t * t, -.98 + L * t * (1 - .18 * abs(lean) * t), z]); V += [c - [w * (1 - t * .92), 0, 0], c + [w * (1 - t * .92), 0, .012]]; C += [col * (.45 + .75 * t)] * 2
            F += [(b + 2 * j, b + 2 * j + 1, b + 2 * j + 3, b + 2 * j + 2) for j in range(sg)]
            if kind == 'rice' and i % 3 == 0:
                for k in range(10): c = np.array(V[-1]) + [math.copysign(.012 * k, lean), .02 - .007 * k * k * .5, .02]; leaf(V, F, C, c, np.array([lean, -.6, 0]), UP, .05, .011, (.72, .52, .14), seg=2)
    elif kind == 'pads':
        done = []
        for i in range(900):
            R = r.uniform(.05, .135); a = r.random() * 6.283; q = .86 * math.sqrt(r.random()); x, y = q * math.cos(a), q * math.sin(a)
            if any((x - m) ** 2 + (y - n) ** 2 < ((R + k) * .93) ** 2 for m, n, k in done): continue
            done.append((x, y, R)); n0 = r.random() * 6.283; b = len(V); col = g((.09, .24, .03), (.16, .33, .04), (.27, .42, .06)); V.append((x, y, .02)); C.append(col * 1.3)
            for k in range(25): t = n0 + .16 + k / 24 * 5.96; V.append((x + R * math.cos(t), y + R * math.sin(t), .03 + .012 * math.sin(t * 5))); C.append(col * (1.12 if k % 3 else .8))
            F += [(b, b + 1 + k, b + 2 + k) for k in range(24)]
    return V, F, C

def noise(n, beta, seed, stretch=1):   # seamless coloured noise, 0..1
    q = np.random.default_rng(seed); f = np.fft.fftfreq(n) * n; k = np.hypot(f[:, None], f[None] * stretch); k[0, 0] = 1; s = np.fft.fft2(q.standard_normal((n, n))) / k ** beta; s[0, 0] = 0; a = np.fft.ifft2(s).real; a = (a - a.mean()) / a.std(); return np.clip(a * .22 + .5, 0, 1)

if __name__ == '__main__':
    k = sys.argv[1]
    if k in NAMES:
        import bpy
        r = random.Random(NAMES.index(k) + 3); side = k in ('grass', 'rice'); s = scene(512, 2.04, sun=(.6, -.5, 0) if not side else (.3, -.9, 0)); build(*sprig(k, r), rough=.42 if k != 'grass' else .6, trans=.3 if k != 'pads' else .1); s.render.filepath = T + k + '.png'; bpy.ops.render.render(write_still=True)
    elif k == 'soil':
        import bpy
        r = random.Random(5); s = scene(1024, 2, sun=(.75, -.55, 0), sp=32); V, F, C = [], [], []
        def wrap(p, R, f):
            for i in (-2, 0, 2):
                for j in (-2, 0, 2):
                    if abs(p[0] + i) < 1 + R and abs(p[1] + j) < 1 + R: f(np.array([p[0] + i, p[1] + j, 0.]))
        for i in range(1500):                       # pebbles
            R = r.uniform(.003, .009) if i > 170 else r.uniform(.011, .026); q = r.random() * 6.28; e = r.uniform(.6, 1); col = np.array(r.choice([(.40, .30, .21), (.30, .24, .19), (.50, .41, .31), (.36, .23, .15)])) * r.uniform(.8, 1.15); sd = r.random() * 9; P = (r.uniform(-1, 1), r.uniform(-1, 1))
            def f(c):
                b = len(V)
                for j in range(5):
                    for m in range(9): a = m / 9 * 6.283; h = j / 4 * math.pi / 2; w = R * math.cos(h) * (1 + .18 * math.sin(a * 2 + sd) + .1 * math.sin(a * 3 + sd)); x, y = w * math.cos(a), w * e * math.sin(a); V.append(c + [x * math.cos(q) - y * math.sin(q), x * math.sin(q) + y * math.cos(q), R * .6 * math.sin(h)]); C.append(col)
                F.extend((b + j * 9 + m, b + j * 9 + (m + 1) % 9, b + j * 9 + 9 + (m + 1) % 9, b + j * 9 + 9 + m) for j in range(4) for m in range(9))
            wrap(P, R, f)
        for i in range(34):                         # dry leaves and straw
            q = r.random() * 6.28; P = (r.uniform(-1, 1), r.uniform(-1, 1)); L = r.uniform(.05, .11); col = np.array(r.choice([(.42, .24, .09), (.55, .38, .15), (.30, .17, .08), (.36, .34, .10)])); wrap(P, .12, lambda c: leaf(V, F, C, c + [0, 0, .012], np.array([math.cos(q), math.sin(q), .05]), np.array([0, .2, 1.]), L, L * .2, col, droop=0, fold=.4))
        for i in range(90):
            q = r.random() * 6.28; P = (r.uniform(-1, 1), r.uniform(-1, 1)); L = r.uniform(.04, .16); wrap(P, .16, lambda c: leaf(V, F, C, c + [0, 0, .006], np.array([math.cos(q), math.sin(q), 0]), np.array([0, 0, 1.]), L, .0028, (.62, .48, .25), droop=0, seg=2))
        build(V, F, C, .8, 0); import bpy as B; bpy.ops.mesh.primitive_plane_add(size=6); pl = bpy.context.object; pl.is_shadow_catcher = True; s.render.filepath = T + 'soil.png'; bpy.ops.render.render(write_still=True)
    elif k == 'turf':
        import bpy
        r = random.Random(8); s = scene(1024, 2, sun=(.7, -.5, 0), sp=20); V, F, C = [], [], []; nm = noise(256, 1.5, 4)
        def blade(p, a, L, w, col, h): d = np.array([math.cos(a), math.sin(a), 0]); q = np.array([-d[1], d[0], 0]); b = len(V); V.extend([p - q * w, p + q * w, p + d * L * .55 + q * w * .8 + [0, 0, h], p + d * L + [0, 0, h * .7], p + d * L * .55 - q * w * .8 + [0, 0, h]]); C.extend([col * .35, col * .35, col * .9, col * 1.25, col * .9]); F.append((b, b + 1, b + 2, b + 3, b + 4))
        for i in range(30000):
            x, y = r.uniform(-1, 1), r.uniform(-1, 1); m = nm[int((y + 1) * 127.9), int((x + 1) * 127.9)]
            if m < .40 and r.random() < .55: continue
            col = np.array(r.choice([(.10, .22, .03), (.16, .30, .04), (.24, .36, .055), (.36, .36, .10)])) * r.uniform(.75, 1.2); a, L, w, h = r.random() * 6.28, r.uniform(.04, .10), r.uniform(.0028, .005), r.uniform(.01, .06)
            for ii in (-2, 0, 2):
                for jj in (-2, 0, 2):
                    if abs(x + ii) < 1.1 and abs(y + jj) < 1.1: blade(np.array([x + ii, y + jj, r.uniform(0, .02)]), a, L, w, col, h)
        build(V, F, C, .55, .25); s.render.filepath = T + 'turf.png'; bpy.ops.render.render(write_still=True)
    else:
        from PIL import Image
        def bleed(a):                                # spread leaf colour under the transparent edge so mipmaps stay green
            c, m = a[..., :3].astype(float), a[..., 3:].astype(float) / 255; num, den = c * m, m.copy(); out = c.copy(); have = m[..., 0] > .5
            for _ in range(9):
                n2 = sum(np.roll(num, s, ax) for s in (-1, 1) for ax in (0, 1)) + num; d2 = sum(np.roll(den, s, ax) for s in (-1, 1) for ax in (0, 1)) + den; num, den = n2 / 5, d2 / 5; f = num / np.maximum(den, 1e-5); w = (~have) & (den[..., 0] > 1e-4); out[w] = f[w]; have |= w
            out[~have] = c[a[..., 3] > 128].mean(0); return np.dstack([np.clip(out, 0, 255), a[..., 3]]).astype(np.uint8)
        at = np.zeros((1024, 2048, 4), np.uint8)
        for i, n in enumerate(NAMES): at[i // 4 * 512:i // 4 * 512 + 512, i % 4 * 512:i % 4 * 512 + 512] = bleed(np.array(Image.open(T + n + '.png').convert('RGBA')))
        Image.fromarray(at).save(A + 'leaves.webp', quality=82, exact=True, method=6)
        n1, n2, n3, n4 = noise(1024, 1.7, 1), noise(1024, 1.0, 2), noise(1024, .35, 3), noise(1024, 1.35, 6); h = n1 * .5 + n2 * .35 + n3 * .15; sh = (np.roll(h, (3, 3), (0, 1)) - h) * 2.2; base = np.array([176, 137, 99.]) * (.80 + .30 * n4[..., None] + .22 * (n2[..., None] - .5) + .16 * (n3[..., None] - .5) + sh[..., None])
        o = np.array(Image.open(T + 'soil.png').convert('RGBA')).astype(float); al = o[..., 3:] / 255; Image.fromarray(np.clip(base * (1 - al) + o[..., :3] * al, 0, 255).astype(np.uint8)).save(A + 'soil.webp', quality=80)
        o = np.array(Image.open(T + 'turf.png').convert('RGBA')).astype(float); al = o[..., 3:] / 255; Image.fromarray(np.clip(base * .42 * (1 - al) + o[..., :3] * al, 0, 255).astype(np.uint8)).save(A + 'turf.webp', quality=78)
