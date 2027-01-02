"""Cloth for the villagers, from three CC0 Poly Haven scans: a fine knit, a rough linen and worn denim.
   python scripts/realism/build-fabrics.py <dir of scans/name/{diff,nor_gl,rough}.jpg>
One small picture each: the weave's relief (normal x and y) in red and green, how light or dark the thread is in blue (the dye comes
from whoever wears it), and how rough it is in alpha."""
import pathlib, sys
import numpy as np
from PIL import Image
OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'; SRC = pathlib.Path(sys.argv[1])
JOBS = [('knit', 'knitted_fleece'), ('linen', 'rough_linen'), ('denim', 'denmin_fabric_02')]
for name, scan in JOBS:
    for size, where in ((512, OUT), (256, OUT / 'lite')):
        load = lambda f, mode='RGB': np.asarray(Image.open(SRC / scan / f).convert(mode).resize((size, size), Image.LANCZOS)).astype(np.float32) / 255
        diff, nor, rough = load('diff.jpg'), load('nor_gl.jpg'), load('rough.jpg', 'L'); lum = diff @ np.array([.3, .59, .11]); lum = np.clip(.5 + (lum / lum.mean() - 1) * .5, 0, 1)
        p = where / f'fabric-{name}.webp'; Image.fromarray((np.dstack([nor[..., 0], nor[..., 1], lum, rough]) * 255).clip(0, 255).astype(np.uint8), 'RGBA').save(p, quality=84, alpha_quality=80, method=6)
        print(f'{name:6s} {size:4d} {p.stat().st_size // 1024:4d} KB  roughness {rough.mean():.2f}  thread {lum.std():.3f}', flush=True)
