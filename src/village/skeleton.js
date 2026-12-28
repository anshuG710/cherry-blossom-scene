// The villager's bones, and the numbers a pose is made of. The sculpted mesh came with sixteen joints; the chest, the balls of the
// feet, the fingers and the thumbs are added here and find their skin in anatomy.js. Units: the sculpted figure, 1.985 tall.
import { clamp } from './random.js';

const { sin, cos, max, min } = Math;
export const TALL = 1.985, ANKLE = .13, BONES = 27;
export const J = { pelvis: 0, trunk: 1, neck: 2, head: 3, thigh: 4, shin: 6, foot: 8, arm: 10, fore: 12, hand: 14, chest: 16, toe: 17, knuckle: 19, finger: 21, thumb: 23, thumbTip: 25 };
/** Rest points of the added joints; right (x < 0) first, like every pair. */
const both = (x, y, z) => [[-x, y, z], [x, y, z]];
export const EXTRA = [[0, 1.30, -.012], ...both(.116, .030, .142), ...both(.273, .833, .040), ...both(.272, .790, .040), ...both(.267, .903, .060), ...both(.259, .868, .087)];

// ── A pose ───────────────────────────────────────────────────────────────────
// Goals rather than angles: hips xyz · pelvis turn · trunk turn · head turn (against the chest) · two feet (x y z pitch open) · two
// hands (x y z, bend pronation flex, elbow out) · a tool's foot xyz and direction xyz · chest turn (against the trunk) · shoulders
// (up, forward ×2) · toes ×2 · knees out ×2 · finger curl ×2 · thumb ×2 · elbow pole (y z ×2) · grip ×2 (the goal is then the
// middle of the fist, not the wrist) · which way the thumb side of each fist points (xyz ×2, nought where it does not matter).
export const SIZE = 69, HIP = 0, PELVIS = 3, TRUNK = 6, HEAD = 9, FOOT = [12, 17], HAND = [22, 29], TOOL = 36, CHEST = 42, SHRUG = [45, 47], TOE = 49, KNEE = 51, CURL = 53, THUMB = 55, POLE = [57, 59], GRIP = 61, AXIS = [63, 66];
export const lerp = (a, b, t) => a + (b - a) * t, sm = x => { x = clamp(x); return x * x * (3 - 2 * x); }, turnBy = d => Math.atan2(sin(d), cos(d));
/** Everything above the hips, for laying one activity's arms and back over another's legs. */
export const UPPER = [...Array(6).keys()].map(i => 6 + i).concat(Array.from({ length: 14 }, (_, i) => 22 + i), Array.from({ length: 13 }, (_, i) => 36 + i), Array.from({ length: 16 }, (_, i) => 53 + i));
export const ARMS = [0, 1].map(i => [...Array.from({ length: 7 }, (_, k) => HAND[i] + k), SHRUG[i], SHRUG[i] + 1, CURL + i, THUMB + i, POLE[i], POLE[i] + 1, GRIP + i, AXIS[i], AXIS[i] + 1, AXIS[i] + 2]);

/** How high the ankle stands over a pitched sole: rolled up onto the ball at push-off, back onto the heel at heel-strike. */
export const ankleOver = pitch => { const c = cos(pitch), s = sin(pitch); return .128 * c + max(.14 * s, -.055 * s); };

/** Swap right for left. */
export function mirror(P) {
  for (const k of [HIP, PELVIS + 1, PELVIS + 2, TRUNK + 1, TRUNK + 2, HEAD + 1, HEAD + 2, CHEST + 1, CHEST + 2, FOOT[0], FOOT[1], HAND[0], HAND[1], TOOL, TOOL + 3, AXIS[0], AXIS[1]]) P[k] = -P[k];
  const swap = (a, b, n) => { for (let i = 0; i < n; i++) { const v = P[a + i]; P[a + i] = P[b + i]; P[b + i] = v; } }; swap(FOOT[0], FOOT[1], 5); swap(HAND[0], HAND[1], 7); swap(SHRUG[0], SHRUG[1], 2); swap(POLE[0], POLE[1], 2); swap(AXIS[0], AXIS[1], 3); for (const k of [TOE, KNEE, CURL, THUMB, GRIP]) swap(k, k + 1, 1); return P;
}
export const PALM = [.029, -.071, .002];                          // the middle of a closed hand from the wrist: towards the palm, down, towards the thumb
export { clamp, min, max };
