// The small things nobody decides on: where the eyes go, a nod in passing, a yawn, a scratch, a pull at the collar, breath on cold
// hands. What someone does depends on who they are, how tired they feel, what they have just been doing and what the weather is like.
import { HEAD, CHEST, TRUNK, HIP, SHRUG, UPPER, lerp, sm, clamp, turnBy } from './skeleton.js';
import { overlay } from './motion.js';
import { sign } from './gestures.js';
import * as poses from './poses.js';

const { sin, cos, abs, max, min, hypot, exp, atan2, PI, floor } = Math, { FIDGETS, noise } = poses, ease = (dt, r) => 1 - exp(-dt * r), rnd = (a, b) => a + (b - a) * Math.random();

/** What is going on in and around someone: { cold, hot, bright, rain, late }. */
export function feel(a, dt, sky) { const n = a.p.needs; a.energy += (clamp(n.rest * 1.1 + .1) - a.energy) * ease(dt, .5); a.mood += (a.p.mood - a.mood) * ease(dt, .5); const work = a.speed > 2 ? 1 : ['fork', 'hoe', 'scythe', 'saw', 'plant'].includes(a.base) ? .55 : a.p.carry?.kg > 12 && a.speed > .3 ? .5 : 0; a.puff += (work - a.puff) * ease(dt, work > a.puff ? .12 : .06); a.sky = sky; }
/** Chest rising and falling: faster and deeper after hard work. */
export function breath(a, dt) { a.air = (a.air ?? a.luck * 6) + dt * lerp(1.45, 3.4, a.puff) * (a.kid ? 1.25 : 1); const s = sin(a.air); return (s > 0 ? s : s * .8) * lerp(.011, .026, a.puff); }

// ── Idle habits ──────────────────────────────────────────────────────────────
function pickHabit(a) {
  const { cold, hot, bright, late, outside } = a.sky, sits = !!a.seat, bag = { nose: .5, scratch: .5, neck: .5 + a.age / 200, collar: .5, hem: sits ? 0 : .5, watch: sits ? 0 : a.kid ? 1.2 : .7, shift: 2, yawn: .15 + (1 - a.energy) * 1.8 + late * .8, stretch: sits ? 0 : .15 + (1 - a.energy) * .9 + (a.stays % 3 === 0 ? .4 : 0), brow: outside * hot * 2 + a.puff * 2, shade: outside * bright * (sits ? 0 : .8), shiver: outside * cold * 1.6, breath: outside * cold * 2 }; if (a.lastHabit) bag[a.lastHabit] = 0;
  let sum = 0; for (const k in bag) sum += bag[k]; let x = Math.random() * sum; for (const k in bag) if ((x -= bag[k]) <= 0) return k; return 'shift';
}
export function fidget(P, a, dt, free) {
  if (a.fidget) { const f = FIDGETS[a.fidget.name]; a.fidget.u += dt / f.seconds; if (a.fidget.u >= 1 || !free && a.fidget.u < .1) { a.fidget = null; a.next = rnd(9, 30) * (.7 + a.luck * .7) * (a.kid ? .6 : 1); } else f.do(P, a, a.fidget.u); return a.fidget ? 1 : 0; }
  if (free && (a.next -= dt) < 0) { const name = pickHabit(a); if (a.seat && !FIDGETS[name].seat) { a.next = 2; return 0; } a.lastHabit = name; a.fidget = { name, u: 0 }; } return 0;
}

// ── Talk ─────────────────────────────────────────────────────────────────────
/** Hands that speak, a listener who nods and leans in, shoulders that shake. `free`: nothing in the hands. */
export function converse(P, a, dt, free, moving) {
  const c = a.talk, F = a.mien, says = c?.who === a; sign(P, a, dt, free, moving); if (F.nods) { a.nodding = { t: 0, n: F.nods, deep: rnd(.08, .15) }; a.nodIn = rnd(2, 5); F.nods = 0; }
  if (c?.who && !says) { a.nodIn = (a.nodIn ?? 1) - dt; if (a.nodIn < 0) { a.nodding = { t: 0, n: Math.random() < .3 ? 2 : 1, deep: rnd(.05, .11) }; a.nodIn = rnd(2.4, 7); } if (a.seat) P[TRUNK] += .05; }
  if (F.mirth > .01) { const g = F.mirth, k = F.ha; P[CHEST] += .10 * g + k * .03; P[TRUNK] += (a.luck > .5 ? .10 : -.05) * g; P[SHRUG[0]] += (.015 + k * .018) * g; P[SHRUG[1]] += (.015 + k * .018) * g; if (a.luck > .6 && free && !a.seat && !moving) overlay('laugh', 2 + a.t % 8, P, UPPER, .35 * g); }
}
/** What the head adds to words, over wherever it is looking. */
export function heading(P, a) {
  const F = a.mien, c = a.talk, says = c?.who === a, k = F.mirth; P[HEAD] += F.dip + (says ? F.beat * .06 : 0) + (a.luck > .5 ? .06 : -.20) * k; P[HEAD + 1] += F.shake + (says ? noise(a.t * .8, a.luck + 7) * .05 : 0); P[HEAD + 2] += F.lean + (says ? noise(a.t * 1.1, a.luck) * .05 : c?.who ? (a.luck > .5 ? 1 : -1) * .05 * sm(a.t % 9 / 2) * (1 - sm((a.t % 9 - 5) / 2)) : 0);
}
/** One or more nods in a row, over anything. */
export function nods(P, a, dt) { const n = a.nodding; if (!n) return; n.t += dt / .42; if (n.t >= n.n) { a.nodding = null; return; } const k = floor(n.t), u = n.t - k; P[HEAD] += sin(u * PI) ** 2 * n.deep * (1 - k * .25); P[CHEST] += sin(u * PI) ** 2 * n.deep * .15; }

// ── Eyes and head ────────────────────────────────────────────────────────────
const EYES = 1.85;
/** Look somewhere: the eyes jump there first, the head follows part of the way, and the shoulders if it is far round. */
export function gaze(P, a, dt, target, weight = 1) {
  const g = a.gaze; let yaw = 0, pitch = 0, w = 0; const own = P[TRUNK + 1] + P[CHEST + 1] + P[HEAD + 1], ownPitch = P[TRUNK] + P[CHEST] + P[HEAD];
  if (target) { const c = cos(a.yaw), s = sin(a.yaw), dx = target.x - a.x, dz = target.z - a.z, x = dx * c - dz * s, z = dx * s + dz * c, up = (P[HIP + 1] + .80) * a.size + a.y; yaw = atan2(x, z); pitch = -atan2(target.y - up, max(.35, hypot(dx, dz))); if (abs(yaw) < 2.0) w = weight * (1 - sm((abs(yaw) - 1.5) / .5)); }
  g.on = (g.on ?? 0) + (w - (g.on ?? 0)) * ease(dt, 5); const wantYaw = w > 0 ? yaw : g.toYaw ?? 0, wantPitch = w > 0 ? pitch : g.toPitch ?? 0; g.toYaw = wantYaw; g.toPitch = wantPitch; const share = .62 + .30 * sm(abs(wantYaw) - .2), hy = own + (wantYaw * share - own) * g.on, hp = ownPitch + (clamp(wantPitch, -.75, .7) * .72 + .05 - ownPitch) * g.on, k = 52, d = 13;
  if (g.fresh !== a.stamp) { g.yaw = own; g.pitch = ownPitch; g.vy = g.vp = 0; g.fresh = a.stamp; } const h = min(dt, .04); g.vy += ((hy - g.yaw) * k - g.vy * d) * h; g.yaw += g.vy * h; g.vp += ((hp - g.pitch) * k - g.vp * d) * h; g.pitch += g.vp * h;
  // Only the looking is laid over the pose; when nobody is looked at the captured head moves as it was.
  const turn = lerp(own, g.yaw, min(1, g.on * 1.4)) - own, nod = lerp(ownPitch, g.pitch, min(1, g.on * 1.4)) - ownPitch, far = clamp(abs(P[HEAD + 1] + turn) - .85, 0, .5) * Math.sign(P[HEAD + 1] + turn); P[HEAD + 1] = clamp(P[HEAD + 1] + turn - far, -1.05, 1.05); P[CHEST + 1] += far * .7; P[HEAD] = clamp(P[HEAD] + nod, -.75, .85);
  const facing = P[TRUNK + 1] + P[CHEST + 1] + P[HEAD + 1], tilt = P[TRUNK] + P[CHEST] + P[HEAD]; g.eyeX += (clamp((wantYaw - facing) * g.on + (a.dart ?? 0), -.55, .55) - g.eyeX) * ease(dt, 26); g.eyeY += (clamp((wantPitch - tilt) * g.on, -.4, .4) - g.eyeY) * ease(dt, 26);
}
const there = { x: 0, y: 0, z: 0 };
/** Whom or what to look at now. */
export function interest(a, dt, others, visitor, base) {
  a.glance = (a.glance ?? 0) - dt; const at = (o, h = EYES) => { there.x = o.x; there.z = o.z; there.y = o.y + (o.sits ? h - .55 : h) * (o.size ?? .9); return there; };
  if (visitor && a.toVisitor > .02) { there.x = visitor.x; there.y = visitor.y + 1.6; there.z = visitor.z; return there; }
  const b = a.talkWith; if (b && (base === 'stand' || base === 'sit' || base === 'floor' || base === 'wheels')) { const says = a.talk?.who === a; if (a.glance < 0) { a.away = !a.away && Math.random() < (says ? .62 : .28); a.glance = a.away ? rnd(.7, 2.0) : rnd(1.2, says ? 2.6 : 4.5); a.awayTo = [rnd(-.9, .9), a.mien?.feel === 'think' ? rnd(-.55, -.25) : rnd(-.35, .45)]; } if (!a.away || !a.awayTo) return at(b); const w = atan2(b.x - a.x, b.z - a.z) + a.awayTo[0]; there.x = a.x + sin(w) * 4; there.z = a.z + cos(w) * 4; there.y = a.y + 1.6 * a.size - a.awayTo[1] * 3; return there; }
  if (base === 'walk' || base === 'stand' || base === 'sit' || base === 'wheels') {
    if (a.glance < 0) { a.sees = null; let near = base === 'walk' ? 3.4 : 7.5; for (const o of others) { if (o === a || !o.here) continue; const d = hypot(o.x - a.x, o.z - a.z), off = abs(turnBy(atan2(o.x - a.x, o.z - a.z) - a.yaw)); if (d < near && off < 1.3 && (o.speed > .3 || Math.random() < .3)) { near = d; a.sees = o; } } const r = Math.random(); a.awayTo = a.sees && r < .75 ? null : r < .55 ? [rnd(-.85, .85), rnd(-.28, .22)] : null; if (a.awayTo) a.sees = null; a.glance = a.sees ? rnd(1.2, 3.2) : a.awayTo ? rnd(1.2, 4) : rnd(1.5, 5); if (a.sees && base === 'walk' && near < 3 && !a.nodding && a.lastSeen !== a.sees) { a.nodding = { t: 0, n: 1, deep: .16 }; a.lastSeen = a.sees; } }
    if (a.sees) return at(a.sees); if (a.awayTo && base !== 'walk') { const w = a.yaw + a.awayTo[0]; there.x = a.x + sin(w) * 5; there.z = a.z + cos(w) * 5; there.y = a.y + 1.6 * a.size - a.awayTo[1] * 5; return there; }
  }
  return null;
}
