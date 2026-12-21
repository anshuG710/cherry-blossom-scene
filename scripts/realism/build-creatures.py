"""Sculpt the deer and the visitor as smooth signed-distance shapes, mesh them and give them bones.

  python scripts/realism/build-creatures.py [preview.png]      needs numpy, scikit-image and bpy

creatures.bin holds, per creature: Int16x3 position (scaled), Int8x4 normal, Uint8x4 colour, Uint8x4 bone index,
Uint8x4 bone weight and Uint16 indices; creatures.json lists the block offsets and the rest position of every joint.
Everything here is modelled in code; no scanned person or animal is used.
"""
import json, pathlib, sys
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

# ── Sika deer, facing +z ──
neck = [cone((0, .93, .36), (0, 1.10, .50), .150, .098), cone((0, 1.10, .50), (0, 1.36, .67), .098, .062)]
head = [ball((0, 1.425, .715), (.063, .07, .085)), cone((0, 1.42, .75), (0, 1.365, .895), .054, .033), cone((0, 1.365, .895), (0, 1.352, .925), .033, .029), ball((0, 1.385, .80), (.04, .04, .08)),
        *[cone((s * .046, 1.445, .775), (s * .046, 1.445, .79), .022, .014) for s in (-1, 1)]]
ears = [carve(ball((s * .135, 1.525, .655), (.032, .105, .018), (0, 0, -s * 48)), ball((s * .137, 1.527, .672), (.020, .082, .016), (0, 0, -s * 48)), .006) for s in (-1, 1)]
body = [ball((0, .85, .26), (.148, .215, .25)), ball((0, .845, -.03), (.158, .20, .33)), ball((0, .885, -.34), (.148, .19, .22)), ball((0, 1.0, .20), (.07, .07, .22)), cone((0, .985, -.2), (0, .975, -.44), .08, .07)]
fronts, hinds, lowF, lowH = [], [], [], []
for s in (-1, 1):
    fronts.append([cone((s * .085, .90, .33), (s * .092, .68, .29), .088, .058), cone((s * .092, .68, .29), (s * .084, .42, .325), .050, .027), ball((s * .084, .41, .328), (.029, .036, .031))])
    lowF.append([cone((s * .084, .41, .328), (s * .082, .115, .318), .023, .0165), ball((s * .082, .11, .318), (.021, .026, .024)), cone((s * .082, .10, .32), (s * .082, .045, .345), .018, .021), cone((s * .082, .035, .345), (s * .082, .012, .360), .025, .026)])
    hinds.append([cone((s * .082, .90, -.36), (s * .098, .66, -.27), .128, .082), cone((s * .098, .66, -.27), (s * .088, .455, -.46), .066, .030), ball((s * .088, .445, -.475), (.026, .040, .032))])
    lowH.append([cone((s * .088, .445, -.475), (s * .084, .12, -.420), .024, .017), ball((s * .084, .11, -.418), (.021, .026, .025)), cone((s * .084, .10, -.416), (s * .084, .045, -.390), .018, .021), cone((s * .084, .035, -.390), (s * .084, .012, -.375), .025, .026)])
tail = [cone((0, .985, -.525), (0, .84, -.60), .040, .026)]
trunk = blend(body + neck, .07)
def deer(p):
    d = trunk(p)
    for g in fronts + hinds: d = smin(d, blend(g, .035)(p), .055)
    for g in lowF + lowH: d = smin(d, blend(g, .015)(p), .014)
    d = smin(d, blend(head, .035)(p), .035); d = smin(d, tail[0](p), .03)
    for e in ears: d = smin(d, e(p), .014)
    return d
bpy.ops.wm.read_factory_settings(use_empty=True)
v, t, n = mesh(deer, (-.24, -.03, -.68), (.24, 1.66, 1.0), .0085, 5200)
bones = [body, neck, head + ears, fronts[0], fronts[1], hinds[0], hinds[1], lowF[0], lowF[1], lowH[0], lowH[1], tail]
b, w = skin(v, bones, .022)
joints = [(0, .85, 0), (0, .98, .38), (0, 1.37, .66), (-.085, .86, .31), (.085, .86, .31), (-.082, .88, -.34), (.082, .88, -.34), (-.084, .41, .328), (.084, .41, .328), (-.088, .45, -.47), (.088, .45, -.47), (0, .98, -.52)]
show = [store('deer', [(v, t, n, paint(v, (255, 255, 255)), b, w)], joints)]

# ── The visitor: a relaxed grown-up of no particular age, eyes closed to listen. Facing +z, standing. ──
H, K, A, S, E, W = 1.05, .59, .13, 1.545, 1.215, .925          # hip, knee, ankle, shoulder, elbow, wrist heights
skull = blend([ball((0, 1.872, .004), (.083, .098, .100)), ball((0, 1.80, .030), (.060, .075, .070)), ball((0, 1.7575, .0700), (.025, .021, .027)), *[ball((s * .042, 1.822, .056), (.029, .030, .032)) for s in (-1, 1)], *[cone((s * .059, 1.793, .010), (s * .013, 1.7545, .066), .019, .017) for s in (-1, 1)]], .030)
face = blend([skull, cone((0, 1.858, .094), (0, 1.814, .1155), .0070, .0100), *[ball((s * .0105, 1.8085, .1050), (.0085, .0070, .0100)) for s in (-1, 1)], *[cone((s * .012, 1.876, .090), (s * .044, 1.879, .078), .010, .009) for s in (-1, 1)]], .013)
face = carve(face, blend([ball((s * .033, 1.853, .106), (.019, .011, .014)) for s in (-1, 1)], .001), .014)
lids = [ball((s * .033, 1.851, .0795), (.0185, .0135, .0135)) for s in (-1, 1)]; lips = [*[ball((s * .0075, 1.7845, .0925), (.0165, .0046, .0085), (0, 0, s * 5)) for s in (-1, 1)], ball((0, 1.7752, .0915), (.0175, .0058, .0090))]
ear = [carve(ball((s * .088, 1.838, -.004), (.010, .034, .021), (8, 0, 0)), ball((s * .096, 1.842, .001), (.006, .020, .012), (8, 0, 0)), .005) for s in (-1, 1)]
neckP = [cone((0, 1.60, -.020), (0, 1.77, -.014), .057, .050)]
def headskin(p): return smin(smin(smin(smin(face(p), blend(lids, .001)(p), .007), blend(lips, .004)(p), .006), blend(ear, .001)(p), .010), neckP[0](p), .017)
cap = blend([ball((0, 1.893, -.013), (.098, .104, .112)), ball((0, 1.84, -.055), (.090, .11, .070)), ball((0, 1.775, -.062), (.066, .06, .045)), ball((-.028, 1.945, .052), (.070, .040, .055), (20, 0, 14)), ball((.052, 1.925, .055), (.046, .036, .048), (20, 0, -24)), *[ball((s * .080, 1.868, .018), (.019, .052, .040)) for s in (-1, 1)]], .024)
def strands(p):
    a = np.arctan2(p[..., 0], p[..., 2] + .02); return cap(p) + .0032 * np.sin(a * 24 + 3 * np.sin(p[..., 1] * 26)) + .0022 * np.sin(a * 57 + p[..., 1] * 30) + .0015 * np.sin(a * 103 - p[..., 1] * 41)
hair = carve(strands, blend([ball((0, 1.812, .10), (.070, .098, .062)), *[ball((s * .100, 1.835, .004), (.02, .036, .024)) for s in (-1, 1)]], .012), .010)
torso = blend([ball((0, 1.44, -.004), (.182, .165, .118)), ball((0, 1.27, .004), (.152, .175, .108)), ball((0, 1.11, 0), (.162, .105, .118)), cone((-.150, 1.545, -.012), (.150, 1.545, -.012), .066, .066), cone((0, 1.58, -.015), (0, 1.645, -.013), .085, .068)], .06)
sleeves = {s: [cone((s * .168, S - .018, -.010), (s * .262, E, -.018), .068, .054), cone((s * .262, E, -.018), (s * .275, W + .02, .035), .056, .044), cone((s * .275, W + .045, .031), (s * .275, W + .005, .038), .047, .045)] for s in (-1, 1)}
def collar(p):
    q = p - V(0, 1.648, -.013); q = q @ rot(-14, 0, 0); r = np.hypot(q[..., 0], q[..., 2] * 1.05) - .073; return np.hypot(r, q[..., 1] * .62) - .022
def shirt(p):
    d = torso(p)
    d = np.maximum(d, 1.012 - p[..., 1])
    for s in (-1, 1): d = smin(d, blend(sleeves[s], .02)(p), .055)
    return smin(d, collar(p), .018)
shirt = folds(shirt, .0075, (15, 26, 15), 3)
hands = {s: [ball((s * .276, W - .045, .046), (.019, .046, .032)), *[cone((s * .277, W - .078, .024 + i * .0165), (s * (.268 - .004 * i), W - .150 + .010 * abs(i - 1.4), .036 + i * .0135), .0092, .0068) for i in range(4)], cone((s * .270, W - .030, .070), (s * .256, W - .092, .088), .0105, .0080), cone((s * .275, W + .03, .036), (s * .276, W - .02, .042), .028, .024)] for s in (-1, 1)}
hips = [ball((0, 1.055, -.006), (.166, .095, .122))]
legs = {s: [cone((s * .092, 1.03, -.005), (s * .110, K, .012), .098, .066), cone((s * .110, K, .012), (s * .115, .20, -.008), .064, .053), cone((s * .115, .20, -.008), (s * .115, .115, .0), .056, .058)] for s in (-1, 1)}
def trousers(p):
    d = hips[0](p)
    for s in (-1, 1): d = smin(d, blend(legs[s], .03)(p), .035)
    return np.maximum(d, .088 - p[..., 1])
trousers = folds(trousers, .0060, (26, 22, 26), 8)
shoes = {s: [ball((s * .116, .062, .150), (.050, .046, .080)), ball((s * .115, .072, .020), (.043, .060, .078)), cone((s * .115, .085, .055), (s * .116, .060, .150), .044, .040), cone((s * .115, .115, .0), (s * .115, .145, -.004), .046, .044)] for s in (-1, 1)}
shoe = lambda s: (lambda p: np.maximum(blend(shoes[s], .03)(p), .012 - p[..., 1]))
sole = lambda s: (lambda p: np.maximum(np.maximum(blend(shoes[s], .03)(p) - .006, p[..., 1] - .034), .004 - p[..., 1]))
P = {'pelvis': 0, 'chest': 1, 'neck': 2, 'head': 3}
pbones = [hips, [torso, collar], neckP, [skull, cap], [legs[-1][0]], [legs[1][0]], legs[-1][1:], legs[1][1:], shoes[-1], shoes[1], [sleeves[-1][0]], [sleeves[1][0]], sleeves[-1][1:], sleeves[1][1:], hands[-1], hands[1]]
bones16 = pbones
def part(f, lo, hi, step, target, color, only=None, soft=.018, flat=False):
    v, t, n = mesh(f, lo, hi, step, target); c = color(v) if callable(color) else paint(v, color)
    use = [bones16[i] if only is None or i in only else [lambda p: np.full(p.shape[:-1], 9.)] for i in range(16)]; b, w = skin(v, use, soft); return v, t, n, c, b, w
def complexion(v):
    c = np.tile(V(209, 166, 144), (len(v), 1)); near = lambda q, r: np.exp(-((v - V(*q)) ** 2 / V(*r) ** 2).sum(1))[:, None]
    for s in (-1, 1): c += near((s * .046, 1.812, .085), (.026, .020, .03)) * V(18, -14, -10); c += near((s * .088, 1.84, 0), (.02, .04, .03)) * V(10, -14, -10)
    c += near((0, 1.81, .12), (.014, .012, .02)) * V(10, -12, -8); c -= near((0, 1.75, .05), (.05, .03, .06)) * V(14, 14, 12)
    return np.concatenate([np.clip(c, 0, 255), np.full((len(v), 1), 40)], 1)                    # fourth channel: which cloth the shader weaves
def onskin(x, y, lift):                                           # the point on the face at (x, y), lifted a touch, so brows and lashes lie on the skin
    z = np.linspace(.16, .03, 400); d = headskin(np.stack([np.full(400, x), np.full(400, y), z], 1)); return (x, y, z[np.argmax(d < 0)] + lift)
def drawn(points, radii, lift, k): return blend([cone(onskin(s * points[i][0], points[i][1], lift), onskin(s * points[i + 1][0], points[i + 1][1], lift), radii[i], radii[i + 1]) for s in (-1, 1) for i in range(len(points) - 1)], k)
brow = drawn([(.0150, 1.8730), (.0240, 1.8765), (.0350, 1.8790), (.0460, 1.8770), (.0550, 1.8715)], [.0026, .0034, .0032, .0024, .0010], .0006, .002)
lash = drawn([(.0165, 1.8462), (.0240, 1.8424), (.0330, 1.8408), (.0420, 1.8424), (.0515, 1.8470)], [.0009, .0016, .0019, .0018, .0010], .0004, .001)
tag = lambda color, kind: (lambda v: np.tile(np.array([*color, kind]), (len(v), 1)))
shade = lambda color, kind, spread: (lambda v: np.concatenate([np.clip(V(*color) * (1 + spread * np.sin(v[:, 0:1] * 90 + v[:, 1:2] * 24) * np.sin(v[:, 2:3] * 80)), 0, 255), np.full((len(v), 1), kind)], 1))
parts = [part(headskin, (-.12, 1.58, -.12), (.12, 2.0, .16), .0036, 3000, complexion, {2, 3}), part(brow, (-.07, 1.86, .05), (.07, 1.9, .12), .0016, 220, tag((66, 48, 40), 200), {3}), part(lash, (-.07, 1.83, .05), (.07, 1.86, .12), .0011, 260, tag((44, 30, 27), 200), {3}),
    part(hair, (-.13, 1.68, -.15), (.13, 2.03, .15), .0036, 3000, shade((46, 34, 29), 200, .25), {3}), part(shirt, (-.38, .98, -.17), (.38, 1.70, .17), .0068, 3800, tag((196, 186, 168), 90), {0, 1, 10, 11, 12, 13}, .03), part(trousers, (-.24, .06, -.18), (.24, 1.18, .18), .0075, 2600, tag((62, 74, 96), 140), {0, 4, 5, 6, 7}, .028)]
for s, i in ((-1, 0), (1, 1)):
    parts += [part(blend(hands[s], .008), (s * .28 - .06, W - .19, -.02), (s * .28 + .06, W + .06, .13), .0038, 620, tag((209, 164, 142), 40), {14 + i}), part(shoe(s), (s * .116 - .08, 0, -.08), (s * .116 + .08, .2, .25), .0055, 520, tag((222, 214, 200), 90), {8 + i}), part(sole(s), (s * .116 - .08, -.005, -.08), (s * .116 + .08, .05, .25), .0050, 260, tag((240, 236, 226), 20), {8 + i})]
joints = [(0, H, 0), (0, H, 0), (0, 1.60, -.015), (0, 1.735, 0), (-.095, H, 0), (.095, H, 0), (-.110, K, .012), (.110, K, .012), (-.115, A, 0), (.115, A, 0), (-.185, S, -.010), (.185, S, -.010), (-.262, E, -.018), (.262, E, -.018), (-.275, W, .038), (.275, W, .038)]
show.append(store('person', parts, joints))
(OUT / 'creatures.bin').write_bytes(blob); (OUT / 'creatures.json').write_text(json.dumps(table)); print(len(blob) // 1024, 'KB')

if len(sys.argv) > 1:                                            # quick look: flat-shaded orthographic views
    from PIL import Image
    ims = []
    for v, t, c in show:
        for ang in (0, 55, 90, 180):
            R = rot(0, ang, 0); q = v @ R; span = 2.1; size = 520; z = np.full((size, size), -9.); im = np.full((size, size, 3), 235.)
            px = np.stack([q[:, 0] / span * size + size / 2, size - 14 - q[:, 1] / span * size], 1); nr = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]); nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9
            light = np.clip(nr @ (V(.4, .6, .7) / np.linalg.norm(V(.4, .6, .7))), 0, 1) * .75 + .3
            for k in np.nonzero(nr[:, 2] > 0)[0]:
                T = px[t[k]]; x0, y0 = np.floor(T.min(0)).astype(int).clip(0, size - 1); x1, y1 = np.ceil(T.max(0)).astype(int).clip(0, size - 1); X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); d = (T[1, 1] - T[2, 1]) * (T[0, 0] - T[2, 0]) + (T[2, 0] - T[1, 0]) * (T[0, 1] - T[2, 1])
                if abs(d) < 1e-9: continue
                a = ((T[1, 1] - T[2, 1]) * (X - T[2, 0]) + (T[2, 0] - T[1, 0]) * (Y - T[2, 1])) / d; b = ((T[2, 1] - T[0, 1]) * (X - T[2, 0]) + (T[0, 0] - T[2, 0]) * (Y - T[2, 1])) / d; g = 1 - a - b
                zz = a * q[t[k, 0], 2] + b * q[t[k, 1], 2] + g * q[t[k, 2], 2]; ok = (a >= -.01) & (b >= -.01) & (g >= -.01) & (zz > z[Y, X]); z[Y[ok], X[ok]] = zz[ok]; im[Y[ok], X[ok]] = c[t[k], :3].mean(0) * light[k]
            ims.append(Image.fromarray(im.clip(0, 255).astype(np.uint8)))
    o = Image.new('RGB', (2080, 1040)); [o.paste(m, (i % 4 * 520, i // 4 * 520)) for i, m in enumerate(ims)]; o.save(sys.argv[1])
