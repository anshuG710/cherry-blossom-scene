"""Bake the distant landscape: a fluvially eroded mountain ring and Mount Fuji around the river plain.

  python scripts/realism/build-mountains.py [work_dir]     needs numpy, scipy, pillow and gcc

Writes src/assets/real/land-{height,normal,mask}.webp. All of it is simulated here; no survey data is used.
"""
import ctypes, pathlib, subprocess, sys, tempfile
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom, distance_transform_edt

HERE = pathlib.Path(__file__).parent
OUT = HERE.parents[1] / 'src/assets/real'; OUT.mkdir(parents=True, exist_ok=True)
WORK = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp())
N, SIZE, CX, CZ = 1024, 1228.8, 0.0, -90.0          # keep in step with src/land.js
DX = SIZE / N
rng = np.random.default_rng(20)

lib = WORK / 'erode.so'
subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', str(HERE / 'erode.c'), '-o', str(lib), '-lm'], check=True)
C = ctypes.CDLL(str(lib)); F = np.ctypeslib.ndpointer(np.float32, flags='C'); B = np.ctypeslib.ndpointer(np.uint8, flags='C')
f, i = ctypes.c_float, ctypes.c_int
C.streampower.argtypes = [F, F, B, i, f, f, f, f, i, f]
C.droplets.argtypes = [F, F, F, i, i, i, f, f, f, f, f, i]

axis = (np.arange(N) + .5) / N - .5
X, Z = np.meshgrid(axis * SIZE + CX, axis * SIZE + CZ)
smooth = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

def value_noise(period, n=N):
    cells = int(np.ceil(SIZE / period)) + 4
    g = rng.random((cells, cells)); k = n / SIZE * period
    big = zoom(g, k, order=3)[:n, :n]
    return (big - big.mean()) / big.std()

def fbm(period, octaves, gain=.5, n=N):
    s, a = np.zeros((n, n)), 1.0
    for _ in range(octaves): s += a * value_noise(period, n); a *= gain; period /= 2
    return s

# The plain is the walkable valley from src/landscape.js.
river_x = lambda z: 5 + 6 * np.sin(z * .031 + .4) + 2.2 * np.sin(z * .081)
river_w = lambda z: 3.6 + 1.5 * (np.sin(z * .024 + 1) + 1)
wave = lambda x, z: np.sin(x * .21 + np.sin(z * .13)) * np.cos(z * .19) + .45 * np.sin(x * .63 + z * .37) + .18 * np.cos(x * 1.4 - z * .87)
bank = np.abs(X - river_x(Z)) - river_w(Z)
plain = .22 + np.minimum(1, np.maximum(0, bank) * .35) * (1.25 + wave(X, Z) * .52 + np.clip(-Z - 22, 0, 110) * .033)
plain = np.where(bank < 0, -1.6, plain)

# Half-width of the flat valley: broad around the scene, narrowing into the northern gorge.
half = 92 - 66 * smooth(-120, -330, Z) - 36 * smooth(120, 330, Z) + 9 * fbm(150, 2)
off = np.maximum(0, np.abs(X - river_x(Z)) - half)
fixed = (off <= 0)
rise = smooth(0, 210, off)

fuji = np.hypot(X + 172, Z + 455)
angle = np.arctan2(Z + 455, X + 172)
clear = 1 - .93 * np.exp(-(fuji / 300) ** 4)          # keep neighbours low so the volcano stands alone
north = smooth(-150, -420, Z) * smooth(-40, 190, X)
east, west, south = smooth(60, 330, X), smooth(-60, -330, X), smooth(110, 330, Z)
uplift = (.30 + 1.08 * north + .46 * east + .34 * west + .16 * south) * rise * clear
uplift *= np.clip(1 + .42 * fbm(250, 4) + .30 * fbm(120, 2), .12, 2.6)          # separate peaks rather than one long wall

h = (plain + rise * (8 + 9 * fbm(95, 5)) + rng.random((N, N)) * .3).astype(np.float32)
C.streampower(h, uplift.astype(np.float32).copy(), fixed.astype(np.uint8).copy(), N, DX, .045, .42, 2.2, 170, .02)
top = np.percentile(h[~fixed], 99.85); print('stream power peak', h.max(), 'p99.85', top)
h = np.where(fixed, h, plain + (h - plain) * (128 / top))

# The volcano: a concave stratocone with a small crater, scored by radial gullies before the droplets run.
cone = 172 * (np.exp(-np.maximum(fuji - 7, 0) / 170) - np.exp(-450 / 170)) / (1 - np.exp(-450 / 170))
cone = np.maximum(cone, 0) - 5 * np.exp(-(fuji / 8) ** 2)
ribs = sum(a * np.sin(angle * k + p + .9 * np.sin(fuji * .022 + k)) for k, a, p in [(17, .55, 1), (31, .4, 2.2), (53, .28, 4), (89, .18, .4)])
cone += ribs * 1.5 * smooth(10, 60, fuji) * smooth(330, 120, fuji)
cone += fbm(26, 4) * .55 * smooth(12, 90, fuji)
far = ~fixed
h = np.where(far, np.maximum(h, 0) + cone * rise ** .5, h)
soft = gaussian_filter(h, 1.2); h = np.where(far, .55 * h + .45 * soft, h).astype(np.float32).copy()

wear = np.zeros((N, N), np.float32); mask = np.clip(rise * 1.6, 0, 1).astype(np.float32).copy()
C.droplets(h, wear, mask, N, 900000, 90, .12, 5.0, .22, .18, .018, 2)
h = np.where(fixed, plain, h)
h = np.where(far & (off < 26), plain + (h - plain) * smooth(0, 26, off), h)
print('height', h.min(), h.max(), 'fuji', h[(fuji < 20)].max())

gz, gx = np.gradient(gaussian_filter(h, .7), DX); slope = np.hypot(gx, gz)
hollow = np.clip((gaussian_filter(h, 7) - h) / 5, -1, 1)
patch = fbm(70, 5)
line = 70 + 10 * patch - 15 * hollow
line = np.where(fuji < 260, 66 + 4 * patch - 16 * hollow + 9 * np.sin(angle * 9 + 1.3 * np.sin(angle * 4)), line)   # tongues of snow run down the volcano's gullies
snow = smooth(-7, 9, h - line) * smooth(1.5, .8, slope - .35 * hollow)
forest = smooth(-.02, .05, off / 100) * smooth(74, 52, h + 7 * patch) * smooth(1.25, .8, slope) * smooth(-1.7, -.6, patch + .8)
ao = np.clip(.5 - .22 * (gaussian_filter(h, 3) - h) - .06 * (gaussian_filter(h, 18) - h), 0, 1)

# Normals at twice the mesh detail: rock grain up high, canopy bumps where trees stand.
M = 2048; up = lambda a, o=1: zoom(a, M / N, order=o)[:M, :M]
H = zoom(h, 2, order=3); d2 = SIZE / M
cells = rng.random((M, M)); crowns = gaussian_filter(cells, 1.7); crowns = (crowns - crowns.mean()) / crowns.std()
ridged = sum((.62 ** o) * -np.abs(value_noise(17 / 2 ** o, M)) for o in range(4))
rough = up(smooth(.35, 1.1, slope) * (1 - forest) * rise)
H = H + ridged * 1.15 * rough * (1 - .55 * up(snow)) + crowns * 1.05 * up(forest)
gz, gx = np.gradient(H, d2); ny = 1 / np.sqrt(1 + gx * gx + gz * gz)
AO2 = np.clip(up(ao) + .13 * crowns * up(forest) + .10 * ridged * rough, 0, 1)
rgb = np.stack([-gx * ny * .5 + .5, -gz * ny * .5 + .5, AO2], -1)
Image.fromarray((np.clip(rgb, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / 'land-normal.webp', quality=86, method=6)
Image.fromarray((np.clip(np.stack([snow, forest, .5 + wear * .22], -1), 0, 1) * 255).astype(np.uint8)).save(OUT / 'land-mask.webp', quality=88, method=6)

# 16-bit height split over two channels; lossless so the low byte survives.
low = gaussian_filter(h, .9)[::2, ::2] if False else (h[::2, ::2] + h[1::2, ::2] + h[::2, 1::2] + h[1::2, 1::2]) / 4
code = np.clip((low + 8) / 264 * 65535, 0, 65535).astype(np.uint16)
Image.fromarray(np.stack([code >> 8, code & 255, np.zeros_like(code)], -1).astype(np.uint8)).save(OUT / 'land-height.webp', lossless=True, quality=100, method=6, exact=True)
np.save(WORK / 'land.npy', h)
for p in sorted(OUT.glob('land-*')): print(p.name, p.stat().st_size // 1024, 'KB')

# Review image: shaded relief.
sun = np.array([-.55, .45, -.7]); sun /= np.linalg.norm(sun)
lit = np.clip((-gx * ny * sun[0] + ny * sun[1] - gz * ny * sun[2]), 0, 1)
col = np.where(up(snow)[..., None] > .5, 1.0, np.where(up(forest)[..., None] > .5, [[[.25, .36, .2]]], [[[.5, .46, .4]]]))
Image.fromarray((np.clip(col * (.25 + lit[..., None]) * (.5 + .5 * AO2[..., None]), 0, 1) ** .6 * 255).astype(np.uint8)).resize((1024, 1024)).save(WORK / 'land-preview.png')
