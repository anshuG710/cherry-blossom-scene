"""Nandi, the bull who lies before the Shiva temple, cut from one block of dark stone.

The figure is a signed-distance sculpture: a resting zebu bull with hump, dewlap and folded legs, dressed the way temple bulls
are carved, with bell garlands, a head harness, a bordered saddle cloth and a base of lotus petals. It is meshed, reduced, unwrapped,
and everything finer than the mesh (beads, folds, chisel marks) goes into a relief map measured from the sculpture itself.

  pip install bpy scikit-image scipy pillow xatlas
  python scripts/realism/build-nandi.py                 writes nandi.json, nandi.bin, nandi-surface.webp and the light copies
  python scripts/realism/build-nandi.py --look DIR      only renders the sculpture, for judging the carving

Axes: x to his left, y up from the top of the base slab, z the way he looks. Metres.
Relief map: red and green the normal along u and v, blue how open the spot is to the sky."""
import json, multiprocessing, pathlib, sys
import bpy, numpy as np
from scipy import ndimage
from skimage.measure import marching_cubes
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from sculpt import OUT, V, ball, cone, rot, smin

LO, HI = V(-.42, -.105, -.80), V(.42, 1.16, .84)
unit = lambda a: a / (np.linalg.norm(a, axis=-1, keepdims=True) + 1e-12)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
smax = lambda a, b, k: -smin(-a, -b, k)

# ── Tools ──
_dice = np.random.default_rng(11).random((48, 48, 48)).astype(np.float32)
def noise(p, scale, seed=0):
    """Smooth noise from -1 to 1, `scale` metres from one bump to the next."""
    return ndimage.map_coordinates(_dice, (p / scale + seed * 7.3).T, order=1, mode='grid-wrap') * 2 - 1
def plate(points, grid=.002, pad=.12):
    """Distance to a closed outline in a plane, looked up from a table."""
    P = np.array(points, float); lo, hi = P.min(0) - pad, P.max(0) + pad; n = np.ceil((hi - lo) / grid).astype(int) + 1
    q = np.stack(np.meshgrid(lo[0] + np.arange(n[0]) * grid, lo[1] + np.arange(n[1]) * grid, indexing='ij'), -1); d = np.full(q.shape[:2], 9.); inside = np.zeros(q.shape[:2], bool)
    for a, b in zip(P, np.roll(P, -1, 0)):
        e = b - a; t = np.clip(((q - a) @ e) / (e @ e), 0, 1); d = np.minimum(d, np.linalg.norm(q - a - t[..., None] * e, axis=-1))
        cross = (a[1] > q[..., 1]) != (b[1] > q[..., 1]); inside ^= cross & (q[..., 0] < (b[0] - a[0]) * (q[..., 1] - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    d = np.where(inside, -d, d)
    return lambda u, v: ndimage.map_coordinates(d, np.stack([(u - lo[0]) / grid, (v - lo[1]) / grid]), order=1, mode='nearest')
def curve(points, n):
    """A smooth line through the points (Catmull-Rom), as n points evenly spaced along it."""
    P = np.array(points, float); Q = np.concatenate([[2 * P[0] - P[1]], P, [2 * P[-1] - P[-2]]]); out = []
    for i in range(len(P) - 1):
        a, b, c, d = Q[i:i + 4]; t = np.linspace(0, 1, 24, endpoint=False)[:, None]; out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return along(np.concatenate(out + [P[-1:]]), n)
def along(line, n, closed=False):
    if closed: line = np.concatenate([line, line[:1]])
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]); at = np.linspace(0, s[-1], n, endpoint=not closed); return np.stack([np.interp(at, s, line[:, k]) for k in range(line.shape[1])], 1)
length = lambda line, closed=False: float(np.linalg.norm(np.diff(np.concatenate([line, line[:1]]) if closed else line, axis=0), axis=1).sum())
def hose(line, radii):
    """A tube along a line with its own thickness at every point."""
    parts = [cone(a, b, ra, rb) for a, b, ra, rb in zip(line, line[1:], radii, radii[1:])]
    def f(p):
        d = parts[0](p)
        for q in parts[1:]: d = np.minimum(d, q(p))
        return d
    return f

# ── The head, in its own frame: x to the side, v up from the face, w from the poll down to the muzzle ──
SHORT = .90; DROOP = np.radians(34); POLL = V(0, .835, .455); ACROSS, DOWN = V(0, np.cos(DROOP), np.sin(DROOP)), V(0, -np.sin(DROOP), np.cos(DROOP))
def from_head(x, v, w): return POLL + V(1, 0, 0) * x + ACROSS * v + DOWN * w * SHORT
SKULL = [ball((0, .010, .045), (.090, .080, .090)), ball((0, .036, .088), (.086, .050, .088)), ball((0, .022, .160), (.068, .050, .110)), ball((0, .016, .235), (.058, .048, .095)), ball((.038, -.034, .095), (.049, .074, .092), (0, -10, 0)), ball((0, -.045, .175), (.050, .050, .115))]
MUZZLE = [ball((0, .003, .298), (.065, .060, .060)), ball((.031, .009, .322), (.038, .046, .036))]
LIP = ball((0, -.048, .290), (.047, .030, .052))
NOSTRIL = [ball((.0385, .018, .347), (.0145, .0110, .0125), (0, 28, 24)), ball((.0510, .009, .336), (.0085, .0068, .0115), (10, 50, 0))]
def mouth(x, w): return -.0265 - .030 * np.clip((.31 - w) / .11, 0, 1) ** 1.6 + .006 * np.cos(x * 60)
def lips(p):
    """How deep in the line of the mouth, 0 to 1."""
    q = p - POLL; x, v, w = np.abs(q[:, 0]), q @ ACROSS, q @ DOWN / SHORT; return np.exp(-((v - mouth(x, w)) / .0034) ** 4) * step(.180, .196, w) * (np.abs(head(p)) < .005)
def head(p):
    q = p - POLL; x, v, w = np.abs(q[:, 0]), q @ ACROSS, q @ DOWN / SHORT; s = np.stack([x, v, w], 1)
    d = SKULL[0](s)
    for f in SKULL[1:]: d = smin(d, f(s), .030)
    d -= .0028 * np.exp(-(x / .024) ** 2 - ((w - .20) / .06) ** 2) * step(-.01, .02, v)                                  # the ridge of the nose
    nose = smin(MUZZLE[0](s), MUZZLE[1](s), .020); d = smin(d, nose, .026)
    d = smax(d, w + .16 * v - .3475, .020); d = smin(d, LIP(s), .007)                                                                                             # the mouth stays a line between nose and lip
    line = mouth(x, w); d = smax(d, -np.maximum(np.maximum(np.abs(v - line) - .0022, .190 - w), -d - .009), .003)
    d = smin(d, ball((.0400, .019, .340), (.024, .020, .016), (0, 25, 20))(s), .008)
    for f in NOSTRIL: d = smax(d, -f(s), .004)
    d = smax(d, -np.maximum(np.maximum(x - .0016, -d - .004), .335 - w), .003)                                            # the split of the upper lip
    for i in range(4): d += .0011 * np.exp(-((w - .262 + i * .0105 + v * .25) / .0022) ** 2) * step(-.03, .0, v) * step(.028, .040, x)     # wrinkles behind the nose
    # Socket, brow and cheek bone.
    d += .0070 * np.exp(-(((w - EYE[2]) / .044) ** 2 + ((v - EYE[1]) / .030) ** 2)) * step(.03, .05, x)
    d -= .007 * np.exp(-(((w - .150) / .050) ** 2 + ((v + .012 + (w - .15) * .2) / .010) ** 2)) * (x > .02)
    return d
EYE = V(.078, .020, .118)

# ── The body ──
_neck = curve([(0, .47, .13), (0, .595, .285), (0, .72, .395), (0, .81, .455)], 9); _neckR = np.interp(np.linspace(0, 1, 9), [0, .35, .7, 1], [.195, .160, .128, .108])
NECK = [cone(a * V(1, 1, 1), b, ra, rb) for a, b, ra, rb in zip(_neck, _neck[1:], _neckR, _neckR[1:])]
TORSO = [(ball((0, .275, -.16), (.232, .232, .46)), 0), (ball((0, .165, -.15), (.262, .185, .42)), .05), (ball((0, .345, .16), (.205, .235, .235)), .06), (ball((0, .335, -.45), (.205, .195, .215)), .05), (ball((0, .20, .335), (.150, .185, .165)), .06),
         (cone((0, .485, -.52), (0, .490, .00), .030, .030), .05), (ball((.112, .440, -.470), (.042, .034, .070), (0, 14, 0)), .07), (ball((.045, .418, -.595), (.030, .036, .050)), .08)]
HUMP = ball((0, .615, .075), (.088, .150, .128), (-20, 0, 0))
SHOULDER = [ball((.158, .365, .175), (.070, .185, .125), (24, 0, 0)), ball((.165, .245, .300), (.072, .080, .078))]
THIGH = [ball((.176, .245, -.400), (.122, .225, .215), (-22, 0, 0)), ball((.232, .190, -.225), (.070, .125, .105), (20, 0, 0))]
SHANK = [cone((.262, .150, -.235), (.288, .078, -.560), .070, .046), ball((.290, .072, -.592), (.043, .056, .050))]
HIND = [cone((.292, .056, -.585), (.312, .044, -.300), .035, .030), ball((.313, .044, -.282), (.037, .041, .040)), cone((.313, .044, -.270), (.313, .038, -.215), .031, .030)]
ARM = [cone((.172, .245, .300), (.202, .140, .125), .074, .062)]
# His right foreleg is folded under him, the left stands on its hoof: he could get up any moment.
FOLDED = [cone((-.206, .118, .120), (-.206, .078, .480), .066, .047), ball((-.207, .073, .500), (.049, .056, .056)), cone((-.222, .042, .500), (-.288, .040, .290), .033, .029), ball((-.290, .042, .272), (.036, .039, .038)), cone((-.290, .042, .262), (-.296, .038, .212), .030, .030)]
READY = [cone((.206, .150, .130), (.208, .268, .440), .066, .048), ball((.208, .279, .462), (.047, .053, .049)), cone((.208, .262, .478), (.208, .082, .520), .035, .029), ball((.208, .074, .525), (.036, .036, .038)), cone((.208, .066, .535), (.208, .046, .572), .031, .031)]
DEWLAP = plate([(.42, .74), (.555, .705), (.590, .640), (.592, .560), (.612, .470), (.622, .380), (.600, .285), (.548, .205), (.480, .150), (.36, .10), (.16, .20), (.20, .55)])
def hoof(at, turn=0, size=1.):
    """Two claws, side by side, a little apart in front."""
    M = rot(0, turn, 0)
    def f(p):
        q = (p - V(*at)) @ M / size; x, y, z = np.abs(q[:, 0]), q[:, 1], q[:, 2]; s = np.stack([x, y, z], 1)
        d = ball((.0195, .004, .002), (.0205, .044, .056), (0, 5, 0))(s); d = smax(d, (y * .80 + (z - .012) * .60) - .034, .010); d = smax(d, -(y + .034), .004); d -= .0009 * np.cos((y * .8 + z * .6) * 700) * step(-.02, .03, z)
        return d * size
    return f
CLAWS = [ball((x, .070, .494), (.0095, .0125, .0105)) for x in (.194, .222)]
HOOVES = [(hoof((.313, .036, -.165)), 1), (hoof((-.300, .036, .160), 184), 0), (hoof((.208, .036, .612)), 0)]
def horn(p):
    m = (p[:, 1] > .78) & (np.abs(p[:, 0]) < .25) & (p[:, 2] > .34) & (p[:, 2] < .66); d = np.full(len(p), 9.); s = np.stack([np.abs(p[m, 0]), p[m, 1], p[m, 2]], 1)
    if len(s): up = (s - HORNLINE[0]) @ unit(HORNLINE[6] - HORNLINE[0]); d[m] = HORN(s) - .0006 * np.cos(up * 560) * step(.050, .015, up)          # smooth, but for a hint of rings at the root
    return d
HORNLINE = (lambda a, b, c, d: along(np.array([a * (1 - t) ** 3 + 3 * b * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + d * t ** 3 for t in np.linspace(0, 1, 200)]), 25))(from_head(.050, .046, .010), V(.122, .908, .452), V(.158, 1.018, .462), V(.100, 1.094, .528))
HORN = hose(HORNLINE, .0325 * (1 - np.linspace(0, 1, 25) ** 1.5 * .84))
EARAT = from_head(.074, .018, -.004); EARTURN = np.stack([unit(V(.93, -.10, -.36)), unit(V(.02, .93, -.24)), unit(np.cross(V(.93, -.10, -.36), V(.02, .93, -.24)))], 1); EARTURN[:, 1] = np.cross(EARTURN[:, 2], EARTURN[:, 0])
def ear(p):
    q = (np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1) - EARAT) @ EARTURN; a, b, c = q[:, 0], q[:, 1], q[:, 2]; t = np.clip(a / .150, 0, 1); wide = .040 * np.sin(np.pi * np.clip(t, .0, 1) ** .72) ** .8 * (1 - .15 * t) + .007; b = b + .020 * t * t
    front = -1 if EARTURN[2, 2] < 0 else 1; cup = front * c - .010 * (1 - (b / wide) ** 2) * -1
    d = np.sqrt((b / wide) ** 2 + (cup / .0125) ** 2 + np.maximum(0, (a - .128) / .024) ** 2 + np.minimum(0, a / .02) ** 2) - 1; d = d * .0112
    d += .0020 * np.exp(-((np.abs(b) - wide * .30) / .0035) ** 2) * (cup > 0) * step(.02, .05, a) * step(.14, .11, a); return d

def trunk(p):
    """Barrel, hump, neck and dewlap: what the garlands lie on."""
    s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); x, y, z = s.T
    d = TORSO[0][0](s)
    for f, k in TORSO[1:]: d = smin(d, f(s), k)
    flat = p * V(1.13, 1, 1); n = NECK[0](flat)
    for f in NECK[1:]: n = np.minimum(n, f(flat))
    d = smin(d, n * .94, .075)
    d = smin(d, smin(SHOULDER[0](s), SHOULDER[1](s), .05), .030); d = smin(d, HUMP(s), .045)
    # Skin hangs from throat to brisket, and lies in folds that run with its edge.
    e = DEWLAP(z, y); sway = .0055 * np.sin(-e * 105 + y * 9) * step(-.005, -.03, e); thick = .014 + .24 * np.clip(-e - .015, 0, .3) ** 1.15; sheet = smax(np.abs(p[:, 0] - sway) - thick, e, .016)
    low = smin(d, sheet, .040); fold = -e * 2 * np.pi / .036 + 1.1 * noise(p * V(.6, 1, 1), .11, 2) + y * 6
    d = low - .0058 * (1 - np.abs(np.sin(fold / 2))) ** 1.5 * step(-.004, -.03, e) * step(-.20, -.12, e) * step(.70, .60, y) * step(.10, .20, y) * step(.17, .06, x)
    return d
def bare(p):
    """The bull without his ornaments."""
    s = np.stack([np.abs(p[:, 0]), p[:, 1], p[:, 2]], 1); x, y, z = s.T; d = trunk(p)
    d = smin(d, ARM[0](s), .035)
    d = smin(d, smin(THIGH[0](s), THIGH[1](s), .045), .018)
    leg = smin(SHANK[0](s), SHANK[1](s), .02); d = smin(d, leg, .022); h = HIND[0](s)
    for f in HIND[1:]: h = smin(h, f(s), .014)
    d = smin(d, h, .008)
    for limb, k in ((FOLDED, .014), (READY, .020)):
        g = limb[0](p)
        for f in limb[1:2]: g = smin(g, f(p), .022)
        c = limb[2](p)
        for f in limb[3:]: c = smin(c, f(p), .012)
        d = smin(d, smin(g, c, .010 if limb is FOLDED else .018), k)
    for f in CLAWS: d = smin(d, f(p), .004)
    for f, both in HOOVES: d = smin(d, f(s if both else p), .005)
    d += .0042 * np.exp(-((z + .10 - (y - .20) * .25) / .020) ** 2) * step(.40, .25, y) * step(.05, .14, y)              # flank fold before the thigh
    d -= .0036 * np.cos((z + .25 * (y - .3)) * 2 * np.pi / .050) * step(-.07, -.03, z) * step(.13, .08, z) * step(.12, .22, y) * step(.42, .32, y)   # ribs behind the shoulder
    d += .0030 * np.exp(-((np.hypot(z + .40, (y - .24) * .92) - .150 - .10 * (z + .40)) / .011) ** 2) * step(-.42, -.34, z) * step(.12, .18, x)
    d += .0034 * np.exp(-((z - .085 + (y - .36) * .42) / .013) ** 2) * step(.50, .42, y) * step(.17, .25, y) * step(.12, .17, x)
    d = smin(d, head(p), .034); d = smin(d, ear(p), .010); return smin(d, horn(p), .009)

# ── Laying things on the surface ──
def slope(f, p, e=.002):
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float); return unit(sum(a * f(p + a * e)[:, None] for a in k))
def snap(p, off=0., f=bare):
    """Move points onto the skin, `off` above it."""
    p = np.array(p, float)
    for _ in range(14): p = p - slope(f, p, .004) * np.clip(f(p) - off, -.02, .02)[:, None] * .8
    return p
def loop(middle, axis, n, off=0., reach=.42, f=bare):
    """Where a cord round him would lie: the outermost skin in a plane through `middle`. Starts at the top and goes round by his left."""
    axis = unit(V(*axis)); up = unit(V(0, 1, 0) - axis * axis[1]); side = np.cross(up, axis); side = side * np.sign(side[0]); a = np.linspace(0, 2 * np.pi, 240, endpoint=False); ray = np.cos(a)[:, None] * up + np.sin(a)[:, None] * side
    t = np.arange(.03, reach, .003); d = np.stack([f(V(*middle) + ray * q) for q in t], 1); out = np.array([t[np.nonzero(r < 0)[0][-1]] if (r < 0).any() else .05 for r in d]);     hull = np.array([max(out[(i + k) % 240] * np.cos(np.radians(k * 1.5)) for k in range(-7, 8)) for i in range(240)])          # a cord spans small hollows
    return along(V(*middle) + ray * (np.maximum(ndimage.gaussian_filter1d((hull + out) / 2, 2.2, mode='wrap'), out) + off)[:, None], n, True)

# ── The ornaments: many small pieces, each with the box it lives in ──
PIECES = []
def piece(f, middle, reach): PIECES.append((V(*middle) - reach, V(*middle) + reach, f))
def frame(ahead, out):
    a = unit(np.array(ahead, float)); o = np.array(out, float); o = unit(o - a * (o @ a)); return np.stack([a, o, np.cross(a, o)], 1)
def flat(ahead, out):
    """Like `frame`, but it is `out` that counts: for things that lie on the skin."""
    o = unit(np.array(out, float)); a = np.array(ahead, float); a = unit(a - o * (a @ o)); return np.stack([a, o, np.cross(a, o)], 1)
def egg(at, r, M=None):
    at, r = V(*at), V(*r) if np.ndim(r) else V(r, r, r)
    def f(p):
        q = (p - at) if M is None else (p - at) @ M; k0 = np.linalg.norm(q / r, axis=-1); return k0 * (k0 - 1) / np.maximum(np.linalg.norm(q / (r * r), axis=-1), 1e-6)
    piece(f, at, r.max() + .003)
def tangents(line, closed): d = np.roll(line, -1, 0) - np.roll(line, 1, 0); return unit(d if closed else np.concatenate([[line[1] - line[0]], d[1:-1], [line[-1] - line[-2]]]))
def beads(line, r, closed=True, squash=1.):
    n = max(3, round(length(line, closed) / (r * 2.02))); at = along(line, n, closed); T, N = tangents(at, closed), slope(bare, at)
    for a, t, o in zip(at, T, N): egg(a, (r, r * squash, r), frame(t, o))
def rope(line, r, closed=True):
    """Two strands laid round each other."""
    n = round(length(line, closed) / (r * .95)); at = along(line, n, closed); T, N = tangents(at, closed), slope(bare, at)
    for a, t, o in zip(at, T, N): F = frame(t, o); egg(a, (r * 1.35, r, r * .62), np.stack([unit(F[:, 0] * .72 + F[:, 2] * .70), F[:, 1], unit(F[:, 2] * .72 - F[:, 0] * .70)], 1))
def cord(line, r, closed=False):
    line = np.concatenate([line, line[:1]]) if closed else line
    for a, b in zip(line, line[1:]): piece(cone(a, b, r, r), (a + b) / 2, np.linalg.norm(b - a) / 2 + r + .003)
def jingle(at, r, down, out):
    """A round bell with its seam, its slit and the eye it hangs by."""
    F = frame(down, out); at = V(*at)
    def f(p):
        q = (p - at) @ F; l = np.linalg.norm(q * V(.94, 1, 1), axis=1); d = l - r; d -= .0014 * np.exp(-(q[:, 0] / .0022) ** 2); slit = np.maximum(np.abs(q[:, 2]) - r * .10, np.maximum(r * .15 - q[:, 0], np.abs(l - r) - r * .3)); d = smax(d, -slit, .0015)
        return np.minimum(d, np.linalg.norm(q + V(r * 1.12, 0, 0), axis=1) - r * .30)
    piece(f, at, r * 1.5)
def lathe(profile, at, down, out, reach):
    F = frame(down, out); at = V(*at); P = plate([(0, profile[0][1])] + profile + [(0, profile[-1][1])] + [(-r, h) for r, h in profile[::-1]], .001, .03); piece(lambda p: (lambda q: P(np.hypot(q[:, 1], q[:, 2]), q[:, 0]))((p - at) @ F), at + F[:, 0] * reach / 2, reach)
def gaze(at, M):
    """An eye: the ball, and two lids lying over it that leave an almond open. Iris cut as a ring, pupil drilled."""
    L = .0345
    def f(p):
        q = (p - at) @ M; a, o, u = q.T; t = np.clip(np.abs(a) / L, 0, 1.6); u = u + .0040 * (a / L) + .0006; k = 1 - t ** 2.1; upper, lower = .0180 * k, -.0118 * k      # the corner by the nose sits a little lower
        r = V(.0440, .0185, .0290); s = np.stack([a, o, u], 1); k0 = np.linalg.norm(s / r, axis=1); ball_ = k0 * (k0 - 1) / np.maximum(np.linalg.norm(s / (r * r), axis=1), 1e-6)
        out = np.maximum(u - upper, lower - u) * .92; wide = np.where(u > (upper + lower) / 2, .0100, .0062) * (1 - .35 * np.clip(t - .7, 0, 1)); lids = smax(smax(ball_ - np.where(u > (upper + lower) / 2, .0046, .0036), -out, .0010), out - wide, .0030)
        l = np.hypot(a + .0010, u - .0030); ball_ = ball_ + .0017 * np.exp(-((l - .0120) / .0011) ** 2) + .0040 * step(.0060, .0042, l) + .0014 * np.exp(-(out / .0011) ** 2)
        return np.minimum(ball_, lids)
    piece(f, at, .052)
def flower(at, out, r, up=(0, 1, 0), petals=8):
    F = flat(up, out); at = V(*at)
    def f(p):
        q = (p - at) @ F; a = np.arctan2(q[:, 2], q[:, 0]); l = np.hypot(q[:, 0], q[:, 2]); edge = r * (.80 + .20 * np.abs(np.cos(a * petals / 2)) ** .7); d = smax(l - edge, np.abs(q[:, 1]) - .0045 * (1.25 - .5 * l / r), .003); d += .0012 * np.exp(-(np.abs(np.sin(a * petals / 2)) * l / .0022) ** 2) * (l > r * .35)
        return smin(d, np.sqrt((l / (r * .34)) ** 2 + (q[:, 1] / .0085) ** 2 + 1e-9) * r * .3 - r * .3, .001)
    piece(f, at, r + .006)

# The cloth over his back: a field of flowers in lozenges between two borders, felt as height above the skin.
CLOTH = (-.440, -.125, 1.30)
def cloth(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; a = np.arctan2(x, y - .255); s = a * .245; z0, z1, a1 = CLOTH; end = a1 * .245
    e = np.minimum(np.minimum(z - z0, z1 - z), end - s); on = step(-.0015, .0025, e); h = .0085 * on
    band = lambda at, w: np.exp(-((e - at) / w) ** 4); rim = np.where(np.minimum(z - z0, z1 - z) < end - s, s, z)
    h += .0045 * band(.0045, .0040) + .0036 * band(.0395, .0028); h += .0052 * np.clip(1 - ((e - .0215) / .0100) ** 2 - (((rim / .0205) % 1 - .5) / .46) ** 2, 0, 1) ** .5 * (e > .006)      # a cord, a row of studs, a cord
    u, v = (z - (z0 + z1) / 2) / .062, s / .062; c1, c2 = (u + v) % 1 - .5, (u - v) % 1 - .5; inner = step(.044, .048, e); h -= .0026 * inner * np.maximum(np.exp(-((.5 - np.abs(c1)) / .045) ** 2), np.exp(-((.5 - np.abs(c2)) / .045) ** 2))
    r = np.hypot(c1, c2); t = np.arctan2(c2, c1); h += .0042 * inner * np.clip(1 - (r / (.20 + .10 * np.abs(np.cos(2 * t)))) ** 4, 0, 1) - .0024 * inner * np.exp(-((r - .085) / .025) ** 2)
    hang = step(end + .001, end - .001, s) * 0; return h + hang
def fringe():
    """Tassels along the lower hem."""
    z0, z1, a1 = CLOTH
    for side in (-1, 1):
        for z in np.linspace(z0 + .012, z1 - .012, 17):
            a = a1 + .045; at = snap([V(side * np.sin(a) * .25, .255 + np.cos(a) * .25, z)], .002)[0]; o = slope(bare, at[None])[0]; F = flat(V(0, -1, 0), o); egg(at, (.0125, .0065, .0072), F); egg(at - F[:, 0] * .0115, .0062)

def dress():
    PIECES.clear()
    # Head: horn rings, a band under the horns, a string of beads down the forehead to a lotus, a noseband with cheek straps.
    for s in (-1, 1):
        M = V(s, 1, 1); base = HORNLINE[3] * M; T = unit((HORNLINE[4] - HORNLINE[2]) * M); F = frame(T, V(0, 0, 1)); ring = np.array([base + (F[:, 1] * np.cos(a) + F[:, 2] * np.sin(a)) * .0325 for a in np.linspace(0, 2 * np.pi, 22, endpoint=False)]); beads(ring, .0050)
        # Almond eyes under heavy lids, and the brow above.
        E = from_head(*EYE) * M; E = snap([E], 0)[0]; N = slope(bare, E[None], .012)[0]; F = flat(DOWN + V(s * -.10, .10, 0), N); X, O, U = F[:, 0], F[:, 1], F[:, 2] * np.sign(F[1, 2]); gaze(E - O * .0052, np.stack([X, O, U], 1))
        t = np.linspace(-1, 1, 19); brow_ = snap(np.array([E + X * (k * .047) + U * (.0375 * (1 - .62 * abs(k) ** 2.2)) for k in t]), -.0004)
        for a, b, ra, rb in zip(brow_, brow_[1:], .0016 + .0036 * (1 - np.abs(t) ** 2), .0016 + .0036 * (1 - np.abs(t[1:]) ** 2)): piece(cone(a, b, ra, rb), (a + b) / 2, .012)
        # Curls at the poll.
        for i, (a, b) in enumerate([(.014, .010), (.037, .016), (.020, .036)]):
            c = snap([from_head(s * a, .10, b - .012)], 0)[0]; F = frame(DOWN, slope(bare, c[None])[0]); k = np.linspace(0, 1, 15); cord(np.array([c + (F[:, 0] * np.cos(5.2 * np.pi * j * .72) + s * F[:, 2] * np.sin(5.2 * np.pi * j * .72)) * (.0025 + .0088 * j) + F[:, 1] * .001 for j in k]), .0026)
    brow = curve([snap([from_head(x, .10, w)], .003)[0] for x, w in [(-.082, .038), (-.060, .056), (-.030, .066), (0, .070), (.030, .066), (.060, .056), (.082, .038)]], 40); brow = snap(brow, .003); beads(brow, .0062, False)
    for w in (-.0105, .0105): cord(snap(brow + DOWN * w, .0012), .0028)
    down = snap(curve([from_head(0, .10, w) for w in (.072, .090, .108, .124)], 12), .002); beads(down, .0048, False); at = snap([from_head(0, .09, .143)], .002)[0]; flower(at, slope(bare, at[None], .01)[0], .0215, DOWN); at = snap([from_head(0, .08, .178)], .002)[0]; egg(at, (.0115, .005, .0075), flat(DOWN, slope(bare, at[None], .01)[0]))
    band = loop(from_head(0, -.008, .222), DOWN, 60, .0022, .16, head); cord(band, .0044, True)
    for s in (-1, 1):
        strap = snap(curve([from_head(s * .055, -.012, .222), from_head(s * .070, -.030, .160), from_head(s * .080, -.036, .085), from_head(s * .088, -.020, .015)], 22), .0012); cord(strap, .0038); at = snap([from_head(s * .06, -.012, .222)], .003)[0]; flower(at, slope(bare, at[None], .01)[0], .0125, DOWN, 6)
    # Neck: a collar of beads between cords, a garland of round bells on a rope, and a long chain with the great bell.
    for (y, z, tilt), size in (((.700, .385, .74), .0098),):
        axis = (0, np.sin(tilt), np.cos(tilt)); ring = loop((0, y, z), axis, 90, .005, .42, trunk); beads(ring, size); A = unit(V(*axis))
        for k in (-1, 1): cord(loop(V(0, y, z) + A * k * .0165, axis, 80, .0025, .42, trunk), .0042, True)
    lie = unit(V(0, .76, .65)); ring = loop((0, .612, .325), lie, 110, .007, .42, trunk); rope(ring, .0105); hang = loop(V(0, .612, .325) - lie * .034, lie, 60, .010, .42, trunk)
    for a in along(hang, 27, True): o = slope(bare, a[None], .01)[0]; jingle(a + o * .006, .0205, -lie + V(0, -.35, 0), o)
    lie = unit(V(0, .70, .71)); ring = loop((0, .535, .270), lie, 170, .005, .42, trunk); beads(ring, .0084); front = ring[np.argmax(ring[:, 2])]
    at = front + V(0, -.030, .020); lathe([(.010, -.004), (.017, .004), (.030, .012), (.034, .034), (.037, .062), (.046, .080), (.047, .086), (.038, .088)], at, (0, -1, .02), (0, 0, 1), .105); egg(at + V(0, -.094, .002), (.011, .012, .011)); cord(np.array([at + V(0, .012 + .012 * np.cos(a), .012 * np.sin(a) - .004) for a in np.linspace(0, 2 * np.pi, 14, endpoint=False)]), .0046, True)
    for k in (.030, .070): cord(np.array([at + V(np.sin(a), 0, np.cos(a)) * (.0345 + .06 * max(0, k - .04)) + V(0, -k, 0) for a in np.linspace(0, 2 * np.pi, 26, endpoint=False)]), .0020, True)
    # Body: girth behind the hump, crupper with bells from the cloth to the tail, anklets.
    ring = loop((0, .26, -.083), (0, -.03, 1), 150, .004); keep = ring[ring[:, 1] > .10]; order = np.argsort(np.arctan2(keep[:, 0], keep[:, 1] - .26)); keep = keep[order]; rope(keep, .0092, False)
    crupper = {s: snap(curve([V(s * .150, .45, -.435), V(s * .165, .43, -.515), V(s * .120, .42, -.59), V(s * .035, .44, -.655)], 40), .003) for s in (-1, 1)}
    for s, line in crupper.items():
        beads(line, .0074, False)
        for a in along(line, 6)[1:-1]: a = snap([a + V(0, -.028, 0)], .006)[0]; jingle(a, .0160, (0, -1, 0), slope(bare, a[None], .01)[0])
    for middle, axis, r in [((.312, .044, -.325), (0, 0, 1), .0060), ((-.312, .044, -.325), (0, 0, 1), .0060), ((.208, .110, .512), (0, 1, -.2), .0060), ((-.278, .041, .322), (.3, 0, 1), .0056)]: limb = loop(middle, axis, 24, .001, .052); beads(limb, r)
    fringe()
    # Tail: over the right haunch, its tuft combed into strands.
    tail = snap(curve([V(0, .455, -.655), V(-.050, .400, -.700), V(-.130, .300, -.690), V(-.225, .270, -.600), V(-.290, .285, -.490), V(-.305, .275, -.420)], 34), .006); r = np.linspace(.0225, .0125, 34)
    for a, b, ra, rb in zip(tail, tail[1:], r, r[1:]): piece(cone(a, b, ra, rb), (a + b) / 2, np.linalg.norm(b - a) / 2 + .026)
    tuft = snap(curve([V(-.305, .275, -.425), V(-.312, .255, -.375), V(-.308, .215, -.325), V(-.300, .165, -.300)], 20), .004); T = tangents(tuft, False); fat = np.interp(np.linspace(0, 1, 20), [0, .12, .5, 1], [.013, .019, .027, .004]); O = slope(bare, tuft, .01); beads(np.array([tuft[1] + (O[1] * np.cos(a) + np.cross(T[1], O[1]) * np.sin(a)) * .015 for a in np.linspace(0, 6.283, 12, endpoint=False)]), .0042)
    for k in range(9):
        a = (k / 8 - .5) * 2.7; line = np.array([c + (np.cross(t, o) * np.sin(a) + o * np.cos(a) * .55) * f * .82 for c, t, o, f in zip(tuft, T, O, fat)]); line += np.array([np.cross(t, o) * .0030 * np.sin(j * .55 + k) for j, (t, o) in enumerate(zip(T, O))])
        for p0, p1, f0, f1 in zip(line, line[1:], fat, fat[1:]): piece(cone(p0, p1, f0 * .27 + .0012, f1 * .27 + .0012), (p0 + p1) / 2, np.linalg.norm(p1 - p0) / 2 + .012)

# ── The slab he lies on: a plain foot, a row of lotus petals, a thin upper edge ──
SLAB = (.372, .742, .030)
def base(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], np.abs(p[:, 2]); w, l, r = SLAB; a, b = x - (w - r), z - (l - r); out = np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r; side = a > b; s = np.where(side, z, x); half = np.where(side, l, w); many = np.where(side, 9, 4.5) * 2
    t = np.clip((-y - .016) / .058, 0, 1); lean = .022 * np.sin(t * np.pi * .62) - .012; body = out - np.where(y < -.078, .012, np.where(y > -.014, .004, lean * step(0, .1, t)))
    u = (s / half * many / 2) % 1 - .5; petal = lambda u, tip: np.clip(1 - (np.abs(u) / (.47 * np.clip(1 - np.clip((t - .35) / (tip - .35), 0, 1) ** 2.2, 0, 1) ** .5 + 1e-3)) ** 3, 0, 1) * (t < tip) * step(0, .06, t)
    one, two = petal(u, .97), petal((u + 1) % 1 - .5, .84); relief = np.maximum(.0085 * one ** .5 * (1 + .25 * np.cos(u * 6.28)) - .0030 * np.exp(-(u / .035) ** 2) * (t < .8), .0040 * two ** .5); inside = (t > 0) & (t < 1)
    return smax(body - relief * inside, np.maximum(y, -.10 - y), .004)

def whole(p, fine=True):
    """Everything as one stone. `p` should be points near one another: only the pieces close to them are asked."""
    d = bare(p); near = d < .05; h = np.zeros(len(p)); h[near] = cloth(p[near]); d = d - h; lo, hi = p.min(0) - .012, p.max(0) + .012
    extra = np.full(len(p), 9.)
    for a, b, f in PIECES:
        if (a > hi).any() or (b < lo).any(): continue
        m = ((p > a - .012) & (p < b + .012)).all(1)
        if m.any(): extra[m] = np.minimum(extra[m], f(p[m]))
    d = smin(d, extra, .0028); d = smax(d, -p[:, 1], .002); d = smin(d, base(p), .006)
    if fine:                                                    # a hand cut this: nothing is quite even, edges are rubbed, the stone has pits
        n = near | (np.abs(d) < .05); q = p[n]; pits = noise(q, .0062, 3) + .4 * noise(q, .0031, 5); d[n] += .0011 * noise(q, .060, 1) + .00045 * noise(q, .014, 2) + .0013 * np.clip(pits - .80, 0, .4)
    return d

# ── From sculpture to files ──
def block(job):
    o, n, h = job; axes = [o[k] + np.arange(n[k]) * h for k in range(3)]; P = np.stack(np.meshgrid(*axes, indexing='ij'), -1).reshape(-1, 3); c = P[[0, -1]].mean(0); reach = np.linalg.norm(P[-1] - P[0]) / 2
    rough = whole(np.concatenate([c[None], P[::max(1, len(P) // 90)]]), False)
    if (rough > .06).all() or (rough < -.06).all() and reach < .12: return np.full(n, np.sign(rough[0]) * .05, np.float32)
    return whole(P).reshape(n).astype(np.float32)
def grid(pool, h, lo=LO, hi=HI, size=28):
    n = np.ceil((hi - lo) / h).astype(int) + 1; at = [(i, j, k) for i in range(0, n[0], size) for j in range(0, n[1], size) for k in range(0, n[2], size)]
    jobs = [(lo + V(*a) * h, np.minimum(size, n - a), h) for a in at]; vol = np.empty(n, np.float32)
    for a, part in zip(at, pool.map(block, jobs, chunksize=8)): vol[a[0]:a[0] + size, a[1]:a[1] + size, a[2]:a[2] + size] = part
    return vol
def surface(vol, h, lo=LO):
    v, t, _, _ = marching_cubes(vol, 0, spacing=(h,) * 3); v += lo; a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; return v, (t[:, ::-1] if (np.cross(b - a, c - a) * a).sum() < 0 else t)
def solid(name, v, t): me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], t.tolist()); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def look(folder, pool, views, h):
    """Clay renders of the bare sculpture under a low sun."""
    folder = pathlib.Path(folder); s = bpy.context.scene; bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.samples = 20; s.cycles.use_denoising = False; s.render.resolution_x, s.render.resolution_y = 900, 640; s.view_settings.view_transform = 'Standard'
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.55, .62, .75, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .55
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3.2; l.angle = .03; l.color = (1, .92, .8); o = bpy.data.objects.new('sun', l); bpy.context.collection.objects.link(o)
    m = bpy.data.materials.new('stone'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.36, .35, .33, 1); b.inputs['Roughness'].default_value = .55
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); bpy.context.collection.objects.link(cam); s.camera = cam; import mathutils
    close = all(v in ('face', 'profile') for v in views); lo, hi = (V(-.27, .52, .16), V(.27, 1.11, .84)) if close else (LO, HI); v, t = surface(grid(pool, h, lo, hi), h, lo); o1 = solid('nandi', v, t); o1.data.materials.append(m); o1.data.shade_smooth(); print('looking at', len(t), 'triangles')
    SEEN = dict(right=((-2.6, 1.0, .1), (0, .47, .0), 34, (-1, 1.0, .9)), left=((2.6, 1.0, .5), (0, .47, .0), 34, (1, 1.0, .7)), front=((-1.15, 1.05, 2.3), (0, .50, .12), 34, (-1, .9, .9)), face=((-.55, .95, 1.55), (0, .80, .52), 24, (-1, .8, .9)), profile=((-1.35, .85, .62), (0, .80, .52), 24, (-1, 1.1, .6)), rear=((-1.6, 1.15, -1.7), (0, .38, -.2), 34, (-1, 1, -.2)), straight=((0, .85, 2.4), (0, .55, .3), 30, (-.7, .9, .9)), above=((-1.0, 1.7, -.7), (0, .45, -.1), 32, (-1, .9, .5)))
    for name in views:
        eye, at, fov, light = SEEN[name]; z = lambda a: mathutils.Vector(a); d = z(at) - z(eye); r = d.cross(z((0, 1, 0))).normalized(); u = r.cross(d).normalized(); cam.matrix_world = mathutils.Matrix((r, u, -d.normalized())).transposed().to_4x4(); cam.location = eye; cam.data.angle = np.radians(fov); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = z(light).to_track_quat('Z', 'Y'); s.render.filepath = str(folder / f'look-{name}.png'); bpy.ops.render.render(write_still=True)

def swell(gain):
    """Blow up the head, and the eyes in it once more: what is larger keeps more triangles and gets more of the sheet. There and back."""
    r = np.linspace(0, 3, 6001); steps = []; at = np.array([*(snap([from_head(*(EYE * V(s, 1, 1)))])[0] for s in (-1, 1)), from_head(0, 0, .16)])
    go = lambda p, c, a, b: c + unit(p - c + 1e-12) * np.interp(np.linalg.norm(p - c, axis=1), a, b)[:, None]
    for k, (much, a, b) in enumerate(((1.7, .040, .060), (1.7, .040, .060), (gain, .20, .32))):
        g = np.concatenate([[0], np.cumsum(1 + (much - 1) * (1 - step(a, b, r[1:]))) * r[1]]); steps.append((at[k].copy(), r, g)); at = go(at, *steps[-1])
    def there(p):
        for c, a, b in steps: p = go(p, c, a, b)
        return p
    def back(p):
        for c, a, b in steps[::-1]: p = go(p, c, b, a)
        return p
    return there, back
def reduce(v, t, many, there, back):
    """Fewer triangles where the stone is smooth; what nobody can see, the underside, goes."""
    o = solid('full', there(v), t); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = many / len(t); m = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); m.calc_loop_triangles()
    v = np.array([q.co[:] for q in m.vertices]); t = np.array([q.vertices[:] for q in m.loop_triangles]); bpy.data.objects.remove(o); v = back(v); t = t[~(v[t][:, :, 1] < -.0985).all(1)]; used, t = np.unique(t, return_inverse=True); return v[used], t.reshape(-1, 3)
def unwrap(v, t, margin):
    """Flat pieces on one sheet. Gives back the corners that differ in place or on the sheet, and the triangles between them."""
    import xatlas
    a = xatlas.Atlas(); a.add_mesh(v.astype(np.float32), t.astype(np.uint32)); c, p = xatlas.ChartOptions(), xatlas.PackOptions(); c.max_iterations = 3; c.normal_deviation_weight = 1.2; c.max_cost = 5.; p.padding = margin; p.resolution = 0; p.bilinear = True; p.create_image = False; p.rotate_charts = True
    a.generate(c, p); index, tri, uv = a[0]; print('sheet:', a.chart_count, 'pieces,', round(a.utilization * 100), '% used'); return index, tri.astype(int), uv.astype(float)
def texels(uv, t, size):
    """Which triangle each spot of the sheet belongs to, and where in it."""
    owner = np.full((size, size), -1); weight = np.zeros((size, size, 3)); P = uv * size - .5
    for i, k in enumerate(t):
        a, b, c = P[k]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c) - .75).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c) + .75).astype(int); x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, size - 1), min(y1, size - 1)
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(area) < 1e-9: continue
        w1 = ((X - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (Y - a[1])) / area; w2 = ((b[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (b[1] - a[1])) / area; w = np.stack([1 - w1 - w2, w1, w2], -1); near = w.min(-1); have = weight[y0:y1 + 1, x0:x1 + 1].min(-1); mine = owner[y0:y1 + 1, x0:x1 + 1]
        m = (near >= -1e-6) | (near > -.9 / max(1, abs(area) ** .5)) & ((mine < 0) | (near > have) & (have < 0)); owner[y0:y1 + 1, x0:x1 + 1][m] = i; weight[y0:y1 + 1, x0:x1 + 1][m] = w[m]
    return owner, np.clip(weight, 0, 1) / np.maximum(np.clip(weight, 0, 1).sum(-1, keepdims=True), 1e-9)
def grain(job):
    """The last step down onto the exact stone, and the way it faces there."""
    p, n = job[:, :3], job[:, 3:]
    for _ in range(2): p = p - n * np.clip(whole(p), -.0015, .0015)[:, None]
    return slope(whole, p, .0007)
def bake(pool, vol, h, open_, deep, v, t, n, uv, size):
    """Relief and openness for every spot of the sheet."""
    owner, w = texels(uv, t, size); at = np.nonzero(owner >= 0); k = t[owner[at]]; w = w[at][..., None]; P, N = (v[k] * w).sum(1), unit((n[k] * w).sum(1)); look_ = lambda q: ndimage.map_coordinates(vol, ((q - LO) / h).T, order=1, mode='nearest')
    q = P + N * .009; inside = look_(q) < 0; q[inside] = P[inside]                                  # from just outside straight down onto the stone
    for _ in range(9): q -= N * np.clip(look_(q), -.006, .006)[:, None]
    lost = np.linalg.norm(q - P, axis=1) > .016; q[lost] = P[lost]
    cell = (np.floor((q - LO) / .045) @ V(1, 64, 4096)).astype(int); order = np.argsort(cell, kind='stable'); cuts = np.nonzero(np.diff(cell[order]))[0] + 1; G = np.empty_like(q); G[order] = np.concatenate(pool.map(grain, np.split(np.concatenate([q, N], 1)[order], cuts), chunksize=4))
    G = np.where((G * N).sum(1, keepdims=True) < .05, unit(G + N * 1.2), G)
    # The same frame the shader builds from screen derivatives, so that relief and light agree.
    c, d = v[t], uv[t] * V(1, 1); e0, e1, s0, s1 = c[:, 1] - c[:, 0], c[:, 2] - c[:, 0], d[:, 1] - d[:, 0], d[:, 2] - d[:, 0]; i = owner[at]; a, b = np.cross(e1[i], N), np.cross(N, e0[i]); T = a * s0[i, :1] + b * s1[i, :1]; B = a * s0[i, 1:] + b * s1[i, 1:]; big = np.maximum(np.maximum((T * T).sum(1), (B * B).sum(1)), 1e-20)[:, None] ** -.5; T, B = T * big, B * big
    M = np.stack([T, B, N], 2); local = unit(np.linalg.solve(M + np.eye(3) * 1e-9, G[..., None])[..., 0]); sky = np.ones(len(q))
    for sigma, blurred, share in open_: sky *= 1 - share * np.clip((ndimage.map_coordinates(blurred, ((q + G * sigma * .8 - LO) / (h * 2)).T, order=1, mode='nearest') - .215) / .60, 0, 1)
    first = .0015 + .0020 * step(.062, .046, np.min([np.linalg.norm(q - e, axis=1) for e in snap([from_head(*(EYE * V(s, 1, 1))) for s in (-1, 1)])], axis=0))          # the eyes stay legible
    sky *= 1 - .96 * step(first, .0085, ndimage.map_coordinates(deep, ((q - LO) / h).T, order=1, mode='nearest'))          # nostrils, the hollows between the chains
    sky *= 1 - .93 * lips(q)
    picture = np.zeros((size, size, 3)); picture[..., :2] = .5; picture[..., 2] = .8; picture[at] = np.stack([local[:, 0] * .5 + .5, local[:, 1] * .5 + .5, sky], 1)
    gap = owner < 0; near = ndimage.distance_transform_edt(gap, return_distances=False, return_indices=True); picture = picture[near[0], near[1]]; return picture, i, P, G, sky

def garland():
    """Where a string of marigolds comes to lie, over neck and chest, along the long chain, so that the bells stay in sight."""
    lie = unit(V(0, .70, .71)); return loop((0, .526, .262), lie, 46, .020, .42, trunk)

def build(pool, folder):
    from PIL import Image
    h = .003; vol = grid(pool, h); full = surface(vol, h); print(len(full[1]), 'triangles in the full sculpture'); stone = (vol[::2, ::2, ::2] < 0).astype(np.float32); stone[:, :3] = 1
    open_ = [(s, ndimage.gaussian_filter(stone, s / (h * 2), mode='constant'), k) for s, k in ((.008, .55), (.018, .50), (.045, .55), (.10, .45))]; table = {}
    r = .013; deep = (ndimage.distance_transform_edt(ndimage.distance_transform_edt(vol >= 0) * h <= r) * h - r).astype(np.float32)          # how far below a skin that a ball of this size cannot pass
    (folder / 'lite').mkdir(exist_ok=True)
    for name, many, gain, size, quality, to in (('near', 54000, 1.7, 2048, 80, folder), ('far', 12500, 2.2, 1024, 78, folder / 'lite')):
        there, back = swell(gain); v, t = reduce(*full, many, there, back); index, t, uv = unwrap(there(v), t, 3); v = v[index]; same = np.unique(np.round(v, 6), axis=0, return_inverse=True)[1].ravel(); face = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]); n = np.zeros((same.max() + 1, 3))
        for k in range(3): np.add.at(n, same[t[:, k]], face)
        n = unit(n)[same]; picture, *_ = bake(pool, vol, h, open_, deep, v, t, n, uv, size); Image.fromarray(np.round(picture[::-1] * 255).astype(np.uint8)).save(to / 'nandi-surface.webp', quality=quality, method=6)
        blob = bytearray(); reach = float(np.abs(v).max())
        def put(a):
            while len(blob) % 4: blob.append(0)
            at = len(blob); blob.extend(np.ascontiguousarray(a).tobytes()); return at
        table[name] = dict(size=round(reach, 5), vertices=len(v), indices=int(t.size), position=put(np.round(v / reach * 32767).astype(np.int16)), normal=put(np.round(np.concatenate([n, n[:, :1] * 0], 1) * 127).astype(np.int8)), uv=put(np.round(np.clip(uv, 0, 1) * 65535).astype(np.uint16)), index=put(t.astype(np.uint16)))
        (to / 'nandi.bin').write_bytes(blob); print(name, len(v), 'corners', len(t), 'triangles', len(blob) // 1024, 'KB', (to / 'nandi-surface.webp').stat().st_size // 1024, 'KB')
    table['garland'] = np.round(garland(), 4).tolist(); table['brow'] = np.round(snap([from_head(0, .09, .118)])[0], 4).tolist(); (folder / 'nandi.json').write_text(json.dumps(table, separators=(',', ':')) + '\n')

if __name__ == '__main__':
    dress()
    with multiprocessing.get_context('fork').Pool() as pool:
        if '--look' in sys.argv: a = sys.argv[sys.argv.index('--look') + 1:]; look(a[0], pool, a[2:] or ['right', 'front', 'face'], float(a[1]) if len(a) > 1 else .005)
        else: build(pool, OUT)
