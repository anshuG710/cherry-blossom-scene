"""Heads, eyes and hair for the villagers, from MakeHuman's CC0 assets (makehumancommunity.org; base mesh, targets, skins,
eyes, eyebrows, eyelashes and hair were released as CC0 in September 2020).

    python scripts/realism/build-heads.py <makehuman/data of the git repository> <makehuman/data of the 1.2.0 release>

The git repository has the base mesh and its morph targets; the release has the skins and the hair (compiled .npz/.mhpxy).
Needs numpy and Pillow, no Blender. Only the head and the neck are taken: everybody stays dressed as they were.

What comes out (src/assets/real):
  heads.bin, heads.json   seven heads (a child; young, middle-aged and old men and women) fitted to the villagers' own head joint,
                          each with eyes, brows and lashes, and five movements of the face; eight heads of hair
  heads.webp              their skins side by side, with one eye, one brow and one row of lashes
  hair.webp               the strands of the eight heads of hair: brightness, and where there is hair at all
"""
import sys, json, pathlib
import numpy as np
from PIL import Image

MH, EX = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]); OUT = pathlib.Path(__file__).parents[2] / 'src/assets/real'
EYE = np.array([0, 1.8505, .078]); HEAD_TALL = .262          # where the villagers' eyes are (face.js), and chin to crown, in their rest metres
ATLAS = 2048; CELL = (547, 1008); SIDE = 190; NECK = (400, 268); HAIR_CELL = 512
# Where the pieces lie in MakeHuman's skin picture (u0, v0, u1, v1). Nothing else of that picture is taken along.
BOX = {'head': (.635, .143, 1., .824), 'neck': (.21, .79, .55, .98), 'mouth': (.75, .006, .93, .142)}

def load_obj(path):
    v, vt, faces, groups, g = [], [], [], [], None
    for line in open(path):
        if line.startswith('v '): v.append([float(x) for x in line.split()[1:4]])
        elif line.startswith('vt '): vt.append([float(x) for x in line.split()[1:3]])
        elif line.startswith('g '): g = line.split()[1]
        elif line.startswith('f '): faces.append([[int(a) - 1 for a in p.split('/')[:2]] for p in line.split()[1:]]); groups.append(g)
    return np.array(v), np.array(vt), np.array(faces), np.array(groups)
V0, VT, F, G = load_obj(MH / '3dobjs/base.obj'); N = len(V0); body = F[G == 'body']
_targets = {}
def target(name):
    if name not in _targets:
        d = np.zeros((N, 3))
        for line in open(MH / 'targets' / f'{name}.target'):
            if line[0] in '#\n': continue
            p = line.split(); d[int(p[0])] = [float(p[1]), float(p[2]), float(p[3])]
        _targets[name] = d
    return _targets[name]
centre = lambda V, group: V[np.unique(F[G == group][:, :, 0])].mean(0)

def load_proxy(folder, name):
    m, p = np.load(EX / folder / name / f'{name}.npz'), np.load(EX / folder / name / f'{name}.mhpxy')
    return dict(texco=m['texco'], fvert=m['fvert'], fuvs=m['fuvs'], ref=p['ref_vIdxs'], w=p['weights'], off=p['offsets'] if 'offsets' in p.files else None, den=p['tmat_scale'], idx=p['tmat_scale_idx'].reshape(3, 2))
def fit(pxy, V):
    if pxy['off'] is None: return V[pxy['ref']]                    # eyes and lashes ride on helper points of the base mesh itself
    scale = np.array([abs(V[a][k] - V[b][k]) / pxy['den'][k] for k, (a, b) in enumerate(pxy['idx'])])
    return (V[pxy['ref']] * pxy['w'][:, :, None]).sum(1) + pxy['off'] * scale

def corners(fvert, fuvs):
    """Quads as triangles, with one vertex for every pair of a point and a place in the picture."""
    seen, pairs, tris = {}, [], []
    for fv, fu in zip(fvert, fuvs):
        ids = []
        for a, b in zip(fv, fu):
            key = (int(a), int(b))
            if key not in seen: seen[key] = len(pairs); pairs.append(key)
            ids.append(seen[key])
        tris += [[ids[0], ids[1], ids[2]], [ids[0], ids[2], ids[3]]] if len(set(ids)) == 4 else [[ids[0], ids[1], ids[2]]]
    pairs = np.array(pairs); return pairs[:, 0], pairs[:, 1], np.array(tris)
def normals(P, tris, weld):
    """Smooth normals; `weld` says which vertices are one point, so that no seam shows where the picture is cut."""
    n = np.zeros((weld.max() + 1, 3)); fn = np.cross(P[tris[:, 1]] - P[tris[:, 0]], P[tris[:, 2]] - P[tris[:, 0]])
    for k in range(3): np.add.at(n, weld[tris[:, k]], fn)
    n = n[weld]; return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
smooth = lambda a, b, x: np.clip((x - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((x - a) / (b - a), 0, 1))

# ── Who there is ────────────────────────────────────────────────────────────────────────────────────────────────────────
macro = lambda sex, age: target(f'macrodetails/asian-{sex}-{age}') + target(f'macrodetails/universal-{sex}-{age}-averagemuscle-averageweight')
VARIANTS = [
    ('child', [('female', 'child', .5), ('male', 'child', .5)], 'young_lightskinned_female_diffuse3'),
    ('young-m', [('male', 'young', 1)], 'young_lightskinned_male_diffuse3'), ('young-f', [('female', 'young', 1)], 'young_lightskinned_female_diffuse3'),
    ('mid-m', [('male', 'young', .6), ('male', 'old', .4)], 'middleage_lightskinned_male_diffuse2'), ('mid-f', [('female', 'young', .6), ('female', 'old', .4)], 'middleage_lightskinned_female_diffuse2'),
    ('old-m', [('male', 'young', .2), ('male', 'old', .8)], 'old_lightskinned_male_diffuse2'), ('old-f', [('female', 'young', .2), ('female', 'old', .8)], 'old_lightskinned_female_diffuse2'),
]
SKINS = []; [SKINS.append(s) for _, _, s in VARIANTS if s not in SKINS]
def unit(*names): return sum(target(f'expression/units/asian/{n}') for n in names)
MOVES = [('open', unit('mouth-open')), ('smile', unit('mouth-corner-puller') + .35 * unit('mouth-elevation')), ('round', unit('mouth-pursing')), ('blink', unit('eye-left-closure', 'eye-right-closure')), ('brow', unit('eyebrows-left-up', 'eyebrows-right-up'))]
eyes, brows, lashes = load_proxy('eyes', 'low-poly'), load_proxy('eyebrows', 'eyebrow001'), load_proxy('eyelashes', 'eyelashes01')
HAIR = ['short01', 'short02', 'short04', 'bob01', 'bob02', 'long01', 'ponytail01', 'braid01']; hair = {name: load_proxy('hair', name) for name in HAIR}

def eyes_and_crown(V):
    """Between the eyes, and the top of the skull."""
    return (centre(V, 'joint-l-eye') + centre(V, 'joint-r-eye')) / 2, V[:13380, 1].max()
def chin_of(V, mid):
    """The lowest point of the jaw in front: below it the surface runs back to the throat."""
    front = V[:13380]; strip = front[(np.abs(front[:, 0]) < .12) & (front[:, 1] < mid[1] - .5) & (front[:, 1] > mid[1] - 1.9) & (front[:, 2] > mid[2] - .75)]
    order = strip[np.argsort(strip[:, 1])]; return order[:6, 1].mean()

# The atlas: six skins in two rows of three; beside them the eye, the brow, the lashes, the inside of the mouth, and six necks.
X = 3 * CELL[0] + 6; cells = {s: (i % 3 * CELL[0], i // 3 * CELL[1]) for i, s in enumerate(SKINS)}; necks = {s: (X, 400 + i * (NECK[1] + 4)) for i, s in enumerate(SKINS)}
side = {'eye': (X, 4), 'brow': (X + 200, 4), 'lash': (X, 200)}; MOUTH = (X + 200, 200, 190, 140); DARK = (X + 200, 345, 40, 40)
def islands(quads):
    """Which piece of the picture each corner belongs to: 0 head, 1 neck, 2 inside the mouth, 3 behind the eyes."""
    parent = {}
    def find(a):
        while parent.setdefault(a, a) != a: parent[a] = parent[parent[a]]; a = parent[a]
        return a
    for q in quads[:, :, 1]:
        r = find(int(q[0]))
        for k in q[1:]: parent[find(int(k))] = r
    out = {}
    for k in parent:
        r = find(k); out.setdefault(r, []).append(k)
    kind = {}
    for r, ks in out.items():
        u, v = VT[ks].mean(0); c = 1 if v > .79 and u < .6 else 2 if v < .143 else 3 if u < .2 else 0
        for k in ks: kind[k] = c
    return kind
def into(uv, box, rect):
    u0, v0, u1, v1 = box; px, py, w, h = rect; return np.stack([(px + (uv[:, 0] - u0) / (u1 - u0) * w) / ATLAS, 1 - (py + (v1 - uv[:, 1]) / (v1 - v0) * h) / ATLAS], 1)
atlas = Image.new('RGBA', (ATLAS, ATLAS), (150, 110, 90, 255)); blob, table = bytearray(), {'heads': {}, 'hair': {}, 'moves': [m for m, _ in MOVES]}
def put(array, dtype):
    while len(blob) % 4: blob.append(0)
    at = len(blob); blob.extend(np.ascontiguousarray(array, dtype=dtype).tobytes()); return at

rest_of = {}
for name, mix, skin in VARIANTS:
    V = V0 + sum(w * macro(sex, age) for sex, age, w in mix); mid, crown = eyes_and_crown(V); chin = chin_of(V, mid); s = HEAD_TALL / (crown - chin)
    rest = lambda P, mid=mid, s=s: (P - mid) * s + EYE
    R = rest(V); rest_of[name] = (V, rest)
    # The head and the neck, down into the collar.
    keep = np.zeros(N, bool); b = R[:13380]; keep[:13380] = (b[:, 1] > 1.70) | (np.hypot(b[:, 0], b[:, 2] + .02) < .082) & (b[:, 1] > 1.575) | (b[:, 1] > 1.655) & (b[:, 2] > 0) & (np.abs(b[:, 0]) < .09)
    quads = body[keep[body[:, :, 0]].all(1)]; pi, ui, tris = corners(quads[:, :, 0], quads[:, :, 1])
    kind = islands(quads); cls = np.array([kind[int(k)] for k in ui]); uv = VT[ui]; cx, cy = cells[skin]; nx, ny = necks[skin]
    placed = np.where((cls == 0)[:, None], into(uv, BOX['head'], (cx, cy, *CELL)), np.where((cls == 1)[:, None], into(uv, BOX['neck'], (nx, ny, *NECK)), np.where((cls == 2)[:, None], into(uv, BOX['mouth'], MOUTH), np.array([[(DARK[0] + 20) / ATLAS, 1 - (DARK[1] + 20) / ATLAS]]))))
    # The neck narrows into the collar: what MakeHuman spreads towards the shoulders would lie on top of the cloth.
    neck = R[pi].copy(); r = np.hypot(neck[:, 0], neck[:, 2] + .02); most = .043 + .033 * smooth(1.585, 1.69, neck[:, 1]); pull = np.where((cls == 1) & (r > most), most / np.maximum(r, 1e-6), 1.); neck[:, 0] *= pull; neck[:, 2] = (neck[:, 2] + .02) * pull - .02
    P = [neck]; UV = [placed]; T = [tris]; part = [np.zeros(len(pi), np.uint8)]; weld = [pi]; D = [[rest(V + d)[pi] - R[pi] for _, d in MOVES]]
    base = len(pi); welded = N
    for kind, (pxy, cell) in enumerate([(eyes, 'eye'), (brows, 'brow'), (lashes, 'lash')], 1):
        C = rest(fit(pxy, V)); qi, qu, qt = corners(pxy['fvert'], pxy['fuvs']); px, py = side[cell]
        P.append(C[qi]); UV.append(into(pxy['texco'][qu], (0, 0, 1, 1), (px, py, SIDE, SIDE))); T.append(qt + base); part.append(np.full(len(qi), kind, np.uint8)); weld.append(qi + welded)
        D.append([rest(fit(pxy, V + d))[qi] - C[qi] for _, d in MOVES]); base += len(qi); welded += len(C)
    P, UV, T, part, weld = np.concatenate(P), np.concatenate(UV), np.concatenate(T), np.concatenate(part), np.concatenate(weld); D = [np.concatenate([d[m] for d in D]) for m in range(len(MOVES))]
    _, weld = np.unique(weld, return_inverse=True); Nn = normals(P, T, weld)
    # The eyes do not move with the lids, and nothing above the jaw follows the chest.
    for d in D: d[part == 1] = 0
    wh = np.where(part == 0, smooth(1.655, 1.75, P[:, 1]), 1.); bone = np.tile(np.array([3, 2, 0, 0], np.uint8), (len(P), 1)); first = np.round(wh * 255); weight = np.stack([first, 255 - first, 0 * wh, 0 * wh], 1)          # they must add up to 255 exactly, or the skin is pulled towards the middle of the map
    reach = [float(np.abs(d).max()) or 1e-6 for d in D]; size = float(np.abs(P).max()) * 1.001
    entry = dict(size=size, vertices=len(P), indices=int(T.size), reach=reach, skin=skin,
                 position=put(P / size * 32767, np.int16), normal=put(np.concatenate([Nn * 127, part[:, None]], 1), np.int8), uv=put(np.clip(UV, 0, 1) * 65535, np.uint16),
                 moves=[put(np.concatenate([d / r * 127, np.zeros((len(P), 1))], 1), np.int8) for d, r in zip(D, reach)], bone=put(bone, np.uint8), weight=put(weight, np.uint8), index=put(T, np.uint16))
    table['heads'][name] = entry; print(f'{name:8s} {len(P):5d} points {len(T):5d} triangles  chin {(chin - mid[1]) * s + EYE[1]:.3f} crown {(crown - mid[1]) * s + EYE[1]:.3f}  scale {s:.4f}', flush=True)

# ── The skins, the eye, the brow, the lashes ────────────────────────────────────────────────────────────────────────────
srgb = lambda a: np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)
tones = {}
def cut(im, box, size):
    u0, v0, u1, v1 = box; S = im.size[0]; return im.crop((round(u0 * S), round((1 - v1) * S), round(u1 * S), round((1 - v0) * S))).resize(size, Image.LANCZOS)
for skin, (cx, cy) in cells.items():
    im = Image.open(EX / 'skins/textures' / f'{skin}.png').convert('RGB'); crop = cut(im, BOX['head'], CELL); atlas.paste(crop, (cx, cy)); atlas.paste(cut(im, BOX['neck'], NECK), necks[skin])
    if skin == SKINS[0]: atlas.paste(cut(im, BOX['mouth'], MOUTH[2:]), MOUTH[:2])
    a = np.asarray(crop).astype(np.float32) / 255; h, w = a.shape[:2]; tones[skin] = [round(float(x), 4) for x in srgb(a[int(h * .40):int(h * .60), int(w * .30):int(w * .70)]).reshape(-1, 3).mean(0)]
atlas.paste(Image.new('RGBA', DARK[2:], (52, 14, 12, 255)), DARK[:2])
for name, entry in table['heads'].items(): entry['tone'] = tones[entry['skin']]
for cell, path in (('eye', EX / 'eyes/materials/brown_eye.png'), ('brow', EX / 'eyebrows/eyebrow001/eyebrow001.png'), ('lash', EX / 'eyelashes/eyelashes01/eyelashes01.png')):
    im = Image.open(path).convert('RGBA').resize((SIDE, SIDE), Image.LANCZOS)
    if cell == 'eye': im.putalpha(255)
    atlas.paste(im, side[cell])
atlas.save(OUT / 'heads.webp', quality=86, alpha_quality=90, method=6); print('heads.webp', (OUT / 'heads.webp').stat().st_size // 1024, 'KB', tones)

# ── Hair: fitted to every grown head, and the mean of those kept ────────────────────────────────────────────────────────
sheet = Image.new('RGBA', (HAIR_CELL * 4, HAIR_CELL * 2), (128, 128, 128, 0)); grown = [v for v in rest_of if v != 'child']
for i, name in enumerate(HAIR):
    pxy = hair[name]; C = np.mean([rest_of[v][1](fit(pxy, rest_of[v][0])) for v in grown], 0); qi, qu, T = corners(pxy['fvert'], pxy['fuvs']); P = C[qi]; cx, cy = i % 4 * HAIR_CELL, i // 4 * HAIR_CELL
    uv = pxy['texco'][qu] % 1.0000001; UV = np.stack([(cx + uv[:, 0] * HAIR_CELL) / sheet.size[0], 1 - (cy + (1 - uv[:, 1]) * HAIR_CELL) / sheet.size[1]], 1); Nn = normals(P, T, qi)
    hang = np.clip((1.74 - P[:, 1]) / .34, 0, 1); wh = smooth(1.60, 1.72, P[:, 1]); size = float(np.abs(P).max()) * 1.001
    table['hair'][name] = dict(size=size, vertices=len(P), indices=int(T.size), position=put(P / size * 32767, np.int16), normal=put(np.concatenate([Nn * 127, hang[:, None] * 127], 1), np.int8), uv=put(np.clip(UV, 0, 1) * 65535, np.uint16),
                               bone=put(np.tile(np.array([3, 2, 0, 0], np.uint8), (len(P), 1)), np.uint8), weight=put(np.stack([np.round(wh * 255), 255 - np.round(wh * 255), 0 * wh, 0 * wh], 1), np.uint8), index=put(T, np.uint16))
    png = next((EX / 'hair' / name).glob('*_diffuse.png')); im = np.asarray(Image.open(png).convert('RGBA').resize((HAIR_CELL, HAIR_CELL), Image.LANCZOS)).astype(np.float32) / 255
    lum = im[..., :3] @ np.array([.3, .59, .11]); seen = im[..., 3] > .5; lum = np.clip(lum / max(lum[seen].mean(), 1e-3) * .5, 0, 1); cell = np.dstack([lum, lum, lum, im[..., 3]])
    sheet.paste(Image.fromarray((cell * 255).astype(np.uint8), 'RGBA'), (cx, cy)); print(f'{name:11s} {len(P):5d} points {len(T):5d} triangles  y {P[:, 1].min():.2f} to {P[:, 1].max():.2f}', flush=True)
sheet.save(OUT / 'hair.webp', quality=82, alpha_quality=90, method=6); print('hair.webp', (OUT / 'hair.webp').stat().st_size // 1024, 'KB')
(OUT / 'heads.bin').write_bytes(blob); (OUT / 'heads.json').write_text(json.dumps(table, separators=(',', ':'))); print('heads.bin', len(blob) // 1024, 'KB')
