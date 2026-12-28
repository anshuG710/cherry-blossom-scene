// What hands do while people talk. Every line carries the name of a gesture; it is laid over whatever the body is doing, as
// long as the hands are free: heights count from the hip, so the same movement works standing up, on a bench and on a mat.
import { HIP, TRUNK, HEAD, HAND } from './rig.js';
import { clamp, smooth } from './random.js';

const { sin, cos, abs, max } = Math, put = (P, s, g, x, y, z, bend = 0, out = .6, twist = 0, turn = 0) => { const at = HAND[s < 0 ? 0 : 1], v = [s * x, P[HIP + 1] + y, z, bend, s * twist, s * turn, out]; for (let i = 0; i < 7; i++) P[at + i] += (v[i] - P[at + i]) * g; }, lean = (P, g, x = 0, y = 0, z = 0) => { P[TRUNK] += x * g; P[TRUNK + 1] += y * g; P[TRUNK + 2] += z * g; }, nod = (P, g, x = 0, y = 0, z = 0) => { P[HEAD] += x * g; P[HEAD + 1] += y * g; P[HEAD + 2] += z * g; };
/** `P` the pose, `g` how far the gesture has come in (0..1), `t` seconds into the line, `b` the beat of the words, `s` the hand they prefer. */
export const GESTURES = {
  beat(P, g, t, b, s) { put(P, s, g, .19, .19 + .015 * sin(t * 2.3) - b * .05, .30 + b * .05, -.45, .6, .3); },
  tell(P, g, t, b, s) { const c = sin(t * 1.5), d = sin(t * 1.5 + 2); put(P, s, g, .20 + .05 * c, .22 + .06 * d - b * .04, .33 + .05 * c, -.4, .7, .35); put(P, -s, g * .85, .21 - .05 * c, .19 - .06 * d - b * .03, .30 - .05 * c, -.4, .7, .35); lean(P, g, .06, c * .08); },
  size(P, g, t, b) { const w = .09 + .19 * smooth(.2, .9, t); for (const s of [-1, 1]) put(P, s, g, w, .21 + b * .02, .37, -.2, .9, 0, -.2); lean(P, g, .03); nod(P, g, .10); },
  wide(P, g, t, b) { const w = smooth(0, .6, t); for (const s of [-1, 1]) put(P, s, g, .20 + .26 * w, .22 + .22 * w + b * .03, .28, -.2, .9, .5); lean(P, g, -.05); },
  point(P, g, t, b, s) { put(P, s, g, .24, .38 + b * .02, .50, .1, .5); put(P, -s, g * .3, .20, .10, .20, -.3, .5); lean(P, g, .02, s * .14); },
  count(P, g, t, b, s) { put(P, -s, g, .07, .21, .30, -1.1, .7, .3); put(P, s, g, .05, .26 + .05 * abs(sin(t * 3.4)), .33, -.5, .8); nod(P, g, .14); },
  shrug(P, g, t) { const u = smooth(0, .3, t) * (1 - .6 * smooth(.9, 1.6, t)); for (const s of [-1, 1]) put(P, s, g, .31 + .03 * u, .06 + .10 * u, .25, -.2, .35, .9, .5); lean(P, g, -.03 * u); nod(P, g * u, .02, 0, .16); },
  heart(P, g, t, b, s) { put(P, s, g, .015, .275 + b * .01, .165, -.8, .8, .4); lean(P, g, .04); nod(P, g, .08); },
  give(P, g, t, b, s) { put(P, s, g, .15, .16 + b * .02, .45, -.25, .5, 0, .9); put(P, -s, g * .5, .15, .12, .28, -.4, .6, 0, .8); lean(P, g, .10); },
  palm(P, g, t, b, s) { put(P, s, g, .24, .17 + b * .03, .38, -.2, .5, .2, 1.0); lean(P, g, .04); },
  think(P, g, t, b, s) { put(P, s, g, .035, .485, .205, -.9, .7, .3); put(P, -s, g, -.03, .185, .235, -1.0, .8, 0); nod(P, g, .03, s * .08); },
  cover(P, g, t, b, s) { put(P, s, g, .045, .56, .215, -1.0, .9, .5); lean(P, g, .05); },
  up(P, g, t, b, s) { put(P, s, g, .21, .41 + b * .04, .27, -.1, .7); },
  low(P, g) { for (const s of [-1, 1]) put(P, s, g, .035, .02, .215, -.5, .45); lean(P, g, .07); },
  no(P, g, t, b, s) { put(P, s, g, .15 + .10 * sin(t * 6.5), .24, .36, -.8, .7, 0, .2); },
  chop(P, g, t, b, s) { put(P, s, g, .17, .27 - b * .14, .36 + b * .05, -.2, .7); lean(P, g, .07); },
  laugh(P, g, t, b, s) { put(P, s, g, .05, .12, .185, -.7, .8, .3); lean(P, g, -.04); },
  ask(P, g, t, b, s) { put(P, s, g, .23, .14 + b * .03, .31, -.2, .4, .2, .9); },
  wave(P, g, t, b, s) { put(P, s, g, .30, .64, .13, 0, 1, 0, sin(t * 9) * .4); },
  namaste(P, g) { for (const s of [-1, 1]) put(P, s, g, .022, .27, .235, -2.1, 1.1); nod(P, g, .26); lean(P, g, .10); },
  bow(P, g, t) { const u = smooth(0, .45, t) * (1 - smooth(1, 1.7, t)); for (const s of [-1, 1]) put(P, s, g * u, .17, -.13, .20, 0, .4); lean(P, g * u, .40); nod(P, g * u, .16); },
  nod(P, g, t) { nod(P, g, .15 * max(0, sin(clamp(t / .9) * Math.PI * 2 - .4))); },
};
// How somebody stands when they are only listening.
const STANCE = { folded(P, g) { for (const s of [-1, 1]) put(P, s, g, .035, .01, .20, -.5, .45); }, hip(P, g, s) { put(P, s, g, .215, .06, .02, .3, 1.35, .6); }, crossed(P, g) { put(P, -1, g, -.10, .215, .215, -1.1, .7, 1.1); put(P, 1, g, -.09, .175, .245, -1.1, .7, 1.1); }, back(P, g) { for (const s of [-1, 1]) put(P, s, g, .05, .0, -.17, .2, .9); } };
const stance = (a, chat) => { const u = (a.luck * 7.3 + chat * .377) % 1, old = a.age > 62; return old && u < .5 ? 'back' : u < .34 ? 'folded' : u < .52 && a.age > 15 ? 'crossed' : u < .68 ? 'hip' : null; };
/** Lay the talk over a pose. `free` says whether the hands have nothing else to do; without it only the head joins in. */
export function gesture(P, a, dt, free, seated, moving) {
  const F = a.face, say = a.p.say, on = F.sound, name = on ? say.hands : null, side = a.luck > .5 ? 1 : -1, may = name && free && GESTURES[name] && !(moving && !['wave', 'nod', 'namaste'].includes(name)) && !(seated && ['bow'].includes(name)); if (may && F.hands !== name && F.g < .12) { F.hands = name; F.from = F.sec; }
  // A hand comes up quickly, stays while the words last, and goes back in its own time.
  const left = on ? (say.until - a.now) * 2 : 0, want = may && F.hands === name && (left > .35 || name === 'bow') ? 1 : 0; F.g += (want - F.g) * (1 - Math.exp(-dt * (want ? 7 : 4.6))); if (!on && F.g < .015) { F.g = 0; F.hands = null; } if (F.hands && F.g > .01) GESTURES[F.hands](P, F.g, max(0, on ? F.sec - (F.from ?? 0) : F.last ?? 1), F.beat, side); if (on) F.last = F.sec - (F.from ?? 0);
  if (!seated && !moving && free) { const rest = a.p.talk && !F.hands ? stance(a, a.p.chat || 1) : null; if (rest !== F.stance && F.idle < .03) F.stance = rest; F.idle += ((rest && rest === F.stance ? 1 : 0) - F.idle) * (1 - Math.exp(-dt * 3)); if (F.stance && F.idle > .01) STANCE[F.stance](P, F.idle, side); } else F.idle *= Math.exp(-dt * 5);
  if (F.ha > 0) lean(P, F.ha, -.03 + .05 * abs(sin(F.t * 40)));
  const h = F.hold ?? 0; P[HEAD + 1] = P[HEAD + 1] * (1 - h) + F.yaw * h + F.shake; P[HEAD] = P[HEAD] * (1 - h * .7) + F.dip * h + F.nod; P[HEAD + 2] = P[HEAD + 2] * (1 - h * .5) + F.lean;
}
