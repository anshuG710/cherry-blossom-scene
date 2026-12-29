// Fish on bamboo skewers round the fire: how one is seasoned, threaded, planted, turned, brought to the lips and eaten to the bones.
// The visitor who cooks and every friend at the same fire (company/friend.js) move them with this.
import * as THREE from 'three';
import { build } from './performance.js';
import { ground } from './landscape.js';
import { hearth, atFire, seatYaw } from './places.js';
import { fist, WRIST } from './tackle.js';
import { lasts, strewing, heapAt } from './seasoning.js';
import { makeMeal, moment, taste } from './mouthfuls.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils, UP = V(0, 1, 0);
export const NEAR = .98, RING = .375, STICK = .54, WAVE = .040;       // metres from knee to fire, fire to skewer; a skewer's length; how far the fish is waved on it
const SLOTS = [48, 25, 71, 2, 94].map(d => d * Math.PI / 180);  // from the kneeling visitor's side of the fire, round towards the camera
/** Opposite, the skewers stand the other way round, so that everybody's own stay together. */
export const mirrored = seat => seat === 2 ? -1 : 1;
export const slotAngle = item => SLOTS[item.slot] * mirrored(item.seat) * (item.seat ? .93 : 1), PLENTY = SLOTS.length;
const HOLD = 1.0;                                              // seconds after reaching into the pail, with the fish between the hands: the moment to season it
/** Chosen, but not on it yet. */
export const BARE = { on: 0, now: 0, sweep: 1, other: 0 };
/** The time it would be if nobody had stopped to season the fish. */
export const plainTime = (item, t) => t < HOLD ? t : Math.max(HOLD, t - lasts(item.body.mix));

/** `cue(kind, much)` is told what can be heard of it, at the moment it happens, `steam(point)` where some is blown off; `dress` gives everything the air of the valley. */
export function makeSkewers(scene, avatar, { cue = () => {}, steam = () => {}, dress = () => {} } = {}) {
  const sticks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.0030, .0036, STICK, 6), new THREE.MeshStandardMaterial({ color: '#b08d50', roughness: .7 }), SLOTS.length); sticks.name = 'skewers'; sticks.frustumCulled = false; sticks.castShadow = !build.lite; sticks.visible = false; scene.add(sticks);
  const fingers = new THREE.Mesh(fist(-1, .0075), avatar.skin); fingers.visible = false; fingers.castShadow = !build.lite; scene.add(fingers); dress(sticks); dress(fingers); const crumbs = makeCrumbs(scene, dress);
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
  // ── Seasoning ──
  const hold = on => { if (on !== fingers.visible) { fingers.visible = on; avatar.grip(on ? [true, false] : false); } }, local = (point, into) => avatar.root.worldToLocal(into.copy(point));
  const hands = [true, true], strewn = {}, over = V(), way = V(), basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)), roll = new THREE.Quaternion(), LONG = V(0, 0, 1);
  // A hand is modelled hanging down, its palm to the thigh. Right: flat on the fish, fingers forward. Left: lying open in the lap, and before the mouth, fingers across.
  const REST = V(-.48, .10, -.87).normalize(), FLAT = basis(V(0, -1, 0), REST.clone().setY(0).normalize(), V(0, -1, 0).cross(REST.clone().setY(0).normalize())), LAP = basis(V(0, -1, 0), V(0, 0, -1), V(1, 0, 0)), WIPE = basis(V(0, 0, 1), V(.78, -.625, 0).normalize(), V(.625, .78, 0).normalize()), wiping = new THREE.Quaternion();
  /**
   * `t` seconds after reaching into the pail the fish lies on the left palm, and the right hand goes to and fro between the board
   * and the fish: pinches strewn from the fingers, lemon squeezed, garlic and turmeric rubbed in, then the other flank. Sets where
   * both wrists want to be; false as soon as there is nothing more to do.
   */
  function season(item, t, dt, want) {
    const { body } = item, s = body.scale, u = t - HOLD; if (u < 0 || u >= lasts(body.mix)) { if (body.strewn && u > 0) { body.strewn = null; item.stroke = ''; hold(false); crumbs.wedge(null); hands[0] = true; } else if (u < 0 && body.mix) body.strewn = BARE; return false; }
    const w = strewing(body.mix, u, strewn); body.strewn = w; axes(item.seat); body.quaternion.multiply(roll.setFromAxisAngle(LONG, w.roll * Math.PI / 2)); body.position.y -= .006 * w.press; const thick = .060 * s, rubs = w.by === 'rub' && w.dip < .5;
    way.copy(body.position).addScaledVector(left, lerp(.34, -.36, w.along + (rubs ? .07 * Math.sin(u * 21) * w.press : 0)) * s); local(body.position, a); want[1].set(a.x + .050, a.y - thick - .040, a.z - .115);
    if (rubs) { hold(false); hands[0] = FLAT; local(way, a); want[0].set(a.x, a.y + thick + .040 - .012 * w.press, a.z).addScaledVector(REST, .088); }
    else {
      // The closed hand over it, shaking a little, and down to the heap it takes the next pinch from.
      const strews = w.dip < .05 ? 1 : 0; over.copy(way).addScaledVector(UP, thick + .095 + .007 * Math.sin(u * 47) * strews).addScaledVector(face, .010 * Math.sin(u * 39) * strews); avatar.root.localToWorld(heapAt(w.spice, b)); b.y += .030; over.lerp(b, w.dip).addScaledVector(UP, .05 * Math.sin(w.dip * Math.PI));
      if (!fingers.visible) fingers.position.copy(avatar.root.localToWorld(b.copy(want[0]))).addScaledVector(UP, -.076); hold(true); hands[0] = false; fingers.position.lerp(over, 1 - Math.exp(-dt * 22)); fingers.quaternion.setFromRotationMatrix(m.makeBasis(left, UP, face)).multiply(roll.setFromAxisAngle(c.set(1, 0, 0), -.25 - .3 * w.dip));
      a.copy(WRIST(-1)).applyQuaternion(fingers.quaternion).add(fingers.position); local(a, want[0]);
    }
    const falls = w.dip < .05 && w.sweep > .02 && w.sweep < .97 && !rubs; crumbs.wedge(w.by === 'squeeze' && w.dip < .6 ? fingers : null);
    if (falls) crumbs.shed(b.copy(fingers.position).addScaledVector(UP, -.040), w.spice.tint, dt * (w.by === 'squeeze' ? 45 : 110), { spread: .013, size: w.by === 'squeeze' ? .0026 : w.spice.name === 'chilli' ? .0021 : .0015, floor: body.position.y + thick * .6 });
    const stroke = w.dip < .3 ? `${w.by}/${w.other > 0 ? 'other' : w.now}` : ''; if (stroke && stroke !== item.stroke) cue({ strew: 'strew', squeeze: 'squeeze', rub: 'rub' }[w.by], w.other > 0 ? .7 : 1); item.stroke = stroke || item.stroke; return w;
  }

  // ── Eating ──
  let hanging = 0; const bite = {}, near = new THREE.Quaternion(), lap = new THREE.Quaternion(), goal = V(), lay = V();
  /** What this fish will be like to eat. Friends come to the same answer from the same fish. */
  function mealOf(item) { const { body } = item; return item.meal ??= body.meal = makeMeal({ kind: body.species, length: body.length, slot: item.slot, mix: body.mix }); }
  /**
   * From the fire to the lips, bite after bite, and in the end what is left of it into the flames. Its back is to the mouth first and
   * then its belly, the stick in the right hand; the left wipes the mouth. Sets both wrists and the face, and returns the moment (mouthfuls.js).
   */
  function feast(mine, t, dt, want) {
    const { body } = mine, s = body.scale, meal = mealOf(mine), like = mine.like ??= taste(body), k = moment(meal, t, like, bite); body.bites = k.bites;
    if (!mine.start) { mine.start = body.position.clone(); mine.turned = body.quaternion.clone(); mine.goal = mine.start.clone(); mine.heard = t; mine.pose = mine.turned.clone(); }
    axes(mine.seat); avatar.mouth(goal); const turned = k.roll * Math.PI, z = k.target.z * s, high = lerp(.050, .084, rise(k.target.z, -.36, -.06)), deep = (k.target.back ? 1 : -1) * (high - .044 * k.sink) * s;
    // Before the lips it lies nearly level, a flank up; in the lap the stick stands steeper, and one can see how much is left.
    c.copy(left).multiplyScalar(.93).addScaledVector(UP, .30).addScaledVector(face, -.24).normalize(); d.copy(face).multiplyScalar(-.90).addScaledVector(UP, .42); b.crossVectors(d, c).normalize(); d.crossVectors(c, b); near.setFromRotationMatrix(m.makeBasis(b, d, c));
    c.copy(left).multiplyScalar(.62).addScaledVector(UP, .66).addScaledVector(face, .30).normalize(); d.copy(face).multiplyScalar(-.42).addScaledVector(UP, .62).addScaledVector(left, -.62); b.crossVectors(d, c).normalize(); d.crossVectors(c, b); lap.setFromRotationMatrix(m.makeBasis(b, d, c));
    const come = rise(k.near, .1, .9); q.copy(lap).slerp(near, come).multiply(roll.setFromAxisAngle(LONG, turned));
    lay.set(0, deep, z).applyQuaternion(q); goal.sub(lay).addScaledVector(face, .055 * k.tug + .004 * Math.sin(t * 31) * k.tug); avatar.root.localToWorld(lay.set(-.01, .80, .39)); goal.lerp(lay, 1 - k.near).addScaledVector(face, .045 * Math.sin(k.near * Math.PI)); if (k.near < .7) goal.y += .006 * Math.sin(t * 1.3);
    if (k.drop > 0) { const p = atFire(mine.seat, .06, -.20), y = ground(p.x, p.z); lay.set(lerp(p.x, hearth.x, rise(k.drop, .7, 1)), y + lerp(.30, .09, rise(k.drop, .72, 1)), lerp(p.z, hearth.z, rise(k.drop, .7, 1))); goal.lerp(lay, rise(k.drop, 0, .75)); }
    mine.goal.lerp(goal, 1 - Math.exp(-dt * (t < 1.4 ? 11 : 20)));
    if (t < .45) { if (mine.from) body.position.lerpVectors(mine.from, mine.start, rise(t, 0, .42)); else body.position.copy(mine.start); mine.goal.copy(mine.start); mine.pose.copy(mine.turned); } else { body.position.copy(mine.goal); mine.pose.slerp(q, 1 - Math.exp(-dt * (t < 1.4 ? 7 : 12))); body.quaternion.copy(mine.pose); }
    // The fist sits on the bare end of the stick, until it lets go over the fire.
    a.set(0, 0, 1).applyQuaternion(body.quaternion); b.copy(body.position).addScaledVector(a, -(STICK - .47 * s - .075)); d.copy(UP).multiplyScalar(-1).addScaledVector(face, -.35); d.addScaledVector(a, -d.dot(a)).normalize(); c.crossVectors(d, a); const lets = k.drop > .72;
    hold(t > .40 && !lets); hands[0] = !fingers.visible; if (!lets) { fingers.quaternion.setFromRotationMatrix(m.makeBasis(c, d, a)); fingers.position.copy(b); local(a.copy(WRIST(-1)).applyQuaternion(fingers.quaternion).add(b), want[0]); }
    // The back of the hand and the fingers once across the lips.
    if (k.wipe > .001) { avatar.mouth(b); local(b, a); a.x += lerp(.125, .045, k.across); a.y -= .084; a.z += .032; want[1].lerp(a, k.wipe); wiping.copy(LAP).slerp(WIPE, k.wipe); hands[1] = wiping; } else hands[1] = true; hanging = k.wipe;
    const low = k.gaze === 'fish' ? .62 : k.gaze === 'fire' ? .30 : 0; avatar.feel({ ...k, open: like.off > .5 ? .60 : .68, eyeY: lerp(.55, low, k.heed), still: Math.max(.35, k.near) });
    if (k.blow > .2 && Math.random() < dt * 9) steam(a.copy(body.position).addScaledVector(face, .02));
    if (t - mine.heard < .3) for (const e of meal.events) if (e.at > mine.heard && e.at <= t) { cue(e.kind, e.much); if (e.kind === 'bite') { avatar.mouth(b); crumbs.shed(b, '#d9c39c', 5 * e.much + 1, { spread: .02, size: .0032, floor: avatar.root.position.y + .1 }); } } mine.heard = t; return k;
  }
  return {
    sticks, fingers, hands, plant, thread, season, feast, mealOf, crumbs, get hang() { return hanging; }, get holding() { return fingers.visible; },
    letGo() { fingers.visible = false; hanging = 0; hands[0] = hands[1] = true; crumbs.wedge(null); avatar.grip(false); },
    /** One stick for every fish that is on one. */
    draw(served) {
      sticks.visible = served.some(item => item.stick); if (!sticks.visible) return;
      for (let i = 0; i < SLOTS.length; i++) { const item = served[i]; if (!item?.stick) { sticks.setMatrixAt(i, m.makeScale(0, 0, 0)); continue; } a.set(0, 0, 1).applyQuaternion(item.body.quaternion); q.setFromUnitVectors(UP, a); a.multiplyScalar(.47 * item.body.scale + .012 - STICK / 2 + (item.push ?? 0)).add(item.body.position); sticks.setMatrixAt(i, m.compose(a, q, one)); }
      sticks.instanceMatrix.needsUpdate = true;
    },
    remove() { crumbs.remove(); for (const o of [sticks, fingers]) { o.removeFromParent(); o.geometry.dispose(); } sticks.material.dispose(); sticks.dispose(); },
  };
}

/** What falls from the fingers and the lips: grains, drops and flakes, forty at the most, drawn only while they fall. And half a lemon for whoever squeezes one. */
function makeCrumbs(scene, dress) {
  const MOST = 40, falling = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), size = V(), tint = new THREE.Color(); let mesh = null, half = null, due = 0;
  function make() { mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .7 }), MOST); mesh.name = 'crumbs'; mesh.frustumCulled = false; mesh.count = 0; mesh.setColorAt(0, tint); dress(mesh); scene.add(mesh); }
  return {
    /** `many` may be a fraction: it adds up from call to call. */
    shed(from, color, many, { spread = .01, size = .002, floor = 0 } = {}) { if (!mesh) make(); for (due += many; due >= 1; due--) { if (falling.length >= MOST) { due = 0; return; } falling.push({ p: from.clone().add(V((Math.random() - .5) * 2 * spread, (Math.random() - .5) * spread, (Math.random() - .5) * 2 * spread)), v: V((Math.random() - .5) * .10, -.15 * Math.random(), (Math.random() - .5) * .10), turn: Math.random() * 6, size: size * (.6 + .8 * Math.random()), color, floor }); } },
    fall(dt) {
      if (!mesh) return; for (let i = falling.length - 1; i >= 0; i--) { const f = falling[i]; f.v.y -= 7.5 * dt; f.p.addScaledVector(f.v, dt); if (f.p.y < f.floor) falling.splice(i, 1); }
      mesh.visible = falling.length > 0; mesh.count = falling.length; falling.forEach((f, i) => { mesh.setMatrixAt(i, m.compose(f.p, q.setFromAxisAngle(UP, f.turn), size.setScalar(f.size))); mesh.setColorAt(i, tint.set(f.color)); }); mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    },
    wedge(fist) { if (!fist) { if (half) half.visible = false; return; } if (!half) { half = new THREE.Mesh(new THREE.SphereGeometry(.024, 12, 6, 0, Math.PI * 2, 0, Math.PI * .5), new THREE.MeshStandardMaterial({ color: '#e8c93a', roughness: .45, side: THREE.DoubleSide })); half.name = 'lemon'; dress(half); scene.add(half); } half.visible = true; half.position.copy(fist.position).addScaledVector(UP, -.022); half.quaternion.copy(fist.quaternion); },
    remove() { for (const o of [mesh, half]) if (o) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } falling.length = 0; },
  };
}
