"""Decimate the scanned mossy rocks (Poly Haven rock_moss_set_01/02, CC0) into one small buffer and one texture atlas.

  python scripts/realism/build-rocks.py <models_dir>          needs `pip install bpy pillow numpy`

rocks.bin holds, per rock, Int16x3 position (scaled to its radius), Int8x4 normal, Uint16x2 uv and Uint16 index blocks;
rocks.json lists where each block starts.
"""
import json, pathlib, sys
import bpy, numpy as np
from PIL import Image
root = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).resolve().parents[2] / 'src/assets/real'
blob, table = bytearray(), []
def put(a):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(a.tobytes()); return at
for s, name in enumerate(['rock_moss_set_01', 'rock_moss_set_02']):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(root / name / f'{name}.gltf'))
    for o in sorted((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: o.name):
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, 620 / tris)
        me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); me.calc_loop_triangles()
        uv = me.uv_layers.active.data; seen, verts, idx = {}, [], []
        nrm = me.corner_normals
        for t in me.loop_triangles:
            for l, v in zip(t.loops, t.vertices):
                key = (v, round(uv[l].uv[0], 5), round(uv[l].uv[1], 5))
                if key not in seen: seen[key] = len(verts); verts.append((me.vertices[v].co[:], me.vertices[v].normal[:], uv[l].uv[:]))
                idx.append(seen[key])
        p = np.array([v[0] for v in verts]); n = np.array([v[1] for v in verts]); t = np.array([v[2] for v in verts])
        p = np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); n = np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1)      # z-up to y-up
        lo, hi = p.min(0), p.max(0); p -= (lo + hi) / 2 * [1, 0, 1] + [0, lo[1], 0]
        r = float(np.abs(p).max()); t = np.stack([(np.mod(t[:, 0], 1) + s) / 2, np.mod(t[:, 1], 1)], 1)
        table.append(dict(name=o.name, radius=round(r, 4), height=round(float(p[:, 1].max() / r), 3), vertices=len(verts), indices=len(idx),
            position=put((p / r * 32767).astype(np.int16)), normal=put(np.concatenate([n * 127, n[:, :1] * 0], 1).astype(np.int8)),
            uv=put((np.clip(t, 0, 1) * 65535).astype(np.uint16)), index=put(np.array(idx, np.uint16))))
(OUT / 'rocks.bin').write_bytes(blob); (OUT / 'rocks.json').write_text(json.dumps({'rocks': table}))
print(len(table), 'rocks', len(blob) // 1024, 'KB')
def sheet(kind):
    ims = []
    for name in ['rock_moss_set_01', 'rock_moss_set_02']:
        f = next(p for p in sorted((root / name).rglob('*')) if kind in p.name and p.suffix in ('.jpg', '.png')); ims.append(Image.open(f).convert('RGB').resize((1024, 1024), Image.LANCZOS))
    o = Image.new('RGB', (2048, 1024)); o.paste(ims[0], (0, 0)); o.paste(ims[1], (1024, 0)); return o
sheet('diff').save(OUT / 'rocks-color.webp', quality=80, method=6)
n = np.asarray(sheet('nor_gl')).copy(); n[..., 2] = np.asarray(sheet('arm'))[..., 1] if any('arm' in p.name for p in (root / 'rock_moss_set_01').rglob('*')) else 225
Image.fromarray(n).save(OUT / 'rocks-normal.webp', quality=80, method=6)
