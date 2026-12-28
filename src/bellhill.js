import { bellHill } from './places.js';

// The hill of the hour bell: a wooded spur that runs down from Fuji's skirts and ends in a steep nose above the river. It
// is not in the baked mountains but a curve laid over them, so whoever asks how high the land is gets the same answer:
// the meshes and trees of land.js, the camera, and the sound of the bell, which has to come over the brow.
/** How far the slopes run out from the middle of the top: to the river, to the village, back to the mountains and upstream. */
const REACH = { east: 45, south: 64, west: 86, north: 66 };
/** The stone stairs from the village side: half as wide as `half`, from the edge of the terrace down to the trees. */
export const stairs = { half: 1.35, from: 7.4, to: 57 };
/** The square terrace the tower stands on, half as wide as this, and how far it stands out of the hilltop. */
export const terrace = { half: 5.7, tall: 1 };
/** The tower is drawn a little larger than the measures in belltower.js. */
export const TALL = 1.26;
const S = Math.sin(bellHill.angle), C = Math.cos(bellHill.angle), smooth = (t, a = 0, b = 1) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
/** From the valley to the hill's own axes – `side` to the right and `front` towards the village – and back. */
export const onHill = (x, z) => ({ side: (x - bellHill.x) * C - (z - bellHill.z) * S, front: (x - bellHill.x) * S + (z - bellHill.z) * C });
export const offHill = (side, front) => ({ x: bellHill.x + side * C + front * S, z: bellHill.z - side * S + front * C });
/** Is this the way of the stairs? 1 on them, 0 a few metres to either side. */
const onStairs = (side, front) => front > 0 ? 1 - smooth(Math.abs(side), 2.2, 7) : 0;

/** An even slope with a round shoulder and a foot that runs out gently. */
function slope(t) { const a = .24, b = .42, m = 1 / (1 - (a + b) / 2); return t <= 0 ? 1 : t >= 1 ? 0 : t < a ? 1 - m * t * t / (2 * a) : t < 1 - b ? 1 - m * (t - a / 2) : m * (1 - t) ** 2 / (2 * b); }
/** How much of the hill lies here: 1 on its flat top, 0 beyond its foot. */
export function hillAt(x, z) {
  const dx = x - bellHill.x, dz = z - bellHill.z, r = Math.hypot(dx, dz); if (r <= bellHill.flat) return 1; if (r > 98) return 0; const c = dx / r, s = dz / r, { side, front } = onHill(x, z), wild = 1 - onStairs(side, front), a = Math.atan2(dz, dx);
  const reach = (c > 0 ? REACH.east : REACH.west) * c * c + (s > 0 ? REACH.south : REACH.north) * s * s, ribs = 1 + wild * (.055 * Math.sin(a * 3 + 1.1) + .04 * Math.sin(a * 7 + .4 + r * .03) + .022 * Math.sin(a * 13 + r * .11)); return slope((r - bellHill.flat) / (reach * ribs - bellHill.flat));
}
/** The land with the hill on it. `floor` is how high the baked mountains lie there. */
export function withHill(x, z, floor) {
  const k = hillAt(x, z); if (k <= 0) return floor; const { side, front } = onHill(x, z), rough = k * (1 - k) * 4 * (1 - onStairs(side, front)) * (Math.sin(x * .33 + Math.sin(z * .21) * 1.4) * Math.cos(z * .29) * .7 + Math.sin(x * .71 + z * .53) * .25);
  return floor + (bellHill.top - floor) * k + rough;
}
/** What grows there: 0 grass and stone, 1 forest. The top and the stairs are kept clear. */
export function woodsAt(x, z) { const { side, front } = onHill(x, z), r = Math.hypot(side, front); return smooth(r, 9.5, 14) * (front > 0 ? smooth(Math.abs(side), 2.4, 4.6) : 1); }
/** Where the bell hangs: in the open loft, a dozen metres above the terrace. */
export const bellAt = { x: bellHill.x, y: bellHill.top + terrace.tall + 10.4 * TALL, z: bellHill.z };
