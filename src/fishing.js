// An afternoon at the river: the visitor walks to the bank, takes the rod from its rest, casts, waits for a koi, plays it,
// lifts it out with both hands and lets it go. The rules of the catch are in angling.js, everything held or thrown in tackle.js.
import * as THREE from 'three';
import { ground, riverX, riverWidth } from './landscape.js';
import { bridge, canWalk, clearWalk, walkingPath, walkHeight } from './navigation.js';
import { postRows, bareRow, lanternRows, secondTree } from './places.js';
import { makeTackle } from './tackle.js';
import { RIVERSIDE, PONDSIDE, waterBy } from './waters.js';
import { pond, pondGap } from './village/plan.js';
import { VARIETIES, isKoi, weigh, inWords, nextFish, visit, fishingPhase, hooks, newFight, fight, NIBBLE } from './angling.js';
import { PAIL } from './pail.js';
import { spring, glide } from './springs.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), { clamp, lerp, smoothstep: rise } = THREE.MathUtils, UP = V(0, 1, 0);
/** Bank or bed, whichever a boot finds there. */
export const footing = (x, z, water = waterBy(x, z)) => water.edge(x, z) < 0 ? water.bed(x, z) : ground(x, z);
export const STRIDE = .40, LINE = .85;
const STAND = .80;                   // metres from the water; a step towards it; line hanging from the tip

/** At the pond people cast where its rim is kept clear of stones and reeds. */
function pondSpot(from, free, by = from) {
  const found = []; for (let a = 0; a < Math.PI * 2; a += .03) {
    let x = pond.x + Math.cos(a) * 3, z = pond.z + Math.sin(a) * 3; while (PONDSIDE.edge(x, z) < 0) { x += Math.cos(a) * .05; z += Math.sin(a) * .05; } if (!pondGap(x, z, -.45)) continue;
    const e = .05, n = V(PONDSIDE.edge(x + e, z) - PONDSIDE.edge(x - e, z), 0, PONDSIDE.edge(x, z + e) - PONDSIDE.edge(x, z - e)).normalize(); let stand = V(x + n.x * STAND, 0, z + n.z * STAND); for (let i = 0; i < 8 && !canWalk(stand.x, stand.z); i++) stand.addScaledVector(n, .06);
    if (canWalk(stand.x, stand.z) && free(stand.x, stand.z)) found.push({ stand, out: n.negate(), views: [-1, 1], cost: stand.distanceTo(by) });
  }
  return found.sort((a, b) => a.cost - b.cost).find(({ stand }) => clearWalk(from, stand) || walkingPath(from, stand).length) ?? null;
}
/**
 * The best place to cast from on this side of the river, or at the pond: close by, but clear of lantern strings, bridge, trees and
 * stones. Whoever else is there keeps their room (`free`), and with a friend to join (`near`) it is the next free place along their bank.
 */
export function fishingSpot(from, stones = [], { near = null, free = () => true } = {}) {
  const by = near ?? from; if (Math.hypot(by.x - pond.x, by.z - pond.z) < 15) return pondSpot(from, free, by);
  const side = Math.sign(by.x - riverX(by.z)) || 1, found = [];
  for (let z = -34; z <= 30; z += .1) {
    if ( Math.abs(z - bridge.z) < 4.2 || postRows.some(post => Math.abs(post - z) < 1.15 && !bareRow(post))) continue;
    const slopeX = .186 * Math.cos(z * .031 + .4) + .1782 * Math.cos(z * .081), slopeW = .036 * Math.cos(z * .024 + 1), n = V(side, 0, -side * slopeX - slopeW).normalize(), x = riverX(z) + side * (riverWidth(z) + STAND * Math.hypot(1, slopeX));
    const stand = V(x, 0, z), at = (out, across) => V(x - n.x * out - n.z * across, 0, z - n.z * out + n.x * across); if (!canWalk(x, z) || !free(x, z)) continue;
    if (stones.some(s => { const dx = s.x - x, dz = s.z - z, out = -(dx * n.x + dz * n.z), across = -dx * n.z + dz * n.x; return out > -.3 && out < 6 && Math.abs(across) < s.r + .45 + out * .12; })) continue;
    const views = [-1, 1].filter(across => canWalk(at(-2.6, across * .9).x, at(-2.6, across * .9).z)); if (!views.length) continue;
    const strung = z < 3.1 || z > 13.5, crown = Math.min(Math.hypot(x + 2, z + 3), Math.hypot(x - secondTree.x, z - secondTree.z));
    // Under a string of lanterns: none before the face, none between the camera and the float.
    const clear = off => Math.min(...lanternRows.map(row => Math.abs(row - z - side * off))), lamps = strung ? 16 + 30 * Math.max(0, .32 - clear(0)) + 40 * Math.max(0, .36 - clear((views.includes(1) ? 1 : -1) * .56)) : 0;
    found.push({ stand, out: n.negate(), views, cost: (near ? Math.abs(Math.hypot(x - near.x, z - near.z) - 1.9) * 9 : Math.hypot(x - from.x, z - from.z)) + lamps * (near ? .25 : 1) + Math.max(0, 6 - crown) * 5 + (views.includes(1) ? 0 : 6) });
  }
  return found.sort((a, b) => a.cost - b.cost).find(({ stand }) => clearWalk(from, stand) || walkingPath(from, stand).length) ?? null;
}

/** Float and line for one moment: `s` says on which water, how high it stands (`brim`), in which phase, and where the fish has it. The visitor's own (`bob` hangs from the tip) and those of friends. */
export function layLine(tackle, bob, s, dt, drift) {
  const a = lineA, b = lineB, q = lineQ, { water, brim, phase, t, seconds, target, dip, hook, hooked, mouth: M, tension, across } = s, f = tackle.float, surface = (x, z) => water.edge(x, z) < 0 ? brim + .004 : ground(x, z) + .03; let spare = 0, end = null;
  if (phase === 'wait') {
    f.position.set(target.x, brim + dip + Math.sin(seconds * 2.3) * .008 + Math.sin(seconds * 3.7 + 1) * .005, target.z); const lying = 1.35 * Math.exp(-t * 3.4) * Math.cos(t * 6.5); a.subVectors(tackle.tip, f.position).setY(0).normalize(); q.setFromUnitVectors(UP, b.copy(UP).addScaledVector(a, .10 + lying + Math.min(.5, -dip) * -.7).addScaledVector(across, Math.sin(seconds * 1.7) * .05).normalize()); f.quaternion.slerp(q, Math.min(1, dt * 14)); spare = .42 * Math.exp(-Math.max(0, -dip) * 7); end = hook; bob.p.copy(f.position); bob.last.copy(bob.p);
  } else if (hooked && (phase === 'fight' || phase === 'land')) { a.subVectors(tackle.tip, M); const long = a.length(); a.multiplyScalar(1 / long); f.position.copy(M).addScaledVector(a, .42); q.setFromUnitVectors(UP, a); f.quaternion.slerp(q, Math.min(1, dt * 16)); spare = phase === 'land' ? .25 : .10 * (1 - clamp(tension * 2.5, 0, 1)); end = M; if (phase === 'land' && t > 1.7) f.position.y = Math.max(f.position.y, brim); }
  else if (s.flying) { a.copy(s.v).normalize(); q.setFromUnitVectors(UP, a.negate()); f.quaternion.slerp(q, Math.min(1, dt * 12)); f.position.copy(bob.p); spare = .5; }
  else {
    // A weight on a string: it swings with every movement of the tip, is dragged through the water, and settles.
    const n = 2, h = dt / n; for (let i = 0; i < n; i++) { a.subVectors(bob.p, bob.last).multiplyScalar(Math.exp(-h * 1.1)); bob.last.copy(bob.p); bob.p.add(a); bob.p.y -= 9.8 * h * h; bob.p.addScaledVector(drift, h * h * .5); a.subVectors(bob.p, tackle.tip); const far = a.length(); if (far > s.long) bob.p.copy(tackle.tip).addScaledVector(a, s.long / far); bob.p.y = Math.max(bob.p.y, surface(bob.p.x, bob.p.z)); }
    f.position.copy(bob.p); a.subVectors(tackle.tip, bob.p).normalize(); q.setFromUnitVectors(UP, a); f.quaternion.slerp(q, Math.min(1, dt * 14)); spare = Math.max(0, s.long - tackle.tip.distanceTo(bob.p)); end = b.copy(bob.p).addScaledVector(a, -.42); if (end.y < brim && water.edge(end.x, end.z) >= 0) end.y = surface(end.x, end.z); end = end.clone();
  }
  a.copy(UP).applyQuaternion(f.quaternion).multiplyScalar(.02).add(f.position); tackle.string(a, spare, end, drift, surface, s.shown);
}
const lineA = V(), lineB = V(), lineQ = new THREE.Quaternion();

/** Everything about an angler's pose that follows a spring: where the rod is held and aimed, then the body. */
export const ANGLE = ['gx', 'gy', 'gz', 'ax', 'ay', 'az', 'kneel', 'lean', 'twist', 'tilt', 'look', 'nod', 'brace', 'sway', 'reeling', 'step'];
/** The rod on its rest beside whoever stands at `E`, looking `out` over the water: where the hand will find it, and which way it points. */
export function layRod(tackle, E, out, across, grip, aim) {
  grip.copy(E).addScaledVector(across, -.36).addScaledVector(out, .10); grip.y = E.y + .165; aim.copy(out).multiplyScalar(.915).setY(.403).addScaledVector(across, -.05).normalize();
  const a = lineA.copy(grip).addScaledVector(aim, .66), bottom = footing(a.x, a.z), tall = clamp((a.y - bottom + .14) / .62, .8, 1.8); tackle.rest.position.set(a.x, a.y - .455 * tall, a.z); tackle.rest.rotation.y = Math.atan2(out.x, out.z); tackle.rest.scale.set(1, tall, 1);
}

export function makeFishing({ scene, avatar, ecosystem, stream, pail, pad, grill = () => {}, river, walking, camera, controls, input, stones = [], sound = () => {}, begin = () => {}, still = () => false, shoals = null, open: roomAt = () => true, others = () => [] }) {
  const button = document.getElementById('fish-toggle'), { touch, say } = pad, buzz = pattern => { try { navigator.vibrate?.(pattern); } catch { /* not every browser */ } };
  const tackle = makeTackle(scene, avatar);

  // The water being fished, and how high it stands.
  let water = RIVERSIDE, brim = water.level(0, 0); const edge = (x, z) => water.edge(x, z);
  let phase = 'idle', t = 0, seconds = 0, pull = false, spot = null, koi = null, plan = null, bait = 0, duel = null, caught = 0, best = 0, first = true, hands = 'rod', turned = 0, clicked = 0, steer = false, camSide = 1, lineLength = LINE, hooked = false, lineShown = true, dip = 0, dipSpeed = 0, dripping = 0, swing = 0, nibbled = -1, taken = 0, lastRun = false, casts = 0;
  const S = V(), E = V(), out = V(), across = V(), laidGrip = V(), laidAim = V(), target = V(), hook = V(), M = V(), a = V(), b = V(), c = V(), goal = V(), drift = V(), toward = V(), away = { yaw: 0, stand: 0 };
  const bob = { p: V(), last: V() }, swim = { p: V(), heading: 0, pitch: 0, roll: 0, vigour: 1, speed: 0 }, eye = { p: V(), v: V(), t: V(), w: V() };
  // Every part of the pose is a well-damped spring, so one movement flows into the next. `quick` is how eagerly they follow.
  const names = ANGLE, want = {}, now = {}, rate = {}, STILL = { gx: -.13, gy: 1.0, gz: .24, ax: .06, ay: .46, az: .88, kneel: 0, lean: .05, twist: .06, tilt: 0, look: 0, nod: .20, brace: 0, sway: 0, reeling: 0, step: 0 };
  for (const name of names) { now[name] = want[name] = STILL[name]; rate[name] = 0; } let quick = 5; const open = [V(), V()], openWant = [V(), V()];
  const local = (point, into) => avatar.root.worldToLocal(into.copy(point)), world = (x, y, z, into) => avatar.root.localToWorld(into.set(x, y, z)), angleTo = point => { local(point, c); return Math.atan2(c.x, c.z); };
  const floor = (x, z) => { world(x, 0, z, c); return footing(c.x, c.z) - avatar.root.position.y; };

  const labels = { walk: '…', take: '…', ready: 'Cast', cast: '…', wait: 'Strike', land: '…', hold: 'Let it go', keep: '…', free: '…', haul: '…' }, small = () => koi && !isKoi(koi.kind), full = () => pail.kept.length;
  function enter(next) { phase = next; t = 0; if (labels[next]) pad.label(next === 'hold' && small() && pail.room ? 'Keep it' : labels[next]); pad.mark('fighting', next === 'fight'); pad.loose(); if (next !== 'fight') { pad.ring(0); pad.mark('danger', false); pad.note(full() ? `${full()} in the bucket` : ''); } pad.offer(next === 'hold' && small() && pail.room ? 'Let it go' : ['ready', 'wait'].includes(next) && full() ? 'Grill the catch' : ''); }
  const rest = (over = {}) => Object.assign(want, STILL, over);

  // ── Start and stop ──
  function start(near = null) {
    const free = (x, z) => roomAt(x, z) && !others().some(o => Math.hypot(o.x - x, o.z - z) < 1.75), at = avatar.root.position; begin(); spot = (near && fishingSpot(at, stones, { near, free })) ?? fishingSpot(at, stones, { free }); if (!spot) { say(near ? 'There is no room left on this bank. Try another one.' : 'Walk to a clear stretch of the riverbank or the pond, then choose Fish.'); return; }
    water = waterBy(spot.stand.x, spot.stand.z); brim = water.level(spot.stand.x, spot.stand.z); tackle.level(brim); casts = 0;
    S.copy(spot.stand); S.y = ground(S.x, S.z); out.copy(spot.out); across.set(out.z, 0, -out.x); E.copy(S).addScaledVector(out, STRIDE); E.y = footing(E.x, E.z);
    away.yaw = Math.atan2(out.x, out.z); camSide = spot.views.includes(1) ? 1 : -1;
    // The rod waits beside that place: butt on the bank, its weight in a forked stick at the water's edge.
    layRod(tackle, E, out, across, laidGrip, laidAim);
    tackle.show(true); tackle.hold(false); hands = 'open'; hooked = false; lineShown = true; first = true; lineLength = LINE; bob.p.copy(laidGrip).addScaledVector(laidAim, 3).setY(brim + .5); bob.last.copy(bob.p); steer = false; dip = dipSpeed = 0;
    for (const name of names) rate[name] = 0;
    button.textContent = pad.short ? 'Stop' : 'Put rod away'; button.setAttribute('aria-pressed', 'true'); document.body.classList.add('angling'); pad.claim(line);
    // The pail stands at the angler's left. Standing next to it, they bring it along.
    a.copy(E).addScaledVector(across, .58).addScaledVector(out, -.02); a.y = Math.max(footing(a.x, a.z), brim - .1) - .015; away.pail = a.clone(); if (pail.root.visible && pail.root.position.distanceTo(avatar.root.position) < 2.6 && pail.root.position.distanceTo(a) > .8) { avatar.load = true; avatar.walk(0, false); pail.carry(true); } else pail.set(a.x, a.y, a.z, away.yaw);
    enter('walk'); say(['The rod is waiting by the water.', shoals?.advice(S.x, S.z)].filter(Boolean).join(' '));
    if (Math.hypot(S.x - avatar.root.position.x, S.z - avatar.root.position.z) < .3) arrive(); else if (!walking.goTo({ x: S.x, z: S.z }, arrive)) cancel('Walk to a clear stretch of the riverbank or the pond, then choose Fish.');
  }
  function arrive() {
    walking.set(false); if (pail.carried) { pail.set(away.pail.x, away.pail.y, away.pail.z, away.yaw); sound('wood', .5); } enter('take'); say(''); rest({ gx: -.36, gy: .17, gz: .1 }); for (const name of names) now[name] = STILL[name];
    away.from = avatar.root.position.clone(); away.turn = avatar.root.rotation.y; for (const i of [0, 1]) open[i].set(i ? .275 : -.275, .80, .06); eyeFrom(); steer = true;
  }
  function eyeFrom() { eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); }
  /** Everything away again. The koi, if there is one, finds its own way home. */
  function cancel(message = '') {
    if (phase !== 'idle') { pad.leave(line); pad.clear(message); if (pail.carried) { world(.42, 0, .10, a); pail.set(a.x, walkHeight(a.x, a.z), a.z, avatar.root.rotation.y); } tackle.show(false); if (phase !== 'walk') { avatar.root.position.copy(S); avatar.walk(0, false); } else if (walking.pending) walking.goTo(null); if (koi) leave(0); }
    else if (message) say(message);
    phase = 'idle'; pull = steer = false; button.textContent = 'Fish'; button.setAttribute('aria-pressed', 'false'); document.body.classList.remove('angling');
  }

  // ── The koi ──
  /** A stream fish out of the deep water below: the same manners as a koi from the shoal (ecosystem.js). */
  function fromTheDeep({ kind, length, from }) {
    const body = stream.add(kind, length), home = target.clone().add(V(0, -.75, 6.5)), up = V(0, 1, 0), none = V(), ahead = V(), m = new THREE.Matrix4(), tip = new THREE.Quaternion(), long = V(0, 0, 1); inside(home); const position = from ? V(from.x, from.y, from.z) : home.clone().add(V(0, .15, -3.2)); inside(position); if (from) home.copy(position);
    return { kind, length, body, scale: body.scale, position, heading: from?.h ?? Math.PI, home: () => home, farewell() { stream.remove(body); }, place(p, heading, pitch = 0, roll = 0, vigour = 1) { ahead.set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch)); body.position.copy(p); body.quaternion.setFromRotationMatrix(m.lookAt(ahead, none, up)).multiply(tip.setFromAxisAngle(long, roll)); body.vigour = vigour; } };
  }
  function invite() { if (!koi) { const lucky = casts < 2, koiTurn = water === RIVERSIDE && casts > 1 && Math.random() < .2; casts++; const what = koiTurn ? null : shoals ? shoals.bites(target.x, target.z, lucky) : nextFish(casts); koi = what ? fromTheDeep(what) : koiTurn ? ecosystem.lure(target) : null; if (!koi) return; swim.p.copy(koi.position); swim.heading = koi.heading; swim.pitch = swim.roll = 0; } koi.leaving = 0; swim.vigour = 1; }
  function leave(full) { if (!koi) return; koi.leaving = 1e-3; koi.full = full; }
  const inside = p => water.inside(p);
  /** Swim towards a point; nearby, slow down, hang in the current and face `facing`. */
  function swimTo(to, speed, dt, facing = null) {
    a.subVectors(to, swim.p); const flat = Math.hypot(a.x, a.z), close = facing === null ? 0 : 1 - rise(flat, .15, .9); let turn = Math.atan2(a.x, a.z); if (facing !== null) { const d = Math.atan2(Math.sin(facing - turn), Math.cos(facing - turn)); turn += d * close; }
    const off = Math.atan2(Math.sin(turn - swim.heading), Math.cos(turn - swim.heading)); swim.heading += clamp(off, -1, 1) * Math.min(1, dt * 3.4); const go = Math.min(speed, flat * 2.4) * (close > .3 ? 1 : Math.max(.15, Math.cos(off))); swim.speed += (go - swim.speed) * Math.min(1, dt * 4);
    if (close > .3) swim.p.addScaledVector(a.setY(0).normalize(), swim.speed * dt); else { swim.p.x += Math.sin(swim.heading) * swim.speed * dt; swim.p.z += Math.cos(swim.heading) * swim.speed * dt; }
    swim.p.y += (to.y - swim.p.y) * Math.min(1, dt * 1.8); inside(swim.p); swim.vigour += (.35 + Math.min(1.6, swim.speed * 1.1) - swim.vigour) * Math.min(1, dt * 4); swim.pitch += (0 - swim.pitch) * Math.min(1, dt * 4); swim.roll += (0 - swim.roll) * Math.min(1, dt * 4);
    return flat;
  }
  const place = () => koi.place(swim.p, swim.heading, swim.pitch, swim.roll, swim.vigour);
  const mouthOf = into => into.set(Math.sin(swim.heading) * Math.cos(swim.pitch), Math.sin(swim.pitch), Math.cos(swim.heading) * Math.cos(swim.pitch)).multiplyScalar(.47 * koi.scale).add(swim.p);

  // ── The hand on the line ──
  function press(down) {
    if (phase === 'idle' || !down) { pull = false; return; }
    if (phase === 'ready') cast(); else if (phase === 'wait') strike(); else if (phase === 'hold' && t > .6) { if (small() && pail.room) keep(); else free(); } else if (phase === 'fight') pull = true;
  }
  /** What the button and the space bar are holding on to. */
  const line = { press, holds: () => phase === 'fight', other() { if (phase === 'hold' && t > .6) free(); else if (['ready', 'wait'].includes(phase)) grill(); } };
  function keep() { enter('keep'); say(''); }
  function cast() {
    enter('cast'); say('Casting…'); brim = water.level(S.x, S.z); tackle.level(brim); steer = true; eyeFrom(); swing = 0; hooked = false; lineShown = true; target.copy(S).addScaledVector(out, 4.5 + Math.random() * .5).addScaledVector(across, .15 + (Math.random() - .5) * .7); target.y = brim;
  }
  function strike() {
    quick = 20; rest({ gy: 1.12, gz: .18, ax: 0, ay: .86, az: .42, lean: -.10, brace: .35 }); sound('swish', .4);
    if (koi && hooks(bait, plan)) { hooked = true; pull = true; mouthOf(M); a.subVectors(M, S).setY(0); duel = newFight(small() ? lerp(.62, .76, clamp((koi.length - 22) / 20, 0, 1)) : lerp(.8, 1.05, clamp((koi.scale - .54) / .36, 0, 1)), Math.max(2.6, a.length() - .15)); swing = Math.atan2(a.dot(across), a.dot(out)); taken = 0; enter('fight'); say(touch ? 'Hooked! Hold to reel, let go when it runs.' : 'Hooked! Click to reel, click again when it runs. Or hold Space.'); river.stir(M.x, M.z, .9); tackle.splash(M.x, brim, M.z, 14, .8, .14); sound('splash', .5); buzz([60, 40, 90]); return; }
    if (koi && bait > plan.arrive) { leave(0); say('Too soon! The fish felt the line and turned away. Wait until the float goes under.'); buzz(30); } else say('You reel in. Nothing had found the bait yet.');
    haul();
  }
  function haul() { lineLength = tackle.tip.distanceTo(tackle.float.position); bob.p.copy(tackle.float.position); bob.last.copy(bob.p); enter('haul'); }
  function free() { enter('free'); say(`Back into ${water.name}, gently…`); sound('splash', .18); }

  // ── One moment of each part ──
  const parts = {
    walk() { if (!walking.pending) cancel(); },
    // Down on one knee at the water's edge, take the rod off its rest, and back up on to the bank.
    take(dt) {
      quick = 6; const k = rise(t, 0, .55), turn = Math.atan2(Math.sin(away.yaw - away.turn), Math.cos(away.yaw - away.turn)); S.y = ground(S.x, S.z); avatar.root.rotation.y = away.turn + turn * k; away.k = 1 - k;
      if (t < 1.15) { rest({ kneel: 1, step: 1, lean: .42, twist: -.12, tilt: -.16, look: -.5, nod: .5 }); laid(1); openWant[0].copy(tackle.wrists[0]); openWant[1].set(.19, now.kneel > .5 ? .56 : .75, .30); }
      else { if (hands === 'open') { tackle.hold(true); hands = 'rod'; sound('click', .7); } rest({}); quick = 4.6; if (t > 2.05) { away.k = 0; ready(); } }
    },
    ready() { quick = 4.6; rest({ sway: Math.sin(seconds * .8) * .01, look: Math.sin(seconds * .31) * .25, nod: .10 }); if (first && t > .1) { first = false; cast(); } },
    cast(dt) {
      if (t < .56) { quick = 9; rest({ gx: -.21, gy: 1.27, gz: .06, ax: -.24, ay: .93, az: -.34, twist: -.26, lean: -.09, brace: .3, sway: -.04, nod: 0 }); }
      else if (t < 1.0) { if (!swing) { swing = 1; sound('swish', 1); } quick = 19; rest({ gx: -.09, gy: 1.10, gz: .42, ax: .02, ay: .40, az: .92, twist: .14, lean: .14, sway: .03, nod: .05 }); }
      else { quick = 5; rest({}); }
      // The line runs out as the rod comes over; from there the float flies on by itself.
      if (swing === 1 && t > .56 && now.ay < .80 && now.az > .25) { swing = 2; away.air = t; away.time = .80; a.subVectors(target, bob.p).multiplyScalar(1 / away.time); a.y = (target.y + .04 - bob.p.y) / away.time + 4.9 * away.time; away.v = a.clone(); }
      if (swing === 2) {
        away.v.y -= 9.8 * dt; bob.p.addScaledVector(away.v, dt); bob.last.copy(bob.p); turned -= dt * 26;
        if (t - away.air >= away.time || bob.p.y < brim) { bob.p.copy(target); river.stir(target.x, target.z, .75); tackle.splash(target.x, brim, target.z, 12, .62, .05); sound('plop', .8); enter('wait'); invite(); plan = visit(Math.random, away.eager ?? 1); bait = 0; nibbled = -1; dip = .10; dipSpeed = -.6; say(touch ? 'Watch the float. When it goes under, tap Strike.' : 'Watch the float. When it goes under, press Strike or Space.'); }
      }
    },
    wait(dt) {
      quick = 4.2; const slack = 1 - Math.exp(-t * .11); target.z += dt * water.drift * Math.exp(-t * .11); inside(target);
      const state = koi ? fishingPhase(bait, plan) : 'waiting'; rest({ look: angleTo(target) * .7, nod: .20, sway: Math.sin(seconds * .8) * .008, lean: state === 'nibble' ? .12 : .06 });
      hook.set(target.x, brim - .39, target.z + slack * .12); if (state === 'bite') { taken += dt; hook.x -= out.z * -taken * .25; hook.addScaledVector(out, taken * .22); hook.y = brim - .55; } else taken = 0;
      if (koi) {
        // It noses up from downstream, facing the current as fish do, and hangs there making up its mind.
        const nose = state === 'nibble' ? .0 : state === 'bite' ? 0 : .20 + .05 * Math.sin(seconds * 1.3), reach = .47 * koi.scale + nose, circling = bait < plan.arrive; if (circling) goal.copy(target).addScaledVector(across, 1.7 * Math.sin(seconds * .33)).setZ(target.z + 1.9).setY(brim - .49); else goal.set(hook.x + Math.sin(seconds * .9) * .03, brim - .39 - reach * .1, hook.z + reach);
        const gap = swimTo(goal, circling ? 1.9 : state === 'bite' ? 1.2 : .8, dt, circling ? null : Math.PI); place(); if (bait < plan.arrive ? gap < 3.4 || bait < plan.arrive - .3 : bait > plan.arrive + 1.4 || gap < .22) bait += dt; else if (t > 16) bait += dt;
        
        if (state === 'nibble') { const which = plan.nibbles.findIndex(n => bait >= n && bait < n + NIBBLE); if (which !== nibbled) { nibbled = which; dipSpeed -= .9; river.stir(target.x, target.z, .22); buzz(18); say('Something is nibbling… not yet.'); } }
        if (state === 'bite') { if (nibbled !== 99) { nibbled = 99; dipSpeed -= 1.6; river.stir(target.x, target.z, .6); sound('plop', .5); buzz([90, 50, 90]); say('It is under — strike now!'); } }
        if (state === 'missed') { leave(0); say('It let go of the bait. Cast again when you like.'); haul(); return; }
      }
      if (!koi && t > 14) { if (!away.told) { away.told = true; say(shoals?.advice(S.x, S.z) || 'Nothing yet. Fish move on; so can you.'); } if (t > 26) { away.told = false; t = 0; invite(); if (koi) { plan = visit(Math.random, away.eager ?? 1); bait = 0; nibbled = -1; } } }
      const under = state === 'bite' ? -.42 : state === 'nibble' ? -.045 - .03 * Math.sin(bait * 31) : 0; pad.mark('bite', state === 'bite');
      dipSpeed += ((under - dip) * 170 - dipSpeed * 11) * dt; dip += dipSpeed * dt;
    },
    fight(dt) {
      const before = duel.distance, end = fight(duel, dt, pull), spent = 1 - duel.stamina; pad.mark('bite', false);
      // It swings from side to side on the line; ever closer to the surface as it tires.
      const wide = duel.side * (.18 + .55 * duel.force) * rise(duel.distance, .6, 2.6); swing += (wide - swing) * Math.min(1, dt * (.5 + 1.3 * duel.force)); const level = M.y; M.copy(S).addScaledVector(out, .15 + Math.cos(swing) * duel.distance).addScaledVector(across, Math.sin(swing) * duel.distance).setY(level); inside(M);
      const running = duel.run && !(pull && duel.stamina < .25), face = running ? Math.atan2(out.x, out.z) + duel.side * 1.15 : Math.atan2(tackle.tip.x - swim.p.x, tackle.tip.z - swim.p.z) + Math.sin(seconds * 3.1) * .35 * duel.force;
      const off = Math.atan2(Math.sin(face - swim.heading), Math.cos(face - swim.heading)); swim.heading += off * Math.min(1, dt * (2.2 + 3 * duel.force)); const deep = lerp(brim - .61, brim - .10, rise(spent + .35 * (1 - duel.distance / duel.start), .25, .95)) - .10 * duel.force; M.y += (deep - M.y) * Math.min(1, dt * 1.6);
      swim.vigour += ((running ? 2.1 : .9) * (.45 + .55 * duel.stamina) + .3 - swim.vigour) * Math.min(1, dt * 5); swim.roll += ((M.y > brim - .24 ? Math.sin(seconds * 6.5) * .55 * duel.force : 0) - swim.roll) * Math.min(1, dt * 6); swim.pitch = 0; mouthOf(a).sub(swim.p); swim.p.copy(M).sub(a); place();
      if ((taken -= dt) < 0 && M.y > brim - .31 && (running || duel.tension > .7)) { taken = .28 + Math.random() * .7; const s = .35 + .5 * duel.force; a.copy(swim.p).addScaledVector(b.set(Math.sin(swim.heading), 0, Math.cos(swim.heading)), -.35 * koi.scale); river.stir(a.x, a.z, s * 1.2); tackle.splash(a.x, brim, a.z, Math.round(8 + 14 * s), .55 + .6 * s, .13); sound('splash', s * .7); }
      if (duel.run !== lastRun) { lastRun = duel.run; if (duel.run) { river.stir(M.x, M.z, .5); buzz(35); } }
      const side = clamp(-angleTo(M), -1, 1), load = duel.tension; quick = 6; rest({ gx: -.11 + side * .05, gy: 1.06 + load * .05, gz: .21, ax: side * .52, ay: .84 - Math.max(0, load - .6) * .35, az: .56, lean: -.05 - load * .13, twist: -side * .30, look: -side * .8, nod: .22, brace: clamp(load * .95, 0, 1), sway: side * .03 + Math.sin(seconds * 13) * .004 * load, reeling: pull ? 1 : 0 });
      // The drum follows the line: in with the crank, out with a purr when the koi takes some.
      turned += pull ? dt * (6.5 + 3 * (1 - load)) : -(duel.distance - before) * 22;
      pad.ring(load / 1.1, load); pad.note(`${Math.max(0, duel.distance - .8).toFixed(1)} m`); pad.mark('danger', load > .9); pad.label(pull ? pad.latched ? 'Let go' : 'Reeling' : touch ? 'Hold to reel' : 'Reel'); if (load > .9 && seconds - (away.warned ?? 0) > .35) { away.warned = seconds; buzz(25); }
      if (duel.time > 2.2) say(load > .9 ? 'Too tight! Let go and give it line.' : duel.run && duel.stamina > .2 ? 'It is running. Let it go.' : pull ? 'Reeling in…' : 'It is resting. Reel now!');
      if (!end) return; pull = false; pad.loose();
      if (end === 'landed') { caught++; if (!small()) { away.record = best > 0 && koi.length > best; best = Math.max(best, koi.length); } else away.record = false; enter('land'); say('It is tired now. Reach down with both hands…'); return; }
      hooked = false; leave(20); buzz(end === 'snapped' ? [120] : [40]); if (end === 'snapped') { sound('snap'); lineShown = false; } river.stir(M.x, M.z, .9); tackle.splash(M.x, brim, M.z, 16, .8, .16); sound('splash', .6);
      say(end === 'snapped' ? 'The line snapped! When it runs, let go and give it line.' : 'The hook slipped out. Keep the line a little tight.'); haul();
    },
    // Rod on its rest, both hands under the fish, and up.
    land(dt) {
      quick = 5.5; const water = brim - avatar.root.position.y, side = -camSide; rest({ kneel: 1, step: 1, lean: t < .8 ? .55 : .98, brace: t < .8 ? .3 : 1, twist: 0, tilt: t < .85 ? -.12 : 0, look: t < .7 ? -.35 : 0, nod: .62 }); laid(1);
      const lift = rise(t, 1.65, 2.6); world(0, lerp(water - .05, .60, lift), lerp(.59, .52, lift), goal); swim.p.lerp(goal, Math.min(1, dt * (t < 1.6 ? 3.2 : 14))); const face = away.yaw + side * Math.PI / 2, off = Math.atan2(Math.sin(face - swim.heading), Math.cos(face - swim.heading)); swim.heading += off * Math.min(1, dt * 3.4); swim.roll += (Math.sin(seconds * 9) * .12 * (1 - lift) - swim.roll) * Math.min(1, dt * 6); swim.vigour += ((lift > .1 ? 1.5 : .8) - swim.vigour) * Math.min(1, dt * 5); mouthOf(M); place();
      if (t > .85 && hands === 'rod') { hands = 'open'; for (const i of [0, 1]) open[i].copy(tackle.wrists[i]); tackle.hold(false); sound('click', .6); } cradle(t < 1.45 ? -.06 : 0);
      if (t > 1.6) { want.lean = .16; want.brace = 0; want.nod = .45; } if (t > 1.72 && taken !== -9) { taken = -9; river.stir(swim.p.x, swim.p.z, 1); tackle.splash(swim.p.x, brim, swim.p.z, 34, .85, .24); sound('splash', .9); sound('flap', .7); buzz(60); }
      if (t > 2.75) { enter('hold'); dripping = 2.6; hooked = false; lineLength = 1.35; bob.p.copy(tackle.float.position); bob.last.copy(bob.p); say(`${VARIETIES[koi.kind]} · ${koi.length} cm · ${inWords(weigh(koi.length, koi.kind))}${away.record ? ' · your biggest yet!' : small() ? pail.room ? '' : ' · the bucket is full' : ' · too big for the bucket'}`); }
    },
    hold(dt) {
      quick = 5; const kick = Math.max(0, Math.sin(seconds * 1.9)) ** 14 + Math.max(0, Math.sin(seconds * 1.13 + 2)) ** 20; rest({ kneel: 1, step: 1, lean: .16, nod: .42, look: 0, sway: Math.sin(seconds * 21) * .010 * kick }); laid(1);
      world(Math.sin(seconds * 21) * .012 * kick, .60 + Math.sin(seconds * 1.4) * .008 + .02 * kick, .52, goal); swim.p.lerp(goal, Math.min(1, dt * 16)); swim.vigour += (.28 + 1.25 * kick - swim.vigour) * Math.min(1, dt * 9); swim.roll = Math.sin(seconds * 17) * .10 * kick - .10; swim.pitch = Math.sin(seconds * 1.1) * .03; place(); cradle(0);
      if (kick > .6 && !away.flap) { away.flap = true; sound('flap', .45); buzz(20); } else if (kick < .2) away.flap = false;
      if (dripping > 0) { const n = dripping; dripping -= dt; if (Math.floor(n * 16) !== Math.floor(dripping * 16)) tackle.drip(a.copy(swim.p).add(b.set(Math.sin(swim.heading), 0, Math.cos(swim.heading)).multiplyScalar((Math.random() - .5) * .7 * koi.scale)).setY(swim.p.y - .09)); }
      if (t > 14) small() && pail.room ? keep() : free();
    },
    // Round to the pail at their left, and in it goes.
    keep(dt) {
      quick = 6; local(pail.root.position, a); const px = a.x, py = a.y, pz = a.z, k = rise(t, .05, .75), down = rise(t, .75, 1.15); rest({ kneel: 1, step: 1, lean: lerp(.20, .52, k), twist: .62 * k, look: .35 * k, nod: .55 }); laid(1);
      if (koi) {
        world(lerp(0, px, k), lerp(.60, py + PAIL.rim + .20, k) - down * .20, lerp(.52, pz, k), goal); swim.p.lerp(goal, Math.min(1, dt * 14)); swim.roll *= 1 - Math.min(1, dt * 5); swim.pitch += (-.5 * down - swim.pitch) * Math.min(1, dt * 8); swim.vigour += (1.1 - swim.vigour) * Math.min(1, dt * 4); place(); cradle(0);
        if (t > 1.12) { const { body, kind, length } = koi; koi = null; pail.put(body); shoals?.kept(kind, length, S.x, S.z); sound('splash', .45); sound('plop', .7); buzz(25); a.copy(pail.root.position); tackle.splash(a.x, a.y + PAIL.water, a.z, 9, .42, .10); say(pail.room ? `${VARIETIES[kind]}, ${length} cm, into the bucket.` : 'The bucket is full. Grill a few by the fire, or trade them in the village.'); pad.note(`${full()} in the bucket`); }
      } else { openWant[0].set(px - .20, py + PAIL.rim + .16, pz + .04); openWant[1].set(px + .04, py + PAIL.rim + .18, pz - .04); }
      if (t > 1.65) { enter('free'); t = 1.2; }
    },
    free(dt) {
      quick = 5; const water = brim - avatar.root.position.y;
      if (t < 1.15) { rest({ kneel: 1, step: 1, lean: .98, brace: 1, nod: .62 }); laid(1); world(0, lerp(.60, water - .07, rise(t, 0, .85)), lerp(.52, .68, rise(t, 0, .85)), goal); swim.p.lerp(goal, Math.min(1, dt * 12)); swim.vigour += (.8 - swim.vigour) * Math.min(1, dt * 3); swim.roll *= 1 - Math.min(1, dt * 4); place(); cradle(0); return; }
      if (koi && !koi.leaving) { leave(75); swim.speed = .9; river.stir(swim.p.x, swim.p.z, .8); tackle.splash(swim.p.x, brim, swim.p.z, 10, .5, .16); sound('splash', .32); say(`Off it goes, unharmed.${best ? ` Your biggest koi: ${best} cm.` : ''}`); }
      if (t < 2.35) { rest({ kneel: 1, step: 1, lean: .42, twist: -.12, tilt: -.16, look: t < 1.75 ? .1 : -.4, nod: .4 }); laid(1); openWant[0].copy(t < 1.6 ? open[0] : tackle.wrists[0]); openWant[1].set(.19, .56, .30); }
      else { if (hands === 'open') { tackle.hold(true); hands = 'rod'; sound('click', .7); } quick = 4.6; rest({}); lineLength += (LINE - lineLength) * Math.min(1, dt * 2); if (t > 3.3) ready(); }
    },
    haul(dt) { quick = 6; rest({ ay: .62, az: .72, reeling: 1, look: angleTo(bob.p) * .5 }); if (t > .3) { const more = Math.min(lineLength - LINE, dt * 4.6); if (more > 0) { lineLength -= more; turned += more * 9; } } if (bob.p.y < brim + .08 && edge(bob.p.x, bob.p.z) < 0 && Math.floor(seconds * 6) !== Math.floor((seconds - dt) * 6)) river.stir(bob.p.x, bob.p.z, .24); if (t > 1.0 && lineLength <= LINE + .01) ready(); },
  };
  function ready() { enter('ready'); hooked = false; lineShown = true; lineLength = LINE; }
  /** The rod's place on the rest, seen from wherever the visitor has got to. */
  function laid(k) { local(laidGrip, a); b.copy(laidAim).applyAxisAngle(UP, -avatar.root.rotation.y); want.gx = a.x; want.gy = a.y; want.gz = a.z; want.ax = b.x; want.ay = b.y; want.az = b.z; if (hands === 'open') for (const name of names.slice(0, 6)) { now[name] = want[name]; rate[name] = 0; } }
  /** Both palms under the koi, a hand's width either side of its middle. */
  function cradle(lower) { local(swim.p, a); for (const i of [0, 1]) openWant[i].set(a.x + (i ? 1 : -1) * Math.max(.070, .19 * koi.scale), a.y - .105 * koi.scale - .035 + lower, a.z - .125); }

  function frame(dt, scenery) {
    seconds += dt; t += dt; parts[phase](dt); if (phase === 'idle') return;
    if (phase !== 'walk') {
      for (const name of names) spring(now, rate, name, want[name], quick, dt); const k = clamp(now.step, 0, 1); a.lerpVectors(S, E, k); if (away.k) a.lerp(away.from, away.k); a.y = lerp(ground(S.x, S.z), E.y, k); if (away.k) a.y = lerp(a.y, away.from.y, away.k); avatar.root.position.copy(a);
    } else laid(1);
    // Rod, then line, then the arms that hold them.
    const taut = phase === 'fight' ? duel.tension : phase === 'haul' ? .16 : phase === 'land' ? .06 : 0; if (phase === 'fight' || phase === 'land' && t < 1.6) toward.copy(M); else toward.copy(tackle.float.position);
    if (tackle.pose(dt, a.set(now.gx, now.gy, now.gz), b.set(now.ax, now.ay, now.az), toward, taut, now.reeling, turned) === undefined) avatar.root.updateWorldMatrix(true, false);
    const teeth = Math.floor(turned / .55); if (teeth !== clicked) { if (seconds - (away.tick ?? 0) > .045) { away.tick = seconds; sound('click', turned > (away.turned ?? 0) ? .55 : .9); } clicked = teeth; } away.turned = turned;
    float(dt, scenery);
    if (phase === 'walk') return;
    if (hands === 'open') { for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * 9)); avatar.angle(now, open, floor, true, STRIDE); } else tackle.follow(avatar.angle(now, tackle.wrists, floor, false, STRIDE));
  }
  function float(dt, { wind }) { drift.set(wind.x * .35, 0, wind.z * .35); layLine(tackle, bob, { water, brim, phase, t, seconds, target, dip, hook, hooked, mouth: M, tension: duel?.tension ?? 0, flying: phase === 'cast' && swing === 2, v: away.v, long: lineLength, across, shown: lineShown }, dt, drift); }

  // ── Where to look from ──
  let mate = 0, beside = 0;
  /** With a friend on the same bank the view opens towards them: from the other side of the angler, so that both are in it. */
  function company(dt) {
    let m = 0; if (phase === 'wait' && camera.aspect > 1.15) for (const o of others()) { a.set(o.x, 0, o.z).sub(S).setY(0); const side = a.dot(across), far = Math.abs(side); if (far > 1.2 && far < 3.8 && Math.abs(a.dot(out)) < 1.6 && (!m || far < Math.abs(m)) && spot.views.includes(-Math.sign(side))) m = side; }
    if (m) { mate = m; camSide = -Math.sign(m); } beside += ((m ? 1 : 0) - beside) * (1 - Math.exp(-dt * 2));
  }
  function look(dt) {
    if (!steer || still() || phase === 'walk') return; company(dt); const tall = camera.aspect < .8, near = phase === 'land' && t > .9 || phase === 'hold' || phase === 'keep' || phase === 'free' && t < 1.9;
    if (near) { const close = small() || phase === 'keep' ? .74 : 1; a.copy(E).addScaledVector(out, .3 + (tall ? 1.65 : 1.25) * close).addScaledVector(across, camSide * (tall ? 1.10 : 1.25) * close); a.y = E.y + (tall ? 1.20 : 1.0); b.copy(E).addScaledVector(out, .30); b.y = E.y + (tall ? .80 : .66); if (phase === 'keep') { b.addScaledVector(across, .22); b.y -= .16; } if (!tall) { b.y += .07; a.sub(b).multiplyScalar(.56 / Math.tan(camera.fov * Math.PI / 360)).add(b); } }
    else {
      const lean = phase === 'wait' ? (koi && bait > plan.arrive ? 1.0 : .55) : phase === 'fight' ? (tall ? -.35 : .2) : 0, side = tall ? .66 : 1.05; a.copy(S).addScaledVector(out, -2.6 + lean).addScaledVector(across, camSide * (side + lean * .12)); a.y = S.y + 2.12 - lean * .12; b.copy(S).addScaledVector(out, 2.3 + lean).addScaledVector(across, camSide * (tall ? .10 : 0)); b.y = S.y + (tall ? .62 : .60) - lean * .35;
      if (beside > .01) { a.addScaledVector(out, -1.05 * beside); a.y += .16 * beside; b.addScaledVector(across, mate * .56 * beside); }
      if (phase === 'fight') { b.addScaledVector(across, Math.sin(swing) * duel.distance * .22 - camSide * (tall ? .22 : .1)); b.y += tall ? .34 : .22; }
    }
    glide(eye.p, eye.v, a, near ? 2.6 : 1.9, dt); glide(eye.t, eye.w, b, near ? 2.6 : 1.9, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target);
  }
  // Clicking on the water does the same as the button: at a bite, and with a mouse also while reeling.
  input.when('tap', ({ ms, type }) => { if (ms > 600 || !(phase === 'fight' && type === 'mouse' || phase === 'wait' && koi && plan && fishingPhase(bait, plan) === 'bite')) return false; pad.tap(); return true; }, 20);
  controls.addEventListener('start', () => { steer = false; });

  // ── Buttons and keys ──
  button.addEventListener('click', () => { if (!avatar.root.visible) return; if (phase === 'idle') start(); else cancel('Rod put away.'); });

  return {
    get active() { return phase !== 'idle'; }, get busy() { return !['idle', 'ready'].includes(phase); }, get phase() { return phase; }, get state() { return { phase, t, bait, plan, duel, koi, steer, now, hands, S, E, out }; }, tackle, cancel, start, press,
    /** Close enough to the water, and clear enough of the bridge, to think of fishing. */
    near({ x, z }) { const still = Math.hypot(x - pond.x, z - pond.z) < 15, far = (still ? PONDSIDE : RIVERSIDE).edge(x, z); return far > -.2 && far < 2.4 && (still || Math.abs(z - bridge.z) > 4.2 && z > -34 && z < 30); },
    /** What friends need to see the same: goals, not positions (company/wire.js). */
    tell() {
      if (phase === 'idle') return null; const fight = phase === 'fight' || phase === 'land', state = phase === 'wait' && koi && plan ? fishingPhase(bait, plan) : 'waiting';
      return { as: 'fish', phase, t, want: names.map(name => want[name]), quick, open: [...openWant[0].toArray(), ...openWant[1].toArray()], open2: hands === 'open', spot: [S.x, S.z, away.yaw], target: [target.x, target.z], dip: state === 'bite' ? -.42 : state === 'nibble' ? -.05 : 0, hooked, mouth: fight ? M.toArray() : [0, 0, 0], taut: phase === 'fight' ? duel.tension : 0, pull, long: lineLength,
        fish: koi && !koi.leaving && ['fight', 'land', 'hold', 'keep', 'free'].includes(phase) ? { kind: koi.kind, length: koi.length, heading: swim.heading, roll: swim.roll } : null };
    },
    /** `scenery`: wind in metres a second, ambient and sun colours, night 0 to 1, and how eagerly the koi feed. */
    update(dt, scenery) {
      if (!dt) return; away.eager = scenery.eager * (shoals ? shoals.eager(target.x || S.x, target.z || S.z) : 1);
      if (phase !== 'idle') { frame(dt, scenery); if (phase !== 'idle') { look(dt); tackle.light(scenery.ambient, scenery.sun, scenery.night); tackle.drops(dt, (x, z) => river.stir(x, z, .10)); } }
      if (koi?.leaving) {
        koi.leaving += dt; const home = goal.copy(koi.home()), flat = swimTo(home, Math.min(2.4, .8 + koi.leaving * .5 + (koi.leaving > 6 ? 1 : 0)), dt); if (swim.p.y > brim - .24) swim.p.y -= dt * .35; place();
        if (flat < .3 || koi.leaving > 25) { koi.farewell(koi.full); koi = null; }
      }
    },
  };
}
