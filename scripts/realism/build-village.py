"""Sculpt the animals the village keeps, clothes and hair for its people, and lighter copies of the person for the middle distance.

  python scripts/realism/build-village.py      needs numpy, scikit-image, bpy and fast-simplification; run build-creatures.py first

Same packing as creatures.bin. Everything is modelled in code; no scanned person or animal is used.
"""
import json
import bpy, numpy as np, fast_simplification
from sculpt import *
from sculpt import blob, table
bpy.ops.wm.read_factory_settings(use_empty=True)
S2 = (-1, 1)
def tint(rgb, kind=0): return lambda v: np.tile(np.array([*rgb, kind]), (len(v), 1))
def mixed(base, *spots):                                          # soft patches of another colour: (centre, radii, colour), mirrored left and right
    def f(v):
        c = np.tile(V(*base), (len(v), 1)); q = v.copy(); q[:, 0] = np.abs(q[:, 0])
        for at, r, col in spots: w = np.clip(1.6 * np.exp(-(((q - V(*at)) / V(*r)) ** 2).sum(1)), 0, 1)[:, None]; c = c * (1 - w) + V(*col) * w
        return np.concatenate([np.clip(c, 0, 255), np.zeros((len(v), 1))], 1)
    return f

# ── Four legs. Joints: body, neck, head, fore ×2, hind ×2, lower fore ×2, lower hind ×2, tail (as the deer has). ──
def beast(name, *, belly, neck, head, ears, legs, tail, extra=(), color, step, target, k=.06, soft=.022, hoof=True):
    """legs: x, front z, hind z, hip height, knee height, hock height and back-set, thickness up, down, foot length."""
    x, zf, zh, hip, knee, hock, back, up, down, foot = legs; body = [ball(*b) for b in belly]; trunk = blend(body + neck, k); F, Hd, LF, LH = [], [], [], []
    for s in S2:
        F.append([cone((s * x, hip, zf), (s * x, knee, zf - .01), up, down * 1.25), ball((s * x, knee, zf), (down * 1.15,) * 3)])
        LF.append([cone((s * x, knee, zf), (s * x, foot * .8, zf - .005), down * 1.05, down * .8), cone((s * x, foot * .7, zf), (s * x, foot * .34, zf + foot * .5), down * (1.15 if hoof else 1.0), down * (1.3 if hoof else 1.0))])
        Hd.append([cone((s * x, hip, zh), (s * x * 1.06, (hip + hock) / 2 + .02, zh + back * .35), up * 1.45, up * .85), cone((s * x * 1.06, (hip + hock) / 2 + .02, zh + back * .35), (s * x, hock, zh - back), up * .8, down * 1.2)])
        LH.append([cone((s * x, hock, zh - back), (s * x, foot * .8, zh - back * .7), down * 1.15, down * .85), cone((s * x, foot * .7, zh - back * .65), (s * x, foot * .34, zh - back * .65 + foot * .5), down * (1.15 if hoof else 1.0), down * (1.3 if hoof else 1.0))])
    def f(p):
        d = trunk(p)
        for g in F + Hd: d = smin(d, blend(g, up * .5)(p), up * .8)
        for g in LF + LH: d = smin(d, blend(g, down * .6)(p), down * .6)
        d = smin(d, blend(head, head_k)(p), .5 * k); d = smin(d, blend(tail, .01)(p), .02)
        for g in ears: d = smin(d, g(p), .012)
        for g in extra: d = smin(d, g(p), .012)
        d = np.maximum(d, .004 - p[..., 1]); return d
    head_k = k * .45; J = [q for q in joints_of]; reach = 1.0; box = bounds
    v, t, n = mesh(f, *box, step, target); parts = [body, neck, head + list(ears), F[0], F[1], Hd[0], Hd[1], LF[0], LF[1], LH[0], LH[1], tail]; b, w = skin(v, parts, soft)
    store(name, [(v, t, n, color(v), b, w)], [J[0], J[1], J[2], *[(s * x, hip, zf) for s in S2], *[(s * x, hip, zh) for s in S2], *[(s * x, knee, zf) for s in S2], *[(s * x, hock, zh - back) for s in S2], J[3]])

leaf = lambda c, r, turn, dz: carve(ball(c, r, turn), ball((c[0], c[1] + r[1] * .05, c[2] + dz), (r[0] * .72, r[1] * .78, r[2]), turn), .006)
joints_of = [(0, 1.0, 0), (0, 1.12, .62), (0, 1.28, .98), (0, 1.22, -.82)]; bounds = ((-.44, -.03, -1.05), (.44, 1.66, 1.45))
beast('cow', belly=[((0, .98, .38), (.27, .36, .36)), ((0, .92, -.08), (.33, .37, .50)), ((0, 1.0, -.55), (.27, .31, .33)), ((0, 1.27, .32), (.08, .08, .30)), ((0, 1.24, -.45), (.11, .06, .36)), *[((s * .17, 1.19, -.62), (.07, .07, .09)) for s in S2]],
      neck=[cone((0, 1.08, .55), (0, 1.27, .92), .235, .135), cone((0, .88, .62), (0, 1.12, .90), .10, .06)],
      head=[ball((0, 1.33, 1.0), (.125, .12, .135)), cone((0, 1.30, 1.06), (0, 1.13, 1.30), .098, .078), ball((0, 1.10, 1.325), (.088, .068, .062)), *[ball((s * .085, 1.335, 1.055), (.026, .024, .028)) for s in S2]],
      ears=[leaf((s * .215, 1.35, .95), (.105, .052, .022), (0, s * 14, -s * 8), .016) for s in S2], legs=(.165, .42, -.56, .86, .50, .52, .075, .115, .047, .11), tail=[cone((0, 1.22, -.84), (0, .74, -.93), .030, .016), ball((0, .64, -.935), (.036, .11, .036))],
      extra=[blend([ball((0, .60, -.42), (.15, .10, .17)), *[cone((s * .06, .54, -.42 + d), (s * .065, .455, -.42 + d), .020, .014) for s in S2 for d in (-.07, .07)]], .03), *[cone((s * .075, 1.425, .965), (s * .165, 1.50, .985), .020, .008) for s in S2]],
      color=mixed((255, 255, 255), ((0, 1.09, 1.34), (.10, .07, .05), (148, 108, 98)), ((0, .58, -.42), (.17, .10, .2), (196, 150, 140)), ((.17, 1.51, .99), (.05, .04, .05), (120, 104, 80))), step=.0135, target=5200, k=.09, soft=.035)
joints_of = [(0, .55, 0), (0, .64, .28), (0, .82, .43), (0, .67, -.36)]; bounds = ((-.22, -.03, -.50), (.22, 1.10, .68))
beast('goat', belly=[((0, .55, .17), (.115, .15, .17)), ((0, .52, -.05), (.15, .165, .23)), ((0, .56, -.24), (.115, .14, .16))], neck=[cone((0, .60, .24), (0, .80, .40), .095, .058)],
      head=[ball((0, .845, .44), (.052, .055, .06)), cone((0, .835, .47), (0, .765, .585), .044, .028), ball((0, .758, .592), (.027, .024, .022)), cone((0, .745, .545), (0, .665, .555), .015, .004)],
      ears=[leaf((s * .09, .845, .425), (.050, .022, .010), (0, 0, -s * 18), .008) for s in S2], legs=(.075, .18, -.25, .49, .27, .28, .045, .052, .021, .055), tail=[cone((0, .67, -.37), (0, .74, -.43), .022, .012)],
      extra=[blend([cone((s * .026, .89, .43), (s * .042, .985, .375), .013, .010), cone((s * .042, .985, .375), (s * .062, 1.02, .30), .010, .004)], .004) for s in S2] + [ball((0, .385, -.17), (.055, .05, .06))],
      color=mixed((236, 230, 216), ((0, .76, .60), (.04, .03, .03), (170, 140, 128)), ((.05, .98, .36), (.04, .08, .08), (112, 98, 78)), ((.075, .03, .2), (.05, .035, .1), (62, 54, 46)), ((.075, .03, -.29), (.05, .035, .1), (62, 54, 46))), step=.0078, target=3000, k=.045)
joints_of = [(0, .38, 0), (0, .46, .20), (0, .59, .31), (0, .46, -.27)]; bounds = ((-.16, -.02, -.46), (.16, .78, .52))
beast('dog', belly=[((0, .385, .12), (.092, .115, .13)), ((0, .375, -.05), (.088, .10, .17)), ((0, .39, -.17), (.082, .095, .11))], neck=[cone((0, .43, .17), (0, .57, .29), .082, .064)],
      head=[ball((0, .60, .315), (.066, .060, .066)), cone((0, .585, .35), (0, .560, .455), .040, .024), ball((0, .572, .470), (.013, .010, .010)), *[ball((s * .036, .575, .335), (.026, .026, .03)) for s in S2]],
      ears=[leaf((s * .046, .675, .300), (.024, .040, .012), (-14, 0, -s * 12), .009) for s in S2], legs=(.052, .135, -.185, .34, .19, .17, .04, .040, .017, .042), tail=[cone((0, .455, -.255), (0, .57, -.315), .030, .032), cone((0, .57, -.315), (.02, .63, -.23), .032, .026), cone((.02, .63, -.23), (.03, .575, -.185), .026, .012)],
      color=mixed((196, 132, 74), ((0, .29, .1), (.07, .09, .3), (240, 226, 204)), ((.03, .565, .43), (.05, .035, .07), (238, 226, 206)), ((0, .574, .477), (.018, .014, .014), (18, 15, 14)), ((.028, .612, .373), (.011, .010, .012), (14, 10, 9)), ((.05, .10, 0), (.05, .12, .4), (238, 224, 202)), ((.02, .6, -.18), (.04, .06, .06), (242, 230, 210))), step=.0056, target=2600, k=.035, soft=.014, hoof=False)
joints_of = [(0, .225, 0), (0, .265, .12), (0, .325, .185), (0, .25, -.17)]; bounds = ((-.10, -.02, -.48), (.10, .44, .30))
beast('cat', belly=[((0, .222, .07), (.052, .064, .085)), ((0, .212, -.03), (.056, .062, .11)), ((0, .222, -.115), (.053, .062, .07))], neck=[cone((0, .25, .11), (0, .31, .17), .042, .036)],
      head=[ball((0, .335, .19), (.045, .040, .042)), ball((0, .322, .225), (.022, .016, .018)), *[ball((s * .022, .325, .205), (.02, .018, .02)) for s in S2]], ears=[leaf((s * .027, .380, .178), (.015, .026, .008), (-8, 0, -s * 14), .006) for s in S2],
      legs=(.030, .085, -.12, .195, .115, .10, .025, .024, .0105, .024), tail=[cone((0, .252, -.175), (0, .235, -.30), .016, .015), cone((0, .235, -.30), (0, .30, -.42), .015, .011)],
      color=mixed((214, 140, 70), ((0, .16, .05), (.03, .05, .2), (246, 238, 226)), ((.012, .318, .235), (.025, .02, .018), (248, 240, 230)), ((.021, .342, .226), (.0075, .0075, .008), (40, 58, 20)), ((.03, .02, 0), (.03, .03, .3), (246, 238, 226)), ((0, .326, .245), (.006, .005, .006), (190, 110, 104))), step=.0034, target=2200, k=.022, soft=.009, hoof=False)
joints_of = [(0, .34, 0), (0, .40, .19), (0, .47, .295), (0, .37, -.24)]; bounds = ((-.14, -.02, -.70), (.14, .66, .52))
beast('fox', belly=[((0, .345, .11), (.066, .085, .12)), ((0, .335, -.05), (.066, .078, .16)), ((0, .345, -.16), (.064, .076, .10))], neck=[cone((0, .38, .16), (0, .455, .27), .062, .050)],
      head=[ball((0, .48, .30), (.055, .046, .055)), cone((0, .468, .33), (0, .442, .445), .031, .012), *[ball((s * .034, .462, .305), (.022, .022, .028)) for s in S2]], ears=[leaf((s * .040, .555, .285), (.024, .046, .010), (-6, 0, -s * 12), .008) for s in S2],
      legs=(.040, .12, -.17, .30, .175, .155, .035, .030, .013, .034), tail=[cone((0, .36, -.25), (0, .28, -.40), .030, .055), cone((0, .28, -.40), (0, .25, -.60), .055, .018)],
      color=mixed((204, 104, 42), ((0, .25, .12), (.05, .07, .25), (236, 222, 200)), ((.03, .445, .37), (.03, .022, .07), (240, 228, 208)), ((0, .443, .452), (.012, .01, .012), (16, 13, 12)), ((.024, .487, .345), (.009, .008, .01), (12, 9, 8)), ((.04, .07, 0), (.04, .10, .4), (38, 28, 24)), ((0, .25, -.62), (.05, .05, .07), (246, 236, 220)), ((.045, .59, .28), (.03, .03, .03), (44, 30, 24))), step=.0050, target=2400, k=.028, soft=.012, hoof=False)

# ── Two legs. Joints: body, neck, leg ×2, wing ×2, tail. ──
def bird(name, body, neck, headparts, wing, legs, tail, color, bill, box, step, target, k):
    lx, hip, r, toe, z0 = legs; L = [[cone((s * lx, hip, z0), (s * lx, .012, z0), r * 1.3, r), *[cone((s * lx, .010, z0), (s * lx + a * toe * .7, .006, z0 + toe * b), r * .9, r * .6) for a, b in ((-.6, .85), (0, 1), (.6, .85), (0, -.6))]] for s in S2]; W = [[ball((s * wing[0][0], wing[0][1], wing[0][2]), wing[1], (wing[2][0], s * wing[2][1], s * wing[2][2]))] for s in S2]; trunk = blend(body, k)
    def f(p):
        d = smin(trunk(p), blend(neck, .012)(p), k * .8); d = smin(d, blend(tail, .008)(p), k * .6)
        for g in W: d = smin(d, g[0](p), .006)
        for g in L: d = smin(d, blend(g, .003)(p), .006)
        for g in headparts: d = smin(d, g(p), .002)
        return np.maximum(d, .001 - p[..., 1])
    v, t, n = mesh(f, *box, step, target); parts = [body, neck + list(headparts), L[0], L[1], W[0], W[1], tail]; b, w = skin(v, parts, .007)
    store(name, [(v, t, n, color(v), b, w)], [(0, body[0].at[1], 0), neck_at, *[(s * lx, hip, z0) for s in S2], *[(s * wing[0][0] * .8, wing[0][1] + wing[1][1] * .5, wing[0][2] + wing[1][2] * .6) for s in S2], tail_at])
def B(c, r, turn=None): f = ball(c, r, turn); f.at = c; return f
neck_at, tail_at = (0, .235, .07), (0, .25, -.09)
bird('hen', [B((0, .205, 0), (.078, .080, .115), (-12, 0, 0)), B((0, .185, .05), (.062, .066, .07))], [cone((0, .235, .07), (0, .345, .105), .044, .027), ball((0, .358, .112), (.027, .026, .030))],
     [cone((0, .354, .138), (0, .345, .162), .009, .003), blend([ball((0, .388 + d, .118 - i * .017), (.0045, .013, .0105)) for i, d in enumerate((.0, .004, -.002))], .004), ball((0, .328, .142), (.006, .014, .007))], ((.066, .215, -.012), (.018, .052, .085), (-14, 6, 8)), (.030, .135, .0062, .042, .005), [cone((0, .26, -.085), (0, .335, -.150), .036, .012), cone((0, .25, -.08), (0, .30, -.165), .034, .012)],
     mixed((186, 104, 54), ((0, .25, -.15), (.05, .10, .06), (70, 36, 24)), ((0, .39, .11), (.012, .022, .04), (198, 26, 20)), ((0, .326, .144), (.012, .016, .010), (198, 30, 24)), ((0, .35, .158), (.012, .012, .016), (214, 170, 84)), ((.022, .364, .122), (.007, .006, .007), (14, 8, 6)), ((.03, .04, .01), (.05, .055, .07), (216, 176, 92))), None, ((-.10, -.005, -.19), (.10, .42, .18)), .0036, 1700, .03)
neck_at, tail_at = (0, .175, .085), (0, .175, -.12)
bird('duck', [B((0, .145, 0), (.082, .070, .145), (-4, 0, 0)), B((0, .14, .07), (.066, .062, .07))], [cone((0, .165, .095), (0, .275, .135), .036, .025), ball((0, .295, .148), (.028, .027, .036))],
     [blend([ball((0, .285, .190), (.014, .0065, .026)), ball((0, .284, .212), (.016, .005, .012))], .006)], ((.070, .160, -.025), (.017, .042, .105), (-6, 4, 10)), (.032, .09, .006, .046, -.005), [cone((0, .165, -.115), (0, .195, -.185), .036, .014)],
     mixed((206, 190, 162), ((0, .29, .15), (.04, .045, .05), (34, 84, 52)), ((0, .286, .206), (.022, .014, .026), (214, 170, 60)), ((0, .135, .10), (.06, .06, .05), (122, 74, 48)), ((0, .19, -.18), (.03, .03, .04), (40, 36, 36)), ((.023, .302, .163), (.007, .006, .008), (10, 9, 9)), ((.032, .025, .0), (.05, .04, .06), (222, 126, 40))), None, ((-.11, -.005, -.22), (.11, .34, .24)), .0038, 1600, .03)

# ── People: lighter copies, clothes that move with them, and hair. ──
src = json.loads((OUT / 'creatures.json').read_text())['person']; raw = (OUT / 'creatures.bin').read_bytes(); take = lambda key, typ, w: np.frombuffer(raw, typ, src['vertices'] * w, src[key]).reshape(-1, w)
P = take('position', np.int16, 3) / 32767 * src['size']; N = take('normal', np.int8, 4)[:, :3] / 127; C = take('color', np.uint8, 4); Bn = take('bone', np.uint8, 4); Wt = take('weight', np.uint8, 4); T = np.frombuffer(raw, np.uint16, src['indices'], src['index']).reshape(-1, 3).astype(int)
def piece_of():                                                   # separate shells (skin, hair, shirt …) must not trade colours when simplified
    lab = np.arange(len(P)); 
    while True:
        m = lab[T].min(1); new = lab.copy(); np.minimum.at(new, T.ravel(), np.repeat(m, 3)); 
        if (new == lab).all(): return lab
        lab = new
lab = piece_of()
def lighter(name, share, floor):
    parts = []
    for l in np.unique(lab):
        use = lab == l; idx = np.cumsum(use) - 1; tri = idx[T[use[T[:, 0]]]]; p, k = P[use], C[use][0, 3]
        if len(tri) < 260 and share < .2 and p[:, 1].min() > 1.7: continue           # lashes and brows are smaller than a pixel by then
        keep = max(floor / max(1, len(tri)), share * (1.5 if p[:, 1].min() > 1.6 else 1)); v, t = fast_simplification.simplify(p.astype(np.float32), tri.astype(np.int32), max(0, 1 - min(1, keep)), agg=4) if keep < 1 else (p, tri)
        near = np.argmin(((v[:, None] - p[None]) ** 2).sum(-1), 1); parts.append((v, t, N[use][near], C[use][near], Bn[use][near], Wt[use][near]))
    store(name, parts, src['joints'])
lighter('person-mid', .20, 60); lighter('person-far', .050, 22)
J = src['joints']; seg = lambda a, b, ra, rb: cone(J[a], J[b], ra, rb)
chestB, hipB = [ball((0, 1.36, 0), (.17, .2, .12))], [ball((0, 1.055, -.006), (.166, .095, .122))]
limb = {4: [seg(4, 6, .09, .066)], 5: [seg(5, 7, .09, .066)], 6: [seg(6, 8, .064, .05)], 7: [seg(7, 9, .064, .05)], 10: [seg(10, 12, .066, .052)], 11: [seg(11, 13, .066, .052)], 12: [seg(12, 14, .054, .044)], 13: [seg(13, 15, .054, .044)]}
def cloth(name, f, box, step, target, use, soft, kind=110):
    v, t, n = mesh(f, *box, step, target); all16 = [use.get(i, [lambda p: np.full(p.shape[:-1], 9.)]) for i in range(16)]; b, w = skin(v, all16, soft); store(name, [(v, t, n, np.tile(np.array([255, 255, 255, kind]), (len(v), 1)), b, w)], J)
def shell(f, thick): return lambda p: np.abs(f(p)) - thick
def skirt(p):
    y = p[..., 1]; r = .158 + (1.12 - y) * .115 + .010 * np.sin(np.arctan2(p[..., 0], p[..., 2]) * 11) * np.clip(1.05 - y, 0, 1); d = np.hypot(p[..., 0], (p[..., 2] + .004) * 1.22) - r; return np.maximum(np.maximum(np.abs(d) - .006, y - 1.13), .40 - y)
cloth('skirt', skirt, ((-.30, .37, -.26), (.30, 1.16, .26)), .0085, 1500, {0: hipB, 4: limb[4], 5: limb[5], 6: limb[6], 7: limb[7]}, .075)
arms = {s: [cone((s * .160, 1.530, -.012), (s * .258, 1.215, -.018), .083, .088), cone((s * .258, 1.215, -.018), (s * .272, 1.035, .016), .088, .094)] for s in S2}
trunkC = blend([ball((0, 1.44, -.004), (.200, .185, .137)), ball((0, 1.25, .004), (.176, .20, .130)), cone((0, 1.12, 0), (0, .86, 0), .172, .196), cone((-.150, 1.548, -.012), (.150, 1.548, -.012), .078, .078)], .07)
def coat(p):
    q = p * V(1, 1, 1); d = trunkC(p * V(1, 1, 1.12))
    for s in S2: d = smin(d, blend(arms[s], .02)(p), .05)
    d = folds(lambda x: d, .006, (18, 14, 18), 5)(p); d = np.abs(d) - .0065; y = p[..., 1]; opening = np.maximum(.012 + np.clip(y - 1.30, 0, 1) * .26 - np.abs(p[..., 0]), 0 - p[..., 2]); cut = np.minimum(np.abs(p[..., 0]) - (.010 + np.clip(y - 1.22, 0, 1) * .24), 1); d = np.where(p[..., 2] > 0, np.maximum(d, -cut), d)
    ends = np.maximum(1.045 - y, np.abs(p[..., 0]) - 9); arm = np.abs(p[..., 0]) > .212; d = np.where(arm, np.maximum(d, 1.045 - y), np.maximum(d, .83 - y)); neck = np.hypot(p[..., 0], (p[..., 2] - .012) * 1.1) - .078; return np.where(y > 1.52, np.maximum(d, -neck), d)
cloth('coat', coat, ((-.40, .80, -.24), (.40, 1.68, .24)), .0075, 2600, {0: hipB, 1: chestB, 4: limb[4], 5: limb[5], **{i: limb[i] for i in (10, 11, 12, 13)}}, .035)
def apron(p):                                                     # still in the file, but the site sews its own: src/village/apron.js
    d = blend([ball((0, 1.27, .004), (.172, .19, .130)), cone((0, 1.10, 0), (0, .62, .012), .176, .205)], .06)(p * V(1, 1, 1.10)); y = p[..., 1]; wide = np.where(y > 1.10, .11 + np.clip(1.16 - y, 0, .06), .17); return np.maximum(np.maximum(np.maximum(np.abs(d - .012) - .010, np.abs(p[..., 0]) - wide), -p[..., 2]), np.maximum(y - 1.44, .60 - y))
cloth('apron', apron, ((-.24, .57, -.02), (.24, 1.47, .29)), .0060, 1100, {0: hipB, 1: chestB, 4: limb[4], 5: limb[5]}, .06)
def strands(f, amount=.004): return lambda p: f(p) + amount * (np.sin(np.arctan2(p[..., 0], p[..., 2] + .02) * 26 + 3 * np.sin(p[..., 1] * 24)) + .6 * np.sin(np.arctan2(p[..., 0], p[..., 2] + .02) * 61 + p[..., 1] * 30))
faceGap = blend([ball((0, 1.80, .11), (.074, .125, .085)), ball((0, 1.70, .06), (.09, .10, .09))], .02)
headB = {3: [ball((0, 1.87, 0), (.1, .1, .1))], 1: [ball((0, 1.50, -.04), (.2, .1, .1))]}
cloth('hair-long', carve(strands(blend([ball((0, 1.90, -.012), (.104, .107, .117)), ball((0, 1.80, -.050), (.104, .15, .085)), cone((0, 1.72, -.078), (0, 1.50, -.115), .092, .062), *[cone((s * .088, 1.86, .012), (s * .095, 1.70, .012), .026, .018) for s in S2]], .03)), faceGap, .014), ((-.15, 1.40, -.22), (.15, 2.04, .15)), .0058, 1300, headB, .05, 200)
cloth('hair-bob', carve(strands(blend([ball((0, 1.90, -.012), (.105, .108, .118)), ball((0, 1.81, -.045), (.108, .13, .088)), *[cone((s * .090, 1.87, .012), (s * .096, 1.755, .022), .030, .026) for s in S2]], .03)), faceGap, .012), ((-.15, 1.64, -.17), (.15, 2.04, .16)), .0056, 1100, {3: headB[3]}, .05, 200)
cloth('hair-bun', strands(blend([ball((0, 1.955, -.095), (.048, .044, .046)), ball((0, 1.93, -.07), (.03, .03, .03))], .02), .0025), ((-.07, 1.88, -.16), (.07, 2.02, -.03)), .0048, 380, {3: headB[3]}, .05, 200)
cloth('hair-tail', strands(blend([ball((0, 1.90, -.108), (.026, .026, .026)), cone((0, 1.89, -.120), (0, 1.78, -.150), .030, .034), cone((0, 1.78, -.150), (0, 1.64, -.138), .034, .010)], .02), .0025), ((-.06, 1.60, -.21), (.06, 1.95, -.05)), .0048, 420, {3: headB[3]}, .05, 200)
(OUT / 'village.bin').write_bytes(blob); (OUT / 'village.json').write_text(json.dumps(table)); print(len(blob) // 1024, 'KB')
