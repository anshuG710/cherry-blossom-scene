"""Model cherry flowers and render them to the blossom atlas with Cycles (own work, no photographs).

  python scripts/realism/render-blossoms.py [work_dir]     needs bpy, numpy, pillow
Atlas cells, left to right: open, open (turned), half open, back, bud, loose petal, young leaf, open (pale).
"""
import bpy, math, pathlib, random, sys, tempfile
import numpy as np
from mathutils import Vector, Matrix
from PIL import Image
OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'; WORK = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(); CELL = 256
bpy.ops.wm.read_factory_settings(use_empty=True); scene = bpy.context.scene

def material(name, build):
    m = bpy.data.materials.new(name); m.use_nodes = True; N, L = m.node_tree.nodes, m.node_tree.links; N.clear()
    build(N, L, N.new('ShaderNodeOutputMaterial')); return m
def petal_nodes(tint):
    def build(N, L, out):
        uv = N.new('ShaderNodeUVMap'); s = N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0], s.inputs[0])
        ramp = N.new('ShaderNodeValToRGB'); L.new(s.outputs['Y'], ramp.inputs[0]); e = ramp.color_ramp.elements
        e[0].position, e[0].color = .0, (.62, .10, .24, 1); e[1].position, e[1].color = 1, (.97, .80 * tint, .87 * tint, 1)
        for p, c in ((.13, (.80, .27, .43, 1)), (.36, (.93, .62 * tint, .73 * tint, 1)), (.7, (.96, .76 * tint, .84 * tint, 1))): q = e.new(p); q.color = c
        wave = N.new('ShaderNodeTexWave'); wave.inputs['Scale'].default_value = 5.5; wave.inputs['Distortion'].default_value = 1.6; wave.inputs['Detail'].default_value = 3
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1, .12, 1); L.new(uv.outputs[0], mp.inputs[0]); L.new(mp.outputs[0], wave.inputs[0])
        mix = N.new('ShaderNodeMixRGB'); mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = .05; L.new(ramp.outputs[0], mix.inputs[1]); L.new(wave.outputs[0], mix.inputs[2])
        d = N.new('ShaderNodeBsdfDiffuse'); t = N.new('ShaderNodeBsdfTranslucent'); g = N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .45
        L.new(mix.outputs[0], d.inputs[0]); L.new(mix.outputs[0], t.inputs[0]); a = N.new('ShaderNodeMixShader'); a.inputs[0].default_value = .45; L.new(d.outputs[0], a.inputs[1]); L.new(t.outputs[0], a.inputs[2])
        b = N.new('ShaderNodeMixShader'); b.inputs[0].default_value = .03; L.new(a.outputs[0], b.inputs[1]); L.new(g.outputs[0], b.inputs[2]); L.new(b.outputs[0], out.inputs[0])
    return build
def plain(color, rough=.6):
    def build(N, L, out):
        p = N.new('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = (*color, 1); p.inputs['Roughness'].default_value = rough; L.new(p.outputs[0], out.inputs[0])
    return build
PETAL, PALE = material('petal', petal_nodes(1.0)), material('pale', petal_nodes(1.07)); FIL, ANT = material('filament', plain((.93, .72, .74))), material('anther', plain((.88, .60, .16)))
GREEN, SEPAL, LEAF, BUD = material('stem', plain((.32, .30, .08))), material('sepal', plain((.33, .08, .07))), material('leaf', plain((.33, .24, .055), .4)), material('bud', plain((.86, .33, .50)))

def mesh(name, verts, faces, uv, mat, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); layer = m.uv_layers.new()
    for loop in m.loops: layer.data[loop.index].uv = uv[loop.vertex_index]
    m.materials.append(mat); o = bpy.data.objects.new(name, m); scene.collection.objects.link(o)
    if smooth:
        for p in m.polygons: p.use_smooth = True
    return o
def petal(rnd, cup, mat, length=1.0, width=.92, notch=.13):
    V, UV, F, nu, nv = [], [], [], 18, 22; bend, twist, wob = rnd.uniform(-.06, .10), rnd.uniform(-.10, .10), rnd.uniform(0, 6)
    for j in range(nv + 1):
        t = j / nv; half = width * .54 * math.sin(math.pi * (.045 + .885 * t ** 1.18)) ** .60 * (.34 + .66 * min(1, t * 1.7) ** .8)
        for i in range(nu + 1):
            s = i / nu * 2 - 1; edge = t - (notch * max(0, 1 - abs(s) * 3.4) ** 1.2 + .05 * abs(s) ** 3) * max(0, (t - .72) / .28)
            x = s * half; y = .07 + edge * length; z = cup * edge ** 1.45 + .20 * (s * s) * half * (1.1 - t) + bend * t * t + .014 * math.sin(s * 7 + wob) * t + .02 * math.sin(t * 6 + wob + s * 2) * t
            V.append((x + twist * z, y, z)); UV.append((s * .5 + .5, t))
    for j in range(nv):
        for i in range(nu): a = j * (nu + 1) + i; F.append((a, a + 1, a + nu + 2, a + nu + 1))
    return mesh('petal', V, F, UV, mat)
def tube(points, r, mat):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; s = c.splines.new('POLY'); s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    c.materials.append(mat); o = bpy.data.objects.new('t', c); scene.collection.objects.link(o); return o
def ball(at, r, mat, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=r, location=at); o = bpy.context.object; o.scale = scale; o.data.materials.append(mat)
    for p in o.data.polygons: p.use_smooth = True
    return o
def flower(seed, cup, mat, stamens=24):
    rnd = random.Random(seed); parts = []
    for k in range(5):
        p = petal(rnd, cup + rnd.uniform(-.07, .07), mat, rnd.uniform(.95, 1.05), rnd.uniform(.88, .99)); p.rotation_euler = (0, 0, k * 2 * math.pi / 5 + rnd.uniform(-.07, .07)); p.location.z = .012 * (k % 2) + .006 * k; parts.append(p)
    parts.append(ball((0, 0, .015), .085, SEPAL, (1, 1, .6)))
    for k in range(stamens):
        a = k * 2.399 + rnd.uniform(-.2, .2); r = rnd.uniform(.16, .43); h = rnd.uniform(.26, .46) * (1 if cup < .5 else 1.25)
        tip = (math.cos(a) * r, math.sin(a) * r, h); parts.append(tube([(math.cos(a) * .03, math.sin(a) * .03, .02), (tip[0] * .62, tip[1] * .62, h * .74), tip], .0065, FIL)); parts.append(ball(tip, .026, ANT, (1, 1, .8)))
    parts.append(tube([(0, 0, 0), (.02, 0, .44)], .011, GREEN))
    parts += [tube([(0, 0, 0), (0, 0, -.22)], .055, SEPAL), tube([(0, 0, -.2), (.05, .02, -1.2)], .018, GREEN)]
    for k in range(5):
        a = (k + .5) * 2 * math.pi / 5; parts.append(tube([(math.cos(a) * .04, math.sin(a) * .04, -.03), (math.cos(a) * .30, math.sin(a) * .30, -.03 + cup * .12)], .03, SEPAL))
    return parts
def turn(parts, rx, rz=0, move=(0, 0, 0), scale=1):
    bpy.context.view_layer.update(); M = Matrix.Translation(move) @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Scale(scale, 4)
    for o in parts: o.matrix_world = M @ o.matrix_world

world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True; world.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); world.node_tree.nodes['Background'].inputs[1].default_value = .78
lamp = bpy.data.lights.new('l', 'SUN'); lamp.energy = 1.25; lamp.angle = .7; lo = bpy.data.objects.new('l', lamp); lo.rotation_euler = (.55, .35, 0); scene.collection.objects.link(lo)
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.36; co = bpy.data.objects.new('c', cam); co.location = (0, 0, 20); scene.collection.objects.link(co); scene.camera = co
scene.render.engine = 'CYCLES'; scene.cycles.samples = 28; scene.render.film_transparent = True; scene.view_settings.view_transform = 'Standard'; scene.render.threads_mode = 'FIXED'; scene.render.threads = 2
scene.render.resolution_x = scene.render.resolution_y = CELL * 2; scene.render.image_settings.color_mode = 'RGBA'; fixed = {lo, co}

def bud():
    b = ball((0, .12, 0), .30, BUD, (.82, 1.25, .82)); c = ball((0, -.24, 0), .15, SEPAL, (.9, 1.5, .9)); parts = [b, c, tube([(0, -.4, 0), (.05, -1.1, 0)], .025, GREEN)]
    b2 = ball((.46, .42, .1), .23, BUD, (.8, 1.25, .8)); b2.rotation_euler = (0, 0, -.5); c2 = ball((.33, .16, .1), .12, SEPAL, (.9, 1.4, .9)); return parts + [b2, c2, tube([(.30, .05, .1), (.05, -1.1, 0)], .02, GREEN)]
def leaf():
    V, UV, F = [], [], []
    for j in range(17):
        t = j / 16; half = .36 * math.sin(math.pi * t ** .85) ** .8 * (1 - .25 * t) + .004
        for i in range(9): s = i / 4 - 1; V.append((s * half + .006 * math.sin(t * 90) * s * s, t * 2 - 1, .16 * abs(s) * half * 2 - .3 * (t - .5) ** 2)); UV.append((s, t))
    for j in range(16):
        for i in range(8): a = j * 9 + i; F.append((a, a + 1, a + 10, a + 9))
    return [mesh('leaf', V, F, UV, LEAF)]
SCENES = [lambda: turn(flower(3, .30, PETAL), 0, .3), lambda: turn(flower(8, .42, PETAL), -.32, 1.0), lambda: turn(flower(5, .95, PETAL), -1.02, .5, (0, -.28, 0)), lambda: turn(flower(12, .34, PETAL), math.pi - .30, 0),
          bud, lambda: turn([petal(random.Random(4), .22, PETAL)], .0, 0, (0, -1.02, 0), 1.75), leaf, lambda: turn(flower(21, .22, PALE), .22, 2.1)]
atlas = np.zeros((CELL * 2, CELL * 4, 4), np.float32)
for k, build in enumerate(SCENES):
    for o in list(scene.collection.all_objects):
        if o not in fixed: bpy.data.objects.remove(o, do_unlink=True)
    build(); path = f'{WORK}/blossom-{k}.png'; scene.render.filepath = path; bpy.ops.render.render(write_still=True)
    im = np.asarray(Image.open(path).convert('RGBA').resize((CELL, CELL), Image.LANCZOS)).astype(np.float32) / 255
    y, x = (k // 4) * CELL, (k % 4) * CELL; atlas[y:y + CELL, x:x + CELL] = im
# Bleed colour outwards so mipmaps never pull dark fringes into the petals.
from scipy.ndimage import gaussian_filter
a = atlas[..., 3:]; rgb, fill = atlas[..., :3] * a, np.zeros_like(atlas[..., :3]); done = a > .98; fill[:] = atlas[..., :3]
for s in (1.5, 4, 10, 26):
    w = gaussian_filter(a[..., 0], s)[..., None]; g = np.stack([gaussian_filter(rgb[..., c], s) for c in range(3)], -1) / np.maximum(w, 1e-5); take = (~done) & (w > .004); fill = np.where(take, g, fill); done |= take
Image.fromarray((np.clip(np.concatenate([fill, a], -1), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / 'blossom.webp', quality=88, method=6, exact=True)
Image.alpha_composite(Image.new('RGBA', (CELL * 4, CELL * 2), (70, 100, 80, 255)), Image.fromarray((atlas * 255).astype(np.uint8))).convert('RGB').save(f'{WORK}/blossom-preview.png'); print('ok', (OUT / 'blossom.webp').stat().st_size // 1024, 'KB')
