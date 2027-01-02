"""Old plaster for the village walls, from two CC0 Poly Haven scans.
   python scripts/realism/build-walls.py <dir of scans/name/{diff,nor_gl,arm,disp}.jpg>
Colour carries the occlusion, as every scan here does; the second picture carries the normal's x and y, the roughness in blue
and the height in alpha, so that a wall can have depth (joinery.js) for the price of the picture it needed anyway."""
import pathlib, sys
import numpy as np
from PIL import Image
OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'; SRC = pathlib.Path(sys.argv[1])
#        name       scan                     full  light
JOBS = [('plaster', 'concrete_wall_003', 1024, 512), ('peel', 'cracked_concrete_wall', 1024, 512)]
def srgb(a): return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
for name, scan, full, light in JOBS:
    for size, where in ((full, OUT), (light, OUT / 'lite')):
        load = lambda f, mode='RGB': np.asarray(Image.open(SRC / scan / f).convert(mode).resize((size, size), Image.LANCZOS)).astype(np.float32) / 255
        diff, arm, nor, disp = load('diff.jpg'), load('arm.jpg'), load('nor_gl.jpg'), load('disp.jpg', 'L')
        c = diff * (.45 + .55 * arm[..., :1]); p = where / f'{name}-color.webp'; Image.fromarray((c * 255).clip(0, 255).astype(np.uint8)).save(p, quality=82, method=6)
        lo, hi = np.percentile(disp, [.5, 99.5]); h = ((disp - lo) / max(hi - lo, 1e-4)).clip(0, 1)
        n = np.dstack([nor[..., 0], nor[..., 1], arm[..., 1], h]); q = where / f'{name}-normal.webp'; Image.fromarray((n * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(q, quality=80, alpha_quality=85, method=6)
        print(f'{name:8s} {size:5d}  {p.stat().st_size // 1024:4d} + {q.stat().st_size // 1024:4d} KB   mean linear colour', srgb(c).reshape(-1, 3).mean(0).round(3), ' roughness', arm[..., 1].mean().round(2), flush=True)
