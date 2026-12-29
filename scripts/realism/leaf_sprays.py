"""Cherry leaves for the light build: four twigs in leaf, drawn in grey so that the season can colour them.

  python scripts/realism/leaf_sprays.py         needs numpy and pillow

Puts them to the right of the blossom clusters in src/assets/real/lite/spray.webp (build-lite.py does the same after it has made the clusters).
Every leaf is drawn, none photographed: toothed edge, long tip, side veins that curve forward, the two halves folded a little along the midrib.
"""
import math, pathlib, random
import numpy as np
from PIL import Image
SPRAY = pathlib.Path(__file__).resolve().parents[2] / 'src/assets/real/lite/spray.webp'
ease = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

def leaf(size, long, wide, bend, fold, shade):
    """One leaf on a square picture; its stalk ends in the middle, its tip points up."""
    y, x = np.mgrid[0:size, 0:size].astype(np.float32); x = (x - size / 2) / long; t = (size / 2 - y) / long; x = x - bend * t * t
    blade = (t - .10) / .90; half = wide * np.maximum(np.sin(np.pi * np.clip(blade, 0, 1) ** .78), 0) ** .82 * (1 - .30 * ease(.72, 1, blade)); half = half * (1 + .045 * np.abs((blade * 21) % 1 - .5) * 2) * ((blade > 0) & (blade < 1))
    soft = 1.4 / long; cover = np.clip((half - np.abs(x)) / soft + .5, 0, 1) * (half > 0); stalk = np.clip((.011 - np.abs(x)) / soft + .5, 0, 1) * ((t > 0) & (t < .14)); side = np.sign(x)
    across = np.minimum(np.abs(x) / np.maximum(half, 1e-3), 1); vein = ((blade - .24 * across ** 1.25) * 9.5) % 1; vein = np.minimum(vein, 1 - vein) / 9.5
    grey = shade * (1 + side * fold) * (.90 + .16 * blade) * (1 - .10 * across ** 3) + .10 * np.exp(-(vein / .0075) ** 2) * (1 - across * .5) - .05 * np.exp(-((vein - .016) / .010) ** 2) + .16 * np.exp(-(x / .011) ** 2)
    return np.dstack([grey, np.maximum(cover, stalk)])

def turned(pic, angle):
    a = Image.fromarray((np.dstack([pic[..., 0] * pic[..., 1], pic[..., 1]]).clip(0, 1) * 255).astype(np.uint8), 'LA'); return np.asarray(a.rotate(angle, Image.BICUBIC), np.float32) / 255   # colour times coverage

def spray(rng, S):
    out = np.zeros((S, S, 2), np.float32)                                          # grey (premultiplied), coverage
    def put(pic, x, y, light, shadow=.34):
        h = pic.shape[0]; x0, y0 = int(x - h / 2), int(y - h / 2); X0, Y0, X1, Y1 = max(x0, 0), max(y0, 0), min(x0 + h, S), min(y0 + h, S); p = pic[Y0 - y0:Y1 - y0, X0 - x0:X1 - x0]
        o = out[Y0:Y1, X0:X1]; down = np.roll(p[..., 1], (6, 3), (0, 1)); o[..., 0] *= 1 - shadow * down; o[..., 0] = o[..., 0] * (1 - p[..., 1]) + p[..., 0] * light; o[..., 1] = o[..., 1] * (1 - p[..., 1]) + p[..., 1]
    twigs = [(S * .5, S * .95, rng.uniform(-.10, .10), S * .56), (S * .5, S * .80, rng.uniform(.62, .85), S * .40), (S * .5, S * .76, rng.uniform(-.85, -.62), S * .40)]
    leaves = []
    for k, (x, y, way, long) in enumerate(twigs):
        steps = 60; path = []
        for i in range(steps + 1): path.append((x, y, way)); way += rng.uniform(-.03, .03) - way * .006; x += math.sin(way) * long / steps; y -= math.cos(way) * long / steps
        for px, py, _ in path:
            yy, xx = np.mgrid[max(0, int(py) - 6):min(S, int(py) + 7), max(0, int(px) - 6):min(S, int(px) + 7)]; c = np.clip(3.0 - np.hypot(xx - px, yy - py), 0, 1); o = out[yy[0, 0]:yy[-1, 0] + 1, xx[0, 0]:xx[0, -1] + 1]; o[..., 0] = o[..., 0] * (1 - c) + .30 * c; o[..., 1] = np.maximum(o[..., 1], c)
        n = 7 if k == 0 else 5
        for i in range(n):
            px, py, pw = path[int(steps * (.14 + .86 * i / (n - 1)))]; s = 1 if (i + k) % 2 else -1; spread = 0 if i == n - 1 else s * rng.uniform(.62, 1.05); leaves.append((rng.random(), px, py, pw + spread))
    leaves.sort()
    for i, (_, x, y, way) in enumerate(leaves):
        depth = i / (len(leaves) - 1); long = S * rng.uniform(.285, .35); p = turned(leaf(int(long * 2.2), long, rng.uniform(.17, .22) * rng.choice([1, 1, .72]), rng.uniform(-.16, .16), rng.uniform(.05, .15) * rng.choice([-1, 1]), rng.uniform(.66, .80)), -math.degrees(way)); put(p, x, y, .62 + .38 * depth)
    return out

def leaf_sheet(size=512):
    """Four sprays, two by two, as RGBA; clear pixels carry the average grey, so edges stay clean when it is shrunk."""
    rng = random.Random(11); S = size; big = np.zeros((S * 2, S * 2, 2), np.float32)
    for v in range(4): big[v // 2 * S:v // 2 * S + S, v % 2 * S:v % 2 * S + S] = spray(rng, S)
    q = big.reshape(S, 2, S, 2, 2).mean((1, 3)); grey = np.where(q[..., 1] > .01, q[..., 0] / np.maximum(q[..., 1], 1e-3), q[..., 0].sum() / q[..., 1].sum())
    return (np.dstack([grey, grey, grey, q[..., 1]]).clip(0, 1) * 255 + .5).astype(np.uint8)

if __name__ == '__main__':
    old = np.asarray(Image.open(SPRAY).convert('RGBA')); n = old.shape[0]; sheet = np.concatenate([old[:, :n], leaf_sheet(n)], 1)
    Image.fromarray(sheet, 'RGBA').save(SPRAY, quality=84, method=6, exact=True, alpha_quality=85); print(sheet.shape, SPRAY.stat().st_size // 1024, 'KB')
