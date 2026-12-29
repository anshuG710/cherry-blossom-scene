// An afternoon at the river: the visitor walks to the bank, takes a rod from its rest, casts, waits for a fish, plays it, lifts it
// out with both hands and keeps it or lets it go. There are two rods. Fish with one in the hand, or cast both and set them in their
// forked sticks: bell and sign tell which of them has to be struck or reeled in. The same is done from the boat (boat.js), which
// then takes the place of the bank. The rules of the catch are in angling.js, everything held or thrown in tackle.js.
import * as THREE from 'three';
import { ground, riverX, riverWidth } from './landscape.js';
import { bridge, canWalk, clearWalk, walkingPath, walkHeight } from './navigation.js';
import { postRows, bareRow, lanternRows, secondTree } from './places.js';
import { makeTackle } from './tackle.js';
import { RIVERSIDE, PONDSIDE, waterBy } from './waters.js';
import { pond, pondGap } from './village/plan.js';
import { VARIETIES, SIGNS, isKoi, weigh, inWords, nextFish, visit, setPlan, fishingPhase, hooks, calling, signOf, newFight, fight, NIBBLE } from './angling.js';
import { PAIL } from './pail.js';
import { makeSigns } from './signs.js';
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
/** Two rods lie side by side at the angler's right; for the farther one they kneel a little farther over. */
const LIES = [-.36, -.66], OVER = [0, -.13];
/** On the bank the forked stick stands in the ground at the water's edge. A boat has another `foot`, and the rods lean on its side (`edge` metres along the rod, `dig` how deep the stick goes in). */
export const BANK = { foot: footing, edge: .66, dig: .14 };
/** Rod `which` on its rest beside whoever stands at `E`, looking `out` over the water: where the hand will find it, and which way it points. */
export function layRod(tackle, E, out, across, grip, aim, which = 0, { foot, edge, dig } = BANK) {
  grip.copy(E).addScaledVector(across, LIES[which]).addScaledVector(out, .10); grip.y = E.y + .165; aim.copy(out).multiplyScalar(.915).setY(.403).addScaledVector(across, -.05 - .10 * which).normalize();
  const a = lineA.copy(grip).addScaledVector(aim, edge), bottom = foot(a.x, a.z), tall = clamp((a.y - bottom + dig) / .62, dig ? .8 : .4, 1.8); tackle.rest.position.set(a.x, a.y - .455 * tall, a.z); tackle.rest.rotation.y = Math.atan2(out.x, out.z); tackle.rest.scale.set(1, tall, 1);
}
/** Where one kneels to take rod `which`. */
export const kneelBy = (E, across, which, into) => into.copy(E).addScaledVector(across, OVER[which]);
/** How far a set rod is bowed by what goes on at its hook. */
export const bowed = (state, seconds) => state === 'nibble' ? .10 + .12 * Math.max(0, Math.sin(seconds * 19)) : state === 'bite' ? .50 + .16 * Math.sin(seconds * 15) : state === 'on' ? .60 + .16 * Math.sin(seconds * 5.3) + .06 * Math.sin(seconds * 17) : 0;

export function makeFishing({ scene, avatar, ecosystem, stream, pail, pad, grill = () => {}, river, walking, camera, controls, input, stones = [], sound = () => {}, begin = () => {}, still = () => false, shoals = null, open: roomAt = () => true, others = () => [], afloat = () => false }) {
  const button = document.getElementById('fish-toggle'), { touch, say } = pad, buzz = pattern => { try { navigator.vibrate?.(pattern); } catch { /* not every browser */ } };

  // The water being fished, and how high it stands.
  let water = RIVERSIDE, brim = water.level(0, 0); const edge = (x, z) => water.edge(x, z);
  let phase = 'idle', t = 0, seconds = 0, pull = false, spot = null, duel = null, caught = 0, best = 0, first = true, hands = 'rod', steer = false, camSide = 1, dripping = 0, swing = 0, lastRun = false, casts = 0, berth = null, swivel = 0, pair = false, held = false;
  const S = V(), E = V(), K = V(), out = V(), across = V(), M = V(), a = V(), b = V(), c = V(), goal = V(), drift = V(), toward = V(), away = { yaw: 0, stand: 0 }, eye = { p: V(), v: V(), t: V(), w: V() };
  // Each rod has its own line, float and fish. `r` is the one in the hands, or the last that was; the other lies on its rest and fishes by itself.
  // `state`: 'dry' no line in the water, 'waiting', 'nibble', 'bite', 'on' hooked by itself, 'bare' the bait is gone, 'busy' in the hands with a fish or a line coming in.
  const rods = [0, 1].map(i => ({ i, tackle: makeTackle(scene, avatar), state: 'dry', koi: null, plan: null, bait: 0, since: 0, idle: 0, struck: false, hooked: false, shown: true, long: LINE, dip: 0, dipSpeed: 0, nibbled: -1, taken: 0, load: 0, turned: 0, clicked: 0, grip: V(), aim: V(), at: V(), target: V(), hook: V(), bob: { p: V(), last: V() }, swim: { p: V(), heading: 0, pitch: 0, roll: 0, vigour: 1, speed: 0 } }));
  let r = rods[0]; const second = () => rods[1 - r.i], nameOf = o => `Rod\u00a0${o.i + 1}`, urgent = o => o.state === 'bite' || o.state === 'on', wet = o => o.state !== 'dry' && o.state !== 'busy', signs = makeSigns(camera, 2);
  const place0 = () => berth ?? BANK, base = (x, z) => berth ? berth.foot(x, z) : ground(x, z);
  // Every part of the pose is a well-damped spring, so one movement flows into the next. `quick` is how eagerly they follow.
  const names = ANGLE, want = {}, now = {}, rate = {}, STILL = { gx: -.13, gy: 1.0, gz: .24, ax: .06, ay: .46, az: .88, kneel: 0, lean: .05, twist: .06, tilt: 0, look: 0, nod: .20, brace: 0, sway: 0, reeling: 0, step: 0 };
  for (const name of names) { now[name] = want[name] = STILL[name]; rate[name] = 0; } let quick = 5; const open = [V(), V()], openWant = [V(), V()];
  const local = (point, into) => avatar.root.worldToLocal(into.copy(point)), world = (x, y, z, into) => avatar.root.localToWorld(into.set(x, y, z)), angleTo = point => { local(point, c); return Math.atan2(c.x, c.z); };
  const floor = (x, z) => { world(x, 0, z, c); return place0().foot(c.x, c.z) - avatar.root.position.y; };

  const labels = { walk: '…', take: '…', ready: 'Cast', cast: '…', wait: 'Strike', set: '…', watch: '…', grab: '…', land: '…', hold: 'Let it go', keep: '…', free: '…', haul: '…' }, small = () => r.koi && !isKoi(r.koi.kind), full = () => pail.kept.length, room = () => !!r.koi && pail.fits(r.koi.length), supper = () => pail.kept.some(body => !isKoi(body.species));
  const inTub = () => `${full()} in the tub`, aside = next => next === 'hold' && room() ? 'Let it go' : ['ready', 'wait', 'watch'].includes(next) ? berth ? berth.words : supper() ? 'Grill the catch' : '' : '';
  function enter(next) { phase = next; t = 0; if (labels[next]) pad.label(next === 'hold' && room() ? 'Keep it' : labels[next]); pad.mark('fighting', next === 'fight'); pad.loose(); if (next !== 'fight') { pad.ring(0); pad.mark('danger', false); pad.note(full() ? inTub() : ''); } if (!['wait', 'watch', 'ready'].includes(next)) pad.mark('bite', false); pad.offer(aside(next)); }
  const rest = (over = {}) => Object.assign(want, STILL, over);

  // ── Start and stop ──
  /** `deck` is a place to fish from that is not on the bank: { stand, out, views, foot, edge, dig, tub, words, leave }. Whoever calls has already brought the visitor there. */
  function start(near = null, deck = null) {
    if (phase !== 'idle') cancel(); if (deck) spot = deck; else { const free = (x, z) => roomAt(x, z) && !others().some(o => Math.hypot(o.x - x, o.z - z) < 1.75), at = avatar.root.position; begin(); spot = (near && fishingSpot(at, stones, { near, free })) ?? fishingSpot(at, stones, { free }); if (!spot) { say(near ? 'There is no room left on this bank. Try another one.' : 'Walk to a clear stretch of the riverbank or the pond, then choose Fish.'); return; } }
    berth = deck; water = waterBy(spot.stand.x, spot.stand.z); casts = 0; pair = false; swivel = 0;
    S.copy(spot.stand); out.copy(spot.out); across.set(out.z, 0, -out.x); away.yaw = Math.atan2(out.x, out.z); camSide = spot.views.includes(1) ? 1 : -1; for (const name of names) rate[name] = 0;
    // The rods wait beside that place: butts on the bank, their weight in forked sticks at the water's edge.
    rise0(); K.copy(E); r = rods[0]; for (const o of rods) { Object.assign(o, { state: 'dry', hooked: false, shown: true, struck: false, long: LINE, dip: 0, dipSpeed: 0, load: 0 }); lay(o); o.bob.p.copy(o.grip).addScaledVector(o.aim, 3).setY(brim + .5); o.bob.last.copy(o.bob.p); o.tackle.lie(true); }
    r.tackle.show(true); r.tackle.hold(false); hands = 'open'; first = true; steer = false;
    button.textContent = pad.short ? 'Stop' : 'Put rod away'; button.setAttribute('aria-pressed', 'true'); document.body.classList.add('angling'); pad.claim(line);
    // The tub stands at the angler's left. Standing next to it, they bring it along.
    if (berth) { pail.set(berth.tub.x, berth.tub.y, berth.tub.z, berth.tub.yaw); arrive(); return; }
    a.copy(E).addScaledVector(across, PAIL.beside).addScaledVector(out, -.16); a.y = Math.max(footing(a.x, a.z), brim - .1) - .012; away.pail = a.clone(); if (pail.root.visible && pail.root.position.distanceTo(avatar.root.position) < 2.6 && pail.root.position.distanceTo(a) > .8) { avatar.load = true; avatar.walk(0, false); pail.carry(true); } else pail.set(a.x, a.y, a.z, away.yaw);
    enter('walk'); say(['Two rods are waiting by the water.', shoals?.advice(S.x, S.z)].filter(Boolean).join(' '));
    if (Math.hypot(S.x - avatar.root.position.x, S.z - avatar.root.position.z) < .3) arrive(); else if (!walking.goTo({ x: S.x, z: S.z }, arrive)) cancel('Walk to a clear stretch of the riverbank or the pond, then choose Fish.');
  }
  /** How high everything stands: the bank, or a deck that rises and sinks with the river. */
  function rise0() { S.y = base(S.x, S.z); E.copy(S).addScaledVector(out, STRIDE); E.y = place0().foot(E.x, E.z); brim = water.level(S.x, S.z); for (const o of rods) o.tackle.level(brim); }
  function lay(o) { layRod(o.tackle, E, out, across, o.grip, o.aim, o.i, place0()); kneelBy(E, across, o.i, o.at); }
  function arrive() {
    walking.set(false); if (pail.carried) { pail.set(away.pail.x, away.pail.y, away.pail.z, away.yaw); sound('wood', .5); } enter('take'); say(''); rest({ gx: -.36, gy: .17, gz: .1 }); for (const name of names) now[name] = STILL[name];
    away.from = avatar.root.position.clone(); away.turn = avatar.root.rotation.y; for (const i of [0, 1]) open[i].set(i ? .275 : -.275, .80, .06); eyeFrom(); steer = true;
  }
  function eyeFrom() { eye.p.copy(camera.position); eye.t.copy(controls.target); eye.v.set(0, 0, 0); eye.w.set(0, 0, 0); }
  /** Everything away again. A fish at the bait or on a line finds its own way home. */
  function cancel(message = '') {
    if (phase !== 'idle') { pad.leave(line); pad.clear(message); signs.clear(); if (pail.carried) { world(0, 0, PAIL.before, a); pail.set(a.x, walkHeight(a.x, a.z), a.z, avatar.root.rotation.y); } for (const o of rods) { o.tackle.show(false); o.state = 'dry'; if (o.koi) leave(o, 0); } if (phase !== 'walk') { avatar.root.position.copy(S); avatar.root.rotation.y = away.yaw; avatar.walk(0, false); } else if (walking.pending) walking.goTo(null); }
    else if (message) say(message);
    phase = 'idle'; pull = steer = false; button.textContent = 'Fish'; button.setAttribute('aria-pressed', 'false'); document.body.classList.remove('angling'); berth = null;
  }

  // ── The fish ──
  const ahead = V(), none = V(), long = V(0, 0, 1), m4 = new THREE.Matrix4(), tip = new THREE.Quaternion();
  const turnedTo = (into, heading, pitch, roll) => { ahead.set(Math.sin(heading) * Math.cos(pitch), Math.sin(pitch), Math.cos(heading) * Math.cos(pitch)); return into.setFromRotationMatrix(m4.lookAt(ahead, none, UP)).multiply(tip.setFromAxisAngle(long, roll)); };
  /** A stream fish out of the deep water below: the same manners as a koi from the shoal (ecosystem.js). */
  function fromTheDeep({ kind, length, from }, target) {
    const body = stream.add(kind, length), home = target.clone().add(V(0, -.75, 6.5)); inside(home); const position = from ? V(from.x, from.y, from.z) : home.clone().add(V(0, .15, -3.2)); inside(position); if (from) home.copy(position);
    return { kind, length, body, scale: body.scale, position, heading: from?.h ?? Math.PI, home: () => home, farewell() { stream.remove(body); }, place(p, heading, pitch = 0, roll = 0, vigour = 1) { body.position.copy(p); turnedTo(body.quaternion, heading, pitch, roll); body.vigour = vigour; } };
  }
  function invite(r) {
    const { target, swim } = r; r.plan = visit(Math.random, (away.eager ?? 1) * (shoals ? shoals.eager(target.x, target.z) : 1)); r.bait = r.idle = 0; r.nibbled = -1; r.taken = 0;
    // One koi at a time comes over from the shoal.
    if (!r.koi) { const lucky = casts < 2, koiTurn = water === RIVERSIDE && casts > 1 && !rods.some(o => o.koi?.shoal) && Math.random() < .2; casts++; const what = koiTurn ? null : shoals ? shoals.bites(target.x, target.z, lucky) : nextFish(casts), koi = what ? fromTheDeep(what, target) : koiTurn ? ecosystem.lure(target) : null; if (!koi) return; koi.shoal = koiTurn; r.koi = koi; swim.p.copy(koi.position); swim.heading = koi.heading; swim.pitch = swim.roll = 0; }
    r.koi.leaving = 0; swim.vigour = 1;
  }
  function leave(r, full) { if (!r.koi) return; r.koi.leaving = 1e-3; r.koi.full = full; }
  const inside = p => water.inside(p);
  /** Swim towards a point; nearby, slow down, hang in the current and face `facing`. */
  function swimTo(swim, to, speed, dt, facing = null) {
    a.subVectors(to, swim.p); const flat = Math.hypot(a.x, a.z), close = facing === null ? 0 : 1 - rise(flat, .15, .9); let turn = Math.atan2(a.x, a.z); if (facing !== null) { const d = Math.atan2(Math.sin(facing - turn), Math.cos(facing - turn)); turn += d * close; }
    const off = Math.atan2(Math.sin(turn - swim.heading), Math.cos(turn - swim.heading)); swim.heading += clamp(off, -1, 1) * Math.min(1, dt * 3.4); const go = Math.min(speed, flat * 2.4) * (close > .3 ? 1 : Math.max(.15, Math.cos(off))); swim.speed += (go - swim.speed) * Math.min(1, dt * 4);
    if (close > .3) swim.p.addScaledVector(a.setY(0).normalize(), swim.speed * dt); else { swim.p.x += Math.sin(swim.heading) * swim.speed * dt; swim.p.z += Math.cos(swim.heading) * swim.speed * dt; }
    swim.p.y += (to.y - swim.p.y) * Math.min(1, dt * 1.8); inside(swim.p); swim.vigour += (.35 + Math.min(1.6, swim.speed * 1.1) - swim.vigour) * Math.min(1, dt * 4); swim.pitch += (0 - swim.pitch) * Math.min(1, dt * 4); swim.roll += (0 - swim.roll) * Math.min(1, dt * 4);
    return flat;
  }
  const place = ({ koi, swim } = r) => koi.place(swim.p, swim.heading, swim.pitch, swim.roll, swim.vigour);
  const mouthOf = (into, { koi, swim } = r) => into.set(Math.sin(swim.heading) * Math.cos(swim.pitch), Math.sin(swim.pitch), Math.cos(swim.heading) * Math.cos(swim.pitch)).multiplyScalar(.47 * koi.scale).add(swim.p);

  // ── The hand on the line ──
  function press(down) {
    held = down; if (phase === 'idle' || !down) { pull = false; return; }
    if (phase === 'ready') urgent(second()) ? go(1 - r.i) : cast(); else if (phase === 'wait') strike(); else if (phase === 'watch') { const i = calling(rods); if (i >= 0) go(i); else say('Both floats are quiet. The bells will tell you.'); } else if (phase === 'hold' && t > .6) { if (room()) keep(); else free(); } else if (phase === 'fight') pull = true;
  }
  /** What the button and the space bar are holding on to; `rod` is a tap on the sign of one of the two. */
  const line = {
    press, holds: () => phase === 'fight', other() { if (phase === 'hold' && t > .6) free(); else if (['ready', 'wait', 'watch'].includes(phase)) berth ? berth.leave() : grill(); },
    rod(i) {
      const o = rods[i]; if (!o || !['ready', 'wait', 'watch'].includes(phase)) return; const mine = o === r && phase !== 'watch';
      if (mine) { if (phase === 'ready') cast(); else if (r.state === 'bite') strike(); else say('This one is in your hands. Wait until the float goes under.'); return; }
      // With a bite on the rod in hand there is no time for the other.
      if (phase === 'wait' && r.state === 'bite') { strike(); return; } if (o.state === 'waiting' || o.state === 'nibble') say(`${nameOf(o)} is fishing. Its bell will tell you.`); else go(i);
    },
  };
  /** To the other rod, for whatever it needs: a strike decided now, whatever it takes to get there. */
  function go(i) { const o = rods[i], why = urgent(o) ? 'strike' : o.state === 'bare' ? 'reel' : 'cast'; if (why === 'strike') o.struck = true; if (!pair) { pair = true; say(`${nameOf(second())} goes out as well. Leave this one on its rest.`); } if (hands === 'rod') { away.next = { i, why }; enter('set'); } else reach(i, why); }
  function reach(i, why) { r = rods[i]; away.why = why; enter('grab'); if (why === 'strike') { say(`Quick, ${nameOf(r).toLowerCase()}!`); } }
  function keep() { enter('keep'); say(''); }
  function cast() {
    rise0(); enter('cast'); say('Casting…'); steer = true; eyeFrom(); swing = 0; r.hooked = false; r.shown = true; r.state = 'dry'; r.target.copy(S).addScaledVector(out, 4.5 + Math.random() * .5).addScaledVector(across, (pair ? r.i ? -1.45 : .55 : .15) + (Math.random() - .5) * (pair ? .4 : .7)); inside(r.target); r.target.y = brim;
  }
  function strike() {
    const { koi, bait, plan } = r; quick = 20; rest({ gy: 1.12, gz: .18, ax: 0, ay: .86, az: .42, lean: -.10, brace: .35 }); sound('swish', .4);
    if (koi && (r.struck || hooks(bait, plan))) { r.struck = false; r.hooked = true; r.state = 'busy'; r.load = 0; pull = held; mouthOf(M); a.subVectors(M, S).setY(0); duel = newFight(small() ? lerp(.62, .76, clamp((koi.length - 22) / 20, 0, 1)) : lerp(.8, 1.05, clamp((koi.scale - .54) / .36, 0, 1)), Math.max(2.6, a.length() - .15)); swing = Math.atan2(a.dot(across), a.dot(out)); r.taken = 0; enter('fight'); say(touch ? 'Hooked! Hold to reel, let go when it runs.' : 'Hooked! Click to reel, click again when it runs. Or hold Space.'); river.stir(M.x, M.z, .9); r.tackle.splash(M.x, brim, M.z, 14, .8, .14); sound('splash', .5); buzz([60, 40, 90]); return; }
    r.struck = false; if (koi && bait > plan.arrive) { leave(r, 0); say('Too soon! The fish felt the line and turned away. Wait until the float goes under.'); buzz(30); } else say('You reel in. Nothing had found the bait yet.');
    haul();
  }
  function haul() { r.long = r.tackle.tip.distanceTo(r.tackle.float.position); r.bob.p.copy(r.tackle.float.position); r.bob.last.copy(r.bob.p); r.state = 'busy'; r.load = 0; enter('haul'); }
  function free() { enter('free'); say(`Back into ${water.name}, gently…`); sound('splash', .18); }

  // ── A line in the water ──
  /** Held or set: the float drifts and bobs, a fish noses up to the bait, nibbles, bites, and gives up. Says how things stand. */
  function tend(r, dt) {
    const { target, hook, swim, koi, plan } = r, set = r !== rodInHand(), before = r.state, speak = text => { if (!['fight', 'cast', 'land', 'hold'].includes(phase)) say(text); };
    r.since += dt; const slack = 1 - Math.exp(-r.since * .11); target.z += dt * water.drift * Math.exp(-r.since * .11); inside(target);
    const here = koi && !koi.leaving, state = before === 'bare' ? 'bare' : here ? fishingPhase(r.bait, plan) : 'waiting'; if (state === 'missed') return state; r.state = state;
    hook.set(target.x, brim - .39, target.z + slack * .12); if (state === 'bite' || state === 'on') { r.taken = Math.min(1.5, r.taken + dt); hook.x += out.z * r.taken * .25; hook.addScaledVector(out, r.taken * .22); hook.y = brim - .55; } else r.taken = 0;
    if (state === 'on') { a.copy(across).multiplyScalar(Math.sin(seconds * 1.1 + r.i) * .30 * dt); target.add(a); }
    if (here) {
      // It noses up from downstream, facing the current as fish do, and hangs there making up its mind.
      const nose = state === 'nibble' || state === 'bite' || state === 'on' ? 0 : .20 + .05 * Math.sin(seconds * 1.3), far = .47 * koi.scale + nose, circling = r.bait < plan.arrive; if (circling) goal.copy(target).addScaledVector(across, 1.7 * Math.sin(seconds * .33)).setZ(target.z + 1.9).setY(brim - .49); else goal.set(hook.x + Math.sin(seconds * .9) * .03, brim - .39 - far * .1, hook.z + far);
      const gap = swimTo(swim, goal, circling ? 1.9 : state === 'bite' || state === 'on' ? 1.2 : .8, dt, circling ? null : Math.PI); if (state === 'on') swim.vigour = Math.max(swim.vigour, 1.7); place(r); if (r.struck) { /* the hand is on its way to the rod: it does not get off now */ } else if (r.bait < plan.arrive ? gap < 3.4 || r.bait < plan.arrive - .3 : r.bait > plan.arrive + 1.4 || gap < .22) r.bait += dt; else if (r.since > 16) r.bait += dt;
      if (state === 'nibble') { const which = plan.nibbles.findIndex(n => r.bait >= n && r.bait < n + NIBBLE); if (which !== r.nibbled) { r.nibbled = which; r.dipSpeed -= .9; river.stir(target.x, target.z, .22); buzz(18); if (set) sound('bell', .3); speak(set ? `${nameOf(r)}: something is nibbling… not yet.` : 'Something is nibbling… not yet.'); } }
      if (state === 'bite' && before !== 'bite') { r.dipSpeed -= 1.6; river.stir(target.x, target.z, .6); sound('plop', .5); if (set) sound('bell', 1); buzz([90, 50, 90]); speak(set ? `${nameOf(r)}: it is under — strike now!` : 'It is under — strike now!'); }
      if (state === 'on' && before !== 'on') { river.stir(target.x, target.z, .8); sound('bell', 1); buzz([120, 60, 120]); speak(`${nameOf(r)}: it has hooked itself. Reel it in!`); r.rang = seconds; }
      if (state === 'on' && seconds - (r.rang ?? 0) > 2.4) { r.rang = seconds; sound('bell', .6); river.stir(target.x, target.z, .5); }
    } else if (state === 'waiting' && !koi && (r.idle += dt) > 14) { if (!r.told) { r.told = true; speak(shoals?.advice(S.x, S.z) || 'Nothing yet. Fish move on; so can you.'); } if (r.idle > 26) { r.told = false; r.idle = 0; invite(r); } }
    const under = state === 'bite' ? -.42 : state === 'on' ? -.34 - .10 * Math.sin(seconds * 4.1) : state === 'nibble' ? -.045 - .03 * Math.sin(r.bait * 31) : state === 'bare' ? .03 : 0;
    r.dipSpeed += ((under - r.dip) * 170 - r.dipSpeed * 11) * dt; r.dip += r.dipSpeed * dt; return state;
  }
  /** The rod somebody is holding, if they are. */
  const rodInHand = () => hands === 'rod' ? r : null;
  /** A rod on its rest, with its line out or not. */
  function lying(o, dt, scenery) {
    if (wet(o)) { if (tend(o, dt) === 'missed') { leave(o, 0); o.state = 'bare'; if (!['fight', 'cast', 'land', 'hold'].includes(phase)) say(`${nameOf(o)}: the fish has gone, and the bait with it. Reel in and cast again.`); } } else if (o.state === 'dry') o.long += (LINE - o.long) * Math.min(1, dt * 2);
    o.load += (bowed(o.state, seconds) - o.load) * Math.min(1, dt * 16); local(o.grip, a); b.copy(o.aim).applyAxisAngle(UP, -avatar.root.rotation.y); toward.copy(wet(o) ? o.hook : o.tackle.float.position); o.tackle.pose(dt, a, b, toward, o.load, 0, o.turned); string(o, dt, scenery);
  }

  // ── One moment of each part ──
  /** Down on one knee beside rod `r`, both hands on their way to it or just off it. */
  const stoop = (over = {}) => rest({ kneel: 1, step: 1, lean: .46 + .08 * r.i, twist: -.12 - .10 * r.i, tilt: -.16 + .34 * r.i, look: -.5, nod: .5, sway: -.05 * r.i, ...over }), idle = () => { openWant[0].set(-.15, .50, .34); openWant[1].set(.17, .56, .36); };
  function letGo() { if (hands !== 'rod') return; hands = 'open'; for (const i of [0, 1]) open[i].copy(r.tackle.wrists[i]); r.tackle.hold(false); sound('click', .6); }
  function takeUp() { if (hands !== 'open') return; r.tackle.hold(true); hands = 'rod'; sound('click', .7); }
  const parts = {
    walk() { if (!walking.pending) cancel(); },
    // Down on one knee at the water's edge, take the rod off its rest, and back up on to the bank.
    take(dt) {
      quick = 6; const k = rise(t, 0, .55), turn = Math.atan2(Math.sin(away.yaw - away.turn), Math.cos(away.yaw - away.turn)); S.y = base(S.x, S.z); avatar.root.rotation.y = away.turn + turn * k; away.k = 1 - k;
      if (t < 1.15) { stoop({ lean: .42 }); laid(1); openWant[0].copy(r.tackle.wrists[0]); openWant[1].set(.19, now.kneel > .5 ? .56 : .75, .30); }
      else { takeUp(); rest({}); quick = 4.6; if (t > 2.05) { away.k = 0; ready(); } }
    },
    ready() {
      quick = 4.6; const o = second(), call = urgent(o); rest({ sway: Math.sin(seconds * .8) * .01, look: call ? angleTo(o.target) * .7 : Math.sin(seconds * .31) * .25, nod: .10 }); pad.label(call ? `${o.state === 'on' ? 'Reel in' : 'Strike'} ${nameOf(o).toLowerCase()}` : 'Cast'); pad.mark('bite', call);
      // Whoever fishes with two has them both out: this one goes back by itself.
      if (first && t > .1) { first = false; cast(); } else if (pair && !call && t > .35) cast();
    },
    cast(dt) {
      const { bob, target, tackle } = r;
      if (t < .56) { quick = 9; rest({ gx: -.21, gy: 1.27, gz: .06, ax: -.24, ay: .93, az: -.34, twist: -.26, lean: -.09, brace: .3, sway: -.04, nod: 0 }); }
      else if (t < 1.0) { if (!swing) { swing = 1; sound('swish', 1); } quick = 19; const aim = pair ? clamp(-angleTo(target), -.4, .4) : 0; rest({ gx: -.09, gy: 1.10, gz: .42, ax: .02 - aim, ay: .40, az: .92, twist: .14, lean: .14, sway: .03, nod: .05 }); }
      else { quick = 5; rest({}); }
      // The line runs out as the rod comes over; from there the float flies on by itself.
      if (swing === 1 && t > .56 && now.ay < .80 && now.az > .25) { swing = 2; away.air = t; away.time = .80; a.subVectors(target, bob.p).multiplyScalar(1 / away.time); a.y = (target.y + .04 - bob.p.y) / away.time + 4.9 * away.time; away.v = a.clone(); }
      if (swing === 2) {
        away.v.y -= 9.8 * dt; bob.p.addScaledVector(away.v, dt); bob.last.copy(bob.p); r.turned -= dt * 26;
        if (t - away.air >= away.time || bob.p.y < brim) {
          bob.p.copy(target); river.stir(target.x, target.z, .75); tackle.splash(target.x, brim, target.z, 12, .62, .05); sound('plop', .8); r.state = 'waiting'; r.since = 0; r.dip = .10; r.dipSpeed = -.6; r.told = false; invite(r); const o = second();
          // One line in the water is held; with two of them both rods go into their sticks, the first while the second is cast.
          if (pair) { away.next = o.state === 'dry' ? { i: o.i, why: 'cast' } : null; enter('set'); say(''); } else { enter('wait'); say(`${touch ? 'Watch the float. When it goes under, tap Strike.' : 'Watch the float. When it goes under, press Strike or Space.'}${casts < 2 && !away.knows ? touch ? ' Tap Rod 2 to set out both.' : ' Press 2 to set out both rods.' : ''}`); }
        }
      }
    },
    wait(dt) {
      quick = 4.2; const state = tend(r, dt); rest({ look: angleTo(r.target) * .7, nod: .20, sway: Math.sin(seconds * .8) * .008, lean: state === 'nibble' ? .12 : .06 }); pad.mark('bite', state === 'bite');
      if (state === 'missed') { leave(r, 0); say('It let go of the bait. Cast again when you like.'); haul(); }
    },
    // The rod goes on to its rest, with its line out or dry; then on to the other one, or hands on the knees and both floats in sight.
    set(dt) {
      quick = 7; stoop(); laid(1); if (hands === 'open') { idle(); if (wet(r)) watchOver(dt); } else { if (wet(r)) tend(r, dt); if (t > .70) { letGo(); away.knows = true; if (r.plan) r.plan = setPlan(r.plan); } }
      if (t > .95) { const next = away.next; away.next = null; if (next) reach(next.i, next.why); else { enter('watch'); say(touch ? 'Both rods are set. Tap when one calls you.' : 'Both rods are set. Press Space when one calls you.'); } }
    },
    watch(dt) {
      quick = 4; if (wet(r)) watchOver(dt); const i = calling(rods), o = i >= 0 ? rods[i] : rods[Math.floor(seconds / 3.3) % 2], loud = i >= 0 && urgent(o); rest({ kneel: 1, step: 1, lean: .14, look: clamp(wet(o) ? angleTo(o.target) * .85 : -.4, -.8, .8), nod: .14, sway: Math.sin(seconds * .8) * .008 }); laid(1); idle();
      pad.mark('bite', loud); pad.label(i < 0 ? 'Watching' : `${o.state === 'bite' ? 'Strike' : o.state === 'on' ? 'Reel in' : o.state === 'bare' ? 'Bait' : 'Cast'} ${nameOf(o).toLowerCase()}`);
    },
    grab(dt) {
      quick = 9; if (wet(r)) watchOver(dt); if (t < .40) { stoop(); laid(1); for (const i of [0, 1]) openWant[i].copy(r.tackle.wrists[i]); return; }
      takeUp(); if (away.why === 'strike') strike(); else if (away.why === 'reel') { say('Fresh bait…'); haul(); } else { quick = 5; rest({}); if (t > .95) cast(); }
    },
    fight(dt) {
      const { swim, koi, tackle } = r, before = duel.distance, end = fight(duel, dt, pull), spent = 1 - duel.stamina; pad.mark('bite', false);
      // It swings from side to side on the line; ever closer to the surface as it tires.
      const wide = duel.side * (.18 + .55 * duel.force) * rise(duel.distance, .6, 2.6); swing += (wide - swing) * Math.min(1, dt * (.5 + 1.3 * duel.force)); const level = M.y; M.copy(S).addScaledVector(out, .15 + Math.cos(swing) * duel.distance).addScaledVector(across, Math.sin(swing) * duel.distance).setY(level); inside(M);
      const running = duel.run && !(pull && duel.stamina < .25), face = running ? Math.atan2(out.x, out.z) + duel.side * 1.15 : Math.atan2(tackle.tip.x - swim.p.x, tackle.tip.z - swim.p.z) + Math.sin(seconds * 3.1) * .35 * duel.force;
      const off = Math.atan2(Math.sin(face - swim.heading), Math.cos(face - swim.heading)); swim.heading += off * Math.min(1, dt * (2.2 + 3 * duel.force)); const deep = lerp(brim - .61, brim - .10, rise(spent + .35 * (1 - duel.distance / duel.start), .25, .95)) - .10 * duel.force; M.y += (deep - M.y) * Math.min(1, dt * 1.6);
      swim.vigour += ((running ? 2.1 : .9) * (.45 + .55 * duel.stamina) + .3 - swim.vigour) * Math.min(1, dt * 5); swim.roll += ((M.y > brim - .24 ? Math.sin(seconds * 6.5) * .55 * duel.force : 0) - swim.roll) * Math.min(1, dt * 6); swim.pitch = 0; mouthOf(a).sub(swim.p); swim.p.copy(M).sub(a); place();
      if ((r.taken -= dt) < 0 && M.y > brim - .31 && (running || duel.tension > .7)) { r.taken = .28 + Math.random() * .7; const s = .35 + .5 * duel.force; a.copy(swim.p).addScaledVector(b.set(Math.sin(swim.heading), 0, Math.cos(swim.heading)), -.35 * koi.scale); river.stir(a.x, a.z, s * 1.2); tackle.splash(a.x, brim, a.z, Math.round(8 + 14 * s), .55 + .6 * s, .13); sound('splash', s * .7); }
      if (duel.run !== lastRun) { lastRun = duel.run; if (duel.run) { river.stir(M.x, M.z, .5); buzz(35); } }
      const side = clamp(-angleTo(M), -1, 1), load = duel.tension; quick = 6; rest({ gx: -.11 + side * .05, gy: 1.06 + load * .05, gz: .21, ax: side * .52, ay: .84 - Math.max(0, load - .6) * .35, az: .56, lean: -.05 - load * .13, twist: -side * .30, look: -side * .8, nod: .22, brace: clamp(load * .95, 0, 1), sway: side * .03 + Math.sin(seconds * 13) * .004 * load, reeling: pull ? 1 : 0 });
      // The drum follows the line: in with the crank, out with a purr when the fish takes some.
      r.turned += pull ? dt * (6.5 + 3 * (1 - load)) : -(duel.distance - before) * 22;
      pad.ring(load / 1.1, load); pad.note(`${Math.max(0, duel.distance - .8).toFixed(1)} m`); pad.mark('danger', load > .9); pad.label(pull ? pad.latched ? 'Let go' : 'Reeling' : touch ? 'Hold to reel' : 'Reel'); if (load > .9 && seconds - (away.warned ?? 0) > .35) { away.warned = seconds; buzz(25); }
      if (duel.time > 2.2) say(load > .9 ? 'Too tight! Let go and give it line.' : duel.run && duel.stamina > .2 ? 'It is running. Let it go.' : pull ? 'Reeling in…' : 'It is resting. Reel now!');
      if (!end) return; pull = false; pad.loose();
      if (end === 'landed') { caught++; if (!small()) { away.record = best > 0 && koi.length > best; best = Math.max(best, koi.length); } else away.record = false; enter('land'); say('It is tired now. Reach down with both hands…'); return; }
      r.hooked = false; leave(r, 20); buzz(end === 'snapped' ? [120] : [40]); if (end === 'snapped') { sound('snap'); r.shown = false; } river.stir(M.x, M.z, .9); tackle.splash(M.x, brim, M.z, 16, .8, .16); sound('splash', .6);
      say(end === 'snapped' ? 'The line snapped! When it runs, let go and give it line.' : 'The hook slipped out. Keep the line a little tight.'); haul();
    },
    // Rod on its rest, both hands under the fish, and up.
    land(dt) {
      const { swim, koi, tackle } = r; quick = 5.5; const water = brim - avatar.root.position.y, side = -camSide; rest({ kneel: 1, step: 1, lean: t < .8 ? .55 : .98, brace: t < .8 ? .3 : 1, twist: 0, tilt: t < .85 ? -.12 : 0, look: t < .7 ? -.35 : 0, nod: .62 }); laid(1);
      const lift = rise(t, 1.65, 2.6); world(0, lerp(water - .05, .60, lift), lerp(.59, .52, lift), goal); swim.p.lerp(goal, Math.min(1, dt * (t < 1.6 ? 3.2 : 14))); const face = away.yaw + side * Math.PI / 2, off = Math.atan2(Math.sin(face - swim.heading), Math.cos(face - swim.heading)); swim.heading += off * Math.min(1, dt * 3.4); swim.roll += (Math.sin(seconds * 9) * .12 * (1 - lift) - swim.roll) * Math.min(1, dt * 6); swim.vigour += ((lift > .1 ? 1.5 : .8) - swim.vigour) * Math.min(1, dt * 5); mouthOf(M); place();
      if (t > .85) letGo(); cradle(t < 1.45 ? -.06 : 0);
      if (t > 1.6) { want.lean = .16; want.brace = 0; want.nod = .45; } if (t > 1.72 && r.taken !== -9) { r.taken = -9; river.stir(swim.p.x, swim.p.z, 1); tackle.splash(swim.p.x, brim, swim.p.z, 34, .85, .24); sound('splash', .9); sound('flap', .7); buzz(60); }
      if (t > 2.75) { enter('hold'); dripping = 2.6; r.hooked = false; r.long = 1.35; r.bob.p.copy(tackle.float.position); r.bob.last.copy(r.bob.p); say(`${VARIETIES[koi.kind]} · ${koi.length} cm · ${inWords(weigh(koi.length, koi.kind))}${away.record ? ' · your biggest yet!' : ''}${room() ? '' : pail.full ? ' · the tub is full' : ' · no room left for it in the tub'}`); }
    },
    hold(dt) {
      const { swim, koi } = r; quick = 5; const kick = Math.max(0, Math.sin(seconds * 1.9)) ** 14 + Math.max(0, Math.sin(seconds * 1.13 + 2)) ** 20; rest({ kneel: 1, step: 1, lean: .16, nod: .42, look: 0, sway: Math.sin(seconds * 21) * .010 * kick }); laid(1);
      world(Math.sin(seconds * 21) * .012 * kick, .60 + Math.sin(seconds * 1.4) * .008 + .02 * kick, .52, goal); swim.p.lerp(goal, Math.min(1, dt * 16)); swim.vigour += (.28 + 1.25 * kick - swim.vigour) * Math.min(1, dt * 9); swim.roll = Math.sin(seconds * 17) * .10 * kick - .10; swim.pitch = Math.sin(seconds * 1.1) * .03; place(); cradle(0);
      if (kick > .6 && !away.flap) { away.flap = true; sound('flap', .45); buzz(20); } else if (kick < .2) away.flap = false;
      if (dripping > 0) { const n = dripping; dripping -= dt; if (Math.floor(n * 16) !== Math.floor(dripping * 16)) r.tackle.drip(a.copy(swim.p).add(b.set(Math.sin(swim.heading), 0, Math.cos(swim.heading)).multiplyScalar((Math.random() - .5) * .7 * koi.scale)).setY(swim.p.y - .09)); }
      if (t > (pair ? 7 : 14)) room() ? keep() : free();
    },
    // Round on their knees to the tub at their left, and in it goes.
    keep(dt) {
      quick = 6; const { koi, swim } = r; local(pail.root.position, a); const px = a.x, py = a.y, pz = a.z, k = rise(t, .05, .80), down = rise(t, .80, 1.20); rest({ kneel: 1, step: 1, lean: lerp(.20, .56, k), twist: .30 * k, look: .20 * k, nod: .55 }); laid(1);
      if (koi) {
        world(lerp(0, px * .82, k), lerp(.60, py + PAIL.rim + .19, k) - down * .20, lerp(.52, pz * .86, k), goal); swim.p.lerp(goal, Math.min(1, dt * 14)); swim.roll *= 1 - Math.min(1, dt * 5); swim.pitch += (0 - swim.pitch) * Math.min(1, dt * 8); swim.vigour += (1.1 - swim.vigour) * Math.min(1, dt * 4); place(); cradle(0);
        if (t > 1.18) {
          // A koi leaves the shoal for it and is drawn with the other fish from here on.
          const { kind, length } = koi; let { body } = koi; if (!body) { body = stream.add(kind, length, koi.seed); body.position.copy(swim.p); turnedTo(body.quaternion, swim.heading, swim.pitch, swim.roll); koi.farewell(0, true); }
          r.koi = null; pail.put(body); shoals?.kept(kind, length, S.x, S.z); sound('splash', .45 + .4 * body.scale); sound('plop', .7); buzz(25); a.copy(pail.root.position); r.tackle.splash(a.x, a.y + PAIL.water, a.z, Math.round(9 + 14 * body.scale), .42, .16); say(pail.full ? 'The tub is full. Grill a few by the fire, or trade them in the village.' : `${VARIETIES[kind]}, ${length} cm, into the tub.`); pad.note(inTub());
        }
      } else { openWant[0].set(px * .82 - .20, py + PAIL.rim + .16, pz * .8); openWant[1].set(px * .82 + .16, py + PAIL.rim + .18, pz * .8); }
      if (t > 1.65) { enter('free'); t = 1.2; }
    },
    free(dt) {
      const { koi, swim } = r; quick = 5; const water = brim - avatar.root.position.y;
      if (t < 1.15) { rest({ kneel: 1, step: 1, lean: .98, brace: 1, nod: .62 }); laid(1); world(0, lerp(.60, water - .07, rise(t, 0, .85)), lerp(.52, .68, rise(t, 0, .85)), goal); swim.p.lerp(goal, Math.min(1, dt * 12)); swim.vigour += (.8 - swim.vigour) * Math.min(1, dt * 3); swim.roll *= 1 - Math.min(1, dt * 4); place(); cradle(0); return; }
      if (koi && !koi.leaving) { leave(r, 75); swim.speed = .9; river.stir(swim.p.x, swim.p.z, .8); r.tackle.splash(swim.p.x, brim, swim.p.z, 10, .5, .16); sound('splash', .32); say(`Off it goes, unharmed.${best ? ` Your biggest koi: ${best} cm.` : ''}`); }
      if (pair && t > 1.45) { r.state = 'dry'; enter('watch'); return; }
      if (t < 2.35) { stoop({ lean: .42, look: t < 1.75 ? .1 : -.4, nod: .4 }); laid(1); openWant[0].copy(t < 1.6 ? open[0] : r.tackle.wrists[0]); openWant[1].set(.19, .56, .30); }
      else { takeUp(); quick = 4.6; rest({}); r.long += (LINE - r.long) * Math.min(1, dt * 2); if (t > 3.3) ready(); }
    },
    haul(dt) { const { bob } = r; quick = 6; rest({ ay: .62, az: .72, reeling: 1, look: angleTo(bob.p) * .5 }); if (t > .3) { const more = Math.min(r.long - LINE, dt * 4.6); if (more > 0) { r.long -= more; r.turned += more * 9; } } if (bob.p.y < brim + .08 && edge(bob.p.x, bob.p.z) < 0 && Math.floor(seconds * 6) !== Math.floor((seconds - dt) * 6)) river.stir(bob.p.x, bob.p.z, .24); if (t > 1.0 && r.long <= LINE + .01) ready(); },
  };
  function ready() { r.state = 'dry'; r.hooked = false; r.shown = true; r.long = LINE; enter('ready'); }
  /** The line of the rod that was last in the hands, once it lies on its rest like the other. */
  function watchOver(dt) { if (tend(r, dt) !== 'missed') return; leave(r, 0); r.state = 'bare'; say(`${nameOf(r)}: the fish has gone, and the bait with it. Reel in and cast again.`); }
  /** The rod's place on the rest, seen from wherever the visitor has got to. */
  function laid() { local(r.grip, a); b.copy(r.aim).applyAxisAngle(UP, -avatar.root.rotation.y); want.gx = a.x; want.gy = a.y; want.gz = a.z; want.ax = b.x; want.ay = b.y; want.az = b.z; if (hands === 'open') for (const name of names.slice(0, 6)) { now[name] = want[name]; rate[name] = 0; } }
  /** Both palms under the fish, a hand's width either side of its middle. */
  function cradle(lower) { const { koi, swim } = r; local(swim.p, a); for (const i of [0, 1]) openWant[i].set(a.x + (i ? 1 : -1) * Math.max(.070, .19 * koi.scale), a.y - .105 * koi.scale - .035 + lower, a.z - .125); }

  function frame(dt, scenery) {
    seconds += dt; t += dt; if (berth) { rise0(); for (const o of rods) lay(o); } parts[phase](dt); if (phase === 'idle') return;
    // Kneeling, they turn to the tub and back again; for the farther rod they move over a little.
    const turn = phase === 'keep' && t < 1.3 ? .95 : 0; swivel += (turn - swivel) * (1 - Math.exp(-dt * 7)); K.lerp(r.at, 1 - Math.exp(-dt * 7));
    if (phase !== 'walk') {
      if (phase !== 'take') avatar.root.rotation.y = away.yaw + swivel;
      for (const name of names) spring(now, rate, name, want[name], quick, dt); const k = clamp(now.step, 0, 1); a.lerpVectors(S, K, k); if (away.k) a.lerp(away.from, away.k); a.y = lerp(base(S.x, S.z), E.y, k); if (away.k) a.y = lerp(a.y, away.from.y, away.k); avatar.root.position.copy(a);
    } else laid();
    // Rod, then line, then the arms that hold them.
    const set = hands === 'open' && wet(r); r.load += ((set ? bowed(r.state, seconds) : 0) - r.load) * Math.min(1, dt * 16);
    const taut = phase === 'fight' ? duel.tension : phase === 'haul' ? .16 : phase === 'land' ? .06 : r.load; if (phase === 'fight' || phase === 'land' && t < 1.6) toward.copy(M); else toward.copy(set ? r.hook : r.tackle.float.position);
    r.tackle.pose(dt, a.set(now.gx, now.gy, now.gz), b.set(now.ax, now.ay, now.az), toward, taut, now.reeling, r.turned);
    const teeth = Math.floor(r.turned / .55); if (teeth !== r.clicked) { if (seconds - (away.tick ?? 0) > .045) { away.tick = seconds; sound('click', r.turned > (away.turned ?? 0) ? .55 : .9); } r.clicked = teeth; } away.turned = r.turned;
    string(r, dt, scenery); lying(second(), dt, scenery);
    if (phase !== 'walk') { if (hands === 'open') { for (const i of [0, 1]) open[i].lerp(openWant[i], 1 - Math.exp(-dt * 9)); avatar.angle(now, open, floor, true, STRIDE); } else r.tackle.follow(avatar.angle(now, r.tackle.wrists, floor, false, STRIDE)); }
    show();
  }
  function string(o, dt, { wind }) {
    const { water: w, tackle, bob, target, dip, hook, hooked, long, shown } = { water, ...o }, mine = o === r, now = wet(o) && !(mine && ['cast', 'haul'].includes(phase)) ? 'wait' : mine ? phase : 'ready'; drift.set(wind.x * .35, 0, wind.z * .35);
    layLine(tackle, bob, { water: w, brim, phase: now, t: now === 'wait' ? o.since : t, seconds: seconds + o.i * 1.7, target, dip, hook, hooked, mouth: M, tension: mine ? duel?.tension ?? 0 : 0, flying: mine && phase === 'cast' && swing === 2, v: away.v, long, across, shown }, dt, drift);
  }
  /** What each rod needs, on the pad and over its float. */
  const signFor = o => o === r && phase === 'fight' ? signOf(duel) : o === r && ['cast', 'haul', 'land', 'hold', 'keep', 'free', 'take', 'walk'].includes(phase) || o.struck ? 'busy' : o.state === 'busy' ? 'busy' : o.state;
  function show() {
    const all = rods.map(signFor); pad.rods(['idle', 'walk', 'take'].includes(phase) ? null : all); if (still()) { signs.clear(); return; }
    rods.forEach((o, i) => { const [words, loud] = SIGNS[all[i]]; if (loud > (pair ? 0 : 1)) signs.show(i, o === r && phase === 'fight' ? a.copy(M).setY(brim + .42) : a.copy(o.target).setY(brim + .46), pair ? `${i + 1} · ${words}` : words, all[i], loud); else signs.hide(i); });
  }

  // ── Where to look from ──
  let mate = 0, beside = 0;
  /** With a friend on the same bank the view opens towards them: from the other side of the angler, so that both are in it. */
  function company(dt) {
    let m = 0; if ((phase === 'wait' || phase === 'watch') && camera.aspect > 1.15) for (const o of others()) { a.set(o.x, 0, o.z).sub(S).setY(0); const side = a.dot(across), far = Math.abs(side); if (far > 1.2 && far < 3.8 && Math.abs(a.dot(out)) < 1.6 && (!m || far < Math.abs(m)) && spot.views.includes(-Math.sign(side))) m = side; }
    if (m) { mate = m; camSide = -Math.sign(m); } beside += ((m ? 1 : 0) - beside) * (1 - Math.exp(-dt * 2));
  }
  let both = 0;
  function look(dt) {
    if (!steer || still() || phase === 'walk') return; company(dt); const tall = camera.aspect < .8, near = phase === 'land' && t > .9 || phase === 'hold' || phase === 'keep' || phase === 'free' && t < 1.9; both += ((pair && !['fight', 'land', 'hold', 'keep'].includes(phase) ? 1 : 0) - both) * (1 - Math.exp(-dt * 2));
    if (near) { const close = small() ? .74 : phase === 'keep' ? .86 : 1; a.copy(E).addScaledVector(out, .3 + (tall ? 1.65 : 1.25) * close).addScaledVector(across, camSide * (tall ? 1.10 : 1.25) * close); a.y = E.y + (tall ? 1.20 : 1.0); b.copy(E).addScaledVector(out, .30); b.y = E.y + (tall ? .80 : .66); if (phase === 'keep') { b.addScaledVector(across, .26); b.y -= .16; a.y += .16; } if (!tall) { b.y += .07; a.sub(b).multiplyScalar(.56 / Math.tan(camera.fov * Math.PI / 360)).add(b); } }
    else {
      const here = r.koi && r.plan && r.bait > r.plan.arrive, lean = phase === 'wait' ? (here ? 1.0 : .55) : phase === 'watch' ? .3 : phase === 'fight' ? (tall ? -.35 : .2) : 0, side = tall ? .66 : 1.05; a.copy(S).addScaledVector(out, -2.6 + lean).addScaledVector(across, camSide * (side + lean * .12)); a.y = S.y + 2.12 - lean * .12; b.copy(S).addScaledVector(out, 2.3 + lean).addScaledVector(across, camSide * (tall ? .10 : 0)); b.y = S.y + (tall ? .62 : .60) - lean * .35;
      // Two floats lie farther apart than one: back a little, and the middle between them in the middle.
      if (both > .01) { a.addScaledVector(out, -(tall ? 1.15 : .45) * both); a.y += .46 * both; b.addScaledVector(across, -.42 * both); if (tall) a.addScaledVector(across, -.30 * both); }
      if (beside > .01) { a.addScaledVector(out, -1.05 * beside); a.y += .16 * beside; b.addScaledVector(across, mate * .56 * beside); }
      if (phase === 'fight') { b.addScaledVector(across, Math.sin(swing) * duel.distance * .22 - camSide * (tall ? .22 : .1)); b.y += tall ? .34 : .22; }
    }
    glide(eye.p, eye.v, a, near ? 2.6 : 1.9, dt); glide(eye.t, eye.w, b, near ? 2.6 : 1.9, dt); camera.position.copy(eye.p); controls.target.copy(eye.t); camera.lookAt(controls.target);
  }
  // Clicking on the water does the same as the button: when a rod calls, and with a mouse also while reeling.
  input.when('tap', ({ ms, type }) => { if (ms > 600 || !(phase === 'fight' && type === 'mouse' || phase === 'wait' && r.state === 'bite' || phase === 'watch' && rods.some(urgent))) return false; pad.tap(); return true; }, 20);
  controls.addEventListener('start', () => { steer = false; });

  // ── Buttons and keys ──
  button.addEventListener('click', () => { if (!avatar.root.visible) return; if (phase === 'idle') { if (!afloat()) start(); } else cancel(pair ? 'Rods put away.' : 'Rod put away.'); });

  return {
    get active() { return phase !== 'idle'; }, get busy() { return !['idle', 'ready'].includes(phase); }, get phase() { return phase; }, get state() { const { bait, plan, koi } = r; return { phase, t, bait, plan, duel, koi, steer, now, hands, S, E, out, across, rods, r, pair, brim }; }, get tackle() { return r.tackle; }, rods, cancel, start, press, rod: i => line.rod(i), other: () => line.other(),
    /** Close enough to the water, and clear enough of the bridge, to think of fishing. */
    near({ x, z }) { const still = Math.hypot(x - pond.x, z - pond.z) < 15, far = (still ? PONDSIDE : RIVERSIDE).edge(x, z); return far > -.2 && far < 2.4 && (still || Math.abs(z - bridge.z) > 4.2 && z > -34 && z < 30); },
    /** What friends need to see the same: goals, not positions (company/wire.js). */
    tell() {
      if (phase === 'idle') return null; const { koi, swim, target } = r, fighting = phase === 'fight' || phase === 'land', dipOf = o => ({ bite: -.42, on: -.36, nibble: -.05 })[o.state] ?? 0, o = second();
      return { as: 'fish', phase, t, want: names.map(name => want[name]), quick, open: [...openWant[0].toArray(), ...openWant[1].toArray()], open2: hands === 'open', spot: [S.x, S.z, away.yaw], target: [target.x, target.z], dip: dipOf(r), hooked: r.hooked, mouth: fighting ? M.toArray() : [0, 0, 0], taut: phase === 'fight' ? duel.tension : 0, pull, long: r.long,
        fish: koi && !koi.leaving && ['fight', 'land', 'hold', 'keep', 'free'].includes(phase) ? { kind: koi.kind, length: koi.length, heading: swim.heading, roll: swim.roll } : null,
        rods: { mine: r.i, wet: wet(r), turn: phase === 'keep' && t < 1.3 ? .95 : 0, deck: berth ? S.y : -1, other: { wet: wet(o), target: [o.target.x, o.target.z], sign: ['nibble', 'bite', 'on'].indexOf(o.state) + 1 }, sign: ['nibble', 'bite', 'on'].indexOf(r.state) + 1 } };
    },
    /** `scenery`: wind in metres a second, ambient and sun colours, night 0 to 1, and how eagerly the koi feed. */
    update(dt, scenery) {
      if (!dt) return; away.eager = scenery.eager;
      if (phase !== 'idle') { frame(dt, scenery); if (phase !== 'idle') { look(dt); for (const { tackle } of rods) { tackle.light(scenery.ambient, scenery.sun, scenery.night); tackle.drops(dt, (x, z) => river.stir(x, z, .10)); } } }
      for (const o of rods) {
        const { koi, swim } = o; if (!koi?.leaving) continue;
        koi.leaving += dt; const home = goal.copy(koi.home()), flat = swimTo(swim, home, Math.min(2.4, .8 + koi.leaving * .5 + (koi.leaving > 6 ? 1 : 0)), dt); if (swim.p.y > brim - .24) swim.p.y -= dt * .35; place(o);
        if (flat < .3 || koi.leaving > 25) { koi.farewell(koi.full); o.koi = null; }
      }
    },
  };
}
