"""Pack the eight-angle tree cards from render-impostors.py into two web atlases (columns = angle, rows = species).

  python scripts/realism/pack-impostors.py <frames_dir> [preview.png]

The broadleaf atlas repeats three species in blossom for the distant cherry trees.
"""
import pathlib, sys
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter
frames = pathlib.Path(sys.argv[1]); OUT = pathlib.Path(__file__).resolve().parents[2] / 'src/assets/real'
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-6) ** (1 / 2.4) - .055)

def load(name, kind, k, w, h):
    return np.asarray(Image.open(frames / f'{name}-{kind}-{k}.png').convert('RGBA').resize((w, h), Image.LANCZOS)).astype(np.float32) / 255
def bleed(c, a):                                     # carry edge colours outward so mipmaps never fringe
    solid = a > .35
    if not solid.any(): return c
    i = distance_transform_edt(~solid, return_distances=False, return_indices=True); f = c[i[0], i[1]]
    soft = np.stack([gaussian_filter(f[..., n], 2) for n in range(3)], -1); return np.where(solid[..., None], c, soft)

def recolour(c, mode):
    lum = c @ np.array([.3, .59, .11], np.float32); hi, lo = c.max(-1), c.min(-1); sat = (hi - lo) / np.maximum(hi, 1e-4)
    if mode == 'lift': return c * 1.35
    leafy = np.clip((c[..., 1] - c[..., 0] * .92) * 40, 0, 1) if mode not in ('purple', 'pinkp') else np.clip((c[..., 2] - c[..., 1] * 1.05) * 60, 0, 1)
    if mode in ('purple', 'pinkp'): leafy = np.maximum(leafy, np.clip((c[..., 1] - c[..., 0] * .92) * 40, 0, 1)); mode = 'green' if mode == 'purple' else 'pink'
    level = lum / np.maximum(np.percentile(lum[leafy > .5], 80) if (leafy > .5).any() else .1, 1e-3)
    tone = np.array([.045, .075, .018] if mode == 'green' else [.80, .60, .665], np.float32)
    shade = np.clip(level, .35, 1.6)[..., None] ** (1 if mode == 'green' else .30)
    return c + (tone * shade - c) * leafy[..., None]

def atlas(name, rows, w, h, quality):
    color, normal = np.zeros((h * len(rows), w * 8, 4), np.float32), np.zeros((h * len(rows), w * 8, 3), np.float32)
    for r, (tree, mode) in enumerate(rows):
        for k in range(8):
            c, n = load(tree, 'color', k, w, h), load(tree, 'normal', k, w, h); a = c[..., 3]
            rgb = recolour(c[..., :3], mode)
            y, x = slice(r * h, r * h + h), slice(k * w, k * w + w)
            a = a.copy(); a[:2] = a[:, :2] = a[:, -2:] = 0
            if mode.startswith('pink'): a = np.clip(gaussian_filter(a, .7) * 1.5, 0, 1); a[:2] = a[:, :2] = a[:, -2:] = 0
            color[y, x, :3] = bleed(srgb(np.clip(rgb, 0, 1)), c[..., 3]); color[y, x, 3] = a
            normal[y, x] = bleed(n[..., :3], c[..., 3])
    Image.fromarray((np.clip(color, 0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(OUT / f'{name}-color.webp', quality=quality, method=6, exact=True, alpha_quality=80)
    Image.fromarray((np.clip(normal, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT / f'{name}-normal.webp', quality=74, method=6)
    for p in sorted(OUT.glob(f'{name}-*')): print(p.name, p.stat().st_size // 1024, 'KB')
    return color
a = atlas('conifers', [('fir_tree_01_c', 'lift'), ('fir_tree_01_a', 'lift'), ('pine_tree_01_b', 'lift'), ('fir_sapling_medium_a', 'lift')], 256, 512, 78)
b = atlas('broadleaf', [('island_tree_01', 'green'), ('tree_small_02', 'green'), ('jacaranda_tree', 'purple'), ('searsia_lucida_b', 'green'), ('island_tree_01', 'pink'), ('tree_small_02', 'pink'), ('jacaranda_tree', 'pinkp')], 256, 256, 80)
if len(sys.argv) > 2:
    big = np.concatenate([a, b], 0); bg = np.array([.45, .55, .65]); Image.fromarray(((big[..., :3] * big[..., 3:] + bg * (1 - big[..., 3:])) * 255).clip(0, 255).astype(np.uint8)).resize((1024, 1920)).save(sys.argv[2])
