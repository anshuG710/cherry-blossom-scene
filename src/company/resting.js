// Sitting down wherever one likes: on a log by the fire, on a bench in the village, at the end of the pier with the feet over
// the water, or simply in the grass. The pose is listener.js's; here is found where, how high and which way.
import * as THREE from 'three';
import { ground } from '../landscape.js';
import { hearth, byHearth } from '../places.js';
import { logs, walkHeight, canWalk, onPier } from '../navigation.js';
import { pier, parkBenches } from '../village/plan.js';

const { smoothstep: rise } = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LOG = .36, BENCH = .458, REACH = 1.7;                      // how high one sits, in metres, and from how far away a seat is noticed
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** Every place with a seat: where one sits, which way one looks, and `from`, where one stands before sitting down. */
export const seats = [
  ...logs.flatMap(({ at: [left, front], along }) => [-.34, .34].map(o => {
    const l = left + Math.cos(along) * o, f = front - Math.sin(along) * o, p = byHearth(l, f), across = along ? hearth.yaw + Math.PI / 2 : hearth.yaw, fire = Math.atan2(hearth.x - p.x, hearth.z - p.z);
    return { ...p, yaw: across + Math.atan2(Math.sin(fire - across), Math.cos(fire - across)) * .5, high: LOG, log: true, from: byHearth(l + (along ? .56 : 0), f + (along ? 0 : .56)) };
  })),
  ...parkBenches.flatMap(b => [-.42, .42].map(o => { const s = Math.sin(b.angle), c = Math.cos(b.angle), x = b.x + c * o - s * .08, z = b.z - s * o - c * .08; return { x, z, yaw: b.angle, high: BENCH, log: false, from: { x: x + s * .72, z: z + c * .72 } }; })),
];
/** Where feet land on getting up from a garden bench: straight ahead, or a little to the side where a wall or the water is too close. */
export function upFrom(bench, offset) {
  const c = Math.cos(bench.angle), d = Math.sin(bench.angle), at = (x, z) => ({ x: bench.x + x * c + z * d, z: bench.z - x * d + z * c }), side = Math.sign(offset) || 1;
  for (const front of [1.6, 1.3, 1.05]) for (const by of [0, -.35, -.7, .35]) { const p = at(offset + by * side, front); if (canWalk(p.x, p.z)) return p; } return at(offset, 1.6);
}
/** Where somebody standing at `p`, looking towards `yaw`, sits down. `taken` are people who already sit there. */
export function seatNear(p, yaw, taken = [], reach = REACH) {
  const free = s => taken.every(o => flat(o, s) > .5), near = seats.filter(s => (flat(p, s) < reach || flat(p, s.from) < reach * .6) && free(s) && canWalk(s.from.x, s.from.z)).sort((a, b) => flat(p, a) - flat(p, b))[0];
  if (near) return { ...near, hang: false };
  // Feet over the edge of the pier, looking out.
  if (onPier(p.x, p.z)) {
    const edges = [[pier.end - p.x, { x: pier.end - .10, z: p.z, yaw: Math.PI / 2 }], [pier.z + pier.half - p.z, { x: p.x, z: pier.z + pier.half - .10, yaw: 0 }], [p.z - pier.z + pier.half, { x: p.x, z: pier.z - pier.half + .10, yaw: Math.PI }]].sort((a, b) => a[0] - b[0]), [far, edge] = edges[0]; if (far < 1.1 && free(edge) && walkHeight(edge.x, edge.z) - ground(edge.x + Math.sin(edge.yaw) * .5, edge.z + Math.cos(edge.yaw) * .5) > .3) return { ...edge, high: 0, hang: true, from: { x: p.x, z: p.z } };
  }
  const warm = Math.hypot(p.x - hearth.x, p.z - hearth.z) < 3.2; return { x: p.x, z: p.z, yaw: warm ? Math.atan2(hearth.x - p.x, hearth.z - p.z) : yaw, high: 0, hang: false, from: { x: p.x, z: p.z } };
}

export function makeResting({ avatar, walking, camera, controls, taken = () => [], begin = () => {}, risen = () => {}, say = () => {} }) {
  let spot = null, k = 0, up = false, style = 0, pending = false, low = 0; const from = V(), to = V(), last = V(), c = V(); let turned = 0;
  const root = avatar.root, floor = (x, z) => { root.localToWorld(c.set(x, 0, z)); return walkHeight(c.x, c.z) - root.position.y; };
  function down(at) {
    walking.set(false); controls.maxDistance = 18; spot = at; k = 0; up = false; low = 0; from.copy(root.position); turned = root.rotation.y; to.set(at.x, at.high > .2 ? ground(at.x, at.z) : walkHeight(at.x, at.z), at.z); style = at.style ?? (Math.random() < .5 ? 0 : 1); pending = false; 
  }
  return {
    get active() { return !!spot && !up || pending; }, get seated() { return !!spot && !up; }, get busy() { return !!spot || pending; }, get spot() { return spot; },
    /** Down at `where`, or at the best place within a step or two. A seat a little way off is walked to first. */
    sit(where = null) {
      if (spot && !up) return; begin(); const p = root.position, at = where ?? seatNear(p, root.rotation.y, taken()); if (!at.from) at.from = { x: at.x, z: at.z };
      if (flat(p, at.from) < .35) return down(at); pending = true; if (!walking.goTo(at.from, () => down(at))) { pending = false; if (where) say('There is no way to that place from here.'); else down({ ...at, x: p.x, z: p.z, high: 0, hang: false, yaw: root.rotation.y, from: { x: p.x, z: p.z } }); }
    },
    /** On their feet again, where they stood before. `at once` when they are about to do something else. */
    stand(atOnce = false) { if (pending) { pending = false; if (walking.pending) walking.goTo(null); } if (!spot || up && !atOnce) return; if (atOnce) { root.position.set(spot.from.x, walkHeight(spot.from.x, spot.from.z), spot.from.z); spot = null; avatar.walk(0, false); } else { up = true; from.set(spot.from.x, walkHeight(spot.from.x, spot.from.z), spot.from.z); } },
    tell: () => spot && !up ? { high: spot.high, hang: spot.hang, style } : null,
    update(dt) {
      if (pending && !walking.pending && !spot) pending = false; if (!spot || !dt) return; last.copy(root.position); k = up ? Math.max(0, k - dt * 2.6) : Math.min(1, k + dt / 1.2); const s = up ? rise(k, 0, 1) : rise(k, 0, .8);
      root.position.lerpVectors(from, to, s); const way = Math.atan2(Math.sin(spot.yaw - turned), Math.cos(spot.yaw - turned)); if (!up) root.rotation.y = turned + way * s; avatar.lounge(k, { high: spot.high, hang: spot.hang, style }, floor);
      // The camera comes along, and down to the height of somebody who sits.
      last.subVectors(root.position, last); const drop = -.42 * s; last.y += drop - low; low = drop; camera.position.add(last); controls.target.add(last); if (up && k <= 0) { spot = null; avatar.walk(0, false); risen(); }
    },
  };
}
