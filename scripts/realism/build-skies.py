"""Pack CC0 Poly Haven sky captures into small web images.

  python scripts/realism/build-skies.py <dir with *.hdr> [preview_dir]    needs numpy, pillow, opencv-python-headless

Only elevations above -7 degrees are kept. Radiance is stored as sqrt(c/(1+c)) so highlights survive 8 bits,
the sun is centred at u=.5, and src/assets/real/skies.json records its elevation and the horizon colours.
"""
import json, os, pathlib, sys
os.environ['OPENCV_IO_ENABLE_OPENEXR'] = '1'
import cv2, numpy as np
from PIL import Image
OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'; OUT.mkdir(parents=True, exist_ok=True)
WARM = {'golden': (1.07, 1.0, .90), 'sunset': (1.16, .97, .90)}                    # white balance
SKIES = {  # name: (source, mean sky level after exposure, saturation)
    'golden': ('belfast_sunset_puresky', .60, 1.15), 'noon': ('kloofendal_48d_partly_cloudy_puresky', .62, 1.02),
    'sunset': ('citrus_orchard_road_puresky', .46, 1.35), 'dusk': ('qwantani_dusk_2_puresky', .16, 1.05),
    'night': ('kloppenheim_02_puresky', .030, .9), 'rain': ('kloofendal_overcast_puresky', .50, .8),
    'mist': ('kloofendal_misty_morning_puresky', .62, .95)}
LOW = -7.0
info = {}
for name, (src, level, sat) in SKIES.items():
    im = cv2.imread(str(pathlib.Path(sys.argv[1]) / (src + '.hdr')), cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32)
    H, W = im.shape[:2]; lum = im @ np.array([.2126, .7152, .0722], np.float32)
    el = (90 - (np.arange(H) + .5) / H * 180)
    soft = cv2.GaussianBlur(np.minimum(lum, np.percentile(lum, 99.995)), (0, 0), 6); soft[el < 0] = 0
    y, x = np.unravel_index(np.argmax(soft), soft.shape)
    im = np.roll(im, W // 2 - x, axis=1); lum = np.roll(lum, W // 2 - x, axis=1)
    keep = el > 0; weight = np.cos(np.radians(el[keep]))[:, None]
    mean = (np.minimum(lum[keep], np.percentile(lum[keep], 99)) * weight).sum() / (weight.sum() * W)
    im *= level / mean * np.array(WARM.get(name, (1, 1, 1)), np.float32)
    g = (im @ np.array([.2126, .7152, .0722], np.float32))[..., None]; im = np.maximum(0, g + (im - g) * sat)
    band = lambda a, b, u0=0, u1=1: np.minimum(im[(el > a) & (el < b)][:, int(u0 * W):int(u1 * W)], 6).reshape(-1, 3).mean(0)
    info[name] = dict(elevation=round(float(el[y]), 2), horizon=band(.5, 7).round(4).tolist(), glow=band(.5, 9, .45, .55).round(4).tolist(),
                      away=np.mean([band(.5, 7, 0, .15), band(.5, 7, .85, 1)], 0).round(4).tolist(), zenith=band(50, 90).round(4).tolist())
    crop = im[el > LOW]; height = crop.shape[0]
    enc = np.sqrt(np.minimum(crop, 30) / (1 + np.minimum(crop, 30)))
    enc = np.clip(enc * 255 + np.random.default_rng(1).random(enc.shape), 0, 255).astype(np.uint8)
    p = OUT / f'sky-{name}.webp'; Image.fromarray(enc).save(p, quality=93, method=5)
    info[name]['rows'] = height
    print(name, 'sun', info[name]['elevation'], crop.shape, p.stat().st_size // 1024, 'KB', 'horizon', info[name]['horizon'], flush=True)
    if len(sys.argv) > 2: cv2.imwrite(f'{sys.argv[2]}/sky-{name}.jpg', (np.clip(1 - np.exp(-cv2.resize(crop, (1024, height // 4)) * 1.3 * (1 if level > .1 else 6)), 0, 1)[..., ::-1] ** (1 / 2.2) * 255).astype(np.uint8))
(OUT / 'skies.json').write_text(json.dumps(dict(low=LOW, skies=info), indent=1) + '\n')
