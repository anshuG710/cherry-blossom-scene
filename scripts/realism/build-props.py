"""Pack photoscanned objects into one atlas and one binary: reduced geometry at two levels of detail, collision boxes, shared textures.

  python -I scripts/realism/build-props.py <folder from fetch-models.py>      needs numpy, pillow, scipy and bpy

models.json names the slots. A slot takes <folder>/<slot>/*.glb if there is one (say, a Rodin export), otherwise the Poly Haven model in "from".
objects-color.webp: base colour, metalness in alpha. objects-surface.webp: normal x, normal y, roughness, occlusion in alpha.
props.bin holds Int16x3 position (scaled), Int8x4 normal, Uint16x2 uv and Uint16 indices per level; props.json the offsets and boxes.
"""
import json, math, pathlib, re, sys
import bpy, numpy as np
from mathutils import Matrix
from PIL import Image
from scipy.spatial import ConvexHull
HERE = pathlib.Path(__file__).resolve().parent; OUT = HERE.parents[1] / 'src/assets/real'; SRC = pathlib.Path(sys.argv[1]).resolve(); SLOTS = json.loads((HERE / 'models.json').read_text()); PAD = 6
blob, table = bytearray(), {}
def put(a):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(np.ascontiguousarray(a).tobytes()); return at

def picture(socket):                                              # follow the wires back from a shader input to its image
    todo = [l.from_node for l in socket.links]
    while todo:
        n = todo.pop(0)
        if n.type == 'TEX_IMAGE' and n.image: return n.image
        todo += [l.from_node for i in n.inputs for l in i.links]
def pixels(image, side, linear=False):
    w, h = image.size; a = np.empty(w * h * 4, np.float32); image.colorspace_settings.name = 'Non-Color'; image.pixels.foreach_get(a); a = (a.reshape(h, w, 4)[::-1] * 255).round().clip(0, 255).astype(np.uint8)
    return np.asarray(Image.fromarray(a, 'RGBA').convert('RGB').resize((side, side), Image.LANCZOS), np.float32)
def load(slot, spec):
    bpy.ops.wm.read_factory_settings(use_empty=True); own = sorted((SRC / slot).glob('*.glb')) if (SRC / slot).is_dir() and slot != spec['from'] else []
    bpy.ops.import_scene.gltf(filepath=str(own[0] if own else SRC / spec['from'] / f"{spec['from']}.gltf")); objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.uv_layers]
    if not own: objs = [o for o in objs if not (spec.get('skip') and re.search(spec['skip'], o.name)) and not (spec.get('keep') and not re.search(spec['keep'], o.name))]
    assert objs, slot; mat = next(m for o in objs for m in o.data.materials if m and picture(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])); good = {m.name for o in objs for m in o.data.materials if m and picture(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])}
    for o in objs:
        me = o.data; bad = [p.index for p in me.polygons if me.materials[p.material_index].name not in good]
        if bad: 
            import bmesh; b = bmesh.new(); b.from_mesh(me); b.faces.ensure_lookup_table(); bmesh.ops.delete(b, geom=[b.faces[i] for i in bad], context='FACES'); b.to_mesh(me); b.free()
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]; bpy.context.view_layer.objects.active = objs[0]
    for o in objs: o.data = o.data.copy()
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.data.transform(o.matrix_world); o.matrix_world = Matrix(); return o, mat
def level(o, target, spec, frame):
    # Scans come split along their seams. Welding them lets the simplifier work across, but not on every mesh: keep whichever gets closer.
    import bmesh; tries = []
    for weld in (True, False):
        c = o.copy(); c.data = o.data.copy(); bpy.context.collection.objects.link(c)
        if weld: b = bmesh.new(); b.from_mesh(c.data); bmesh.ops.remove_doubles(b, verts=b.verts, dist=2e-5); b.to_mesh(c.data); b.free()
        tries.append(reduce(c, target, spec, frame))
        if len(tries[-1][0]) / 3 < target * 1.12: break
    return min(tries, key=lambda t: len(t[0]))
def reduce(o, target, spec, frame):
    for m in list(o.modifiers): o.modifiers.remove(m)
    count = sum(len(p.vertices) - 2 for p in o.data.polygons); t = o.modifiers.new('t', 'TRIANGULATE')
    if target < count: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = target / count; d.use_collapse_triangulate = True
    ev = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = ev.to_mesh(); me.calc_loop_triangles(); n = len(me.vertices); v = np.empty(n * 3); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3); L = np.empty(len(me.loops), np.int64); me.loops.foreach_get('vertex_index', L)
    uv = np.empty(len(me.loops) * 2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); T = np.empty(len(me.loop_triangles) * 3, np.int64); me.loop_triangles.foreach_get('loops', T); T = T.reshape(-1, 3)
    p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1); a, b, c = (p[L[T[:, i]]] for i in range(3)); fn = np.cross(b - a, c - a); area = np.linalg.norm(fn, axis=1, keepdims=True); ok = area[:, 0] > 1e-10; T, fn, area = T[ok], fn[ok], area[ok]; unit = fn / area
    # Smooth where faces meet gently, sharp where they do not: average only neighbours within 50 degrees.
    nrm = np.zeros((len(T), 3, 3)); order = np.argsort(L[T].ravel(), kind='stable'); flat = L[T].ravel()[order]; cut = np.flatnonzero(np.diff(flat)) + 1; lim = math.cos(math.radians(spec.get('crease', 50)))
    for g in np.split(order, cut): f = g // 3; w = unit[f] @ unit[f].T > lim; nrm[f, g % 3] = w @ fn[f]
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True) + 1e-12; P, N, U = p[L[T]].reshape(-1, 3), nrm.reshape(-1, 3), uv[T].reshape(-1, 2); ev.to_mesh_clear(); return frame(P, N) + (U,)
def framer(o, spec):
    M = np.eye(3)
    for k, deg in enumerate(spec.get('turn', [0, 0, 0])): a = math.radians(deg); c, s = math.cos(a), math.sin(a); i, j = [(1, 2), (2, 0), (0, 1)][k]; R = np.eye(3); R[i, i] = c; R[i, j] = -s; R[j, i] = s; R[j, j] = c; M = R @ M
    v = np.empty(len(o.data.vertices) * 3); o.data.vertices.foreach_get('co', v); v = v.reshape(-1, 3); p = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) @ M.T * spec.get('scale', 1); lo, hi = p.min(0), p.max(0); mid = (lo + hi) / 2; mid[1] = lo[1]
    if spec.get('origin') == 'grip': top = p[p[:, 1] > lo[1] + (hi[1] - lo[1]) * .6]; mid = np.array([np.median(top[:, 0]), lo[1], np.median(top[:, 2])])
    def frame(P, N):
        P = P @ M.T * spec.get('scale', 1) - mid; N = N @ M.T
        if spec.get('bend'):                                       # a hoe is a spade whose blade was bent forward
            y0, deg = spec['bend']; t = np.clip((y0 + .05 - P[:, 1]) / .10, 0, 1); a = np.radians(deg) * t; q = P - [0, y0, 0]; c, s = np.cos(a), np.sin(a); low = P[:, 1] < y0 + .05; r = np.stack([q[:, 0], q[:, 1] * c - q[:, 2] * s, q[:, 1] * s + q[:, 2] * c], 1); P = np.where(low[:, None], r + [0, y0, 0], P); P = P - [0, y0 - .02, 0]; N = np.stack([N[:, 0], N[:, 1] * c - N[:, 2] * s, N[:, 1] * s + N[:, 2] * c], 1)
        return P, N
    return frame
def pack(P, N, U, box):
    x0, y0, side, W, H = box; inner = side - 2 * PAD; U = np.clip(U, 0, 1); uv = np.stack([(x0 + PAD + U[:, 0] * inner) / W, 1 - (y0 + PAD + (1 - U[:, 1]) * inner) / H], 1); size = float(np.abs(P).max()); key = np.concatenate([np.round(P / size * 32767), np.round(N * 100), np.round(uv * 65535)], 1).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel(); order = np.argsort(np.argsort(first)); first = np.sort(first); idx = order[inv].astype(np.uint16); assert len(first) < 65536
    n4 = np.concatenate([N[first], N[first][:, :1] * 0], 1); return dict(size=round(size, 5), vertices=len(first), indices=len(idx), position=put((P[first] / size * 32767).round().astype(np.int16)), normal=put((n4 * 127).round().astype(np.int8)), uv=put((uv[first] * 65535).round().astype(np.uint16)), index=put(idx))

# ── Tiles: tallest first, along shelves ──
tiles = {}
for s, v in SLOTS.items(): tiles.setdefault(v.get('share', s), v['tile'])
tiles['firewood'] = 512; W = 3072; x = y = row = 0; spot = {}
for name, side in sorted(tiles.items(), key=lambda t: -t[1]):
    if x + side > W: x = 0; y += row; row = 0
    spot[name] = (x, y, side); x += side; row = max(row, side)
H = math.ceil((y + row) / 256) * 256; C = np.zeros((H, W, 4), np.uint8); S = np.zeros((H, W, 4), np.uint8); S[..., :2] = 128; S[..., 2] = 200; S[..., 3] = 255; print('atlas', W, H)
def lay(name, col, nor, rough, metal, ao):
    x0, y0, side = spot[name]; grow = lambda a: np.pad(a, ((PAD, PAD), (PAD, PAD)) + ((0, 0),) * (a.ndim - 2), 'edge').clip(0, 255).round().astype(np.uint8); b = (slice(y0, y0 + side), slice(x0, x0 + side)); C[b] = np.dstack([grow(col), grow(metal)]); S[b] = np.dstack([grow(nor[..., :2]), grow(rough), grow(ao)])
done = set()
for slot, spec in SLOTS.items():
    o, mat = load(slot, spec); name = spec.get('share', slot); side = spot[name][2] - 2 * PAD
    if name not in done:
        done.add(name); b = mat.node_tree.nodes['Principled BSDF']; flat = lambda v: np.full((side, side), v, np.float32); col = pixels(picture(b.inputs['Base Color']), side); ni, ri = picture(b.inputs['Normal']), picture(b.inputs['Roughness']); nor = pixels(ni, side) if ni else np.full((side, side, 3), 128.); arm = pixels(ri, side) if ri else None; packed = ri and 'arm' in ri.name.lower()
        lay(name, col, nor, flat(b.inputs['Roughness'].default_value * 255) if arm is None else arm[..., 1], flat(b.inputs['Metallic'].default_value * 255) if arm is None or not b.inputs['Metallic'].links else arm[..., 2], arm[..., 0] if packed else flat(255))
    frame = framer(o, spec); near = level(o, spec['near'], spec, frame); far = level(o, spec['far'], spec, frame); P = near[0]; hull = P[:, [0, 2]][ConvexHull(P[:, [0, 2]]).vertices]; keep = np.linspace(0, len(hull) - 1, min(12, len(hull))).astype(int)
    table[slot] = dict(near=pack(*near, (*spot[name], W, H)), far=pack(*far, (*spot[name], W, H)), box=[round(float(q), 3) for q in (*P.min(0), *P.max(0))], hull=[[round(float(q), 3) for q in h] for h in hull[keep]])
    print(slot, table[slot]['near']['indices'] // 3, table[slot]['far']['indices'] // 3, [round(b - a, 2) for a, b in zip(table[slot]['box'][:3], table[slot]['box'][3:])], flush=True)

# ── Firewood: split logs, bark from the project's own scan, faces from planed timber, rings on the ends ──
side = 512 - 2 * PAD; tex = lambda n, size, at=(0, 0): np.asarray(Image.open(OUT / f'{n}.webp').convert('RGB').resize((size, size), Image.LANCZOS), np.float32); half = side // 2; third = round(side * .36)
col = np.zeros((side, side, 3), np.float32); nor = np.full((side, side, 3), 128., np.float32); rough = np.full((side, side), 226., np.float32); bark, barkN, face, faceN = tex('bark-color', side), tex('bark-normal', side), tex('hinoki-color', side), tex('hinoki-normal', side); rng = np.random.default_rng(4)
col[:, :half] = bark[:, :half] * [.98, .92, .86]; nor[:, :half] = barkN[:, :half]; grey = np.linspace(.78, 1.04, side - third)[:, None, None]; col[:side - third, half:] = face[:side - third, :side - half] * [.86, .80, .70] * grey; nor[:side - third, half:] = 128 + (faceN[:side - third, :side - half] - 128) * 1.9
yy, xx = np.mgrid[0:third, 0:side - half] / third; yy = yy - .5; xx = xx - (side - half) / third / 2; r = np.hypot(xx * 1.0, yy) * 2; ang = np.arctan2(yy, xx); wob = r + .035 * np.sin(ang * 3 + 1) + .02 * np.sin(ang * 7); ring = .5 + .5 * np.sin(wob * 64 + 2 * np.sin(wob * 9)); crack = np.zeros_like(r)
for k in range(9): a = rng.random() * 6.28; w = .012 + .02 * rng.random(); crack = np.maximum(crack, np.exp(-(np.angle(np.exp(1j * (ang - a - .12 * np.sin(r * 9 + k)))) * r / w) ** 2) * (r > .12 + .3 * rng.random()))
base = np.array([184, 146, 98.]) * (.74 + .18 * ring[..., None]) * (1 - .22 * np.clip(r - .35, 0, 1)[..., None]) + rng.normal(0, 7, (*r.shape, 1)); col[side - third:, half:] = base * (1 - .72 * crack[..., None]); lay('firewood', col, nor, rough, np.zeros((side, side), np.float32), np.full((side, side), 255., np.float32))
def log(kind, R, length, seed):
    g = np.random.default_rng(seed); span = {'quarter': 1.62, 'half': math.pi, 'round': 2 * math.pi}[kind]; arc = {'quarter': 5, 'half': 7, 'round': 10}[kind]; rings = 5; tri = []; ph = g.random(6) * 6.28
    def at(i, j): a = span * i / arc - span / 2; z = (j / (rings - 1) - .5) * length; q = R * (1 + .07 * math.sin(a * 2 + ph[0] + z * 3) + .05 * math.sin(a * 5 + ph[1]) + .03 * math.sin(z * 14 + ph[2])); return np.array([math.sin(a) * q + .012 * math.sin(z * 6 + ph[3]), math.cos(a) * q - (R * .5 if kind != 'round' else 0) + .01 * math.sin(z * 5 + ph[4]), z])
    mid = lambda j: np.array([.006 * math.sin(j * 2 + ph[5]), -(R * .5 if kind != 'round' else 0) + .006 * math.sin(j * 3), (j / (rings - 1) - .5) * length]); quad = lambda a, b, c, d: tri.extend([(a, b, c), (a, c, d)])
    for i in range(arc):
        for j in range(rings - 1): u = lambda q, w: (.01 + .47 * q / arc, .02 + .96 * w / (rings - 1)); quad((at(i, j), u(i, j)), (at(i + 1, j), u(i + 1, j)), (at(i + 1, j + 1), u(i + 1, j + 1)), (at(i, j + 1), u(i, j + 1)))
    if kind != 'round':
        for e, i, k in ((0, 0, 0.), (1, arc, .24)):
            for j in range(rings - 1):
                v = lambda w: .38 + .60 * w / (rings - 1); a, b, c, d = (at(i, j), (.51 + k + .23, v(j))), (at(i, j + 1), (.51 + k + .23, v(j + 1))), (mid(j + 1), (.51 + k, v(j + 1))), (mid(j), (.51 + k, v(j))); quad(a, b, c, d) if e == 0 else quad(d, c, b, a)
    for j, s in ((0, 0), (rings - 1, 1)):
        m = mid(j); f = lambda p: (.75 + (p[0]) / R * .115, .18 + (p[1] - m[1]) / R * .165)
        for i in range(arc): a, b = at(i, j), at(i + 1, j); q = [(m, f(m)), (b, f(b)), (a, f(a))]; tri.append(tuple(q if not s else q[::-1]))
    P = np.array([v[0] for t in tri for v in t]); U = np.array([v[1] for t in tri for v in t]); fn = np.repeat(np.cross(P[1::3] - P[::3], P[2::3] - P[::3]), 3, 0); fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12; N = fn.copy(); keys = np.round(P, 4)
    for k in np.unique(keys, axis=0): g2 = np.flatnonzero((keys == k).all(1)); w = fn[g2] @ fn[g2].T > .72; q = w @ fn[g2]; N[g2] = q / np.linalg.norm(q, axis=1, keepdims=True)
    return P, N, U
for slot, a in {'log-a': ('quarter', .115, .42, 1), 'log-b': ('quarter', .10, .40, 2), 'log-c': ('half', .075, .41, 3), 'log-d': ('round', .055, .43, 4), 'log-long': ('round', .10, 1.9, 5)}.items(): m = log(*a); b = [round(float(q), 3) for q in (*m[0].min(0), *m[0].max(0))]; d = pack(*m, (*spot['firewood'], W, H)); table[slot] = dict(near=d, far=d, box=b, hull=[[b[0], b[2]], [b[3], b[2]], [b[3], b[5]], [b[0], b[5]]])
(OUT / 'props.bin').write_bytes(blob); (OUT / 'props.json').write_text(json.dumps(table)); Image.fromarray(C, 'RGBA').save(OUT / 'objects-color.webp', quality=84, method=5, exact=True, alpha_quality=60); Image.fromarray(S, 'RGBA').save(OUT / 'objects-surface.webp', quality=88, method=5, exact=True, alpha_quality=60)
L = OUT / 'lite'; fit = lambda a, q, n: Image.merge('RGBA', [c.resize((W * 3 // 8, H * 3 // 8), Image.LANCZOS) for c in Image.fromarray(a, 'RGBA').split()]).save(L / n, quality=q, method=6, exact=True, alpha_quality=50); fit(C, 78, 'objects-color.webp'); fit(S, 78, 'objects-surface.webp')
print(len(blob) // 1024, 'KB geometry;', *[f'{(OUT / n).stat().st_size // 1024} KB {n}' for n in ('objects-color.webp', 'objects-surface.webp', 'lite/objects-color.webp', 'lite/objects-surface.webp')])
