// The villagers' bodies: the real village runs with its real crowd, and every drawn skeleton is measured. Do planted feet stay
// planted, are soles on the ground and hips on their seats, does nobody jump, float or walk through somebody else?
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { useBodies, joints, body } from '../src/village/troupe.js';
import { useMotion } from '../src/village/motion.js';
import { makeCrowd } from '../src/village/crowd.js';
import { createWorld } from '../src/village/world.js';
import { places } from '../src/village/spots.js';
import { J, PALM, TOOL } from '../src/village/skeleton.js';
import { PIER, walkHeight } from '../src/navigation.js';
import { across } from '../src/village/rooms.js';
import { sites, hallOf, toWorld, toLocal } from '../src/village/plan.js';

const real = name => { const b = readFileSync(new URL(`../src/assets/real/${name}.bin`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
useBodies(real('village'), real('creatures')); useMotion(real('motion'));
// Every point of the skin belongs to its bones entirely: one part in 255 too much stretches a finger by a hand's breadth, forty metres from the middle of the map.
for (const name of ['person', 'person-mid', 'person-far', 'skirt', 'coat', 'apron', 'dhoti', 'wrap', 'hair-long', 'hair-bob', 'hair-bun', 'hair-tail']) { const w = body(name).attributes.weight4.array; for (let i = 0; i < w.length; i += 4) assert.equal(w[i] + w[i + 1] + w[i + 2] + w[i + 3], 255, `${name}: point ${i / 4} hangs on its bones`); }
// The small habits come by chance: here always by the same chance.
let seed = 12345; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const DT = 1 / 30, G = joints('person'), M = new THREE.Matrix4(), v = new THREE.Vector3(), T = places();
const world = createWorld(5), crowd = makeCrowd(new THREE.Group(), world, 'high'), camera = new THREE.OrthographicCamera(-300, 300, 300, -300, -400, 400); camera.rotation.set(-Math.PI / 2, 0, 0);
const above = (x, z) => { camera.position.set(x, 6, z); camera.updateMatrixWorld(); };
const at = (a, joint, [x, y, z]) => v.set(x, y, z).applyMatrix4(crowd.joint(a, joint, M)).clone();
/** The lowest point of a foot's middle line: under the heel or under the ball. */
const sole = (a, i) => { const s = i ? .116 : -.116; return [at(a, J.foot + i, [s, .004, -.075]), at(a, J.toe + i, [s, .004, .16])].map((p, j) => ({ p, j, high: p.y - walkHeight(p.x, p.z) })).reduce((a, b) => b.high < a.high ? b : a); };
const part = (list, f) => { const s = [...list].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(f * s.length))]; };

// ── The village at work, at table, at play ───────────────────────────────────
const drift = [], soles = [], air = [], heads = [], seats = [], through = new Map(); let frames = 0; world.advance(1440);
for (const hour of [7.5, 12.3, 17, 19]) {
  const want = Math.floor(world.t / 1440) * 1440 + hour * 60; world.advance(want > world.t ? want - world.t : want + 1440 - world.t); const out = world.people.filter(p => !p.away && !p.hidden), around = p => out.filter(q => Math.hypot(p.x - q.x, p.z - q.z) < 22).length;
  const middle = out.reduce((a, b) => around(b) > around(a) ? b : a); above(middle.x, middle.z); const before = new Map(); let clock = 0;
  for (let t = 0; t < 16; t += DT) {
    world.advance(DT / 2); crowd.update(DT, camera, null, 0); clock++; if (t < 1) continue; const seen = crowd.actors.filter(a => a.drawn && a.near < 26);
    for (const a of seen) {
      frames++; const last = before.get(a), old = last?.clock === clock - 1 && last.stamp === a.stamp ? last : null, feet = [0, 1].map(i => ({ ...sole(a, i), on: a.feet[i].ready && a.feet[i].on && a.feet[i].step < 0 })), hip = at(a, J.pelvis, G[0]), head = at(a, J.head, G[3]); before.set(a, { clock, stamp: a.stamp, feet, head });
      assert([hip, head].every(p => Number.isFinite(p.x + p.y + p.z)), `${a.p.id} has a whole body`); if (['sit', 'desk', 'milk', 'floor'].includes(a.base)) assert(a.sits, `${a.p.id} sits on something`);
      if (old) heads.push(head.distanceTo(old.head) / DT);
      if (!a.sits && a.base !== 'wheels') { air.push(Math.min(feet[0].high, feet[1].high)); feet.forEach((f, i) => { if (!f.on) return; soles.push(f.high); const was = old?.feet[i]; if (was?.on && was.j === f.j) drift.push(Math.hypot(f.p.x - was.p.x, f.p.z - was.p.z) / DT); }); }
      if (a.sits && a.down >= 1 && !a.sits.floor && !a.sits.ledge) seats.push(Math.abs(hip.y - a.sits.y - .1 * a.size));
      for (const b of seen) if (b.row > a.row && !a.p.hidden && !b.p.hidden && Math.hypot(a.x - b.x, a.z - b.z) < .17) { const pair = `${a.p.id} and ${b.p.id}`; through.set(pair, (through.get(pair) ?? 0) + 1); }
    }
  }
}
assert(frames > 20000, `enough people were seen (${frames})`);
assert(part(drift, .5) < .005 && part(drift, .99) < .16, `planted feet stay where they are (${part(drift, .99).toFixed(3)} m/s)`);
assert(part(soles, .01) > -.05 && part(soles, .99) < .05, `soles are on the ground (${part(soles, .01).toFixed(3)} to ${part(soles, .99).toFixed(3)} m)`);
assert(part(air, .99) < .09, `nobody hovers (${part(air, .99).toFixed(3)} m)`);
assert(part(heads, 1) < 7, `nobody jumps (${part(heads, 1).toFixed(1)} m/s)`);
assert(seats.length > 500 && part(seats, 1) < .03, `hips are on the seat (${part(seats, 1).toFixed(3)} m)`);
for (const [pair, n] of through) assert(n < 8, `${pair} walk through each other`);
console.log(`Village bodies: ${frames} skeletons measured; planted feet slide ${(part(drift, .5) * 100).toFixed(1)} cm/s at the median and ${(part(drift, .99) * 100).toFixed(1)} at worst but one in a hundred.`);

// ── The clock turned by hours, seen from close by ────────────────────────────
const eye = new THREE.PerspectiveCamera(55, 1.6, .1, 400); let leaps = 0;
for (const [hour, from, to] of [[12.4, [44, 3.6, 12], [52, 2.2, 6]], [7.6, [36, 3.4, 14], [42, 2.4, 8]], [17, [38, 3.6, -4], [44, 2.2, -11]], [8.4, [26, 6, 22], [44, 2, 6]], [6.2, [34, 4, -4], [36, 2, -14]], [21, [40, 4, 0], [36, 2, 10]]]) {
  const want = Math.floor(world.t / 1440) * 1440 + hour * 60; world.advance(want > world.t ? want - world.t : want + 1440 - world.t); eye.position.set(...from); eye.lookAt(...to); eye.updateMatrixWorld();
  for (let k = 0; k < 120; k++) { world.advance(.025); crowd.update(.05, eye, null, 0); for (const a of crowd.actors) { leaps++; assert(Number.isFinite(a.x + a.y + a.z + a.yaw + a.speed + a.P[0] + a.P[1]), `${a.p.id} is still somewhere after a leap in time`); } }
}

// ── Ways through rooms ───────────────────────────────────────────────────────
let ways = 0; for (const id in sites) {
  const s = sites[id]; if (!s.stuff) continue; const all = [toLocal(s, hallOf(id).x, hallOf(id).z), ...s.spots.filter(p => Math.abs(p.x) < s.w / 2 && Math.abs(p.z) < s.d / 2)];
  for (const a of all) for (const b of all) { if (a === b) continue; ways++; let p = a; for (const w of across(id, toWorld(s, a.x, a.z), toWorld(s, b.x, b.z))) { const q = toLocal(s, w.x, w.z), n = Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / .05); for (let k = 0; k <= n; k++) { const x = p.x + (q.x - p.x) * k / n, z = p.z + (q.z - p.z) * k / n; if ([a, b].some(e => Math.hypot(x - e.x, z - e.z) < .5)) continue; for (const [x0, z0, x1, z1] of s.stuff) assert(Math.min(x - x0, x1 - x, z - z0, z1 - z) < -.1, `${s.name}: nobody walks through the furniture (${x.toFixed(1)}, ${z.toFixed(1)})`); } p = q; } }
}
console.log(`Bodies stay whole through ${leaps} moments after leaps in time, and ${ways} ways through rooms go round the furniture.`);

// ── Fishing from the edge of the pier ────────────────────────────────────────
for (const p of world.people) { p.away = true; p.talk = p.carry = p.plan = null; }
const p = world.people.find(p => p.id === 'shunkato'), spot = T.pier.spots.findIndex(s => s.seat?.ledge), q = T.pier.spots[spot], gate = T.pier.gate; above(q.x, q.z);
Object.assign(p, { away: false, hidden: false, inside: false, moving: false, doing: true, at: 'pier', spot, x: q.x, z: q.z, turn: q.turn, pose: 'fish', path: [], carry: null, catch: null, plan: { kind: 'work', title: '', steps: [{ at: 'pier', tag: 'fish', min: 60 }], i: 0 }, left: 60 });
const a = crowd.of(p.id), modes = new Set(), back = new THREE.Matrix4(); a.here = false; let still = 0, caught = null, highest = -9;
for (let t = 0; t < 120; t += DT) {
  // What the simulation says was caught comes up on this line, once.
  if (t > 50 && !p.catch) p.catch = { id: 'ayu', kind: 2, cm: 24, back: false, t: world.t }; if (a.rod.bite) { caught ??= a.rod.bite; if (a.rod.mode === 'land') highest = Math.max(highest, a.rod.end.y); }
  crowd.update(DT, camera, null, 0); if (t < 8) continue; assert(a.sits?.ledge && a.down >= 1 && a.base === 'fish', 'the fisher sits on the edge of the deck'); modes.add(a.rod.mode); const hip = at(a, J.pelvis, G[0]);
  assert(Math.abs(hip.y - PIER - .1 * a.size) < .04, `hips on the boards, not in the air (${(hip.y - PIER).toFixed(3)} m)`); for (const i of [0, 1]) { const f = sole(a, i).p; assert(f.y < PIER - .10 && f.y > .19, `legs hang below the deck and above the water (${f.y.toFixed(3)} m)`); }
  // Both palms are round the rod while waiting: their distance from its axis, in the body's own units.
  if (a.rod.mode === 'wait' && a.rod.t > 1.5) { still++; back.copy(a.root).invert(); const P = a.P, d = new THREE.Vector3(P[TOOL + 3], P[TOOL + 4], P[TOOL + 5]).normalize(), from = new THREE.Vector3(P[TOOL], P[TOOL + 1], P[TOOL + 2]); for (const i of [0, 1]) { const w = G[J.hand + i], s = i ? 1 : -1, palm = at(a, J.hand + i, [w[0] - s * PALM[0], w[1] + PALM[1], w[2] + PALM[2]]).applyMatrix4(back).sub(from); const off = palm.clone().sub(d.clone().multiplyScalar(palm.dot(d))).length(); assert(off < .06, `hand ${i} holds the rod (${off.toFixed(3)})`); } }
}
assert(still > 100 && ['cast', 'wait'].every(m => modes.has(m)) && modes.size >= 4, `a whole story of fishing: ${[...modes].join(', ')}`);
assert(caught === p.catch && highest > PIER + .3 && ['fight', 'land', 'admire'].every(m => modes.has(m)), `the fish of the simulation is fought, lifted and looked at (${highest.toFixed(2)} m)`); assert(!a.rod.bite && a.rod.had === p.catch.t, 'and put away, and not caught twice');
console.log(`Fishing: hips on the deck, legs over the water, both hands on the rod through ${[...modes].join(', ')}.`);

// ── Small children on high seats ─────────────────────────────────────────────
{ // Their feet leave the ground before their hips are there: nobody stops short of the seat and is lifted the rest of the way.
  const p = world.people.find(q => q.id === 'ifeokafor'); let n = 0; for (const [place, i] of [['homeE1', 6], ['clinic', 4], ['tea', 5], ['seat1', 1], ['seat4', 0]]) {
    const s = T[place].spots[i]; assert(s.seat, `${place} ${i} is a seat`); Object.assign(p, { at: place, spot: i, x: s.x, z: s.z, turn: s.turn, pose: s.pose, path: [], moving: false, doing: false, hidden: false, away: false, inside: !!T[place].indoor, vx: 0, vz: 0, queue: null, plan: null }); above(p.x, p.z);
    for (let k = 0; k < 12; k++) crowd.update(DT, camera, null, 0); p.doing = true; const a = crowd.actors.find(q => q.p === p); let last = ''; for (let k = 0; k < 150; k++) { crowd.update(DT, camera, null, 0); if (last === 'lower' && a.sits && a.down >= 1) { const off = Math.abs(at(a, J.pelvis, G[0]).y - a.sits.y - .1 * a.size); assert(off < .02, `${place} ${i}: lands on the seat (${off.toFixed(3)} m)`); n++; break; } last = a.base; }
  } assert.equal(n, 5, `they sat down everywhere (${n})`); }
