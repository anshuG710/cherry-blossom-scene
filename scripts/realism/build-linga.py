"""The Shivling in the inner room of the temple: a polished lingam in its base (yoni), with the brass snake that lies round it.

The base is turned and cut from one dark stone: a plain foot, a row of lotus petals hanging down, a neck with a string of beads,
a row of petals opening upwards, and on them the round plate with its raised lip, whose shallow basin drains through a
channel into the spout on one side. The lingam is a lathe shape of two formulas, so that its curve is exact at any number of
triangles. Tools and file format are those of stonework.py.

  pip install bpy scikit-image scipy pillow xatlas
  python scripts/realism/build-linga.py                 writes linga.json, linga.bin, linga-surface.webp and the light copies
  python scripts/realism/build-linga.py --look DIR      only renders the sculpture, for judging the carving

Axes: those of the temple. x to the right of who stands in the door, y up from the floor of the room, z towards the door. Metres."""
import json, multiprocessing, pathlib, sys
import numpy as np
from scipy import ndimage
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import stonework
from stonework import OUT, V, ball, bake, cavities, cone, curve, grid, noise, openness, pack, reduce, render, slope, smax, smin, smooth, step, store, surface, unit, unwrap

LO, HI = V(-.76, -.03, -.46), V(.46, 1.05, .46)
fork = lambda f: (setattr(stonework, 'shape', f), multiprocessing.get_context('fork').Pool())[1]          # workers that know the sculpture `f`

# ── The lingam ──
WIDE, SPRING, DOME = .150, .562, .234                            # radius, where the straight side ends, height of the dome above that
BEND = 2.4                                                        # 2 would be half an egg set on a pipe; a little more hides where the pipe ends
def girth(y): return WIDE - .005 * np.clip((SPRING - y) / .28, 0, 1.2) ** 2
def lingam(p):
    """Straight sides that go over into the dome without a break: curvature starts from nothing and ends like a ball."""
    r, y = np.hypot(p[:, 0], p[:, 2]), p[:, 1]; s = np.maximum(0, (y - SPRING) / DOME); w = girth(y)
    return ((r / w) ** 2 + s ** BEND - 1) / np.maximum(np.hypot(2 * r / w ** 2, BEND * s ** (BEND - 1) / DOME), 4.)
def turned_lingam(sides, rings, foot=.312):
    """Its mesh, ring by ring."""
    s = np.sin(np.linspace(0, np.pi / 2, rings + 1))[:-1]; y = np.concatenate([np.linspace(foot, SPRING, max(3, rings // 3))[:-1], SPRING + s * DOME]); r = girth(y) * np.sqrt(1 - np.maximum(0, (y - SPRING) / DOME) ** BEND); a = np.arange(sides) / sides * 2 * np.pi
    v = np.stack([np.outer(r, np.sin(a)), np.repeat(y[:, None], sides, 1), np.outer(r, np.cos(a))], -1).reshape(-1, 3); v = np.concatenate([v, [[0, SPRING + DOME, 0]]]); n = len(y); i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing='ij'); k = (j + 1) % sides
    q = lambda i, j: i * sides + j; t = np.concatenate([np.stack([q(i, j), q(i, k), q(i + 1, k)], -1).reshape(-1, 3), np.stack([q(i, j), q(i + 1, k), q(i + 1, j)], -1).reshape(-1, 3), [[q(n - 1, m), q(n - 1, (m + 1) % sides), len(v) - 1] for m in range(sides)]]); return v, t

# ── The base ──
def turned(points, cell=.001, pad=.05):
    """Distance to a solid turned on the lathe, from its outline (radius, height). Looked up from a table, with smooth slopes."""
    P = np.array(points, float); lo, hi = V(-.02, P[:, 1].min() - pad), P.max(0) + pad; n = np.ceil((hi - lo) / cell).astype(int) + 1; q = np.stack(np.meshgrid(lo[0] + np.arange(n[0]) * cell, lo[1] + np.arange(n[1]) * cell, indexing='ij'), -1); d = np.full(q.shape[:2], 9.); inside = np.zeros(q.shape[:2], bool)
    for a, b in zip(P, np.roll(P, -1, 0)):
        e = b - a; t = np.clip(((q - a) @ e) / max(e @ e, 1e-12), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - t[..., None] * e, axis=-1)) if max(a[0], b[0]) > 1e-6 else d
        inside ^= ((a[1] > q[..., 1]) != (b[1] > q[..., 1])) & (q[..., 0] < (b[0] - a[0]) * (q[..., 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    table = ndimage.spline_filter(ndimage.gaussian_filter(np.where(inside, -d, d), 1.1), 3)
    def f(r, y):
        at = np.stack([(r - lo[0]) / cell, (y - lo[1]) / cell]); over = np.maximum(np.maximum(at[0] - n[0] + 1, 0), np.maximum(np.maximum(-at[1], at[1] - n[1] + 1), 0)) * cell; return ndimage.map_coordinates(table, at, order=3, mode='nearest', prefilter=False) + over
    return f
LOW, HIGH = (.050, .134), (.210, .268)                          # the two rows of petals, from their lower to their upper end
OUTLINE = [(0, 0), (.400, 0), (.407, .004), (.409, .010), (.409, .028), (.406, .034), (.399, .037), (.391, .038), (.391, .049), *curve([(.386, .051), (.390, .066), (.381, .088), (.356, .110), (.328, .127), (.318, .134)], 26), (.327, .135), (.329, .139), (.327, .145), (.322, .147), *curve([(.300, .149), (.290, .160), (.288, .172), (.290, .184), (.300, .195)], 14),
           (.322, .197), (.327, .199), (.329, .204), (.327, .208), (.318, .209), *curve([(.318, .210), (.330, .221), (.358, .236), (.384, .252), (.394, .268)], 22), (.394, .290), (0, .290)]
_turned = turned(OUTLINE)
def petals(a, v, many, shift):
    """A row of lotus petals round the base: how far each spot stands out. `v` runs from the root of a petal to its tip."""
    u = a / (2 * np.pi) * many + shift; wide = lambda tip: (.36 + .115 * step(0, .45, v)) * np.clip(1 - np.clip((v - .42) / (tip - .42), 0, 1) ** 2.0, 0, 1) ** .62 + 1e-4
    def one(u, tip, high):
        u = (u + .5) % 1 - .5; k = np.abs(u) / wide(tip); body = np.clip(1 - k ** 2.6, 0, 1) ** .55 * (v < tip); return high * body * (.62 + .38 * np.clip(v, 0, 1)) - .0016 * np.exp(-(u / .024) ** 2) * step(.80, .45, v) * body, u
    front, u0 = one(u, .985, .0118); back, _ = one(u + .5, .90, .0040); return np.maximum(front, back) * step(-.02, .06, v) * step(1.03, .99, v)
def ring_of_beads(p, far, high, r, many):
    a = np.round(np.arctan2(p[:, 0], p[:, 2]) / (2 * np.pi) * many) / many * 2 * np.pi; return np.sqrt((p[:, 0] - np.sin(a) * far) ** 2 + (p[:, 1] - high) ** 2 + (p[:, 2] - np.cos(a) * far) ** 2) - r
def outline(x, z, on=0.):
    """The plate from above: a circle that flows into the spout. `on` lets the spout run on past its end."""
    t = np.clip((-x - .36) / .34, 0, 1); spout = np.maximum(smax(np.abs(z) - (.090 - .030 * t ** .85), -x - .700 - on, .034), x + .1); return smin(np.hypot(x, z) - .420, spout, .100)
def base(p):
    x, y, z = p.T; r, a = np.hypot(x, z), np.arctan2(x, z); d = _turned(r, y); near = (d < .03) & (y > LOW[0] - .01) & (y < HIGH[1] + .01)
    if near.any(): q = near; d[q] -= petals(a[q], (LOW[1] - y[q]) / (LOW[1] - LOW[0]), 18, 0) + petals(a[q], (y[q] - HIGH[0]) / (HIGH[1] - HIGH[0]), 18, .5)
    d = smin(d, ring_of_beads(p, .2905, .172, .0118, 76), .0015)
    # The plate: rounded edge, a band between two cut lines, a basin inside the lip, and the way out for the water.
    D = outline(x, z); t = np.clip((-x - .40) / .30, 0, 1); low, top = .266 + .018 * t, .331 - .005 * t; mid, half, e = (low + top) / 2, (top - low) / 2, .021; u, w = D + e, np.abs(y - mid) - half + e
    disc = np.hypot(np.maximum(u, 0), np.maximum(w, 0)) + np.minimum(np.maximum(u, w), 0) - e; disc += .0024 * (np.exp(-((y - mid - .0125) / .0021) ** 2) + np.exp(-((y - mid + .0125) / .0021) ** 2)) * step(-.016, -.004, D)
    floor = .3125 - .0135 * step(.26, .69, -x) - .0015 * step(.38, .20, r); disc = smax(disc, -smax(outline(x, z, .3) + .036 - .009 * t, floor - y, .013 - .005 * t), .008)
    d = smin(d, disc, .004); d = smin(d, cone((-.300, .196, 0), (-.585, .272, 0), .058, .020)(p), .022)                    # the bracket under the spout
    d = smin(d, np.hypot(r - .1585, y - .3125) - .0125, .007)                                                            # the ring the lingam stands in
    d += .0007 * noise(p, .070, 1) + .0003 * noise(p, .017, 2) + .0009 * np.clip(noise(p, .0058, 3) + .4 * noise(p, .0029, 5) - .85, 0, .4)
    d += .0030 * step(.62, .95, noise(p, .042, 9)) * step(.050, .030, y) * step(.375, .400, r)                           # a few old knocks along the foot
    return smax(d, -y, .001)
def stone(p, fine=True): return np.minimum(base(p), lingam(p))

# ── The brass snake: two turns round the lingam, up behind it, and a hood of five heads spread over it ──
def path():
    turns = 1.62; a = np.linspace(np.pi - turns * 2 * np.pi, np.pi * .93, 90); far = np.interp(a, [a[0], a[-1]], [.2530, .1995]); lie = np.stack([np.sin(a) * far, .3285 + 0 * a, np.cos(a) * far], 1)
    up = curve([lie[-1], (.012, .331, -.2020), (-.014, .350, -.2070), (-.018, .395, -.2090), (-.006, .455, -.2130), (.002, .525, -.2280), (0, .600, -.2460), (0, .672, -.2420), (0, .720, -.2300)], 60); return np.concatenate([lie, up[1:]])
BODY = path(); _s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(BODY, axis=0), axis=1))])
THICK = np.interp(_s / _s[-1], [0, .04, .16, .40, .85, 1], [.0028, .0062, .0118, .0160, .0168, .0150])
_ahead = unit(np.gradient(BODY, axis=0))
def body(p):
    d = np.full(len(p), 9.)
    for i in range(0, len(BODY) - 1, 8):
        j = min(i + 8, len(BODY) - 1); lo, hi = BODY[i:j + 1].min(0) - .03, BODY[i:j + 1].max(0) + .03; m = ((p > lo) & (p < hi)).all(1)
        if not m.any(): continue
        q = p[m]; best = np.full(len(q), 9.); along_, round_ = np.zeros(len(q)), np.zeros(len(q))
        for k in range(i, j):
            e = BODY[k + 1] - BODY[k]; t = np.clip(((q - BODY[k]) @ e) / (e @ e), 0, 1); c = q - BODY[k] - t[:, None] * e; r = THICK[k] + (THICK[k + 1] - THICK[k]) * t; l = np.linalg.norm(c, axis=1) - r; w = l < best; best[w] = l[w]; along_[w] = _s[k] + t[w] * (_s[k + 1] - _s[k])
            T = unit(_ahead[k] + (_ahead[k + 1] - _ahead[k]) * t[:, None]); side = unit(np.cross(T, V(.02, 1, .01))); up = np.cross(side, T); round_[w] = np.arctan2((c * side).sum(1), (c * up).sum(1))[w]
        # Scales: a net of cut lines, finer where he is thin, and a smooth belly.
        n = 7; u, v = round_ / (2 * np.pi) * n * 2, along_ / .0125; net = np.minimum(np.abs((u + v) % 1 - .5), np.abs((u - v) % 1 - .5)); best += .0009 * np.exp(-((.5 - net - .5 + 0) / .085) ** 2) * step(.9, .5, np.abs(round_) / np.pi) * step(.02, .12, along_); d[m] = np.minimum(d[m], best)
    return d
LEAN = np.radians(15); HOOD, UP, FRONT = V(0, .800, -.212), V(0, np.cos(LEAN), np.sin(LEAN)), V(0, -np.sin(LEAN), np.cos(LEAN))
HEADS = [(np.sin(np.radians(a)) * .118, .038 + np.cos(np.radians(a)) * (.128 if a else .134)) for a in (-68, -34, 0, 34, 68)]
_fan = stonework.plate([(s * a, b) for s, pts in ((1, [(.014, -.200), (.026, -.150), (.054, -.105), (.090, -.055), (.118, -.005), (.132, .045), (.112, .100), (.060, .145), (0, .158)]), (-1, [(.060, .145), (.112, .100), (.132, .045), (.118, -.005), (.090, -.055), (.054, -.105), (.026, -.150), (.014, -.200)])) for a, b in curve(pts, 40)], .001, .08)
def hood(p):
    d = np.full(len(p), 9.); m = ((p > V(-.20, .56, -.30)) & (p < V(.20, 1.05, -.06))).all(1)
    if not m.any(): return d
    q = p[m] - HOOD; a, b, c = q[:, 0], q @ UP, q @ FRONT; c = c - 1.05 * a ** 2 - .12 * np.maximum(b, 0) ** 1.6; flat2 = _fan(a, b)
    for x, y in HEADS: flat2 = smin(flat2, np.hypot(a - x, b - y) - .0370, .012)
    s = np.stack([a, b, c], 1); e = .0045; u, w = flat2 + e, np.abs(c) - .0062 + e; out = np.hypot(np.maximum(u, 0), np.maximum(w, 0)) + np.minimum(np.maximum(u, w), 0) - e; front = step(-.002, .003, c)
    out = smin(out, np.hypot(flat2 + .0030, c - .0040) - .0042, .003)                                                   # a rolled edge
    v, h = (a + b) / .0150, (a - b) / .0150; net = np.minimum(np.abs(v % 1 - .5), np.abs(h % 1 - .5)); out += .0009 * np.exp(-(net / .09) ** 2) * front * step(-.006, -.014, flat2)
    for x, y in HEADS:
        # A neck from the root of the hood to each head, with the broad scales of a belly, then the head itself: brow, eyes, mouth.
        A, B = V(x * .10, -.150, .001), V(x, y - .010, .011); g = B - A; t = np.clip(((s - A) @ g) / (g @ g), 0, 1); near = s - A - t[:, None] * g; rad = .0105 + .0050 * t; neck = np.linalg.norm(near * V(1, 1, 1.15), axis=1) - rad + .0010 * np.exp(-(((t * np.linalg.norm(g) / .0085) % 1 - .5) / .16) ** 2) * step(.1, .2, t); out = smin(out, neck, .004)
        k = s - V(x, y, .0); head = ball((0, -.0005, .031), (.0130, .0098, .0215), (7, 0, 0))(k); head = smin(head, ball((0, .0035, .015), (.0220, .0138, .0175))(k), .007); head = smin(head, ball((0, .0095, .020), (.0150, .0050, .0130))(k), .004); head += .0013 * np.exp(-((k[:, 1] + .0035 + .10 * (k[:, 2] - .03)) / .0011) ** 2) * step(.018, .028, k[:, 2])
        for i in (-1, 1): head = np.minimum(head, np.linalg.norm(k - V(i * .0148, .0078, .0262), axis=1) - .0044)
        out = smin(out, head, .004)
    d[m] = out; return d
def brass(p, fine=True): return smin(body(p), hood(p), .010)
def whole(p, fine=True): return np.minimum(stone(p), brass(p))

# ── The files ──
def look(folder, views, h):
    parts = []
    for f in (base, brass):
        g = lambda p, fine=True, f=f: f(p)
        with fork(g) as pool: parts.append(surface(grid(pool, h, LO, HI), h, LO))
    parts.append(turned_lingam(96, 24))
    SEEN = dict(door=((.35, 1.15, 2.3), (-.06, .48, 0), 30, (-.8, .9, .7)), near=((-.75, .95, 1.25), (-.08, .36, 0), 38, (.7, .8, .5)), spout=((-1.5, .75, .75), (-.18, .28, 0), 34, (.1, 1, .9)), hood=((.22, 1.02, .75), (0, .84, -.18), 28, (-.7, .7, .8)), side=((0, .30, 2.2), (-.12, .19, 0), 28, (-.9, .7, .6)), above=((-.25, 1.75, .55), (-.12, .3, 0), 38, (-.8, .7, .5)), all=((.5, 1.25, 2.6), (-.08, .50, 0), 36, (-.8, .9, .7)))
    render(folder, parts, views, SEEN)
def build(folder):
    h = .003
    with fork(lambda p, fine=True: base(p)) as pool: a = grid(pool, h, LO, HI)
    with fork(brass) as pool: b = grid(pool, h, LO, HI)
    full = surface(a, h, LO), surface(b, h, LO); print([len(t) for _, t in full], 'triangles in the full sculpture'); axes = [LO[k] + np.arange(a.shape[k]) * h for k in range(3)]
    vol = np.minimum(np.minimum(a, b), np.stack([lingam(np.stack(np.meshgrid([x], axes[1], axes[2], indexing='ij'), -1).reshape(-1, 3)).reshape(a.shape[1:]) for x in axes[0]]).astype(np.float32)); open_, deep, table = openness(vol, h), cavities(vol, h), dict(crown=round(SPRING + DOME, 4))
    close = lambda q: 1 - .92 * step(.0030, .0125, ndimage.map_coordinates(deep, ((q - LO) / h).T, order=1, mode='nearest')); (folder / 'lite').mkdir(exist_ok=True)
    with fork(whole) as pool:
        for name, many, sides, rings, size, quality, to in (('near', (24000, 13000), 96, 20, 1536, 82, folder), ('far', (5200, 3400), 44, 10, 768, 80, folder / 'lite')):
            v0, t0 = reduce(*full[0], many[0], .0012); t0 = t0[~((np.hypot(v0[:, 0], v0[:, 2]) < girth(v0[:, 1]) - .003) & (v0[:, 1] > .29))[t0].all(1)]; parts = [(v0, t0), turned_lingam(sides, rings), reduce(*full[1], many[1], -1.)]
            n = np.cumsum([0] + [len(v) for v, _ in parts]); v = np.concatenate([v for v, _ in parts]); t = np.concatenate([t + k for (_, t), k in zip(parts, n)])
            # The lingam has nothing to show but its shape, so it gets little of the sheet; the snake gets more.
            index, t, uv = unwrap(np.concatenate([v * k for (v, _), k in zip(parts, (1., .30, 1.45))]), t, 3); v = v[index]; normal = smooth(v, t); mine = (index >= n[1]) & (index < n[2]); normal[mine] = slope(lingam, v[mine], .0007)
            picture = bake(pool, vol, h, LO, open_, close, v, t, normal, uv, size); blob = bytearray(); table[name] = {}
            for key, his in (('stone', index < n[2]), ('brass', index >= n[2])): blob, table[name][key] = pack(v[his], normal[his], uv[his], (np.cumsum(his) - 1)[t[his[t[:, 0]]]], blob); print(name, key, his.sum(), 'corners', table[name][key]['indices'] // 3, 'triangles')
            store('linga', to, blob, picture, quality)
    (folder / 'linga.json').write_text(json.dumps(table, separators=(',', ':')) + '\n')

if __name__ == '__main__':
    if '--look' in sys.argv: a = sys.argv[sys.argv.index('--look') + 1:]; look(a[0], a[2:] or ['door', 'near', 'spout'], float(a[1]) if len(a) > 1 else .004)
    else: build(OUT)
