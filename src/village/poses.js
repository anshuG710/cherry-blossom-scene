// What people do with their bodies. Standing, talking, digging, sweeping and sitting down were captured from real people
// (motion.js); where a tool, a bowl or a table has to be met exactly, hands are led there by goals and the rest of the body
// follows. Each activity writes a pose and says what it needs in hand: a.use(tool), a.hold(hand, thing), a.lay(thing, x, y, z).
import * as THREE from 'three';
import { play, clip, overlay } from './motion.js';
import { SIZE, HIP, PELVIS, TRUNK, HEAD, FOOT, HAND, TOOL, CHEST, SHRUG, TOE, KNEE, CURL, THUMB, POLE, GRIP, AXIS, ANKLE, UPPER, ARMS, lerp, sm, clamp, ankleOver, mirror } from './skeleton.js';

const { sin, cos, PI, abs, max, min, floor, hypot, sqrt } = Math, V = () => new THREE.Vector3(), v = V(), w = V(), was = [V(), V()];
/** Palm against palm, fingers up: the wrists bend back while the forearms come in from both sides. `x` is how far each palm is from the middle. */
export const PALMS = { x: -.012, bend: 0, twist: 0, flex: -.74, out: .5, py: .1, curl: .03, thumb: .05, grip: 1, axis: [0, .14, -1] };
const scratch = new Float32Array(SIZE), second = new Float32Array(SIZE), scratch2 = new Float32Array(SIZE), ALL = [...scratch.keys()]; let rig = null; export const useRig = solve => { rig = solve; };
/** Rises and falls again between a and d, flat from b to c. */
export const span = (x, a, b, c, d) => sm((x - a) / max(1e-4, b - a)) * (1 - sm((x - c) / max(1e-4, d - c)));
const beat = (t, s) => { const x = t / s; return x - floor(x); }, noise = (t, k) => (sin(t * 1.0 + k * 9.1) + sin(t * 1.71 + k * 4.3) * .6 + sin(t * .43 + k * 13.7) * .8) / 2.4, luck = (n, k) => { const x = sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - floor(x); };

// ── Small tools for poses ────────────────────────────────────────────────────
/** Lean and turn the back, neck and head by some more, and let the arms go with the shoulders. */
export function lean(P, trunk = 0, chest = 0, head = 0, turn = 0, side = 0, arms = 1) {
  rig.spine(P); for (let i = 0; i < 2; i++) rig.shoulder(P, i, was[i]); P[TRUNK] += trunk; P[CHEST] += chest; P[HEAD] += head; P[TRUNK + 1] += turn * .5; P[CHEST + 1] += turn * .5; P[TRUNK + 2] += side * .5; P[CHEST + 2] += side * .5;
  rig.spine(P); for (let i = 0; i < 2; i++) { rig.shoulder(P, i, v).sub(was[i]).multiplyScalar(arms); P[HAND[i]] += v.x; P[HAND[i] + 1] += v.y; P[HAND[i] + 2] += v.z; }
}
/** Elbow for a hand near the face: down and a little forward, not out like a wing. */
const EAT = { out: .7, py: -.6, pz: .8 };
export const look = (P, x, y, z = 0) => { P[HEAD] = x; P[HEAD + 1] = y; P[HEAD + 2] = z; };
/** Put a hand somewhere. `i` 0 right, 1 left; x as seen from the body (right is negative). */
export function hand(P, i, x, y, z, { bend = 0, twist = .5, flex = .1, out = .5, py = 0, pz = 0, curl = .3, thumb = .25, grip = 0, axis = null } = {}, k = 1) {
  const h = HAND[i], put = (at, to) => { P[at] += (to - P[at]) * k; }; put(h, x); put(h + 1, y); put(h + 2, z); put(h + 3, bend); put(h + 4, twist); put(h + 5, flex); put(h + 6, out); put(POLE[i], py); put(POLE[i] + 1, pz); put(CURL + i, curl); put(THUMB + i, thumb); put(GRIP + i, grip); for (let q = 0; q < 3; q++) put(AXIS[i] + q, axis ? axis[q] : 0); put(SHRUG[i], P[SHRUG[i]] * .5);
}
export const feet = (P, i, x, y, z, pitch = 0, open = .15, knee = 0) => { const f = FOOT[i]; P[f] = x; P[f + 1] = max(ANKLE, ankleOver(pitch)) + y; P[f + 2] = z; P[f + 3] = pitch; P[f + 4] = open; P[TOE + i] = max(0, min(pitch, .9)); P[KNEE + i] = knee; };
/** A point on the head, given where it is on the figure at rest. */
export function onHead(P, a, x, y, z, out) { const S = rig.spine(P); return out.set(x, y - 1.735, z).multiplyScalar(a.headSize ?? 1).applyQuaternion(S.headTurn).add(S.head); }
export const mouthOf = (P, a, out) => onHead(P, a, 0, 1.779, .108, out);
/** Closes both fists round a long tool whose far end is `long` from the upper hand. The end is kept above `ground`, or on it when `drag`. */
function haft(P, high, long, { ground = .015, drag = false, thumbs = [1, 1], curl = .86 } = {}) {
  const lo = 1 - high, H = HAND[high], L = HAND[lo]; v.set(P[L] - P[H], P[L + 1] - P[H + 1], P[L + 2] - P[H + 2]); const apart = clamp(v.length(), .24, .62); v.normalize();
  const end = P[H + 1] + v.y * long; if (end < ground || drag) { const y = clamp((ground - P[H + 1]) / long, -.985, .3), flat = hypot(v.x, v.z) || 1, k = sqrt(1 - y * y) / flat; v.set(v.x * k, y, v.z * k); }
  P[TOOL] = P[H] + v.x * long; P[TOOL + 1] = P[H + 1] + v.y * long; P[TOOL + 2] = P[H + 2] + v.z * long; P[TOOL + 3] = -v.x; P[TOOL + 4] = -v.y; P[TOOL + 5] = -v.z; P[L] = P[H] + v.x * apart; P[L + 1] = P[H + 1] + v.y * apart; P[L + 2] = P[H + 2] + v.z * apart;
  for (const i of [0, 1]) { P[GRIP + i] = 1; P[CURL + i] = curl; P[THUMB + i] = .85; for (let q = 0; q < 3; q++) P[AXIS[i] + q] = P[TOOL + 3 + q] * thumbs[i]; }
}
/** Lay a tool from its foot along a direction and put fists on it `r` and `l` from the foot (null: that hand is free). */
function shaft(P, x, y, z, dx, dy, dz, r, l, { thumbs = [1, 1], curl = .88 } = {}) {
  const k = 1 / hypot(dx, dy, dz), d = [dx * k, dy * k, dz * k], foot = [x, y, z]; for (let q = 0; q < 3; q++) { P[TOOL + q] = foot[q]; P[TOOL + 3 + q] = d[q]; }
  for (const [i, at] of [[0, r], [1, l]]) if (at !== null) { for (let q = 0; q < 3; q++) { P[HAND[i] + q] = foot[q] + d[q] * at; P[AXIS[i] + q] = d[q] * thumbs[i]; } P[GRIP + i] = 1; P[CURL + i] = curl; P[THUMB + i] = .85; P[HAND[i] + 3] = P[HAND[i] + 5] = 0; P[HAND[i] + 4] = .3; P[HAND[i] + 6] = .5; }
}
/** The hips give way until the weight is over the feet again. */
export function balance(P, k = 1) {
  const S = rig.spine(P), cx = S.hip.x * .30 + (S.hip.x + S.chest.x) * .19 + S.chest.x * .14 + S.head.x * .08 + (P[HAND[0]] + P[HAND[1]]) * .05, cz = S.hip.z * .30 + (S.hip.z + S.chest.z) * .19 + S.chest.z * .14 + S.head.z * .08 + (P[HAND[0] + 2] + P[HAND[1] + 2]) * .05, fx = (P[FOOT[0]] + P[FOOT[1]]) / 2, fz = (P[FOOT[0] + 2] + P[FOOT[1] + 2]) / 2 + .045, half = abs(P[FOOT[0] + 2] - P[FOOT[1] + 2]) / 2 + .05, ex = cx - fx, ez = cz - fz, over = (e, r) => abs(e) < r ? 0 : e - Math.sign(e) * r;
  P[HIP] -= over(ex, .05) * 1.05 * k; P[HIP + 2] -= over(ez, half) * 1.05 * k;
}
const start = (a, name, k = 0) => a.luck * 7.31 * clip(name).seconds + k;
const take = (P, a, name, rate = 1, k = 0) => play(name, a.t * rate * (.94 + a.luck * .12) + start(a, name, k), P);

// ── Standing about ───────────────────────────────────────────────────────────
/** Which way of standing suits whom: elders keep their hands behind them, some fold their arms, children do neither. */
export const HABITS = { stand: 1, listen: .8, akimbo: .35, folded: .4, handsback: .3 };
export function habitFor(a, n) {
  const p = a.p, own = { stand: 1, listen: 1, akimbo: a.kid ? .12 : p.build > 1.06 ? .7 : .3, folded: a.kid ? .06 : ['forest', 'craft', 'rice', 'fisher', 'waste'].includes(p.job) ? .75 : .3, handsback: a.age > 60 ? 1.1 : ['teacher', 'doctor'].includes(p.job) ? .6 : .1 }; let total = 0; for (const k in own) total += own[k]; let x = luck(n, a.luck * 17) * total; for (const k in own) if ((x -= own[k]) <= 0) return k; return 'stand';
}
function sway(P, a, amount = 1) {                                // weight goes from one leg to the other every so often; nobody stands quite still
  const t = a.t, drift = sin(t * .21 * (.8 + a.luck * .4) + a.luck * 9) + .45 * sin(t * .57 + a.luck * 4), side = Math.sign(drift) * sm((abs(drift) - .25) / .5) * amount, tired = .6 + (1 - a.energy) * .7;
  P[HIP] += side * .034 * tired + noise(t * .9, a.luck) * .004; P[HIP + 1] -= abs(side) * .008; P[HIP + 2] += noise(t * .8, a.luck + 3) * .006; P[PELVIS + 2] += side * .055 * tired; P[TRUNK + 2] -= side * .035 * tired; P[CHEST + 2] += side * .012; P[KNEE + (side > 0 ? 0 : 1)] += abs(side) * .12;
}
export function stand(P, a) {
  play(a.habit, a.t * (.9 + a.luck * .2) + start(a, a.habit), P); if (a.habit === 'listen') { P[HIP] -= .11; for (const f of FOOT) P[f] -= .0; for (const h of HAND) P[h] -= .06; P[HEAD + 1] *= .5; P[HIP] = clamp(P[HIP], -.04, .04); }
  sway(P, a); slump(P, a);
}
/** Age, tiredness, low spirits and pain sit in the back and shoulders. */
export function slump(P, a, k = 1) { const s = (a.stoop + (1 - a.energy) * .07 + (.6 - a.mood) * .10 + (a.p.health < .45 ? .14 : 0)) * k; if (abs(s) < .004) return; lean(P, s * .45, s * .75, -s * .75, 0, 0, .9); P[SHRUG[0] + 1] += s * .08; P[SHRUG[1] + 1] += s * .08; if (s > .12) P[HIP + 1] -= (s - .12) * .10; }
const base = (P, a, name = 'stand') => { play(name, a.t + start(a, name), P); sway(P, a, .5); slump(P, a, .7); };
const stance = (P, gap = .16, ahead = .12, left = true) => { feet(P, left ? 1 : 0, (left ? 1 : -1) * gap, 0, ahead, 0, .12); feet(P, left ? 0 : 1, (left ? -1 : 1) * gap, 0, -ahead, 0, .35); };
/** Bent from the hips with a long back, as people work low down for hours: `deep` 0 to 1. */
function stoopDown(P, a, deep, knees = .3) { play('stand', a.t, P); P[HIP + 1] = lerp(1.03, .90 - knees * .22, deep); P[HIP + 2] = -.02 - deep * .15; P[PELVIS] = deep * .62; P[TRUNK] = .05 + deep * 1.02; P[CHEST] = .06 + deep * .20; P[HEAD] = -.05 - deep * .28; P[TRUNK + 1] = P[CHEST + 1] = P[TRUNK + 2] = 0; feet(P, 0, -.17, 0, -.07, 0, .3, .15); feet(P, 1, .17, 0, .09, 0, .25, .15); }
/** Down on one's haunches: heels up, knees wide. */
function squat(P, a) { play('stand', a.t, P); P[HIP] = 0; P[HIP + 1] = .36; P[HIP + 2] = -.12; P[PELVIS] = .10; P[TRUNK] = .42; P[CHEST] = .28; P[HEAD] = -.12; P[HEAD + 1] = 0; P[TRUNK + 1] = P[CHEST + 1] = P[TRUNK + 2] = P[CHEST + 2] = 0; feet(P, 0, -.15, 0, -.02, .42, .45, .55); feet(P, 1, .15, 0, .06, .30, .45, .55); }

// ── Sitting ──────────────────────────────────────────────────────────────────
// a.seat is worked out by the actor in body units, seen from where the feet stand: hip height and distance back, the front edge,
// how far down the ground is, and whether the legs hang.
/** Hips on the seat, legs as they fall: feet flat where they reach, hanging and swinging where they don't. */
export function seated(P, a, { legs = 0 } = {}) {
  const s = a.seat, dy = s.y - P[HIP + 1], dz = s.z - P[HIP + 2], shift = dz; P[HIP + 1] = s.y; P[HIP + 2] = s.z; for (const h of HAND) { P[h + 1] += dy; P[h + 2] += shift; } const t = a.t, L = a.luck;
  for (let i = 0; i < 2; i++) {
    const q = i ? 1 : -1, hang = s.hang, knee = s.z + .445, swing = s.swing * (sin(t * (1.9 + L * .5) + i * (1.2 + L * 2)) * sm(noise(t * .13, L + 2) * 2.2 + .7) + .15 * noise(t * .6, L + i));
    if (hang && !s.swing) { const y = s.y - .035 - .447, tip = clamp((y - s.floor - .128) / .135, .1, .75); P[FOOT[i]] = q * (.11 + .02 * L); P[FOOT[i] + 1] = s.floor + ankleOver(tip); P[FOOT[i] + 2] = knee - .05 + (i ? .03 : 0) * L; P[FOOT[i] + 3] = P[TOE + i] = tip; P[FOOT[i] + 4] = .12; P[KNEE + i] = .10; }      // on tiptoe
    else if (hang) { const reach = .455, y = s.y - .035 - reach * cos(swing * .5) + .008, z = knee + .02 + sin(swing * .5) * reach, dip = .28 + swing * .4; P[FOOT[i]] = q * (.10 + .02 * L); P[FOOT[i] + 1] = max(y, s.floor + ankleOver(dip) + .05); P[FOOT[i] + 2] = z; P[FOOT[i] + 3] = dip; P[FOOT[i] + 4] = .10; P[TOE + i] = 0; P[KNEE + i] = .08; }
    else { const out = [.02, .10, -.10][legs] + (i ? .03 : 0) * (L - .3), z = max(s.z + .30, knee - .02 + out), cross = legs === 1 ? (i ? -.07 : .03) : 0, y = s.floor; P[FOOT[i]] = q * (.12 + .02 * L) + (legs === 1 ? q * -.05 + cross * 0 : 0); P[FOOT[i] + 1] = y + ankleOver(legs === 2 && i === (L > .5 ? 1 : 0) ? .5 : 0); P[FOOT[i] + 2] = z; P[FOOT[i] + 3] = legs === 2 && i === (L > .5 ? 1 : 0) ? .5 : 0; P[TOE + i] = P[FOOT[i] + 3]; P[FOOT[i] + 4] = .16; P[KNEE + i] = .10 + .05 * L; }
  }
}
const lap = (P, a, i, along = .22, open = .10, more = {}) => hand(P, i, (i ? 1 : -1) * open, a.seat.y + .115, a.seat.z + along, { bend: -.12, twist: 1.35, flex: .08, out: .55, curl: .28, ...more });
/** Upright on a seat with the hands resting, shifting a little now and then. */
export function sit(P, a) {
  const n = floor(a.t / 23 + a.luck * 5), kind = floor(luck(n, a.luck * 11) * 5), t = a.t; a.part += kind; play('sitdown', 9, P); P[HEAD] = .03; P[HEAD + 1] = 0; P[TRUNK + 1] = P[CHEST + 1] = 0; P[TRUNK] = -.03 + noise(t * .5, a.luck) * .018; P[CHEST] = .10 + noise(t * .37, a.luck + 2) * .02; P[PELVIS] = -.10; P[HIP] = noise(t * .21, a.luck + 5) * .012; seated(P, a, { legs: a.seat.hang ? 0 : [0, 0, 1, 2, 0][kind] });
  if (a.seat.hang || (a.kid && kind < 3)) { for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .30, a.seat.y - .015, a.seat.z + .06, { bend: -1.0, twist: 1.5, flex: 0, out: .7, curl: .12, thumb: .1 }); P[TRUNK] += .05; P[SHRUG[0]] = P[SHRUG[1]] = .03; }     // hands on the edge beside the hips
  else if (kind === 1 && !a.kid) { P[TRUNK] += .42; P[CHEST] += .16; P[HEAD] -= .34; for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .035, a.seat.y + .10, a.seat.z + .50, { bend: .35, twist: .75, flex: .25, out: .9, py: .1, curl: .55, thumb: .5 }); }                                                                      // elbows on the knees, hands together
  else if (kind === 2) { hand(P, 0, -.045, a.seat.y + .125, a.seat.z + .19, { bend: 0, twist: 1.3, flex: .25, out: .7, curl: .45 }); hand(P, 1, .065, a.seat.y + .145, a.seat.z + .185, { bend: 0, twist: 1.35, flex: .3, out: .7, curl: .42 }); }       // folded in the lap
  else for (const i of [0, 1]) lap(P, a, i, .27 + (i ? .03 : 0) * a.luck, .115);
  slump(P, a, 1.1);
}
/** Down onto a seat and up off it, as captured, with the hips led to where this seat really is. */
export function lower(P, a, u) {
  const old = a.age > 66, name = old ? 'oldsit' : 'sitdown', c = clip(name); play(name, u * c.seconds, P); const s = a.seat, end = ends(name), k = sm(u), y = P[HIP + 1], z = P[HIP + 2]; P[HIP + 1] = lerp(y, y + s.y - end[0], k); P[HIP + 2] = lerp(z, z + s.z - end[1], k); if (s.y > 0) P[HIP + 1] = max(P[HIP + 1], s.y * k); for (const h of HAND) { P[h + 1] += (s.y - end[0]) * k; P[h + 2] += (s.z - end[1]) * k; } slump(P, a, .8); balanceFeet(P, a, k); dangle(P, a, sm((u - .5) / .5));
}
export function rise(P, a, u) {
  const old = a.age > 66, name = old ? 'oldrise' : 'standup', c = clip(name); play(name, u * c.seconds, P); const s = a.seat, from = starts(name), k = 1 - sm(u * 1.15); P[HIP + 1] += (s.y - from[0]) * k; P[HIP + 2] += (s.z - from[1]) * k; for (const h of HAND) { P[h + 1] += (s.y - from[0]) * k; P[h + 2] += (s.z - from[1]) * k; } slump(P, a, .8); balanceFeet(P, a, k); dangle(P, a, 1 - sm(u / .5));
}
const known = {}, at = (name, t) => { play(name, t, second); return [second[HIP + 1], second[HIP + 2]]; }, ends = n => known[n] ??= at(n, 99), starts = n => known[n] ??= at(n, 0);
const balanceFeet = (P, a, k) => { for (let i = 0; i < 2; i++) P[FOOT[i] + 1] += a.seat.floor * k; };
/** Where a seat is too high for the feet they leave the ground on the way, or short legs would hold the hips back from it. */
function dangle(P, a, k) { if (!a.seat.hang || k <= 0) return; second.set(P); seated(second, a); for (const i of [0, 1]) { for (let n = 0; n < 5; n++) P[FOOT[i] + n] = lerp(P[FOOT[i] + n], second[FOOT[i] + n], k); P[TOE + i] = lerp(P[TOE + i], second[TOE + i], k); P[KNEE + i] = lerp(P[KNEE + i], second[KNEE + i], k); } }
/** Onto the edge of a deck: down on the haunches, a hand behind, sit; one leg over, then the other; and forward to the brink. */
export function ledge(P, a, u) {
  const s = a.seat, down = sm(u / .30), sits = sm((u - .27) / .15), slide = sm((u - .74) / .24), back = -.30; stand(P, a); const y0 = P[HIP + 1], z0 = P[HIP + 2]; P[HIP] *= 1 - down; P[HIP + 1] = lerp(lerp(y0, .40, down), s.y, sits) + .025 * span(u, .74, .82, .88, .97); P[HIP + 2] = lerp(lerp(lerp(z0, -.14, down), back, sits), s.z, slide);
  P[PELVIS] = lerp(P[PELVIS], .10, down) - .22 * sits; P[TRUNK] = lerp(P[TRUNK], .62, down * (1 - sits)) - .22 * sits * (1 - slide) + .02; P[CHEST] = lerp(P[CHEST], .24, down) - .08 * sits; P[HEAD] = lerp(P[HEAD], .10, down) + .12 * sits * (1 - slide); for (const k of [TRUNK + 1, TRUNK + 2, CHEST + 1, CHEST + 2, PELVIS + 1, PELVIS + 2]) P[k] *= 1 - down;
  const A = second; A.set(P); A[HIP + 1] = s.y; A[HIP + 2] = s.z; seated(A, a);
  for (const i of [0, 1]) { const q = i ? 1 : -1, f = FOOT[i], over = sm((u - (i ? .60 : .44)) / .20), arc = sin(over * PI), wait = sm((u - .27) / .15) * .06; for (let k = 0; k < 5; k++) P[f + k] = lerp(P[f + k], [q * .13, ANKLE, .06 + wait, 0, .2][k], down); P[f] = lerp(P[f], A[f] - 0, over); P[f + 1] = lerp(P[f + 1], A[f + 1], sm((over - .45) / .55)) + arc * .10; P[f + 2] = lerp(P[f + 2], A[f + 2] - (s.z - back) * (1 - slide) * .55, sm(over / .7)); P[f + 3] = lerp(P[f + 3], A[f + 3], over); P[TOE + i] = 0; P[KNEE + i] = lerp(lerp(.12, .45, down), .10, over);
    const prop = span(u, .16, .30, .86, .99); hand(P, i, q * lerp(.30, .27, slide), .045, lerp(-.40, P[HIP + 2] - .10, sits), { bend: -1.1, twist: 1.5, flex: -.1, out: .8, curl: .08, thumb: .1 }, prop * (i ? sm((u - .22) / .1) : 1)); }
}
/** Seiza: shins flat, sitting back on the heels. `up` lifts the hips off them until the thighs stand upright. */
export function kneel(P, a, up = 0) {
  play('stand', a.t, P); P[HIP] = 0; P[HIP + 1] = lerp(.295, .525, sm(up)); P[HIP + 2] = lerp(-.26, .10, up); P[PELVIS] = -.04; P[TRUNK] = .03 + up * .06 + noise(a.t * .5, a.luck) * .015; P[CHEST] = .08; P[HEAD] = .04; P[TRUNK + 1] = P[CHEST + 1] = P[TRUNK + 2] = P[HEAD + 1] = 0;
  for (const i of [0, 1]) { const q = i ? 1 : -1; P[FOOT[i]] = q * .075; P[FOOT[i] + 1] = .065; P[FOOT[i] + 2] = -.32; P[FOOT[i] + 3] = 2.9; P[FOOT[i] + 4] = .1; P[TOE + i] = 0; P[KNEE + i] = .16; hand(P, i, q * .11, P[HIP + 1] + .12, P[HIP + 2] + .30, { bend: -.15, twist: 1.35, flex: .08, out: .55, curl: .22 }); } slump(P, a, 1);
}
/** On the way down to the floor or up from it: one knee first. 0 stands, 1 sits on the heels. */
export function kneeling(P, a, u) {
  const A = scratch, B = second; stand(A, a); for (const h of [HIP]) A[h] = 0; kneel(B, a, 0); const one = sm(u / .45), both = sm((u - .40) / .28), sit = sm((u - .66) / .34); for (let i = 0; i < SIZE; i++) P[i] = lerp(A[i], B[i], sm(u / .8));
  P[HIP + 1] = u < .45 ? lerp(A[HIP + 1], .56, one) : lerp(lerp(.56, .525, both), .295, sit); P[HIP + 2] = lerp(lerp(A[HIP + 2], .02, one), lerp(.10, -.26, sit), both); P[TRUNK] = .05 + .28 * sin(clamp(u) * PI) + .02; P[CHEST] = .10; P[HEAD] = .12 * sin(clamp(u) * PI);
  // The right foot goes back and its knee comes down; then the left follows.
  const r = FOOT[0], l = FOOT[1], back = sm(u / .34), left = sm((u - .42) / .26), flat = sm((u - .64) / .2); P[r] = lerp(A[r], -.09, back); P[r + 1] = lerp(ANKLE + .05 * sin(back * PI), .19, back) + (.065 - .19) * flat; P[r + 2] = lerp(A[r + 2], -.36, back) + .04 * flat; P[r + 3] = lerp(0, 1.15, back) + (2.9 - 1.15) * flat; P[TOE] = back * (1 - flat) * .9; P[r + 4] = lerp(A[r + 4], .1, back); P[KNEE] = lerp(.1, .16, back);
  P[l] = lerp(lerp(A[l], .13, back), .09, left); P[l + 1] = lerp(ANKLE + .04 * sin(back * PI), .19, left) + (.065 - .19) * flat; P[l + 2] = lerp(lerp(A[l + 2], .20, back), -.36, left) + .04 * flat; P[l + 3] = lerp(0, 1.15, left) + (2.9 - 1.15) * flat; P[TOE + 1] = left * (1 - flat) * .9; P[l + 4] = .1; P[KNEE + 1] = .16; const lean = span(u, .05, .3, .5, .75);
  hand(P, 1, .12, P[HIP + 1] + .12, P[HIP + 2] + .36, { bend: -.2, twist: 1.3, flex: .1, out: .6, curl: .25 }, lean); hand(P, 0, -.15, P[HIP + 1] + .06, P[HIP + 2] + .24, { bend: -.2, twist: 1.3, flex: .1, out: .6, curl: .25 }, lean); return P;
}

// ── Food and drink ───────────────────────────────────────────────────────────
/** Where a meal has got to. Mouthfuls differ in length and what is left grows less; a.food is 1 at the start and 0 at the end. */
function chewing(a, since, long) { const c = max(0, min(1, since / .25)) * (1 - sm((since - long + .5) / .5)); a.jaw = max(a.jaw, c * (.13 + .17 * max(0, sin(since * 8.4 + a.luck * 5)) ** 1.3)); a.cheek = max(a.cheek, c * .55); a.press = max(a.press, c * .5); if (since > long - .35 && since < long + .1) { a.swallow = 1; return sin((since - long + .35) / .45 * PI); } return 0; }
/** A bowl held under the chin, chopsticks that go down, pick, and come up to the open mouth; every few bites a sip from the bowl. */
function eatBowl(P, a, table) {
  const cycle = 5.2 + a.luck * 1.1, n = floor(a.t / cycle + a.luck * 3), c = (a.t / cycle + a.luck * 3 - n) * cycle, soup = n % 5 === 3, left = a.food; lean(P, .10 + .05 * span(c, .9, 1.5, 1.9, 2.4), .08, .02);
  const up = soup ? span(c, .3, 1.0, 2.6, 3.4) : 0, tip = soup ? span(c, .9, 1.3, 2.3, 2.8) : 0, bow = soup ? 0 : span(c, .7, 1.35, 1.7, 2.3); P[HEAD] += .16 + bow * .10 - tip * .34; const gulp = soup ? chewing(a, c - 2.4, .8) : chewing(a, c - 1.72, cycle - 2.4); P[HEAD] += gulp * .05; const m = mouthOf(P, a, w).clone();
  // The bowl: thumb on the rim, four fingers under the foot.
  const by = lerp(m.y - .30, m.y - .055, up), bz = lerp(m.z + .10, m.z + .058, up), bx = lerp(.055, 0, up); hand(P, 1, bx + .045, by - .012, bz, { ...EAT, twist: -1.2, flex: .1, curl: .42, thumb: .15, grip: 1, axis: [.93, .30, -.1] }); a.lay('bowl', bx, by + .012, bz, 0, { tilt: tip * -.75, level: left }); if (left > .04) a.lay('rice', bx, by + .012, bz, 0, { tilt: tip * -.75, scale: [1, .25 + left * .75, 1] });
  if (soup) { hand(P, 0, lerp(-.12, -.055, up), lerp(by - .06, by - .005, up), lerp(bz - .02, bz, up), { ...EAT, twist: -.6, flex: .15, curl: .45, thumb: .2, grip: 1, axis: [-.8, .5, -.2] }); a.jaw = max(a.jaw, tip * .18); a.round = max(a.round, tip * .9); return; }
  const down = span(c, .05, .45, .75, 1.35), lift = span(c, .75, 1.4, 1.72, 2.2), idle = 1 - max(down, lift), tx = lerp(lerp(bx - .02, bx - .07, idle), m.x - .004, lift), ty = lerp(lerp(by + .055, by + .13, idle), m.y - .002, lift), tz = lerp(bz - .01, m.z + .012, lift), dx = lerp(-.42, -.62, lift), dy = lerp(.72, .22, lift), dz = lerp(.34, .74, lift), k = 1 / hypot(dx, dy, dz), long = .165 * a.k;
  // Chopsticks run from the bite to between thumb and fingers.
  P[TOOL] = tx; P[TOOL + 1] = ty; P[TOOL + 2] = tz; P[TOOL + 3] = dx * k; P[TOOL + 4] = dy * k; P[TOOL + 5] = dz * k; hand(P, 0, tx + dx * k * long, ty + dy * k * long, tz + dz * k * long, { ...EAT, twist: .9, flex: .35, bend: .15, curl: .52, thumb: .7, grip: .8, axis: [-.45, .55, .55] }); a.use('chopsticks', { pinch: .012 + .006 * (1 - max(lift, down)) }); if (c > .72 && c < 1.7) a.tip('bite', tx, ty, tz); a.jaw = max(a.jaw, span(c, 1.15, 1.42, 1.58, 1.8) * .62);
}
/** A rice ball in the hand: bite, chew, look about, bite again. It gets smaller. */
export function eatOnigiri(P, a, i = 0) {
  const cycle = 6.4 + a.luck * 1.6, n = floor(a.t / cycle), c = a.t - n * cycle, up = span(c, .15, .85, 1.25, 1.95), q = i ? 1 : -1; P[HEAD] += up * .08; lean(P, up * .05, up * .05, 0); const gulp = chewing(a, c - 1.2, cycle - 2.2); P[HEAD] += gulp * .05; P[HEAD + 1] += sin(n * 2.4) * .25 * span(c, 2.2, 3, cycle - .6, cycle); const m = mouthOf(P, a, w), rest = a.seat ? [q * .10, a.seat.y + .36, a.seat.z + .30] : [q * .13, 1.24, .27];
  hand(P, i, lerp(rest[0], q * .012, up), lerp(rest[1], m.y - .045, up), lerp(rest[2], m.z + .040, up), { ...EAT, twist: .1, flex: .25, curl: .50, thumb: .55, grip: 1, axis: [-q * .25, .93, .25] }); a.hold(i, 'onigiri', { scale: .45 + .55 * a.food, up: .028 }); a.jaw = max(a.jaw, span(c, .62, .85, 1.0, 1.22) * .75);
}
/** A cup of tea, a sip every so often, warm between two hands. */
export function sipTea(P, a, i = 0) {
  const cycle = 9 + a.luck * 3, c = beat(a.t + a.luck * 9, cycle) * cycle, up = span(c, .2, 1.2, 2.5, 3.5), tip = span(c, 1.1, 1.6, 2.2, 2.7), q = i ? 1 : -1; P[HEAD] += up * .06 - tip * .24; const gulp = chewing(a, c - 2.4, .7); P[HEAD] += gulp * .04; a.jaw = max(a.jaw, tip * .14); a.round = max(a.round, tip); const m = mouthOf(P, a, w), rest = a.seat ? [q * .05, a.seat.y + .27, a.seat.z + .25] : [q * .10, 1.18, .28], x = lerp(rest[0], 0, up), y = lerp(rest[1], m.y - .040, up), z = lerp(rest[2], m.z + .036, up);
  const s = sin(tip * .75), k = cos(tip * .75); hand(P, i, x, y, z, { ...EAT, twist: .1, flex: .1, curl: .50, thumb: .55, grip: 1, axis: [0, k, -s] }); const other = 1 - i; hand(P, other, x - q * .035, y - .035, z + .005, { ...EAT, twist: -.9, flex: .1, curl: .3, thumb: .2, grip: 1, axis: [-q * .8, .5, .3] }); a.hold(i, 'cup', { up: -.035 }); a.steam = 1;
}

// ── Work ─────────────────────────────────────────────────────────────────────
export const POSES = {
  stand, sit: seatPlay, floor: floorPlay,
  hammer(P, a) { base(P, a, 'hammer'); const c = beat(a.t + a.luck, .92 + a.luck * .1), up = c < .56 ? sm(c / .56) : c < .68 ? 1 - ((c - .56) / .12) ** 2 : 0, rest = c >= .68 ? exp(-(c - .68) * 26) * .06 : 0, k = clamp(up + rest); lean(P, -.05 * k + .02, -.03 * k, .10, .16 * k); const x = -.03, y = .95, z = .47; shaft(P, lerp(x, -.17, k), lerp(y, 1.50, k), lerp(z, .20, k), lerp(-.22, -.06, k), lerp(.16, -.80, k), lerp(-.95, .28, k), .255 * a.k, null); hand(P, 1, .075, .945, .43, { bend: -.2, twist: 1.0, flex: .25, out: .6, curl: .55, thumb: .7 }); a.use('hammer'); },
  saw(P, a) { base(P, a, 'saw'); const s = sin(a.t * 4.3 + a.luck * 6 + .35 * sin(a.t * 4.3)); lean(P, .02 + s * .035, .02 * s, 0, s * .07); const y = .93; shaft(P, -.05, y - .10, .78 + s * .13, -.04, .26, -1, .56 * a.k, null, { thumbs: [1, 1] }); hand(P, 1, .16, y - .02, .47, { bend: -.6, twist: 1.35, flex: 0, out: .7, curl: .25 }); a.use('saw'); balance(P, .6); },
  cook(P, a) { base(P, a, 'chop'); const q = a.t * 2.3 + a.luck * 7, n = beat(a.t + a.luck * 20, 15) * 15, taste = span(n, 11, 12, 12.8, 13.8); lean(P, .08 - taste * .06, .05, .22 - taste * .2); const m = mouthOf(P, a, w); shaft(P, lerp(-.05 + cos(q) * .07, m.x, taste), lerp(.86, m.y - .01, taste), lerp(.44 + sin(q) * .055, m.z + .02, taste), lerp(-.16 - cos(q) * .12, -.75, taste), lerp(1, .12, taste), lerp(-.30, .55, taste), .30 * a.k, null); hand(P, 1, .21, .97, .37, { bend: -.3, twist: .9, flex: .2, out: .6, curl: .5 }); a.jaw = max(a.jaw, span(n, 11.7, 12, 12.4, 12.8) * .3); a.use('ladle'); },
  teach(P, a) { base(P, a); const n = floor(a.t / 9 + a.luck), c = beat(a.t + a.luck * 9, 9), g = span(c, .1, .22, .55, .72), chalk = luck(n, 3) > .5; lean(P, 0, 0, 0, chalk ? g * -.5 : 0); if (!chalk) overlay('talk1', a.t, P, ARMS[0], .55 * g); else hand(P, 0, -.42, 1.62 + sin(a.t * 6) * .03 * g, .28 + cos(a.t * 4.2) * .03, { bend: -.2, twist: .9, flex: .1, out: .8, curl: .55, thumb: .7 }, g); hand(P, 1, .11, 1.20, .29, { twist: -1.2, flex: .1, out: .55, curl: .25, thumb: .1, grip: 1, axis: [.9, .3, .1] }); look(P, .12 * (1 - g), chalk ? -.55 * g : sin(a.t * .5) * .4 * g); a.speak = max(a.speak, .85); a.lay('book', .07, 1.225, .34, -.2); },
  desk(P, a) {
    play('sitdown', 9, P); P[HEAD + 1] = 0; const up = span(beat(a.t + a.luck * 40, 17 + a.luck * 9), .55, .60, .80, .85), y = a.seat.table ?? a.seat.y + .22; P[PELVIS] = -.02; P[TRUNK] = lerp(.26, .06, up); P[CHEST] = lerp(.24, .10, up); P[TRUNK + 1] = 0; seated(P, a, { legs: a.luck > .6 ? 1 : 2 }); look(P, lerp(.42, -.10, up) + a.nod, lerp(noise(a.t * .3, a.luck) * .08, a.toward ?? 0, up), .04 * noise(a.t * .2, a.luck));
    const row = beat(a.t + a.luck * 3, 5.5), x = lerp(-.115, .005, min(1, row * 1.12)), z = a.seat.z + .50; hand(P, 0, x - .02 + sin(a.t * 13) * .004, y + .042, z + sin(a.t * 17) * .007, { bend: .10, twist: .95, flex: .22, out: .85, py: .15, curl: .62, thumb: .75, grip: .4, axis: [-.25, .75, .2] }, 1); hand(P, 1, .13, y + .030, z - .02, { bend: .05, twist: 1.45, flex: 0, out: .85, py: .15, curl: .15, thumb: .1 }); P[TOOL] = x + .004; P[TOOL + 1] = y + .012; P[TOOL + 2] = z + .028; P[TOOL + 3] = -.35; P[TOOL + 4] = .80; P[TOOL + 5] = -.30; a.use('pencil'); a.lay('paper', .0, y + .006, z + .02, .08);
  },
  milk(P, a) { play('sitdown', 9, P); P[HEAD + 1] = 0; P[TRUNK] = .34; P[CHEST] = .26; P[TRUNK + 1] = -.12; seated(P, a); for (const i of [0, 1]) { P[FOOT[i]] *= 1.9; P[KNEE + i] = .55; } look(P, .02, -.34); for (const i of [0, 1]) { const c = beat(a.t * 1.05 + i * .5 + a.luck, 1), pull = c < .55 ? sm(c / .55) : 1 - sm((c - .55) / .45); hand(P, i, (i ? 1 : -1) * .075, .66 - pull * .055, a.seat.z + .62, { bend: .1, twist: .2, flex: .1, out: .75, curl: lerp(.55, .95, pull), thumb: .7, grip: 1, axis: [0, 1, .1] }); } a.lay('pail', 0, .40, a.seat.z + .62, 0); a.lay('stool', 0, 0, a.seat.z - .02, 0); },
  fork(P, a) { take(P, a, 'dig', .92); for (const h of HAND) P[h + 6] = max(.35, P[h + 6]); haft(P, 0, 1.42 * a.k, { ground: -.04 }); slump(P, a, .6); a.use('fork'); },
  hoe(P, a) { take(P, a, 'rake', .95); haft(P, 0, 1.22 * a.k, { ground: .02, drag: true }); slump(P, a, .6); a.use('hoe'); },
  sweep(P, a) { take(P, a, 'sweep', .9); haft(P, 0, 1.16 * a.k, { ground: .01, drag: true }); slump(P, a, .6); a.use('broom'); },
  pick(P, a) {
    base(P, a); const cycle = 5.2 + a.luck, n = floor(a.t / cycle + a.luck * 5), c = (a.t / cycle + a.luck * 5 - n) * cycle, high = .55 + luck(n, 1) * .45, side = (luck(n, 2) - .5) * .30, i = 0, up = span(c, .3, 1.2, 2.2, 3.1), drop = span(c, 2.6, 3.5, 3.9, 4.6); overlay('reachup', .7 + up * .8, P, [TRUNK, CHEST, HIP + 1], up * .7); lean(P, drop * .55, drop * .22, up * -.38 + drop * .25, side * -.6 * up + drop * .35, 0, .3); P[HIP + 1] -= drop * .10; P[HIP + 2] -= drop * .08;
    const twist = sin(c * 7) * .25 * span(c, 1.2, 1.4, 1.9, 2.1); hand(P, i, lerp(-.26, side - .04, up), lerp(1.02, 1.62 + high * .34, up), lerp(.16, .40, up), { bend: -.1, twist: .4 + twist, flex: .2, out: .6, curl: lerp(.35, span(c, 1.2, 1.5, 9, 10) > .5 ? .62 : .25, up), thumb: .5 }, max(up, .4)); hand(P, i, .20, .56, .34, { bend: .1, twist: .5, out: .5, curl: .5 }, drop); hand(P, 1, .16, lerp(1.10, 1.52, up), lerp(.24, .36, up), { bend: -.1, twist: .7, out: .6, curl: .45 }, up * .85); if (c > 1.9 && c < 3.8) a.hold(i, 'fruit'); a.lay('basket', .40, .34 * a.k, .30, .4);
  },
  sow(P, a) { const c = beat(a.t + a.luck * 3, 2.7), g = c < .5 ? sm(c / .5) : 1 - sm((c - .5) / .5); stoopDown(P, a, .62, .35); lean(P, 0, 0, 0, lerp(-.25, .22, g)); look(P, .10, lerp(-.2, .2, g)); hand(P, 0, lerp(-.34, .10, g), lerp(.62, .50, sin(c * PI) ** 2), lerp(.55, .52, g), { bend: -.1, twist: lerp(.2, 1.2, g), flex: .2, out: .6, curl: lerp(.55, .15, span(c, .1, .3, .6, .8)), thumb: .4 }); hand(P, 1, .38, .72, .30, { twist: .3, flex: .1, out: .7, curl: .8, thumb: .6, grip: 1, axis: [0, .1, 1] }); a.hold(1, 'basket', { hang: .02, scale: .8 }); balance(P); },
  plant(P, a) { const cycle = 1.75 + a.luck * .2, n = floor(a.t / cycle + a.luck * 7), c = (a.t / cycle + a.luck * 7 - n), g = span(c, .12, .42, .52, .85), x = ((n % 4) - 1.5) * .13, next = (((n + 1) % 4) - 1.5) * .13, at = lerp(x, next, sm((c - .6) / .4)); stoopDown(P, a, 1, .45); lean(P, g * .06, 0, 0, at * -.5); look(P, -.12, 0); hand(P, 0, at - .05, lerp(.40, .10, g), lerp(.42, .50, g), { bend: .1, twist: .9, flex: .25, out: .6, curl: lerp(.62, .35, span(c, .45, .55, .6, .8)), thumb: .6 }); hand(P, 1, .19, .62, .34, { twist: -.4, flex: .1, out: .8, curl: .62, thumb: .5, grip: 1, axis: [.2, .9, .2] }); if (c < .5) a.hold(0, 'seedling'); a.hold(1, 'seedling', { scale: 1.6 }); balance(P); },
  hang(P, a) { base(P, a); const cycle = 6.4, c = beat(a.t + a.luck * 6, cycle) * cycle, up = span(c, 1.1, 2.4, 4.9, 6.0); overlay('lift', lerp(.7, 1.7, clamp(up * 1.4)), P, UPPER.concat([HIP, HIP + 1, HIP + 2, PELVIS]), 1 - up); overlay('reachup', .9 + sin(a.t) * .3, P, [TRUNK, CHEST, HIP + 1], up); look(P, lerp(.1, -.34, up), 0); const slide = sin(c * 2.6) * .05 * span(c, 2.4, 2.8, 4.5, 4.9); for (const i of [0, 1]) { const q = i ? 1 : -1; hand(P, i, q * (.19 + slide * (i ? 1 : 0)), lerp(.46, 1.84, up), lerp(.42, .27, up), { bend: -.1, twist: .9, flex: .2, out: .6, curl: .6, thumb: .7 }); } if (up > .25) a.lay('sheet', 0, P[HAND[0] + 1] - .07, P[HAND[0] + 2] + .04, 0, { scale: .8, tint: a.luck > .5 ? '#dfe3e4' : '#9db0c4' }); a.lay('basket', 0, .34 * a.k, .52, .3); balance(P, .8); },
  /** At a shrine: two bows, two claps, a wish, one bow. */
  pray(P, a) {
    base(P, a, 'stand'); const c = beat(a.t + a.luck * 24, 24) * 24, bow = max(span(c, 1, 2.2, 2.9, 4.1), span(c, 4.6, 5.8, 6.5, 7.7), span(c, 18, 19.3, 20.2, 21.6)), palms = span(c, 7.8, 8.7, 17, 18.1), clap = max(span(c, 9.0, 9.35, 9.36, 9.50), span(c, 9.75, 10.1, 10.11, 10.25)), wish = span(c, 10.6, 11.2, 16.4, 17.2); lean(P, bow * .82 + wish * .14, bow * .16 + wish * .06, bow * .16 + wish * .12, 0, 0, .4); P[HIP + 2] -= bow * .11; P[HEAD + 1] *= 1 - palms;
    for (const i of [0, 1]) { const q = i ? 1 : -1; hand(P, i, q * .125, lerp(.92, .74, 1), .19, { bend: 0, twist: 1.2, flex: 0, out: .4, curl: .1, thumb: .1 }, bow); hand(P, i, q * (PALMS.x + clap * .16), 1.40 - wish * .02, .27, PALMS, palms); } a.closed = max(a.closed, wish, bow * .6); balance(P, 1 - palms);
  },
  scythe(P, a) { const c = beat(a.t + a.luck * 2, 2.3), g = c < .32 ? sm(c / .32) : 1 - sm((c - .32) / .68), bunch = 1 - g; stoopDown(P, a, .74, .5); lean(P, 0, 0, 0, lerp(-.30, .25, g)); look(P, -.06, lerp(-.1, .1, g)); feet(P, 1, .19, 0, .20, 0, .15, .1); feet(P, 0, -.18, 0, -.16, .25, .4, .2); shaft(P, lerp(-.44, .10, g), lerp(.30, .15, g), lerp(.66, .60, g), lerp(-.05, -.75, g), lerp(.62, .38, g), -.42, .50 * a.k, null); hand(P, 1, lerp(.14, .22, bunch), .44, .58, { bend: .1, twist: .5, flex: .3, out: .8, curl: .72, thumb: .7, grip: 1, axis: [.1, .95, .25] }); a.use('sickle'); a.hold(1, 'stalks'); balance(P); },
  /** Binding: the cut stalks are gathered up against the knees, a twist of straw goes round, and it is pulled tight. */
  bind(P, a) { const cycle = 4.6, c = beat(a.t + a.luck * 4, cycle) * cycle, wrap = span(c, .9, 1.4, 2.9, 3.3), tug = span(c, 3.0, 3.3, 3.5, 3.9), turn = c * 4.2; stoopDown(P, a, .78, .5); lean(P, tug * -.12, 0, 0, sin(turn) * .05 * wrap); look(P, -.10, 0); for (const i of [0, 1]) { const q = i ? 1 : -1, w = turn + i * PI; hand(P, i, q * lerp(.15, .10 + tug * .10, wrap) + sin(w) * .07 * wrap, .50 + tug * .05, .50 + cos(w) * .08 * wrap, { bend: .1, twist: .7, flex: .25, out: .7, curl: .62, thumb: .6 }); } a.lay('stalks', 0, .30, .52, a.luck * 6, { scale: 1.5 }); balance(P); },
  /** At the drying rack: a bundle comes up from beside the feet, is parted in two and hung astride the bar. Taking it down is the same the other way round. */
  rack(P, a) { base(P, a); const cycle = 5.6, c0 = beat(a.t + a.luck * 5, cycle) * cycle, c = a.act === 'thresh' ? cycle - c0 : c0, up = span(c, 1.0, 2.3, 4.2, 5.3), part1 = span(c, 2.3, 2.8, 4.0, 4.3); stoopDown(P, a, (1 - up) * .72, .4); lean(P, up * .10, up * .05, 0, 0, 0, .3); look(P, lerp(-.05, .06, up), 0); for (const i of [0, 1]) { const q = i ? 1 : -1; hand(P, i, q * (.11 + part1 * .07), lerp(.48, 1.42 + sin(a.t * 9) * .01 * part1, up), lerp(.44, .50, up), { bend: -.1, twist: .9, flex: .2, out: .6, curl: .62, thumb: .7 }); } if (c < 4.1) a.lay('stalks', 0, (P[HAND[0] + 1] + P[HAND[1] + 1]) / 2 - .06, P[HAND[0] + 2] + .03, a.luck * 6, { scale: 1.45 }); balance(P, .8); },
  reach(P, a) {
    if (a.act === 'sip') { a.part += 'sip'; return drinkUp(P, a); } base(P, a); const cycle = 4.2 + a.luck, n = floor(a.t / cycle + a.luck * 3), c = (a.t / cycle + a.luck * 3 - n), i = luck(n, 5) > .35 ? 0 : 1, q = i ? 1 : -1, high = luck(n, 6), g = span(c, .08, .34, .58, .9); if (high > .45) overlay('wipe', a.t * .7, P, [TRUNK, TRUNK + 1, TRUNK + 2, CHEST, CHEST + 1, CHEST + 2], g * .6); lean(P, (1 - high) * .34 * g, (1 - high) * .14 * g, lerp(.30, -.12, high) * g, q * -.14 * g, 0, .5); P[HIP + 1] -= (1 - high) * .07 * g;
    hand(P, i, q * .15, lerp(.82, 1.66, high) + sin(a.t * 2.2) * .015, .54, { bend: -.15, twist: .9, flex: .2, out: .6, curl: .25 + .4 * span(c, .34, .42, .6, .8), thumb: .5 }, g); hand(P, 1 - i, -q * .19, 1.08, .28, { bend: -.1, twist: .8, flex: .2, out: .6, curl: .45 }, .75); balance(P, .9);
  },
  hose(P, a) { base(P, a); const s = sin(a.t * .8 + a.luck * 5); stance(P, .17, .20); P[HIP + 1] -= .05; P[HIP + 2] -= .05; lean(P, .10, .06, -.16, s * .16); const q = a.t * 11; shaft(P, -.13 + s * .05, 1.06 + sin(q) * .003, .16, .06 + s * .10, .24, 1, .02, .36 * a.k, { thumbs: [1, 1] }); a.use('nozzle'); },
  water(P, a) { base(P, a); const s = sin(a.t * .75 + a.luck * 5); lean(P, .16, .10, .22, s * .26); hand(P, 0, -.17 + s * .12, .99, .38, { twist: .3, flex: 0, out: .6, curl: .85, thumb: .8, grip: 1, axis: [0, .15, 1] }); hand(P, 1, .02 + s * .12, .90, .44, { twist: -.2, flex: .1, out: .5, curl: .3, thumb: .3 }); balance(P); a.hold(0, 'can', { pour: .32 }); },
  hurt(P, a) { play('stand', a.t, P); sway(P, a, .4); lean(P, .16, .16, .04); hand(P, 0, -.10, 1.14, .17, { twist: 1.0, flex: .3, out: .8, curl: .3 }); slump(P, a, .6); balance(P); },
  wheels(P, a) {
    play('sitdown', 9, P); const y = .60 * a.k + .05, on = a.pace; P[HIP] = 0; P[HIP + 1] = y; P[HIP + 2] = -.02; P[PELVIS] = -.12; const c = beat(a.wheel, 1), push = c < .45 ? sm(c / .45) : 1 - sm((c - .45) / .55), rec = c > .45 ? sin((c - .45) / .55 * PI) : 0; P[TRUNK] = -.02 + on * (.10 + push * .08); P[CHEST] = .10 + on * .06; P[TRUNK + 1] = P[CHEST + 1] = 0; look(P, .02 - on * .1, noise(a.t * .3, a.luck) * .3 * (1 - on)); for (const i of [0, 1]) { const q = i ? 1 : -1; feet(P, i, q * .11, .09 * a.k, .50, 0, .1, .05); if (on < .98) hand(P, i, q * .13, y + .115, P[HIP + 2] + .25, { bend: -.12, twist: 1.35, flex: .08, out: .55, curl: .28 }); hand(P, i, q * (.31 * a.k + rec * .04), lerp(.665, .585, push) * a.k - rec * .05, (-.05 + lerp(-.14, .20, push)) * a.k, { bend: .05, twist: .25, flex: .2, out: .75, curl: lerp(.75, .4, rec), thumb: .5 }, on); } slump(P, a, .8); a.lay('wheelchair', 0, 0, 0, 0);
  },
  /** Radio gymnastics: everybody does the same thing, nobody at quite the same moment. */
  exercise(P, a) { const t = a.t - a.luck * .4, n = floor(t / 13) % (a.age > 66 ? 3 : 4), c = t % 13, ease = span(c, 0, .7, 12.3, 13); play('stand', t, P); const Q = scratch; if (n === 0) { play('sides', c, Q); } else if (n === 1) { const g = beat(c, 4), up = span(g, .05, .42, .55, .95); play('stand', t, Q); const old = rig; Q[HEAD] -= up * .22; Q[HIP + 1] += up * .01; for (const i of [0, 1]) { const q = i ? 1 : -1, r = up * PI * .97; hand(Q, i, q * (.27 + sin(r) * .42 - up * .14), 1.52 - cos(r) * .60, .06 + sin(r) * .16, { twist: lerp(.5, -.2, up), flex: 0, out: .8, curl: .1 }); } } else if (n === 2) play('twists', c * .9, Q); else play('jacks', c, Q); const k = a.age > 66 ? .72 : 1; for (let i = 0; i < SIZE; i++) P[i] += (Q[i] - P[i]) * ease * (UPPER.includes(i) ? k : 1); if (k < 1) for (const f of FOOT) P[f + 1] = max(P[f + 1], ANKLE); },
  /** Round the cherry on a festival night: step, step, arms up to one side, clap. */
  dance(P, a) {
    const b = a.t * 1.02, bar = floor(b / 4), c = b - bar * 4, side = bar % 2 ? 1 : -1, s1 = span(c, 0, .5, .6, 1.1), s2 = span(c, 1, 1.5, 1.6, 2.1), lift = span(c, .1, 1.3, 1.9, 2.8), clap = span(c, 2.9, 3.15, 3.17, 3.4), near = span(c, 2.5, 2.95, 3.3, 3.7); play('stand', a.t, P); P[HEAD + 1] = 0; P[HIP + 1] -= .025 + .02 * (s1 + s2); P[HIP] = side * (.05 * lift) * -1; P[PELVIS + 1] = side * .14 * lift; lean(P, .02, .02, 0, side * .30 * lift, side * -.05 * lift, .2); look(P, -.04, side * .28 * lift, side * .06 * lift);
    feet(P, side > 0 ? 1 : 0, side * .13, s1 * .07, s1 * .14, s1 * .25, .15); feet(P, side > 0 ? 0 : 1, -side * .13, s2 * .07, s2 * .12, s2 * .25, .15); for (const i of [0, 1]) { const q = i ? 1 : -1, lead = q === side; hand(P, i, lerp(q * .25, side * .20 + q * .15, lift), lerp(1.10, lead ? 1.72 : 1.52, lift), lerp(.24, .30, lift), { bend: -.35 * lift + .1, twist: lerp(.9, .1, lift) + sin(b * PI) * .2, flex: -.1, out: .85, curl: .12, thumb: .2 }); hand(P, i, q * (.03 + (1 - clap) * .13), 1.32, .32, { bend: .1, twist: .1, flex: -.45, out: 1, curl: .06, thumb: .1 }, near); }
  },
  play(P, a) { const n = floor(a.t / 4.6 + a.luck * 4), g = floor(luck(n, a.luck * 7) * 4); a.part = g; if (g === 0) play('jacks', a.t, P); else if (g === 1) { squat(P, a); const s = sin(a.t * 2.4 + a.luck * 5); lean(P, .06, .05, .12, s * .1); hand(P, 0, -.05 + s * .10, .16, .34, { bend: .1, twist: 1.1, flex: .2, out: .5, curl: .45, thumb: .5 }); hand(P, 1, .17, .42, .16, { twist: 1.2, flex: .1, out: .6, curl: .3 }); } else if (g === 2) { play('wave', (a.t * .9) % 2, P); } else { play('talk1', a.t * 1.15 + a.luck * 9, P); sway(P, a, 1.4); } a.smile = max(a.smile, .6); },
};
const { exp } = Math;
POSES.sleep = POSES.floor;
/** At a tap: fill the cup, drink with the head going back, lower it again. */
function drinkUp(P, a) {
  play('stand', a.t, P); const c = min(a.since, 9) * 1.0, low = span(c, .1, .9, 1.7, 2.4), up = span(c, 1.9, 2.8, 4.6, 5.5), tip = span(c, 2.7, 3.4, 4.3, 4.9); overlay('sip', lerp(1.2, 3.6, up), P, [TRUNK, CHEST, TRUNK + 1, CHEST + 1], .5 * up); lean(P, low * .28, low * .1, low * .22, low * -.1, 0, .3); P[HEAD] = lerp(P[HEAD], -.02 - tip * .42, up); P[HEAD + 1] = 0; const gulp = tip * max(0, sin(c * 7)) * .02; P[HEAD] += gulp; a.jaw = max(a.jaw, tip * .2); a.round = max(a.round, tip * .8); a.swallow = max(a.swallow, tip); const m = mouthOf(P, a, w), h = 1 - max(low, up);
  hand(P, 0, lerp(-.02, 0, up) - h * .1, lerp(lerp(1.10, 1.0, low), m.y - .038, up), lerp(lerp(.26, .52, low), m.z + .034, up), { ...EAT, twist: .1, flex: .1, curl: .50, thumb: .55, grip: 1, axis: [0, cos(tip * 1.0), -sin(tip * 1.0)] }); a.hold(0, 'cup', { up: -.035 }); balance(P, .8);
}
function seatPlay(P, a) { if (a.game === 'onigiri') { sit(P, a); for (const i of [0, 1]) lap(P, a, i); eatOnigiri(P, a, a.luck > .8 ? 1 : 0); } else if (a.game === 'tea') { sit(P, a); sipTea(P, a, 0); } else sit(P, a); }
function floorPlay(P, a) {
  if (a.game === 'net') { kneel(P, a); lean(P, .14, .16, .18); const c = beat(a.t + a.luck, 1.9), pull = span(c, .15, .5, .6, .95); hand(P, 1, .07, .50, .30, { twist: .2, flex: .3, out: .8, curl: .6, thumb: .6 }); hand(P, 0, lerp(.0, -.24, pull), lerp(.48, .64, pull), lerp(.34, .38, pull), { twist: .4, flex: .2, out: .8, curl: .62, thumb: .7 }); a.lay('net', .02, .20, .30, 0); return; }
  kneel(P, a); if (a.eats) eatBowl(P, a); else if (a.game === 'tea') sipTea(P, a, 0);
}

// ── Meeting people ───────────────────────────────────────────────────────────
export function greet(P, a) {
  const c = clamp(a.greet), hold = P.slice(); if (a.age > 50 || a.luck > .45 || a.p.wheels) { const g = span(c, .06, .34, .50, .86), deep = a.age > 60 ? .62 : .42; stand(P, a); lean(P, g * deep, g * .10, g * .10, 0, 0, .55); P[HIP + 2] -= g * .07; for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .12, .86, .17, { twist: 1.2, flex: 0, out: .4, curl: .12, thumb: .1 }, g * .85); } else { stand(P, a); overlay('wave', c * 2.05, P, ARMS[0].concat([HEAD, HEAD + 2, TRUNK + 2, CHEST + 2]), span(c, .02, .2, .8, .98)); const g = span(c, .02, .2, .8, .98); P[HAND[0]] -= .15 * g; P[HAND[0] + 2] -= .06 * g; }
  a.smile = max(a.smile, span(c, .05, .2, .8, 1)); return hold;
}
/** Which gestures go with someone's talk: two captured speakers, either way round, livelier or calmer by nature. */
export function gesture(P, a, strength, seat = false) {
  const n = floor(a.t / 11 + a.luck * 7), name = ['talk1', 'talk2'][floor(luck(n, a.luck * 5) * 2)], flip = luck(n, a.luck * 3) > .5, Q = scratch, c = clip(name); a.part += 'g' + n; play(name, a.t * (.85 + a.luck * .2) + luck(n, 9) * c.seconds, Q); if (flip) mirror(Q); if (seat) { const dy = P[HIP + 1] - Q[HIP + 1], dz = P[HIP + 2] - Q[HIP + 2]; for (const h of HAND) { Q[h + 1] += dy + .05; Q[h + 2] += dz + .06; } }
  for (const i of [0, 1]) { const h = HAND[i]; Q[h] = lerp(Q[h], (i ? 1 : -1) * .20, .35); Q[h + 1] = min(Q[h + 1], P[HIP + 1] + .56); if (seat) { Q[h + 1] = max(Q[h + 1], P[HIP + 1] + .16); Q[h + 2] = max(Q[h + 2], P[HIP + 2] + .16); } for (const k of ARMS[i]) P[k] += (Q[k] - P[k]) * strength; } for (const [k, q] of [[TRUNK + 1, .35], [CHEST + 1, .35], [TRUNK + 2, .3], [HEAD, .35], [HEAD + 1, .25], [HEAD + 2, .5]]) P[k] += Q[k] * q * strength;
}

// ── Little habits ────────────────────────────────────────────────────────────
// Each lasts a moment and lies over whatever else the body is doing. `u` runs from 0 to 1.
const toFace = (P, a, i, x, y, z, k, more) => { onHead(P, a, x, y, z, w); hand(P, i, w.x, w.y, w.z, { ...EAT, twist: .7, flex: .35, bend: .1, curl: .45, thumb: .5, ...more }, k); };
export const FIDGETS = {
  yawn: { seconds: 4.2, seat: true, do(P, a, u) { const g = span(u, .05, .28, .62, .92); lean(P, -.06 * g, -.10 * g, -.20 * g); toFace(P, a, a.lefty, (a.lefty ? 1 : -1) * .035, 1.735, .175, g, { twist: .9, flex: .55, curl: .15 }); a.jaw = max(a.jaw, span(u, .15, .38, .55, .75)); a.closed = max(a.closed, span(u, .2, .4, .62, .78)); a.round = max(a.round, g * .4); } },
  stretch: { seconds: 5.2, do(P, a, u) { overlay('stretch', u * 5.4, P, UPPER, span(u, .02, .2, .75, .97) * .9); a.jaw = max(a.jaw, span(u, .3, .4, .5, .6) * .5); a.closed = max(a.closed, span(u, .25, .35, .55, .65)); } },
  nose: { seconds: 2.4, seat: true, do(P, a, u) { const g = span(u, .02, .3, .68, .98); toFace(P, a, a.lefty, (a.lefty ? 1 : -1) * .012, 1.79 + sin(u * 34) * .004 * g, .185, g, { twist: .8, flex: .6, curl: .55 }); P[HEAD] += g * .06; } },
  scratch: { seconds: 3, seat: true, do(P, a, u) { const g = span(u, .02, .28, .72, .98), i = a.lefty, q = i ? 1 : -1; toFace(P, a, i, q * .150, 1.845 + sin(u * 44) * .008 * g, .015, g, { twist: .2, flex: 1.0, bend: -.1, out: 1.1, curl: .35 }); P[HEAD + 2] += q * -.10 * g; P[HEAD] += .08 * g; } },
  neck: { seconds: 4, seat: true, do(P, a, u) { const g = span(u, .02, .26, .74, .98), i = a.lefty, q = i ? 1 : -1; toFace(P, a, i, q * .075, 1.62 + sin(u * 22) * .02 * g, -.105, g, { twist: -.3, flex: .7, out: 1.2, py: .4, curl: .3 }); P[HEAD + 2] += sin(u * 11) * .12 * g; P[HEAD] += .12 * g; a.closed = max(a.closed, g * .5); } },
  brow: { seconds: 2.6, seat: true, do(P, a, u) { const g = span(u, .02, .3, .7, .98), i = a.lefty, q = i ? 1 : -1; toFace(P, a, i, lerp(q * .02, q * .10, sm((u - .3) / .4)), 1.862, .165, g, { twist: -.3, flex: .1, bend: .3, out: 1, curl: .25 }); P[HEAD] += .08 * g; a.closed = max(a.closed, g * .7); } },
  collar: { seconds: 2.8, seat: true, do(P, a, u) { const g = span(u, .02, .3, .7, .98), i = a.lefty, q = i ? 1 : -1; hand(P, i, q * .035, rig.spine(P).neck.y - .075 + sin(u * 26) * .008, rig.state.neck.z + .150, { twist: .9, flex: .5, out: .9, curl: .55, thumb: .7 }, g); P[HEAD] -= .08 * g; P[HEAD + 2] += sin(u * 14) * .06 * g; } },
  hem: { seconds: 3, do(P, a, u) { const g = span(u, .02, .3, .75, .98); for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .17, 1.06 - span(u, .35, .42, .5, .6) * .05, .13, { twist: 1.1, flex: .4, out: .7, curl: .62, thumb: .7 }, g); P[HEAD] += .32 * g; } },
  watch: { seconds: 4.2, do(P, a, u) { overlay('watch', u * 4.3, P, [TRUNK, TRUNK + 1, TRUNK + 2, HEAD, HEAD + 1, HEAD + 2, CHEST, CHEST + 1, CHEST + 2], span(u, .05, .25, .75, .95)); } },
  shift: { seconds: 5, seat: true, do(P, a, u) { const g = span(u, .1, .35, .6, .95); if (!a.seat) { P[HIP + 1] += .012 * g; lean(P, -.03 * g, -.05 * g, 0); P[SHRUG[0]] += .035 * span(u, .1, .3, .35, .6); P[SHRUG[1]] += .035 * span(u, .1, .3, .35, .6); return; } const k = sin(u * PI) ** 2; P[HIP + 1] += .02 * span(u, .1, .25, .3, .45); lean(P, .16 * k, .03 * k, -.05 * k); } },
  shiver: { seconds: 3.4, seat: true, do(P, a, u) { const g = span(u, .02, .25, .8, .98), dy = P[HIP + 1] - 1.05, dz = P[HIP + 2]; overlay('folded', 1.2 + sin(u * 34) * .05, scratch2, ALL, 1); for (const i of [0, 1]) { const h = HAND[i]; scratch2[h + 1] += dy + sin(u * 62 + i * 2.4) * .014; scratch2[h + 2] += dz; for (const k of ARMS[i]) P[k] += (scratch2[k] - P[k]) * g; P[SHRUG[i]] += .04 * g; } P[HEAD] += .10 * g + sin(u * 90) * .006 * g; P[CHEST] += .08 * g; } },
  breath: { seconds: 3.6, seat: true, do(P, a, u) { const g = span(u, .02, .22, .8, .98); for (const i of [0, 1]) { const q = i ? 1 : -1; onHead(P, a, q * .030, 1.745, .165, w); hand(P, i, w.x, w.y, w.z + sin(u * 40) * .006 * q, { ...EAT, twist: .05, flex: .30, curl: .34, thumb: .3, grip: 1, axis: [-q * .25, .55, -.8] }, g); } a.round = max(a.round, g); a.jaw = max(a.jaw, g * .12); P[HEAD] += .10 * g; } },
  shade: { seconds: 4.4, do(P, a, u) { const g = span(u, .02, .2, .78, .98), i = a.lefty, q = i ? 1 : -1; toFace(P, a, i, q * .055, 1.915, .160, g, { twist: 1.5, flex: .1, bend: 0, out: 1.1, curl: .1 }); P[HEAD] -= .10 * g; P[HEAD + 1] += sin(u * 5) * .3 * g; } },
};
/** What the arms do while carrying something, laid over any way of walking or standing. */
export const LOADS = {
  crate(P, a) { lean(P, -.06, -.02, .04, 0, 0, 0); for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .285 * a.k * .88, 1.05, .36, { bend: -.1, twist: -.3, flex: .1, out: .45, curl: .5, thumb: .4 }); a.lay('crate', 0, 1.03, .38, 0); a.lay('heap', 0, 1.03, .38, 0, { produce: true }); },
  basket(P, a) { hand(P, 0, -.34, .97 + P[HAND[0] + 2] * .05, .06 + P[HAND[0] + 2] * .25, { twist: .4, flex: 0, out: .5, curl: .9, thumb: .8 }, .9); lean(P, 0, 0, 0, 0, .07, .2); a.hold(0, 'basket', { hang: .02 }); },
  bag(P, a) { hand(P, 0, -.29, .93 + abs(P[HAND[0] + 2]) * .03, .04 + P[HAND[0] + 2] * .35, { twist: .5, flex: 0, out: .45, curl: .92, thumb: .8 }, .85); lean(P, 0, 0, 0, 0, .04, .2); a.hold(0, 'bag', { hang: 0, turn: PI / 2 }); },
  churn(P, a) { hand(P, 0, -.37, .92, .03 + P[HAND[0] + 2] * .15, { twist: .5, flex: 0, out: .4, curl: .95, thumb: .85 }, .95); lean(P, 0, .02, 0, 0, .15, .2); P[HAND[1]] += .06; P[SHRUG[1]] += .02; a.hold(0, 'churn', { hang: 0 }); },
  logs(P, a) { lean(P, .05, .05, 0, 0, .06, .1); P[HEAD + 2] -= .16; hand(P, 0, -.32, 1.70, .20, { bend: -.2, twist: .3, flex: .2, out: .9, py: .2, curl: .55, thumb: .5 }); a.lay('logs', -.305, 1.715, .02, 0); },
  cart(P, a) { lean(P, .08 + .12 * a.pace, .04, -.10 * a.pace, 0, 0, .1); for (const i of [0, 1]) hand(P, i, (i ? 1 : -1) * .22 * a.k, .955 * a.k, .30, { twist: 1.2, flex: 0, out: .5, curl: .88, thumb: .7, grip: 1, axis: [i ? -1 : 1, 0, 0] }); a.lay('cart', 0, 0, .30 + .02 * a.k, 0); a.lay('load', 0, 0, .30 + .02 * a.k, 0, { produce: true }); },
  cane(P, a) { const u = a.phase - floor(a.phase), on = a.pace, c = beat(u + .50, 1), plant = c < .62, z = lerp(.13, plant ? lerp(.30, -.20, c / .62) : lerp(-.20, .30, sm((c - .62) / .38)), on), y = plant ? 0 : sin((c - .62) / .38 * PI) * .06 * on, long = .86 * min(1, a.size * 1.12) * a.k; const x = -.265, top = clamp(P[HAND[0] + 2] * .5 + .15, .05, .30); shaft(P, x - .02, y + .005, z, .03, 1, (top - z) / long * .9, long * .985, null); hand(P, 0, P[HAND[0]], P[HAND[0] + 1], P[HAND[0] + 2], { twist: 1.0, flex: 0, out: .5, curl: .72, thumb: .6, grip: 1, axis: [.1, 0, 1] }); a.use('cane', { scale: min(1, a.size * 1.12) }); },
  umbrella(P, a) { const s = noise(a.t * .8, a.luck) * .02; shaft(P, -.17, 1.13 + s, .22, .06 + s, 1, -.10, .05, null); P[HAND[0] + 6] = .55; a.use('umbrella', { scale: a.kid ? .82 : 1 }); },
  lantern(P, a) { hand(P, 0, -.23, 1.02 + sin(a.phase * 4 * PI) * .008, .30, { bend: .1, twist: .4, flex: 0, out: .5, curl: .85, thumb: .7 }); a.hold(0, 'lantern', { hang: 0 }); },
};
export { beat, luck, noise, hand as put, haft, shaft, base, squat, stoopDown, lap, take };
