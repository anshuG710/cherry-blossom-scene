// Fish on bamboo skewers round the fire: how one is threaded, planted, turned and brought to the lips. The visitor who cooks and
// every friend at the same fire (company/friend.js) move them with this.
import * as THREE from 'three';
import { build } from './performance.js';
import { ground } from './landscape.js';
import { hearth, atFire, seatYaw } from './places.js';
import { fist, WRIST } from './tackle.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils, UP = V(0, 1, 0);
export const NEAR = .98, RING = .375, STICK = .54, WAVE = .040;       // metres from knee to fire, fire to skewer; a skewer's length; how far the fish is waved on it
const SLOTS = [48, 25, 71, 2, 94].map(d => d * Math.PI / 180);  // from the kneeling visitor's side of the fire, round towards the camera
/** Opposite, the skewers stand the other way round, so that everybody's own stay together. */
export const mirrored = seat => seat === 2 ? -1 : 1;
export const slotAngle = item => SLOTS[item.slot] * mirrored(item.seat) * (item.seat ? .93 : 1), PLENTY = SLOTS.length;
export const BITES = 4, FIRST = 1.25, EACH = 1.15;              // seconds until the first bite, and from one to the next

export function makeSkewers(scene, avatar) {
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0030, .0036, STICK, 6), new THREE.MeshStandardMaterial({ color: '#b08d50', roughness: .7 }), SLOTS.length); sticks.name = 'skewers'; sticks.frustumCulled = false; sticks.castShadow = !build.lite; sticks.visible = false; scene.add(sticks);
  const fingers = new THREE.Mesh(fist(-1, .0075), avatar.skin); fingers.visible = false; fingers.castShadow = !build.lite; scene.add(fingers);
  const a = V(), b = V(), c = V(), d = V(), face = V(), left = V(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), one = V(1, 1, 1);
  const axes = seat => { const yaw = seatYaw(seat); face.set(Math.sin(yaw), 0, Math.cos(yaw)); left.set(face.z, 0, -face.x); };
  /** Where a skewer stands: `k` 0 in both hands, 1 planted by the fire. */
  function plant(item, k) {
    const angle = slotAngle(item), p = atFire(item.seat, Math.sin(angle) * RING, -Math.cos(angle) * RING), inward = a.set(hearth.x - p.x, 0, hearth.z - p.z).normalize(), axis = b.copy(UP).addScaledVector(inward, .30).normalize();
    // The flank that faces the fire is the one that browns.
    const x = c.copy(inward).addScaledVector(axis, -inward.dot(axis)).normalize().applyAxisAngle(axis, item.phi), y = d.crossVectors(axis, x); m.makeBasis(x, y, axis); q.setFromRotationMatrix(m);
    const high = STICK - .06 - .47 * item.body.scale - .012; a.set(p.x, ground(p.x, p.z), p.z).addScaledVector(axis, high); if (k >= 1) { item.body.position.copy(a); item.body.quaternion.copy(q); } else { item.body.position.lerpVectors(item.at, a, k); item.body.position.y += Math.sin(k * Math.PI) * .10; item.body.quaternion.slerpQuaternions(item.held, q, k); }
  }
  /** Out of the pail, `t` seconds after reaching for it: between both hands, belly down, head to the left, while the stick goes through; then to its place. */
  function thread(item, t) {
    if (!item.at0) { item.at0 = item.body.position.clone(); item.held0 = item.body.quaternion.clone(); item.bend0 = item.body.bend; item.at = V(); item.held = new THREE.Quaternion(); }
    axes(item.seat); const k = rise(t, .55, 1.0); avatar.root.localToWorld(a.set(.02, .66, .44)); q.setFromRotationMatrix(m.makeBasis(b.copy(face).negate(), UP, left)); item.at.lerpVectors(item.at0, a, k); item.held.slerpQuaternions(item.held0, q, k); item.body.bend = k < 1 ? lerp(item.bend0, 0, k) || .0001 : -WAVE * rise(t, 1.0, 1.25); item.body.vigour = 1 - k;
    if (t > 1.0) { item.stick = true; item.push = -.40 * (1 - rise(t, 1.0, 1.25)); }
    if (t < 1.35) { item.body.quaternion.copy(item.held); item.body.position.copy(item.at); } else plant(item, rise(t, 1.35, 1.85));
  }
  const bitesAt = t => clamp(Math.floor((t - FIRST) / EACH) + 1, 0, BITES);
  /** From the fire to the lips and back, bite after bite. Held level, its back towards the mouth, the stick in the right hand; returns where that wrist has to be. */
  function lips(mine, t, dt) {
    const s = mine.body.scale, bite = bitesAt(t), since = (t - FIRST) - (bite - 1) * EACH, close = t < .5 ? 0 : t < FIRST ? rise(t, .5, FIRST) : bite >= BITES && since > .3 ? 1 - rise(since, .4, 1.0) : 1 - .55 * Math.sin(clamp(since / EACH, 0, 1) * Math.PI) ** 2;
    if (!mine.start) { mine.start = mine.body.position.clone(); mine.turned = mine.body.quaternion.clone(); mine.near = new THREE.Quaternion(); mine.goal = mine.start.clone(); }
    axes(mine.seat); avatar.mouth(a); const along = c.copy(left).multiplyScalar(.93).addScaledVector(UP, .30).addScaledVector(face, .12).normalize(), back = d.copy(face).multiplyScalar(-.90).addScaledVector(UP, .42), side = b.crossVectors(back, along).normalize(); back.crossVectors(along, side); q.setFromRotationMatrix(m.makeBasis(side, back, along)); mine.near.copy(q);
    const z = (.150 - .125 * Math.min(BITES - 1, t < FIRST ? 0 : since > .5 ? bite : bite - 1)) * s; b.set(0, .055 * s, z).applyQuaternion(mine.near); a.sub(b).addScaledVector(face, .16 * (1 - close)).addScaledVector(UP, -.17 * (1 - close)); mine.goal.lerp(a, 1 - Math.exp(-dt * 11));
    if (t < .45) { if (mine.from) mine.body.position.lerpVectors(mine.from, mine.start, rise(t, 0, .42)); else mine.body.position.copy(mine.start); mine.goal.copy(mine.start); } else { mine.body.position.copy(mine.goal); mine.body.quaternion.slerpQuaternions(mine.turned, mine.near, rise(t, .45, 1.05)); }
    // The fist sits on the bare end of the stick.
    a.set(0, 0, 1).applyQuaternion(mine.body.quaternion); b.copy(mine.body.position).addScaledVector(a, -(STICK - .47 * s - .075)); d.copy(UP).multiplyScalar(-1).addScaledVector(face, -.35); d.addScaledVector(a, -d.dot(a)).normalize(); c.crossVectors(d, a); fingers.quaternion.setFromRotationMatrix(m.makeBasis(c, d, a)); fingers.position.copy(b);
    const grip = t > .40; if (grip !== fingers.visible) { fingers.visible = grip; avatar.grip(grip ? [true, false] : false); }
    return a.copy(WRIST(-1)).applyQuaternion(fingers.quaternion).add(b);
  }
  return {
    sticks, fingers, plant, thread, lips, bitesAt, get holding() { return fingers.visible; },
    letGo() { fingers.visible = false; avatar.grip(false); },
    /** One stick for every fish that is on one. */
    draw(served) {
      sticks.visible = served.some(item => item.stick); if (!sticks.visible) return;
      for (let i = 0; i < SLOTS.length; i++) { const item = served[i]; if (!item?.stick) { sticks.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; } a.set(0, 0, 1).applyQuaternion(item.body.quaternion); q.setFromUnitVectors(UP, a); a.multiplyScalar(.47 * item.body.scale + .012 - STICK / 2 + (item.push ?? 0)).add(item.body.position); sticks.setMatrixAt(i, m.compose(a, q, one)); }
      sticks.instanceMatrix.needsUpdate = true;
    },
    remove() { for (const o of [sticks, fingers]) { o.removeFromParent(); o.geometry.dispose(); } sticks.material.dispose(); sticks.dispose(); },
  };
}
