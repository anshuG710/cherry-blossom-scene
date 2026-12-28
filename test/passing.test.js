// Villagers and visitors meet: head-on on the bridge, standing in the way, running, and all through a village morning.
// These are the bodies one sees (crowd.js), walking behind the simulation's people, not points on a line.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { useBodies } from '../src/village/troupe.js';
import { useMotion } from '../src/village/motion.js';
import { makeCrowd } from '../src/village/crowd.js';
import { roundPeople } from '../src/village/passing.js';
import { createWorld } from '../src/village/world.js';
import { bridge, canWalk, clearWalk } from '../src/navigation.js';

const real = name => { const b = readFileSync(new URL(`../src/assets/real/${name}.bin`, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
useBodies(real('village'), real('creatures')); useMotion(real('motion'));
let seed = 4321; Math.random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const dt = 1 / 30, apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), { x: X, z: Z } = bridge, camera = new THREE.OrthographicCamera(-300, 300, 300, -300, -400, 400); camera.position.set(X, 6, Z); camera.rotation.set(-Math.PI / 2, 0, 0); camera.updateMatrixWorld();

/** The village with nobody about but those named here: each on a straight walk along the bridge, or standing at some work. */
function stage(cast) {
  const world = createWorld(3), crowd = makeCrowd(new THREE.Group(), world, 'high'); for (const p of world.people) Object.assign(p, { away: true, talk: null, carry: null, plan: null });
  const adults = world.people.filter(p => p.age > 18 && p.age < 60 && !p.wheels), folk = cast.map(({ x, to, z = Z, pose = 'stand' }, i) => { const p = adults[i], walks = to !== undefined; Object.assign(p, { away: false, hidden: false, inside: false, at: null, spot: -1, row: null, x, z, turn: walks ? Math.sign(to - x) * Math.PI / 2 : 0, moving: walks, doing: !walks, pose, path: walks ? [{ x: to, z }] : [] }); return crowd.of(p.id); }); return { crowd, folk };
}
function stroll(p) { if (p.held || !p.moving) return; const q = p.path[0], d = q.x - p.x, go = Math.min(Math.abs(d), 1.35 * dt); p.x += Math.sign(d) * go; if (Math.abs(q.x - p.x) < .01) { p.path = []; p.moving = false; } }
function meet({ crowd, folk }, visitors, seconds, each) { let least = 9; for (let t = 0; t < seconds; t += dt) { folk.forEach(a => stroll(a.p)); each?.(t); crowd.update(dt, camera, null, 0, visitors); for (const a of folk) { assert(canWalk(a.x, a.z), `pushed off the way at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`); for (const b of [...folk, ...visitors]) if (b !== a) least = Math.min(least, apart(a, b)); } } return least; }

{ const s = stage([{ x: X - 6, to: X + 6 }, { x: X + 6, to: X - 6 }]), [a, b] = s.folk, least = meet(s, [], 16); assert(least > .45, `two villagers meeting on the bridge touch: ${least.toFixed(2)} m`); assert(!a.p.moving && !b.p.moving, 'both get across'); assert(apart(a, a.p) < .1, `and back onto their own line (${apart(a, a.p).toFixed(2)} m)`); }
{ const s = stage([{ x: X - 6, to: X + 6 }]), me = { x: X, z: Z }, least = meet(s, [me], 16); assert(least > .5, `a villager walks through a visitor standing on the bridge: ${least.toFixed(2)} m`); assert(!s.folk[0].p.moving && apart(s.folk[0], s.folk[0].p) < .1, 'the villager gets past'); }
{ // A visitor running straight at them.
  const s = stage([{ x: X - 5, to: X + 9 }]), [a] = s.folk, me = { x: X + 7, z: Z }, free = to => clearWalk(me, to), least = meet(s, [me], 16, () => { if (me.x > X - 7) Object.assign(me, roundPeople(me, { x: me.x - 3.2 * dt, z: me.z }, s.crowd.around(me.x, me.z, 2), free) ?? {}); }); assert(least > .45, `a running visitor and a villager go through each other: ${least.toFixed(2)} m`); assert(me.x <= X - 7 && !a.p.moving, 'and both get where they were going'); }
{ // Somebody at work stays put, whoever comes by.
  const s = stage([{ x: X, pose: 'sweep' }, { x: X - 4, to: X + 4 }]), [busy, a] = s.folk, least = meet(s, [], 12); assert(least > .45, `through somebody at work: ${least.toFixed(2)} m`); assert(apart(busy, busy.p) < .05, 'who is not pushed away'); assert(!a.p.moving, 'and the other gets by'); }
{ // The visitor stops short of people, can go round them, and can always walk away.
  const them = [{ x: X, z: Z, size: .85, p: {} }], free = () => true; assert.deepEqual(roundPeople({ x: X - 3, z: Z }, { x: X - 2.9, z: Z }, them, free), { x: X - 2.9, z: Z }); const near = { x: X - .54, z: Z }, step = roundPeople(near, { x: X - .44, z: Z }, them, free); assert(step && Math.abs(step.z - Z) > .05, 'steps aside'); assert.equal(roundPeople(near, { x: X - .44, z: Z }, them, () => false), null, 'waits where there is no room'); const inside = { x: X - .1, z: Z }, away = { x: X - .2, z: Z }; assert.equal(roundPeople(inside, away, them, free), away, 'never stuck'); }

// A morning in the whole village, with a visitor standing in the middle of the bridge.
const world = createWorld(7); world.advance(20); const crowd = makeCrowd(new THREE.Group(), world, 'high'), me = { x: X, z: Z }, together = new Map(), waits = new Map(); let through = 0, longest = 0;
for (let t = 0; t < 420; t += dt) {
  world.advance(dt / 2); crowd.update(dt, camera, null, 0, [me]); const out = crowd.actors.filter(a => a.here && !a.p.hidden);
  for (const a of out) { const w = a.p.held ? (waits.get(a) ?? 0) + dt : 0; waits.set(a, w); longest = Math.max(longest, w); if (apart(a, me) < .42) through++; }
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) if (apart(out[i], out[j]) < .35) { const key = `${out[i].p.id} and ${out[j].p.id}`; together.set(key, (together.get(key) ?? 0) + dt); }
}
assert.equal(through, 0, 'nobody goes through the visitor'); for (const [who, seconds] of together) assert(seconds < .8, `${who} stand in each other for ${seconds.toFixed(1)} s`); assert(longest < 6, `somebody waits ${longest.toFixed(1)} s for room`);
console.log(`Passing: bridge meetings, a running visitor and a village morning are clear; longest wait ${longest.toFixed(1)} s, ${together.size} brief touches.`);
