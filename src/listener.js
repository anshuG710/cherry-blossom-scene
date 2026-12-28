import * as THREE from 'three';
import { creature, personMaterial } from './creatures.js';
import { build } from './performance.js';
import { fuse, footShadow } from './lite.js';
import { tube, hand } from './tackle.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const SEAT = .60;                                              // hip height when seated on bench.js's slats
// Joint order in creatures.json.
const PELVIS = 0, CHEST = 1, NECK = 2, HEAD = 3, side = s => s < 0 ? 0 : 1;

/** The visitor: sits, puts headphones on, listens, stands up and walks. Limbs are solved so that lengths never stretch. */
export function makeListener(bench, look = {}) {
  const root = new THREE.Group(); root.visible = false; bench.add(root);
  const { root: figure, mesh: body, bones, rest } = creature('person', personMaterial(look.shirt)); root.add(figure);
  const black = new THREE.MeshStandardMaterial({ color: '#1b1d20', roughness: .38, metalness: .35 }), pad = new THREE.MeshStandardMaterial({ color: '#3a332e', roughness: .85 }), trim = new THREE.MeshStandardMaterial({ color: '#4d4a46', roughness: .42, metalness: .35 });
  const headphones = new THREE.Group(); root.add(headphones);
  const add = (geometry, material, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geometry, material); m.position.set(x, y, z); m.castShadow = true; headphones.add(m); return m; };
  const band = new THREE.TorusGeometry(.112, .008, 8, 36, Math.PI); band.scale(1, 1.36, 1.5); add(band, black);
  const lining = new THREE.TorusGeometry(.105, .009, 6, 24, Math.PI * .6); lining.rotateZ(Math.PI * .2).scale(1, 1.36, 1.7); add(lining, pad);
  for (const s of [-1, 1]) {
    const cup = new THREE.CylinderGeometry(.037, .041, .026, 26).rotateZ(Math.PI / 2).scale(1, 1.18, 1), ring = new THREE.TorusGeometry(.030, .0125, 8, 22).rotateY(Math.PI / 2).scale(1, 1.18, 1), cap = new THREE.CylinderGeometry(.026, .026, .003, 22).rotateZ(Math.PI / 2).scale(1, 1.18, 1);
    add(cup, black, s * .117, -.004, 0); add(ring, pad, s * .100, -.004, 0); add(cap, trim, s * .1315, -.004, 0);
  }
  let shade = null; if (build.lite) { fuse(headphones); body.castShadow = false; for (const part of headphones.children) part.castShadow = false; shade = footShadow(root, .95); }
  const worn = V(0, 1.842, .0).sub(rest[HEAD]);

  const qA = new THREE.Quaternion(), qTorso = new THREE.Quaternion(), qHead = new THREE.Quaternion(), qPelvis = new THREE.Quaternion(), e = new THREE.Euler(), v1 = V(0, 0, 0), v2 = V(0, 0, 0), mid = V(0, 0, 0), aim = V(0, 0, 0), hip = V(0, 0, 0);
  const from = (i, j) => rest[j].clone().sub(rest[i]).normalize(), legDirs = [-1, 1].map(s => [from(4 + side(s), 6 + side(s)), from(6 + side(s), 8 + side(s))]), armDirs = [-1, 1].map(s => [from(10 + side(s), 12 + side(s)), from(12 + side(s), 14 + side(s))]);
  const span = (i, j) => rest[i].distanceTo(rest[j]), thigh = span(4, 6), shin = span(6, 8), upper = span(10, 12), fore = span(12, 14);
  /** Two-bone reach from `a` towards `b`, bending towards `pole`; returns the reachable end point. */
  function reach(a, b, l1, l2, pole, first, second, dirs) {
    v1.subVectors(b, a); let d = v1.length(); const most = (l1 + l2) * .999; if (d > most) { v1.multiplyScalar(most / d); d = most; } aim.copy(a).add(v1); v1.normalize();
    const along = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d), -l1, l1), out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
    v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); mid.copy(a).addScaledVector(v1, along).addScaledVector(v2, out);
    bones[first].position.copy(a); bones[first].quaternion.setFromUnitVectors(dirs[0], v2.subVectors(mid, a).normalize());
    bones[second].position.copy(mid); bones[second].quaternion.setFromUnitVectors(dirs[1], v2.subVectors(aim, mid).normalize());
    return aim;
  }
  const turn = (q, x = 0, y = 0, z = 0) => q.setFromEuler(e.set(x, y, z));
  const onTorso = i => v2.subVectors(rest[i], rest[CHEST]).applyQuaternion(qTorso).add(hip).clone();
  function trunk(breath, nod, tilt = 0) {
    bones[PELVIS].position.copy(hip); bones[PELVIS].quaternion.copy(qPelvis); bones[CHEST].position.copy(hip); bones[CHEST].quaternion.copy(qTorso); bones[CHEST].scale.set(1 + breath * .4, 1, 1 + breath);
    bones[NECK].position.copy(onTorso(NECK)); bones[NECK].quaternion.copy(qTorso).slerp(qHead, .5);
    v2.subVectors(rest[HEAD], rest[NECK]).applyQuaternion(bones[NECK].quaternion); bones[HEAD].position.copy(bones[NECK].position).add(v2); bones[HEAD].quaternion.copy(qHead).multiply(turn(qA, nod, 0, tilt));
  }
  const pole = V(0, 0, 0), goal = V(0, 0, 0), start = V(0, 0, 0);
  function leg(s, ankle, pitch, open = 0, up = .15) {
    const i = side(s); start.subVectors(rest[4 + i], rest[PELVIS]).applyQuaternion(qPelvis).add(hip);
    const end = reach(start, ankle, thigh, shin, pole.set(s * open, up, 1), 4 + i, 6 + i, legDirs[i]); bones[8 + i].position.copy(end); turn(bones[8 + i].quaternion, pitch, s * .10, 0);
  }
  function arm(s, wrist, out, hand) {
    const i = side(s), end = reach(onTorso(10 + i), wrist, upper, fore, pole.set(s * out, -.35, -1), 10 + i, 12 + i, armDirs[i]); bones[14 + i].position.copy(end); bones[14 + i].quaternion.copy(hand); return end;
  }

  function update(seconds, playing = false) {
    headphones.visible = true;
    const sit = smooth((seconds - 1.1) / 1.6), wear = smooth((seconds - 2.9) / 1.5), lower = smooth((seconds - 4.4) / .8), lean = Math.sin(sit * Math.PI);
    root.position.z = lerp(.62, 0, sit);
    const beat = playing ? 1 : .25, sway = Math.sin(seconds * .9) * .035 * beat, breath = Math.sin(seconds * 1.55) * .011;
    hip.set(sway * .2 * sit, lerp(1.045, SEAT, sit), lerp(0, -.185, sit)); turn(qPelvis, -.12 * sit, 0, 0);
    turn(qTorso, .62 * lean - .17 * sit * (1 - lean), sway * .4 * sit, sway * .6 * sit); turn(qHead, .16 * sit * (1 - lean) + .2 * lean, sway * 1.2 * sit, sway * sit);
    trunk(breath, playing ? Math.sin(seconds * 2.9) * .022 : 0, 0);
    for (const s of [-1, 1]) leg(s, goal.set(s * lerp(.115, .150, sit), .128, lerp(0, .335 + (s > 0 ? .06 : -.02), sit)), 0, .25 * sit);
    // Lift the headphones from the lap to the ears, then let the hands settle on the thighs.
    v1.copy(worn).applyQuaternion(bones[HEAD].quaternion).add(bones[HEAD].position); goal.set(0, hip.y + .22, hip.z + .33); const arcUp = Math.sin(wear * Math.PI) * .10;
    headphones.position.lerpVectors(goal, v1, wear); headphones.position.z += arcUp; headphones.quaternion.copy(bones[HEAD].quaternion).slerp(turn(qA, -1.25, 0, 0), 1 - wear);
    const hold = headphones.position.clone();
    for (const s of [-1, 1]) {
      const held = V(s * .155, hold.y - .055, hold.z - .01), lap = V(s * .125, hip.y + .125, hip.z + .30 + (s > 0 ? .03 : 0)), wrist = held.lerp(lap, lower), hang = V(s * .275, hip.y - .12, hip.z + .05);
      const ready = smooth(seconds / 1.0); wrist.lerp(hang, (1 - ready) * (1 - sit)); const hand = turn(new THREE.Quaternion(), lerp(-2.5 * wear, -1.38, lower) * Math.max(ready, sit), 0, s * lerp(.1, -.18, lower));
      arm(s, wrist, lerp(1.1, .75, lower), hand);
    }
  }
  let stride = 0; const api = { root, update, walk, onStep: null, load: false, palm: V(0, 0, 0) };
  /** `moving` from 0, standing, to 1, a full stride; `run` from 0 to 1; `air`, metres above the ground in a jump. */
  function walk(seconds, moving, run = 0, air = 0) {
    const pace = Number(moving), count = Math.floor(seconds * 8.4 / Math.PI + .1); if (pace && !air && count !== stride) api.onStep?.(); stride = count;
    headphones.visible = false; if (shade) shade.position.y = .05 - air;
    const phase = seconds * 8.4, swing = Math.sin(phase) * pace, idle = performance.now() * .001, up = smooth(air / .30), still = 1 - pace, haste = run * pace;
    hip.set(Math.sin(phase) * .012 * pace, lerp(1.045, 1.012 - Math.abs(Math.sin(phase)) * .030 + .012 - haste * .035, pace), 0); turn(qPelvis, 0, -swing * .10, Math.cos(phase) * .03 * pace);
    turn(qTorso, .055 * pace + .12 * haste, swing * (.12 + .06 * haste), 0); turn(qHead, .01 + Math.sin(idle * .6) * .02 * still - .06 * haste, Math.sin(idle * .37) * .16 * still, 0); trunk(Math.sin(idle * 1.5) * .009, 0);
    for (const s of [-1, 1]) {
      const a = phase + (s < 0 ? 0 : Math.PI), z = Math.sin(a) * (.36 + .13 * haste) * pace, forward = Math.max(0, Math.cos(a)) * pace, back = Math.max(0, -Math.sin(a)) * pace;
      // In the air the feet come up under the body, one a little before the other.
      leg(s, goal.set(s * lerp(.115, .085, pace), .128 + forward * (.135 + .09 * haste) + back * (.075 + .12 * haste) + up * (s < 0 ? .20 : .13), z - .02 * pace + up * (s < 0 ? .10 : -.13)), (back * (.62 + .35 * haste) - Math.max(0, Math.sin(a)) * .30 * pace) * (1 - .4 * forward) + up * .38);
      const w = -Math.sin(a) * pace, shoulder = onTorso(10 + side(s));       // A full pail hangs still at the side; only the free arm swings.
      if (s > 0 && api.load) { api.palm.copy(arm(s, V(shoulder.x + .105, shoulder.y - .575 + Math.abs(swing) * .008, shoulder.z + .03 + w * .035), .30, turn(new THREE.Quaternion()))); continue; }
      arm(s, V(shoulder.x + s * (.062 + up * .16), shoulder.y - .60 + Math.max(0, w) * .10 + haste * .20 + up * .13, shoulder.z + .055 + w * (.27 + .06 * haste) + haste * .10), .35, turn(new THREE.Quaternion(), -w * .55 - .1 * pace - .7 * haste, 0, 0));
    }
  }
  // ── With a fishing rod ──
  // Modelled closed hands belong to the rod (tackle.js); while they show, the open ones shrink into these bare wrists.
  const skin = personMaterial(look.shirt), wrists = [-1, 1].map(s => { const mesh = new THREE.Mesh(hand(tube([.10, .05, 0].map(d => armDirs[side(s)][1].clone().multiplyScalar(-d).toArray()), [.026, .0255, .0245], 12)), skin); mesh.visible = false; mesh.castShadow = !build.lite; mesh.position.subVectors(rest[14 + side(s)], rest[12 + side(s)]); bones[12 + side(s)].add(mesh); return mesh; });
  const gap = [V(0, 0, 0), V(0, 0, 0)], flat = [-1, 1].map(s => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, -s, 0), V(0, 0, -1), V(s, 0, 0))));
  /** Which hands are closed around something: both, neither, or [right, left]. */
  function grip(on) { wrists.forEach((mesh, i) => { const closed = Array.isArray(on) ? on[i] : on; mesh.visible = closed; bones[14 + i].scale.setScalar(closed ? .001 : 1); }); }
  /** Where the lips are, in the valley. */
  const mouth = into => root.localToWorld(into.set(0, -.062, .118).applyQuaternion(bones[HEAD].quaternion).add(bones[HEAD].position).add(v2.copy(worn).applyQuaternion(bones[HEAD].quaternion)));
  /**
   * The angler. `p` says how far they kneel, lean, twist and look; `wrists` are two points in the visitor's own space, right
   * hand first; `floor(x, z)` is the height of the bank under each foot. From 0 to 1 `p.step` carries them `stride` metres
   * forward, left foot first, while the root glides along evenly. Returns how far each hand fell short of its goal.
   */
  const posed = (o, i) => o?.isQuaternion ? qHand.copy(qTorso).multiply(o) : o ? flat[i] : qTorso, qHand = new THREE.Quaternion();
  function angle(p, wristGoals, floor, open, stride = .4) {
    headphones.visible = false; const k = smooth(p.kneel), idle = performance.now() * .001, breath = Math.sin(idle * 1.5) * .009;
    hip.set(p.sway, lerp(1.022 - p.brace * .07, .44 - p.brace * .07, k), lerp(-.03 - p.brace * .05, .02 + p.brace * .10, k)); turn(qPelvis, .10 * p.lean + .30 * k, p.twist * .35, 0);
    turn(qTorso, p.lean, p.twist, p.tilt); turn(qHead, p.nod, p.look + Math.sin(idle * .37) * .03, 0); trunk(breath, 0);
    // Right foot half a step back; kneeling, that knee goes to the ground.
    const walk = [smooth(p.step * 1.8 - .8), smooth(p.step * 1.8)], [zR, zL] = walk.map(w => (w - p.step) * stride), [upR, upL] = walk.map(w => Math.sin(w * Math.PI) * .07);
    const near = floor(.14, .20 + .12 * k + zL), far = floor(-.15, -.16 - .15 * k + zR), ground = Math.min(near, far) * (1 - k) * .5 + floor(-.1, .05) * k; hip.y += ground; trunk(breath, 0);
    leg(1, goal.set(lerp(.14, .15, k), .128 + near + upL, lerp(.17, .30, k) + p.brace * .05 * (1 - k) + zL), 0, .2 + .2 * k);
    leg(-1, goal.set(-.15, .128 + far - .02 * k + upR, lerp(-.17, -.31, k) - p.brace * .09 * (1 - k) + zR), .22 * p.brace * (1 - k) + 1.05 * k, .3, lerp(.15, -1.6, k));
    for (const s of [-1, 1]) { const i = side(s), end = arm(s, wristGoals[i], lerp(.55, .8, k), posed(Array.isArray(open) ? open[i] : open, i)); gap[i].subVectors(end, wristGoals[i]); }
    return gap;
  }
  /** Something small worn on the forehead. */
  const brow = mesh => { bones[HEAD].add(mesh); mesh.position.set(0, .062, .112).add(worn); mesh.rotation.x = -.16; };
  Object.assign(api, { angle, grip, skin, mouth, brow });
  update(0);
  return api;
}
