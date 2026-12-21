"""Render CC0 Poly Haven tree scans to 8-angle cards (albedo+alpha, view normal+occlusion) with Cycles.

  python scripts/realism/render-impostors.py <models_dir> <out_dir> <model> <object suffix or -> <cell_w> <cell_h> [sat] [light]
Needs `pip install bpy`. pack-impostors.py turns the frames into the web atlases.
"""
import bpy, json, math, sys
from mathutils import Vector, Matrix
root, out, model, suffix, cw, ch = sys.argv[1:7]; cw, ch = int(cw), int(ch)
VIEWS, TILT = 8, math.radians(9)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=f'{root}/{model}/{model}.gltf')
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
tree = next(o for o in meshes if suffix == '-' or f'_{suffix}_LOD0' in o.name)
for o in list(bpy.data.objects):
    if o is not tree: bpy.data.objects.remove(o, do_unlink=True)
tree.parent = None; tree.rotation_mode = 'XYZ'; tree.matrix_world = Matrix(); tree.location = (0, 0, 0)
co = [tree.matrix_world @ Vector(c) for c in tree.bound_box]
low, high = min(c.z for c in co), max(c.z for c in co)
import numpy as np
v = np.empty(len(tree.data.vertices) * 3, np.float32); tree.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
radius = float(np.percentile(np.hypot(v[:, 0], v[:, 1]), 99.95))
height = high - max(low, -.15)
scene = bpy.context.scene; scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.cycles.samples = 16
scene.cycles.use_denoising = False; scene.cycles.max_bounces = 0; scene.cycles.transparent_max_bounces = 24; scene.cycles.pixel_filter_type = 'BOX'
scene.render.film_transparent = True; scene.view_settings.view_transform = 'Raw'; scene.render.threads_mode = 'FIXED'; scene.render.threads = 2
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = 'PNG'; scene.render.image_settings.color_mode = 'RGBA'; scene.render.image_settings.color_depth = '8'
scene.render.resolution_x, scene.render.resolution_y = cw, ch
span = max(height * 1.03, radius * 2.06 * ch / cw)            # world height covered by a cell
cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = span * max(1, cw / ch) if cw >= ch else span; cam.clip_end = 500
rig = bpy.data.objects.new('c', cam); scene.collection.objects.link(rig); scene.camera = rig
aim = Vector((0, 0, max(low, -.15) + span / 2 - span * .01))
rig.location = aim + Vector((0, -math.cos(TILT) * 90, math.sin(TILT) * 90)); rig.rotation_euler = (math.pi / 2 - TILT, 0, 0)

def rewire(mode):
    for m in tree.data.materials:
        nt = m.node_tree; N, L = nt.nodes, nt.links
        b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); o = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
        e = N.get('Bake') or N.new('ShaderNodeEmission'); e.name = 'Bake'
        if mode == 'color':
            if b.inputs['Base Color'].links: L.new(b.inputs['Base Color'].links[0].from_socket, e.inputs['Color'])
            else: e.inputs['Color'].default_value = b.inputs['Base Color'].default_value
        else:
            geo = N.new('ShaderNodeNewGeometry'); cn = N.new('ShaderNodeVectorTransform'); cn.vector_type = 'NORMAL'; cn.convert_from = 'WORLD'; cn.convert_to = 'CAMERA'
            L.new(geo.outputs['Normal'], cn.inputs[0]); s = N.new('ShaderNodeSeparateXYZ'); L.new(cn.outputs[0], s.inputs[0])
            c = N.new('ShaderNodeCombineXYZ')
            for k in 'XY':
                q = N.new('ShaderNodeMath'); q.operation = 'MULTIPLY_ADD'; q.inputs[1].default_value = .5; q.inputs[2].default_value = .5; L.new(s.outputs[k], q.inputs[0]); L.new(q.outputs[0], c.inputs[k])
            ao = N.new('ShaderNodeAmbientOcclusion'); ao.samples = 8; ao.inputs['Distance'].default_value = height * .13; L.new(ao.outputs['AO'], c.inputs['Z']); L.new(c.outputs[0], e.inputs['Color'])
        mix = N.get('Cut') or N.new('ShaderNodeMixShader'); mix.name = 'Cut'; t = N.get('Hole') or N.new('ShaderNodeBsdfTransparent'); t.name = 'Hole'
        if b.inputs['Alpha'].links: L.new(b.inputs['Alpha'].links[0].from_socket, mix.inputs[0])
        else: mix.inputs[0].default_value = 1
        L.new(t.outputs[0], mix.inputs[1]); L.new(e.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], o.inputs['Surface'])

name = model if suffix == '-' else f'{model}_{suffix}'
for mode in ('color', 'normal'):
    rewire(mode)
    for k in range(VIEWS):
        tree.rotation_euler = (0, 0, -k * 2 * math.pi / VIEWS)
        scene.render.filepath = f'{out}/{name}-{mode}-{k}.png'; bpy.ops.render.render(write_still=True)
json.dump(dict(height=height, span=span, base=.01 + max(0, -max(low, -.15)) / span * 0, aspect=cw / ch), open(f'{out}/{name}.json', 'w'))
print('done', name, 'height', round(height, 2), 'span', round(span, 2))
