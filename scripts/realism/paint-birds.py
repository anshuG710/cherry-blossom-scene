"""Paints the plumage of the valley's birds: python3 scripts/realism/paint-birds.py [out.webp]

One picture, four by four squares counted from below (WebGL's way up), in the order of NAMES in src/birds/kinds.js. In each square the left half is the body
from belly (left) to back (right) and from the tail (top) to the bill (bottom); top right the forewing; below it four
quills (hand, arm, middle and outer tail); at the bottom right the underwing, bill, legs and eye. src/birds/shape.js holds
the other half of this agreement. Needs numpy and Pillow.
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

NAMES = ['mejiro', 'suzume', 'tsubame', 'sekirei', 'uguisu', 'shijukara', 'kawasemi', 'kijibato', 'karasu', 'tobi', 'kosagi', 'tancho', 'magan', 'fukurou', 'jobitaki']
S, UP = 256, 2
N = S * UP
rng = np.random.default_rng(72)


def rgb(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float) / 255
def step(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def lay(c, tint, mask): return c + (tint - c) * np.clip(mask, 0, 1)[..., None]


TABLE = rng.random((64, 64))
def noise(x, y):
    X, Y = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - X, y - Y; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
    t = lambda i, j: TABLE[(X + i) % 64, (Y + j) % 64]
    return (t(0, 0) * (1 - u) + t(1, 0) * u) * (1 - v) + (t(0, 1) * (1 - u) + t(1, 1) * u) * v


def scales(x, y, nx, ny):
    """Overlapping feathers: how near the rim of its feather a spot lies (0-1), how near its shaft, and a number of its own.
    y grows towards the head, so the rims face the tail."""
    best = np.zeros_like(x); shaft = np.zeros_like(x); own = np.zeros_like(x); top = np.full_like(x, -9.)
    for k in (0, 1, 2):
        row = np.floor(y * ny) + k; cx = x * nx + (row % 2) * .5; col = np.floor(cx); u = cx - col - .5; f = (row + .35 - y * ny + .9)
        r = np.hypot(u * 1.75, f * .62 - .25); inside = (r < 1) & (f > 0) & (k * 1. > -1)
        pick = inside & (-row > top) if False else inside & (top < -8)
        best = np.where(pick, r, best); shaft = np.where(pick, 1 - np.minimum(1, np.abs(u) * 7), shaft); own = np.where(pick, TABLE[row.astype(int) % 64, col.astype(int) % 64], own); top = np.where(pick, 0., top)
    return best, shaft, own


yy, xx = np.mgrid[0:N, 0:N]; X, Y = (xx + .5) / N, (yy + .5) / N
A, V = np.clip((X - .0075) / .485, 0, 1), Y                                      # around the body, along it
T, K, H = np.clip(V / .5, 0, 1), np.clip((V - .5) / .12, 0, 1), np.clip((V - .62) / .36, -.4, 1.05)      # trunk, neck, head
CU, CV = np.clip((X - .51) / .48, 0, 1), np.clip((Y - .015) / .345, 0, 1)        # forewing: shoulder to hand, front to back
EYE = np.hypot((A - .586) * 1.72, H - .60)                                       # distance from the eye in head lengths


class Bird:
    def __init__(self, back, belly, wing=None, quill='#3a332b', rim='#8a7a66', tail=None, bill='#2b2a28', leg='#5a4a40', iris='#1a0f0a', under=None, soft=.10, nx=11, ny=26):
        self.c = np.zeros((N, N, 3)); back, belly = rgb(back), rgb(belly); self.back, self.belly = back, belly
        self.body = back + (belly - back) * (1 - step(.40, .62, A + (noise(A * 9, V * 34) - .5) * .10))[..., None]
        self.wing = np.broadcast_to(rgb(wing) if wing else back, (N, N, 3)).copy(); self.quill = [rgb(quill)] * 4; self.rim = [rgb(rim)] * 4
        if tail: self.quill = self.quill[:2] + [rgb(tail)] * 2
        self.tip = [None] * 4; self.bars = [0] * 4; self.under = rgb(under) if under else belly * .5 + rgb(quill) * .5
        self.bill, self.jaw, self.leg, self.thigh, self.toe, self.iris, self.soft, self.nx, self.ny, self.marks = rgb(bill), rgb(bill), rgb(leg), rgb(leg), rgb(leg), rgb(iris), soft, nx, ny, []

    def on(self, tint, mask): self.body = lay(self.body, rgb(tint) if isinstance(tint, str) else tint, mask); return self
    def over(self, tint, mask): self.wing = lay(self.wing, rgb(tint) if isinstance(tint, str) else tint, mask); return self
    def edged(self, tint, much, where=1.): r, _, o = scales(A, V, self.nx, self.ny); return self.on(tint, much * step(.70, .95, r) * where)
    def streaks(self, tint, much, where, fine=26): return self.on(tint, much * where * step(.52, .72, noise(A * fine, V * 22) * .7 + noise(A * fine * 2.3, V * 40) * .3))

    def paint(self):
        # Every feather a shade of its own, darker towards the shaft and lit at the rim; finer on the head.
        out = np.zeros((N, N, 3)); fine = step(.56, .70, V); r1, s1, o1 = scales(A, V, self.nx, self.ny); r2, s2, o2 = scales(A, V, self.nx * 1.8, self.ny * 2.1)
        r, s, o = r1 + (r2 - r1) * fine, s1 + (s2 - s1) * fine, o1 + (o2 - o1) * fine; hair = noise(A * 90, V * 40) - .5
        body = self.body * (1 + self.soft * ((o - .5) * 1.1 + (r - .55) * .9 - s * .25 + hair * .8))[..., None]
        body = body * (.86 + .14 * step(.0, .5, A))[..., None]                    # a little darker below, where no sky reaches
        out[:] = np.where((X < .5)[..., None], body, 0)
        r, s, o = scales(CU, 1 - CV, 9, 9); wing = self.wing * (1 + self.soft * 1.6 * ((o - .5) + (r - .55) * 1.2 - s * .4 + (noise(CU * 70, CV * 70) - .5) * .7))[..., None]
        for tint, much in self.marks: wing = lay(wing, rgb(tint), much * step(.66, .92, r))
        out = np.where(((X >= .5) & (Y < .37))[..., None], wing, out)
        for i in range(4):
            u, v = np.clip((X - .5 - .125 * i - .004) / .117, 0, 1), np.clip((Y - .385) / .48, 0, 1); here = (X >= .5 + .125 * i) & (X < .625 + .125 * i) & (Y >= .37) & (Y < .878)
            shaft = np.abs(u - .40); vane = .5 + .5 * np.sin((v * 1.0 + np.abs(u - .40) * -.55) * 330); c = np.broadcast_to(self.quill[i], (N, N, 3)) * (1 + .10 * (vane - .5) + .16 * (noise(u * 5, v * 19) - .5) - .10 * v)[..., None]
            if self.bars[i]: c = lay(c, self.quill[i] * .45, self.bars[i] * step(-.1, .5, np.sin(v * 44 + (u - .4) ** 2 * 6)))
            c = lay(c, self.rim[i], step(.15, .02, u) * .85 + step(.90, .99, u) * .4)
            if self.tip[i] is not None: c = lay(c, rgb(self.tip[i][0]), step(*self.tip[i][1], v))
            c = lay(c, c * .45 + .10, step(.035, .010, shaft)); out = np.where(here[..., None], c, out)
        low = Y >= .878; put = lambda a, b, c: np.where((low & (X >= a) & (X < b))[..., None], c, out)
        out = put(.5, .635, self.under * (1 + .12 * (noise(X * 300, Y * 120) - .5))[..., None]); g = step(.89, .985, Y)[..., None]
        out = put(.635, .695, self.bill * (1.12 - .3 * g)); out = put(.695, .76, self.jaw * (1.1 - .25 * g)); out = put(.76, .835, np.where((Y > .982)[..., None], self.toe, lay(np.broadcast_to(self.leg, (N, N, 3)), self.thigh, step(.921, .911, Y))) * (1 + .3 * (np.sin(Y * 900) * .5))[..., None]); e = step(.855, .870, X)[..., None]; out = put(.835, 1.01, rgb('#050404') * (1 - e) + self.iris * e)
        return np.clip(out, 0, 1)


lore = lambda: step(.10, .05, np.abs(A - .57)) * step(.62, .72, H)                 # from the eye to the bill
def mejiro():
    b = Bird('#76862c', '#d3cbbb', quill='#45432e', rim='#8f9c3c', tail='#4b4c2f', leg='#62666c', iris='#6b3f1c', under='#c9c6b0', soft=.09)
    b.on('#b8917a', step(.26, .36, A) * step(.52, .42, A) * step(.12, .3, T) * step(.95, .75, T) * .75).on('#dcc348', step(.55, .40, A) * step(.40, .62, V) * .95).on('#d9c860', step(.5, .3, A) * step(.16, .02, T))
    b.on('#8b9a30', step(.55, .66, A) * step(.6, .7, V)).on('#2a281c', lore() * .9).on('#fbfaf3', step(.105, .125, EYE) * step(.215, .19, EYE) * (1 - step(.70, .74, H) * step(.62, .56, A))); return b
def suzume():
    b = Bird('#8a6643', '#cbbfae', wing='#8c5a34', quill='#4c3d30', rim='#b08a62', tail='#5b4634', leg='#a07c66', under='#b5a898', soft=.12)
    b.on('#a48f76', step(.24, .40, A) * step(.56, .44, A) * step(.9, .6, T) * .8).streaks('#231a14', .95, step(.60, .74, A) * step(.12, .3, T) * step(1.0, .9, T), 30).on('#8d6f52', step(.55, .7, A) * step(.2, .0, T))
    b.on('#e9e2d6', step(.72, .64, A) * step(.52, .60, V)).on('#6f3820', step(.655, .69, A) * step(.57, .63, V)).on('#17110f', step(.150, .115, np.hypot((A - .455) * 1.6, H - .26))).on('#17110f', step(.70, .64, A) * step(.52, .60, A + (H - .6) * .02) * step(.50, .60, H)).on('#17110f', step(.34, .27, A + (1 - H) * .10) * step(.30, .48, H))
    b.over('#2a1f18', step(.55, .7, noise(CU * 16, CV * 5)) * .65).over('#f0e8da', step(.05, .02, np.abs(CV - .56 - .06 * CU)) * step(.05, .2, CU)).over('#e6d6bd', step(.035, .015, np.abs(CV - .86)) * .8); b.marks = [('#b98c5e', .5)]; return b
def tsubame():
    b = Bird('#121b3c', '#efe7db', quill='#17181f', rim='#23263a', tail='#141624', leg='#2c2420', under='#a89a8c', soft=.10)
    b.on('#10152c', step(.50, .56, V) * step(.60, .55, V)).on('#8c321c', step(.40, .34, A) * step(.56, .60, V)).on('#8c321c', step(.62, .70, A) * step(.80, .90, H)).on('#0f1530', step(.38, .44, A) * step(.56, .60, V) * step(.92, .82, H)); b.tip[2] = None; b.tip[3] = None; return b
def sekirei():
    b = Bird('#35393f', '#f2f1ec', wing='#e9e9e4', quill='#2a2c2f', rim='#f0f0ea', tail='#17181b', leg='#221f1e', under='#d8d8d4', soft=.06)
    b.on('#8d939a', step(.30, .36, A) * step(.50, .42, A) * step(.75, .55, T) * .5).on('#f6f5f0', step(.55, .60, V)).on('#15161a', step(.715, .76, A) * step(.52, .60, V) * step(.92, .84, H)).on('#15161a', step(.045, .025, np.abs(A - .575)) * step(.05, .2, H)).on('#15161a', step(.42, .34, A) * step(.40, .47, V) * step(.70, .60, H))
    b.over('#3b3f45', step(.30, .10, CV)); b.quill[3] = rgb('#f3f3ee'); return b
def uguisu():
    b = Bird('#76694a', '#bdb39c', quill='#54452f', rim='#8d7650', tail='#5d4c34', leg='#94745c', bill='#5b4a3c', under='#b0a48c', soft=.09); b.on('#c9bfa6', step(.04, .02, np.abs(A - .665)) * step(-.05, .2, H) * .85).on('#4d402c', step(.03, .015, np.abs(A - .595)) * step(.1, .3, H) * .8); return b
def shijukara():
    b = Bird('#70808a', '#efece2', wing='#69798a', quill='#2f353c', rim='#8fa0ae', tail='#333b45', leg='#4c5258', under='#c6c9c8', soft=.07)
    b.on('#8a9440', step(.56, .66, A) * step(.55, .80, T) * step(.60, .55, V)).on('#101218', step(.13, .09, A + .035 * np.sin(T * 5)) * step(.10, .2, T)).on('#101218', step(.545, .59, V)).on('#f7f5ef', step(.27, .34, A) * step(.60, .545, A) * step(-.16, -.04, H) * step(.70, .58, H + np.abs(A - .44) * .5)).on('#eef0e6', step(.05, .02, np.abs(V - .555)) * step(.72, .78, A))
    b.over('#f3f3ee', step(.06, .03, np.abs(CV - .74)) * .95); b.quill[3] = rgb('#dfe3e4'); return b
def kawasemi():
    b = Bird('#1b7f8f', '#cf6a22', wing='#1a6f74', quill='#1e4e58', rim='#1f7f92', tail='#1c5fa0', leg='#c8432a', bill='#1a1716', under='#c9884e', soft=.08)
    spots = lambda x, y, n: step(.62, .74, noise(x * n, y * n * 1.4)); b.on('#37c3f0', step(.80, .90, A) * step(.62, .55, V)).on('#1d7a80', step(.62, .67, A) * step(.6, .64, V)).on('#8fe0e4', spots(A, V, 34) * step(.66, .72, A) * step(.62, .66, V) * .85)
    b.on('#d06a24', step(.50, .54, A) * step(.655, .62, A) * step(.05, .2, H)).on('#f6efe2', step(.30, .24, A) * step(.58, .64, V)).on('#f6efe2', step(.50, .54, A) * step(.66, .60, A) * step(.0, -.12, H) * step(.52, .56, V)).on('#14262c', lore() * .8).on('#1d7a80', step(.045, .03, np.abs(A - .44)) * step(.3, .5, H)); b.over('#8fdfe6', spots(CU, CV, 26) * .8); b.jaw = rgb('#a63c22'); return b
def kijibato():
    b = Bird('#6e5a4c', '#a88e84', wing='#4a3d34', quill='#51473f', rim='#8a7a6c', tail='#3b3633', leg='#a4433a', bill='#6a6470', iris='#d8641e', under='#7e828a', soft=.09, nx=9, ny=18)
    b.edged('#b5703c', .85, step(.58, .7, A) * step(.05, .3, T)).on('#8d7a74', step(.50, .60, V)).on('#8f8f98', step(.75, .95, A) * step(.80, .95, H)); stripes = step(.0, .3, np.sin((V * 1.0 + A * .25) * 210)); patch = step(.17, .12, np.hypot((A - .60) * 1.3, (V - .55) * 3.2)); b.on('#14161c', patch).on('#aebfd0', patch * stripes); b.marks = [('#b8743e', .95)]; b.tip[2] = b.tip[3] = ('#c9c8c6', (.80, .90)); return b
def karasu():
    b = Bird('#14151b', '#101115', quill='#121319', rim='#1f2230', leg='#0f0e0e', bill='#121212', under='#1b1b20', soft=.32); b.on('#1b1d2a', step(.5, .9, A) * .7); b.marks = [('#2a2e42', .6)]; return b
def tobi():
    b = Bird('#5e432b', '#6a4a30', wing='#634629', quill='#2f221a', rim='#4b3828', tail='#5f452e', leg='#c9a43a', bill='#26221f', iris='#5a3a1c', under='#5a4432', soft=.16, nx=10, ny=20); b.streaks('#caa678', .75, .75, 20).on('#8a6a48', step(.60, .68, V) * .6).on('#2a1c14', step(.20, .12, np.hypot((A - .53) * 1.6, H - .34)) * .85).on('#c8b68e', step(.88, .98, H)); b.over('#a8835a', step(.45, .75, CV) * step(.85, .5, CU) * .8); b.marks = [('#b08c62', .7)]; b.bars = [.35, .55, .6, .6]; return b
def kosagi():
    b = Bird('#f5f3ee', '#efede7', quill='#f3f1ec', rim='#ffffff', leg='#17171a', bill='#141416', iris='#e9c84a', under='#e6e4de', soft=.035); b.on('#d9c86a', step(.84, .95, H)); b.toe = rgb('#d9b92c'); return b
def tancho():
    b = Bird('#f4f2ed', '#eceae4', quill='#f5f3ef', rim='#ffffff', tail='#f1efea', leg='#1c1c1e', bill='#8f8a62', iris='#3a2418', under='#e9e7e1', soft=.045, nx=13, ny=30)
    b.on('#16161a', step(.46, .52, V + (1 - A) * -.02) * step(1.2, .9, step(.40, .52, H) * step(.60, .75, A) * 2)).on('#f3f1ec', step(.70, .78, A + H * .12) * step(.50, .30, H) * step(.555, .60, V)).on('#c2261c', step(.77, .82, A) * step(.44, .52, H) * step(.96, .86, H)).on('#7d1812', step(.77, .82, A) * step(.44, .52, H) * step(.96, .86, H) * step(.55, .7, noise(A * 70, H * 60)) * .7); b.quill[1] = rgb('#17171b'); b.rim[1] = rgb('#24242a'); b.thigh = rgb('#e6e3dc'); return b
def magan():
    b = Bird('#6d5c4c', '#a3937f', quill='#40382f', rim='#a6957f', tail='#4b4138', leg='#d9782e', bill='#dd8a62', under='#6f6862', soft=.10, nx=11, ny=22); b.edged('#a8967e', .6, step(.4, .6, A) * step(1, .9, T)).on('#2c231d', step(.45, .3, A) * step(.15, .3, T) * step(.85, .65, T) * step(.55, .66, noise(A * 6 + 3, V * 60))).on('#eeeae2', step(.5, .3, A) * step(.16, .05, T)).on('#5e4c3e', step(.5, .56, V)).on('#f2eee6', step(.80, .90, H)); b.marks = [('#a8967e', .8)]; b.tip[2] = b.tip[3] = ('#eeeae2', (.84, .92)); return b
def fukurou():
    b = Bird('#8f8475', '#d8cfc0', wing='#857868', quill='#6d6153', rim='#b5a994', tail='#7a6d5e', leg='#c9bda8', bill='#c2a95e', iris='#0c0806', under='#b8ac9a', soft=.12, nx=9, ny=20); b.streaks('#4a3d31', .9, step(.56, .48, V), 16); d = np.hypot((A - .66) * 1.5, (H - .76) * .9); b.on('#cfc5b4', step(.46, .40, d)).on('#8a7c6a', step(.46, .40, d) * step(.2, .9, np.sin(d * 95)) * .5).on('#4b3f33', step(.05, .02, np.abs(d - .45)) * .8).on('#e6dece', step(.10, .02, np.abs(A - 1.0)) * step(.5, .7, H)); b.over('#e8dfce', step(.62, .72, noise(CU * 12, CV * 12)) * .7).over('#4b3f33', step(.60, .72, noise(CU * 18 + 9, CV * 7)) * .6); b.bars = [.75, .75, .75, .75]; return b
def jobitaki():
    b = Bird('#35312f', '#c4642a', wing='#26221f', quill='#2c2622', rim='#4a4038', tail='#b45a26', leg='#1e1a18', under='#b88a5e', soft=.09); b.on('#c25f26', step(.35, .5, A) * step(.2, .06, T)).on('#17140f', step(.44, .52, V)).on('#b9b8b3', step(.665, .72, A) * step(.53, .60, V) * step(.98, .86, H)); b.quill[2] = rgb('#332a24'); b.over('#f4f1ea', step(.13, .09, np.hypot((CU - .30) * .7, CV - .90)) * 1.); return b


sheet = np.zeros((4 * S, 4 * S, 3))
for i, name in enumerate(NAMES):
    c = globals()[name]().paint(); sheet[i // 4 * S:(i // 4 + 1) * S, i % 4 * S:(i % 4 + 1) * S] = c.reshape(S, UP, S, UP, 3).mean((1, 3))
out = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / 'src/assets/real/birds.webp')
Image.fromarray((sheet[::-1] * 255 + .5).astype(np.uint8)).save(out, quality=88, method=6); print(out, out.stat().st_size // 1024, 'KB')
