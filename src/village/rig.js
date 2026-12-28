// The body itself. A pose (skeleton.js) says where hips, feet and hands go; this finds the rest: the back and shoulders give when a
// hand has far to reach, the hips sink when a foot stands low, knees and elbows fold the way they can, the forearm turns so that a
// fist closes round what it holds, fingers curl and the toes stay on the ground when the heel leaves it.
import * as THREE from 'three';
import { setJoint } from './troupe.js';
import { J, EXTRA, HIP, PELVIS, TRUNK, HEAD, FOOT, HAND, CHEST, SHRUG, TOE, KNEE, CURL, THUMB, POLE, GRIP, AXIS, PALM, clamp, max, min } from './skeleton.js';

const { sin, cos, sqrt, abs, PI } = Math, V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), e = new THREE.Euler(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const v1 = V(), v2 = V(), v3 = V(), v4 = V(), pole = V(), goal = V(), palm = V(), axis = V(), D = V(), q1 = Q(), q2 = Q(), q3 = Q(), qA = Q(), qB = Q(), qW = Q(), qF = Q();
const euler = (q, P, at) => q.setFromEuler(e.set(P[at], P[at + 1], P[at + 2], 'XYZ'));
export function makeSolver(points) {
  const rest = [...points, ...EXTRA].map(p => new THREE.Vector3(...p)), dir = (i, j) => rest[j].clone().sub(rest[i]).normalize(), len = (i, j) => rest[i].distanceTo(rest[j]), LEG = [0, 1].map(i => [dir(4 + i, 6 + i), dir(6 + i, 8 + i)]), ARM = [0, 1].map(i => [dir(10 + i, 12 + i), dir(12 + i, 14 + i)]), thigh = len(4, 6), shin = len(6, 8), upper = len(10, 12), fore = len(12, 14), legs = (thigh + shin) * .9985, arms = (upper + fore) * .9985;
  /** What the last pose came out as, in the body's own frame. */
  const S = { hip: V(), pelvis: Q(), trunk: Q(), chest: V(), chestTurn: Q(), neck: V(), head: V(), headTurn: Q(), neckTurn: Q(), thigh: [V(), V()], knee: [V(), V()], ankle: [V(), V()], shoulder: [V(), V()], elbow: [V(), V()], wrist: [V(), V()], hand: [Q(), Q()], palm: [V(), V()], sunk: 0 };
  const onChest = (i, out) => out.subVectors(rest[i], rest[J.chest]).applyQuaternion(S.chestTurn).add(S.chest);
  /** The line of the back, up to the head. */
  function spine(P) { S.hip.set(P[HIP], P[HIP + 1], P[HIP + 2]); euler(S.pelvis, P, PELVIS); euler(S.trunk, P, TRUNK); S.chest.subVectors(rest[J.chest], rest[0]).applyQuaternion(S.trunk).add(S.hip); S.chestTurn.copy(S.trunk).multiply(euler(q1, P, CHEST)); S.headTurn.copy(S.chestTurn).multiply(euler(q1, P, HEAD)); onNeck(); return S; }
  function onNeck() { S.neckTurn.copy(S.chestTurn).slerp(S.headTurn, .5); onChest(J.neck, S.neck); S.head.subVectors(rest[J.head], rest[J.neck]).applyQuaternion(S.neckTurn).add(S.neck); }
  const shoulder = (P, i, out) => { onChest(J.arm + i, out); v3.set(0, P[SHRUG[i]], P[SHRUG[i] + 1]).applyQuaternion(S.chestTurn); return out.add(v3); };
  /** Two bones from a to b; the joint between them leans towards `pole`. Leaves their turns in qA and qB, the joint in `mid`, the end in `b`. */
  function bend(a, b, l1, l2, most, dirs, mid) {
    v1.subVectors(b, a); let d = v1.length() || 1e-6; if (d > most) { v1.multiplyScalar(most / d); d = most; b.copy(a).add(v1); } v1.multiplyScalar(1 / d); const least = abs(l1 - l2) + .01; if (d < least) { d = least; b.copy(a).addScaledVector(v1, d); }
    const along = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d), -l1, l1), out = sqrt(max(0, l1 * l1 - along * along)); v2.copy(pole).addScaledVector(v1, -pole.dot(v1)).normalize(); mid.copy(a).addScaledVector(v1, along).addScaledVector(v2, out); qA.setFromUnitVectors(dirs[0], v2.subVectors(mid, a).normalize()); qB.setFromUnitVectors(dirs[1], v2.subVectors(b, mid).normalize());
  }
  /** The hand on forearm qB: as posed, then turned to close round the tool. Returns how far the forearm turns with it. */
  function grasp(P, i, s) {
    const h = HAND[i], twist = P[h + 4], g = P[GRIP + i], u = AXIS[i]; qW.copy(qB).multiply(q1.setFromEuler(e.set(P[h + 3], -s * twist, -s * P[h + 5], 'YXZ'))); if (g < .01) return twist;
    D.set(P[u], P[u + 1], P[u + 2]); if (D.lengthSq() < .04) return twist; D.normalize(); axis.copy(ARM[i][1]).applyQuaternion(qB); v3.copy(Z).applyQuaternion(qW); v3.addScaledVector(axis, -v3.dot(axis)).normalize(); v4.copy(D).addScaledVector(axis, -D.dot(axis)); const clear = v4.length(); v4.multiplyScalar(1 / max(clear, 1e-4)); let turn = Math.atan2(v2.crossVectors(v3, v4).dot(axis), v3.dot(v4)) * clamp((clear - .12) / .3); turn = clamp(turn * s + twist, -1.55, 1.95) - twist;
    q2.setFromAxisAngle(axis, turn * s).multiply(qW); v3.copy(Z).applyQuaternion(q2); q3.setFromUnitVectors(v3, D); const over = 2 * Math.acos(min(1, abs(q3.w))); if (over > 1.05) q3.slerp(q1.identity(), 1 - 1.05 / over); q3.multiply(q2); qW.slerp(q3, g); return twist + turn * g;
  }
  /** Solve pose `P` for the creature in `row`, standing at `root`. `ground` gives each foot its own height and slope { y, pitch, roll }. */
  function solve(t, row, root, P, { wide = 1, headSize = 1, breath = 0, ground = null } = {}) {
    spine(P); const big = headSize ** .5;
    // Legs first: if the ground falls away under a foot the hips come down rather than the foot staying in the air.
    let sink = 0; for (let i = 0; i < 2; i++) { const f = FOOT[i], a = S.ankle[i].set(P[f], P[f + 1] + (ground ? ground[i].y : 0), P[f + 2]); shoulderOfLeg(i); const h = Math.hypot(a.x - S.thigh[i].x, a.z - S.thigh[i].z), drop = S.thigh[i].y - a.y - sqrt(max(0, legs * legs - h * h)); if (h < legs) sink = max(sink, drop); } sink = clamp(sink, 0, .14); S.sunk = sink; if (sink > 0) { P[HIP + 1] -= sink; spine(P); for (let i = 0; i < 2; i++) shoulderOfLeg(i); }
    // Reaching: what the arm cannot span the shoulder blade gives first, then the back leans after it.
    for (let turn = 0; turn < 2; turn++) for (let i = 0; i < 2; i++) { const h = HAND[i]; shoulder(P, i, v1); v2.set(P[h], P[h + 1], P[h + 2]).sub(v1); const far = v2.length() + (P[GRIP + i] > .5 ? -.05 : 0), short = far - arms * .97; if (short < .002) continue; v2.normalize(); if (!turn) { v4.copy(v2).applyQuaternion(q1.copy(S.chestTurn).invert()); P[SHRUG[i]] = clamp(P[SHRUG[i]] + v4.y * short * .5, -.05, .10); P[SHRUG[i] + 1] = clamp(P[SHRUG[i] + 1] + v4.z * short * .5, -.06, .10); } else { v3.subVectors(v1, S.hip); axis.crossVectors(v3, v2); const arm = axis.length(); if (arm > .05) { q1.setFromAxisAngle(axis.multiplyScalar(1 / arm), min(.5, short / arm)); S.trunk.premultiply(q1); S.chestTurn.premultiply(q1); S.chest.sub(S.hip).applyQuaternion(q1).add(S.hip); q2.identity().slerp(q1, .5); S.headTurn.premultiply(q2); onNeck(); } } }
    setJoint(t, row, 0, root, S.hip, S.pelvis, rest[0], wide, 1, wide); setJoint(t, row, 1, root, S.hip, S.trunk, rest[1], wide * (1 + breath * .3), 1, wide * (1 + breath * .8)); setJoint(t, row, J.chest, root, S.chest, S.chestTurn, rest[J.chest], wide * (1 + breath * .4), 1, wide * (1 + breath));
    const thin = headSize ** .4 * wide ** .5; setJoint(t, row, 2, root, S.neck, S.neckTurn, rest[2], thin, 1, thin); setJoint(t, row, 3, root, S.head, S.headTurn, rest[3], headSize, headSize, headSize);
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, f = FOOT[i], g = ground?.[i]; pole.set(s * (P[KNEE + i] + P[f + 4] * .35), .15, 1); bend(S.thigh[i], S.ankle[i], thigh, shin, legs, LEG[i], S.knee[i]); setJoint(t, row, 4 + i, root, S.thigh[i], qA, rest[4 + i], wide, 1, wide); setJoint(t, row, 6 + i, root, S.knee[i], qB, rest[6 + i], wide, 1, wide);
      qF.setFromEuler(e.set(P[f + 3], s * P[f + 4], 0, 'YXZ')); if (g) qF.premultiply(q1.setFromEuler(e.set(g.pitch, 0, g.roll, 'XYZ'))); setJoint(t, row, 8 + i, root, S.ankle[i], qF, rest[8 + i]); v1.subVectors(rest[J.toe + i], rest[8 + i]).applyQuaternion(qF).add(S.ankle[i]); qF.multiply(q1.setFromAxisAngle(X, -P[TOE + i])); setJoint(t, row, J.toe + i, root, v1, qF, rest[J.toe + i]); }
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, h = HAND[i], hold = P[GRIP + i]; shoulder(P, i, S.shoulder[i]); goal.set(P[h], P[h + 1], P[h + 2]); pole.set(s * P[h + 6], -.55 + P[POLE[i]], -.62 + P[POLE[i] + 1]); const w = S.wrist[i].copy(goal); let turned = 0; bend(S.shoulder[i], w, upper, fore, arms, ARM[i], S.elbow[i]); turned = grasp(P, i, s);
      if (hold > .01) for (let k = 0; k < 3; k++) { palm.set(-s * PALM[0] * big, PALM[1] * big, PALM[2] * big).applyQuaternion(qW).multiplyScalar(hold); w.copy(goal).sub(palm); bend(S.shoulder[i], w, upper, fore, arms, ARM[i], S.elbow[i]); turned = grasp(P, i, s); }
      setJoint(t, row, 10 + i, root, S.shoulder[i], qA, rest[10 + i], wide, 1, wide); qB.multiply(q1.setFromAxisAngle(Y, -s * turned * .5)); setJoint(t, row, 12 + i, root, S.elbow[i], qB, rest[12 + i], wide, 1, wide); S.hand[i].copy(qW); setJoint(t, row, 14 + i, root, w, qW, rest[14 + i], big, big, big); S.palm[i].set(-s * PALM[0] * big, PALM[1] * big, PALM[2] * big).applyQuaternion(qW).add(w);
      const finger = (from, j, q, at) => at.subVectors(rest[j], rest[from]).multiplyScalar(big).applyQuaternion(q); const c = P[CURL + i], th = P[THUMB + i]; finger(J.hand + i, J.knuckle + i, qW, v1).add(w); q2.copy(qW).multiply(q1.setFromAxisAngle(Z, -s * c * 1.38)); setJoint(t, row, J.knuckle + i, root, v1, q2, rest[J.knuckle + i], big, big, big); finger(J.knuckle + i, J.finger + i, q2, v3).add(v1); q2.multiply(q1.setFromAxisAngle(Z, -s * c * 1.75)); setJoint(t, row, J.finger + i, root, v3, q2, rest[J.finger + i], big, big, big);
      finger(J.hand + i, J.thumb + i, qW, v1).add(w); q2.copy(qW).multiply(q1.setFromEuler(e.set(-.25 * th, -s * .75 * th, -s * .25 * th, 'YXZ'))); setJoint(t, row, J.thumb + i, root, v1, q2, rest[J.thumb + i], big, big, big); finger(J.thumb + i, J.thumbTip + i, q2, v3).add(v1); q2.multiply(q1.setFromEuler(e.set(.15 * th, -s * .55 * th, -s * .55 * th, 'YXZ'))); setJoint(t, row, J.thumbTip + i, root, v3, q2, rest[J.thumbTip + i], big, big, big); }
    return S;
  }
  const shoulderOfLeg = i => S.thigh[i].subVectors(rest[4 + i], rest[0]).applyQuaternion(S.pelvis).add(S.hip);
  return Object.assign(solve, { spine, shoulder, state: S, rest });
}
