// A villager's body from moment to moment. The simulation says where someone is; the body follows on foot behind it, with weight: it
// gathers speed, leans into turns, slows down in time, and every foot that bears weight stays where it was put. Sitting down, getting
// up and every change from one thing to the next go through the movement in between.
import { SIZE, HIP, PELVIS, TRUNK, HEAD, FOOT, HAND, TOOL, CHEST, SHRUG, TOE, KNEE, AXIS, ANKLE, lerp, sm, clamp, turnBy, ankleOver } from './skeleton.js';
import { gait, skip, match, clip, known } from './motion.js';
import * as poses from './poses.js';
import { seatOf, before, sense, reach } from './seats.js';
import { handy } from './things.js';
import { walkHeight, canWalk } from '../navigation.js';

const { sin, cos, abs, max, min, hypot, exp, PI, sqrt, atan2, floor, sign } = Math, { POSES, LOADS, FIDGETS, luck, noise } = poses;
const ease = (dt, rate) => 1 - exp(-dt * rate), spot = {}, NEAR = 14, STEPS = 30;

/** Someone's body, standing where they are. */
export function makeActor(p, i, kid) {
  const size = p.height / 1.985, n = (i * .6180339) % 1, face = { jaw: 0, round: 0, smile: 0, closed: 0, cheek: 0, press: 0, swallow: 0, speak: 0, brow: 0 };
  return handy({ p, row: i, size, k: 1 / size, luck: n, age: p.age, kid, stoop: p.age > 74 ? .16 : p.age > 62 ? .05 : 0, lefty: luck(i, 3) < .11 ? 1 : 0, ladder: i % 2, x: p.x, y: 0, z: p.z, yaw: p.turn, spin: 0, way: p.turn, speed: 0, cruise: 1.3, trail: [], px: p.x, pz: p.z, sim: 0, here: false, dodge: 0, waited: 0, shift: { x: 0, z: 0 }, push: { x: 0, z: 0 }, facing: null,
    phase: n * 3, pace: 0, wheel: 0, t: n * 40, since: 0, puff: 0, seat: null, sits: null, down: 0, turned: 0, P: new Float32Array(SIZE), Q: new Float32Array(SIZE), V: new Float32Array(SIZE), was: new Float32Array(SIZE), off: new Float32Array(SIZE), rate: new Float32Array(SIZE), age0: 9, key: '', base: '', fresh: true, load: [1, 1],
    feet: [0, 1].map(() => ({ x: 0, z: 0, yaw: 0, on: false, step: -1, long: .35, fx: 0, fz: 0, fyaw: 0, ox: 0, oz: 0, oyaw: 0, y: 0, pitch: 0, roll: 0, ready: false })), ground: [0, 1].map(() => ({ y: 0, pitch: 0, roll: 0 })), trod: 0, energy: 1, mood: .6, habit: 'stand', stays: 0, greet: 9, met: -200, food: 1, eats: false, game: null, act: null, nod: 0, toward: 0, talk: null, gazeAt: null, gaze: { yaw: 0, pitch: 0, vy: 0, vp: 0, eyeX: 0, eyeY: 0 }, fidget: null, next: 6 + n * 20, face, ...face, root: null });
}
/** Set down without a walk: at the start, after the clock has been turned, or when somebody comes out of a house. */
export function place(a, spots) {
  const p = a.p; a.x = a.px = p.x; a.z = a.pz = p.z; a.yaw = a.way = p.turn; a.y = walkHeight(p.x, p.z); a.speed = a.spin = a.sim = a.dodge = a.yields = 0; a.trail.length = 0; a.shift.x = a.shift.z = 0; a.here = true; a.fresh = true; a.key = ''; a.sits = a.waits ? null : seatOf(p, spots); a.down = a.sits ? 1 : 0; a.turned = 1; if (a.sits) settle(a, a.sits.turn);
}
/** Root of a body on its seat: the hips stay on it whichever way the legs are brought round. */
function settle(a, way) { before(a.sits, a.size, spot, way); a.x = spot.x; a.z = spot.z; a.yaw = a.way = way; a.speed = 0; a.trail.length = 0; const y = a.sits.floor ? lerp(walkHeight(a.x, a.z), a.sits.y, sm((a.down - .35) / .4)) : walkHeight(a.x, a.z); a.y = y; }

// ── Where the body goes ──────────────────────────────────────────────────────
/** How long it takes to get down and up again, in seconds. */
const lowering = (a, s) => (s.ledge ? 5.2 : s.floor ? 2.5 : 1.8) * (a.age > 66 ? 1.45 : a.kid ? .8 : 1), rising = (a, s) => (s.ledge ? 4.4 : s.floor ? 2.2 : 1.5) * (a.age > 66 ? 1.45 : a.kid ? .8 : 1);
export function travel(a, dt, spots, others, open) {
  const p = a.p, jump = hypot(p.x - a.px, p.z - a.pz); a.px = p.x; a.pz = p.z; p.held = false; a.sim += ((dt > 0 ? jump / dt : 0) - a.sim) * ease(dt, 5); a.t += dt; a.since += dt;
  const seat = a.wants = a.waits ? null : seatOf(p, spots), rush = a.sim > 5; a.floor0 = a.y;
  // Up from the last seat before going anywhere, and down onto the next one.
  if (a.sits) {
    const stay = seat === a.sits; a.sits.swivel && stay && a.down >= 1 ? a.turned = min(1, a.turned + dt / 1.3) : 0;
    if (stay && a.down < 1) a.down = min(1, a.down + dt / lowering(a, a.sits)); else if (!stay) { if (a.sits.swivel && a.turned > 0) a.turned = max(0, a.turned - dt / 1.1); else a.down = max(0, a.down - dt / rising(a, a.sits)); }
    trailOn(a, jump); if (rush && !stay || lengthOf(a) > 11) { place(a, spots); return; }
    if (a.down > 0 || stay) { settle(a, a.sits.turn + (a.sits.swivel ?? 0) * (1 - sm(a.turned))); a.spin = 0; return; } a.sits = null; a.turned = 0;
  }
  trailOn(a, jump); let left = lengthOf(a); if (left > 9 || jump > 4 || rush && left > 3) { place(a, spots); return; }
  // Where to stand in the end.
  if (!p.moving) {
    if (seat) before(seat, a.size, spot); else { spot.x = p.x + a.shift.x + a.push.x; spot.z = p.z + a.shift.z + a.push.z; spot.turn = a.facing ?? p.turn; }
    const dx = spot.x - a.x, dz = spot.z - a.z, d = hypot(dx, dz);
    if (!a.trail.length && d > .5) { a.trail.push({ x: spot.x, z: spot.z }); left = d; }
    if (!a.trail.length) {                                        // here: small steps until everything is just so
      const v = min(.45, d * 2.4); a.speed += clamp(v - a.speed, -dt * 2.8, dt * 1.6); if (d > .004) { const go = min(d, a.speed * dt); a.x += dx / d * go; a.z += dz / d * go; } else a.speed = 0; a.way = a.yaw;
      swing(a, dt, spot.turn, p.wheels ? 3 : 4.6, p.wheels ? 1.2 : 2.0); if (seat && d < .05 && abs(turnBy(spot.turn - a.yaw)) < .10 && a.speed < .12) { a.sits = seat; a.down = .001; a.turned = seat.swivel ? 0 : 1; }
      a.y += (walkHeight(a.x, a.z) - a.y) * ease(dt, 12); a.pace += (0 - a.pace) * ease(dt, 6); return;
    }
    const end = a.trail.at(-1); if (hypot(end.x - spot.x, end.z - spot.z) < .7) { end.x = spot.x; end.z = spot.z; left = lengthOf(a); }
  }
  // On the way: keep up with the simulation, a stride behind it, and slow down in time to stop.
  if (p.moving && a.sim > .3) a.cruise += (min(a.sim, 4.2) - a.cruise) * ease(dt, 2); let want = p.moving ? left < .3 && a.speed < .1 ? 0 : a.sim + (left - abs(a.dodge) * .6 - .45) * 1.1 : sqrt(2 * 1.5 * max(0, left - .02)); want = clamp(want, 0, a.cruise > 1.8 ? a.cruise * 1.4 + .1 : max(a.cruise * 1.06, min(a.cruise * 1.22 + .12, 1.9 * sqrt(a.size)))); if (rush) want = a.sim * 1.3;
  while (a.trail.length > 1 && (hypot(a.trail[0].x - a.x, a.trail[0].z - a.z) < max(.24, a.speed * .22) || past(a, a.trail[0], a.trail[1]))) a.trail.shift();
  if (a.trail.length) {
    let ahead = .32 + a.speed * .26, x = a.x, z = a.z, tx = a.trail[0].x, tz = a.trail[0].z; for (const q of a.trail) { const d = hypot(q.x - x, q.z - z); tx = q.x; tz = q.z; if (d >= ahead) { tx = x + (q.x - x) * ahead / d; tz = z + (q.z - z) * ahead / d; break; } ahead -= d; x = q.x; z = q.z; }
    let dx = tx - a.x, dz = tz - a.z; const d = hypot(dx, dz) || 1e-6; dx /= d; dz /= d; step(a, dt, dx, dz, p.moving ? left + 4 : left, others, open); a.waited = a.yields > .5 ? a.waited + dt : max(0, a.waited - dt * .5); p.held = p.moving && left > 1.1 && a.waited > 0 && a.waited < 5;      // the simulation waits for a body that waits
    if (abs(a.dodge) > .01) { const k = a.dodge / (.5 + .35 * a.speed); const nx = dx + dz * k, nz = dz - dx * k, l = hypot(nx, nz) || 1; dx = nx / l; dz = nz / l; } want *= 1 - .6 * a.yields;
    const to = atan2(dx, dz), off = turnBy(to - a.yaw); if (d > .06) { swing(a, dt, to, p.wheels ? 3.6 : 6.5, a.speed < .3 ? 3.2 : 4.4); a.way += turnBy(to - a.way) * ease(dt, a.speed < .25 ? 30 : 11); } want *= a.speed < .5 ? clamp((1.35 - abs(off)) / .7) : clamp(1.35 - abs(off) * .7, .3, 1);
    a.speed += clamp(want - a.speed, -dt * (rush ? 40 : 3), dt * (rush ? 40 : 2.1 + (a.cruise > 2 ? 1.6 : 0))); let go = a.speed * dt; const last = a.trail.length === 1; if (last && !p.moving) go = min(go, d); a.x += sin(a.way) * go; a.z += cos(a.way) * go;
    if (!p.moving && last && hypot(a.trail[0].x - a.x, a.trail[0].z - a.z) < .07) a.trail.length = 0;
  } else a.speed = max(0, a.speed - dt * 3);
  const most = (1.5 + a.speed * .6) * dt; a.y += rush ? walkHeight(a.x, a.z) - a.y : clamp((walkHeight(a.x, a.z) - a.y) * ease(dt, 9 + a.speed * 2), -most, most); a.pace += (clamp(a.speed / (.75 * a.size)) - a.pace) * ease(dt, 7);
}
/** Turning has weight as well: a damped spring, no faster than feet can follow, and once begun not changed for the other way round. */
function swing(a, dt, to, stiff, most) { let e = turnBy(to - a.yaw); if (abs(e) > 2.5 && a.spin * e < 0 && abs(a.spin) > .4) e += sign(a.spin) * 2 * PI; a.spin += clamp(e * stiff * stiff - 2 * stiff * a.spin, -26, 26) * min(dt, .04); a.spin = clamp(a.spin, -most, most); const go = a.spin * dt; a.yaw += abs(go) > abs(e) && sign(go) === sign(e) ? e : go; }
/** Whoever stepped aside does not go back for a crumb already passed. */
const past = (a, p, q) => { const x = a.x - p.x, z = a.z - p.z; return x * (q.x - p.x) + z * (q.z - p.z) > 0 && x * x + z * z < 1.5; };
/** Crumbs behind the simulation's walker. */
function trailOn(a, jump) {
  const p = a.p; if (!p.moving && jump < .01) return; if (!a.p.moving && a.p.row && !a.trail.length) return; const T = a.trail, n = T.length, last = T[n - 1], prev = n > 1 ? T[n - 2] : a;
  if (last && hypot(p.x - prev.x, p.z - prev.z) < .22 && last.live) { last.x = p.x; last.z = p.z; } else { if (last) last.live = false; T.push({ x: p.x, z: p.z, live: true }); }
}
function lengthOf(a) { let l = 0, x = a.x, z = a.z; for (const q of a.trail) { l += hypot(q.x - x, q.z - z); x = q.x; z = q.z; } return l; }
/** Someone in the way: where will the two be closest, and on which side? A pace the other way, early; whoever has another cross before them lets them go first. */
function step(a, dt, dx, dz, left, others, open) {
  // Left to themselves people keep a little to their own side of the way, some more and some less.
  let want = a.p.moving && !a.p.inside && a.speed > .5 ? .14 + .30 * a.luck : 0, soon = 2.4, slow = 0, meets = false; if (!a.p.inside && a.speed > .2) for (const b of others) {
    if (b === a || b.here === false) continue; const rx = b.x - a.x, rz = b.z - a.z; if (rx * rx + rz * rz > 30) continue; const on = rx * dx + rz * dz; if (on > left + .4) continue; const wide = b.p ? .37 * (a.size + b.size) + (b.p.wheels || a.p.wheels ? .2 : 0) : .36 * a.size + .5 * b.size;
    const bv = b.speed > .15 ? b.speed : 0, bw = b.way ?? b.yaw ?? 0, ux = sin(bw) * bv - dx * a.speed, uz = cos(bw) * bv - dz * a.speed, uu = ux * ux + uz * uz, t = uu > .04 ? -(rx * ux + rz * uz) / uu : 0; if (t < 0 || t > soon || !t && on < .1) continue;
    const mx = rx + ux * t, mz = rz + uz * t; if (hypot(mx, mz) > wide) continue; const side = mx * dz - mz * dx, along = mx * dx + mz * dz, same = bv ? cos(bw) * dz + sin(bw) * dx : 0, first = b.p ? a.row > b.row : true;
    soon = t; meets = same < -.5; const go = abs(side) < .10 ? same > .5 && !first ? -1 : 1 : side > 0 ? -1 : 1; want = clamp(go * (wide + .12 + go * side), -.85, .85); slow = bv && abs(same) < .8 && (along > .12 || along > -.12 && first) ? 1 : same >= .8 && on > 0 && t < 1 ? .5 : 0;
  }
  // Where it is narrow, two who meet never step to the same side: one of them waits.
  if (want && open) { const fits = s => canWalk(a.x + dx * .7 + dz * s * 1.2, a.z + dz * .7 - dx * s * 1.2); if (!fits(want)) { if (fits(want * .5)) want *= .5; else if (!meets && fits(-want)) want = -want; else { want = 0; if (soon < 2.4) slow = max(slow, .6); } } }
  a.dodge += (want - a.dodge) * ease(dt, soon < 2.4 ? 5 : 2.4); a.yields = (a.yields ?? 0) + (slow - (a.yields ?? 0)) * ease(dt, 6);
}

// ── What the body does ───────────────────────────────────────────────────────
const KEEP = new Set([...FOOT.flatMap(f => [f, f + 2, f + 4]), ...[0, 1, 2, 3, 4, 5].map(i => TOOL + i), ...AXIS.flatMap(x => [x, x + 1, x + 2])]), SMOOTH = [...Array(SIZE).keys()].filter(i => !KEEP.has(i));
/** Pose for this moment into a.P. `S` is what else goes on: { load, brolly, torch, cane, talk, near }. */
export function pose(a, dt, more) {
  const p = a.p, Q = a.Q; a.things.length = 0; for (const k in a.face) a[k] = 0; a.toward = a.nod = 0; a.part = ''; a.seat = a.sits ? sense(a.sits, a) : null; const s = a.sits, base = p.wheels ? 'wheels' : s && a.down < 1 ? s.floor ? 'kneeling' : s.ledge ? 'ledge' : a.wants === s ? 'lower' : 'rise' : !s && (a.trail.length || a.speed > .3) && a.speed > (a.base === 'walk' ? .10 : .20) ? 'walk' : a.greet < 1 && !s && !BUSY.has(p.pose) && !p.moving ? 'greet' : workOf(a), last = a.base; let feet = 'still', key = base;
  if (base !== last || a.fresh) { a.since = 0; a.stays++; a.base = base; if (base === 'walk') { if (!a.fresh && last !== 'walk') a.phase = floor(a.phase) + 1 + match([a.ladder ? 'stroll' : 'walk'], a.P, a.V).seconds / clip(a.ladder ? 'stroll' : 'walk').seconds; } if (base === 'stand') a.habit = poses.habitFor(a, a.stays); } else if (base === 'stand' && a.since > 34 + a.luck * 30) { a.since = 0; a.stays++; a.habit = poses.habitFor(a, a.stays); }
  if (base === 'walk') { const v = a.speed / sqrt(a.size), hop = a.kid && p.plan?.kind === 'play' && a.speed > 1.1 && a.luck > .4; if (hop) key = 'skip'; const long = hop ? skip(Q, a.load, a.phase) : gait(Q, a.load, v, a.phase, { ladder: a.ladder, style: styleOf(a) }); a.phase += a.speed * a.k / long * dt; feet = 'gait'; bearing(Q, a, dt); }
  else if (base === 'kneeling') { poses.kneeling(Q, a, a.down); feet = 'free'; } else if (base === 'ledge') { poses.ledge(Q, a, a.down); feet = a.down > .38 ? 'free' : 'still'; } else if (base === 'lower') poses.lower(Q, a, a.down); else if (base === 'rise') poses.rise(Q, a, 1 - a.down); else if (base === 'greet') poses.greet(Q, a);
  else { if (base === 'wheels') a.wheel += a.speed * dt / 1.05; POSES[base](Q, a); if (base === 'stand') key += a.habit; if (base === 'wheels' || s && (s.floor || a.seat.hang)) feet = 'free'; }
  const extra = more?.(a, Q, base); key += a.part; if (extra) key += extra;
  // From one thing to the next: what is left of the last movement dies away under the new one.
  if (a.fresh) { a.V.fill(0); a.age0 = 9; for (const f of a.feet) f.ready = false; } else if (key !== a.key) { for (const i of SMOOTH) { a.off[i] = clamp(a.was[i] - Q[i], -2.6, 2.6); a.rate[i] = clamp(a.V[i], -3, 3) * .6; } a.age0 = 0; }
  a.key = key; a.age0 += dt; if (a.age0 < 1.1) { const w = 7.5, t = a.age0, e = exp(-w * t); for (const i of SMOOTH) Q[i] += (a.off[i] + (a.rate[i] + w * a.off[i]) * t) * e; }
  if (a.fresh || dt <= 0) a.was.set(Q); else for (let i = 0; i < SIZE; i++) { a.V[i] += ((Q[i] - a.was[i]) / dt - a.V[i]) * .5; a.was[i] = Q[i]; } a.P.set(Q); a.fresh = false; return feet;
}
export const BUSY = new Set(['hammer', 'saw', 'cook', 'hoe', 'fork', 'scythe', 'sweep', 'fish', 'hose', 'water', 'sow', 'plant', 'hang', 'milk', 'desk', 'pick', 'reach', 'exercise', 'dance', 'play', 'pray', 'floor', 'teach']);
/** Which activity: what the plan says, if the body is where it can be done; otherwise standing, never sitting on nothing. */
function workOf(a) {
  const p = a.p, name = p.pose; if (a.sits && (a.wants !== a.sits || a.turned < .6)) return a.sits.floor ? 'floor' : a.sits.ledge ? 'fish' : 'sit'; if (p.moving || a.trail.length) return 'stand'; if (['sit', 'desk', 'milk', 'floor', 'sleep'].includes(name)) return a.sits ? name === 'sleep' ? a.sits.floor ? 'floor' : 'sit' : a.sits.floor ? 'floor' : a.sits.ledge ? 'fish' : name === 'floor' ? 'sit' : name : 'stand'; if (name === 'stand' && p.health < .45) return 'hurt'; if (!POSES[name]) return 'stand'; return name === 'fish' && a.sits && !a.sits.ledge ? 'sit' : name;
}
/** Whose walk it is: age, a stick, a heavy frame, hands behind the back, a good day. */
const styleOf = a => { const old = clamp((a.age - 62) / 14); return a.p.cane ? { stick: .75 } : old > .02 ? a.luck > .55 && !a.arms ? { old: old * .5, behind: old * .5 } : { old: old * .85 } : a.p.build > 1.04 ? { stout: .5 } : a.mood > .66 && a.energy > .4 && a.speed < 1.8 ? { glad: a.kid ? .4 : .22 } : null; };
/** Walking is more than a cycle: lean into speed, into turns and up hills, look where the way goes. */
function bearing(P, a, dt) {
  a.lead = (a.lead ?? 0) + (a.spin - (a.lead ?? 0)) * ease(dt, 9);
  const rise = clamp((a.y - a.floor0) / max(1e-3, a.speed * dt), -.5, .5); a.slope = (a.slope ?? 0) + (rise - (a.slope ?? 0)) * ease(dt, 5); const gain = clamp((a.speed - (a.last ?? a.speed)) / max(dt, 1e-3), -3, 3); a.last = a.speed; a.push1 = (a.push1 ?? 0) + (gain - (a.push1 ?? 0)) * ease(dt, 6); const bank = clamp(a.lead * a.speed * .035, -.12, .12), up = a.slope;
  poses.lean(P, clamp(up * .34 + a.push1 * .035, -.16, .26), up * .10, -up * .20, 0, 0, .7); P[PELVIS + 2] += bank; P[TRUNK + 2] += bank; P[HIP] -= bank * .5; P[HEAD + 1] += clamp(a.lead * .16, -.4, .4); P[CHEST + 1] += clamp(a.lead * .05, -.12, .12); P[HIP + 1] -= abs(up) * .06 + (up < 0 ? -up * .05 : 0); poses.slump(P, a, .8);
}

// ── Feet on the ground ───────────────────────────────────────────────────────
/** How far ahead of the ankle a pitched foot touches: it rolls from the heel over the sole onto the ball. */
const touch = p => p >= 0 ? .142 * cos(p) - .10 * sin(p) : -.13 * sin(p) - .06 * cos(p) + .202;
/** Nobody sets a foot half on a step: how far it has to go, along itself or to the side, to stand on one height from the ball back to the heel. */
const OFF = { x: 0, z: 0 };
function tread(x, z, yaw, size) {
  const s = sin(yaw), c = cos(yaw), y = (d, q) => walkHeight(x + (s * d + c * q) * size, z + (c * d - s * q) * size), heel = y(-.24, 0), tip = y(.09, 0); OFF.x = OFF.z = 0; if (abs(tip - heel) < .06) return OFF;
  for (let d = .04; d < .34; d += .04) for (const [u, q] of [[d, 0], [-d, 0], [0, d], [0, -d]]) if (abs(y(u - .24, q) - y(u + .09, q)) < .05) { OFF.x = (s * u + c * q) * size; OFF.z = (c * u - s * q) * size; return OFF; } return OFF;
}
/** Planted feet stay planted. Changes the pose's feet from where the movement would have them to where they are in the world. */
export function plant(a, dt, kind, near = 0) {
  const P = a.P, c = cos(a.yaw), s = sin(a.yaw), size = a.size; let gx = 0, gz = 0;
  if (kind === 'free' || near > STEPS) { for (let i = 0; i < 2; i++) { a.feet[i].ready = false; a.ground[i].y = a.ground[i].pitch = a.ground[i].roll = 0; } if (kind !== 'free' && near <= 60) rough(a, c, s); return; }
  const want = [0, 1].map(i => { const f = FOOT[i], q = i ? 1 : -1, yaw = a.yaw + q * P[f + 4], K = touch(P[f + 3]) * size, ax = a.x + (P[f] * c + P[f + 2] * s) * size, az = a.z + (-P[f] * s + P[f + 2] * c) * size, base = a.seat ? a.seat.floor : 0, high = P[f + 1] - base - max(ANKLE, ankleOver(P[f + 3])); let x = ax + sin(yaw) * K, z = az + cos(yaw) * K; const F = a.feet[i]; if (!a.seat) { if (high >= .16) OFF.x = OFF.z = 0; else if (F.on && kind === 'gait') { OFF.x = F.ex ?? 0; OFF.z = F.ez ?? 0; } else tread(x, z, yaw, size); const k = F.ready ? ease(dt, 20) : 1; F.ex = (F.ex ?? 0) + (OFF.x - (F.ex ?? 0)) * k; F.ez = (F.ez ?? 0) + (OFF.z - (F.ez ?? 0)) * k; x += F.ex; z += F.ez; } else F.ex = F.ez = 0; return { yaw, K, x, z, high, bears: kind === 'still' ? high < .045 : a.load[i] > (a.feet[i].on ? .35 : .5) }; });
  const gap = i => { const f = a.feet[i], w = want[i]; return hypot(f.x - w.x, f.z - w.z) * a.k + abs(turnBy(f.yaw - w.yaw)) * .32; }, first = gap(0) > gap(1) ? 0 : 1;
  for (const i of [first, 1 - first]) {
    const f = a.feet[i], g = a.feet[1 - i], w = want[i], b = FOOT[i]; if (!f.ready) { f.x = w.x; f.z = w.z; f.yaw = w.yaw; f.on = w.bears; f.step = -1; f.ox = f.oz = f.oyaw = 0; f.ready = true; f.y = walkHeight(w.x, w.z); f.tilt = false; }
    let x, z, yaw, lift = 0, roll = 0;
    if (f.step >= 0) { f.step += dt / f.long; const u = min(1, f.step), e = sm(u), to = (1 - u) * f.long; x = lerp(f.fx, w.x + sin(a.way) * a.speed * to, e); z = lerp(f.fz, w.z + cos(a.way) * a.speed * to, e); yaw = f.fyaw + turnBy(w.yaw + a.spin * to - f.fyaw) * e; lift = sin(u * PI) * f.high; roll = sin(min(1, u * 1.6) * PI) * .28 * (1 - u); if (u >= 1) { f.step = -1; f.on = true; a.trod++; f.x = w.x; f.z = w.z; f.yaw = w.yaw; f.tilt = false; } }
    else if (w.bears) {
      if (!f.on) { f.on = true; a.trod++; f.x = w.x + f.ox; f.z = w.z + f.oz; f.yaw = w.yaw + f.oyaw; f.tilt = false; } const d = hypot(f.x - w.x, f.z - w.z) * a.k, turn = abs(turnBy(f.yaw - w.yaw));
      if (kind === 'gait') { if (d > .26 || turn > .7) { f.on = false; f.ox = f.x - w.x; f.oz = f.z - w.z; f.oyaw = turnBy(f.yaw - w.yaw); } } else if ((d > .13 || turn > .42) && g.step < 0 && (g.on || !want[1 - i].bears)) { f.step = 0; f.fx = f.x; f.fz = f.z; f.fyaw = f.yaw; f.long = (.30 + min(.16, d * .35)) * (a.age > 66 ? 1.25 : 1); f.high = .045 + min(.05, d * .12); }
      x = f.x; z = f.z; yaw = f.yaw;
    } else { if (f.on) { f.on = false; f.ox = f.x - w.x; f.oz = f.z - w.z; f.oyaw = turnBy(f.yaw - w.yaw); } const k = exp(-dt * 10); f.ox *= k; f.oz *= k; f.oyaw *= k; x = w.x + f.ox; z = w.z + f.oz; yaw = w.yaw + f.oyaw; }
    // The ground under this foot: asked for while it is on its way, kept while it stands.
    const G = a.ground[i]; if (!f.on || !f.tilt) { let y = walkHeight(x, z); if (!f.on && kind === 'gait' && a.speed > .3) { const on = a.speed * .20; y = max(y, walkHeight(x + sin(a.way) * on, z + cos(a.way) * on)); } f.y += (y - f.y) * (f.on ? 1 : ease(dt, y > f.y ? 24 : 14)); if (near < NEAR && !a.seat) { const ex = walkHeight(x + .1, z) - y, ez = walkHeight(x, z + .1) - y, sx = abs(ex) < .055 ? ex * 10 : 0, sz = abs(ez) < .055 ? ez * 10 : 0, k = f.on ? 1 : ease(dt, 14); f.sx = (f.sx ?? 0) + (sx - (f.sx ?? 0)) * k; f.sz = (f.sz ?? 0) + (sz - (f.sz ?? 0)) * k; } else f.sx = f.sz = 0; f.tilt = f.on; }
    G.y = a.seat ? 0 : clamp((f.y - a.y) * a.k, -.34, .46); G.pitch = -Math.atan(f.sx * s + f.sz * c); G.roll = Math.atan(f.sx * c - f.sz * s);
    const pitch = P[b + 3] + roll, K = touch(pitch) * size, ax = x - sin(yaw) * K - a.x, az = z - cos(yaw) * K - a.z, q = i ? 1 : -1, nx = (ax * c - az * s) * a.k, nz = (ax * s + az * c) * a.k; gx += nx - P[b]; gz += nz - P[b + 2]; P[b] = nx; P[b + 2] = nz; P[b + 3] = pitch; P[b + 4] = clamp(q * turnBy(yaw - a.yaw), -.9, 1.3); P[b + 1] += lift; if (roll) { P[b + 1] += ankleOver(pitch) - ankleOver(pitch - roll); P[TOE + i] = max(0, pitch); }
  }
  if (kind !== 'gait' && !a.seat) { P[HIP] += clamp(gx * .36, -.10, .10); P[HIP + 2] += clamp(gz * .36, -.10, .10); }                                          // the hips stay over the feet
}
/** Further off it is enough that no foot is in the ground or over it. */
function rough(a, c, s) { for (let i = 0; i < 2; i++) { const f = FOOT[i], x = a.P[f] * a.size, z = a.P[f + 2] * a.size; a.ground[i].y = clamp((walkHeight(a.x + x * c + z * s, a.z - x * s + z * c) - a.y) * a.k, -.3, .3); } }
/** Nobody stands in anybody: idle bodies move apart, a little at a time. */
export function spread(list, dt, guests = []) {
  for (const a of list) { a.push.x *= exp(-dt * .5); a.push.z *= exp(-dt * .5); }
  for (let i = 0; i < list.length; i++) { const a = list[i]; if (!a.here || a.sits) continue; for (let j = i + 1; j < list.length; j++) { const b = list[j]; if (!b.here || b.sits && a.speed > .2 || a.p.hidden || b.p.hidden) continue; const dx = b.x - a.x, dz = b.z - a.z; if (abs(dx) > 1 || abs(dz) > 1) continue; const d = hypot(dx, dz), room = .31 * (a.size + b.size) + (a.p.wheels || b.p.wheels ? .25 : 0); if (d >= room) continue; const k = (room - d) * ease(dt, 4), ux = d > .01 ? dx / d : cos(i), uz = d > .01 ? dz / d : sin(i), hold = q => q.p.moving || q.sits ? 0 : 1, m = hold(a) + hold(b) || 1; move(a, -ux * k * hold(a) / m, -uz * k * hold(a) / m); move(b, ux * k * hold(b) / m, uz * k * hold(b) / m); const by = hold(a) !== hold(b) && max(a.speed, b.speed) > .5, go = by ? min(room - d, 2.2 * dt) : min(k, .7 * dt); edge(a, -ux * go, -uz * go); edge(b, ux * go, uz * go); } }
  // Nor in a visitor, who is never pushed: only those who are not sitting or at work make room.
  for (const a of list) if (a.here && !a.sits && !a.p.hidden) for (const g of guests) { const dx = a.x - g.x, dz = a.z - g.z, d = hypot(dx, dz), room = .13 + .18 * a.size + .27; if (d >= room) continue; const go = min(room - d, 2.6 * dt), ux = d > .01 ? dx / d : 1, uz = d > .01 ? dz / d : 0; if (a.p.moving || a.trail.length) edge(a, ux * go, uz * go); else move(a, ux * go, uz * go); }
}
/** Shoulders make room even in passing. */
const edge = (a, x, z) => { if ((a.p.moving || a.trail.length) && !a.sits && (a.p.inside || canWalk(a.x + x, a.z + z))) { a.x += x; a.z += z; } };
const move = (a, x, z) => { if (!x && !z) return; const nx = a.push.x + x, nz = a.push.z + z; if (hypot(nx, nz) < .7 && (a.p.inside || canWalk(a.p.x + a.shift.x + nx, a.p.z + a.shift.z + nz))) { a.push.x = nx; a.push.z = nz; } };
