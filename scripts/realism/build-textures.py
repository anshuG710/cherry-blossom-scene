"""Shrink CC0 Poly Haven scans to web size.   python scripts/realism/build-textures.py <dir of scans/name/{diff,nor,arm}.jpg>"""
import pathlib, sys
import numpy as np
from PIL import Image
OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'; OUT.mkdir(parents=True, exist_ok=True); SRC = pathlib.Path(sys.argv[1])
#        name        scan                     size  normal
JOBS = [('bark', 'sakura_bark', 1024, 1), ('meadow', 'leafy_grass', 1024, 1), ('turf', 'forrest_ground_01', 1024, 0), ('soil', 'forest_ground_04', 1024, 1),
        ('pebbles', 'ganges_river_pebbles', 1024, 1), ('shingle', 'river_small_rocks', 1024, 1), ('cliff', 'aerial_rocks_02', 1024, 1), ('snow', 'snow_02', 512, 0),
        ('planks', 'weathered_planks', 1024, 1), ('hinoki', 'hinoki_planks', 1024, 1), ('cladding', 'japanese_wooden_wall', 1024, 1),
        ('tiles', 'grey_roof_tiles_02', 1024, 1), ('thatch', 'thatch_roof_angled', 1024, 1), ('plaster', 'beige_wall_001', 512, 1), ('masonry', 'dry_riverbed_rock', 1024, 1)]
total = 0
for name, scan, size, normal in JOBS:
    color = Image.open(SRC / scan / 'diff.jpg').convert('RGB').resize((size, size), Image.LANCZOS)
    arm = np.asarray(Image.open(SRC / scan / 'arm.jpg').convert('RGB').resize((size, size), Image.LANCZOS)).astype(np.float32) / 255
    # Occlusion is folded into the colour; roughness rides in the normal map's blue channel.
    c = np.asarray(color).astype(np.float32) * (.45 + .55 * arm[..., :1])
    p = OUT / f'{name}-color.webp'; Image.fromarray(c.clip(0, 255).astype(np.uint8)).save(p, quality=80, method=6); total += p.stat().st_size; line = f'{name:9s} {p.stat().st_size // 1024:4d}'
    if normal:
        n = np.asarray(Image.open(SRC / scan / 'nor.jpg').convert('RGB').resize((size, size), Image.LANCZOS)).copy(); n[..., 2] = (arm[..., 1] * 255).astype(np.uint8)
        p = OUT / f'{name}-normal.webp'; Image.fromarray(n).save(p, quality=78, method=6); total += p.stat().st_size; line += f' + {p.stat().st_size // 1024}'
    print(line, 'KB  mean', (np.asarray(color).reshape(-1, 3).mean(0)).round().astype(int), flush=True)
print('total', total // 1024, 'KB')
