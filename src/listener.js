import * as THREE from 'three';
import { creature, personMaterial, bathWrap } from './creatures.js';
import { build } from './performance.js';
import { fuse, footShadow } from './lite.js';
import { tube, hand } from './tackle.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const smooth = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const CARRY = [.416, .452, .372];                             // the wrists of whoever carries the tub: to the side, below the shoulders, ahead
const SEAT = .60;                                              // hip height when seated on bench.js's slats
// Joint order in creatures.json.
const PELVIS = 0, CHEST = 1, NECK = 2, HEAD = 3, side = s => s < 0 ? 0 : 1;

/** The visitor: sits, puts headphones on, listens, stands up and walks. Limbs are solved so that lengths never stretch. */
export function makeListener(bench, look = {}) {
  const root = new THREE.Group(); root.visible = false; bench.add(root);
  const { root: figure, mesh: body, bones, rest } = creature('person', personMaterial(look.shirt)); root.add(figure); const cloth = bathWrap(body), paint = body.material.userData.face;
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
  function arm(s, wrist, out, hand, hang = 0) {
    const i = side(s), from = onTorso(10 + i), g = acting.g > 0 && !(busy && !api.free) && !api.load ? acting.g * gesture(s, from) : 0;
    if (g > 0) { wrist = V(0, 0, 0).copy(wrist).lerp(raised.wrist, g); out = lerp(out, raised.out, g); hand = qB.copy(hand).slerp(raised.hand, g); }
    const end = reach(from, wrist, upper, fore, pole.set(s * lerp(out, 1.2, hang), lerp(-.35, -1.2, hang), lerp(-1, .1, hang)), 10 + i, 12 + i, armDirs[i]); bones[14 + i].position.copy(end); bones[14 + i].quaternion.copy(hand); return end;
  }

  // ── Shoes and the bathing cloth ──
  // Whoever changes (village/attire.js) only says what is to be worn. As with everybody here the cloth is wound round over the clothes first,
  // then the clothes come off under it, and afterwards the other way round: there is no moment with neither on.
  const wearing = { cloth: false, barefoot: false, /** are the feet bare just now? */ get feet() { return bath.z > 0; } }, bath = body.material.userData.dress.uBath.value; let settled = true;
  function wear({ cloth = wearing.cloth, barefoot = wearing.barefoot }, atOnce = false) { if (cloth === wearing.cloth && barefoot === wearing.barefoot && !atOnce) return; wearing.cloth = cloth; wearing.barefoot = barefoot; settled = false; if (atOnce) bath.x = bath.y = cloth ? 1 : 0; }
  function dressing(dt) {
    if (settled) return; const { cloth: on, barefoot } = wearing; if (on) { bath.x = Math.min(1, bath.x + dt / .9); if (bath.x >= 1) bath.y = Math.min(1, bath.y + dt / .65); } else { bath.y = Math.max(0, bath.y - dt / .65); if (!bath.y) bath.x = Math.max(0, bath.x - dt / .9); }
    bath.z = barefoot || bath.y > .5 ? 1 : 0; cloth.visible = bath.x > 0; settled = on ? bath.y >= 1 : !bath.x;
  }
  /** Fresh out of the water, from 0 to 1: skin, cloth and closed hands alike. */
  const soak = k => { skin.userData.soak.value = body.material.userData.soak.value = k; };

  // ── In company ──
  // Whoever speaks is looked at, and what somebody writes is acted out; company/wire.js finds the gesture in the words.
  const heed = { on: false, at: V(0, 0, 0), w: 0, yaw: 0, pitch: 0, k: 0 }, acting = { kind: null, t: 0, long: 0, g: 0 }, raised = { wrist: V(0, 0, 0), hand: new THREE.Quaternion(), out: 1 }, qB = new THREE.Quaternion(), eYaw = new THREE.Euler(0, 0, 0, 'YXZ'); let busy = false;
  /** Time goes on for glance and gesture, whichever pose they are laid over. */
  function live(dt) {
    show(dt); dressing(dt); heed.w += ((heed.on ? 1 : 0) - heed.w) * (1 - Math.exp(-dt * 3.2)); heed.k = 1 - Math.exp(-dt * 5); if (!acting.kind) return;
    acting.t += dt; acting.g = smooth(acting.t / .38) * smooth((acting.long - acting.t) / .5); if (acting.t >= acting.long) { acting.kind = null; acting.g = 0; }
  }
  // The face: at rest it is calm and its eyes are closed. What somebody feels, whoever poses them says anew every moment with
  // `feel`; it comes and goes as fast as such things do, the lips quicker than a smile.
  const CALM = { jaw: 0, smile: 0, round: 0, brow: 0, eyeX: 0, eyeY: 0, cheek: 0, press: 0, squint: 0, tilt: 0, open: 0, closed: 0, still: 0 }, felt = { ...CALM }, mien = { ...CALM, blink: 2 }; let fresh = false;
  function feel(now) { Object.assign(felt, CALM); for (const key in CALM) if (Number.isFinite(now[key])) felt[key] = now[key]; fresh = true; }
  function show(dt) {
    if (!fresh) Object.assign(felt, CALM); fresh = false; const to = (key, x, r) => { mien[key] += (x - mien[key]) * (1 - Math.exp(-dt * r)); }; to('jaw', felt.jaw, 40); to('press', Math.min(1, felt.press * 2), 16); to('smile', felt.smile - felt.press * .2, 7); to('round', felt.round, 30); to('brow', felt.brow, 9); to('eyeX', felt.eyeX, 14); to('eyeY', felt.eyeY, 14); to('cheek', felt.cheek, 14); to('squint', felt.squint, 9); to('tilt', felt.tilt, 9); to('open', felt.open * (1 - felt.closed), 8); to('still', felt.still, 6);
    if ((mien.blink -= dt) < -.14) mien.blink = Math.random() < .14 ? .12 : 1.4 + Math.random() * 4; const shut = mien.blink < 0 ? Math.abs(mien.blink + .07) / .07 : 1;
    paint.lips.value.set(mien.jaw, mien.smile, mien.round, mien.brow); paint.gaze.value.set(mien.eyeX, mien.eyeY, mien.cheek, mien.squint); paint.eyes.value.set(mien.open * (1 - .22 * Math.max(0, mien.eyeY)) * (.06 + .94 * shut), mien.tilt, mien.press);
  }
  /** A point in the valley to look at, or null; eyes stay on it as long as it does not lie behind. */
  function attend(point) { heed.on = !!point; if (point) heed.at.copy(point); }
  function act(kind, long = 2.4) { acting.t = acting.kind === kind ? Math.min(acting.t, .38) : 0; acting.kind = kind; acting.long = long; acting.g = acting.t ? acting.g : 0; }
  /** Laid over head and trunk after a pose has set them, before the trunk is drawn. */
  function manners() {
    if (heed.w > .01) {
      root.worldToLocal(v1.copy(heed.at)); v1.sub(hip); v1.y -= .74; const way = Math.atan2(v1.x, v1.z), seen = smooth((2.5 - Math.abs(way)) / .7);
      heed.yaw += (clamp(way, -1.25, 1.25) * seen - heed.yaw) * heed.k; heed.pitch += (clamp(-Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -.45, .5) * seen - heed.pitch) * heed.k;
      if (!busy) qTorso.multiply(turn(qA, 0, heed.yaw * .24 * heed.w, 0)); qHead.slerp(qA.setFromEuler(eYaw.set(heed.pitch, heed.yaw, 0)), heed.w * (1 - mien.still) * (busy && !api.free ? .55 : .9));
    }
    const { kind, t, g } = acting; if (!(g > 0)) return; let nod = 0, shake = 0, bend = 0, tip = 0;
    if (kind === 'talk') { nod = Math.sin(t * 5.2) * .05 + Math.sin(t * 3.1) * .045; shake = Math.sin(t * 1.9) * .06; bend = .03; } else if (kind === 'nod') nod = .26 * Math.max(0, Math.sin(t * 6.4)); else if (kind === 'shake') shake = Math.sin(t * 7) * .34;
    else if (kind === 'laugh') { nod = -.20 + Math.sin(t * 21) * .035; bend = -.07 + Math.sin(t * 21) * .028; tip = Math.sin(t * 1.7) * .05; } else if (kind === 'bow') { bend = .58; nod = .24; } else if (kind === 'namaste') { bend = .20; nod = .30; } else if (kind === 'wave') { nod = -.05; tip = .07; } else if (kind === 'cheer') { nod = -.20; bend = -.06; }
    if (!busy || api.free) qTorso.multiply(turn(qA, bend * g, 0, 0)); qHead.multiply(turn(qA, nod * g, shake * g, tip * g));
  }
  /** Where a gesture wants this hand, and how much it needs it. The right hand is s = -1. */
  function gesture(s, shoulder) {
    const { kind, t } = acting, to = raised.wrist.copy(shoulder), right = s < 0;
    if (kind === 'talk') { const beat = Math.sin(t * 4.6 + (right ? 0 : 1.1)) * .7 + Math.sin(t * 7.3) * .3; to.x -= s * .05; to.y += -.30 + .05 * beat; to.z += .28 + .03 * Math.sin(t * 2.7); raised.out = .9; turn(raised.hand, -1.72 + .20 * beat, 0, -s * .75); return right ? 1 : smooth(Math.sin(t * 1.1 - .9) * 1.6); }
    if (kind === 'wave' && right) { const swing = Math.sin(t * 8.5); to.x += s * (.17 + .06 * swing); to.y += .27; to.z += .15; raised.out = 1.5; turn(raised.hand, -Math.PI, s * -1.4, 0).multiply(turn(qA, 0, 0, 0)); raised.hand.premultiply(turn(qA, 0, 0, -swing * .30)); return 1; }
    if (kind === 'namaste') { to.set(hip.x + s * .036, shoulder.y - .21, shoulder.z + .235); raised.out = 1.6; turn(raised.hand, -2.72, 0, 0); return 1; }
    if (kind === 'laugh' && right) { to.set(hip.x - .02, shoulder.y - .30, shoulder.z + .20); raised.out = 1.1; turn(raised.hand, -1.7, 0, .9); return .95; }
    if (kind === 'cheer') { to.x += s * .13; to.y += .44 + .025 * Math.sin(t * 11); to.z += .07; raised.out = 1.3; turn(raised.hand, -Math.PI, 0, 0); return 1; }
    return 0;
  }

  function update(seconds, playing = false) {
    headphones.visible = true;
    const sit = smooth((seconds - 1.1) / 1.6), wear = smooth((seconds - 2.9) / 1.5), lower = smooth((seconds - 4.4) / .8), lean = Math.sin(sit * Math.PI);
    root.position.z = lerp(.62, 0, sit);
    const beat = playing ? 1 : .25, sway = Math.sin(seconds * .9) * .035 * beat, breath = Math.sin(seconds * 1.55) * .011;
    hip.set(sway * .2 * sit, lerp(1.045, SEAT, sit), lerp(0, -.185, sit)); turn(qPelvis, -.12 * sit, 0, 0);
    turn(qTorso, .62 * lean - .17 * sit * (1 - lean), sway * .4 * sit, sway * .6 * sit); turn(qHead, .16 * sit * (1 - lean) + .2 * lean, sway * 1.2 * sit, sway * sit); manners();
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
  let stride = 0; const api = { root, update, walk, lounge, live, attend, act, feel, onStep: null, load: false, free: false, palms: [V(0, 0, 0), V(0, 0, 0)], get acting() { return acting.kind; } };
  /** `moving` from 0, standing, to 1, a full stride; `run` from 0 to 1; `air`, metres above the ground in a jump. */
  function walk(seconds, moving, run = 0, air = 0) {
    const pace = Number(moving), count = Math.floor(seconds * 8.4 / Math.PI + .1); if (pace && !air && count !== stride) api.onStep?.(); stride = count;
    headphones.visible = false; if (shade) shade.position.y = .05 - air;
    const phase = seconds * 8.4, swing = Math.sin(phase) * pace, idle = performance.now() * .001, up = smooth(air / .30), still = 1 - pace, haste = run * pace;
    hip.set(Math.sin(phase) * .012 * pace, lerp(1.045, 1.012 - Math.abs(Math.sin(phase)) * .030 + .012 - haste * .035, pace), 0); turn(qPelvis, 0, -swing * .10, Math.cos(phase) * .03 * pace);
    // Behind a full tub one leans back a little, and keeps still from the waist up.
    const laden = Number(api.load); turn(qTorso, (.055 * pace + .12 * haste) * (1 - .6 * laden) - .085 * laden, swing * (.12 + .06 * haste) * (1 - .8 * laden), 0); turn(qHead, .01 + Math.sin(idle * .6) * .02 * still - .06 * haste, Math.sin(idle * .37) * .16 * still, 0); manners(); trunk(Math.sin(idle * 1.5) * .009, 0);
    for (const s of [-1, 1]) {
      const a = phase + (s < 0 ? 0 : Math.PI), z = Math.sin(a) * (.36 + .13 * haste) * pace, forward = Math.max(0, Math.cos(a)) * pace, back = Math.max(0, -Math.sin(a)) * pace;
      // In the air the feet come up under the body, one a little before the other.
      leg(s, goal.set(s * lerp(.115, .085, pace), .128 + forward * (.135 + .09 * haste) + back * (.075 + .12 * haste) + up * (s < 0 ? .20 : .13), z - .02 * pace + up * (s < 0 ? .10 : -.13)), (back * (.62 + .35 * haste) - Math.max(0, Math.sin(a)) * .30 * pace) * (1 - .4 * forward) + up * .38);
      const w = -Math.sin(a) * pace, shoulder = onTorso(10 + side(s));       // The tub before the belly takes both arms.
      if (laden) { api.palms[side(s)].copy(arm(s, V(s * CARRY[0], shoulder.y - CARRY[1] + Math.abs(swing) * .008, CARRY[2]), .75, turn(new THREE.Quaternion()))); continue; }
      arm(s, V(shoulder.x + s * (.062 + up * .16), shoulder.y - .60 + Math.max(0, w) * .10 + haste * .20 + up * .13, shoulder.z + .055 + w * (.27 + .06 * haste) + haste * .10), .35, turn(new THREE.Quaternion(), -w * .55 - .1 * pace - .7 * haste, 0, 0));
    }
  }
  /**
   * Down on the ground or on a log, without headphones: `k` goes from 0 standing to 1 seated. `high` is the height of the seat over
   * the feet, 0 on the ground, where `style` 0 has the arms round the knees and 1 the legs crossed; with `hang` the feet dangle over an edge.
   */
  function lounge(k, { high = 0, hang = false, style = 0 } = {}, floor = null) {
    headphones.visible = false; const sit = smooth(k), lean = Math.sin(sit * Math.PI), idle = performance.now() * .001, chair = high > .2 || hang, crossed = !chair && style === 1;
    hip.set(Math.sin(idle * .5) * .006 * sit, lerp(1.045, high + (chair ? .117 : .118), sit), lerp(0, chair ? -.02 : -.10, sit)); turn(qPelvis, (chair ? -.10 : -.26) * sit, 0, 0);
    turn(qTorso, (chair ? .62 : .80) * lean + (chair ? .05 : crossed ? .08 : .22) * sit * (1 - lean), Math.sin(idle * .31) * .05 * sit, 0); turn(qHead, .03 + .3 * lean + Math.sin(idle * .6) * .02, Math.sin(idle * .37) * .14, 0); manners(); trunk(Math.sin(idle * 1.5) * .010, 0);
    for (const s of [-1, 1]) {
      const i = side(s), left = s > 0;
      if (hang) goal.set(s * lerp(.115, .14, sit), lerp(.128, -.33, sit), lerp(0, .40 + Math.sin(idle * 1.2 + (left ? 0 : 1.4)) * .045, sit)); else if (chair) goal.set(s * lerp(.115, .15, sit), .128, lerp(0, .40 + (left ? .05 : -.02), sit)); else if (crossed) goal.set(lerp(s * .115, left ? -.13 : .10, sit), lerp(.128, left ? .085 : .105, sit) , lerp(0, left ? .38 : .25, sit)); else goal.set(s * .115, .128, lerp(0, left ? .50 : .47, sit));
      if (floor && !hang) goal.y += clamp(floor(goal.x, goal.z), -.25, .25) * (chair ? 1 : .8);
      leg(s, goal, hang ? .5 * sit : 0, crossed ? 2.6 * sit : .16 * sit, crossed ? lerp(.15, .8, sit) : .25); if (crossed) bones[8 + i].quaternion.slerp(turn(qA, .3, 0, s * 1.15), sit);
      const knee = bones[6 + i].position, on = smooth(sit * 1.6 - .6), wrist = V(s * .275, hip.y - .12, hip.z + .05);
      const hand = turn(new THREE.Quaternion(), lerp(0, chair ? -1.38 : crossed ? -1.15 : -.85, on), 0, chair ? -s * .18 * on : -s * .35 * on);
      wrist.lerp(chair ? V(s * .125, hip.y + .125, hip.z + .30) : crossed ? V(knee.x - s * .03, knee.y + .075, knee.z - .03) : V(knee.x - s * .075, knee.y - .06, knee.z + .085), on); arm(s, wrist, lerp(.5, chair ? .75 : 1.0, on), hand);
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
   * The angler. `p` says how far they kneel, lean, twist and look, and with `both` whether the second knee follows and they sit on their heels; `wrists` are two points in the visitor's own space, right
   * hand first; `floor(x, z)` is the height of the bank under each foot. From 0 to 1 `p.step` carries them `stride` metres
   * forward, left foot first, while the root glides along evenly. With `hang` the left elbow goes out and stays low while its hand is at the face. Returns how far each hand fell short of its goal.
   */
  const HEELS = [.33, -.15, -.24];                             // sitting on them: height and place of the hips, and of the ankles
  const posed = (o, i) => o?.isQuaternion ? qHand.copy(qTorso).multiply(o) : o ? flat[i] : qTorso, qHand = new THREE.Quaternion();
  function angle(p, wristGoals, floor, open, stride = .4, hang = 0) {
    headphones.visible = false; const k = smooth(p.kneel), low = smooth(p.both ?? 0) * k, idle = performance.now() * .001, breath = Math.sin(idle * 1.5) * .009;
    hip.set(p.sway, lerp(1.022 - p.brace * .07, .44 - p.brace * .07, k), lerp(-.03 - p.brace * .05, .02 + p.brace * .10, k)); hip.y = lerp(hip.y, HEELS[0], low); hip.z = lerp(hip.z, HEELS[1], low); turn(qPelvis, .10 * p.lean + .30 * k * (1 - low), p.twist * .35, 0);
    turn(qTorso, p.lean, p.twist, p.tilt); turn(qHead, p.nod, p.look + Math.sin(idle * .37) * .03, 0); busy = true; manners(); trunk(breath, 0);
    // Right foot half a step back; kneeling, that knee goes to the ground.
    const walk = [smooth(p.step * 1.8 - .8), smooth(p.step * 1.8)], [zR, zL] = walk.map(w => (w - p.step) * stride), [upR, upL] = walk.map(w => Math.sin(w * Math.PI) * .07);
    const near = floor(.14, .20 + .12 * k + zL), far = floor(-.15, -.16 - .15 * k + zR), ground = Math.min(near, far) * (1 - k) * .5 + floor(-.1, .05) * k; hip.y += ground; trunk(breath, 0);
    // On both knees the shins lie flat behind, soles up; while a foot turns over it is lifted clear of the floor.
    const over = Math.sin(low * Math.PI), sole = floor(0, -.3) + .075;
    leg(1, goal.set(lerp(lerp(.14, .15, k), .09, low), lerp(.128 + near + upL, sole, low) + over * .10, lerp(lerp(.17, .30, k) + p.brace * .05 * (1 - k) + zL, HEELS[2], low)), 2.8 * low, .2 + .2 * k - .15 * low, lerp(.15, -.75, low));
    leg(-1, goal.set(lerp(-.15, -.09, low), lerp(.128 + far - .02 * k + upR, sole, low) + over * .06, lerp(lerp(-.17, -.31, k) - p.brace * .09 * (1 - k) + zR, HEELS[2], low)), lerp(.22 * p.brace * (1 - k) + 1.05 * k, 2.8, low), lerp(.3, .25, low), lerp(lerp(.15, -1.6, k), -.75, low));
    for (const s of [-1, 1]) { const i = side(s), end = arm(s, wristGoals[i], lerp(.55, .8, k), posed(Array.isArray(open) ? open[i] : open, i), i ? hang : 0); gap[i].subVectors(end, wristGoals[i]); }
    busy = false; return gap;
  }
  /** Something small worn on the forehead. */
  const brow = mesh => { bones[HEAD].add(mesh); mesh.position.set(0, .062, .112).add(worn); mesh.rotation.x = -.16; };
  Object.assign(api, { angle, grip, skin, mouth, brow, wear, wearing, soak });
  update(0);
  return api;
}
