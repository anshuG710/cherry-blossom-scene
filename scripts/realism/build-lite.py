"""Make the phone set: smaller textures, blossom clusters as single cards, and a lighter lantern.

  python scripts/realism/build-lite.py          needs numpy, pillow and bpy; run it after the other build scripts

Reads src/assets/real and writes src/assets/real/lite. Phones load these instead of the full set (see src/assets.js),
which cuts the download and the graphics memory to a fraction.
"""
import json, math, pathlib, random
import numpy as np
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parents[2] / 'src/assets'; REAL = ROOT / 'real'; OUT = REAL / 'lite'; OUT.mkdir(exist_ok=True)

# name, longest side, quality
JOBS = [*[(f'{n}-color', 512, 78) for n in ('bark', 'meadow', 'turf', 'soil', 'pebbles', 'shingle', 'cliff', 'thatch', 'masonry')], *[(f'{n}-color', 512, 93) for n in ('planks', 'hinoki', 'cladding')],
        *[(f'{n}-normal', 512, 74) for n in ('bark', 'thatch')], ('blossom', 512, 84), ('conifers-color', 1024, 78), ('broadleaf-color', 1024, 80), ('conifers-normal', 512, 74), ('broadleaf-normal', 512, 74),
        ('rocks-color', 1024, 76), ('rocks-normal', 512, 74), ('land-normal', 1024, 82), ('land-mask', 512, 86), *[(f'sky-{n}', 2048, 94) for n in ('golden', 'noon', 'sunset', 'dusk', 'night', 'rain', 'mist')]]
total = 0
for name, side, quality in JOBS:
    im = Image.open(REAL / f'{name}.webp'); k = side / max(im.size); size = tuple(max(1, round(s * k)) for s in im.size)
    if im.mode == 'RGBA':                                        # shrink colour weighted by coverage, so edges do not darken
        a = np.asarray(im, np.float32) / 255; w = a[..., 3:]
        small = lambda x: np.stack([np.asarray(Image.fromarray(x[..., i]).resize(size, Image.BOX)) for i in range(x.shape[-1])], -1)
        cover = small(w); plain = small(a[..., :3]); rgb = np.where(cover > .004, small(a[..., :3] * w) / np.maximum(cover, .004), plain)
        im = Image.fromarray((np.concatenate([rgb, cover], -1).clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA')
        im.save(OUT / f'{name}.webp', quality=quality, method=6, exact=True, alpha_quality=80)
    else: im.convert('RGB').resize(size, Image.LANCZOS).save(OUT / f'{name}.webp', quality=quality, method=6)
    total += (OUT / f'{name}.webp').stat().st_size

# ── Skylight as nine numbers per moment: spherical harmonics of each photograph as sky.js hangs it on the dome ──
MOMENTS = {'golden': (-47, 6), 'noon': (142, 2), 'sunset': (-9, 5), 'dusk': (-9, 5), 'night': (-16, 3), 'rain': (-47, 3), 'mist': (-47, 3)}   # azimuth, lift: keep in step with sky.js
H, W = 180, 360; el = (np.arange(H) + .5) / H * math.pi - math.pi / 2; az = (np.arange(W) + .5) / W * 2 * math.pi - math.pi
E, A = np.meshgrid(el, az, indexing='ij'); X, Y, Z = np.sin(A) * np.cos(E), np.sin(E), -np.cos(A) * np.cos(E); solid = np.cos(E) * (math.pi / H) * (2 * math.pi / W)
basis = np.stack([.282095 + 0 * X, .488603 * Y, .488603 * Z, .488603 * X, 1.092548 * X * Y, 1.092548 * Y * Z, .315392 * (3 * Z * Z - 1), 1.092548 * X * Z, .546274 * (X * X - Y * Y)])
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); under = step(.02, -.18, Y); light = {'below': [round(float((basis[i] * under * solid).sum()), 5) for i in range(9)]}
for name, (azimuth, lift) in MOMENTS.items():
    im = np.asarray(Image.open(REAL / f'sky-{name}.webp').convert('RGB'), np.float32) / 255; im = im * im / np.maximum(1 - im * im, .004); im = np.minimum(im, 9)
    e = np.degrees(np.maximum(E, math.asin(.03))); e = e - lift * (1 - step(0, 65, e)); u = (.5 + (A - math.radians(azimuth)) / (2 * math.pi)) % 1; v = np.clip((e + 7) / 97, .002, .998)
    # average the photograph into cells about as fine as the sampling grid, then read it
    k = max(1, im.shape[1] // 720); im = im[:im.shape[0] // k * k, :im.shape[1] // k * k].reshape(im.shape[0] // k, k, im.shape[1] // k, k, 3).mean((1, 3))
    c = im[np.clip(((1 - v) * im.shape[0]).astype(int), 0, im.shape[0] - 1), np.clip((u * im.shape[1]).astype(int), 0, im.shape[1] - 1)] * (1 - under)[..., None]
    light[name] = [[round(float((c[..., q] * basis[i] * solid).sum()), 5) for q in range(3)] for i in range(9)]
(REAL / 'lite/skylight.json').write_text(json.dumps(light, separators=(',', ':')))

# ── Blossom clusters: our own rendered flowers gathered into four sprays, the far ones in the shade of the near ──
random.seed(5); atlas = Image.open(REAL / 'blossom.webp').convert('RGBA'); cell = lambda c, r: atlas.crop((c * 256, r * 256, c * 256 + 256, r * 256 + 256))
flowers = [cell(0, 0), cell(1, 0), cell(3, 1), cell(0, 0), cell(2, 0), cell(3, 0)]; bud, leaf = cell(0, 1), cell(2, 1); S = 512
sheet = Image.new('RGBA', (S * 2, S * 2))
for v in range(4):
    spray = Image.new('RGBA', (S, S)); n = [13, 12, 14, 11][v]
    spots = []
    for i in range(400):
        a, r = random.uniform(0, 6.283), S * .335 * math.sqrt(random.random()); p = (S / 2 + math.cos(a) * r, S / 2 + math.sin(a) * r * .92)
        if all(math.dist(p, q) > S * .125 for q in spots): spots.append(p)
        if len(spots) == n: break
    for (x, y), extra in [(p, e) for p, e in zip([(S * random.uniform(.2, .8), S * random.uniform(.2, .8)) for _ in range(5)], [leaf, bud, bud, leaf, bud])]:
        s = int(S * .22); e = extra.resize((s, s), Image.LANCZOS).rotate(math.degrees(math.atan2(S / 2 - x, S / 2 - y)) + random.uniform(-40, 40), Image.BICUBIC); spray.alpha_composite(e, (int(x - s / 2), int(y - s / 2)))
    for i, (x, y) in enumerate(spots):
        depth = i / (n - 1); s = int(S * random.uniform(.27, .33)); f = random.choice(flowers).resize((s, s), Image.LANCZOS)
        squeeze = random.uniform(.68, 1); f = f.resize((s, int(s * squeeze)), Image.LANCZOS).rotate(random.uniform(0, 360), Image.BICUBIC, expand=True)
        q = np.asarray(f, np.float32).copy(); q[..., :3] *= np.array([.80, .70, .76]) + (1 - np.array([.80, .70, .76])) * depth; f = Image.fromarray(q.clip(0, 255).astype(np.uint8), 'RGBA')
        # a soft contact shadow on the flowers behind
        dark = np.zeros((f.height, f.width, 4), np.uint8); dark[..., 0], dark[..., 1], dark[..., 2] = 110, 60, 78; dark[..., 3] = (np.asarray(f)[..., 3] * .30).astype(np.uint8)
        under = Image.new('RGBA', (S, S)); under.alpha_composite(Image.fromarray(dark, 'RGBA'), (int(np.clip(x - f.width / 2 + 3, 0, S - f.width)), int(np.clip(y - f.height / 2 + 7, 0, S - f.height))))
        base = np.asarray(spray)[..., 3:4] / 255; u = np.asarray(under, np.float32).copy(); u[..., 3:] *= base; spray.alpha_composite(Image.fromarray(u.astype(np.uint8), 'RGBA'))
        spray.alpha_composite(f, (int(np.clip(x - f.width / 2, 0, S - f.width)), int(np.clip(y - f.height / 2, 0, S - f.height))))
    sheet.paste(spray, (v % 2 * S, v // 2 * S))
q = np.asarray(sheet, np.float32) / 255; w = q[..., 3:]; half = lambda x: x.reshape(S, 2, S, 2, -1).mean((1, 3)); cover = half(w); rgb = half(q[..., :3] * w) / np.maximum(cover, 1e-3)
rgb = np.where(cover > .01, rgb, (q[..., :3] * w).sum((0, 1)) / w.sum())   # clear pixels carry the average petal colour
Image.fromarray((np.concatenate([rgb, cover], -1).clip(0, 1) * 255 + .5).astype(np.uint8), 'RGBA').save(OUT / 'spray.webp', quality=84, method=6, exact=True, alpha_quality=85); total += (OUT / 'spray.webp').stat().st_size

# ── The path lantern with a tenth of its facets ──
import bpy
shapes = json.loads((ROOT / 'blender/lantern.json').read_text()); lite = {}
for name, target in (('lanternMetal', 420), ('lanternGlass', 90)):
    data = shapes[name]['data']; p = np.array(data['attributes']['position']['array'], float).reshape(-1, 3); index = np.array(data['index']['array'] if 'index' in data else range(len(p))).reshape(-1, 3)
    key, inverse = np.unique(np.round(p, 5), axis=0, return_inverse=True); faces = inverse.reshape(-1)[index]; faces = [f for f in faces.tolist() if len(set(f)) == 3]
    me = bpy.data.meshes.new(name); me.from_pydata(key.tolist(), [], faces); me.update(); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, target / len(faces)); done = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); done.calc_loop_triangles()
    v = np.array([q.co for q in done.vertices]); t = np.array([q.vertices for q in done.loop_triangles])
    corner = v[t]; n = np.cross(corner[:, 1] - corner[:, 0], corner[:, 2] - corner[:, 0]); smooth = np.zeros_like(v); [np.add.at(smooth, t[:, i], n) for i in range(3)]; smooth /= np.linalg.norm(smooth, axis=1, keepdims=True) + 1e-12
    lite[name] = {'position': np.round(v, 4).reshape(-1).tolist(), 'normal': np.round(smooth, 3).reshape(-1).tolist(), 'index': t.reshape(-1).tolist()}; print(name, len(faces), '->', len(t), 'triangles')
(ROOT / 'blender/lantern-lite.json').write_text(json.dumps(lite, separators=(',', ':')))
print(len(JOBS) + 1, 'images', total // 1024, 'KB; full set', sum(f.stat().st_size for f in REAL.glob('*.webp')) // 1024, 'KB')
