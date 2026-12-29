// What hands do at the temple and in the rest shelter: ringing, washing, offering, the circling lamps of the evening, clapping and
// the songs. The same tools as every other pose (poses.js); the beat comes from bells.js, so hands, drum and cymbals agree.
import { SIZE, HIP, HEAD, HAND, TOOL, FOOT, ANKLE, lerp, sm, clamp } from './skeleton.js';
import { POSES, LOADS, PALMS, put as hand, lean, look, span, beat, shaft, base, squat, kneel, balance } from './poses.js';
import { BEAT, BAR, DRUM, CYMBAL } from './bells.js';
import { BEAM, beamAt } from './hourbell.js';
import { ropeGrip, loft, lampStops, diyas } from '../bellhill.js';

const { sin, cos, abs, max, min, floor, PI } = Math, UP = { twist: -1.2, flex: .1, out: .5, curl: .3, thumb: .2 }, tempo = (a, s) => beat(a.t + a.luck * s * 3, s), late = (a, step) => ((a.clock + .02) % step) / step;
/** Palms together before the breast. */
const palms = (P, y, z, gap = 0, k = 1) => { for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * (PALMS.x + gap), y, z, PALMS, k); };

const shrine = POSES.pray, GRIPS = {}, WAS = new Float32Array(SIZE);
/** Seconds: how long a bath goes round, when each of the three dips begins, and when the hands are filled. */
export const DIP = { long: 22, at: [3.4, 6.8, 10.2], pours: 14 };
Object.assign(POSES, {
  /** Before Shiva nobody claps: palms together, eyes shut, the forehead goes down to the thumbs. */
  pray(P, a) { if (a.p.at !== 'mandir') return shrine(P, a); base(P, a); const c = tempo(a, 11) * 11, bow = span(c, 6.2, 7.4, 9, 10.4); lean(P, .05 + bow * .34, .04 + bow * .12, 0, 0, 0, .3); P[HIP + 2] -= bow * .05; look(P, .20 + bow * .22, 0); const h = P[HIP + 1] - 1.03; palms(P, 1.36 + h - bow * .06, .25 + bow * .11); a.closed = max(a.closed, .85); balance(P, .8); },
  ring(P, a) { base(P, a); const g = a.grip, k = a.tug ?? 0, rope = { twist: 0, flex: 0, out: .7, curl: .92, thumb: .85, grip: 1, axis: [0, 1, 0] }; lean(P, .02 + .09 * k, .03 * k, 0, 0, 0, .3); look(P, -.20 - .08 * k, 0); const x = g ? clamp(g.x, -.25, .25) : -.05, y = g ? clamp(g.y + .10 - .06 * k, .9, 1.8) : 1.46 - .12 * k, z = g ? clamp(g.z - .01, .22, .56) : .44; hand(P, 0, x, y, z, rope); hand(P, 1, x + .012, y - .15, z + .01, rope); balance(P, .7); },
  offer(P, a) { base(P, a); const c = tempo(a, 4.2), g = sm(c * 4) * sm((.8 - c) * 6); lean(P, .10 + .10 * g, .05 + .06 * g, 0, 0, 0, .2); look(P, .30, -.06); hand(P, 0, lerp(-.02, -.10, g), lerp(1.08, 1.0, g), lerp(.33, .53, g), { twist: .5, flex: .15, out: .6, curl: .62, thumb: .7 }); hand(P, 1, .10, 1.00, .31, UP); a.hold(0, 'leaflamp', { hang: -.03, scale: .62 }); balance(P, .8); },
  pour(P, a) { base(P, a); const c = tempo(a, 6.4), g = sm(c * 4) * sm((.82 - c) * 6); lean(P, .10 + .10 * g, .06 + .05 * g, 0, 0, 0, .2); look(P, .36 - .06 * g, 0); hand(P, 0, -.05, lerp(1.10, 1.28, g), lerp(.32, .52, g), { twist: .2, flex: .1, out: .7, curl: .62, thumb: .6 }); hand(P, 1, .05, lerp(1.03, 1.15, g), lerp(.30, .45, g), UP); a.hold(0, 'lota', { hang: .03, pour: 1.1 * g }); balance(P, .8); },
  /** The thumb dips into the red paste on the plate and goes out to a forehead. */
  bless(P, a) { base(P, a); const c = tempo(a, 5.2), dip = sm(c * 7) * sm((.30 - c) * 9), g = sm((c - .30) * 6) * sm((.84 - c) * 6), k = max(dip, g); lean(P, .03 + .08 * g, .02 + .05 * g, 0, .10 * g, 0, .3); look(P, .12 + .26 * dip, .08 * dip); hand(P, 1, .11, 1.05, .32, UP); a.lay('thali', .10, 1.085, .38, 0, { scale: .9 }); hand(P, 0, lerp(-.24, lerp(.03, -.04, g), k), lerp(.98, lerp(1.13, 1.55, g), k), lerp(.12, lerp(.35, .56, g), k), { bend: -.2 * g, twist: lerp(1.0, .8, k), flex: .2 * dip, out: .6, curl: .55, thumb: .15 }); balance(P, .8); },
  /** Five flames drawn in a slow circle, the hand bell going all the while. */
  aarti(P, a) { base(P, a); const w = a.clock * 2.1, s = sin(a.clock * 21); lean(P, .05, .03, 0, -sin(w) * .10, 0, .2); look(P, .04, -sin(w) * .08); shaft(P, -.03 - sin(w) * .17, 1.27 - cos(w) * .15, .47, .02, 1, .10, 0, null); hand(P, 1, .25, 1.36 + s * .010, .27, { twist: .1, flex: 0, out: .6, curl: .8, thumb: .7 }); a.use('aarti'); a.hold(1, 'handbell', { hang: .055, pour: s * .42 }); },
  scoop(P, a) { squat(P, a); const c = tempo(a, 4.6), g = sm(c * 3.4) * sm((.86 - c) * 5); lean(P, .16 + .26 * g, .08 + .14 * g, 0, 0, 0, .1); look(P, .18 - .1 * g, 0); const y = lerp(.52, .20, g), z = lerp(.40, .58, g); for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .085, y, z, { ...UP, out: .6 }); if (a.p.plan?.label === 'waking the temple') a.lay('gagri', 0, y + .12, z + .10, 0); else a.lay('leaflamp', 0, y + .035, z + .05, 0); },
  /** At the spout: hands into the water, then to the face. */
  wash(P, a) { base(P, a); const c = tempo(a, 3.6), g = sm((c - .52) * 8) * sm((.94 - c) * 9), rub = sin(a.t * 9) * .02 * (1 - g); lean(P, lerp(.44, .16, g), lerp(.22, .12, g), 0, 0, 0, .1); P[HIP + 1] -= .04; look(P, lerp(.14, .26, g), 0); for (const i of [0, 1]) { const q = i ? 1 : -1; hand(P, i, q * .045 + rub, lerp(.86, 1.50, g), lerp(.56, .30, g), { bend: lerp(0, -.3, g), twist: lerp(-1.0, -.4, g), flex: .2, out: .7, curl: .35, thumb: .2 }); } a.closed = max(a.closed, g); balance(P, 1); },
  /** Dubki. Palms joined, a breath, and right under, three times over; the water wiped from the eyes; then both hands lift the river up to the light and let it run back. */
  dubki(P, a) {
    base(P, a); const c = a.since % DIP.long, wl = a.wl ?? 1.1, u = DIP.at.reduce((k, s) => max(k, span(c, s, s + .62, s + 1.35, s + 2.0)), 0), wipe = DIP.at.reduce((k, s) => max(k, span(c, s + 1.75, s + 2.05, s + 2.45, s + 2.85)), 0), t = c - DIP.pours, take = span(t, 0, .9, 1.3, 2.2), up = span(t, 1.3, 2.7, 5.2, 6.2), join = 1 - max(sm((t + .5) / .5) * (1 - sm((t - 6.0) / .8)), wipe);
    lean(P, .05 + .04 * join - .10 * up + .20 * take, .04 + .10 * take - .05 * up, 0, 0, 0, .2); look(P, .16 * join - .30 * up + .22 * take + .10 * wipe, 0); const h = P[HIP + 1] - 1.03;
    palms(P, 1.36 + h, .25, 0, join); for (const i of [0, 1]) { const q = i ? 1 : -1, rub = sin(a.t * 10) * .012; hand(P, i, q * .040 + rub, 1.735 + h, .16, { bend: -.3, twist: -.4, flex: .2, out: .7, curl: .30, thumb: .2 }, wipe); hand(P, i, q * .062, lerp(max(.80, wl - .06), 1.80, up) + h, lerp(.42, .36, up), { ...UP, out: .6 }, max(take, up)); }
    // Under: the knees give, the back rounds, the forehead goes down to the joined hands.
    if (u > .001) { WAS.set(P); squat(P, a); P[HIP + 1] -= .03; lean(P, .34, .20, 0, 0, 0, .2); look(P, .42, 0); palms(P, .74, .34); for (let i = 0; i < WAS.length; i++) P[i] = lerp(WAS[i], P[i], u); }
    a.closed = max(a.closed, clamp(u * 2), wipe, join * sm(c / .8) * .85); a.lets = up * sm((t - 2.3) / .5); a.letsAt = lerp(wl, 1.72, up); a.puffed = u; balance(P, .8 * (1 - u));
  },
  /** Children: both arms through the water, and as much of it as possible at whoever stands there. */
  splash(P, a) {
    base(P, a); const n = floor(a.t / 2.3 + a.luck * 5), c = (a.t / 2.3 + a.luck * 5) % 1, wl = a.wl ?? 1.0, g = span(c, .04, .30, .34, .46), f = span(c, .36, .52, .60, .86), side = n % 2 ? 1 : -1, hop = span(c, .36, .48, .50, .66) * (n % 3 === 0 ? 1 : .3); lean(P, .12 + .30 * g - .08 * f, .06 + .10 * g, 0, side * (.38 * g - .30 * f), 0, .3); P[HIP + 1] -= .13 * g - .035 * hop; look(P, .10 * g - .10 * f, side * .1);
    for (const i of [0, 1]) { const q = i ? 1 : -1; hand(P, i, q * .24 + side * .16 * (g - f), lerp(wl + .16, lerp(wl - .10, wl + .52, f), max(g, f)), lerp(.30, lerp(.16, .56, f), max(g, f)), { twist: lerp(.3, -.9, f), flex: .25, out: .8, curl: .22, thumb: .15 }); }
    if (c > .40 && a.flung !== n && c < .6) { a.flung = n; a.fling = true; } a.smile = max(a.smile, .75); a.jaw = max(a.jaw ?? 0, f * .5); a.closed = max(a.closed, f * .5); balance(P, .8);
  },
  clapping(P, a) { base(P, a); const b = late(a, BEAT * 2), k = 1 - max(0, 1 - min(b, 1 - b) * 4.2) ** 1.4, w = a.clock / BAR * PI * 2; P[HIP] += sin(w) * .02; lean(P, .02, .02, 0, sin(w) * .06, sin(w) * .03, .2); P[HEAD] += .03 + .05 * (1 - k); P[HEAD + 1] += sin(w * .5 + a.luck * 6) * .10; palms(P, 1.30, .29 - .03 * k, .11 * k); a.smile = max(a.smile, .3); },
  singing(P, a) { kneel(P, a); const b = late(a, BEAT * 4), k = 1 - max(0, 1 - min(b, 1 - b) * 5) ** 1.4, w = a.clock / BAR * PI * 2; lean(P, .02, .02, 0, sin(w * .5 + a.luck * 6) * .10, sin(w) * .05, .2); look(P, -.06 + .05 * (1 - k), sin(w * .25 + a.luck * 5) * .22, sin(w) * .04); palms(P, .74, .02 + .02 * (1 - k), .10 * k); },
  /** The drum lies across the lap: the left hand on the deep skin, the right on the bright one. */
  madal(P, a) { kneel(P, a); const at = (a.clock / BEAT) % 8, up = [0, 0]; for (const [n, side, loud] of DRUM) { const d = at - n < -4 ? at - n + 8 : at - n, i = side === 'left' ? 1 : 0; if (d < 0) up[i] = max(up[i], sm((d + .75) / .5) * (1 - sm((d + .22) / .22)) * loud); } const w = a.clock / BAR * PI * 2; lean(P, .10, .10, 0, sin(w) * .08, sin(w) * .04, .1); look(P, .12, sin(w * .5) * .20); a.lay('madal', 0, .50, .06, 0); for (const i of [0, 1]) { const q = i ? 1 : -1; hand(P, i, q * (.31 + .12 * up[i]), .53 + .05 * up[i], .10, { bend: 0, twist: 0, flex: -.75 - .2 * up[i], out: 1.1, pz: .3, curl: .10, thumb: .10, grip: 1, axis: [0, 1, -.35] }); } a.smile = max(a.smile, .3); },
  jhyali(P, a) { kneel(P, a); const at = (a.clock / BEAT) % 8; let k = 1; for (const [n, loud] of CYMBAL) { const d = abs(at - n) > 4 ? 8 - abs(at - n) : abs(at - n); k = min(k, 1 - max(0, 1 - d * 1.9) * (.6 + .4 * loud)); } const w = a.clock / BAR * PI * 2; lean(P, .03, .04, 0, 0, sin(w) * .05, .2); look(P, .02, sin(w * .5 + 1) * .22); for (const i of [0, 1]) { const q = i ? 1 : -1; hand(P, i, q * (.045 + .11 * k), .74 + q * -.03 * k, .06, { twist: .2, flex: 0, out: .9, curl: .8, thumb: .6, grip: 1, axis: [-q, 0, 0] }); a.hold(i, 'cymbal', { up: .022 }); } },
  read(P, a) { kneel(P, a); lean(P, .06, .10, 0); look(P, .36, sin(a.t * .5 + a.luck) * .10); for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .13, .575, .01, { twist: -1.35, flex: .05, out: .4, curl: .06, thumb: .1 }); a.lay('book', 0, .655, .11, 0, { tilt: .35, scale: 1.05 }); },
  /** At the rope of the hour bell: both hands on it, the whole back draws the log away from the bronze, and lets it go. */
  toll(P, a) {
    base(P, a); const s = a.swing, out = s ? beamAt(s.next, s.since) : BEAM.rest, k = clamp((out - BEAM.rest) / BEAM.back, -.12, 1), pull = max(0, k), g = ropeGrip(out, GRIPS), rope = { twist: 0, flex: 0, out: .8, curl: .92, thumb: .85, grip: 1, axis: [0, 1, 0] };
    lean(P, .09 - .24 * pull, .05 - .08 * pull, 0, -.16 - .20 * pull, 0, .2); P[HIP + 2] += .05 - .13 * pull; look(P, -.16 + .06 * pull, .10 + .22 * pull); const x = -(loft.rope[1] - g.front) * a.k, y = g.up * a.k, z = (loft.rope[0] - g.side) * a.k; hand(P, 0, x, y - .09, z - .01, rope); hand(P, 1, x + .015, y + .09, z + .01, rope); balance(P, .5); a.voice = false;
  },
  /** Down on the heels with a burning taper: it goes to one wick, waits until the oil has caught, and then to its neighbour. */
  kindle(P, a) {
    squat(P, a); const step = a.p.plan?.steps[a.p.plan.i], stop = lampStops[step?.stop] ?? lampStops[0], n = min(step?.lit ?? 0, stop.lamps.length - 1), l = diyas[stop.lamps[n]], c = cos(a.yaw), s = sin(a.yaw), dx = l.x - a.x, dz = l.z - a.z, x = (dx * c - dz * s) * a.k, y = (l.y + .06 - a.y) * a.k, z = (dx * s + dz * c) * a.k, near = a.p.doing ? sm(a.since * 1.1) : 0, i = x > 0 ? 1 : 0, q = i ? 1 : -1; a.part = `lamp${n}`; a.taper = true;
    const way = clamp(x, -.7, .7); lean(P, .10 * near, .10 * near, 0, (way * .6 + .10) * near, 0, .3); look(P, .42, way * .5);
    // The hand on that side stays where the arm can hold it; the taper reaches the rest of the way, and the other hand rests on a knee.
    const tx = lerp(q * .12, x, near), ty = lerp(1.0, y, near), tz = lerp(.62, z, near), ax = q * .16 - .75 * tx, ay = .62 - ty, az = .36 - tz, d = Math.hypot(ax, ay, az) || 1, u = [-ax / d, -ay / d, -az / d];
    shaft(P, tx - u[0] * TAPER, ty - u[1] * TAPER, tz - u[2] * TAPER, ...u, i ? null : 0, i ? 0 : null); hand(P, 1 - i, -q * .17, .46, .20, { twist: 1.1, flex: .1, out: .6, curl: .3 }); a.use('taper');
  },
  /** Hand over hand on the ladder. */
  rung(P, a) { base(P, a); const w = a.rung * 21; lean(P, .10, .06, 0, 0, sin(w) * .05, .2); look(P, a.p.climb > 0 ? -.25 : .30, 0); for (const i of [0, 1]) { const q = i ? 1 : -1, u = sin(w + (i ? PI : 0)); hand(P, i, q * .21, 1.34 + u * .17, .40, { twist: 0, flex: 0, out: .7, curl: .9, thumb: .8, grip: 1, axis: [0, 1, 0] }); const f = FOOT[i]; P[f] = q * .11; P[f + 1] = ANKLE + max(0, -u) * .30; P[f + 2] = .10; } },
  /** Leaves off the bars: a long pull, like the hoe's. */
  rake(P, a) { POSES.hoe(P, a); },
});
Object.assign(LOADS, {
  /** On the way from lamp to lamp the taper is carried upright, a hand before its flame. */
  taper(P, a) { shaft(P, -.19, 1.00, .32, .12, 1, .34, 0, null); hand(P, 1, -.02, 1.37, .52, { bend: 0, twist: -.2, flex: .1, out: .6, curl: .25, thumb: .2 }, .85); a.use('taper'); a.taper = true; },
  thali(P, a) { for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .125, 1.10, .32, { ...UP, out: .4 }); lean(P, -.02, 0, .03, 0, 0, 0); a.lay('thali', 0, 1.125, .36, 0); },
  gagri(P, a) { hand(P, 0, -.33, 1.12, .15, { bend: 0, twist: .4, flex: .3, out: .9, curl: .35, thumb: .3 }); lean(P, 0, 0, 0, 0, .10, .2); P[HIP] += .02; a.lay('gagri', -.30, 1.02, .09, 0); },
});
/** How far the wick of the taper is from the fist. */
const TAPER = .47;
/** Flames that are carried: where they burn in the world, once the hands are where they are. */
export function carried(a, S, make) {
  const name = a.base, list = a.fire ??= [], n = a.taper ? 1 : name === 'aarti' ? 5 : name === 'offer' || name === 'scoop' && a.p.plan?.label !== 'waking the temple' ? 1 : 0; if (!n) return false; while (list.length < n) list.push(make()); list.length = n; const p = S.palm[0], P = a.P;
  if (a.taper) list[0].set(P[TOOL] + P[TOOL + 3] * TAPER, P[TOOL + 1] + P[TOOL + 4] * TAPER, P[TOOL + 2] + P[TOOL + 5] * TAPER); else if (n === 5) list.forEach((f, i) => f.set(p.x + P[TOOL + 3] * .142 + sin(i * 1.2566) * .06, p.y + P[TOOL + 4] * .142, p.z + P[TOOL + 5] * .142 + cos(i * 1.2566) * .06)); else if (name === 'offer') list[0].set(p.x, p.y + .065, p.z); else list[0].set((p.x + S.palm[1].x) / 2, P[HAND[0] + 1] + .085, P[HAND[0] + 2] + .05);
  for (const f of list) f.applyMatrix4(a.root); return true;
}
