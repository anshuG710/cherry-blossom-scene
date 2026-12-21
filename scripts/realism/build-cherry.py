"""Grow the two hero cherry trees by space colonisation and pack them for the web.

  python scripts/realism/build-cherry.py [work_dir]     needs numpy and scipy

Branches compete for points of open space inside a lobed crown, limb thickness follows the pipe model, and
blossom clusters sit only on young wood. Output: src/assets/real/cherry.bin plus cherry.json (layout).
"""
import json, pathlib, sys
import numpy as np
from scipy.spatial import cKDTree
OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'; OUT.mkdir(parents=True, exist_ok=True)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def grow(seed, R, top, skirt, lean, points, limbs, trunk_height, squash=1.0):
    rng = np.random.default_rng(seed)
    lobes = unit(rng.normal(size=(26, 3)) * [1, .62, 1] + [0, .35, 0]); gain = rng.uniform(-.17, .15, 26)
    boughs = unit(np.stack([np.cos(a := np.arange(9) * 2.4 + seed), rng.uniform(.05, 1.0, 9), np.sin(a)], 1)); mass = np.tile([.26, -.30, .10], 3) * rng.uniform(.7, 1.1, 9)
    def reach(d):                                   # crown radius multiplier: a few great boughs, deep gaps, small clumps
        big = (mass * np.exp(-(1 - d @ boughs.T) * 7.5)).sum(-1); side = np.arctan2(d[..., 2], d[..., 0])
        return np.clip(.97 + big + .09 * np.cos(side - lean[1] - .3) * (1 - d[..., 1] ** 2) + (gain * np.exp(-(1 - d @ lobes.T) * 15)).sum(-1), .55, 1.3)
    centre = np.array([lean[0] * .7, skirt + 1.1, lean[1] * .7])
    pts = []
    while len(pts) < points:
        p = rng.uniform([-1.35, -.55, -1.35], [1.35, 1.25, 1.35], (6000, 3))
        d = unit(p); r = np.linalg.norm(p, axis=1) / reach(d)
        flat = np.hypot(p[:, 0], p[:, 2])
        droop = p[:, 1] > -.16 - .20 * flat ** 2 + .13 * np.sin(np.arctan2(p[:, 2], p[:, 0]) * 5 + seed)   # limbs hang a little at the rim
        ok = (r < 1) & (r > .20) & droop & (rng.random(len(p)) < .16 + .84 * r ** 2.2)
        pts.extend(p[ok])
    pts = np.array(pts[:points]) * [R, top - skirt, R * squash] + centre
    # Trunk, then a few scaffold limbs leaving it at different heights.
    pos, par = [], []
    def add(p, q): pos.append(np.asarray(p, float)); par.append(q); return len(pos) - 1
    last = add([0, -.25, 0], -1); steps = int((trunk_height + .25) / .3)
    for i in range(1, steps + 1):
        t = i / steps; last = add([lean[0] * t ** 1.6 + .20 * np.sin(t * 4.4), -.25 + (trunk_height + .25) * t, lean[1] * t ** 1.4 + .16 * np.sin(t * 3.1 + 1)], last)
    for k in range(limbs):
        a = k / limbs * 2 * np.pi + rng.uniform(-.25, .25) + seed; q = last - int(rng.integers(0, 3)) * (k > 0)
        rise = rng.uniform(.55, 1.0); p = pos[q].copy(); d = unit(np.array([np.cos(a), rise, np.sin(a)]))
        for s in range(int(rng.integers(6, 11))): d = unit(d + rng.normal(size=3) * .13 + [0, -.035, 0]); p = p + d * .3; q = add(p, q)
    pos_a = np.array(pos); par_a = list(par); alive = np.ones(len(pts), bool); D, influence, kill = .30, 3.4, .62
    for it in range(260):
        live = np.flatnonzero(alive)
        if len(live) < 8: break
        dist, near = cKDTree(pos_a).query(pts[live], distance_upper_bound=influence)
        hit = np.isfinite(dist)
        if not hit.any(): influence *= 1.3; continue
        n, idx = near[hit], live[hit]
        pull = np.zeros((len(pos_a), 3)); np.add.at(pull, n, unit(pts[idx] - pos_a[n]))
        nodes = np.unique(n); prev = np.array([par_a[k] if par_a[k] >= 0 else k for k in nodes])
        along = unit(pos_a[nodes] - pos_a[prev])
        d = unit(unit(pull[nodes]) + .42 * along + rng.normal(size=(len(nodes), 3)) * .16 + [0, -.05, 0])
        new = pos_a[nodes] + d * D
        gap, _ = cKDTree(pos_a).query(new); good = gap > D * .55
        if not good.any(): alive[live[hit][dist[hit] < influence]] = False; continue
        par_a.extend(nodes[good].tolist()); pos_a = np.vstack([pos_a, new[good]])
        dd, _ = cKDTree(pos_a[-good.sum():]).query(pts); alive &= dd > kill
    # Flowering spurs: short side shoots along the young wood.
    parent = np.array(par_a); tips = np.setdiff1d(np.arange(len(pos_a)), parent)
    weight = np.zeros(len(pos_a)); weight[tips] = 1
    for i in range(len(pos_a) - 1, 0, -1): weight[parent[i]] += weight[i]
    young = np.flatnonzero((weight <= 7) & (np.arange(len(pos_a)) > 40)); extra_p, extra_q = [], []
    for i in young:
        for _ in range(1 + (rng.random() < .55)):
            along = unit(pos_a[i] - pos_a[parent[i]]); side = unit(np.cross(along, rng.normal(size=3)))
            d = unit(side + along * rng.uniform(.2, .9) + [0, .22, 0]); L = rng.uniform(.18, .52)
            extra_p.append(pos_a[i] + d * L * .5 + [0, .02, 0]); extra_q.append(i)
            extra_p.append(pos_a[i] + d * L + rng.normal(size=3) * .04); extra_q.append(len(pos_a) + len(extra_p) - 2)
    pos_a = np.vstack([pos_a, extra_p]); parent = np.concatenate([parent, extra_q]); N = len(pos_a)
    # Children always follow parents, so one backwards sweep gives pipe-model radii.
    e = 2.12; acc = np.zeros(N); kids = np.bincount(parent[1:], minlength=N)
    order = np.arange(N); area = np.where(kids == 0, .0105 ** e, 0.0)
    for i in order[::-1]:
        if parent[i] >= 0: area[parent[i]] += area[i] + .0007 ** e
    radius = area ** (1 / e)
    for _ in range(3):                             # relax the zigzag of the growth steps
        mean = np.zeros((N, 3)); cnt = np.zeros(N); has = parent >= 0
        np.add.at(mean, parent[has], pos_a[has]); np.add.at(cnt, parent[has], 1)
        inner = has & (cnt > 0); target = (mean[inner] / cnt[inner, None] + pos_a[parent[inner]]) / 2
        pos_a[inner] += .42 * (target - pos_a[inner])
    length = np.zeros(N)
    for i in range(1, N): length[i] = length[parent[i]] + np.linalg.norm(pos_a[i] - pos_a[parent[i]])
    return rng, pos_a, parent, radius, length, centre, reach, (R, top - skirt, R * squash)

def fbm3(p, seed):
    v = 0
    for o, a in ((1, 1), (2.1, .5), (4.3, .27)):
        q = p * o + seed * 1.7; v = v + a * np.sin(q[..., 0] * 1.7 + 1.9 * np.sin(q[..., 1] * 1.3 + q[..., 2])) * np.sin(q[..., 2] * 1.9 + 1.7 * np.sin(q[..., 0] * .9 - q[..., 1] * .7))
    return v

def clusters(rng, pos, parent, radius, length, centre, reach, dims):
    N = len(pos); limb = np.zeros(N)                # a sway phase shared by everything on one main limb
    for i in range(1, N): limb[i] = limb[parent[i]] if radius[i] < .16 and limb[parent[i]] else (rng.random() if radius[i] < .16 else 0)
    # Blossom clusters along the young wood, brightest and fullest near the crown's skin.
    w = np.flatnonzero((radius < .036) & (length > 3.4)); C = []
    for i in w:
        a, b = pos[parent[i]], pos[i]; q = (b - centre) / dims; dep = np.linalg.norm(q) / reach(unit(q[None]))[0]
        for t in ((.35, .85) if radius[i] > .014 else (.55, 1.0)):
            if rng.random() > .50 + .5 * min(dep, 1): continue
            p = a + (b - a) * t + rng.normal(size=3) * .035; g = np.clip((.17 - radius[i]) / .17, 0, 1) ** 1.4 * min(length[i] / 9, 1)
            up = unit((b - a) * rng.uniform(-.4, 1.0) / max(np.linalg.norm(b - a), 1e-6) + rng.normal(size=3) * .55 + [0, .30, 0])
            C.append([*p, *up, rng.uniform(.72, 1.24), np.clip(dep, 0, 1.15), g, limb[i]])
    C = np.array(C); rng.shuffle(C)
    return limb, C

TREES = [dict(seed=4, R=9.1, top=13.0, skirt=5.0, lean=(1.0, -.5), points=3400, limbs=6, trunk_height=2.5, trunk_scale=1.16),
         dict(seed=11, R=6.6, top=12.4, skirt=4.6, lean=(-.7, .5), points=2100, limbs=5, trunk_height=2.7, trunk_scale=1.12)]
blob, meta = bytearray(), dict(trees=[])
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
for spec in TREES:
    scale = spec.pop('trunk_scale'); g = grow(**spec); limb, C = clusters(*g); P, parent, radius = g[1], g[2], g[3]
    assert len(P) < 65536
    lo, hi = np.minimum(P.min(0), C[:, :3].min(0)), np.maximum(P.max(0), C[:, :3].max(0)); q16 = lambda p: np.round((p - lo) / (hi - lo) * 65535).astype(np.uint16)
    # Crown depth (0 centre, 1 skin) drives occlusion for both wood and flowers.
    q = (P - g[5]) / g[7]; depth = np.linalg.norm(q, axis=1) / g[6](unit(q))
    pad = lambda a, b: np.concatenate([a, b], 1)
    t = dict(seed=spec['seed'], low=lo.round(5).tolist(), size=(hi - lo).round(5).tolist(), centre=g[5].round(4).tolist(), dims=[round(float(x), 4) for x in g[7]],
             trunkScale=scale, trunk=round(float(radius[0] * scale), 3),
             node=put(pad(q16(P), np.round(radius[:, None] * 65535).astype(np.uint16))), parent=put(np.maximum(parent, 0).astype(np.uint16)),
             shade=put(np.round(np.clip(np.stack([limb, depth / 1.2], 1), 0, 1) * 255).astype(np.uint8)),
             cluster=put(pad(q16(C[:, :3]), np.round(C[:, 6:7] / 1.3 * 65535).astype(np.uint16))),
             aim=put(pad(np.round(C[:, 3:6] * 127).astype(np.int8), np.round(C[:, 7:8] / 1.2 * 127).astype(np.int8))), flex=put(np.round(np.clip(C[:, 8:10], 0, 1) * 255).astype(np.uint8)))
    meta['trees'].append(t); print(f"tree {spec['seed']}: {len(P)} nodes, {len(C)} clusters, trunk r {t['trunk']}, box {lo.round(1)} {hi.round(1)}")
    if len(sys.argv) > 1: np.savez(f"{sys.argv[1]}/cherry-{spec['seed']}.npz", P=P, parent=parent, radius=radius, C=C)
(OUT / 'cherry.bin').write_bytes(blob); (OUT / 'cherry.json').write_text(json.dumps(meta) + '\n'); print('cherry.bin', len(blob) // 1024, 'KB')
