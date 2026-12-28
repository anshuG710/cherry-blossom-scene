import assert from 'node:assert/strict';
import { makePassing, roundPeople } from '../src/village/passing.js';
import { createWorld } from '../src/village/world.js';
import { bridge, canWalk, clearWalk } from '../src/navigation.js';

const dt = 1 / 30, apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Someone on a straight walk from `x` to `to` along z, at a villager's pace. */
const walker = (x, to, z, more = {}) => ({ p: { x, z, turn: Math.sign(to - x) * Math.PI / 2, moving: true, pose: 'stand', path: [{ x: to, z }], ...more }, size: .85 });
function stroll(p) { if (p.held || !p.moving) return; const q = p.path[0], d = q.x - p.x, go = Math.min(Math.abs(d), 1.35 * dt); p.x += Math.sign(d) * go; if (Math.abs(q.x - p.x) < .01) { p.path = []; p.moving = false; } }
function meet(folk, visitors, seconds, each) { const passing = makePassing(folk); let least = 9; for (let t = 0; t < seconds; t += dt) { folk.forEach(a => stroll(a.p)); each?.(t); passing.step(dt, visitors); for (const a of folk) { assert(canWalk(a.x, a.z), `pushed off the way at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`); for (const b of [...folk, ...visitors]) if (b !== a) least = Math.min(least, apart(a, b)); } } return least; }

const { x: X, z: Z } = bridge;
{ const [a, b] = [walker(X - 6, X + 6, Z), walker(X + 6, X - 6, Z)], least = meet([a, b], [], 14); assert(least > .45, `two villagers meeting on the bridge touch: ${least.toFixed(2)} m`); assert(!a.p.moving && !b.p.moving, 'both get across'); assert(apart(a, a.p) < .1, 'and back onto their own line'); }
{ const a = walker(X - 6, X + 6, Z), me = { x: X, z: Z }, least = meet([a], [me], 14); assert(least > .5, `a villager walks through a visitor standing on the bridge: ${least.toFixed(2)} m`); assert(!a.p.moving, 'the villager gets past'); }
{ // A visitor running straight at them.
  const a = walker(X - 5, X + 9, Z), me = { x: X + 7, z: Z }, free = to => clearWalk(me, to), least = meet([a], [me], 14, () => { if (me.x > X - 7) Object.assign(me, roundPeople(me, { x: me.x - 3.2 * dt, z: me.z }, [a], free) ?? {}); }); assert(least > .45, `a running visitor and a villager go through each other: ${least.toFixed(2)} m`); assert(me.x <= X - 7 && !a.p.moving, 'and both get where they were going'); }
{ // Somebody who sits stays put, whoever comes by.
  const seated = { p: { x: X, z: Z, turn: 0, moving: false, pose: 'sit', path: [], spot: 0 }, size: .85 }, a = walker(X - 4, X + 4, Z), least = meet([seated, a], [], 10); assert(least > .45, `through somebody sitting: ${least.toFixed(2)} m`); assert(apart(seated, seated.p) < .01, 'a seated villager is not pushed'); }
{ // The visitor stops short of people, can go round them, and can always walk away.
  const them = [{ x: X, z: Z, size: .85, p: {} }], free = () => true; assert.deepEqual(roundPeople({ x: X - 3, z: Z }, { x: X - 2.9, z: Z }, them, free), { x: X - 2.9, z: Z }); const near = { x: X - .54, z: Z }, step = roundPeople(near, { x: X - .44, z: Z }, them, free); assert(step && Math.abs(step.z - Z) > .05, 'steps aside'); assert.equal(roundPeople(near, { x: X - .44, z: Z }, them, () => false), null, 'waits where there is no room'); const inside = { x: X - .1, z: Z }, away = { x: X - .2, z: Z }; assert.equal(roundPeople(inside, away, them, free), away, 'never stuck'); }

// A morning in the whole village, with a visitor standing in the middle of the bridge.
const world = createWorld(7); world.advance(20); const folk = world.people.map(p => ({ p, size: p.height / 1.985 })), passing = makePassing(folk), me = { x: X, z: Z }, together = new Map(); let through = 0, longest = 0, waits = new Map();
for (let t = 0; t < 420; t += dt) {
  world.advance(dt / 2); passing.step(dt, [me]); const out = folk.filter(a => a.here && !a.rush);
  for (const a of out) { const w = a.p.held ? (waits.get(a) ?? 0) + dt : 0; waits.set(a, w); longest = Math.max(longest, w); if (apart(a, me) < .42) through++; }
  for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) if (apart(out[i], out[j]) < .35) { const key = out[i].p.id + out[j].p.id; together.set(key, (together.get(key) ?? 0) + dt); }
}
assert.equal(through, 0, 'nobody goes through the visitor'); for (const [who, seconds] of together) assert(seconds < .8, `${who} stand in each other for ${seconds.toFixed(1)} s`); assert(longest < 6, `somebody waits ${longest.toFixed(1)} s for room`);
console.log(`Passing: bridge meetings, a running visitor and a village morning are clear; longest wait ${longest.toFixed(1)} s, ${together.size} brief touches.`);
