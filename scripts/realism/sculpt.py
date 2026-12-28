"""Smooth signed-distance shapes, meshing, bone weights and the packed format shared by build-creatures.py and build-village.py."""
import pathlib
import bpy, numpy as np
from skimage.measure import marching_cubes
OUT = pathlib.Path(__file__).resolve().parents[2] / 'src/assets/real'
V = lambda *a: np.array(a, float)

# ── Distance shapes ──
def cone(a, b, ra, rb):
    a, b = V(*a), V(*b)
    def f(p):
        ab = b - a; t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1); return np.linalg.norm(p - a - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
    return f
def ball(c, r, turn=None):
    c, r = V(*c), V(*r) if np.ndim(r) else V(r, r, r)
    M = np.eye(3) if turn is None else rot(*turn)
    def f(p):
        q = (p - c) @ M; k0 = np.linalg.norm(q / r, axis=-1); k1 = np.linalg.norm(q / (r * r), axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
    return f
def rot(x, y, z):
    x, y, z = np.radians([x, y, z]); cx, sx, cy, sy, cz, sz = np.cos(x), np.sin(x), np.cos(y), np.sin(y), np.cos(z), np.sin(z)
    return np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]])
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)
def blend(shapes, k):
    def f(p):
        d = shapes[0](p)
        for s in shapes[1:]: d = smin(d, s(p), k)
        return d
    return f
def carve(body, tool, k):
    return lambda p: -smin(-body(p), tool(p), k)
def folds(f, amount, freq, seed=0):
    r = np.random.default_rng(seed); ks = r.normal(size=(7, 3)) * V(*freq); ph = r.random(7) * 6.28
    return lambda p: f(p) + amount * sum(np.sin(p @ k + a + 1.3 * np.sin(p @ np.roll(k, 1) * .6)) for k, a in zip(ks, ph)) / 7
mirror = lambda pts: [(pts, 1), ([(-p[0], *p[1:]) for p in pts], -1)]

def mesh(f, lo, hi, step, target):
    lo, hi = V(*lo), V(*hi); n = np.ceil((hi - lo) / step).astype(int) + 1
    axes = [lo[i] + np.arange(n[i]) * step for i in range(3)]; P = np.stack(np.meshgrid(*axes, indexing='ij'), -1)
    vol = np.concatenate([f(P[i:i + 24]) for i in range(0, n[0], 24)]).astype(np.float32)
    v, t, _, _ = marching_cubes(vol, 0, spacing=(step,) * 3); v = v + lo; t = t[:, ::-1]
    me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], t.tolist()); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, target / len(t)); out = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); out.calc_loop_triangles()
    v = np.array([q.co[:] for q in out.vertices]); t = np.array([q.vertices[:] for q in out.loop_triangles]); bpy.data.objects.remove(o)
    e = .003; nrm = np.stack([f(v + e * np.eye(3)[i]) - f(v - e * np.eye(3)[i]) for i in range(3)], -1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-9
    a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; wrong = (np.cross(b - a, c - a) * nrm[t].mean(1)).sum(1).sum() < 0
    return v, (t[:, ::-1] if wrong else t), nrm

def skin(v, bones, soft):
    d = np.stack([np.min([s(v) for s in shapes], 0) for shapes in bones], 1); w = np.exp(-(d - d.min(1, keepdims=True)) / soft)
    order = np.argsort(-w, 1)[:, :4]; w = np.take_along_axis(w, order, 1); w[w < .04] = 0; w /= w.sum(1, keepdims=True); q = np.round(w * 255).astype(int); q[:, 0] += 255 - q.sum(1); return order.astype(np.uint8), q.astype(np.uint8)

blob, table = bytearray(), {}
def put(a):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(np.ascontiguousarray(a).tobytes()); return at
def store(name, parts, joints):
    n = np.cumsum([0] + [len(p[0]) for p in parts]); v = np.concatenate([p[0] for p in parts]); t = np.concatenate([p[1] + k for p, k in zip(parts, n)])
    size = float(np.abs(v).max()); four = lambda a: np.concatenate([a, a[:, :1] * 0], 1)
    table[name] = dict(size=round(size, 5), vertices=len(v), indices=int(t.size), position=put((v / size * 32767).astype(np.int16)), normal=put((four(np.concatenate([p[2] for p in parts])) * 127).astype(np.int8)),
        color=put(np.concatenate([p[3] for p in parts]).astype(np.uint8)), bone=put(np.concatenate([p[4] for p in parts])), weight=put(np.concatenate([p[5] for p in parts])), index=put(t.astype(np.uint16)), joints=[[round(float(c), 4) for c in j] for j in joints])
    print(name, len(v), 'vertices', len(t), 'triangles')
    return v, t, np.concatenate([p[3] for p in parts])
paint = lambda v, color: np.tile(np.array([*color, 0]), (len(v), 1))
