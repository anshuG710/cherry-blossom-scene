"""Pack CC0 Poly Haven sky captures into small web images that keep their full range of light.

  python scripts/realism/build-skies.py <dir with *.hdr> [name ...]    needs numpy, pillow, opencv-python-headless

Every sky becomes two files. `sky-<name>.bin` is the glow: the radiance blurred to about three degrees and stored as
RGB9E5, true light values the graphics card filters smoothly. `sky-<name>.webp` is the detail: how much brighter or
darker each point is than that glow, in stops (.5 is equal, the ends are two stops away). Eight bits then only carry
small differences, so a clear sky shows no steps. Only elevations above -7 degrees are kept, the sun sits at u=.5.

Also written: src/assets/real/skies.json (sun height, horizon and zenith colours) and lite/skylight.json (each sky as
nine spherical-harmonic numbers, as sky.js hangs it on the dome). lite/ gets the detail at half size.
"""
import json, math, os, pathlib, sys
import cv2, numpy as np
from PIL import Image
REAL = pathlib.Path(__file__).resolve().parents[2] / 'src/assets/real'; LITE = REAL / 'lite'; LITE.mkdir(parents=True, exist_ok=True)
WARM = {'golden': (1.07, 1.0, .90), 'sunset': (1.13, .97, .93)}                    # white balance
AIM = {'golden': (20, True), 'sunset': (0, False)}                                 # degrees from the brightest point to the middle of the glow, and whether to mirror the sky
EVENING = {'golden': ((1.10, .98, .84), 10), 'sunset': ((1.42, .86, .58), 13)}     # light that has crossed more air: a tint that fades with height (degrees)
SKIES = {  # name: (source, mean sky level after exposure, saturation)
    'golden': ('belfast_sunset_puresky', .60, 1.15), 'noon': ('kloofendal_48d_partly_cloudy_puresky', .62, 1.02),
    'sunset': ('kloppenheim_06_puresky', .46, 1.3), 'dusk': ('qwantani_dusk_2_puresky', .16, 1.05),
    'night': ('kloppenheim_02_puresky', .030, .9), 'rain': ('kloofendal_overcast_puresky', .50, .8),
    'mist': ('kloofendal_misty_morning_puresky', .62, .95)}
MOMENTS = {'golden': (-34, 8), 'noon': (142, 2), 'sunset': (-9, 4), 'dusk': (-9, 5), 'night': (-16, 3), 'rain': (-47, 3), 'mist': (-47, 3)}   # azimuth, lift: keep in step with sky.js
FINE = {'night': 66, 'mist': 94, 'dusk': 92}                                      # webp quality: a night full of stars is mostly noise
LOW, STOPS, GLOW = -7.0, 2.0, (128, 35)                        # keep STOPS in step with sky.js

def rgb9e5(c):
    c = np.clip(c, 0, 65408).astype(np.float64); top = c.max(-1); e = np.maximum(-16, np.floor(np.log2(np.maximum(top, 1e-30)))) + 1 + 15
    e = np.where(np.floor(top / 2.0 ** (e - 24) + .5) == 512, e + 1, e); m = np.floor(c / 2.0 ** (e - 24)[..., None] + .5).astype(np.uint32)
    return (e.astype(np.uint32) << 27 | m[..., 2] << 18 | m[..., 1] << 9 | m[..., 0]).astype('<u4')
def enlarge(glow, w, h):                                       # bilinear, wrapping sideways: exactly what the graphics card will do
    H, W = glow.shape[:2]; x = (np.arange(w) + .5) / w * W - .5; y = np.clip((np.arange(h) + .5) / h * H - .5, 0, H - 1)
    i = np.floor(x).astype(int); f = (x - i)[None, :, None].astype(np.float32); j = np.minimum(np.floor(y).astype(int), H - 2); g = (y - j)[:, None, None].astype(np.float32)
    row = glow[:, i % W] * (1 - f) + glow[:, (i + 1) % W] * f; return row[j] * (1 - g) + row[j + 1] * g
def detail(sky, glow, width, path, quality):
    small = cv2.resize(sky, (width, round(sky.shape[0] * width / sky.shape[1])), interpolation=cv2.INTER_AREA)
    d = .5 + np.log2(np.maximum(small, 1e-5) / np.maximum(enlarge(glow, small.shape[1], small.shape[0]), 1e-5)) / (2 * STOPS)
    noise = np.random.default_rng(1).random(d.shape[:2] + (1,)).astype(np.float32)
    Image.fromarray(np.clip(d * 255 + noise, 0, 255).astype(np.uint8)).save(path, quality=quality, method=6); return path.stat().st_size // 1024

# ── Skylight as nine numbers ──
H, W = 180, 360; E, A = np.meshgrid((np.arange(H) + .5) / H * math.pi - math.pi / 2, (np.arange(W) + .5) / W * 2 * math.pi - math.pi, indexing='ij'); X, Y, Z = np.sin(A) * np.cos(E), np.sin(E), -np.cos(A) * np.cos(E); solid = np.cos(E) * (math.pi / H) * (2 * math.pi / W)
basis = np.stack([.282095 + 0 * X, .488603 * Y, .488603 * Z, .488603 * X, 1.092548 * X * Y, 1.092548 * Y * Z, .315392 * (3 * Z * Z - 1), 1.092548 * X * Z, .546274 * (X * X - Y * Y)])
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); under = step(.02, -.18, Y)
def nine(sky, name):
    azimuth, lift = MOMENTS[name]; small = np.minimum(cv2.resize(sky, (720, round(sky.shape[0] * 720 / sky.shape[1])), interpolation=cv2.INTER_AREA), 9)
    e = np.degrees(np.maximum(E, math.asin(.03))); e = e - lift * (1 - step(0, 65, e)); u = (.5 + (A - math.radians(azimuth)) / (2 * math.pi)) % 1; v = np.clip((e + 7) / 97, .002, .998)
    c = small[np.clip(((1 - v) * small.shape[0]).astype(int), 0, small.shape[0] - 1), np.clip((u * small.shape[1]).astype(int), 0, small.shape[1] - 1)] * (1 - under)[..., None]
    return [[round(float((c[..., q] * basis[i] * solid).sum()), 5) for q in range(3)] for i in range(9)]

names = sys.argv[2:] or list(SKIES); light = {}; light['below'] = [round(float((basis[i] * under * solid).sum()), 5) for i in range(9)]; seen = {}
for name in names:
    src, level, sat = SKIES[name]
    im = cv2.imread(str(pathlib.Path(sys.argv[1]) / (src + '.hdr')), cv2.IMREAD_UNCHANGED)[..., ::-1].astype(np.float32)
    H0, W0 = im.shape[:2]; lum = im @ np.array([.2126, .7152, .0722], np.float32); el = (90 - (np.arange(H0) + .5) / H0 * 180)
    soft = cv2.GaussianBlur(np.minimum(lum, np.percentile(lum, 99.995)), (0, 0), 6); soft[el < 0] = 0
    y, x = np.unravel_index(np.argmax(soft), soft.shape); aim, mirror = AIM.get(name, (0, False)); x += round(aim / 360 * W0)
    im = np.roll(im, W0 // 2 - x, axis=1); lum = np.roll(lum, W0 // 2 - x, axis=1)
    if mirror: im, lum = im[:, ::-1], lum[:, ::-1]
    keep = el > 0; weight = np.cos(np.radians(el[keep]))[:, None]; mean = (np.minimum(lum[keep], np.percentile(lum[keep], 99)) * weight).sum() / (weight.sum() * W0)
    im *= level / mean * np.array(WARM.get(name, (1, 1, 1)), np.float32)
    if name in EVENING: tint, reach = EVENING[name]; low = np.exp(-np.maximum(el, 0) / reach)[:, None, None].astype(np.float32); im *= 1 + (np.array(tint, np.float32) - 1) * low
    g = (im @ np.array([.2126, .7152, .0722], np.float32))[..., None]; im = np.maximum(0, g + (im - g) * sat)
    band = lambda a, b, u0=0, u1=1: np.minimum(im[(el > a) & (el < b)][:, int(u0 * W0):int(u1 * W0)], 6).reshape(-1, 3).mean(0)
    seen[name] = dict(elevation=round(float(el[y]), 2), horizon=band(.5, 7).round(4).tolist(), glow=band(.5, 9, .45, .55).round(4).tolist(),
                      away=np.mean([band(.5, 7, 0, .15), band(.5, 7, .85, 1)], 0).round(4).tolist(), zenith=band(50, 90).round(4).tolist())
    sky = np.minimum(im[el > LOW], 30); wide = np.concatenate([sky[:, -256:], sky, sky[:, :256]], 1)
    blurred = cv2.GaussianBlur(np.log2(np.maximum(wide, 1e-4)), (0, 0), W0 / GLOW[0] * .75, borderType=cv2.BORDER_REPLICATE)[:, 256:-256]      # the middle in stops, so bright and dark have equal room
    glow = 2 ** cv2.resize(blurred, GLOW, interpolation=cv2.INTER_AREA); (REAL / f'sky-{name}.bin').write_bytes(rgb9e5(glow[::-1]).tobytes())  # bottom row first, as textures are
    big = detail(sky, glow, 4096, REAL / f'sky-{name}.webp', FINE.get(name, 88)); lite = detail(sky, glow, 2048, LITE / f'sky-{name}.webp', FINE.get(name, 88)); light[name] = nine(sky, name)
    print(f'{name:7s} sun {seen[name]["elevation"]:6.2f}  detail {big:4d} KB, phones {lite:4d} KB, glow {(REAL / f"sky-{name}.bin").stat().st_size // 1024} KB, horizon', seen[name]['horizon'], flush=True)
part = REAL / f'.skies-{names[0]}.json'
if len(names) < len(SKIES): part.write_text(json.dumps([seen, {n: light[n] for n in [*names, 'below']}]))    # several runs side by side: the last one gathers them
parts = [json.loads(p.read_text()) for p in REAL.glob('.skies-*.json')]; known = json.loads((REAL / 'skies.json').read_text())['skies'] if (REAL / 'skies.json').exists() else {}
if (LITE / 'skylight.json').exists(): light = json.loads((LITE / 'skylight.json').read_text()) | light
seen = known | {k: v for p in parts for k, v in p[0].items()} | seen; light |= {k: v for p in parts for k, v in p[1].items()}
if len(seen) == len(SKIES):
    (REAL / 'skies.json').write_text(json.dumps(dict(low=LOW, skies={n: seen[n] for n in SKIES}), indent=1) + '\n'); (LITE / 'skylight.json').write_text(json.dumps({n: light[n] for n in ['below', *SKIES]}, separators=(',', ':')))
    for p in REAL.glob('.skies-*.json'): p.unlink()
