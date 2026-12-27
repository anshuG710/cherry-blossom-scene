"""Grow the two hero cherry trees by space colonisation and pack them for the web.

  python scripts/realism/build-cherry.py [work_dir]     needs numpy and scipy

Branches compete for points of open space inside clouds of blossom strung along a few great spreading boughs, with
clear sky between them. Limb thickness follows the pipe model, and blossom clusters sit only on young wood. Output: src/assets/real/cherry.bin plus cherry.json (layout).
"""
import json, pathlib, sys
import numpy as np
from scipy.spatial import cKDTree
OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'; OUT.mkdir(parents=True, exist_ok=True)
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)

def grow(seed, R, top, skirt, lean, points, boughs, trunk_height, crest=3):
    """`boughs`: (compass angle, length as a share of R, height of its far end) for every great limb."""
    rng = np.random.default_rng(seed); clouds, ways = [], []
    fork = np.array([lean[0], trunk_height, lean[1]])
    for angle, reach, high in boughs:
        out = np.array([np.cos(angle), 0, np.sin(angle)]); side = np.array([-out[2], 0, out[0]]); L = R * reach
        # A limb climbs away from the fork, levels out and hangs a little at its end.
        way = lambda s: fork + out * L * s + side * L * .13 * np.sin(s * 3.2 + angle * 5) + [0, (high - trunk_height) * np.sin(min(s, 1) * 1.95) / np.sin(1.95) if s < 1 else high - trunk_height, 0]
        ways.append(way)
        for s, big in ((.46, .55), (.70, .82), (.95, .95)):
            for hand in ((-1, 1) if s > .5 else (0,)):
                c = way(s) + side * hand * L * (.15 + .10 * s) * rng.uniform(.7, 1.25) + [0, rng.uniform(-.5, 1.1) - .7 * (s > .9), 0]
                w = big * R * .225 * rng.uniform(.78, 1.18); clouds.append([*c, w * rng.uniform(.95, 1.2), w * rng.uniform(.52, .78), w * rng.uniform(.95, 1.2)])
    for k in range(crest):                          # the crest stands a little apart, over the fork
        a = k * 2.4 + seed; c = fork + [np.cos(a) * R * .20, top - trunk_height - 1.5 - .7 * k, np.sin(a) * R * .20]; w = R * .24 * rng.uniform(.8, 1.05); clouds.append([*c, w, w * .55, w]); arc = np.array([np.cos(a + 1.9), 0, np.sin(a + 1.9)]) * R * .12; ways.append(lambda s, c=c, arc=arc: fork + (c - fork) * s + arc * np.sin(s * 3.0))
    clouds = np.array(clouds); mid, wide = clouds[:, :3], clouds[:, 3:]
    centre = np.array([lean[0], skirt + 1.1, lean[1]])
    def cloud(p):                                   # how deep in its own cloud a point lies (1 at the skin), and which way is out
        q = (np.asarray(p, float)[:, None] - mid) / wide; d = np.linalg.norm(q, axis=2); k = d.argmin(1); n = np.arange(len(k))
        return d[n, k], unit(q[n, k] / wide[k]), q[n, k, 1]
    size = wide.prod(1) ** (2 / 3); pts = []
    while len(pts) < points:
        k = rng.choice(len(mid), 4000, p=size / size.sum()); d = unit(rng.normal(size=(4000, 3))); r = rng.uniform(.25, 1, 4000) ** .5
        lump = 1 + .20 * np.sin(d[:, 0] * 5 + k) * np.sin(d[:, 1] * 4 + k * 2) * np.sin(d[:, 2] * 5 + k * 3)   # no cloud is a perfect egg
        p = mid[k] + d * (r * lump)[:, None] * wide[k]; ok = (d[:, 1] > -.75) & (p[:, 1] > skirt - 2.6 + .25 * np.sin(p[:, 0] * 2 + p[:, 2]))
        pts.extend(p[ok])
    pts = np.array(pts[:points])
    # Trunk, then a few scaffold limbs leaving it at different heights.
    pos, par = [], []
    def add(p, q): pos.append(np.asarray(p, float)); par.append(q); return len(pos) - 1
    last = add([0, -.25, 0], -1); steps = int((trunk_height + .25) / .3)
    for i in range(1, steps + 1):
        t = i / steps; last = add([lean[0] * t ** 1.6 + .20 * np.sin(t * 4.4), -.25 + (trunk_height + .25) * t, lean[1] * t ** 1.4 + .16 * np.sin(t * 3.1 + 1)], last)
    for k, way in enumerate(ways):                  # great limbs, already bent the way they will go
        q = last - int(rng.integers(0, 3)) * (k > 0); p, end = pos[q], way(.80 if k < len(boughs) else .75); n = max(4, int(np.linalg.norm(end - p) / .3)); wobble = rng.uniform(0, 6.28, 3)
        for s in range(1, n + 1):
            t = s / n; aim_at = way(.80 * t if k < len(boughs) else .75 * t); aim_at = p + (aim_at - fork) * t ** .3 if t < .25 else aim_at; aim_at = aim_at + np.sin(t * 9 + wobble) * [.26, .16, .26] * np.sin(t * 3.14)
            if np.linalg.norm(aim_at - pos[q]) > .12: q = add(aim_at, q)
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
    return rng, pos_a, parent, radius, length, centre, cloud, (R, top - skirt, R)

def fbm3(p, seed):
    v = 0
    for o, a in ((1, 1), (2.1, .5), (4.3, .27)):
        q = p * o + seed * 1.7; v = v + a * np.sin(q[..., 0] * 1.7 + 1.9 * np.sin(q[..., 1] * 1.3 + q[..., 2])) * np.sin(q[..., 2] * 1.9 + 1.7 * np.sin(q[..., 0] * .9 - q[..., 1] * .7))
    return v

def clusters(rng, pos, parent, radius, length, centre, cloud, dims):
    N = len(pos); limb = np.zeros(N)                # a sway phase shared by everything on one main limb
    for i in range(1, N): limb[i] = limb[parent[i]] if radius[i] < .16 and limb[parent[i]] else (rng.random() if radius[i] < .16 else 0)
    # Blossom clusters along the young wood, brightest and fullest near the crown's skin.
    w = np.flatnonzero((radius < .036) & (length > 3.4)); C = []; deep, out, high = cloud(pos)
    for i in w:
        a, b = pos[parent[i]], pos[i]
        if deep[i] > 1.28: continue                 # bare wood between the clouds
        dep = min(deep[i], 1.05) * (.70 + .30 * np.clip(high[i] * .9 + .75, 0, 1))   # each cloud is darker beneath
        for t in ((.35, .85) if radius[i] > .014 else (.55, 1.0)):
            if rng.random() > .50 + .5 * min(dep, 1): continue
            p = a + (b - a) * t + rng.normal(size=3) * .035; g = np.clip((.17 - radius[i]) / .17, 0, 1) ** 1.4 * min(length[i] / 9, 1)
            up = unit((b - a) * rng.uniform(-.4, .8) / max(np.linalg.norm(b - a), 1e-6) + rng.normal(size=3) * .45 + out[i] * .9 + [0, .22, 0])
            C.append([*p, *up, rng.uniform(.72, 1.24), np.clip(dep, 0, 1.15), g, limb[i]])
    C = np.array(C); rng.shuffle(C)
    return limb, C

TREES = [dict(seed=4, R=11.4, top=13.6, skirt=4.3, lean=(.7, -.3), points=4600, trunk_height=2.2, trunk_scale=1.2, crest=2,
              boughs=[(.30, 1.05, 6.2), (.95, .72, 10.4), (1.75, .80, 5.2), (2.55, .95, 9.0), (3.45, 1.02, 5.8), (4.35, .74, 11.2), (5.05, .92, 5.0), (5.75, .86, 8.8)]),
         dict(seed=11, R=8.2, top=12.0, skirt=4.0, lean=(-.5, .4), points=2400, trunk_height=2.4, trunk_scale=1.12, crest=1,
              boughs=[(.8, 1.0, 5.2), (1.9, .78, 9.2), (3.0, 1.0, 6.4), (3.9, .72, 9.8), (4.9, .98, 5.0), (5.8, .8, 8.0)])]
blob, meta = bytearray(), dict(trees=[])
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(a.tobytes()); return [o, int(a.size)]
for spec in TREES:
    scale = spec.pop('trunk_scale'); g = grow(**spec); limb, C = clusters(*g); P, parent, radius = g[1], g[2], g[3]
    assert len(P) < 65536
    lo, hi = np.minimum(P.min(0), C[:, :3].min(0)), np.maximum(P.max(0), C[:, :3].max(0)); q16 = lambda p: np.round((p - lo) / (hi - lo) * 65535).astype(np.uint16)
    # Crown depth (0 centre, 1 skin) drives occlusion for both wood and flowers.
    depth = np.minimum(g[6](P)[0], 1.1)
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
