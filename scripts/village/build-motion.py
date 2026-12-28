"""Turns motion capture of real people into the poses src/village/rig.js understands, and packs them small.

    python3 scripts/village/build-motion.py <folder of skeleton .glb files>      (numpy only)

Sources, as bare skeletons at 60 frames a second (huggingface.co/datasets/codepawl/cmu-mocap-glb and .../100style-glb):
  CMU Graphics Lab Motion Capture Database, mocap.cs.cmu.edu. Created with funding from NSF EIA-0196217.
  The 100STYLE Dataset, Ian Mason (Mason, Starke, Komura 2022, doi 10.1145/3522618), CC BY 4.0.

Retargeting: forward kinematics in the source's proportions, then hips, feet and hands are carried over as goals in the villager's
proportions (legs scaled by leg length, arms from the shoulder by arm length) and turned back into the numbers of a pose. Walks are
cut into strides, brought to one length and averaged, so they loop without a seam; everything else is cut, eased and resampled.
"""
import json, os, struct, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../src/assets/real/motion')
# ── The villager's skeleton (src/village/skeleton.js) ──
HIPS, CHEST, NECK, HEAD = map(np.array, ((0, 1.05, 0), (0, 1.30, -.012), (0, 1.6, -.015), (0, 1.735, 0)))
HIPJ, SHOULDER, ELBOW, WRIST = map(np.array, ((.095, 1.05, 0), (.185, 1.545, -.01), (.262, 1.215, -.018), (.275, .925, .038)))
LEG, ARM, ANKLE = .46 + .46, np.linalg.norm(ELBOW - SHOULDER) + np.linalg.norm(WRIST - ELBOW), .13
FORE = (WRIST - ELBOW) / np.linalg.norm(WRIST - ELBOW)
# Numbers of a pose, in order (rig.js: SIZE).
SIZE = 66; HIP, PELVIS, TRUNK, HEADT, FOOT, HAND, TOOL, CHESTT, SHRUG, TOE, KNEE, CURL, THUMB, POLE, GRIP = 0, 3, 6, 9, (12, 17), (22, 29), 36, 42, 45, 49, 51, 53, 55, 57, 61

# ── Quaternions, xyzw ──
def mul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0); bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def rot(q, v): u, w = q[..., :3], q[..., 3:]; v = np.broadcast_to(v, u.shape); t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)
inv = lambda q: q * np.array([-1, -1, -1, 1.])
def about(axis, a): a = np.asarray(a, float); q = np.zeros(a.shape + (4,)); q[..., axis] = np.sin(a / 2); q[..., 3] = np.cos(a / 2); return q
def between(a, b):                                                    # shortest turn from unit a to unit b, as three's setFromUnitVectors
    a = np.broadcast_to(a, b.shape); q = np.concatenate([np.cross(a, b), 1 + (a * b).sum(-1, keepdims=True)], -1); return q / np.maximum(np.linalg.norm(q, axis=-1, keepdims=True), 1e-9)
def matrix(q): return np.stack([rot(q, np.eye(3)[i]) for i in range(3)], -1)
def euler(q, order='XYZ'):                                            # as three.js names the orders
    m = matrix(q); c = lambda v: np.clip(v, -1, 1)
    if order == 'XYZ': return np.stack([np.arctan2(-m[..., 1, 2], m[..., 2, 2]), np.arcsin(c(m[..., 0, 2])), np.arctan2(-m[..., 0, 1], m[..., 0, 0])], -1)
    return np.stack([np.arcsin(-c(m[..., 1, 2])), np.arctan2(m[..., 0, 2], m[..., 2, 2]), np.arctan2(m[..., 1, 0], m[..., 1, 1])], -1)      # YXZ
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
def smooth(x, s):                                                     # gaussian over frames, ends held
    if s <= 0: return x
    n = int(s * 3 + 1); k = np.exp(-.5 * (np.arange(-n, n + 1) / s) ** 2); k /= k.sum(); y = np.concatenate([np.repeat(x[:1], n, 0), x, np.repeat(x[-1:], n, 0)]); return np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), 0, y)

# ── Reading a skeleton ──
TYPES = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}; WIDTH = {'SCALAR': 1, 'VEC3': 3, 'VEC4': 4}
CMU = dict(hip=('rfemur', 'lfemur'), knee=('rtibia', 'ltibia'), ankle=('rfoot', 'lfoot'), toe=('rtoes', 'ltoes'), shoulder=('rhumerus', 'lhumerus'), elbow=('rradius', 'lradius'), wrist=('rhand', 'lhand'), pelvis='root', chest='thorax', neck='lowerneck', head='head', tip=('rtoes_end', 'ltoes_end'))
STYLE = dict(hip=('RightHip', 'LeftHip'), knee=('RightKnee', 'LeftKnee'), ankle=('RightAnkle', 'LeftAnkle'), toe=('RightToe', 'LeftToe'), shoulder=('RightShoulder', 'LeftShoulder'), elbow=('RightElbow', 'LeftElbow'), wrist=('RightWrist', 'LeftWrist'), pelvis='Hips', chest='Chest4', neck='Neck', head='Head', tip=('RightToe_end', 'LeftToe_end'))
class Source:
    def __init__(s, path):
        b = open(path, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); data = b[28 + n:]; nodes = j['nodes']; N = len(nodes)
        def read(i): a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; k = WIDTH[a['type']]; return np.frombuffer(data, TYPES[a['componentType']], a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k).astype(float)
        parent = [-1] * N
        for i, x in enumerate(nodes):
            for c in x.get('children', []): parent[c] = i
        moves = j['animations'][0]; t = read(moves['samplers'][0]['input'])[:, 0]; F = len(t); R = np.zeros((F, N, 4)); R[..., 3] = 1; T = np.tile(np.array([x.get('translation', [0, 0, 0]) for x in nodes], float), (F, 1, 1)); rest = T[0].copy()
        for c in moves['channels']:
            k = moves['samplers'][c['sampler']]; o, i = read(k['output']), c['target']['node']; o = o if len(o) == F else np.stack([np.interp(t, read(k['input'])[:, 0], o[:, q]) for q in range(o.shape[1])], 1)
            if c['target']['path'] == 'rotation': R[:, i] = unit(o)
            elif c['target']['path'] == 'translation': T[:, i] = o
        order = [i for i in range(N) if parent[i] < 0]
        for i in order: order += [c for c in range(N) if parent[c] == i]
        s.Q, s.P, s.R = np.zeros((F, N, 4)), np.zeros((F, N, 3)), np.zeros((N, 3)); s.t, s.F = t, F; s.at = {x['name']: i for i, x in enumerate(nodes)}; s.names = CMU if 'rfemur' in s.at else STYLE
        for i in order:
            p = parent[i]
            if p < 0: s.Q[:, i], s.P[:, i] = R[:, i], T[:, i]
            else: s.Q[:, i] = mul(s.Q[:, p], R[:, i]); s.P[:, i] = s.P[:, p] + rot(s.Q[:, p], T[:, i]); s.R[i] = s.R[p] + rest[i]
    def p(s, k, side=None): n = s.names[k]; return s.P[:, s.at[n if side is None else n[side]]]
    def q(s, k, side=None): n = s.names[k]; return s.Q[:, s.at[n if side is None else n[side]]]
    def r(s, k, side=None): n = s.names[k]; return s.R[s.at[n if side is None else n[side]]]

def ground_of(c, lo=0, hi=None):                                      # how high the ankle joint is when the foot is flat
    return np.percentile(np.minimum(c.p('ankle', 0)[lo:hi, 1], c.p('ankle', 1)[lo:hi, 1]), 12)
def poses(c, at, yaw, floor):
    """Every frame as a pose. `at` ground point (F,3) the body stands on and `yaw` (F,) its heading, both in the source's metres."""
    F = c.F; out = np.zeros((F, SIZE)); turn = about(1, -yaw); flat = np.array([1, 0, 1.]); here = lambda p: rot(turn, p - at * flat); body = lambda q: mul(turn, q)
    leg = np.mean([np.linalg.norm(c.r('knee', i) - c.r('hip', i)) + np.linalg.norm(c.r('ankle', i) - c.r('knee', i)) for i in (0, 1)]); kL = LEG / leg
    arm = np.mean([np.linalg.norm(c.r('elbow', i) - c.r('shoulder', i)) + np.linalg.norm(c.r('wrist', i) - c.r('elbow', i)) for i in (0, 1)]); kA = ARM / arm
    lower = lambda p: (here(p) - [0, floor, 0]) * kL + [0, ANKLE, 0]; middle = (c.r('hip', 0) + c.r('hip', 1)) / 2; kT = (NECK - HIPS)[1] / (c.r('neck') - middle)[1]
    hips = lower((c.p('hip', 0) + c.p('hip', 1)) / 2); qP, qC, qH = body(c.q('pelvis')), body(c.q('chest')), body(c.q('head')); out[:, HIP:HIP + 3] = hips; out[:, PELVIS:PELVIS + 3] = euler(qP)
    # The spine: the chest turns as captured, the loins lean so that the neck arrives where it was.
    neck = hips + rot(turn, c.p('neck') - (c.p('hip', 0) + c.p('hip', 1)) / 2) * kT; loin = unit(neck - rot(qC, NECK - CHEST) - hips); twist = (euler(qP, 'YXZ')[:, 1] + euler(qC, 'YXZ')[:, 1]) / 2; up = unit(CHEST - HIPS); qT = mul(between(up, loin), about(1, twist))
    out[:, TRUNK:TRUNK + 3] = euler(qT); out[:, CHESTT:CHESTT + 3] = euler(mul(inv(qT), qC)); out[:, HEADT:HEADT + 3] = euler(mul(inv(qC), qH)); chest = hips + rot(qT, CHEST - HIPS)
    for i, s in ((0, -1), (1, 1)):
        m = np.array([s, 1, 1.]); a = lower(c.p('ankle', i)); f = FOOT[i]; out[:, f:f + 3] = a; e = euler(body(c.q('ankle', i)), 'YXZ'); out[:, f + 3] = e[:, 0]; out[:, f + 4] = s * e[:, 1]
        toe = euler(body(c.q('toe', i)), 'YXZ')[:, 0]; out[:, TOE + i] = np.clip(e[:, 0] - toe, -.2, .9) if c.names is STYLE else np.clip(np.maximum(0, e[:, 0]) * .8, 0, .8)
        # Which way the knee points: solved for the pole (k, .15, 1) that the solver uses.
        top = hips + rot(qP, HIPJ * m - HIPS); axis = unit(a - top); knee = here(c.p('knee', i)) - here(c.p('hip', i)); src = unit(here(c.p('ankle', i)) - here(c.p('hip', i))); n = knee - (knee * src).sum(-1, keepdims=True) * src
        off = lambda v: v - (v * axis).sum(-1, keepdims=True) * axis; e1, e2 = off(np.tile([0, .15, 1.], (F, 1))), off(np.tile([1., 0, 0], (F, 1))); G = np.stack([(e1 * e1).sum(-1), (e1 * e2).sum(-1), (e2 * e2).sum(-1)], -1); b1, b2 = (n * e1).sum(-1), (n * e2).sum(-1); det = np.maximum(G[:, 0] * G[:, 2] - G[:, 1] ** 2, 1e-6); x, y = (G[:, 2] * b1 - G[:, 1] * b2) / det, (G[:, 0] * b2 - G[:, 1] * b1) / det
        out[:, KNEE + i] = np.clip(s * y / np.maximum(x, .02), -1.2, 1.2) * np.clip(np.linalg.norm(n, axis=-1) / .05, 0, 1)
        # The arm hangs from its own shoulder.
        lift = rot(inv(qC), rot(turn, c.p('shoulder', i) - c.p('neck'))) - (c.r('shoulder', i) - c.r('neck')); g = SHRUG + i * 2; out[:, g] = np.clip(lift[:, 1] * kT, -.04, .08); out[:, g + 1] = np.clip(lift[:, 2] * kT, -.06, .08)
        joint = chest + rot(qC, SHOULDER * m - CHEST + np.stack([np.zeros(F), out[:, g], out[:, g + 1]], -1)); S, E, W = (here(c.p(k, i)) for k in ('shoulder', 'elbow', 'wrist')); wrist = joint + (W - S) * kA; h = HAND[i]; out[:, h:h + 3] = wrist
        line = unit(W - S); n = E - S; n = unit(n - (n * line).sum(-1, keepdims=True) * line); q = POLE + i * 2; out[:, h + 6], out[:, q], out[:, q + 1] = s * n[:, 0], n[:, 1] + .55, n[:, 2] + .62
        # The hand against the forearm: pronation first, then up-down, then the wrist's own bend.
        fore = between(FORE * m, unit(W - E)); palm = mul(body(c.q('wrist', i)), about(2, s * np.pi / 2)); r = euler(mul(inv(fore), palm), 'YXZ'); out[:, h + 3], out[:, h + 4], out[:, h + 5] = np.clip(r[:, 0], -.9, .9), np.clip(-s * r[:, 1], -1.6, 2.2), np.clip(-s * r[:, 2], -1.1, 1.2)
    return out
def touch(c, floor):                                                  # which feet bear weight: low and slow
    v = []
    for i in (0, 1):
        a, t = c.p('ankle', i), c.p('toe', i); speed = np.linalg.norm(np.gradient(smooth(t, 1), axis=0)[:, [0, 2]], axis=1) * 60; low = t[:, 1] - np.percentile(t[:, 1], 10); v.append(((speed < .45) & (low < .05)).astype(float))
    return np.stack(v, 1)
def heading(c): q = c.q('pelvis'); f = rot(q, np.array([0, 0, 1.])); return np.unwrap(np.arctan2(f[:, 0], f[:, 2]))

PHASES = 32
def strides(c, want=None):
    """The average stride: phase 0 is the right heel coming down. Only strides in a straight line at an even speed count."""
    floor = ground_of(c); hips = (c.p('hip', 0) + c.p('hip', 1)) / 2; yaw = smooth(heading(c)[:, None], 25)[:, 0]; path = smooth(hips, 22); go = np.stack([np.sin(yaw), np.cos(yaw)], -1)
    ahead = ((c.p('ankle', 0) - hips)[:, [0, 2]] * go).sum(-1); ahead = smooth(ahead[:, None], 2)[:, 0]; peaks = [f for f in range(2, c.F - 2) if ahead[f] > .1 and ahead[f] >= ahead[f - 1] and ahead[f] > ahead[f + 1]]; runs = []
    for a, b in zip(peaks, peaks[1:]):
        if not 24 < b - a < 110: continue
        d = path[b] - path[a]; way = np.hypot(d[0], d[2]); v = way / (b - a) * 60; bent = np.ptp(yaw[a:b]); off = abs(np.angle(np.exp(1j * (np.arctan2(d[0], d[2]) - yaw[(a + b) // 2]))))
        if bent < .22 and off < .16 and v > .25: runs.append((a, b, v, way))
    if not runs: return None
    v = np.array([r[2] for r in runs]); aim = np.sort(v)[len(v) // 2] if want is None else v[np.argmin(abs(v - want))]; keep = [r for r in runs if abs(r[2] - aim) < max(.08, aim * .07)]; n = np.sort([r[1] - r[0] for r in keep])[len(keep) // 2]; keep = [r for r in keep if abs(r[1] - r[0] - n) < 5][:40]; total, load, lengths = 0, 0, []
    for a, b, vv, way in keep:
        # Along a stride the body frame glides evenly; what is left over is the sway and surge of a real walk.
        lo, hi = max(0, a - 2), min(c.F, b + 3); u = (np.arange(c.F) - a) / (b - a); ends = np.array([(hips[max(0, k - (b - a) // 2):k + (b - a) // 2].mean(0)) for k in (a, b)]); at = ends[0] + (ends[1] - ends[0]) * u[:, None]; course = np.arctan2(*(ends[1] - ends[0])[[0, 2]]); part = Slice(c, lo, hi); P = poses(part, at[lo:hi], np.full(hi - lo, course), floor); T = touch(part, floor); phase = np.arange(PHASES) / PHASES * (b - a) + a - lo; pick = lambda X: np.stack([np.interp(phase, np.arange(hi - lo), X[:, k]) for k in range(X.shape[1])], 1); total = total + pick(P); load = load + pick(T); lengths.append(np.hypot(*(ends[1] - ends[0])[[0, 2]]))
    k = len(keep); P = total / k; leg = np.mean([np.linalg.norm(c.r('knee', i) - c.r('hip', i)) + np.linalg.norm(c.r('ankle', i) - c.r('knee', i)) for i in (0, 1)])
    F = np.fft.rfft(P, axis=0); F[11:] = 0; P = np.fft.irfft(F, PHASES, axis=0)                                                 # a stride has no detail finer than a tenth of itself
    return dict(pose=P, load=load / k, stride=float(np.mean(lengths) * LEG / leg), seconds=float(np.mean([r[1] - r[0] for r in keep]) / 60), n=k, speed=float(np.mean([r[2] for r in keep])))
class Slice:
    def __init__(s, c, a, b): s.Q, s.P, s.R, s.at, s.names, s.F, s.t = c.Q[a:b], c.P[a:b], c.R, c.at, c.names, b - a, c.t[a:b] - c.t[a]
    p, q, r = Source.p, Source.q, Source.r

# ── What is taken from where ──
# Strides: name, source, keep the wrists as captured?, mean lean of (trunk, chest, head) or None to keep the walker's own.
WALKS = [('amble', 'Neutral_FW', (.01, .04, .03)), ('walk', '35_01', (.02, .04, .02)), ('stroll', '82_11', (.01, .04, .02)), ('brisk', '82_12', (.04, .04, .01)), ('stride', '39_01', (.03, .04, .01)), ('hurry', '08_08', (.06, .04, .0)), ('jog', '16_35', (.12, .06, -.04)), ('run', '09_01', (.14, .08, -.06)),
         ('old', 'Depressed_FW', (.05, .26, -.02)), ('stick', 'WalkingStickRight_FW', (.05, .20, -.02)), ('stout', 'Heavyset_FW', (-.01, .04, .03)), ('behind', 'ArmsBehindBack_FW', (.03, .12, .02)), ('glad', 'Elated_FW', (.02, .02, -.03)), ('skip', 'Skip_FW', (.02, .04, -.02))]
# Everything done on the spot: name, source, from, to (seconds), a moment of plain standing to calibrate by, frames a second, loop, kind.
ACTS = [('stand', 'Neutral_ID', 2, 16, 'Neutral_ID', 10, 1), ('akimbo', 'Akimbo_ID', 2, 14, 'Neutral_ID', 10, 1), ('folded', 'ArmsFolded_ID', 2, 14, 'Neutral_ID', 10, 1), ('pockets', 'HandsInPockets_ID', 2, 14, 'Neutral_ID', 10, 1), ('handsback', 'ArmsBehindBack_ID', 2, 14, 'Neutral_ID', 10, 1), ('leaning', 'WalkingStickRight_ID', 2, 14, 'Neutral_ID', 10, 1),
        ('watch', '40_10', 0, 4.4, .1, 15, 0), ('listen', '18_08', 0, 7.2, .1, 12, 1), ('talk1', '19_08', .4, 17.2, .1, 20, 1), ('talk2', '18_08', 7.5, 17.2, .1, 20, 1), ('talk3', '19_09', 1, 12, None, 20, 1), ('laugh', '80_44', 1.4, 14.2, .1, 18, 0), ('stretch', '111_32', 0, 5.6, 6.1, 18, 0), ('yawn', '143_30', .2, 2.9, .05, 20, 0), ('wave', '141_16', .02, 2.1, .02, 24, 0), ('reachup', '13_10', .8, 3.9, .1, 18, 0),
        ('sitdown', '75_18', .35, 2.1, .1, 30, 0), ('standup', '75_18', 3.25, 4.6, .1, 30, 0), ('lowsit', '75_17', .55, 2.3, .1, 30, 0), ('oldsit', '113_15', .9, 3.6, .1, 24, 0), ('oldrise', '113_15', 5.0, 6.35, .1, 24, 0),
        ('seated1', '18_12', 3.6, 10.0, None, 12, 1), ('seated2', '14_30', 11.9, 17.5, .1, 12, 1), ('seattalk', '19_12', 4.4, 9.4, None, 20, 1), ('sip', '79_38', 1.2, 8.2, .1, 20, 0), ('cast', '80_12', 16.3, 20.6, .1, 30, 0), ('reel', '80_12', 20.4, 25.0, .1, 24, 1),
        ('dig', '80_05', 5.2, 12.0, .1, 24, 1), ('rake', '80_34', 10.2, 19.4, .1, 20, 1), ('sweep', '79_55', 3.1, 9.2, .1, 24, 1), ('hammer', '62_08', 4.6, 10.2, .1, 30, 1), ('saw', '62_03', 7.5, 14, .1, 24, 1), ('chop', '80_02', 3.4, 10.2, .1, 20, 1), ('wipe', '79_44', 5.4, 12.6, .1, 18, 1), ('lift', '143_13', 2.9, 4.6, 4.75, 24, 0),
        ('sides', '14_06', 18.2, 26.0, .1, 18, 1), ('twists', '14_06', 28.5, 42.0, .1, 18, 1), ('jacks', '14_06', 1.6, 5.6, .1, 24, 1), ('dance', '111_05', .3, 6.6, None, 20, 1)]
SEATS = {'seated1', 'seated2', 'seattalk'}
KEEP = [i for i in range(36)] + list(range(42, 53)) + list(range(57, 61))                       # what is stored; tools and fingers belong to the job, not the clip

def shoulders(P):                                                     # where the shoulder joints of a pose are, as the solver finds them
    qT = quat(P[:, TRUNK:TRUNK + 3]); qC = mul(qT, quat(P[:, CHESTT:CHESTT + 3])); chest = P[:, HIP:HIP + 3] + rot(qT, CHEST - HIPS); return [chest + rot(qC, SHOULDER * [s, 1, 1] - CHEST + np.stack([np.zeros(len(P)), P[:, SHRUG + i * 2], P[:, SHRUG + i * 2 + 1]], -1)) for i, s in ((0, -1), (1, 1))]
def quat(e): return mul(mul(about(0, e[:, 0]), about(1, e[:, 1])), about(2, e[:, 2]))
def shift(P, moves):                                                  # change the lean of the spine and take the arms along
    was = shoulders(P)
    for k, d in moves.items(): P[:, k] += d
    for i, (a, b) in enumerate(zip(was, shoulders(P))): P[:, HAND[i]:HAND[i] + 3] += b - a
    return P
def relaxed(P, amount=.35):                                           # wrists as people carry them, with a little of the captured play
    for i in (0, 1):
        h = HAND[i]
        for k, rest in ((3, -.04), (4, .55), (5, .14)): v = P[:, h + k]; P[:, h + k] = rest + (v - v.mean()) * amount
    return P
def grounded(P, load):                                                # flat feet are flat and on the ground
    for i in (0, 1):
        f = FOOT[i]; on = load[:, i] > .5
        if on.sum() > 3: P[:, f + 3] -= np.median(P[on, f + 3]); P[:, f + 1] -= np.percentile(P[on, f + 1], 20) - ANKLE
        P[:, f + 1] = np.maximum(P[:, f + 1], ANKLE - .002)
    return P

def walk(folder, name, src, lean):
    g = strides(Source(os.path.join(folder, src + '.glb'))); P, load = g['pose'], g['load']; other = P.copy(); half = PHASES // 2                        # evened out with its own mirror image half a stride on
    for a, b in ((FOOT[0], FOOT[1]), (HAND[0], HAND[1])): n = 5 if a == 12 else 7; other[:, a:a + n], other[:, b:b + n] = P[:, b:b + n].copy(), P[:, a:a + n].copy(); other[:, a] *= -1; other[:, b] *= -1
    for a, n in ((SHRUG, 2), (POLE, 2), (TOE, 1), (KNEE, 1)): other[:, a:a + n], other[:, a + n:a + 2 * n] = P[:, a + n:a + 2 * n].copy(), P[:, a:a + n].copy()
    for k in (HIP, PELVIS + 1, PELVIS + 2, TRUNK + 1, TRUNK + 2, CHESTT + 1, CHESTT + 2, HEADT + 1, HEADT + 2): other[:, k] *= -1
    other, back = np.roll(other, half, 0), np.roll(load[:, ::-1], half, 0); even = 0 if name in ('stick', 'behind') else .44; P = P * (1 - even) + other * even; load = load * (1 - even) + back * even
    P[:, HIP] -= P[:, HIP].mean(); P[:, HIP + 2] += .01 - P[:, HIP + 2].mean(); relaxed(P, .3); shift(P, {TRUNK: lean[0] - P[:, TRUNK].mean(), CHESTT: lean[1] - P[:, CHESTT].mean()}); P[:, HEADT] += lean[2] - P[:, HEADT].mean()
    for k in (TRUNK + 1, TRUNK + 2, CHESTT + 1, CHESTT + 2, HEADT + 1, HEADT + 2, PELVIS + 1, PELVIS + 2): P[:, k] -= P[:, k].mean() * (.3 if name in ('stick',) else 1)
    P[:, PELVIS] += .03 - P[:, PELVIS].mean(); mean = lambda k: P[:, k].mean()
    for i in (0, 1): f = FOOT[i]; P[:, f + 4] += np.clip(mean(f + 4), .05, .16) - mean(f + 4); P[:, KNEE + i] *= .5
    # The foot that bears weight glides back exactly as fast as the body goes forward: this is what keeps it from sliding.
    grounded(P, load); return dict(name=name, P=P, load=load, fps=PHASES / g['seconds'], loop=1, stride=g['stride'], source=src)

def act(folder, name, src, t0, t1, plain, fps, loop):
    c = Source(os.path.join(folder, src + '.glb')); t1 = c.t[-1] - .05 if t1 is None else min(t1, c.t[-1]); a, b = int(t0 * 60), int(t1 * 60); pad = 12; lo, hi = max(0, a - pad), min(c.F, b + pad); part = Slice(c, lo, hi); floor = ground_of(c); seat = name in SEATS
    foot = np.arange(a - lo, b - lo); feet = (part.p('ankle', 0) + part.p('ankle', 1)) / 2; hips = (part.p('hip', 0) + part.p('hip', 1)) / 2; first = slice(a - lo, a - lo + 20) if name in ('sitdown', 'lowsit', 'oldsit', 'cast', 'lift') else slice(b - lo - 20, b - lo) if name in ('standup', 'oldrise') else slice(a - lo, b - lo)
    at = np.median((hips if seat else feet)[first], 0); fw = rot(part.q('pelvis')[first], np.array([0, 0, 1.])).mean(0); toes = sum((part.p('toe', i) - part.p('ankle', i))[first].mean(0) for i in (0, 1)); fw = unit((fw if seat else fw * 0 + toes) * [1, 0, 1]); n = hi - lo
    P = poses(part, np.tile(at, (n, 1)), np.full(n, np.arctan2(fw[0], fw[2])), floor); load = touch(part, floor)
    if plain is not None:                                             # every performer is strapped up a little differently: undo it with a moment of standing still
        d, k = (c, int(plain * 60)) if not isinstance(plain, str) else (Source(os.path.join(folder, plain + '.glb')), 180); k = min(max(k, 3), d.F - 4); S = Slice(d, k - 3, k + 3); level = ground_of(d); f = rot(S.q('pelvis'), np.array([0, 0, 1.])).mean(0); Q = poses(S, S.p('hip', 0) * .5 + S.p('hip', 1) * .5, np.full(6, np.arctan2(f[0], f[2])), level).mean(0); shift(P, {TRUNK: .02 - Q[TRUNK], CHESTT: .04 - Q[CHESTT]}); P[:, HIP + 1] += np.clip(1.043 - Q[HIP + 1], -.03, .035) * np.clip((P[:, HIP + 1] - .55) / .45, 0, 1); P[:, HEADT] += .02 - Q[HEADT]; P[:, PELVIS] -= Q[PELVIS]
        for i in (0, 1):
            for q, rest in ((3, -.04), (4, .5), (5, .12)): P[:, HAND[i] + q] += np.clip(rest - Q[HAND[i] + q], -.8, .8)
    else: P[:, PELVIS] -= P[:, PELVIS].mean() * .6
    if name.startswith('old'): P[:, HEADT + 2] -= P[:, HEADT + 2].mean(); P[:, HEADT] -= (P[-1, HEADT] if name == 'oldsit' else P[-1, HEADT]) - .02
    grounded(P, load) if not seat else None; P = smooth(P, 2.2); step = 60 / fps; lead = a - lo
    if loop:                                                          # the two moments most alike become the seam
        w = np.ones(SIZE); w[PELVIS:HEADT + 3] = .5; X = P * w; V = np.gradient(P, axis=0) * 8; A = range(lead, lead + int((b - a) * .4), 2); B = range(lead + int((b - a) * .6), lead + (b - a), 2); best = min(((np.abs(X[i] - X[j]).sum() + np.abs(V[i] - V[j]).sum(), i, j) for i in A for j in B)); i, j = best[1:]; k = min(22, i); blend = np.linspace(0, 1, k + 1)[1:, None]; blend = blend * blend * (3 - 2 * blend); P[j - k:j] = P[j - k:j] * (1 - blend) + P[i - k:i] * blend; load[j - k:j] = np.maximum(load[j - k:j], load[i - k:i]); count = max(4, round((j - i) / step)); when = i + np.arange(count) * (j - i) / count; fps = count / ((j - i) / 60)
    else: count = max(4, int(round((b - a) / step)) + 1); when = lead + np.linspace(0, b - a - 1, count)
    pick = lambda Z: np.stack([np.interp(when, np.arange(n), Z[:, q]) for q in range(Z.shape[1])], 1); return dict(name=name, P=pick(P), load=pick(load), fps=fps, loop=loop, stride=0, source=src)

def main(folder):
    from concurrent.futures import ProcessPoolExecutor
    with ProcessPoolExecutor() as ex: jobs = [ex.submit(walk, folder, *w) for w in WALKS] + [ex.submit(act, folder, *a) for a in ACTS]; clips = [j.result() for j in jobs]
    table, blob, frames = {}, b'', 0; N = len(KEEP) + 2
    for c in clips:
        X = np.concatenate([c['P'][:, KEEP], c['load']], 1); lo, span = X.min(0), np.maximum(np.ptp(X, 0), 1e-5); q = np.round((X - lo) / span * 65535).astype('<u2'); table[c['name']] = dict(at=len(blob), n=len(X), fps=round(float(c['fps']), 3), loop=c['loop'], stride=round(c['stride'], 4), source=c['source']); blob += lo.astype('<f4').tobytes() + span.astype('<f4').tobytes() + q.tobytes(); blob += b'\0' * (-len(blob) % 4); frames += len(X)
    open(OUT + '.bin', 'wb').write(blob); json.dump(dict(channels=KEEP, clips=table), open(OUT + '.json', 'w'), separators=(',', ':')); print(len(clips), 'clips,', frames, 'frames,', len(blob) // 1024, 'KB'); return clips
if __name__ == '__main__': main(sys.argv[1])
