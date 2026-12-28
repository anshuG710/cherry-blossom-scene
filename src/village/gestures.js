// What hands do while people talk. Every line carries the name of a gesture; it is laid over whatever the body is doing, as long as
// the hands are free: heights count from the hips, so the same movement works standing up, on a bench and on a mat. Plain talk is
// left to the captured speakers (poses.js); here are the gestures that mean something.
import { Vector3 } from 'three';
import { HIP, TRUNK, HEAD, CHEST, SHRUG } from './skeleton.js';
import { clamp, smooth } from './random.js';
import { PALMS, gesture as captured, onHead, put as hand } from './poses.js';

const { sin, abs, max, PI } = Math, to = new Vector3(), UP = { twist: -1.15, flex: .1, out: .5, curl: .18, thumb: .1 }, DOWN = { twist: 1.25, flex: .15, out: .55, curl: .2 };
const put = (P, s, g, x, y, z, how) => hand(P, s < 0 ? 0 : 1, s * x, P[HIP + 1] + y, P[HIP + 2] * .8 + z, how, g), lean = (P, g, x = 0, y = 0, z = 0) => { P[TRUNK] += x * .6 * g; P[CHEST] += x * .4 * g; P[TRUNK + 1] += y * g; P[TRUNK + 2] += z * g; }, nod = (P, g, x = 0, y = 0, z = 0) => { P[HEAD] += x * g; P[HEAD + 1] += y * g; P[HEAD + 2] += z * g; };
/** A hand at the face: `x y z` on the head at rest. */
const face = (P, a, s, g, x, y, z, how) => { onHead(P, a, s * x, y, z, to); hand(P, s < 0 ? 0 : 1, to.x, to.y, to.z, how, g); };
/** `P` the pose, `g` how far the gesture has come in (0..1), `t` seconds into the line, `b` the beat of the words, `s` the hand they prefer, `a` the body. */
export const GESTURES = {
  beat(P, g, t, b, s, a) { captured(P, a, g * .6, !!a.seat); },
  tell(P, g, t, b, s, a) { captured(P, a, g * .95, !!a.seat); },
  size(P, g, t, b) { const w = .09 + .19 * smooth(.2, .9, t); for (const s of [-1, 1]) put(P, s, g, w, .21 + b * .02, .37, { twist: 0, flex: 0, out: .6, curl: .12, thumb: .1 }); lean(P, g, .03); nod(P, g, .10); },
  wide(P, g, t, b) { const w = smooth(0, .6, t); for (const s of [-1, 1]) put(P, s, g, .20 + .26 * w, .22 + .22 * w + b * .03, .28, { ...UP, twist: -.6, out: .7 }); lean(P, g, -.05); },
  point(P, g, t, b, s) { put(P, s, g, .24, .38 + b * .02, .50, { twist: .9, flex: 0, out: .5, curl: .22, thumb: .5 }); lean(P, g, .02, s * .14); },
  count(P, g, t, b, s) { put(P, -s, g, .07, .20, .31, UP); put(P, s, g, .05, .27 + .05 * abs(sin(t * 3.4)), .34, { twist: .9, flex: .4, out: .8, curl: .5, thumb: .4 }); nod(P, g, .14); },
  shrug(P, g, t) { const u = smooth(0, .3, t) * (1 - .6 * smooth(.9, 1.6, t)); for (const s of [-1, 1]) { put(P, s, g, .29 + .03 * u, .08 + .10 * u, .25, UP); P[SHRUG[s < 0 ? 0 : 1]] += .05 * u * g; } lean(P, g, -.03 * u); nod(P, g * u, .02, 0, .16); },
  heart(P, g, t, b, s) { put(P, s, g, .03, .275 + b * .01, .17, { twist: .5, flex: .35, out: .8, curl: .14, thumb: .1 }); lean(P, g, .04); nod(P, g, .08); },
  give(P, g, t, b, s) { put(P, s, g, .15, .16 + b * .02, .45, UP); put(P, -s, g * .6, .15, .12, .28, UP); lean(P, g, .10); },
  palm(P, g, t, b, s) { put(P, s, g, .24, .17 + b * .03, .38, UP); lean(P, g, .04); },
  think(P, g, t, b, s, a) { face(P, a, s, g, .045, 1.655, .150, { twist: .5, flex: .1, out: .35, py: -.4, pz: .6, curl: .55, thumb: .25 }); put(P, -s, g, -.03, .16, .25, { ...DOWN, twist: .9, out: .7 }); nod(P, g, .03, s * .08); },
  cover(P, g, t, b, s, a) { face(P, a, s, g, .05, 1.675, .165, { twist: .9, flex: .45, out: .7, py: -.4, pz: .7, curl: .2, thumb: .2 }); lean(P, g, .05); },
  up(P, g, t, b, s) { put(P, s, g, .21, .41 + b * .04, .27, { twist: .3, flex: 0, out: .6, curl: .55, thumb: .6 }); },
  low(P, g) { for (const s of [-1, 1]) put(P, s, g, .035, .03, .225, { twist: 1.1, flex: .3, out: .6, curl: .4 }); lean(P, g, .07); },
  no(P, g, t, b, s) { put(P, s, g, .15 + .10 * sin(t * 6.5), .24, .36, { twist: 1.0, flex: 0, out: .6, curl: .1, thumb: .1 }); },
  chop(P, g, t, b, s) { put(P, s, g, .17, .27 - b * .14, .36 + b * .05, { twist: 0, flex: 0, out: .6, curl: .1, thumb: .1 }); lean(P, g, .07); },
  laugh(P, g, t, b, s) { put(P, s, g, .05, .13, .19, { twist: .8, flex: .4, out: .8, curl: .2 }); lean(P, g, -.04); },
  ask(P, g, t, b, s) { put(P, s, g, .23, .14 + b * .03, .31, UP); },
  wave(P, g, t, b, s) { const w = sin(t * 8.5); put(P, s, g, .37 + .06 * w, .56, .17, { twist: 1.3, flex: -.4, bend: .12 * w, out: .3, py: -.8, curl: .08, thumb: .1 }); },
  namaste(P, g) { for (const s of [-1, 1]) put(P, s, g, PALMS.x, .30, .25, PALMS); nod(P, g, .26); lean(P, g, .10); },
  bow(P, g, t) { const u = smooth(0, .45, t) * (1 - smooth(1, 1.7, t)); for (const s of [-1, 1]) put(P, s, g * u, .13, -.14, .19, { twist: 1.2, flex: 0, out: .4, curl: .12, thumb: .1 }); lean(P, g * u, .44); nod(P, g * u, .12); P[HIP + 2] -= .05 * g * u; },
  nod(P, g, t) { nod(P, g, .15 * max(0, sin(clamp(t / .9) * PI * 2 - .4))); },
};
/** Lay the gesture of a line over a pose. `free` says whether the hands have nothing else to do; on the way only a wave or a nod. */
export function sign(P, a, dt, free, moving) {
  const F = a.mien, say = a.p.say, on = F.sound, name = on ? say.hands : null, side = a.luck > .3 ? -1 : 1, may = name && free && GESTURES[name] && !(moving && !['wave', 'nod', 'namaste'].includes(name)) && !(a.seat && name === 'bow'); if (may && F.hands !== name && F.g < .12) { F.hands = name; F.from = F.sec; }
  // A hand comes up quickly, stays while the words last, and goes back in its own time.
  const left = on ? (say.until - a.now) * 2 : 0, want = may && F.hands === name && (left > .35 || name === 'bow') ? 1 : 0; F.g += (want - F.g) * (1 - Math.exp(-dt * (want ? 7 : 4.6))); if (!on && F.g < .015) { F.g = 0; F.hands = null; } if (F.hands && F.g > .01) GESTURES[F.hands](P, F.g, max(0, on ? F.sec - (F.from ?? 0) : F.last ?? 1), F.beat, side, a); if (on) F.last = F.sec - (F.from ?? 0); a.hands = F.hands ? F.g : 0;
}
