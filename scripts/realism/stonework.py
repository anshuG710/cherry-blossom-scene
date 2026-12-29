"""What build-nandi.py and build-linga.py share: tools for sculpting with signed distances, and the way from a sculpture to
the files of the site: meshed, reduced, unwrapped onto one sheet, with everything finer than the mesh in a relief map.

Relief map: red and green the normal along u and v, blue how open the spot is to the sky. The normal is measured in the frame
that three.js derives from the slopes of the texture coordinates on the screen, so no tangents need to be stored."""
import pathlib, sys
import bpy, numpy as np
from scipy import ndimage
from skimage.measure import marching_cubes
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from sculpt import OUT, V, ball, cone, rot, smin          # noqa: F401  (handed on)

# ── Sculpting ──
unit = lambda a: a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
smax = lambda a, b, k: -smin(-a, -b, k)
_dice = np.random.default_rng(11).random((48, 48, 48)).astype(np.float32)
def noise(p, scale, seed=0):
    """Smooth noise from -1 to 1, `scale` metres from one bump to the next."""
    return ndimage.map_coordinates(_dice, (p / scale + seed * 7.3).T, order=1, mode='grid-wrap') * 2 - 1
def plate(points, grid=.002, pad=.12):
    """Distance to a closed outline in a plane, looked up from a table."""
    P = np.array(points, float); lo, hi = P.min(0) - pad, P.max(0) + pad; n = np.ceil((hi - lo) / grid).astype(int) + 1
    q = np.stack(np.meshgrid(lo[0] + np.arange(n[0]) * grid, lo[1] + np.arange(n[1]) * grid, indexing='ij'), -1); d = np.full(q.shape[:2], 9.); inside = np.zeros(q.shape[:2], bool)
    for a, b in zip(P, np.roll(P, -1, 0)):
        e = b - a; t = np.clip(((q - a) @ e) / (e @ e), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - t[..., None] * e, axis=-1))
        cross = (a[1] > q[..., 1]) != (b[1] > q[..., 1]); inside ^= cross & (q[..., 0] < (b[0] - a[0]) * (q[..., 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    d = np.where(inside, -d, d)
    return lambda u, v: ndimage.map_coordinates(d, np.stack([(u - lo[0]) / grid, (v - lo[1]) / grid]), order=1, mode='nearest')
def curve(points, n):
    """A smooth line through the points (Catmull-Rom), as n points evenly spaced along it."""
    P = np.array(points, float); Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); out = []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]; t = np.linspace(0, 1, 24, endpoint=False)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return along(np.concatenate(out + [P[-1:]]), n)
def along(line, n, closed=False):
    if closed: line = np.concatenate([line, line[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); at = np.linspace(0, s[-1], n, endpoint=not closed); return np.stack([np.interp(at, s, line[:, k]) for k in range(line.shape[1])], 1)
length = lambda line, closed=False: float(np.linalg.norm(np.diff(np.concatenate([line, line[:1]]) if closed else line, axis=0), axis=1).sum())
def hose(line, radii):
    """A tube along a line with its own thickness at every point."""
    parts = [cone(a, b, ra, rb) for a, b, ra, rb in zip(line, line[1:], radii, radii[1:])]
    def f(p):
        d = parts[0](p)
        for q in parts[1:]: d = np.minimum(d, q(p))
        return d
    return f
def slope(f, p, e=.002):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float); return unit(sum(a * f(p + a * e)[:, None] for a in k))

# ── From sculpture to files ──
shape = None                                                    # the distance to the whole sculpture; set it before the workers start
def block(job):
    o, n, h = job; axes = [o[k] + np.arange(n[k]) * h for k in range(3)]; P = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3); c = P[[0, -1]].mean(0); reach = np.linalg.norm(P[-1] - P[0]) / 2
    rough = shape(np.concatenate([c[None], P[::max(1, len(P) // 90)]]), False)
    if (rough > .06).all() or (rough < -.06).all() and reach < .12: return np.full(n, np.sign(rough[0]) * .05, np.float32)
    return shape(P).reshape(n).astype(np.float32)
def grid(pool, h, lo, hi, size=28):
    n = np.ceil((hi - lo) / h).astype(int) + 1; at = [(i, j, k) for i in range(0, n[0], size) for j in range(0, n[1], size) for k in range(0, n[2], size)]
    jobs = [(lo + V(*a) * h, np.minimum(size, n - a), h) for a in at]; vol = np.empty(n, np.float32)
    for a, part in zip(at, pool.map(block, jobs, chunksize=8)): vol[a[0]:a[0] + size, a[1]:a[1] + size, a[2]:a[2] + size] = part
    return vol
def surface(vol, h, lo):
    v, t, _, _ = marching_cubes(vol, 0, spacing=(h,) * 3); v += lo; a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; return v, (t[:, ::-1] if (np.cross(b - a, c - a) * a).sum() < 0 else t)
def solid(name, v, t): me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], t.tolist()); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
def reduce(v, t, many, floor, there=lambda p: p, back=lambda p: p):
    """Fewer triangles where the stone is smooth; what nobody can see, the underside below `floor`, goes."""
    o = solid('full', there(v), t); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = many / len(t); m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles()
    v = np.array([q.co[:] for q in m.vertices]); t = np.array([q.vertices[:] for q in m.loop_triangles]); bpy.data.objects.remove(o); v = back(v); t = t[~(v[t][:, :, 1] < floor).all(1)]; used, t = np.unique(t, return_inverse=True); return v[used], t.reshape(-1, 3)
def unwrap(v, t, margin):
    """Flat pieces on one sheet. Gives back the corners that differ in place or on the sheet, and the triangles between them."""
    import xatlas
    a = xatlas.Atlas(); a.add_mesh(v.astype(np.float32), t.astype(np.uint32)); c, p = xatlas.ChartOptions(), xatlas.PackOptions(); c.max_iterations = 3; c.normal_deviation_weight = 1.2; c.max_cost = 5.; p.padding = margin; p.resolution = 0; p.bilinear = True; p.create_image = False; p.rotate_charts = True
    a.generate(c, p); index, tri, uv = a[0]; print('sheet:', a.chart_count, 'pieces,', round(a.utilization * 100), '% used'); return index, tri.astype(int), uv.astype(float)
def texels(uv, t, size):
    """Which triangle each spot of the sheet belongs to, and where in it."""
    owner = np.full((size, size), -1); weight = np.zeros((size, size, 3)); P = uv * size - .5
    for i, k in enumerate(t):
        a, b, c = P[k]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - .75).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + .75).astype(int); x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size - 1), min(y1, size - 1)
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(area) < 1e-9: continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / area; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / area; w = np.stack([1 - w1 - w2, w1, w2], -1); near = w.min(-1); have = weight[y0:y1 + 1, x0:x1 + 1].min(-1); mine = owner[y0:y1 + 1, x0:x1 + 1]
        m = (near >= -1e-6) | (near > -.9 / max(1, abs(area) ** .5)) & ((mine < 0) | (near > have) & (have < 0)); owner[y0:y1 + 1, x0:x1 + 1][m] = i; weight[y0:y1 + 1, x0:x1 + 1][m] = w[m]
    return owner, np.clip(weight, 0, 1) / np.maximum(np.clip(weight, 0, 1).sum(-1, keepdims=True), 1e-9)
def grain(job):
    """The last step down onto the exact stone, and the way it faces there."""
    p, n = job[:, :3], job[:, 3:]
    for _ in range(2): p = p - n * np.clip(shape(p), -.0015, .0015)[:, None]
    return slope(shape, p, .0007)
def bake(pool, vol, h, lo, open_, close, v, t, n, uv, size):
    """Relief and openness for every spot of the sheet. `close(q)` says how much of the light the carving itself lets in there."""
    owner, w = texels(uv, t, size); at = np.nonzero(owner >= 0); k = t[owner[at]]; w = w[at][..., None]; P, N = (v[k] * w).sum(1), unit((n[k] * w).sum(1)); look_ = lambda q: ndimage.map_coordinates(vol, ((q - lo) / h).T, order=1, mode='nearest')
    q = P + N * .009; inside = look_(q) < 0; q[inside] = P[inside]                                  # from just outside straight down onto the stone
    for _ in range(9): q -= N * np.clip(look_(q), -.006, .006)[:, None]
    lost = np.linalg.norm(q - P, axis=1) > .016; q[lost] = P[lost]
    cell = (np.floor((q - lo) / .045) @ V(1, 64, 4096)).astype(int); order = np.argsort(cell, kind='stable'); cuts = np.nonzero(np.diff(cell[order]))[0] + 1; G = np.empty_like(q); G[order] = np.concatenate(pool.map(grain, np.split(np.concatenate([q, N], 1)[order], cuts), chunksize=4))
    G = np.where((G * N).sum(1, keepdims=True) < .05, unit(G + N * 1.2), G)
    # The same frame the shader builds from screen derivatives, so that relief and light agree.
    c, d = v[t], uv[t] * V(1, 1); e0, e1, s0, s1 = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0], d[:, 1] - d[:, 0], d[:, 2] - d[:, 0]; i = owner[at]; a, b = np.cross(e1[i], N), np.cross(N, e0[i]); T = a * s0[i, :1] + b * s1[i, :1]; B = a * s0[i, 1:] + b * s1[i, 1:]; big = np.maximum(np.maximum((T * T).sum(1), (B * B).sum(1)), 1e-20)[:, None] ** -.5; T, B = T * big, B * big
    M = np.stack([T, B, N], 2); local = unit(np.linalg.solve(M + np.eye(3) * 1e-9, G[..., None])[..., 0]); sky = np.ones(len(q))
    for sigma, blurred, share in open_: sky *= 1 - share * np.clip((ndimage.map_coordinates(blurred, ((q + G * sigma * .8 - lo) / (h * 2)).T, order=1, mode='nearest') - .215) / .60, 0, 1)
    sky = sky * close(q)
    picture = np.zeros((size, size, 3)); picture[..., :2] = .5; picture[..., 2] = .8; picture[at] = np.stack([local[:, 0] * .5 + .5, local[:, 1] * .5 + .5, sky], 1)
    near = ndimage.distance_transform_edt(owner < 0, return_distances=False, return_indices=True); return picture[near[0], near[1]]
def openness(vol, h):
    """The stone blurred by several widths: how much of it stands round about a spot."""
    stone = (vol[::2, ::2, ::2] < 0).astype(np.float32); stone[:, :3] = 1; return [(s, ndimage.gaussian_filter(stone, s / (h * 2), mode='constant'), k) for s, k in ((.008, .55), (.018, .50), (.045, .55), (.10, .45))]
def cavities(vol, h, r=.013):
    """How far each spot lies below a skin that a ball of radius `r` cannot pass."""
    return (ndimage.distance_transform_edt(ndimage.distance_transform_edt(vol >= 0) * h <= r) * h - r).astype(np.float32)
def smooth(v, t):
    """Normals shared by all corners at one place, weighted by the size of the faces."""
    same = np.unique(np.round(v, 6), axis=0, return_inverse=True)[1].ravel(); face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros((same.max() + 1, 3))
    for k in range(3): np.add.at(n, same[t[:, k]], face)
    return unit(n)[same]
def pack(v, n, uv, t, blob=None):
    """The mesh in few bytes, and where in them everything is. More than one can share a `blob`."""
    blob = bytearray() if blob is None else blob; reach = float(np.abs(v).max())
    def put(a):
        while len(blob) % 4: blob.append(0)
        at = len(blob); blob.extend(np.ascontiguousarray(a).tobytes()); return at
    return blob, dict(size=round(reach, 5), vertices=len(v), indices=int(t.size), position=put(np.round(v / reach * 32767).astype(np.int16)), normal=put(np.round(np.concatenate([n, n[:, :1] * 0], 1) * 127).astype(np.int8)), uv=put(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)), index=put(t.astype(np.uint16)))
def store(name, folder, blob, picture, quality):
    from PIL import Image
    Image.fromarray(np.round(picture[::-1] * 255).astype(np.uint8)).save(folder / f'{name}-surface.webp', quality=quality, method=6); (folder / f'{name}.bin').write_bytes(blob)
    print(folder.name, name, len(blob) // 1024, 'KB', (folder / f'{name}-surface.webp').stat().st_size // 1024, 'KB')

def render(folder, parts, views, seen):
    """Clay renders of a bare sculpture under a low sun. `seen`: name -> eye, what it looks at, angle of view, where the light comes from."""
    folder = pathlib.Path(folder); s = bpy.context.scene; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 20; s.cycles.use_denoising = False; s.render.resolution_x, s.render.resolution_y = 900, 640; s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.2; l.angle = .03; l.color = (1, .92, .8); o = bpy.data.objects.new('sun', l); bpy.context.collection.objects.link(o)
    m = bpy.data.materials.new('stone'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.36, .35, .33, 1); b.inputs['Roughness'].default_value = .55
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam; import mathutils
    for i, (v, t) in enumerate(parts): o1 = solid(f'part {i}', v, t); o1.data.materials.append(m); o1.data.shade_smooth(); print('looking at', len(t), 'triangles')
    for name in views:
        eye, at, fov, light = seen[name]; z = lambda a: mathutils.Vector(a); d = z(at) - z(eye); r = d.cross(z((0, 1, 0))).normalized(); u = r.cross(d).normalized(); cam.matrix_world = mathutils.Matrix((r, u, -d.normalized())).transposed().to_4x4(); cam.location = eye; cam.data.angle = np.radians(fov); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = z(light).to_track_quat('Z', 'Y'); s.render.filepath = str(folder / f'look-{name}.png'); bpy.ops.render.render(write_still=True)
