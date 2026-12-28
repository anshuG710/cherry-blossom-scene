// Where people sit. The plan says where a seat is and how high; the first time someone sits there a ray is dropped on it, and on the
// ground before it, so hips and feet meet the wood and the stone that are really there.
import { walkHeight } from '../navigation.js';
const WATER = .19;                                             // the river's level (river.js)

/** Done on the floor: on a mat, a cushion or the bare boards. */
export const FLOOR = new Set(['floor', 'singing', 'madal', 'jhyali', 'read']);
const SITS = new Set(['sit', 'desk', 'milk', 'sleep', ...FLOOR]), { sin, cos, abs } = Math;
/** The seat of whoever is at work or at rest on one, or null: nobody sits on air. */
export function seatOf(p, spots) {
  if (p.wheels || p.hidden || !p.doing || p.moving) return null; const spot = p.spot >= 0 ? spots[p.at]?.spots[p.spot] : null, s = spot?.seat;
  if (s?.ledge) return p.pose === 'fish' || p.pose === 'sit' ? s : FLOOR.has(p.pose) ? inland(s) : null; if (!SITS.has(p.pose)) return null; if (s) return s.floor || !FLOOR.has(p.pose) ? s : null;
  return FLOOR.has(p.pose) && spot ? spot.kneel ??= { x: spot.x - sin(spot.turn) * .22, z: spot.z - cos(spot.turn) * .22, turn: spot.turn, y: walkHeight(spot.x, spot.z), edge: .4, floor: true, ahead: .22, bare: true } : null;
}
/** Kneeling on the boards is done a step back from the water. */
const inland = s => s.kneel ??= { x: s.x - sin(s.turn) * 1.2, z: s.z - cos(s.turn) * 1.2, turn: s.turn, y: s.y, edge: .4, floor: true, ahead: .22, bare: true };
/** How far before the hips the feet stand, in body units: at a veranda always clear of the boards, however small one is. */
export const reach = (s, size = .87) => s.ledge ? -.05 : Math.max((s.ahead ?? .38) / .87, s.solid ? (s.edge + .15) / size : 0);
/** Where someone of this size stands before sitting down, and the way they then face. */
export function before(s, size, out, way = s.turn + (s.swivel ?? 0)) { const d = reach(s, size) * size; out.x = s.x + sin(way) * d; out.z = s.z + cos(way) * d; out.turn = way; return out; }
/** The same seat as the body knows it: body units, seen from where the feet stand (y at the root's height). */
export function sense(s, a) {
  const k = 1 / a.size, y = (s.y - a.y) * k + (s.floor ? 0 : .100), z = -reach(s, a.size), under = s.ledge ? WATER : s.under ?? underFeet(s), floor = (under - a.y) * k, high = y - .612 - floor, hang = !!s.ledge || !s.floor && high > .075;
  return { y, z, floor, hang, swing: s.ledge ? .32 : hang && high > .19 ? a.kid ? .55 : .2 : 0, table: s.table && (s.table - a.y) * k, edge: s.edge * k };
}
const underFeet = s => walkHeight(s.x + sin(s.turn) * .38, s.z + cos(s.turn) * .38);
/** `cast(x, y, z, far)` drops a ray and returns the height it met, or null. Trusted only near what was planned. */
export function probe(s, cast) {
  if (s.felt || s.stool || s.bare) return false; s.felt = true; const top = cast(s.x, s.y + .5, s.z, 1); s.planned = s.y; if (top !== null && abs(top - s.y) < .14) s.y = top;
  if (!s.ledge && !s.floor) { const x = s.x + sin(s.turn) * .42, z = s.z + cos(s.turn) * .42, g = cast(x, s.y - .06, z, 1), plan = underFeet(s); s.under = g !== null && g > plan - .15 && g < s.y - .1 ? g : plan; } return true;
}
